// Orvalta Design Studio: live garment designer.
// Customers pick colour, fabric and decoration, place logos or text on each
// side of the shirt, and see the price update as they go.

import { garments, methods, views, quantityTiers, vatRate } from '../../data/studio';
import type { MethodId, ViewId, PrintArea } from '../../data/studio';
import { garmentSvg } from './garment';
import { initTurnstile, turnstileToken, resetTurnstile } from '../turnstile';

const NS = 'http://www.w3.org/2000/svg';
const g = garments[0];

interface Layer {
  id: number;
  view: ViewId;
  kind: 'image' | 'text';
  /** Image data URL (possibly with the white background removed). */
  src?: string;
  /** The original upload, kept so background removal can be undone. */
  original?: string;
  removeBg?: boolean;
  naturalPx?: number;
  name: string;
  text?: string;
  font?: string;
  colour?: string;
  /** Natural size of the content at scale 1, in viewBox units. */
  nw: number;
  nh: number;
  x: number;
  y: number;
  scale: number;
  rot: number;
}

const state = {
  colour: g.colours[0].hex,
  colourName: g.colours[0].name,
  fabric: g.fabrics[0].id,
  method: 'dtf' as MethodId,
  view: 'front' as ViewId,
  layers: [] as Layer[],
  selected: null as number | null,
  qty: Object.fromEntries(g.sizes.map((s) => [s, 0])) as Record<string, number>,
};
let nextId = 1;

const $ = <T extends Element = HTMLElement>(sel: string, root: ParentNode = document) => root.querySelector<T>(sel)!;
const $$ = <T extends Element = HTMLElement>(sel: string, root: ParentNode = document) => Array.from(root.querySelectorAll<T>(sel));

const svg = $<SVGSVGElement>('[data-svg]');
const aed = (n: number) => 'AED ' + n.toLocaleString('en-AE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// ---------- geometry helpers ----------

const area = (v: ViewId = state.view): PrintArea => g.areas[v];
const unitsPerCm = (v: ViewId) => area(v).w / area(v).widthCm;
const widthCm = (l: Layer) => (l.nw * l.scale) / unitsPerCm(l.view);
const heightCm = (l: Layer) => (l.nh * l.scale) / unitsPerCm(l.view);
const maxScale = (l: Layer) => {
  const maxW = Math.min(methods[state.method].maxWidthCm, area(l.view).widthCm) * unitsPerCm(l.view);
  const maxH = area(l.view).h;
  return Math.min(maxW / l.nw, maxH / l.nh);
};
const minScale = (l: Layer) => (1.5 * unitsPerCm(l.view)) / l.nw; // 1.5 cm

/** Half extents of the rotated box. */
function halfExtents(l: Layer) {
  const w = l.nw * l.scale, h = l.nh * l.scale, r = (l.rot * Math.PI) / 180;
  return {
    hx: (Math.abs(w * Math.cos(r)) + Math.abs(h * Math.sin(r))) / 2,
    hy: (Math.abs(w * Math.sin(r)) + Math.abs(h * Math.cos(r))) / 2,
  };
}

function clamp(l: Layer) {
  l.scale = Math.max(minScale(l), Math.min(maxScale(l), l.scale));
  const a = area(l.view);
  const { hx, hy } = halfExtents(l);
  const minX = a.x + Math.min(hx, a.w / 2), maxX = a.x + a.w - Math.min(hx, a.w / 2);
  const minY = a.y + Math.min(hy, a.h / 2), maxY = a.y + a.h - Math.min(hy, a.h / 2);
  l.x = Math.max(minX, Math.min(maxX, l.x));
  l.y = Math.max(minY, Math.min(maxY, l.y));
}

function toSvgPoint(e: { clientX: number; clientY: number }) {
  const pt = svg.createSVGPoint();
  pt.x = e.clientX;
  pt.y = e.clientY;
  return pt.matrixTransform(svg.getScreenCTM()!.inverse());
}

// ---------- rendering ----------

function el<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number> = {}, parent?: Element) {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
  parent?.appendChild(n);
  return n;
}

function layerNode(l: Layer, forExport = false) {
  const grp = el('g', {
    transform: `translate(${l.x} ${l.y}) rotate(${l.rot}) scale(${l.scale})`,
    'data-layer': l.id,
    class: 'st-layer' + (forExport ? '' : ' is-live'),
  });
  if (state.method === 'embroidery') grp.setAttribute('filter', 'url(#st-stitch)');
  if (l.kind === 'image') {
    el('image', { href: l.src!, x: -l.nw / 2, y: -l.nh / 2, width: l.nw, height: l.nh, preserveAspectRatio: 'xMidYMid meet' }, grp);
  } else {
    const t = el('text', {
      x: 0, y: 0, 'text-anchor': 'middle', 'dominant-baseline': 'central',
      'font-family': l.font!, 'font-size': 40, 'font-weight': 700, fill: l.colour!,
    }, grp);
    t.textContent = l.text!;
  }
  // Invisible hit box so thin text and transparent logos are easy to grab.
  if (!forExport) el('rect', { x: -l.nw / 2, y: -l.nh / 2, width: l.nw, height: l.nh, fill: 'transparent' }, grp);
  return grp;
}

function defs(parent: Element) {
  const d = el('defs', {}, parent);
  // Embroidery look: slight thread texture and raised edge.
  d.insertAdjacentHTML('beforeend', `
    <filter id="st-stitch" x="-10%" y="-10%" width="120%" height="120%">
      <feTurbulence type="fractalNoise" baseFrequency="0.9 0.25" numOctaves="2" seed="3" result="noise"/>
      <feDisplacementMap in="SourceGraphic" in2="noise" scale="2.2" xChannelSelector="R" yChannelSelector="G" result="d"/>
      <feColorMatrix in="noise" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -0.6 0.45" result="grain"/>
      <feComposite in="grain" in2="d" operator="in" result="grainIn"/>
      <feMerge result="m"><feMergeNode in="d"/><feMergeNode in="grainIn"/></feMerge>
      <feGaussianBlur in="SourceAlpha" stdDeviation="0.7" result="b"/>
      <feSpecularLighting in="b" surfaceScale="2.5" specularConstant="0.28" specularExponent="18" lighting-color="#fff" result="spec">
        <feDistantLight azimuth="235" elevation="50"/>
      </feSpecularLighting>
      <feComposite in="spec" in2="SourceAlpha" operator="in" result="specIn"/>
      <feMerge><feMergeNode in="m"/><feMergeNode in="specIn"/></feMerge>
    </filter>`);
}

/** Builds a complete SVG of one side. Used for the stage, thumbnails and the mockup export. */
function buildSide(target: SVGSVGElement, v: ViewId, opts: { live?: boolean } = {}) {
  target.replaceChildren();
  defs(target);
  target.insertAdjacentHTML('beforeend', garmentSvg(v, state.colour));
  const a = area(v);
  if (opts.live) {
    el('rect', { x: a.x, y: a.y, width: a.w, height: a.h, rx: 4, class: 'st-area' }, target);
  }
  const layersG = el('g', { class: 'st-layers-g' }, target);
  for (const l of state.layers.filter((x) => x.view === v)) layersG.appendChild(layerNode(l, !opts.live));
  if (opts.live) drawSelection(target);
}

function drawSelection(target: SVGSVGElement) {
  const l = selectedLayer();
  if (!l || l.view !== state.view) return;
  const w = l.nw * l.scale, h = l.nh * l.scale;
  const sel = el('g', { transform: `translate(${l.x} ${l.y}) rotate(${l.rot})`, class: 'st-sel' }, target);
  el('rect', { x: -w / 2 - 3, y: -h / 2 - 3, width: w + 6, height: h + 6, class: 'st-sel-box' }, sel);
  el('line', { x1: 0, y1: -h / 2 - 3, x2: 0, y2: -h / 2 - 22, class: 'st-sel-stem' }, sel);
  el('circle', { cx: 0, cy: -h / 2 - 26, r: 9, class: 'st-handle st-handle-rot', 'data-handle': 'rot' }, sel);
  for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    el('circle', { cx: (sx * (w + 6)) / 2, cy: (sy * (h + 6)) / 2, r: 8, class: 'st-handle', 'data-handle': 'scale' }, sel);
  }
}

const selectedLayer = () => state.layers.find((l) => l.id === state.selected) || null;

function renderStage() {
  buildSide(svg, state.view, { live: true });
  $('[data-hint]').hidden = state.layers.some((l) => l.view === state.view);
  renderToolbar();
}

function renderThumbs() {
  for (const v of views) {
    const box = $(`[data-view-thumb="${v.id}"]`);
    let s = box.querySelector('svg') as SVGSVGElement | null;
    if (!s) {
      s = document.createElementNS(NS, 'svg');
      s.setAttribute('viewBox', '0 0 400 480');
      box.appendChild(s);
    }
    buildSide(s, v.id);
    // Avoid duplicate filter ids across thumbnails.
    s.querySelector('filter')?.setAttribute('id', `st-stitch-${v.id}`);
    s.querySelectorAll('[filter]').forEach((n) => n.setAttribute('filter', `url(#st-stitch-${v.id})`));
    $(`[data-view-dot="${v.id}"]`).hidden = !state.layers.some((l) => l.view === v.id);
  }
}

function renderToolbar() {
  const l = selectedLayer();
  const bar = $('[data-toolbar]');
  bar.hidden = !l || l.view !== state.view;
  if (l) $('[data-size-readout]').textContent = `${widthCm(l).toFixed(1)} × ${heightCm(l).toFixed(1)} cm`;
  renderWarning();
}

function renderWarning() {
  const w = $('[data-warning]');
  const l = selectedLayer();
  const msgs: string[] = [];
  if (l && l.kind === 'image' && l.naturalPx) {
    const dpi = l.naturalPx / (widthCm(l) / 2.54);
    if (dpi < 150) msgs.push(`This logo is low resolution for this size (about ${Math.round(dpi)} dpi). It may print blurry. A larger file or a vector (SVG, AI, PDF) works best.`);
  }
  if (state.method === 'embroidery' && l) msgs.push('Embroidery: fine detail under 1 mm and gradients are simplified to up to 12 thread colours. We will send a stitch proof before production.');
  w.hidden = !msgs.length;
  w.textContent = msgs.join(' ');
}

function renderLayers() {
  const list = $('[data-layers]');
  list.replaceChildren();
  const label = views.find((v) => v.id === state.view)!.label.toLowerCase();
  $('[data-art-side]').textContent = `on the ${label}`;
  for (const l of state.layers.filter((x) => x.view === state.view)) {
    const li = document.createElement('li');
    li.className = 'st-layer-item' + (l.id === state.selected ? ' is-selected' : '');
    const thumb = l.kind === 'image' ? `<img src="${l.src}" alt="" />` : `<span class="st-layer-t" style="color:${l.colour}">T</span>`;
    li.innerHTML = `${thumb}<span class="st-layer-name"></span><span class="st-layer-size">${widthCm(l).toFixed(1)} cm</span><button type="button" aria-label="Remove">×</button>`;
    li.querySelector('.st-layer-name')!.textContent = l.kind === 'text' ? `“${l.text}”` : l.name;
    li.addEventListener('click', (e) => {
      if ((e.target as HTMLElement).closest('button')) return removeLayer(l.id);
      select(l.id);
    });
    list.appendChild(li);
  }
  const l = selectedLayer();
  const bgWrap = $('[data-bg-wrap]');
  bgWrap.hidden = !(l && l.kind === 'image' && l.view === state.view);
  if (l) ($('[data-remove-bg]') as HTMLInputElement).checked = !!l.removeBg;
}

function renderAll() {
  renderStage();
  renderThumbs();
  renderLayers();
  renderPrice();
}

// ---------- pricing ----------

function computePrice() {
  const m = methods[state.method];
  const fabric = g.fabrics.find((f) => f.id === state.fabric)!;
  const qty = Object.values(state.qty).reduce((a, b) => a + b, 0);
  const decorated = views.filter((v) => state.layers.some((l) => l.view === v.id));

  // Each decorated side is priced by the width of all its artwork together.
  const positions = decorated.map((v) => {
    const ls = state.layers.filter((l) => l.view === v.id);
    let x0 = Infinity, x1 = -Infinity;
    for (const l of ls) {
      const { hx } = halfExtents(l);
      x0 = Math.min(x0, l.x - hx);
      x1 = Math.max(x1, l.x + hx);
    }
    const cm = (x1 - x0) / unitsPerCm(v.id);
    const band = m.pricePerPosition.find((b) => cm <= b.upToCm + 0.05) || m.pricePerPosition[m.pricePerPosition.length - 1];
    return { view: v, cm, price: band.price };
  });
  const decoPerPiece = positions.reduce((a, p) => a + p.price, 0);
  let garmentTotal = 0;
  for (const s of g.sizes) garmentTotal += state.qty[s] * (g.basePrice + fabric.surcharge + (g.sizeSurcharge[s] || 0));
  const decoTotal = qty * decoPerPiece;
  const tier = [...quantityTiers].reverse().find((t) => qty >= t.min) || quantityTiers[0];
  const nextTier = quantityTiers.find((t) => t.min > qty);
  const discount = (garmentTotal + decoTotal) * tier.discount;
  const setup = positions.length * m.setupPerPosition;
  const net = garmentTotal + decoTotal - discount + setup;
  const vat = net * vatRate;
  return { m, fabric, qty, positions, decoPerPiece, garmentTotal, decoTotal, tier, nextTier, discount, setup, net, vat, total: net + vat };
}

function renderPrice() {
  const p = computePrice();
  const lines: [string, string][] = [];
  lines.push([`${p.qty} × ${g.name}, ${p.fabric.name}`, aed(p.garmentTotal)]);
  for (const pos of p.positions) lines.push([`${p.m.name}, ${pos.view.label} (${pos.cm.toFixed(1)} cm) × ${p.qty}`, aed(pos.price * p.qty)]);
  if (p.discount > 0) lines.push([`Quantity discount −${Math.round(p.tier.discount * 100)}%`, '−' + aed(p.discount)]);
  if (p.setup > 0) lines.push([`Embroidery setup (${p.positions.length} position${p.positions.length > 1 ? 's' : ''})`, aed(p.setup)]);
  lines.push([`VAT ${Math.round(vatRate * 100)}%`, aed(p.vat)]);
  const dl = $('[data-lines]');
  dl.replaceChildren();
  for (const [k, v] of lines) {
    const dt = document.createElement('dt');
    dt.textContent = k;
    const dd = document.createElement('dd');
    dd.textContent = v;
    dl.append(dt, dd);
  }
  $('[data-total]').textContent = aed(p.total);
  $('[data-total-m]').textContent = aed(p.total);
  $('[data-unit]').textContent = p.qty ? `${aed(p.total / p.qty)} a piece` : '';
  $('[data-nudge]').textContent = p.nextTier && p.qty > 0 ? `Add ${p.nextTier.min - p.qty} more to save ${Math.round(p.nextTier.discount * 100)}%` : '';
  $$('[data-tier]').forEach((t) => t.classList.toggle('is-on', Number(t.dataset.tier) === p.tier.min));
  $('[data-from-price]').textContent = aed(g.basePrice + p.fabric.surcharge);

  const minMsg = $('[data-min]');
  const problems: string[] = [];
  if (!p.positions.length) problems.push('Add a logo or text to at least one side.');
  if (p.qty < p.m.minQty) problems.push(`${p.m.name} starts at ${p.m.minQty} pieces. You have ${p.qty}.`);
  minMsg.hidden = !problems.length;
  minMsg.textContent = problems.join(' ');
  ($('[data-add-cart]') as HTMLButtonElement).disabled = problems.length > 0;
  return p;
}

// ---------- layers ----------

function addLayer(l: Omit<Layer, 'id' | 'x' | 'y' | 'scale' | 'rot' | 'view'> & Partial<Layer>) {
  const a = area();
  const layer: Layer = { id: nextId++, view: state.view, x: a.x + a.w / 2, y: a.y + a.h * 0.32, scale: 1, rot: 0, ...l };
  // Start at a sensible size: 70% of the area width, or the method's limit.
  const startCm = Math.min(state.view.includes('sleeve') ? 7 : 22, methods[state.method].maxWidthCm * 0.85);
  layer.scale = (startCm * unitsPerCm(layer.view)) / layer.nw;
  if (layer.nh * layer.scale > a.h * 0.6) layer.scale = (a.h * 0.6) / layer.nh;
  clamp(layer);
  state.layers.push(layer);
  state.selected = layer.id;
  renderAll();
  track('studio_add_artwork', { kind: layer.kind, side: layer.view });
}

function removeLayer(id: number) {
  state.layers = state.layers.filter((l) => l.id !== id);
  if (state.selected === id) state.selected = null;
  renderAll();
}

function select(id: number | null) {
  state.selected = id;
  renderStage();
  renderLayers();
}

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

async function handleFile(file: File) {
  if (!/^image\/(png|jpeg|webp|svg\+xml)$/.test(file.type)) return toast('Please upload a PNG, JPG, SVG or WEBP image. For AI, EPS or PDF files, use Request a quote.');
  if (file.size > 15 * 1024 * 1024) return toast('That file is over 15 MB. Please use a smaller file.');
  const src = await new Promise<string>((r) => {
    const fr = new FileReader();
    fr.onload = () => r(String(fr.result));
    fr.readAsDataURL(file);
  });
  const img = await loadImage(src).catch(() => null);
  if (!img) return toast('We could not read that image. Please try another file.');
  const w = img.naturalWidth || 300, h = img.naturalHeight || 300;
  const isVector = file.type === 'image/svg+xml';
  addLayer({ kind: 'image', src, original: src, name: file.name.replace(/\.[^.]+$/, '').slice(0, 40), nw: 100, nh: (100 * h) / w, naturalPx: isVector ? undefined : w });
  // JPGs nearly always have a white box around the logo, so offer to remove it.
  if (file.type === 'image/jpeg') {
    const l = selectedLayer()!;
    await setRemoveBg(l, true);
    toast('We removed the white background. Untick the box under the upload button to keep it.');
  }
}

async function setRemoveBg(l: Layer, on: boolean) {
  l.removeBg = on;
  if (!on) {
    l.src = l.original;
  } else {
    const img = await loadImage(l.original!);
    const max = 1600;
    const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(img.naturalWidth * k));
    c.height = Math.max(1, Math.round(img.naturalHeight * k));
    const ctx = c.getContext('2d')!;
    ctx.drawImage(img, 0, 0, c.width, c.height);
    const d = ctx.getImageData(0, 0, c.width, c.height);
    for (let i = 0; i < d.data.length; i += 4) {
      const r = d.data[i], gg = d.data[i + 1], b = d.data[i + 2];
      const minC = Math.min(r, gg, b);
      // Fade out near-white pixels, keeping a soft edge.
      if (minC > 225) d.data[i + 3] = Math.round(d.data[i + 3] * Math.max(0, (250 - minC) / 25));
    }
    ctx.putImageData(d, 0, 0);
    l.src = c.toDataURL('image/png');
  }
  renderAll();
}

function addText() {
  const input = $<HTMLInputElement>('[data-text-input]');
  const text = input.value.trim();
  if (!text) return input.focus();
  const font = $<HTMLSelectElement>('[data-text-font]').value;
  const colour = $<HTMLInputElement>('[data-text-colour]').value;
  // Measure the text at font-size 40.
  const t = el('text', { x: -9999, y: -9999, 'font-family': font, 'font-size': 40, 'font-weight': 700 }, svg);
  t.textContent = text;
  const box = t.getBBox();
  t.remove();
  addLayer({ kind: 'text', text, font, colour, name: text, nw: Math.max(20, box.width), nh: Math.max(20, box.height) });
  input.value = '';
}

// ---------- pointer interaction ----------

type Gesture =
  | { type: 'move'; id: number; dx: number; dy: number }
  | { type: 'scale'; id: number; d0: number; s0: number }
  | { type: 'rot'; id: number; a0: number; r0: number }
  | { type: 'pinch'; id: number; d0: number; a0: number; s0: number; r0: number };

const pointers = new Map<number, { x: number; y: number }>();
let gesture: Gesture | null = null;
let rafPending = false;

function scheduleStage() {
  if (rafPending) return;
  rafPending = true;
  requestAnimationFrame(() => {
    rafPending = false;
    renderStage();
  });
}

function pinchInfo() {
  const [a, b] = [...pointers.values()];
  return { d: Math.hypot(b.x - a.x, b.y - a.y), a: (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI };
}

svg.addEventListener('pointerdown', (e) => {
  const p = toSvgPoint(e);
  pointers.set(e.pointerId, { x: p.x, y: p.y });
  svg.setPointerCapture(e.pointerId);
  const target = e.target as Element;
  const handle = target.closest('[data-handle]')?.getAttribute('data-handle');
  const layerEl = target.closest('[data-layer]');
  const l = selectedLayer();

  if (pointers.size === 2 && l && l.view === state.view) {
    const pi = pinchInfo();
    gesture = { type: 'pinch', id: l.id, d0: pi.d, a0: pi.a, s0: l.scale, r0: l.rot };
    return;
  }
  if (handle && l) {
    if (handle === 'scale') gesture = { type: 'scale', id: l.id, d0: Math.hypot(p.x - l.x, p.y - l.y), s0: l.scale };
    else gesture = { type: 'rot', id: l.id, a0: (Math.atan2(p.y - l.y, p.x - l.x) * 180) / Math.PI, r0: l.rot };
    e.preventDefault();
    return;
  }
  if (layerEl) {
    const id = Number(layerEl.getAttribute('data-layer'));
    const hit = state.layers.find((x) => x.id === id)!;
    if (state.selected !== id) select(id);
    gesture = { type: 'move', id, dx: p.x - hit.x, dy: p.y - hit.y };
    e.preventDefault();
    return;
  }
  gesture = null;
  if (state.selected !== null) select(null);
});

svg.addEventListener('pointermove', (e) => {
  if (!pointers.has(e.pointerId)) return;
  const p = toSvgPoint(e);
  pointers.set(e.pointerId, { x: p.x, y: p.y });
  if (!gesture) return;
  const l = state.layers.find((x) => x.id === gesture!.id);
  if (!l) return;
  if (gesture.type === 'move' && pointers.size === 1) {
    l.x = p.x - gesture.dx;
    l.y = p.y - gesture.dy;
    // Snap to the centre line.
    const cx = area(l.view).x + area(l.view).w / 2;
    if (Math.abs(l.x - cx) < 4) l.x = cx;
  } else if (gesture.type === 'scale') {
    l.scale = (gesture.s0 * Math.hypot(p.x - l.x, p.y - l.y)) / Math.max(1, gesture.d0);
  } else if (gesture.type === 'rot') {
    let r = gesture.r0 + (Math.atan2(p.y - l.y, p.x - l.x) * 180) / Math.PI - gesture.a0;
    const snap = Math.round(r / 45) * 45;
    if (Math.abs(r - snap) < 4) r = snap;
    l.rot = ((r % 360) + 360) % 360;
  } else if (gesture.type === 'pinch' && pointers.size === 2) {
    const pi = pinchInfo();
    l.scale = (gesture.s0 * pi.d) / Math.max(1, gesture.d0);
    l.rot = (((gesture.r0 + pi.a - gesture.a0) % 360) + 360) % 360;
  }
  clamp(l);
  scheduleStage();
});

function endPointer(e: PointerEvent) {
  pointers.delete(e.pointerId);
  if (pointers.size === 0 && gesture) {
    gesture = null;
    renderThumbs();
    renderLayers();
    renderPrice();
  } else if (pointers.size === 1 && gesture?.type === 'pinch') {
    gesture = null;
  }
}
svg.addEventListener('pointerup', endPointer);
svg.addEventListener('pointercancel', endPointer);

// Keyboard nudging.
document.addEventListener('keydown', (e) => {
  const l = selectedLayer();
  if (!l || (e.target as HTMLElement).closest('input, textarea, select, dialog')) return;
  const step = e.shiftKey ? 10 : 2;
  const moves: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
  if (moves[e.key]) {
    l.x += moves[e.key][0];
    l.y += moves[e.key][1];
    clamp(l);
    renderAll();
    e.preventDefault();
  } else if (e.key === 'Delete' || e.key === 'Backspace') {
    removeLayer(l.id);
    e.preventDefault();
  } else if (e.key === 'Escape') select(null);
});

// ---------- toolbar ----------

const copyDialog = $<HTMLDialogElement>('[data-copy-dialog]');

$('[data-toolbar]').addEventListener('click', (e) => {
  const act = (e.target as HTMLElement).closest('button')?.dataset.act;
  const l = selectedLayer();
  if (!act || !l) return;
  const a = area(l.view);
  if (act === 'center') { l.x = a.x + a.w / 2; l.rot = 0; }
  if (act === 'bigger') l.scale *= 1.1;
  if (act === 'smaller') l.scale /= 1.1;
  if (act === 'rotate') l.rot = (l.rot + 15) % 360;
  if (act === 'delete') return removeLayer(l.id);
  if (act === 'dup') {
    $$<HTMLButtonElement>('[data-copy-to]', copyDialog).forEach((b) => (b.disabled = b.value === l.view));
    copyDialog.showModal();
    return;
  }
  clamp(l);
  renderAll();
});

copyDialog.addEventListener('close', () => {
  const to = copyDialog.returnValue as ViewId;
  const l = selectedLayer();
  if (!to || !l) return;
  const a0 = area(l.view), a1 = area(to);
  const copy: Layer = { ...l, id: nextId++, view: to };
  // Keep the same size in cm and the same relative position.
  copy.scale = (widthCm(l) * unitsPerCm(to)) / l.nw;
  copy.x = a1.x + ((l.x - a0.x) / a0.w) * a1.w;
  copy.y = a1.y + ((l.y - a0.y) / a0.h) * a1.h;
  clamp(copy);
  state.layers.push(copy);
  setView(to);
  select(copy.id);
  renderAll();
  toast(`Copied to the ${views.find((v) => v.id === to)!.label.toLowerCase()}.`);
});

// ---------- options ----------

function setView(v: ViewId) {
  state.view = v;
  $$('[data-view]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.view === v)));
  if (selectedLayer()?.view !== v) state.selected = null;
  renderAll();
}

$$('[data-view]').forEach((b) => b.addEventListener('click', () => setView(b.dataset.view as ViewId)));

$$('[data-colour]').forEach((b) =>
  b.addEventListener('click', () => {
    state.colour = b.dataset.colour!;
    state.colourName = b.dataset.name!;
    $$('[data-colour]').forEach((x) => x.setAttribute('aria-checked', String(x === b)));
    $('[data-colour-name]').textContent = state.colourName;
    // Suggest a readable text colour for the new garment.
    const hex = state.colour.replace('#', '');
    const lum = (0.299 * parseInt(hex.slice(0, 2), 16) + 0.587 * parseInt(hex.slice(2, 4), 16) + 0.114 * parseInt(hex.slice(4, 6), 16)) / 255;
    $<HTMLInputElement>('[data-text-colour]').value = lum > 0.6 ? '#1d1d1f' : '#ffffff';
    renderStage();
    renderThumbs();
  }),
);

$$<HTMLInputElement>('input[name="fabric"]').forEach((r) =>
  r.addEventListener('change', () => {
    state.fabric = r.value;
    renderPrice();
  }),
);

$$<HTMLInputElement>('input[name="method"]').forEach((r) =>
  r.addEventListener('change', () => {
    state.method = r.value as MethodId;
    let shrunk = false;
    for (const l of state.layers) {
      const before = l.scale;
      clamp(l);
      if (l.scale < before - 1e-6) shrunk = true;
    }
    if (shrunk) toast(`${methods[state.method].name} is up to ${methods[state.method].maxWidthCm} cm wide, so we resized your artwork.`);
    renderAll();
  }),
);

$$<HTMLInputElement>('[data-size]').forEach((inp) => {
  inp.addEventListener('input', () => {
    const n = Math.max(0, Math.min(5000, Math.floor(Number(inp.value) || 0)));
    state.qty[inp.dataset.size!] = n;
    renderPrice();
  });
  inp.addEventListener('focus', () => inp.select());
});

$<HTMLInputElement>('[data-file]').addEventListener('change', (e) => {
  const f = (e.target as HTMLInputElement).files?.[0];
  if (f) void handleFile(f);
  (e.target as HTMLInputElement).value = '';
});

const drop = $('[data-dropzone]');
['dragenter', 'dragover'].forEach((t) => drop.addEventListener(t, (e) => { e.preventDefault(); drop.classList.add('is-over'); }));
['dragleave', 'drop'].forEach((t) => drop.addEventListener(t, () => drop.classList.remove('is-over')));
drop.addEventListener('drop', (e) => {
  e.preventDefault();
  const f = (e as DragEvent).dataTransfer?.files?.[0];
  if (f) void handleFile(f);
});
// Dropping straight onto the shirt works too.
const stage = $('[data-stage]');
stage.addEventListener('dragover', (e) => e.preventDefault());
stage.addEventListener('drop', (e) => {
  e.preventDefault();
  const f = (e as DragEvent).dataTransfer?.files?.[0];
  if (f) void handleFile(f);
});

$('[data-add-text]').addEventListener('click', addText);
$<HTMLInputElement>('[data-text-input]').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') { e.preventDefault(); addText(); }
});
$<HTMLInputElement>('[data-remove-bg]').addEventListener('change', (e) => {
  const l = selectedLayer();
  if (l?.kind === 'image') void setRemoveBg(l, (e.target as HTMLInputElement).checked);
});

// ---------- mockup export ----------

async function sidePng(v: ViewId, size = 800): Promise<HTMLCanvasElement> {
  const s = document.createElementNS(NS, 'svg') as SVGSVGElement;
  s.setAttribute('xmlns', NS);
  s.setAttribute('viewBox', '0 0 400 480');
  s.setAttribute('width', String(size));
  s.setAttribute('height', String((size * 480) / 400));
  buildSide(s, v);
  const xml = new XMLSerializer().serializeToString(s);
  const img = await loadImage('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(xml));
  const c = document.createElement('canvas');
  c.width = size;
  c.height = (size * 480) / 400;
  c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
  return c;
}

/** All decorated sides side by side, with a caption. */
async function mockupCanvas(size = 600) {
  const sides = views.filter((v) => state.layers.some((l) => l.view === v.id));
  const list = sides.length ? sides : [views[0]];
  const parts = await Promise.all(list.map((v) => sidePng(v.id, size)));
  const h = (size * 480) / 400;
  const c = document.createElement('canvas');
  c.width = size * parts.length;
  c.height = h + 70;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#f4f2ef';
  ctx.fillRect(0, 0, c.width, c.height);
  parts.forEach((p, i) => {
    ctx.drawImage(p, i * size, 0);
    ctx.fillStyle = '#555';
    ctx.font = '600 18px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(list[i].label, i * size + size / 2, h + 10);
  });
  ctx.fillStyle = '#941434';
  ctx.font = '600 16px Inter, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`Orvalta Design Studio · ${g.name} · ${state.colourName} · ${methods[state.method].name}`, 20, h + 48);
  return c;
}

$('[data-download]').addEventListener('click', async () => {
  const c = await mockupCanvas(700);
  const a = document.createElement('a');
  a.href = c.toDataURL('image/png');
  a.download = 'orvalta-design-mockup.png';
  a.click();
  track('studio_download_mockup', {});
});

// ---------- order summary text ----------

function orderSpec() {
  const p = computePrice();
  const sizes = g.sizes.filter((s) => state.qty[s] > 0).map((s) => `${s}: ${state.qty[s]}`).join(', ') || '-';
  const art = state.layers
    .map((l) => `- ${views.find((v) => v.id === l.view)!.label}: ${l.kind === 'text' ? `text "${l.text}"` : `logo "${l.name}"`}, ${widthCm(l).toFixed(1)} x ${heightCm(l).toFixed(1)} cm${l.rot ? `, rotated ${Math.round(l.rot)}°` : ''}`)
    .join('\n');
  return {
    p,
    text:
      `Design Studio order\n` +
      `Garment: ${g.name}\nColour: ${state.colourName}\nFabric: ${p.fabric.name}\nDecoration: ${p.m.name}\n` +
      `Sizes: ${sizes}\nTotal pieces: ${p.qty}\n\nArtwork:\n${art || '-'}\n\n` +
      `Website price: ${aed(p.total)} incl. VAT (${p.qty ? aed(p.total / p.qty) : '-'} a piece)`,
  };
}

// ---------- cart (stored in this browser until checkout goes live) ----------

interface CartItem { id: string; title: string; detail: string; qty: number; total: number; thumb: string; spec: string }
const CART_KEY = 'orv-studio-cart';
const cartEl = $('[data-cart]');
const scrim = $('[data-scrim]');

function readCart(): CartItem[] {
  try { return JSON.parse(localStorage.getItem(CART_KEY) || '[]'); } catch { return []; }
}
function writeCart(items: CartItem[]) {
  try { localStorage.setItem(CART_KEY, JSON.stringify(items)); } catch { toast('Your browser storage is full, so the cart could not be saved.'); }
  renderCart();
}
function renderCart() {
  const items = readCart();
  const count = $('[data-cart-count]');
  count.hidden = !items.length;
  count.textContent = String(items.length);
  const ul = $('[data-cart-items]');
  ul.replaceChildren();
  if (!items.length) ul.innerHTML = '<li class="st-cart-empty">Your cart is empty.</li>';
  for (const it of items) {
    const li = document.createElement('li');
    li.innerHTML = `<img alt="" /><div><strong></strong><span></span><b></b></div><button type="button" aria-label="Remove">×</button>`;
    (li.querySelector('img') as HTMLImageElement).src = it.thumb;
    li.querySelector('strong')!.textContent = it.title;
    li.querySelector('span')!.textContent = it.detail;
    li.querySelector('b')!.textContent = aed(it.total);
    li.querySelector('button')!.addEventListener('click', () => writeCart(readCart().filter((x) => x.id !== it.id)));
    ul.appendChild(li);
  }
  $('[data-cart-total]').textContent = aed(items.reduce((a, b) => a + b.total, 0));
}
function openCart(open: boolean) {
  cartEl.classList.toggle('is-open', open);
  cartEl.setAttribute('aria-hidden', String(!open));
  scrim.hidden = !open;
}

$('[data-add-cart]').addEventListener('click', async () => {
  const { p, text } = orderSpec();
  const thumb = (await sidePng(state.layers[0]?.view || 'front', 220)).toDataURL('image/png');
  const items = readCart();
  items.push({
    id: String(Date.now()),
    title: `${g.name}, ${state.colourName}`,
    detail: `${p.qty} pcs · ${p.m.name} · ${p.positions.map((x) => x.view.label).join(', ')}`,
    qty: p.qty,
    total: p.total,
    thumb,
    spec: text,
  });
  writeCart(items);
  openCart(true);
  track('studio_add_to_cart', { value: Math.round(p.total), currency: 'AED', quantity: p.qty });
});
$$('[data-open-cart]').forEach((b) => b.addEventListener('click', () => openCart(true)));
$('[data-close-cart]').addEventListener('click', () => openCart(false));
scrim.addEventListener('click', () => openCart(false));
$('[data-checkout]').addEventListener('click', () => {
  $('[data-checkout-note]').hidden = false;
  if (readCart().length) {
    openCart(false);
    openQuote(true);
  }
});

// ---------- quote request ----------

const quoteDialog = $<HTMLDialogElement>('[data-quote-dialog]');
const quoteForm = $<HTMLFormElement>('[data-quote-form]');
let quoteFromCart = false;

async function openQuote(fromCart = false) {
  quoteFromCart = fromCart;
  const prev = $('[data-quote-preview]');
  prev.replaceChildren();
  if (fromCart) {
    const items = readCart();
    prev.innerHTML = `<p><strong>${items.length} item${items.length === 1 ? '' : 's'}</strong> from your cart, ${aed(items.reduce((a, b) => a + b.total, 0))} incl. VAT</p>`;
  } else {
    const c = await mockupCanvas(260);
    const img = document.createElement('img');
    img.src = c.toDataURL('image/png');
    img.alt = 'Your design';
    const { p } = orderSpec();
    const cap = document.createElement('p');
    cap.textContent = `${p.qty || 'No'} pieces · ${p.m.name} · ${aed(p.total)} incl. VAT`;
    prev.append(img, cap);
  }
  $('[data-quote-msg]').textContent = '';
  quoteDialog.showModal();
  initTurnstile();
}

$('[data-open-quote]').addEventListener('click', () => void openQuote(false));
$('[data-close-quote]').addEventListener('click', () => quoteDialog.close());

quoteForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const msg = $('[data-quote-msg]');
  const fd = new FormData(quoteForm);
  if (!String(fd.get('your-name') || '').trim() || String(fd.get('your-phone') || '').replace(/\D/g, '').length < 6) {
    msg.textContent = 'Please enter your name and a phone or WhatsApp number.';
    return;
  }
  const btn = quoteForm.querySelector<HTMLButtonElement>('button[type="submit"]')!;
  btn.disabled = true;
  msg.textContent = 'Sending…';
  const token = await turnstileToken(quoteForm);
  if (token === null) {
    msg.textContent = 'Please wait a moment and try again. We are checking that you are not a robot.';
    btn.disabled = false;
    return;
  }
  let spec: string, qty: number;
  if (quoteFromCart) {
    const items = readCart();
    spec = items.map((it, i) => `Item ${i + 1}\n${it.spec}`).join('\n\n');
    qty = items.reduce((a, b) => a + b.qty, 0);
  } else {
    const o = orderSpec();
    spec = o.text;
    qty = o.p.qty;
  }
  const notes = String(fd.get('your-notes') || '').trim();
  fd.delete('your-notes');
  fd.set('form_type', 'quote');
  fd.set('your-product', `Design Studio: ${g.name}`);
  fd.set('your-quantity', String(qty));
  fd.set('your-message', spec + (notes ? `\n\nCustomer notes:\n${notes}` : ''));
  if (!quoteFromCart) {
    const c = await mockupCanvas(700);
    const blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/png'));
    if (blob) fd.set('artwork', blob, 'design-mockup.png');
  }
  try {
    const res = await fetch(quoteForm.action, { method: 'POST', body: fd, headers: { Accept: 'application/json' } });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.ok) {
      msg.textContent = 'Thank you. We have your design and will reply within one working day.';
      quoteForm.reset();
      if (quoteFromCart) writeCart([]);
      track('studio_quote_request', { quantity: qty });
    } else {
      msg.textContent = data.message || 'Sorry, that did not send. Please try again or message us on WhatsApp.';
    }
  } catch {
    msg.textContent = 'Sorry, that did not send. Please try again or message us on WhatsApp.';
  } finally {
    btn.disabled = false;
    resetTurnstile(quoteForm);
  }
});

// ---------- misc ----------

let toastTimer = 0;
function toast(text: string) {
  const t = $('[data-toast]');
  t.textContent = text;
  t.classList.add('is-on');
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => t.classList.remove('is-on'), 4200);
}

function track(event: string, data: Record<string, unknown>) {
  (window as any).dataLayer?.push({ event, ...data });
}

$('[data-jump-summary]').addEventListener('click', () => $('[data-summary]').scrollIntoView({ behavior: 'smooth', block: 'start' }));

// Hide the mobile price bar while the real summary is on screen.
const bar = $('[data-mobile-bar]');
new IntersectionObserver(([en]) => bar.classList.toggle('is-hidden', en.isIntersecting), { threshold: 0.2 }).observe($('[data-summary]'));

renderAll();
renderCart();
