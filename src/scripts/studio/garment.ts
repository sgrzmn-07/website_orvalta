// Garments for the Design Studio, drawn from real photos in a 400 x 480 viewBox.
//
// Each garment photo is stored as a greyscale shading map with transparency:
// mid grey is the fabric's own colour, darker is fold shadow, lighter is
// highlight. A hard-light blend of that map over a flat colour gives the shirt
// in any colour while keeping the real folds and knit. The same map is blended
// over DTF prints (fully) and embroidery (partly), so artwork follows the folds.

import { garmentPhotos } from '../../data/studio';
import type { GarmentId, ViewId, GarmentPhoto } from '../../data/studio';

export function luminance(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
}

/**
 * Photo sources. On screen the browser loads them by URL; for a downloaded
 * mockup the SVG is drawn as an image, which can't load URLs, so they are
 * inlined as data URLs while exporting.
 */
const photoSrc: Record<string, string> = {};
let inline = false;
export const setInlinePhotos = (on: boolean) => { inline = on; };
const photoHref = (ph: GarmentPhoto) => (inline && photoSrc[ph.src]) || ph.src;

export async function preloadPhotos() {
  if (Object.keys(photoSrc).length) return;
  const all = Object.values(garmentPhotos).flatMap((v) => Object.values(v));
  await Promise.all(all.map(async (ph) => {
    try {
      const blob = await (await fetch(ph.src)).blob();
      photoSrc[ph.src] = await new Promise<string>((res, rej) => {
        const r = new FileReader();
        r.onload = () => res(String(r.result));
        r.onerror = rej;
        r.readAsDataURL(blob);
      });
    } catch { /* keep the URL */ }
  }));
}

const photo = (ph: GarmentPhoto, result: string) =>
  `<feImage href="${photoHref(ph)}" x="${ph.x}" y="${ph.y}" width="${ph.w}" height="${ph.h}" preserveAspectRatio="none" result="${result}"/>`;

const imageTag = (ph: GarmentPhoto, extra = '') =>
  `<image href="${photoHref(ph)}" x="${ph.x}" y="${ph.y}" width="${ph.w}" height="${ph.h}" preserveAspectRatio="none" ${extra}/>`;

/** Filters and the garment mask for one SVG. `s` keeps ids unique per SVG. */
export function garmentDefs(g: GarmentId, v: ViewId, s: string, colour: string) {
  const ph = garmentPhotos[g][v];
  return `
    <mask id="gm-${s}" maskUnits="userSpaceOnUse" x="0" y="0" width="400" height="480" style="mask-type:alpha" mask-type="alpha">${imageTag(ph)}</mask>
    <filter id="rc-${s}" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
      <feFlood flood-color="${colour}" result="c"/>
      <feBlend in="SourceGraphic" in2="c" mode="hard-light" result="b"/>
      <feComposite in="b" in2="SourceAlpha" operator="in"/>
    </filter>
    <filter id="gs-${s}" x="-20%" y="-200%" width="140%" height="500%"><feGaussianBlur stdDeviation="9"/></filter>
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
      <feMerge result="e"><feMergeNode in="sh"/><feMergeNode in="lit"/></feMerge>
      ${photo(ph, 'ph')}
      <feBlend in="ph" in2="e" mode="hard-light" result="eh"/>
      <feComposite in="eh" in2="e" operator="in" result="ehi"/>
      <feComposite in="ehi" in2="e" operator="arithmetic" k2="0.45" k3="0.55"/>
    </filter>
    <filter id="dtf-${s}" x="-5%" y="-5%" width="110%" height="110%" color-interpolation-filters="sRGB">
      <feTurbulence type="fractalNoise" baseFrequency="1.3 1.1" numOctaves="1" seed="9" result="n"/>
      <feColorMatrix in="n" type="matrix" values="0.1 0 0 0 0.93  0.1 0 0 0 0.93  0.1 0 0 0 0.93  0 0 0 0 1" result="ng"/>
      <feBlend in="SourceGraphic" in2="ng" mode="multiply" result="m"/>
      ${photo(ph, 'ph')}
      <feBlend in="ph" in2="m" mode="hard-light" result="hl"/>
      <feComposite in="hl" in2="SourceGraphic" operator="in"/>
    </filter>`;
}

/** Ground shadow and the coloured garment photo. Goes under the artwork. */
export function garmentBase(g: GarmentId, v: ViewId, s: string) {
  const ph = garmentPhotos[g][v];
  const bottom = ph.y + ph.h;
  return `
    <ellipse cx="${ph.cx}" cy="${bottom - 6}" rx="${ph.w * 0.36}" ry="10" fill="#000" opacity=".22" filter="url(#gs-${s})"/>
    ${imageTag(ph, `filter="url(#rc-${s})"`)}`;
}

/** Knitted tipping stripes on the polo collar and cuffs, shaded by the photo. */
export function garmentDetails(g: GarmentId, v: ViewId, s: string, tipping: string[]) {
  const ph = garmentPhotos[g][v];
  if (!tipping.length || !ph.tipping?.length) return '';
  const [a, b] = tipping;
  return `<g fill="none" stroke-linecap="butt" stroke-linejoin="round" filter="url(#dtf-${s})">${ph.tipping
    .map((d) => `<path d="${d}" stroke="${a}" stroke-width="2.1"/><path d="${d}" stroke="${b}" stroke-width="0.7"/>`)
    .join('')}</g>`;
}
