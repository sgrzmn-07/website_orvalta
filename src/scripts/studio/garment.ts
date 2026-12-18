// T-shirt artwork for each side, drawn in a 400 x 480 viewBox and coloured live.
import type { ViewId } from '../../data/studio';

function shade(hex: string, amt: number) {
  const n = parseInt(hex.slice(1), 16);
  const f = (c: number) => Math.max(0, Math.min(255, Math.round(c + (amt < 0 ? c * amt : (255 - c) * amt))));
  const r = f(n >> 16), g = f((n >> 8) & 255), b = f(n & 255);
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;
}

const BODY =
  'M148 50 C162 58 178 60 200 60 C222 60 238 58 252 50 L302 66 C330 82 352 100 372 120 L338 190 L300 170 L301 440 Q200 456 99 440 L100 170 L62 190 L28 120 C48 100 70 82 98 66 Z';
const SLEEVE = 'M112 84 Q200 66 288 84 L322 372 Q200 392 78 372 Z';

export function garmentSvg(view: ViewId, colour: string) {
  const dark = shade(colour, -0.28);
  const darker = shade(colour, -0.45);
  const light = shade(colour, 0.25);
  const id = `g${view}`;
  const grad = `
    <defs>
      <linearGradient id="${id}-h" x1="0" x2="1" y1="0" y2="0">
        <stop offset="0" stop-color="#000" stop-opacity=".22"/>
        <stop offset=".18" stop-color="#000" stop-opacity="0"/>
        <stop offset=".5" stop-color="#fff" stop-opacity=".07"/>
        <stop offset=".82" stop-color="#000" stop-opacity="0"/>
        <stop offset="1" stop-color="#000" stop-opacity=".22"/>
      </linearGradient>
      <linearGradient id="${id}-v" x1="0" x2="0" y1="0" y2="1">
        <stop offset="0" stop-color="#fff" stop-opacity=".08"/>
        <stop offset=".75" stop-color="#000" stop-opacity="0"/>
        <stop offset="1" stop-color="#000" stop-opacity=".14"/>
      </linearGradient>
    </defs>`;

  if (view === 'lsleeve' || view === 'rsleeve') {
    const flip = view === 'rsleeve' ? ' transform="translate(400 0) scale(-1 1)"' : '';
    return `${grad}
      <g${flip}>
        <ellipse cx="200" cy="452" rx="150" ry="12" fill="#000" opacity=".08"/>
        <path d="${SLEEVE}" fill="${colour}" stroke="${dark}" stroke-width="1.5"/>
        <path d="${SLEEVE}" fill="url(#${id}-h)"/>
        <path d="${SLEEVE}" fill="url(#${id}-v)"/>
        <path d="M112 84 Q200 66 288 84 L290 100 Q200 82 110 100 Z" fill="${dark}" opacity=".35"/>
        <path d="M84 336 Q200 356 316 336 L322 372 Q200 392 78 372 Z" fill="${dark}" opacity=".25"/>
        <path d="M86 344 Q200 364 314 344" fill="none" stroke="${darker}" stroke-width="1" stroke-dasharray="4 3" opacity=".6"/>
        <path d="M150 120 Q160 240 140 340" fill="none" stroke="#000" stroke-opacity=".05" stroke-width="10"/>
        <path d="M260 120 Q250 250 268 340" fill="none" stroke="#fff" stroke-opacity=".06" stroke-width="12"/>
      </g>`;
  }

  const isBack = view === 'back';
  const neck = isBack
    ? 'M148 50 C162 58 178 60 200 60 C222 60 238 58 252 50 C236 64 220 68 200 68 C180 68 164 64 148 50 Z'
    : 'M148 50 C162 58 178 60 200 60 C222 60 238 58 252 50 C240 80 222 92 200 92 C178 92 160 80 148 50 Z';
  const rib = isBack
    ? 'M150 52 C166 64 182 68 200 68 C218 68 234 64 250 52'
    : 'M150 52 C162 80 180 92 200 92 C220 92 238 80 250 52';
  return `${grad}
    <ellipse cx="200" cy="456" rx="140" ry="12" fill="#000" opacity=".08"/>
    <path d="${BODY}" fill="${colour}" stroke="${dark}" stroke-width="1.5" stroke-linejoin="round"/>
    <path d="${BODY}" fill="url(#${id}-h)"/>
    <path d="${BODY}" fill="url(#${id}-v)"/>
    <path d="${neck}" fill="${isBack ? dark : darker}" opacity="${isBack ? '.55' : '.7'}"/>
    <path d="${rib}" fill="none" stroke="${light}" stroke-width="7" stroke-opacity=".35" stroke-linecap="round"/>
    <path d="${rib}" fill="none" stroke="${dark}" stroke-width="1.2" stroke-dasharray="3 3" opacity=".7" transform="translate(0 6)"/>
    <path d="M98 66 L100 170 M302 66 L300 170" stroke="${dark}" stroke-width="1.2" opacity=".55" fill="none"/>
    <path d="M38 112 L66 178 M362 112 L334 178" stroke="${dark}" stroke-width="1" stroke-dasharray="4 3" opacity=".55" fill="none"/>
    <path d="M100 428 Q200 444 300 428" stroke="${dark}" stroke-width="1" stroke-dasharray="4 3" opacity=".6" fill="none"/>
    <path d="M120 200 Q130 320 112 420" fill="none" stroke="#000" stroke-opacity=".05" stroke-width="14"/>
    <path d="M282 200 Q270 320 290 420" fill="none" stroke="#000" stroke-opacity=".05" stroke-width="14"/>`;
}
