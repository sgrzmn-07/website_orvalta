// Design Studio catalogue and pricing.
//
// PLACEHOLDER DATA: every garment, fabric, colour and price below is a stand-in
// for the prototype. Replace with Orvalta's real catalogue and price list
// before the studio takes real orders. Prices are in AED, excluding VAT.

export type MethodId = 'dtf' | 'embroidery';
export type ViewId = 'front' | 'back';
export type GarmentId = 'tee' | 'polo';

export interface Garment {
  id: GarmentId;
  name: string;
  short: string;
  basePrice: number;
  fabrics: { id: string; name: string; note: string; surcharge: number }[];
}

export const views: { id: ViewId; label: string }[] = [
  { id: 'front', label: 'Front' },
  { id: 'back', label: 'Back' },
];

export const colours = [
  { name: 'White', hex: '#f8f8f6' },
  { name: 'Black', hex: '#161616' },
  { name: 'Cool Grey', hex: '#9998a4' },
  { name: 'Heather Grey', hex: '#bdbdbf' },
  { name: 'Navy', hex: '#1f2a44' },
  { name: 'Royal Blue', hex: '#234a9a' },
  { name: 'Sky', hex: '#8fbbe0' },
  { name: 'Bottle Green', hex: '#0e5831' },
  { name: 'Orvalta Red', hex: '#941434' },
  { name: 'Maroon', hex: '#5a1625' },
  { name: 'Royal Purple', hex: '#5b3b94' },
  { name: 'Sand', hex: '#d8c7a8' },
];

/** Knitted collar and cuff tipping, polo only. Two stripe colours. */
export const tippings = [
  { id: 'none', name: 'No tipping', stripes: [] as string[], surcharge: 0 },
  { id: 'red-white', name: 'Red and white', stripes: ['#c4202f', '#ffffff'], surcharge: 3 },
  { id: 'navy-white', name: 'Navy and white', stripes: ['#1f2a44', '#ffffff'], surcharge: 3 },
  { id: 'white-black', name: 'White and black', stripes: ['#ffffff', '#161616'], surcharge: 3 },
  { id: 'gold-black', name: 'Gold and black', stripes: ['#c9a227', '#161616'], surcharge: 3 },
];

export const garments: Garment[] = [
  {
    id: 'tee',
    name: 'Classic Crew T-shirt',
    short: 'T-shirt',
    basePrice: 18,
    fabrics: [
      { id: 'cotton-180', name: '100% Cotton 180 gsm', note: 'Soft everyday tee', surcharge: 0 },
      { id: 'cotton-220', name: 'Heavy Cotton 220 gsm', note: 'Premium, holds shape', surcharge: 6 },
      { id: 'drifit', name: 'Dri-Fit Polyester', note: 'Sports and outdoor staff', surcharge: 4 },
      { id: 'cvc', name: 'CVC 60/40 Blend', note: 'Less shrink, easy care', surcharge: 3 },
    ],
  },
  {
    id: 'polo',
    name: 'Piqué Polo Shirt',
    short: 'Polo',
    basePrice: 32,
    fabrics: [
      { id: 'pique-220', name: 'Cotton Piqué 220 gsm', note: 'Classic staff uniform', surcharge: 0 },
      { id: 'pc-pique', name: 'Poly-Cotton Piqué', note: 'Keeps colour, less ironing', surcharge: 2 },
      { id: 'drifit-pique', name: 'Dri-Fit Piqué', note: 'Cool for outdoor teams', surcharge: 5 },
    ],
  },
];

export const sizes = ['XS', 'S', 'M', 'L', 'XL', '2XL', '3XL'];
/** Extra per piece for these sizes. */
export const sizeSurcharge: Record<string, number> = { '2XL': 3, '3XL': 3 };

/** Logo sizes are shown in cm: this many viewBox units per cm on every garment photo. */
export const unitsPerCm = 4.6;

/**
 * Where a garment photo sits in the 400 x 480 viewBox, and its landmarks.
 * The photos are greyscale "shading maps" (mid grey = the fabric's own colour)
 * so any colour can be laid over them while the real folds stay.
 */
export interface GarmentPhoto {
  src: string;
  x: number;
  y: number;
  w: number;
  h: number;
  /** Centre line of the body. */
  cx: number;
  /** Bottom of the neckline (front) or collar (back) on the centre line. */
  neckY: number;
  /** Sleeve logo spots, wearer's left and right. Front only. */
  sleeves?: Record<'left' | 'right', { x: number; y: number; rot: number }>;
  /** Knitted tipping lines (polo collar and cuffs), as SVG path data. */
  tipping?: string[];
}

/**
 * Garment photos. Source photos are from Unsplash, free for commercial use
 * under the Unsplash License (https://unsplash.com/license):
 *   T-shirt: https://images.unsplash.com/photo-1651761179569-4ba2aa054997
 *   Polo:    https://images.unsplash.com/photo-1671438118097-479e63198629
 * Backgrounds were removed, and the back views were made from the fronts
 * (neckline, collar and placket retouched). To use Orvalta's own photos, see
 * src/data/studio-photos.md.
 */
export const garmentPhotos: Record<GarmentId, Record<ViewId, GarmentPhoto>> = {
  tee: {
    front: {
      src: '/media/studio/tee-front.webp', x: 4.8, y: 58, w: 382.2, h: 361.8, cx: 200, neckY: 115,
      sleeves: { left: { x: 338, y: 166, rot: -32 }, right: { x: 61, y: 166, rot: 42 } },
    },
    back: { src: '/media/studio/tee-back.webp', x: 13.5, y: 58, w: 382.2, h: 361.8, cx: 200, neckY: 71 },
  },
  polo: {
    front: {
      src: '/media/studio/polo-front.webp', x: 27.8, y: 47, w: 352.4, h: 385.8, cx: 200, neckY: 108,
      sleeves: { left: { x: 338, y: 168, rot: -50 }, right: { x: 66, y: 166, rot: 42 } },
      tipping: [
        'M150 66 L167 110 L198 105', 'M250 65 L234 110 L202 105',
        'M35 178 L64 207', 'M346.4 209.5 L370.4 168.5',
      ],
    },
    back: { src: '/media/studio/polo-back.webp', x: 20.3, y: 47, w: 352.4, h: 385.8, cx: 200, neckY: 115, tipping: ['M161 113.5 L239 113.5', 'M27 168.8 L52 208.8', 'M338.9 206.8 L363.9 176.8'] },
  },
};

export interface Placement {
  id: string;
  label: string;
  view: ViewId;
  /** Offset from the neck point in cm: right is the wearer's left. */
  dx?: number;
  dy?: number;
  sleeve?: 'left' | 'right';
  /** Suggested width in cm per method. */
  cm: Record<MethodId, number>;
}

// Standard positions, sized from common decorator guides
// (left chest about 9 cm, sleeve about 6 cm, full back about 30 cm).
export const placements: Placement[] = [
  { id: 'left-chest', label: 'Left chest', view: 'front', dx: 9.5, dy: 10, cm: { dtf: 9, embroidery: 8 } },
  { id: 'right-chest', label: 'Right chest', view: 'front', dx: -9.5, dy: 10, cm: { dtf: 9, embroidery: 8 } },
  { id: 'centre-chest', label: 'Centre chest', view: 'front', dx: 0, dy: 14, cm: { dtf: 22, embroidery: 18 } },
  { id: 'full-front', label: 'Full front', view: 'front', dx: 0, dy: 26, cm: { dtf: 28, embroidery: 24 } },
  { id: 'left-sleeve', label: 'Left sleeve', view: 'front', sleeve: 'left', cm: { dtf: 6, embroidery: 6 } },
  { id: 'right-sleeve', label: 'Right sleeve', view: 'front', sleeve: 'right', cm: { dtf: 6, embroidery: 6 } },
  { id: 'neck', label: 'Below collar', view: 'back', dx: 0, dy: 5, cm: { dtf: 7, embroidery: 7 } },
  { id: 'upper-back', label: 'Upper back', view: 'back', dx: 0, dy: 11, cm: { dtf: 28, embroidery: 24 } },
  { id: 'full-back', label: 'Full back', view: 'back', dx: 0, dy: 25, cm: { dtf: 30, embroidery: 25 } },
];

/** Where a placement lands on a garment, in viewBox units. */
export function spotFor(g: GarmentId, p: Placement) {
  const ph = garmentPhotos[g][p.view];
  if (p.sleeve && ph.sleeves) return ph.sleeves[p.sleeve];
  return { x: ph.cx + (p.dx || 0) * unitsPerCm, y: ph.neckY + (p.dy || 0) * unitsPerCm, rot: 0 };
}

export interface MethodInfo {
  id: MethodId;
  name: string;
  tagline: string;
  feel: string;
  /** One-off fee per embroidered logo (digitising), charged once per order. */
  setupPerLogo: number;
  minQty: number;
  /** Largest allowed logo width in cm. */
  maxWidthCm: number;
  /** Per piece, per logo, by logo width band. */
  pricePerLogo: { upToCm: number; price: number }[];
}

export const methods: Record<MethodId, MethodInfo> = {
  dtf: {
    id: 'dtf',
    name: 'DTF Print',
    tagline: 'Full colour, photo detail, any design',
    feel: 'A thin, soft, slightly satin film pressed into the fabric. Best for colourful or detailed artwork and big back prints.',
    setupPerLogo: 0,
    minQty: 10,
    maxWidthCm: 35,
    pricePerLogo: [
      { upToCm: 10, price: 6 },
      { upToCm: 20, price: 10 },
      { upToCm: 28, price: 15 },
      { upToCm: 35, price: 20 },
    ],
  },
  embroidery: {
    id: 'embroidery',
    name: 'Embroidery',
    tagline: 'Stitched thread, premium and long lasting',
    feel: 'Raised satin-stitch thread with a soft sheen. The classic uniform look, washes for years. Fine detail is simplified.',
    setupPerLogo: 60,
    minQty: 12,
    maxWidthCm: 25,
    pricePerLogo: [
      { upToCm: 10, price: 10 },
      { upToCm: 15, price: 16 },
      { upToCm: 20, price: 24 },
      { upToCm: 25, price: 32 },
    ],
  },
};

/** Quantity discount on the whole garment + decoration price. */
export const quantityTiers = [
  { min: 1, discount: 0 },
  { min: 25, discount: 0.08 },
  { min: 50, discount: 0.15 },
  { min: 100, discount: 0.22 },
  { min: 250, discount: 0.3 },
];

export const vatRate = 0.05;
