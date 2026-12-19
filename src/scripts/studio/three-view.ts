// 3D view for the Design Studio. Loaded only when the customer opens it.
//
// The T-shirt and polo are free CC0 models from mint.gg (see src/data/studio-photos.md),
// with their baked shading kept as a grey map so any colour keeps the folds.
// Polo tipping is drawn along the real cuffs and collar. Logos are projected onto
// the cloth as decals (raised and stitched for embroidery, a flat film for DTF),
// and can be dragged on the 3D shirt.

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { DecalGeometry } from 'three/examples/jsm/geometries/DecalGeometry.js';
import { computeBoundsTree, acceleratedRaycast } from 'three-mesh-bvh';

// Fast raycasts against the garment (picking, dragging, finding the collar edge).
(THREE.BufferGeometry.prototype as any).computeBoundsTree = computeBoundsTree;
THREE.Mesh.prototype.raycast = acceleratedRaycast;
import { garmentPhotos, unitsPerCm } from '../../data/studio';
import type { GarmentId, MethodId, ViewId } from '../../data/studio';

export interface Layer3D {
  id: number;
  view: ViewId;
  kind: 'image' | 'text';
  method: MethodId;
  src?: string;
  text?: string;
  font?: string;
  colour?: string;
  nw: number;
  nh: number;
  x: number;
  y: number;
  scale: number;
  rot: number;
  placement?: string;
}

export interface State3D {
  garment: GarmentId;
  colour: string;
  tipping: string[];
  view: ViewId;
  layers: Layer3D[];
  selected?: number | null;
}

const MODELS: Record<GarmentId, string> = { tee: '/media/studio/tee-3d.glb', polo: '/media/studio/polo-3d.glb' };
/** Stage units per metre on the garment photos. */
const UPM = unitsPerCm * 100;

// ---------- textures ----------

/** Small tiling knit normal map: jersey loops for tees, piqué cells for polos. */
function knitNormal(kind: GarmentId) {
  const n = 64;
  const c = document.createElement('canvas');
  c.width = c.height = n;
  const ctx = c.getContext('2d')!;
  const h = new Float32Array(n * n);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const u = (x / n) * Math.PI * 2, v = (y / n) * Math.PI * 2;
      h[y * n + x] = kind === 'polo'
        ? Math.abs(Math.sin(u * 4)) * Math.abs(Math.sin(v * 4))
        : Math.abs(Math.sin(u * 4 + Math.sin(v * 8) * 0.6));
    }
  const img = ctx.createImageData(n, n);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const dx = h[y * n + ((x + 1) % n)] - h[y * n + ((x + n - 1) % n)];
      const dy = h[((y + 1) % n) * n + x] - h[((y + n - 1) % n) * n + x];
      const k = (y * n + x) * 4;
      img.data[k] = 128 - dx * 60;
      img.data[k + 1] = 128 - dy * 60;
      img.data[k + 2] = 255;
      img.data[k + 3] = 255;
    }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  // UVs are in millimetres of the sewing pattern: one tile every 6 mm.
  t.repeat.set(1 / 6, 1 / 6);
  return t;
}

const imgCache = new Map<string, Promise<HTMLImageElement>>();
function loadImg(src: string) {
  if (!imgCache.has(src))
    imgCache.set(src, new Promise((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = rej;
      i.src = src;
    }));
  return imgCache.get(src)!;
}

/** Draws a layer's artwork on a canvas, plus a height map for embroidery. */
async function artCanvas(l: Layer3D) {
  const long = 512;
  const w = l.nw >= l.nh ? long : Math.round((long * l.nw) / l.nh);
  const h = l.nw >= l.nh ? Math.round((long * l.nh) / l.nw) : long;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  if (l.kind === 'image' && l.src) {
    ctx.drawImage(await loadImg(l.src), 0, 0, w, h);
  } else {
    await document.fonts?.load(`700 40px ${l.font}`).catch(() => undefined);
    ctx.fillStyle = l.colour || '#000';
    ctx.font = `700 ${Math.round((40 * w) / l.nw)}px ${l.font}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(l.text || '', w / 2, h / 2);
  }
  if (l.method !== 'embroidery') return { map: c, bump: null as HTMLCanvasElement | null };

  // Embroidery: fewer colours, thread streaks, and a raised edge.
  const d = ctx.getImageData(0, 0, w, h);
  const q = (v: number) => Math.round(v / 51) * 51;
  for (let i = 0; i < d.data.length; i += 4) {
    const y = Math.floor(i / 4 / w), x = (i / 4) % w;
    const streak = 0.82 + 0.18 * Math.abs(Math.sin(x * 0.9 + Math.sin(y * 0.05) * 3 + y * 0.12));
    d.data[i] = q(d.data[i]) * streak;
    d.data[i + 1] = q(d.data[i + 1]) * streak;
    d.data[i + 2] = q(d.data[i + 2]) * streak;
    d.data[i + 3] = d.data[i + 3] > 110 ? 255 : 0;
  }
  ctx.putImageData(d, 0, 0);
  const b = document.createElement('canvas');
  b.width = w;
  b.height = h;
  const bx = b.getContext('2d')!;
  bx.fillStyle = '#000';
  bx.fillRect(0, 0, w, h);
  bx.filter = 'blur(3px)';
  bx.drawImage(c, 0, 0);
  const bd = bx.getImageData(0, 0, w, h);
  for (let i = 0; i < bd.data.length; i += 4) {
    const a = bd.data[i + 3] === 255 ? Math.max(bd.data[i], bd.data[i + 1], bd.data[i + 2]) : 0;
    const y = Math.floor(i / 4 / w), x = (i / 4) % w;
    const ridge = 40 * Math.abs(Math.sin(x * 0.9 + y * 0.12));
    const v = a > 0 ? Math.min(255, 150 + ridge) : 0;
    bd.data[i] = bd.data[i + 1] = bd.data[i + 2] = v;
    bd.data[i + 3] = 255;
  }
  // height from the artwork's alpha, so edges round off
  const alpha = document.createElement('canvas');
  alpha.width = w;
  alpha.height = h;
  const ax = alpha.getContext('2d')!;
  ax.filter = 'blur(4px)';
  ax.drawImage(c, 0, 0);
  const ad = ax.getImageData(0, 0, w, h);
  for (let i = 0; i < bd.data.length; i += 4) {
    const v = (bd.data[i] * ad.data[i + 3]) / 255;
    bd.data[i] = bd.data[i + 1] = bd.data[i + 2] = v;
  }
  bx.filter = 'none';
  bx.putImageData(bd, 0, 0);
  return { map: c, bump: b };
}

// ---------- the view ----------

export interface Hooks3D {
  onSelect?: (id: number) => void;
  onMove?: (id: number, x: number, y: number, view: ViewId) => void;
  onMoveEnd?: () => void;
  onScale?: (id: number, factor: number) => void;
  onReady?: () => void;
}

interface Garment3D {
  group: THREE.Group;
  mesh: THREE.Mesh;
  fabric: THREE.MeshPhysicalMaterial;
  centre: THREE.Vector3;
  neckFrontY: number;
  neckBackY: number;
  tipping: THREE.Group;
  sleeves: Record<string, THREE.Vector3>;
}

export async function mount3D(host: HTMLElement, hooks: Hooks3D = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  host.appendChild(renderer.domElement);

  // Studio lighting: soft environment, a large key from the front-left with soft
  // shadows, a fill from the right and a rim light from behind.
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.5;
  const key = new THREE.DirectionalLight(0xfff8f0, 1.9);
  key.position.set(-0.9, 2.6, 1.8);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.radius = 6;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.012;
  const sc = key.shadow.camera as THREE.OrthographicCamera;
  sc.left = -0.6; sc.right = 0.6; sc.top = 0.6; sc.bottom = -0.6; sc.near = 0.5; sc.far = 5;
  key.target.position.set(0, 1.25, 0);
  scene.add(key, key.target);
  const fill = new THREE.DirectionalLight(0xf0f4ff, 0.55);
  fill.position.set(1.4, 1.4, 1.2);
  scene.add(fill);
  const rim = new THREE.DirectionalLight(0xffffff, 0.9);
  rim.position.set(0.3, 2, -2);
  scene.add(rim);

  // soft shadow on an invisible floor-free backdrop: a blurred blob under the hem
  const blobC = document.createElement('canvas');
  blobC.width = blobC.height = 128;
  const bctx = blobC.getContext('2d')!;
  const grd = bctx.createRadialGradient(64, 64, 4, 64, 64, 64);
  grd.addColorStop(0, 'rgba(0,0,0,0.32)');
  grd.addColorStop(1, 'rgba(0,0,0,0)');
  bctx.fillStyle = grd;
  bctx.fillRect(0, 0, 128, 128);
  const blob = new THREE.Mesh(
    new THREE.PlaneGeometry(0.75, 0.32),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(blobC), transparent: true, depthWrite: false }),
  );
  blob.rotation.x = -Math.PI / 2;
  scene.add(blob);

  const camera = new THREE.PerspectiveCamera(28, 1, 0.05, 20);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.enablePan = false;
  controls.minDistance = 0.6;
  controls.maxDistance = 2.4;
  controls.minPolarAngle = Math.PI * 0.2;
  controls.maxPolarAngle = Math.PI * 0.72;

  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  const raycaster = new THREE.Raycaster();
  const knit: Partial<Record<GarmentId, THREE.Texture>> = {};

  const models = new Map<GarmentId, Promise<Garment3D>>();
  function loadGarment(g: GarmentId) {
    if (!models.has(g)) models.set(g, (async () => {
      const gltf = await loader.loadAsync(MODELS[g]);
      const group = gltf.scene;
      let mesh: THREE.Mesh | null = null;
      group.traverse((o) => { if ((o as THREE.Mesh).isMesh && !mesh) mesh = o as THREE.Mesh; });
      const m = mesh! as THREE.Mesh;
      const src = m.material as THREE.MeshStandardMaterial;
      knit[g] ||= knitNormal(g);
      const fabric = new THREE.MeshPhysicalMaterial({
        map: src.map, color: '#ffffff', roughness: 0.9, metalness: 0, sheen: 0.35, sheenRoughness: 0.75,
        sheenColor: new THREE.Color('#ffffff'), normalMap: knit[g]!, normalScale: new THREE.Vector2(0.3, 0.3),
        side: THREE.DoubleSide,
      });
      if (fabric.map) { fabric.map.colorSpace = THREE.SRGBColorSpace; fabric.map.anisotropy = 4; }
      m.material = fabric;
      m.castShadow = m.receiveShadow = true;
      (m.geometry as any).computeBoundsTree();
      group.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(group);
      const centre = box.getCenter(new THREE.Vector3());
      // Neck points: scan down the centre line until a ray hits the front (or back) panel.
      const scan = (back: boolean) => {
        const dir = new THREE.Vector3(0, 0, back ? 1 : -1);
        for (let y = box.max.y; y > centre.y; y -= 0.002) {
          raycaster.set(new THREE.Vector3(0, y, back ? box.min.z - 1 : box.max.z + 1), dir);
          raycaster.far = 3;
          const h = raycaster.intersectObject(m, false)[0];
          if (h && (back ? h.point.z < centre.z : h.point.z > centre.z)) return y;
        }
        return centre.y + 0.25;
      };
      const frontTop = scan(false), backTop = scan(true);
      // The polo's front scan stops at the collar; its back scan at the top of the collar.
      const neckFrontY = g === 'polo' ? frontTop - 0.01 : frontTop - 0.012;
      const neckBackY = g === 'polo' ? backTop - 0.045 : backTop - 0.012;
      const tipping = new THREE.Group();
      group.add(tipping);
      // sleeve logo spots: a little over halfway from the shoulder to the hem, on the outside
      const sleeves: Record<string, THREE.Vector3> = {};
      const pa = m.geometry.getAttribute('position'), v = new THREE.Vector3();
      for (const sign of [1, -1]) {
        const shoulder = new THREE.Vector3(sign * 0.2, neckFrontY - 0.03, centre.z);
        let far = shoulder.clone(), fd = 0;
        for (let i = 0; i < pa.count; i++) {
          v.fromBufferAttribute(pa, i).applyMatrix4(m.matrixWorld);
          if (v.x * sign < 0.3 || v.y < centre.y - 0.1) continue;
          const d = v.distanceTo(shoulder);
          if (d > fd) { fd = d; far = v.clone(); }
        }
        sleeves[String(sign)] = shoulder.clone().lerp(far, 0.62);
      }
      return { group, mesh: m, fabric, centre, neckFrontY, neckBackY, tipping, sleeves };
    })());
    return models.get(g)!;
  }

  let cur: Garment3D | null = null;
  let curId: GarmentId | null = null;
  let state: State3D | null = null;
  const decalGroup = new THREE.Group();
  scene.add(decalGroup);
  let framed = false;

  function frame(gm: Garment3D) {
    const box = new THREE.Box3().setFromObject(gm.group);
    blob.position.set(gm.centre.x, box.min.y - 0.06, gm.centre.z);
    if (framed) return;
    framed = true;
    const size = box.getSize(new THREE.Vector3());
    const fov = (camera.fov * Math.PI) / 180;
    const fit = Math.max(size.y / 2 / Math.tan(fov / 2), size.x / 2 / Math.tan(fov / 2) / Math.max(0.5, camera.aspect)) * 1.18 + size.z / 2;
    controls.target.set(gm.centre.x, gm.centre.y, gm.centre.z);
    camera.position.set(gm.centre.x, gm.centre.y + 0.1, gm.centre.z + (facing === 'back' ? -fit : fit));
    controls.maxDistance = fit * 1.4;
  }

  // ---------- tipping on polo cuffs and collar ----------

  /** A thin ribbon following points on the surface, lifted slightly off it. */
  function ribbon(points: THREE.Vector3[], normals: THREE.Vector3[], width: number, colour: string, closed: boolean) {
    const pos: number[] = [], idx: number[] = [];
    const n = points.length;
    for (let i = 0; i < n; i++) {
      const p = points[i], nn = normals[i];
      const next = points[(i + 1) % n], prev = points[(i - 1 + n) % n];
      const t = (closed || (i > 0 && i < n - 1) ? next.clone().sub(prev) : i === 0 ? next.clone().sub(p) : p.clone().sub(prev)).normalize();
      const side = new THREE.Vector3().crossVectors(nn, t).normalize().multiplyScalar(width / 2);
      const q = p.clone().addScaledVector(nn, 0.0012);
      pos.push(...q.clone().add(side).toArray(), ...q.clone().sub(side).toArray());
    }
    const segs = closed ? n : n - 1;
    for (let i = 0; i < segs; i++) {
      const a = i * 2, b = ((i + 1) % n) * 2;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: colour, roughness: 0.85, side: THREE.DoubleSide }));
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    return mesh;
  }

  /** Points round a sleeve: slice the sleeve with a plane near its hem, keep the outer ring. */
  function cuffRing(gm: Garment3D, sign: number, inset: number) {
    const m = gm.mesh;
    const geo = m.geometry, p = geo.getAttribute('position'), idx = geo.getIndex()!;
    const v = new THREE.Vector3();
    // the sleeve runs from the shoulder out to its hem; find the hem as the furthest point along it
    const shoulder = new THREE.Vector3(sign * 0.2, gm.neckFrontY - 0.03, gm.centre.z);
    let far = shoulder.clone(), fd = 0;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld);
      if (v.x * sign < 0.3 || v.y < gm.centre.y - 0.1) continue;
      const d = v.distanceTo(shoulder);
      if (d > fd) { fd = d; far = v.clone(); }
    }
    const axis = far.clone().sub(shoulder).setZ(0).normalize();
    let max = -1e9;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld);
      if (v.x * sign > 0.3 && v.y > gm.centre.y - 0.1) max = Math.max(max, v.dot(axis));
    }
    const plane = max - inset;
    const pts: THREE.Vector3[] = [];
    const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
    for (let t = 0; t < idx.count; t += 3) {
      A.fromBufferAttribute(p, idx.getX(t)).applyMatrix4(m.matrixWorld);
      B.fromBufferAttribute(p, idx.getX(t + 1)).applyMatrix4(m.matrixWorld);
      C.fromBufferAttribute(p, idx.getX(t + 2)).applyMatrix4(m.matrixWorld);
      if (A.x * sign < 0.28 || A.y < gm.centre.y - 0.12) continue;
      const da = A.dot(axis) - plane, db = B.dot(axis) - plane, dc = C.dot(axis) - plane;
      for (const [P, Q, dp, dq] of [[A, B, da, db], [B, C, db, dc], [C, A, dc, da]] as const)
        if (dp * dq < 0) pts.push(P.clone().lerp(Q, dp / (dp - dq)));
    }
    if (pts.length < 8) return null;
    const c = pts.reduce((s, q) => s.add(q), new THREE.Vector3()).multiplyScalar(1 / pts.length);
    // two basis vectors in the plane
    const u = new THREE.Vector3(0, 0, 1).cross(axis).normalize(), w = axis.clone().cross(u).normalize();
    const bins = 72, best: (THREE.Vector3 | null)[] = new Array(bins).fill(null);
    for (const q of pts) {
      const d = q.clone().sub(c);
      const ang = Math.atan2(d.dot(w), d.dot(u));
      const k = Math.min(bins - 1, Math.floor(((ang + Math.PI) / (2 * Math.PI)) * bins));
      if (!best[k] || d.length() > best[k]!.clone().sub(c).length()) best[k] = q;
    }
    const ring = best.filter(Boolean) as THREE.Vector3[];
    const normals = ring.map((q) => q.clone().sub(c).projectOnPlane(axis).normalize());
    return { ring, normals };
  }

  /** Collar edge: rays from the camera side onto the collar at hand-picked points (front and back). */
  function collarEdge(gm: Garment3D) {
    const m = gm.mesh;
    const pts: THREE.Vector3[] = [], normals: THREE.Vector3[] = [];
    // Walk round the neck: for each angle, cast from outside towards the neck axis at a height
    // just below the collar's outer edge and keep the hit nearest the top.
    const cz = gm.centre.z;
    for (let k = 0; k <= 64; k++) {
      const a = (0.06 + (k / 64) * 1.88) * Math.PI; // from the front, round the back, to the front again
      const dir = new THREE.Vector3(Math.sin(a), 0, Math.cos(a));
      // scan down: the collar lies on top of the shirt, so at its outer edge the hit steps inwards
      let found: THREE.Intersection | null = null;
      let prev: THREE.Intersection | null = null;
      const frontish = Math.cos(a) > 0.55;
      for (let y = gm.neckBackY + 0.08; frontish && y > gm.neckFrontY - 0.13; y -= 0.0015) {
        raycaster.set(new THREE.Vector3(0, y, cz).addScaledVector(dir, 0.5), dir.clone().negate());
        raycaster.far = 0.5;
        const h = raycaster.intersectObject(m, false)[0] || null;
        if (h && prev) {
          const r = Math.hypot(h.point.x, h.point.z - cz), rp = Math.hypot(prev.point.x, prev.point.z - cz);
          if (rp - r > 0.0014 && rp < 0.2) { found = prev; break; }
        }
        prev = h;
      }
      if (!found) {
        // over the shoulders the collar lies flat: march outwards from above and look for the step down
        let pv: THREE.Intersection | null = null;
        for (let r = 0.06; r < 0.17; r += 0.0015) {
          const at = new THREE.Vector3(0, gm.neckBackY + 0.3, cz).addScaledVector(dir, r);
          raycaster.set(at, new THREE.Vector3(0, -1, 0));
          raycaster.far = 0.6;
          const h = raycaster.intersectObject(m, false)[0] || null;
          if (h && pv && pv.point.y - h.point.y > 0.0014 && pv.point.y > gm.neckFrontY - 0.05) found = pv; // keep the outermost step
          pv = h;
        }
      }
      if (found && found.face) {
        pts.push(found.point.clone());
        normals.push(found.face.normal.clone().transformDirection(m.matrixWorld));
      }
    }
    // drop spikes where the two scans meet, then smooth
    const keep: number[] = [];
    for (let i = 0; i < pts.length; i++) {
      const nb = [pts[i - 2], pts[i - 1], pts[i + 1], pts[i + 2]].filter(Boolean);
      const med = nb.map((q) => q.y).sort((x, y) => x - y)[Math.floor(nb.length / 2)];
      if (Math.abs(pts[i].y - med) < 0.008) keep.push(i);
    }
    const P = keep.map((i) => pts[i]), N = keep.map((i) => normals[i]);
    const sm = P.map((_, i) => {
      const w = [P[i - 1], P[i], P[i + 1]].filter(Boolean);
      return w.reduce((acc, q) => acc.add(q), new THREE.Vector3()).multiplyScalar(1 / w.length);
    });
    return { pts: sm, normals: N };
  }

  function buildTipping(gm: Garment3D, stripes: string[]) {
    gm.tipping.clear();
    if (!stripes.length) return;
    const [a, b] = stripes;
    for (const sign of [1, -1]) {
      for (const [inset, col, wd] of [[0.012, a, 0.004], [0.0165, b, 0.003], [0.021, a, 0.004]] as const) {
        const r = cuffRing(gm, sign, inset);
        if (r) gm.tipping.add(ribbon(r.ring, r.normals, wd, col, true));
      }
    }
    const edge = collarEdge(gm);
    if (edge.pts.length > 8) {
      // stripes just inside the edge, following the collar up from it
      const lift = (d: number) => edge.pts.map((p) => p.clone().add(new THREE.Vector3(0, d, 0)));
      gm.tipping.add(ribbon(lift(0.004), edge.normals, 0.0032, a, false));
      gm.tipping.add(ribbon(lift(0.0072), edge.normals, 0.0022, b, false));
      gm.tipping.add(ribbon(lift(0.0102), edge.normals, 0.0032, a, false));
    }
  }

  // ---------- decals ----------

  function placeOf(l: Layer3D, g: GarmentId, gm: Garment3D) {
    const ph = garmentPhotos[g][l.view];
    const back = l.view === 'back';
    const x = ((l.x - ph.cx) / UPM) * (back ? -1 : 1);
    const y = (back ? gm.neckBackY : gm.neckFrontY) - (l.y - ph.neckY) / UPM;
    const sleeve = l.placement?.includes('sleeve') ? (l.placement.startsWith('left') ? 1 : -1) : 0;
    if (sleeve) {
      const spot = gm.sleeves[String(sleeve)];
      const from = spot.clone().add(new THREE.Vector3(sleeve * 0.6, 0.1, 0.25));
      return { from, dir: spot.clone().sub(from).normalize() };
    }
    return { from: new THREE.Vector3(x, y, back ? gm.centre.z - 1 : gm.centre.z + 1), dir: new THREE.Vector3(0, 0, back ? 1 : -1) };
  }

  interface Art { key: string; mat: THREE.MeshStandardMaterial; shadow: THREE.MeshBasicMaterial | null }
  const artCache = new Map<number, Art>();
  const artKey = (l: Layer3D) => [l.kind, l.method, l.src?.length, l.src?.slice(-40), l.text, l.font, l.colour, l.nw, l.nh].join('|');
  async function artFor(l: Layer3D) {
    const key = artKey(l);
    const have = artCache.get(l.id);
    if (have && have.key === key) return have;
    const art = await artCanvas(l);
    const map = new THREE.CanvasTexture(art.map);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
    const emb = l.method === 'embroidery';
    const mat = new THREE.MeshStandardMaterial({
      map, transparent: true, alphaTest: 0.4, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6,
      roughness: emb ? 0.42 : 0.6, metalness: 0,
      ...(art.bump ? { bumpMap: new THREE.CanvasTexture(art.bump), bumpScale: 2.4 } : {}),
    });
    const shadow = emb
      ? new THREE.MeshBasicMaterial({ map, color: '#000', transparent: true, opacity: 0.28, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5 })
      : null;
    const out = { key, mat, shadow };
    artCache.set(l.id, out);
    return out;
  }

  // keep only the triangles facing the way we projected (drops the far side of the cloth)
  function frontFaces(dg: THREE.BufferGeometry, dir: THREE.Vector3) {
    const pos = dg.getAttribute('position'), nor = dg.getAttribute('normal'), uv = dg.getAttribute('uv');
    const keep: number[] = [];
    for (let t = 0; t < pos.count; t += 3) {
      let d = 0;
      for (let k = 0; k < 3; k++) d -= nor.getX(t + k) * dir.x + nor.getY(t + k) * dir.y + nor.getZ(t + k) * dir.z;
      if (d > -0.3) keep.push(t, t + 1, t + 2);
    }
    if (keep.length === pos.count) return dg;
    const out = new THREE.BufferGeometry();
    for (const [name, a] of [['position', pos], ['normal', nor], ['uv', uv]] as const) {
      const arr = new Float32Array(keep.length * a.itemSize);
      keep.forEach((i, j) => { for (let c = 0; c < a.itemSize; c++) arr[j * a.itemSize + c] = a.array[i * a.itemSize + c]; });
      out.setAttribute(name, new THREE.BufferAttribute(arr, a.itemSize));
    }
    dg.dispose();
    return out;
  }

  async function decalFor(l: Layer3D, g: GarmentId, gm: Garment3D) {
    const { from, dir } = placeOf(l, g, gm);
    raycaster.set(from, dir);
    raycaster.far = 3;
    const hit = raycaster.intersectObject(gm.mesh, false)[0];
    if (!hit) return [];
    const art = await artFor(l);
    const helper = new THREE.Object3D();
    helper.position.copy(hit.point);
    helper.lookAt(hit.point.clone().sub(dir));
    helper.rotateZ((-l.rot * Math.PI) / 180);
    const w = (l.nw * l.scale) / UPM, h = (l.nh * l.scale) / UPM;
    // deep enough that the art wraps round the curve of the chest, not so deep it reaches the back panel
    const size = new THREE.Vector3(w, h, Math.min(0.14, Math.max(0.08, Math.max(w, h) * 0.9)));
    const dg = frontFaces(new DecalGeometry(gm.mesh, hit.point, helper.rotation, size), dir);
    if (!dg.getAttribute('position').count) { dg.dispose(); return []; }
    const made: THREE.Mesh[] = [];
    const mesh = new THREE.Mesh(dg, art.mat);
    mesh.renderOrder = 3;
    mesh.userData.layerId = l.id;
    made.push(mesh);
    if (art.shadow) {
      const s2 = new THREE.Mesh(dg, art.shadow);
      s2.position.set(0.0006, -0.0012, 0);
      s2.renderOrder = 2;
      s2.userData.layerId = l.id;
      made.push(s2);
    }
    return made;
  }

  function dropDecals(id?: number) {
    for (const c of [...decalGroup.children]) {
      if (id !== undefined && c.userData.layerId !== id) continue;
      if (!c.userData.shared) (c as THREE.Mesh).geometry.dispose();
      decalGroup.remove(c);
    }
  }

  let decalToken = 0;
  async function buildDecals(s: State3D, gm: Garment3D) {
    const token = ++decalToken;
    const made: THREE.Mesh[] = [];
    for (const l of s.layers) {
      const ms = await decalFor(l, s.garment, gm);
      if (token !== decalToken) return;
      made.push(...ms);
    }
    for (const id of [...artCache.keys()]) if (!s.layers.some((l) => l.id === id)) artCache.delete(id);
    dropDecals();
    markShared(made);
    made.forEach((m) => decalGroup.add(m));
    highlight();
  }
  // shadow copies share their geometry with the decal; only dispose it once
  function markShared(ms: THREE.Mesh[]) {
    const seen = new Set<THREE.BufferGeometry>();
    for (const m of ms) { if (seen.has(m.geometry)) m.userData.shared = true; seen.add(m.geometry); }
  }

  // ---------- picking and dragging logos on the 3D shirt ----------

  let selectedId: number | null = null;
  const selMat = new THREE.MeshBasicMaterial({ color: '#7a52c7', transparent: true, opacity: 0.22, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -7 });
  function highlight() {
    for (const c of [...decalGroup.children]) if (c.userData.sel) decalGroup.remove(c);
    if (selectedId === null) return;
    for (const c of [...decalGroup.children]) {
      const m = c as THREE.Mesh;
      if (m.userData.layerId !== selectedId || m.material === artCache.get(selectedId)?.shadow) continue;
      const o = new THREE.Mesh(m.geometry, selMat);
      o.userData = { layerId: selectedId, sel: true, shared: true };
      o.renderOrder = 4;
      decalGroup.add(o);
    }
  }

  const pointer = new THREE.Vector2();
  function rayFrom(e: { clientX: number; clientY: number }) {
    const r = renderer.domElement.getBoundingClientRect();
    pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
    raycaster.far = 10;
  }

  /** Photo-stage coordinates for a point on the 3D shirt. */
  function toStage(p: THREE.Vector3, g: GarmentId, gm: Garment3D) {
    const back = p.z < gm.centre.z;
    const view: ViewId = back ? 'back' : 'front';
    const ph = garmentPhotos[g][view];
    return {
      view,
      x: ph.cx + p.x * UPM * (back ? -1 : 1),
      y: ph.neckY + ((back ? gm.neckBackY : gm.neckFrontY) - p.y) * UPM,
    };
  }

  let drag: { id: number; pointerId: number; moved: boolean } | null = null;
  let dragBusy = false;
  let dragNext: Layer3D | null = null;
  async function redrawOne(l: Layer3D) {
    if (!cur || !state) return;
    if (dragBusy) { dragNext = l; return; }
    dragBusy = true;
    const ms = await decalFor(l, state.garment, cur);
    dropDecals(l.id);
    markShared(ms);
    ms.forEach((m) => decalGroup.add(m));
    highlight();
    dragBusy = false;
    if (dragNext) { const n = dragNext; dragNext = null; void redrawOne(n); }
  }

  const canvas = renderer.domElement;
  canvas.addEventListener('pointerdown', (e) => {
    if (!state || !e.isPrimary) return;
    rayFrom(e);
    const hit = raycaster.intersectObjects(decalGroup.children, false)[0];
    if (!hit) return;
    const id = hit.object.userData.layerId as number;
    selectedId = id;
    highlight();
    hooks.onSelect?.(id);
    drag = { id, pointerId: e.pointerId, moved: false };
    controls.enabled = false;
    canvas.setPointerCapture(e.pointerId);
    e.stopImmediatePropagation();
  }, { capture: true });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.pointerId || !state || !cur) return;
    rayFrom(e);
    const hit = raycaster.intersectObject(cur.mesh, false)[0];
    if (!hit) return;
    const at = toStage(hit.point, state.garment, cur);
    const l = state.layers.find((x) => x.id === drag!.id);
    if (!l) return;
    Object.assign(l, at, { placement: undefined });
    drag.moved = true;
    hooks.onMove?.(l.id, at.x, at.y, at.view);
    void redrawOne(l);
  });
  const endDrag = (e: PointerEvent) => {
    if (!drag || e.pointerId !== drag.pointerId) return;
    const moved = drag.moved;
    drag = null;
    controls.enabled = true;
    if (moved) hooks.onMoveEnd?.();
  };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);
  canvas.addEventListener('wheel', (e) => {
    if (!state || selectedId === null) return;
    rayFrom(e);
    const hit = raycaster.intersectObjects(decalGroup.children, false)[0];
    if (!hit || hit.object.userData.layerId !== selectedId) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    hooks.onScale?.(selectedId, e.deltaY < 0 ? 1.06 : 1 / 1.06);
  }, { capture: true, passive: false });

  // ---------- update ----------

  let lastTip = '';
  async function update(s: State3D) {
    state = s;
    if (s.selected !== undefined && s.selected !== selectedId) { selectedId = s.selected; }
    const gm = await loadGarment(s.garment);
    if (state !== s) return; // a newer update arrived while loading
    if (curId !== s.garment) {
      if (cur) scene.remove(cur.group);
      cur = gm;
      curId = s.garment;
      scene.add(gm.group);
      frame(gm);
      lastTip = '';
      hooks.onReady?.();
    }
    gm.fabric.color.set(s.colour);
    gm.fabric.sheenColor.set(s.colour).lerp(new THREE.Color('#ffffff'), 0.25);
    const tipKey = s.garment === 'polo' ? s.tipping.join() : '';
    if (tipKey !== lastTip) { lastTip = tipKey; buildTipping(gm, s.garment === 'polo' ? s.tipping : []); }
    if (!drag) await buildDecals(s, gm);
  }

  let facing: ViewId = 'front';
  function setView(v: ViewId) {
    if (v === facing) return;
    facing = v;
    const t = controls.target;
    const dist = camera.position.distanceTo(t);
    const goal = new THREE.Vector3(t.x, t.y + 0.1, t.z + (v === 'back' ? -dist : dist));
    const startPos = camera.position.clone();
    const t0 = performance.now();
    const step = () => {
      const k = Math.min(1, (performance.now() - t0) / 600);
      const e = k * k * (3 - 2 * k);
      const p = startPos.clone().lerp(goal, e);
      p.x = t.x + Math.sin(e * Math.PI) * dist * (v === 'back' ? 1 : -1);
      p.sub(t).setLength(dist).add(t);
      camera.position.copy(p);
      if (k < 1) requestAnimationFrame(step);
    };
    step();
  }

  function resize() {
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(host);
  resize();

  let running = true;
  const loop = () => {
    if (!running) return;
    controls.update();
    renderer.render(scene, camera);
    requestAnimationFrame(loop);
  };
  loop();

  return {
    update,
    setView,
    select: (id: number | null) => { selectedId = id; highlight(); },
    pause: () => { running = false; },
    resume: () => { if (!running) { running = true; loop(); } },
  };
}
