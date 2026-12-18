// 3D view for the Design Studio. Loaded only when the customer opens it.
//
// The garment is a CLO-made T-shirt (MIT licence, see src/data/studio-photos.md)
// reshaped to a crew neck. The polo is the same body with a collar, placket and
// buttons built here in code. Logos are projected onto the cloth as decals,
// with a raised, stitched look for embroidery and a flat film for DTF.

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { DecalGeometry } from 'three/examples/jsm/geometries/DecalGeometry.js';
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
}

const MODEL = '/media/studio/tee-3d.glb';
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

export async function mount3D(host: HTMLElement) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.05;
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;
  const key = new THREE.DirectionalLight(0xffffff, 1.6);
  key.position.set(0.8, 1.6, 1.4);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xffffff, 0.5);
  rim.position.set(-1, 1.2, -1.2);
  scene.add(rim);

  const camera = new THREE.PerspectiveCamera(28, 1, 0.05, 20);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.enablePan = false;
  controls.minDistance = 0.45;
  controls.maxDistance = 2.4;
  controls.minPolarAngle = Math.PI * 0.2;
  controls.maxPolarAngle = Math.PI * 0.75;

  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  const gltf = await loader.loadAsync(MODEL);
  const garment = gltf.scene;
  scene.add(garment);

  const fabric = new THREE.MeshPhysicalMaterial({
    color: '#ffffff', roughness: 0.92, metalness: 0, sheen: 0.3, sheenRoughness: 0.8,
    sheenColor: new THREE.Color('#ffffff'), side: THREE.DoubleSide,
  });
  const meshes: Record<string, THREE.Mesh[]> = {};
  garment.traverse((o) => {
    if (!(o as THREE.Mesh).isMesh) return;
    const m = o as THREE.Mesh;
    m.material = fabric;
    const part = (m.parent && m.parent !== garment ? m.parent.name : m.name).replace(/_\d+$/, '');
    (meshes[part] ||= []).push(m);
  });
  const all = (...parts: string[]) => parts.flatMap((p) => meshes[p] || []);
  const body = all('front', 'back', 'sleeveL', 'sleeveR');
  const ribs = all('ribFrontL', 'ribFrontR', 'ribBack');

  // Landmarks of the 3D garment.
  garment.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(garment);
  const centre = box.getCenter(new THREE.Vector3());
  const ribPts: THREE.Vector3[] = [];
  for (const m of ribs) {
    const p = m.geometry.getAttribute('position');
    for (let i = 0; i < p.count; i++) ribPts.push(new THREE.Vector3().fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld));
  }
  const near0 = ribPts.filter((v) => Math.abs(v.x) < 0.012);
  const neckFrontY = Math.min(...near0.filter((v) => v.z > centre.z).map((v) => v.y));
  const neckBackY = Math.min(...near0.filter((v) => v.z < centre.z).map((v) => v.y));
  const neckZ = (Math.max(...near0.map((v) => v.z)) + Math.min(...near0.map((v) => v.z))) / 2;

  controls.target.set(centre.x, centre.y + 0.02, centre.z);
  camera.position.set(centre.x, centre.y + 0.1, centre.z + 1.95);

  const raycaster = new THREE.Raycaster();
  const decalGroup = new THREE.Group();
  scene.add(decalGroup);
  const poloGroup = new THREE.Group();
  scene.add(poloGroup);

  let state: State3D | null = null;
  let knitFor: GarmentId | null = null;

  // ---------- polo parts ----------

  /** The neckline as a loop of points, from the bottom edge of the neck rib. */
  function neckLoop() {
    const bins = 96;
    const best: (THREE.Vector3 | null)[] = new Array(bins).fill(null);
    for (const v of ribPts) {
      const a = Math.atan2(v.x, v.z - neckZ);
      const k = Math.min(bins - 1, Math.floor(((a + Math.PI) / (Math.PI * 2)) * bins));
      if (!best[k] || v.y < best[k]!.y) best[k] = v;
    }
    const pts = best.map((v, k) => v || best[(k + 1) % bins] || best[(k + bins - 1) % bins]!);
    // smooth
    return pts.map((_, k) => {
      const s = new THREE.Vector3();
      for (let j = -2; j <= 2; j++) s.add(pts[(k + j + bins) % bins]);
      return s.multiplyScalar(1 / 5);
    });
  }

  function surfaceAlong(from: THREE.Vector3, dir: THREE.Vector3) {
    raycaster.set(from, dir);
    raycaster.far = 1;
    return raycaster.intersectObjects(body, false)[0] || null;
  }

  function buildPolo(colour: string, tipping: string[]) {
    poloGroup.clear();
    const loop = neckLoop();
    // order from the front-left opening, round the back, to the front-right opening
    const withAngle = loop.map((p) => ({ p, a: Math.atan2(p.x, p.z - neckZ) }));
    const gap = 0.16; // radians each side of centre front left open for the placket
    const seq = withAngle
      .map((o) => ({ ...o, a2: o.a < 0 ? o.a + Math.PI * 2 : o.a }))
      .filter((o) => o.a2 > gap && o.a2 < Math.PI * 2 - gap)
      .sort((u, v) => u.a2 - v.a2);
    const up = new THREE.Vector3(0, 1, 0);
    const rows: THREE.Vector3[][] = [];
    const prof = 7;
    seq.forEach(({ p, a2 }, i) => {
      const n = new THREE.Vector3(p.x, 0, p.z - neckZ).normalize();
      // 0 at the front ends, 1 by the shoulders and back
      const toEnd = Math.min(a2 - gap, Math.PI * 2 - gap - a2);
      const f = THREE.MathUtils.smoothstep(toEnd, 0, 0.9);
      const toCentre = new THREE.Vector3(-Math.sign(p.x), 0, 0);
      const B = p.clone();
      const S = B.clone().addScaledVector(up, 0.026).addScaledVector(n, -0.003);
      const F = S.clone().addScaledVector(up, 0.004).addScaledVector(n, 0.007);
      // fall: rests on the shoulders, longer and pointing down at the front
      const E = B.clone().addScaledVector(n, 0.04 * f + 0.022 * (1 - f)).addScaledVector(up, -0.03 * f - 0.07 * (1 - f))
        .addScaledVector(toCentre, 0.012 * (1 - f));
      const M = F.clone().lerp(E, 0.5).addScaledVector(n, 0.008).addScaledVector(up, 0.004);
      // keep the fall on top of the cloth: push out from the chest or up from the shoulder
      for (const P of [M, E]) {
        const out = new THREE.Vector3(P.x, 0, P.z - neckZ).normalize();
        const hit = surfaceAlong(P.clone().addScaledVector(out, 0.06), out.clone().negate());
        if (hit && hit.distance < 0.11) {
          const r = new THREE.Vector2(P.x, P.z - neckZ).length();
          const rh = new THREE.Vector2(hit.point.x, hit.point.z - neckZ).length();
          if (r < rh + 0.004) P.addScaledVector(out, rh + 0.004 - r);
        }
        const down = surfaceAlong(P.clone().addScaledVector(up, 0.08), up.clone().negate());
        if (down && down.distance < 0.084 && Math.abs(out.x) > 0.6) P.y = Math.max(P.y, down.point.y + 0.004);
      }
      const curve = new THREE.CatmullRomCurve3([B, S, F, M, E]);
      rows.push(curve.getPoints(prof - 1));
      void i;
    });
    const cols = rows.length;
    const pos: number[] = [], uv: number[] = [], idx: number[] = [];
    rows.forEach((r, i) => r.forEach((v, j) => { pos.push(v.x, v.y, v.z); uv.push(i / (cols - 1), j / (prof - 1)); }));
    for (let i = 0; i < cols - 1; i++)
      for (let j = 0; j < prof - 1; j++) {
        const a = i * prof + j, b = (i + 1) * prof + j;
        idx.push(a, b, a + 1, b, b + 1, a + 1);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    // collar texture: shirt colour with knitted tipping near the outer edge
    const c = document.createElement('canvas');
    c.width = 16;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = colour;
    ctx.fillRect(0, 0, 16, 256);
    if (tipping.length) {
      const [t1, t2] = tipping;
      ctx.fillStyle = t1; ctx.fillRect(0, 256 * 0.88, 16, 256 * 0.022);
      ctx.fillStyle = t2; ctx.fillRect(0, 256 * 0.905, 16, 256 * 0.018);
      ctx.fillStyle = t1; ctx.fillRect(0, 256 * 0.926, 16, 256 * 0.022);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.flipY = false;
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.MeshPhysicalMaterial({
      map: tex, roughness: 0.9, sheen: 0.5, sheenRoughness: 0.8, side: THREE.DoubleSide,
      normalMap: fabric.normalMap, normalScale: new THREE.Vector2(0.4, 0.4),
    });
    poloGroup.add(new THREE.Mesh(g, mat));

    // placket and buttons, drawn as a decal on the chest
    const pc = document.createElement('canvas');
    pc.width = 128;
    pc.height = 512;
    const px = pc.getContext('2d')!;
    const dark = 'rgba(0,0,0,0.35)';
    px.strokeStyle = dark;
    px.lineWidth = 3;
    px.strokeRect(14, -10, 100, 470);
    px.setLineDash([7, 6]);
    px.lineWidth = 2;
    px.strokeStyle = 'rgba(0,0,0,0.25)';
    px.strokeRect(24, -10, 80, 458);
    px.setLineDash([]);
    for (const y of [120, 300]) {
      px.beginPath();
      px.arc(64, y, 20, 0, Math.PI * 2);
      px.fillStyle = 'rgba(255,255,255,0.35)';
      px.fill();
      px.strokeStyle = dark;
      px.lineWidth = 3;
      px.stroke();
      px.fillStyle = dark;
      for (const [dx, dy] of [[-6, -6], [6, -6], [-6, 6], [6, 6]]) {
        px.beginPath(); px.arc(64 + dx, y + dy, 3, 0, Math.PI * 2); px.fill();
      }
    }
    const ptex = new THREE.CanvasTexture(pc);
    ptex.colorSpace = THREE.SRGBColorSpace;
    const pmat = new THREE.MeshStandardMaterial({
      map: ptex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, roughness: 0.9,
    });
    const top = neckFrontY + 0.004;
    const h = 0.15, w = 0.034;
    const hit = surfaceAlong(new THREE.Vector3(0, top - h / 2, centre.z + 1), new THREE.Vector3(0, 0, -1));
    if (hit) {
      const o = new THREE.Euler(0, 0, 0);
      for (const m of all('front')) {
        const dg = new DecalGeometry(m, hit.point, o, new THREE.Vector3(w, h, 0.06));
        poloGroup.add(new THREE.Mesh(dg, pmat));
      }
    }
  }

  // ---------- decals ----------

  function placeOf(l: Layer3D, g: GarmentId) {
    const ph = garmentPhotos[g][l.view];
    const back = l.view === 'back';
    const x = ((l.x - ph.cx) / UPM) * (back ? -1 : 1);
    const y = (back ? neckBackY : neckFrontY) - (l.y - ph.neckY) / UPM;
    const sleeve = l.placement?.includes('sleeve') ? (l.placement.startsWith('left') ? 1 : -1) : 0;
    if (sleeve) {
      const dir = new THREE.Vector3(-sleeve, 0, -0.35).normalize();
      const from = new THREE.Vector3(sleeve * 1, y, centre.z + 0.35);
      return { from, dir };
    }
    return { from: new THREE.Vector3(x, y, back ? centre.z - 1 : centre.z + 1), dir: new THREE.Vector3(0, 0, back ? 1 : -1) };
  }

  let decalToken = 0;
  async function buildDecals(s: State3D) {
    const token = ++decalToken;
    const made: THREE.Mesh[] = [];
    for (const l of s.layers) {
      const { from, dir } = placeOf(l, s.garment);
      raycaster.set(from, dir);
      raycaster.far = 3;
      const hit = raycaster.intersectObjects(body, false)[0];
      if (!hit) continue;
      const art = await artCanvas(l);
      if (token !== decalToken) return;
      const map = new THREE.CanvasTexture(art.map);
      map.colorSpace = THREE.SRGBColorSpace;
      map.anisotropy = 4;
      const emb = l.method === 'embroidery';
      const mat = new THREE.MeshStandardMaterial({
        map, transparent: true, alphaTest: 0.4, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6,
        roughness: emb ? 0.45 : 0.62, metalness: 0,
        ...(art.bump ? { bumpMap: new THREE.CanvasTexture(art.bump), bumpScale: 2.2 } : {}),
      });
      const helper = new THREE.Object3D();
      helper.position.copy(hit.point);
      helper.lookAt(hit.point.clone().sub(dir));
      helper.rotateZ((-l.rot * Math.PI) / 180);
      const size = new THREE.Vector3((l.nw * l.scale) / UPM, (l.nh * l.scale) / UPM, 0.08);
      const targets = body.filter((m) => !(l.view === 'front' ? /back/ : /front/).test(m.parent?.name || m.name));
      for (const m of targets) {
        const dg = new DecalGeometry(m, hit.point, helper.rotation, size);
        if (!dg.getAttribute('position').count) continue;
        const mesh = new THREE.Mesh(dg, mat);
        mesh.renderOrder = emb ? 3 : 2;
        made.push(mesh);
      }
      if (emb) {
        // a soft shadow under the stitches
        const sh = new THREE.MeshBasicMaterial({
          map, color: '#000', transparent: true, opacity: 0.25, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5,
        });
        for (const m of made.slice(-targets.length)) {
          const s2 = new THREE.Mesh(m.geometry, sh);
          s2.position.set(0.0006, -0.0012, 0);
          s2.renderOrder = 1;
          made.push(s2);
        }
      }
    }
    if (token !== decalToken) return;
    decalGroup.children.forEach((c) => (c as THREE.Mesh).geometry.dispose());
    decalGroup.clear();
    made.forEach((m) => decalGroup.add(m));
  }

  // ---------- update loop ----------

  function update(s: State3D) {
    const prev = state;
    state = s;
    if (knitFor !== s.garment) {
      knitFor = s.garment;
      fabric.normalMap?.dispose();
      fabric.normalMap = knitNormal(s.garment);
      fabric.normalScale.set(0.35, 0.35);
      fabric.needsUpdate = true;
    }
    fabric.color.set(s.colour);
    fabric.sheenColor.set(s.colour).lerp(new THREE.Color('#ffffff'), 0.2);
    const polo = s.garment === 'polo';
    ribs.forEach((m) => (m.visible = !polo));
    if (polo && (!prev || prev.garment !== 'polo' || prev.colour !== s.colour || prev.tipping.join() !== s.tipping.join())) buildPolo(s.colour, s.tipping);
    poloGroup.visible = polo;
    void buildDecals(s);
  }

  let facing: ViewId = 'front';
  function setView(v: ViewId) {
    if (v === facing) return;
    facing = v;
    const t = controls.target;
    const dist = camera.position.distanceTo(t);
    const goal = new THREE.Vector3(t.x, t.y + 0.06, t.z + (v === 'back' ? -dist : dist));
    const startPos = camera.position.clone();
    const t0 = performance.now();
    const step = () => {
      const k = Math.min(1, (performance.now() - t0) / 600);
      const e = k * k * (3 - 2 * k);
      // swing round the side rather than through the shirt
      const p = startPos.clone().lerp(goal, e);
      const side = Math.sin(e * Math.PI) * dist;
      p.x = t.x + side * (v === 'back' ? 1 : -1);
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
  const ro = new ResizeObserver(resize);
  ro.observe(host);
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
    snapshot: () => {
      renderer.render(scene, camera);
      return renderer.domElement.toDataURL('image/png');
    },
    pause: () => { running = false; },
    resume: () => { if (!running) { running = true; loop(); } },
  };
}
