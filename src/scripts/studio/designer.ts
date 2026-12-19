// Orvalta Design Studio: live garment designer.
// Customers pick a garment, colour and fabric, place logos or text anywhere on
// the front or back, choose DTF print or embroidery for each logo, see a
// close-up of how it will look, and get the price as they go.

import {
  garments, colours, tippings, sizes, sizeSurcharge, unitsPerCm, placements, garmentPhotos, spotFor,
  methods, views, quantityTiers, vatRate,
} from '../../data/studio';
import type { MethodId, ViewId, GarmentId } from '../../data/studio';
import { garmentDefs, garmentBase, garmentDetails, luminance, preloadPhotos, setInlinePhotos } from './garment';
import { initTurnstile, turnstileToken, resetTurnstile } from '../turnstile';

const NS = 'http://www.w3.org/2000/svg';

interface Layer {
  id: number;
  view: ViewId;
  kind: 'image' | 'text';
  method: MethodId;
  src?: string;
  original?: string;
  removeBg?: boolean;
  naturalPx?: number;
  name: string;
  text?: string;
  font?: string;
  colour?: string;
  /** Natural size at scale 1, in viewBox units. */
  nw: number;
  nh: number;
  x: number;
  y: number;
  scale: number;
  rot: number;
  placement?: string;
}

const state = {
  garment: 'tee' as GarmentId,
  colour: colours[0].hex,
  colourName: colours[0].name,
  tipping: 'none',
  fabric: garments[0].fabrics[0].id,
  method: 'embroidery' as MethodId,
  view: 'front' as ViewId,
  layers: [] as Layer[],
  selected: null as number | null,
  zoom: false,
  qty: Object.fromEntries(sizes.map((s) => [s, 0])) as Record<string, number>,
};
let nextId = 1;

const $ = <T extends Element = HTMLElement>(sel: string, root: ParentNode = document) => root.querySelector<T>(sel)!;
const $$ = <T extends Element = HTMLElement>(sel: string, root: ParentNode = document) => Array.from(root.querySelectorAll<T>(sel));

const svg = $<SVGSVGElement>('[data-svg]');
const aed = (n: number) => 'AED ' + n.toLocaleString('en-AE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const garment = () => garments.find((g) => g.id === state.garment)!;
const tipStripes = () => (state.garment === 'polo' ? tippings.find((t) => t.id === state.tipping)!.stripes : []);
const viewLabel = (v: ViewId) => views.find((x) => x.id === v)!.label;

// ---------- geometry ----------

const widthCm = (l: Layer) => (l.nw * l.scale) / unitsPerCm;
const heightCm = (l: Layer) => (l.nh * l.scale) / unitsPerCm;
const maxScale = (l: Layer) => Math.min((methods[l.method].maxWidthCm * unitsPerCm) / l.nw, (40 * unitsPerCm) / l.nh);
const minScale = (l: Layer) => (2 * unitsPerCm) / l.nw;

function halfExtents(l: Layer) {
  const w = l.nw * l.scale, h = l.nh * l.scale, r = (l.rot * Math.PI) / 180;
  return {
    hx: (Math.abs(w * Math.cos(r)) + Math.abs(h * Math.sin(r))) / 2,
    hy: (Math.abs(w * Math.sin(r)) + Math.abs(h * Math.cos(r))) / 2,
  };
}

/** Keep the size within the method's limits and the logo on the garment. */
function clamp(l: Layer) {
  l.scale = Math.max(minScale(l), Math.min(maxScale(l), l.scale));
  const b = garmentPhotos[state.garment][l.view];
  l.x = Math.max(b.x + 10, Math.min(b.x + b.w - 10, l.x));
  l.y = Math.max(b.y + 10, Math.min(b.y + b.h - 10, l.y));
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

const layerTransform = (l: Layer) => `translate(${l.x} ${l.y}) rotate(${l.rot}) scale(${l.scale})`;

/** An outer group carries the finish filter (in garment units); the inner group is transformed. */
function layerNode(l: Layer, s: string, method: MethodId, live: boolean) {
  const outer = el('g', { filter: `url(#${method === 'embroidery' ? 'emb' : 'dtf'}-${s})` });
  const grp = el('g', { transform: layerTransform(l), 'data-layer': l.id, class: 'st-layer' + (live ? ' is-live' : '') }, outer);
  if (l.kind === 'image') {
    el('image', { href: l.src!, x: -l.nw / 2, y: -l.nh / 2, width: l.nw, height: l.nh, preserveAspectRatio: 'xMidYMid meet' }, grp);
  } else {
    const t = el('text', {
      x: 0, y: 0, 'text-anchor': 'middle', 'dominant-baseline': 'central',
      'font-family': l.font!, 'font-size': 40, 'font-weight': 700, fill: l.colour!,
    }, grp);
    t.textContent = l.text!;
  }
  if (live) el('rect', { x: -l.nw / 2, y: -l.nh / 2, width: l.nw, height: l.nh, fill: 'transparent' }, grp);
  return outer;
}

let sfxCounter = 0;

interface SideOpts {
  live?: boolean;
  /** Draw these layers instead of the real ones (used for the finish samples). */
  layers?: Layer[];
  /** Draw every layer with this method. */
  method?: MethodId;
}

/** Builds a complete SVG of one side: garment, artwork, shading and details. */
function buildSide(target: SVGSVGElement, v: ViewId, opts: SideOpts = {}) {
  const s = (target.dataset.sfx ||= `s${++sfxCounter}`);
  const g = state.garment;
  const layers = opts.layers ?? state.layers.filter((l) => l.view === v);
  const m = (l: Layer) => opts.method ?? l.method;
  target.replaceChildren();
  target.insertAdjacentHTML('beforeend', `<defs>${garmentDefs(g, v, s, state.colour)}</defs>${garmentBase(g, v, s)}`);
  // DTF film takes the full fold shading; embroidery sits on top and takes part of it (in the filters).
  const dtf = el('g', { mask: `url(#gm-${s})` }, target);
  for (const l of layers.filter((x) => m(x) === 'dtf')) dtf.appendChild(layerNode(l, s, 'dtf', !!opts.live));
  target.insertAdjacentHTML('beforeend', `<g mask="url(#gm-${s})">${garmentDetails(g, v, s, tipStripes())}</g>`);
  const emb = el('g', { mask: `url(#gm-${s})` }, target);
  for (const l of layers.filter((x) => m(x) === 'embroidery')) emb.appendChild(layerNode(l, s, 'embroidery', !!opts.live));
  if (opts.live) drawSelection(target);
}

function drawSelection(target: SVGSVGElement) {
  target.querySelector('.st-sel')?.remove();
  const l = selectedLayer();
  if (!l || l.view !== state.view) return;
  const w = l.nw * l.scale, h = l.nh * l.scale;
  const k = (target.viewBox.baseVal?.width || 400) / 400; // same on-screen handle size when zoomed in
  const sel = el('g', { transform: `translate(${l.x} ${l.y}) rotate(${l.rot})`, class: 'st-sel' }, target);
  el('rect', { x: -w / 2 - 3 * k, y: -h / 2 - 3 * k, width: w + 6 * k, height: h + 6 * k, class: 'st-sel-box' }, sel);
  el('line', { x1: 0, y1: -h / 2 - 3 * k, x2: 0, y2: -h / 2 - 20 * k, class: 'st-sel-stem' }, sel);
  el('circle', { cx: 0, cy: -h / 2 - 24 * k, r: 8 * k, class: 'st-handle st-handle-rot', 'data-handle': 'rot' }, sel);
  for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    el('circle', { cx: (sx * (w + 6 * k)) / 2, cy: (sy * (h + 6 * k)) / 2, r: 7 * k, class: 'st-handle', 'data-handle': 'scale' }, sel);
  }
}

const selectedLayer = () => state.layers.find((l) => l.id === state.selected) || null;

/** viewBox for a close-up of a layer. */
function closeupBox(l: Layer, minW = 70) {
  const { hx, hy } = halfExtents(l);
  const w = Math.max(minW, hx * 2 * 1.5, hy * 2 * 1.5 * (400 / 480));
  const h = (w * 480) / 400;
  return `${l.x - w / 2} ${l.y - h / 2} ${w} ${h}`;
}

function renderStage() {
  const l = selectedLayer();
  const zoomOn = state.zoom && l && l.view === state.view;
  svg.setAttribute('viewBox', zoomOn ? closeupBox(l!, 90) : '0 0 400 480');
  buildSide(svg, state.view, { live: true });
  $('[data-stage]').classList.toggle('is-zoomed', !!zoomOn);
  $('[data-hint]').hidden = state.layers.some((x) => x.view === state.view);
  renderToolbar();
}

/** Fast path while dragging: move the layer and its handles without rebuilding the SVG. */
function updateLayerLive(l: Layer) {
  svg.querySelector(`[data-layer="${l.id}"]`)?.setAttribute('transform', layerTransform(l));
  drawSelection(svg);
  $('[data-size-readout]').textContent = `${widthCm(l).toFixed(1)} × ${heightCm(l).toFixed(1)} cm`;
}

function renderThumbs() {
  for (const v of views) {
    const box = $(`[data-view-thumb="${v.id}"]`);
    let s = box.querySelector('svg') as SVGSVGElement | null;
    if (!s) {
      s = document.createElementNS(NS, 'svg');
      s.setAttribute('viewBox', '20 30 360 440');
      box.appendChild(s);
    }
    buildSide(s, v.id);
    $(`[data-view-dot="${v.id}"]`).hidden = !state.layers.some((l) => l.view === v.id);
  }
}

/** The two finish samples: the selected (or a sample) logo as DTF and as embroidery, close up. */
const sampleLayer: Layer = {
  id: -1, view: 'front', kind: 'text', method: 'embroidery', name: 'Sample', text: 'ORVALTA', font: 'Outfit',
  colour: '#c4202f', nw: 190, nh: 44, x: 244, y: 150, scale: 0.2, rot: 0,
};
function renderFinishes() {
  const l = selectedLayer() || state.layers.find((x) => x.view === state.view) || state.layers[0] || null;
  const at = spotFor(state.garment, placements[0]);
  const subject: Layer = l ?? { ...sampleLayer, x: at.x, y: at.y, colour: luminance(state.colour) > 0.6 ? '#c4202f' : '#ffffff' };
  for (const m of ['dtf', 'embroidery'] as MethodId[]) {
    const s = $<SVGSVGElement>(`[data-finish-svg="${m}"]`);
    const shown: Layer = { ...subject, method: m };
    shown.scale = Math.min(shown.scale, maxScale(shown));
    buildSide(s, subject.view, { layers: [shown], method: m });
    s.setAttribute('viewBox', closeupBox(shown, 46));
  }
  $$<HTMLElement>('[data-finish]').forEach((c) => {
    c.classList.toggle('is-on', c.dataset.finish === (l ? l.method : state.method));
  });
  $('[data-finish-for]').textContent = l ? (l.kind === 'text' ? `“${l.text}”` : l.name) : 'a sample logo';
}

function renderToolbar() {
  const l = selectedLayer();
  const bar = $('[data-toolbar]');
  bar.hidden = !l || l.view !== state.view;
  if (l) $('[data-size-readout]').textContent = `${widthCm(l).toFixed(1)} × ${heightCm(l).toFixed(1)} cm`;
  $('[data-act="zoom"]').textContent = state.zoom ? 'Whole shirt' : 'Close-up';
  renderWarning();
}

function renderWarning() {
  const w = $('[data-warning]');
  const l = selectedLayer();
  const msgs: string[] = [];
  if (l && l.kind === 'image' && l.naturalPx) {
    const dpi = l.naturalPx / (widthCm(l) / 2.54);
    if (dpi < 150) msgs.push(`This logo is low resolution for ${widthCm(l).toFixed(0)} cm (about ${Math.round(dpi)} dpi), so it may print soft. A bigger file or a vector (SVG, AI, PDF) works best.`);
  }
  if (l?.method === 'embroidery') msgs.push('Embroidery: we turn your logo into stitches (up to 12 thread colours) and send you a stitch proof before production. Text under 5 mm high is too small to stitch.');
  w.hidden = !msgs.length;
  w.textContent = msgs.join(' ');
}

function renderLayers() {
  const list = $('[data-layers]');
  list.replaceChildren();
  $('[data-art-side]').textContent = `on the ${viewLabel(state.view).toLowerCase()}`;
  for (const l of state.layers.filter((x) => x.view === state.view)) {
    const li = document.createElement('li');
    li.className = 'st-layer-item' + (l.id === state.selected ? ' is-selected' : '');
    li.innerHTML = `${l.kind === 'image' ? '<img alt="" />' : '<span class="st-layer-t">T</span>'}<span class="st-layer-name"></span><span class="st-layer-meta"></span><button type="button" aria-label="Remove">×</button>`;
    if (l.kind === 'image') (li.querySelector('img') as HTMLImageElement).src = l.src!;
    else (li.querySelector('.st-layer-t') as HTMLElement).style.color = l.colour!;
    li.querySelector('.st-layer-name')!.textContent = l.kind === 'text' ? `“${l.text}”` : l.name;
    li.querySelector('.st-layer-meta')!.textContent = `${methods[l.method].name} · ${widthCm(l).toFixed(1)} cm`;
    li.addEventListener('click', (e) => {
      if ((e.target as HTMLElement).closest('button')) return removeLayer(l.id);
      select(l.id);
    });
    list.appendChild(li);
  }
  const l = selectedLayer();
  $('[data-bg-wrap]').hidden = !(l && l.kind === 'image' && l.view === state.view);
  if (l) $<HTMLInputElement>('[data-remove-bg]').checked = !!l.removeBg;
  const pl = $('[data-placements]');
  pl.replaceChildren();
  for (const p of placements.filter((x) => x.view === state.view)) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = p.label;
    b.className = 'st-chip' + (l && l.placement === p.id ? ' is-on' : '');
    b.disabled = !l;
    b.addEventListener('click', () => place(p.id));
    pl.appendChild(b);
  }
  $('[data-place-note]').textContent = l && l.view === state.view
    ? 'Tap a position to move the selected logo there, or drag it anywhere on the shirt.'
    : 'Add a logo, then tap a position or drag it anywhere on the shirt.';
}

// ---------- 3D view (loaded on demand) ----------

let view3d: Awaited<ReturnType<typeof import('./three-view').mount3D>> | null = null;
let mode3d = false;
const state3d = () => ({
  garment: state.garment, colour: state.colour, tipping: tipStripes(), view: state.view,
  layers: state.layers.map((l) => ({ ...l })), selected: state.selected,
});
const hooks3d = {
  onSelect: (id: number) => {
    state.selected = id;
    renderLayers();
    renderToolbar();
  },
  onMove: (id: number, x: number, y: number, view: ViewId) => {
    const l = state.layers.find((x2) => x2.id === id);
    if (!l) return;
    Object.assign(l, { x, y, view, placement: undefined });
  },
  onMoveEnd: () => {
    const l = selectedLayer();
    if (l) {
      clamp(l);
      if (l.view !== state.view) {
        state.view = l.view;
        $$('[data-view]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.view === l.view)));
      }
    }
    renderAll();
  },
  onScale: (id: number, f: number) => {
    const l = state.layers.find((x) => x.id === id);
    if (!l) return;
    l.scale *= f;
    l.placement = undefined;
    clamp(l);
    renderAll();
  },
  onReady: () => { $('[data-3d-msg]').hidden = true; },
};
function render3d() {
  if (mode3d && view3d) {
    view3d.update(state3d()).catch((err) => {
      $('[data-3d-msg]').hidden = false;
      $('[data-3d-msg]').textContent = 'Sorry, the 3D shirt could not load. The photo view still works.';
      console.error(err);
    });
    view3d.setView(state.view);
  }
}
async function setMode(m: 'photo' | '3d') {
  mode3d = m === '3d';
  $$('[data-mode]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === m)));
  $('[data-stage]').classList.toggle('is-3d', mode3d);
  $('[data-3d]').hidden = !mode3d;
  if (mode3d && state.zoom) { state.zoom = false; renderStage(); }
  if (!mode3d) { view3d?.pause(); return; }
  track('studio_3d_open', { garment: state.garment });
  if (!view3d) {
    try {
      const { mount3D } = await import('./three-view');
      view3d = await mount3D($('[data-3d]'), hooks3d);
    } catch (err) {
      $('[data-3d-msg]').textContent = 'Sorry, 3D could not load on this device. The photo view still works.';
      console.error(err);
      return;
    }
  }
  view3d.resume();
  render3d();
}
$$('[data-mode]').forEach((b) => b.addEventListener('click', () => void setMode(b.dataset.mode as 'photo' | '3d')));

function renderAll() {
  render3d();
  renderStage();
  renderThumbs();
  renderLayers();
  renderFinishes();
  renderPrice();
}

// ---------- pricing ----------

function computePrice() {
  const g = garment();
  const fabric = g.fabrics.find((f) => f.id === state.fabric) || g.fabrics[0];
  const tip = state.garment === 'polo' ? tippings.find((t) => t.id === state.tipping)! : tippings[0];
  const qty = Object.values(state.qty).reduce((a, b) => a + b, 0);
  const logos = state.layers.map((l) => {
    const m = methods[l.method];
    const cm = widthCm(l);
    const band = m.pricePerLogo.find((b) => cm <= b.upToCm + 0.05) || m.pricePerLogo[m.pricePerLogo.length - 1];
    return { l, m, cm, price: band.price };
  });
  const decoPerPiece = logos.reduce((a, p) => a + p.price, 0);
  let garmentTotal = 0;
  for (const s of sizes) garmentTotal += state.qty[s] * (g.basePrice + fabric.surcharge + tip.surcharge + (sizeSurcharge[s] || 0));
  const decoTotal = qty * decoPerPiece;
  const tier = [...quantityTiers].reverse().find((t) => qty >= t.min) || quantityTiers[0];
  const nextTier = quantityTiers.find((t) => t.min > qty);
  const discount = (garmentTotal + decoTotal) * tier.discount;
  const setup = logos.reduce((a, p) => a + p.m.setupPerLogo, 0);
  const net = garmentTotal + decoTotal - discount + setup;
  const vat = net * vatRate;
  const minQty = Math.max(0, ...logos.map((p) => p.m.minQty));
  return { g, fabric, tip, qty, logos, decoPerPiece, garmentTotal, decoTotal, tier, nextTier, discount, setup, net, vat, total: net + vat, minQty };
}

function renderPrice() {
  const p = computePrice();
  const lines: [string, string][] = [];
  lines.push([`${p.qty} × ${p.g.name}, ${p.fabric.name}${p.tip.surcharge ? ', tipped collar' : ''}`, aed(p.garmentTotal)]);
  for (const x of p.logos) {
    const where = x.l.placement ? placements.find((pl) => pl.id === x.l.placement)!.label : viewLabel(x.l.view);
    lines.push([`${x.m.name}, ${where} (${x.cm.toFixed(1)} cm) × ${p.qty}`, aed(x.price * p.qty)]);
  }
  if (p.discount > 0) lines.push([`Quantity discount −${Math.round(p.tier.discount * 100)}%`, '−' + aed(p.discount)]);
  if (p.setup > 0) lines.push(['Embroidery digitising (one-off)', aed(p.setup)]);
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
  $('[data-from-price]').textContent = aed(p.g.basePrice + p.fabric.surcharge + p.tip.surcharge);

  const problems: string[] = [];
  if (!p.logos.length) problems.push('Add a logo or text first.');
  if (p.logos.length && p.qty < p.minQty) problems.push(`The minimum for this design is ${p.minQty} pieces. You have ${p.qty}.`);
  const minMsg = $('[data-min]');
  minMsg.hidden = !problems.length;
  minMsg.textContent = problems.join(' ');
  $<HTMLButtonElement>('[data-add-cart]').disabled = problems.length > 0;
  return p;
}

// ---------- layers ----------

function addLayer(l: Omit<Layer, 'id' | 'x' | 'y' | 'scale' | 'rot' | 'view' | 'method'> & Partial<Layer>) {
  const layer: Layer = { id: nextId++, view: state.view, method: state.method, x: 200, y: 200, scale: 1, rot: 0, ...l };
  state.layers.push(layer);
  // First logo on a side goes to the usual spot: left chest for embroidery, centre for print.
  const first = state.layers.filter((x) => x.view === state.view).length === 1;
  const spot = state.view === 'back'
    ? (layer.method === 'embroidery' ? 'neck' : 'upper-back')
    : first ? (layer.method === 'embroidery' ? 'left-chest' : 'centre-chest') : 'right-chest';
  state.selected = layer.id;
  place(spot, false);
  track('studio_add_artwork', { kind: layer.kind, side: layer.view, method: layer.method });
}

function place(id: string, announce = true) {
  const l = selectedLayer();
  const p = placements.find((x) => x.id === id)!;
  if (!l) return;
  l.view = p.view;
  const at = spotFor(state.garment, p);
  l.x = at.x;
  l.y = at.y;
  l.rot = at.rot;
  l.scale = (p.cm[l.method] * unitsPerCm) / l.nw;
  const maxH = p.cm[l.method] * unitsPerCm * 1.1;
  if (l.nh * l.scale > maxH) l.scale = maxH / l.nh;
  clamp(l);
  l.placement = p.id;
  if (state.view !== l.view) {
    state.view = l.view;
    $$('[data-view]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.view === l.view)));
  }
  renderAll();
  if (announce) toast(`${p.label}, ${widthCm(l).toFixed(1)} cm wide.`);
}

function removeLayer(id: number) {
  state.layers = state.layers.filter((l) => l.id !== id);
  if (state.selected === id) { state.selected = null; state.zoom = false; }
  renderAll();
}

function select(id: number | null) {
  state.selected = id;
  const l = selectedLayer();
  if (l) setMethodInputs(l.method);
  else state.zoom = false;
  renderStage();
  renderLayers();
  renderFinishes();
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
  // JPGs nearly always have a white box around the logo, so remove it.
  if (file.type === 'image/jpeg') {
    await setRemoveBg(selectedLayer()!, true);
    toast('We removed the white background. Untick the box under the upload button to keep it.');
  }
}

async function setRemoveBg(l: Layer, on: boolean) {
  l.removeBg = on;
  if (!on) {
    l.src = l.original;
  } else {
    const img = await loadImage(l.original!);
    const k = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(img.naturalWidth * k));
    c.height = Math.max(1, Math.round(img.naturalHeight * k));
    const ctx = c.getContext('2d')!;
    ctx.drawImage(img, 0, 0, c.width, c.height);
    const d = ctx.getImageData(0, 0, c.width, c.height);
    for (let i = 0; i < d.data.length; i += 4) {
      const minC = Math.min(d.data[i], d.data[i + 1], d.data[i + 2]);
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
let raf = 0;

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
  if (state.selected !== null && !state.zoom) select(null);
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
    if (Math.abs(l.x - 200) < 3) l.x = 200; // snap to the centre line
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
  l.placement = undefined;
  clamp(l);
  cancelAnimationFrame(raf);
  raf = requestAnimationFrame(() => updateLayerLive(l));
});

function endPointer(e: PointerEvent) {
  pointers.delete(e.pointerId);
  if (pointers.size === 0 && gesture) {
    gesture = null;
    renderAll();
  } else if (pointers.size === 1 && gesture?.type === 'pinch') {
    gesture = null;
  }
}
svg.addEventListener('pointerup', endPointer);
svg.addEventListener('pointercancel', endPointer);

document.addEventListener('keydown', (e) => {
  const l = selectedLayer();
  if (!l || (e.target as HTMLElement).closest('input, textarea, select, dialog')) return;
  const step = e.shiftKey ? 10 : 1.5;
  const moves: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
  if (moves[e.key]) {
    l.x += moves[e.key][0];
    l.y += moves[e.key][1];
    l.placement = undefined;
    clamp(l);
    renderAll();
    e.preventDefault();
  } else if (e.key === 'Delete' || e.key === 'Backspace') {
    removeLayer(l.id);
    e.preventDefault();
  } else if (e.key === 'Escape') {
    select(null);
  }
});

// ---------- toolbar ----------

const copyDialog = $<HTMLDialogElement>('[data-copy-dialog]');

$('[data-toolbar]').addEventListener('click', (e) => {
  const act = (e.target as HTMLElement).closest('button')?.dataset.act;
  const l = selectedLayer();
  if (!act || !l) return;
  if (act === 'zoom') { state.zoom = !state.zoom; renderStage(); return; }
  if (act === 'center') { l.x = 200; l.rot = 0; }
  if (act === 'bigger') l.scale *= 1.08;
  if (act === 'smaller') l.scale /= 1.08;
  if (act === 'rotate') l.rot = (l.rot + 15) % 360;
  if (act === 'delete') return removeLayer(l.id);
  if (act === 'dup') {
    $$<HTMLButtonElement>('[data-copy-to]', copyDialog).forEach((b) => (b.disabled = b.value === l.view));
    copyDialog.showModal();
    return;
  }
  l.placement = undefined;
  clamp(l);
  renderAll();
});

copyDialog.addEventListener('close', () => {
  const to = copyDialog.returnValue as ViewId;
  const l = selectedLayer();
  if (!to || !l) return;
  const copy: Layer = { ...l, id: nextId++, view: to, placement: undefined };
  state.layers.push(copy);
  state.selected = copy.id;
  place(to === 'back' ? (copy.method === 'embroidery' ? 'neck' : 'upper-back') : 'left-chest', false);
  toast(`Copied to the ${to}. Drag it where you want it.`);
});

// ---------- options ----------

function setView(v: ViewId) {
  state.view = v;
  $$('[data-view]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.view === v)));
  if (selectedLayer()?.view !== v) { state.selected = null; state.zoom = false; }
  renderAll();
}
$$('[data-view]').forEach((b) => b.addEventListener('click', () => setView(b.dataset.view as ViewId)));

function renderFabrics() {
  const wrap = $('[data-fabrics]');
  const g = garment();
  if (!g.fabrics.some((f) => f.id === state.fabric)) state.fabric = g.fabrics[0].id;
  wrap.innerHTML = g.fabrics
    .map((f) => `<label class="st-card"><input type="radio" name="fabric" value="${f.id}" ${f.id === state.fabric ? 'checked' : ''} />
      <span class="st-card-title">${f.name}</span><span class="st-card-note">${f.note}</span>
      <span class="st-card-price">${f.surcharge ? `+ AED ${f.surcharge}` : 'Included'}</span></label>`)
    .join('');
  $$<HTMLInputElement>('input[name="fabric"]', wrap).forEach((r) => r.addEventListener('change', () => { state.fabric = r.value; renderPrice(); }));
  $('[data-tipping-wrap]').hidden = state.garment !== 'polo';
  $('[data-product-name]').textContent = g.name;
}

$$<HTMLInputElement>('input[name="garment"]').forEach((r) =>
  r.addEventListener('change', () => {
    const from = state.garment;
    state.garment = r.value as GarmentId;
    // Keep each logo in the same place on the new garment.
    for (const l of state.layers) {
      const p = l.placement && placements.find((x) => x.id === l.placement);
      if (p) {
        const at = spotFor(state.garment, p);
        Object.assign(l, { x: at.x, y: at.y, rot: at.rot });
      } else {
        const a = garmentPhotos[from][l.view], b = garmentPhotos[state.garment][l.view];
        l.y = b.neckY + (l.y - a.neckY);
      }
      clamp(l);
    }
    renderFabrics();
    renderAll();
  }),
);

$$('[data-colour]').forEach((b) =>
  b.addEventListener('click', () => {
    state.colour = b.dataset.colour!;
    state.colourName = b.dataset.name!;
    $$('[data-colour]').forEach((x) => x.setAttribute('aria-checked', String(x === b)));
    $('[data-colour-name]').textContent = state.colourName;
    $<HTMLInputElement>('[data-text-colour]').value = luminance(state.colour) > 0.6 ? '#1d1d1f' : '#ffffff';
    renderAll();
  }),
);

$$('[data-tipping]').forEach((b) =>
  b.addEventListener('click', () => {
    state.tipping = b.dataset.tipping!;
    $$('[data-tipping]').forEach((x) => x.setAttribute('aria-checked', String(x === b)));
    renderAll();
    renderPrice();
  }),
);

function setMethodInputs(m: MethodId) {
  $$<HTMLInputElement>('input[name="method"]').forEach((r) => (r.checked = r.value === m));
}

function setMethod(m: MethodId) {
  state.method = m;
  setMethodInputs(m);
  const onSide = state.layers.filter((x) => x.view === state.view);
  const l = selectedLayer() || (onSide.length === 1 ? onSide[0] : null);
  if (l) {
    l.method = m;
    const before = l.scale;
    clamp(l);
    if (l.scale < before - 1e-6) toast(`${methods[m].name} goes up to ${methods[m].maxWidthCm} cm wide, so we resized this logo.`);
  }
  renderAll();
}
$$<HTMLInputElement>('input[name="method"]').forEach((r) => r.addEventListener('change', () => setMethod(r.value as MethodId)));
$$<HTMLElement>('[data-finish]').forEach((c) => c.addEventListener('click', () => setMethod(c.dataset.finish as MethodId)));

$$<HTMLInputElement>('[data-size]').forEach((inp) => {
  inp.addEventListener('input', () => {
    state.qty[inp.dataset.size!] = Math.max(0, Math.min(5000, Math.floor(Number(inp.value) || 0)));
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
  await preloadPhotos();
  setInlinePhotos(true);
  try { buildSide(s, v); } finally { setInlinePhotos(false); }
  const xml = new XMLSerializer().serializeToString(s);
  const img = await loadImage('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(xml));
  const c = document.createElement('canvas');
  c.width = size;
  c.height = (size * 480) / 400;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(c.width / 2, c.height * 0.35, 10, c.width / 2, c.height * 0.4, c.width * 0.8);
  grad.addColorStop(0, '#f4f4f3');
  grad.addColorStop(1, '#dcdcdb');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(img, 0, 0, c.width, c.height);
  return c;
}

async function mockupCanvas(size = 600) {
  const sides = views.filter((v) => state.layers.some((l) => l.view === v.id));
  const list = sides.length ? sides : [views[0]];
  const parts = await Promise.all(list.map((v) => sidePng(v.id, size)));
  const h = (size * 480) / 400;
  const c = document.createElement('canvas');
  c.width = size * parts.length;
  c.height = h + 70;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, c.width, c.height);
  parts.forEach((p, i) => {
    ctx.drawImage(p, i * size, 0);
    ctx.fillStyle = '#555';
    ctx.font = '600 18px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(list[i].label, i * size + size / 2, h + 24);
  });
  ctx.fillStyle = '#941434';
  ctx.font = '600 15px Inter, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`Orvalta Design Studio · ${garment().name} · ${state.colourName}`, 20, h + 56);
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
  const sz = sizes.filter((s) => state.qty[s] > 0).map((s) => `${s}: ${state.qty[s]}`).join(', ') || '-';
  const art = state.layers
    .map((l) => {
      const where = l.placement ? placements.find((x) => x.id === l.placement)!.label : `${viewLabel(l.view)} (custom position)`;
      return `- ${where}: ${methods[l.method].name}, ${l.kind === 'text' ? `text "${l.text}"` : `logo "${l.name}"`}, ${widthCm(l).toFixed(1)} x ${heightCm(l).toFixed(1)} cm${l.rot ? `, rotated ${Math.round(l.rot)}°` : ''}`;
    })
    .join('\n');
  return {
    p,
    text:
      `Design Studio order\n` +
      `Garment: ${p.g.name}\nColour: ${state.colourName}\nFabric: ${p.fabric.name}\n` +
      (state.garment === 'polo' ? `Collar and cuffs: ${p.tip.name}\n` : '') +
      `Sizes: ${sz}\nTotal pieces: ${p.qty}\n\nArtwork:\n${art || '-'}\n\n` +
      `Website price: ${aed(p.total)} incl. VAT (${p.qty ? aed(p.total / p.qty) : '-'} a piece)`,
  };
}

// ---------- cart (kept in this browser until checkout goes live) ----------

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
    li.innerHTML = '<img alt="" /><div><strong></strong><span></span><b></b></div><button type="button" aria-label="Remove">×</button>';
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
  const thumb = (await sidePng(state.layers[0]?.view || 'front', 220)).toDataURL('image/jpeg', 0.8);
  const items = readCart();
  items.push({
    id: String(Date.now()),
    title: `${p.g.name}, ${state.colourName}`,
    detail: `${p.qty} pcs · ${p.logos.length} logo${p.logos.length === 1 ? '' : 's'} · ${[...new Set(p.logos.map((x) => x.m.name))].join(' + ')}`,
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
    void openQuote(true);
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
    const p = document.createElement('p');
    p.textContent = `${items.length} item${items.length === 1 ? '' : 's'} from your cart, ${aed(items.reduce((a, b) => a + b.total, 0))} incl. VAT`;
    prev.append(p);
  } else {
    const c = await mockupCanvas(260);
    const img = document.createElement('img');
    img.src = c.toDataURL('image/png');
    img.alt = 'Your design';
    const { p } = orderSpec();
    const cap = document.createElement('p');
    cap.textContent = `${p.qty || 'No'} pieces · ${aed(p.total)} incl. VAT`;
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
  fd.set('your-product', `Design Studio: ${garment().name}`);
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

const bar = $('[data-mobile-bar]');
new IntersectionObserver(([en]) => bar.classList.toggle('is-hidden', en.isIntersecting), { threshold: 0.2 }).observe($('[data-summary]'));

renderFabrics();
renderAll();
renderCart();
