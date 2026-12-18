// Garment drawings for the Design Studio, in a 400 x 480 viewBox.
//
// Built like a photo mockup: a flat colour base with knit texture, the artwork,
// then fold shadows (multiply) and highlights (screen) laid over the top so the
// print follows the fabric. Collar, placket, buttons and tipping sit on top.

import type { GarmentId, ViewId } from '../../data/studio';

export function shade(hex: string, amt: number) {
  const n = parseInt(hex.slice(1), 16);
  const f = (c: number) => Math.max(0, Math.min(255, Math.round(c + (amt < 0 ? c * amt : (255 - c) * amt))));
  const r = f(n >> 16), g = f((n >> 8) & 255), b = f(n & 255);
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;
}

export function luminance(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
}

const NECK: Record<string, string> = {
  'tee-front': 'C166 88 234 88 248 58',
  'tee-back': 'C172 68 228 68 248 58',
  'polo-front': 'C170 72 230 72 248 58',
  'polo-back': 'C172 66 228 66 248 58',
};

export function bodyPath(g: GarmentId, v: ViewId) {
  const neck = NECK[`${g}-${v}`];
  return `M152 58 ${neck} C268 62 286 66 300 72 C324 84 348 114 368 152 L332 176 C322 166 310 156 300 150 C300 240 302 340 305 440 C240 452 160 452 95 440 C98 340 100 240 100 150 C90 156 78 166 68 176 L32 152 C52 114 76 84 100 72 C114 66 132 62 152 58 Z`;
}

/** Bounding box of the garment, used to keep artwork on the shirt. */
export const garmentBox = { x: 36, y: 60, w: 328, h: 386 };

/** Filters, patterns and clip path for one SVG. `s` keeps ids unique per SVG. */
export function garmentDefs(g: GarmentId, v: ViewId, s: string) {
  const knitFreq = g === 'polo' ? '1.05 0.9' : '1.5 1.3';
  return `
    <clipPath id="clip-${s}"><path d="${bodyPath(g, v)}"/></clipPath>
    <pattern id="rib-${s}" width="1.6" height="1.6" patternUnits="userSpaceOnUse" patternTransform="rotate(55)">
      <rect width=".8" height="1.6" fill="#000" opacity=".5"/><rect x=".8" width=".8" height="1.6" fill="#fff" opacity=".25"/>
    </pattern>
    <linearGradient id="vgrad-${s}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-opacity="0"/><stop offset="1" stop-opacity=".35"/></linearGradient>
    ${g === 'polo'
      ? `<pattern id="knitp-${s}" width=".9" height=".9" patternUnits="userSpaceOnUse">
          <circle cx=".225" cy=".225" r=".2" fill="#000" opacity=".45"/><circle cx=".675" cy=".675" r=".2" fill="#000" opacity=".45"/>
          <circle cx=".19" cy=".19" r=".07" fill="#fff" opacity=".35"/><circle cx=".64" cy=".64" r=".07" fill="#fff" opacity=".35"/></pattern>`
      : `<pattern id="knitp-${s}" width=".55" height=".7" patternUnits="userSpaceOnUse">
          <path d="M.05 .05 L.27 .6 M.5 .05 L.28 .6" stroke="#000" stroke-width=".09" opacity=".35"/>
          <path d="M.09 .05 L.27 .5 M.46 .05 L.28 .5" stroke="#fff" stroke-width=".04" opacity=".3"/></pattern>`}
    <filter id="b4-${s}" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="4"/></filter>
    <filter id="b8-${s}" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="8"/></filter>
    <filter id="b14-${s}" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="14"/></filter>
    <filter id="knit-${s}" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
      <feTurbulence type="fractalNoise" baseFrequency="${knitFreq}" numOctaves="2" seed="7"/>
      <feColorMatrix type="matrix" values="0.33 0.33 0.33 0 0  0.33 0.33 0.33 0 0  0.33 0.33 0.33 0 0  0 0 0 0 1"/>
    </filter>
    <filter id="emb-${s}" x="-15%" y="-15%" width="130%" height="130%" color-interpolation-filters="sRGB">
      <feComponentTransfer in="SourceGraphic" result="post">
        <feFuncR type="discrete" tableValues="0 .2 .4 .6 .8 1"/>
        <feFuncG type="discrete" tableValues="0 .2 .4 .6 .8 1"/>
        <feFuncB type="discrete" tableValues="0 .2 .4 .6 .8 1"/>
        <feFuncA type="discrete" tableValues="0 0 1 1 1"/>
      </feComponentTransfer>
      <feTurbulence type="turbulence" baseFrequency="0.06 2.2" numOctaves="2" seed="4" result="t"/>
      <feColorMatrix in="t" type="matrix" values="0.45 0 0 0 0.6  0.45 0 0 0 0.6  0.45 0 0 0 0.6  0 0 0 0 1" result="tg"/>
      <feBlend in="post" in2="tg" mode="multiply" result="thr"/>
      <feComposite in="thr" in2="post" operator="in" result="thrIn"/>
      <feColorMatrix in="post" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="a"/>
      <feGaussianBlur in="a" stdDeviation="0.8" result="ab"/>
      <feSpecularLighting in="ab" surfaceScale="2.4" specularConstant="0.6" specularExponent="14" lighting-color="#ffffff" result="sp">
        <feDistantLight azimuth="235" elevation="45"/>
      </feSpecularLighting>
      <feComposite in="sp" in2="post" operator="in" result="spIn"/>
      <feComposite in="thrIn" in2="spIn" operator="arithmetic" k2="1" k3="0.55" result="lit"/>
      <feGaussianBlur in="a" stdDeviation="0.9"/>
      <feOffset dx="0.5" dy="1.2"/>
      <feColorMatrix type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 0.5 0" result="sh"/>
      <feMerge><feMergeNode in="sh"/><feMergeNode in="lit"/></feMerge>
    </filter>
    <filter id="dtf-${s}" x="-5%" y="-5%" width="110%" height="110%" color-interpolation-filters="sRGB">
      <feTurbulence type="fractalNoise" baseFrequency="${knitFreq}" numOctaves="1" seed="9" result="n"/>
      <feColorMatrix in="n" type="matrix" values="0.18 0 0 0 0.86  0.18 0 0 0 0.86  0.18 0 0 0 0.86  0 0 0 0 1" result="ng"/>
      <feBlend in="SourceGraphic" in2="ng" mode="multiply" result="m"/>
      <feComposite in="m" in2="SourceGraphic" operator="in"/>
    </filter>`;
}

/** Ground shadow and the coloured garment with its knit texture. Goes under the artwork. */
export function garmentBase(g: GarmentId, v: ViewId, colour: string, s: string) {
  const lum = luminance(colour);
  return `
    <ellipse cx="200" cy="458" rx="150" ry="12" fill="#000" opacity=".28" filter="url(#b8-${s})"/>
    <path d="${bodyPath(g, v)}" fill="${colour}"/>
    <rect x="30" y="40" width="340" height="420" clip-path="url(#clip-${s})" filter="url(#knit-${s})" style="mix-blend-mode:overlay" opacity="${(0.28 + 0.2 * (1 - lum)).toFixed(2)}"/>`;
}

/** Fold shadows and highlights. Goes over the artwork, so prints follow the fabric. */
export function garmentShading(g: GarmentId, v: ViewId, colour: string, s: string, strength = 1) {
  const body = bodyPath(g, v);
  const lum = luminance(colour);
  const sh = (0.16 + 0.2 * lum) * strength;
  const hi = (0.03 + 0.07 * (1 - lum)) * strength;
  const back = v === 'back';
  return `
    <g clip-path="url(#clip-${s})">
      <g style="mix-blend-mode:multiply" opacity="${sh.toFixed(3)}">
        <path d="${body}" fill="none" stroke="#000" stroke-width="18" filter="url(#b8-${s})"/>
        <rect x="30" y="300" width="340" height="160" fill="url(#vgrad-${s})"/>
        <g fill="none" stroke="#000" stroke-linecap="round" filter="url(#b8-${s})">
          <path d="M108 158 C128 186 142 214 148 252" stroke-width="9" opacity=".55"/>
          <path d="M292 158 C272 186 258 214 252 252" stroke-width="9" opacity=".55"/>
          <path d="M138 330 C143 372 141 410 134 448" stroke-width="10" opacity=".4"/>
          <path d="M264 326 C258 370 261 410 268 448" stroke-width="10" opacity=".4"/>
          <path d="M104 88 C111 110 111 132 104 152" stroke-width="8" opacity=".55"/>
          <path d="M296 88 C289 110 289 132 296 152" stroke-width="8" opacity=".55"/>
          <path d="M95 444 C160 455 240 455 305 444" stroke-width="10" opacity=".5"/>
          ${back ? '<path d="M152 66 C172 76 228 76 248 66" stroke-width="8" opacity=".4"/>' : '<path d="M162 74 C178 96 222 96 238 74" stroke-width="8" opacity=".45"/>'}
        </g>
      </g>
      <g style="mix-blend-mode:screen" opacity="${hi.toFixed(3)}" fill="none" stroke="#fff" stroke-linecap="round" filter="url(#b14-${s})">
        <path d="M158 150 C164 200 166 250 160 300" stroke-width="22"/>
        <path d="M244 152 C238 202 236 252 242 302" stroke-width="20"/>
        <path d="M200 300 C204 350 204 400 200 440" stroke-width="16" opacity=".7"/>
        <path d="M302 80 C324 92 342 112 356 140" stroke-width="10"/>
        <path d="M98 80 C76 92 58 112 44 140" stroke-width="10"/>
      </g>
    </g>`;
}

/** Fine knit surface: piqué cells for polos, jersey loops for tees. Visible in close-ups. */
export function garmentKnit(g: GarmentId, v: ViewId, colour: string, s: string, opacity = 1) {
  const lum = luminance(colour);
  return `<rect x="30" y="40" width="340" height="420" fill="url(#knitp-${s})" clip-path="url(#clip-${s})" opacity="${((0.35 + 0.35 * lum) * opacity).toFixed(2)}"/>`;
}

/** Seams, neck rib, collar, placket and tipping. Goes on top of everything. */
export function garmentDetails(g: GarmentId, v: ViewId, colour: string, s: string, tipping: string[]) {
  const dark = shade(colour, -0.3);
  const darker = shade(colour, -0.5);
  const lum = luminance(colour);
  const stitch = lum > 0.5 ? shade(colour, -0.35) : shade(colour, 0.3);
  const seam = `stroke="${dark}" stroke-width="1" fill="none" opacity=".75"`;
  const dash = `stroke="${stitch}" stroke-width=".8" fill="none" stroke-dasharray="2.2 1.6" opacity=".8"`;
  const back = v === 'back';
  let out = `
    <path d="M300 72 C296 100 297 126 300 150 M100 72 C104 100 103 126 100 150" ${seam}/>
    <path d="M97 431 C160 442 240 442 303 431 M97 435 C160 446 240 446 303 435" ${dash}/>`;

  // Sleeve hems, or polo ribbed cuffs with tipping stripes.
  const cuff = (mirror: boolean) => {
    const t = mirror ? ' transform="translate(400 0) scale(-1 1)"' : '';
    if (g === 'polo') {
      const stripes = tipping
        .map((c, i) => `<path d="M${364.5 - i * 2.6} ${146 - i * 4.2} L${329.5 - i * 2.4} ${169.5 - i * 3.8}" stroke="${c}" stroke-width="2.1" fill="none"/>`)
        .join('');
      return `<g${t}>
        <path d="M368 152 L332 176 L325 165 L361 140 Z" fill="${shade(colour, -0.08)}"/>
        <path d="M368 152 L332 176 L325 165 L361 140 Z" fill="url(#rib-${s})" opacity=".5"/>
        ${stripes}
        <path d="M361 140 L325 165" stroke="${dark}" stroke-width=".9" fill="none"/>
      </g>`;
    }
    return `<g${t}><path d="M362 141 L327 165 M364 145 L329 169" ${dash}/></g>`;
  };
  out += cuff(false) + cuff(true);

  if (g === 'tee') {
    if (back) {
      out += `
        <path d="M152 58 C172 68 228 68 248 58" stroke="${shade(colour, -0.06)}" stroke-width="7" fill="none"/>
        <path d="M152 58 C172 68 228 68 248 58" stroke="url(#rib-${s})" stroke-width="7" fill="none" opacity=".5"/>
        <path d="M154 63 C172 73 228 73 246 63" ${dash}/>`;
    } else {
      out += `
        <path d="M152 58 C170 50 230 50 248 58 C236 70 220 76 200 76 C180 76 164 70 152 58 Z" fill="${darker}"/>
        <path d="M152 58 C170 50 230 50 248 58" stroke="${dark}" stroke-width="2" fill="none" opacity=".6"/>
        <path d="M153 60 C166 86 234 86 247 60" stroke="${shade(colour, -0.06)}" stroke-width="8" fill="none"/>
        <path d="M153 60 C166 86 234 86 247 60" stroke="url(#rib-${s})" stroke-width="8" fill="none" opacity=".55"/>
        <path d="M151 57 C166 89 234 89 249 57" stroke="${dark}" stroke-width="1" fill="none" opacity=".7"/>
        <path d="M150 66 C166 96 234 96 250 66" ${dash}/>`;
    }
  } else if (back) {
    const stripes = tipping
      .map((c, i) => `<path d="M${149 + i} ${62 - i * 2.6} C170 ${54 - i * 2.6} 230 ${54 - i * 2.6} ${251 - i} ${62 - i * 2.6}" stroke="${c}" stroke-width="2" fill="none"/>`)
      .join('');
    out += `
      <path d="M146 64 C170 54 230 54 254 64 L250 54 C230 44 170 44 150 54 Z" fill="${shade(colour, -0.04)}"/>
      <path d="M146 64 C170 54 230 54 254 64 L250 54 C230 44 170 44 150 54 Z" fill="url(#rib-${s})" opacity=".35"/>
      <path d="M146 64 C170 54 230 54 254 64" stroke="${darker}" stroke-width="1.2" fill="none" opacity=".6"/>
      ${stripes}
      <path d="M150 70 C172 62 228 62 250 70" stroke="#000" stroke-width="6" fill="none" opacity=".12" filter="url(#b4-${s})"/>`;
  } else {
    // Polo front: inside back of collar, placket, buttons, then the two collar wings.
    const wing = 'M150 54 C145 66 147 82 156 98 L186 116 C190 106 195 96 200 88 C184 82 166 70 153 54 Z';
    const wingStripes = tipping
      .map((c, i) => `<path d="M${152 + i * 2.6} ${60 + i * 0.5} C${149 + i * 2.6} 70 ${151 + i * 2.4} 82 ${159 + i * 2} ${95 - i * 1.4} L${185 + i * 0.6} ${111.5 - i * 3}" stroke="${c}" stroke-width="2" fill="none"/>`)
      .join('');
    const wingG = (fill: string) => `
      <path d="${wing}" fill="${fill}"/>
      <path d="${wing}" fill="url(#rib-${s})" opacity=".12"/>
      ${wingStripes}
      <path d="${wing}" fill="none" stroke="${dark}" stroke-width="1"/>`;
    out += `
      <path d="M150 56 C170 44 230 44 250 56 C238 70 220 78 200 80 C180 78 162 70 150 56 Z" fill="${darker}"/>
      <path d="M150 54 C170 42 230 42 250 54" stroke="${shade(colour, -0.08)}" stroke-width="6" fill="none"/>
      <path d="M191 86 L191 162 L209 162 L209 86" fill="${shade(colour, 0.03)}" stroke="${dark}" stroke-width="1"/>
      <path d="M193.5 90 L193.5 159.5 L206.5 159.5 L206.5 90" ${dash}/>
      ${[108, 136].map((y) => `
        <circle cx="200" cy="${y}" r="3.6" fill="${shade(colour, lum > 0.5 ? -0.12 : 0.12)}" stroke="${dark}" stroke-width=".7"/>
        <circle cx="199" cy="${y - 1}" r="1.2" fill="#fff" opacity=".35"/>
        <circle cx="199.2" cy="${y}" r=".45" fill="${darker}"/><circle cx="200.8" cy="${y}" r=".45" fill="${darker}"/>`).join('')}
      <path d="M156 100 L186 118 L200 90 L170 82 Z" fill="#000" opacity=".25" filter="url(#b4-${s})"/>
      <path d="M244 100 L214 118 L200 90 L230 82 Z" fill="#000" opacity=".25" filter="url(#b4-${s})"/>
      <g>${wingG(shade(colour, 0.05))}</g>
      <g transform="translate(400 0) scale(-1 1)">${wingG(shade(colour, -0.02))}</g>`;
  }
  return out;
}
