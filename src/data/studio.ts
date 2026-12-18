// Design Studio catalogue and pricing.
//
// PLACEHOLDER DATA: every garment, fabric, colour and price below is a stand-in
// for the prototype. Replace with Orvalta's real catalogue and price list
// before the studio takes real orders. Prices are in AED, excluding VAT.

export type MethodId = 'dtf' | 'embroidery';
export type ViewId = 'front' | 'back' | 'lsleeve' | 'rsleeve';

export interface PrintArea {
  /** Print area in the 400 x 480 SVG viewBox of that view. */
  x: number;
  y: number;
  w: number;
  h: number;
  /** Real-world width of the area in cm, used to show logo size in cm. */
  widthCm: number;
}

export interface Garment {
  id: string;
  name: string;
  basePrice: number;
  colours: { name: string; hex: string }[];
  fabrics: { id: string; name: string; note: string; surcharge: number }[];
  sizes: string[];
  /** Extra per piece for these sizes. */
  sizeSurcharge: Record<string, number>;
  areas: Record<ViewId, PrintArea>;
}

export const views: { id: ViewId; label: string }[] = [
  { id: 'front', label: 'Front' },
  { id: 'back', label: 'Back' },
  { id: 'lsleeve', label: 'Left sleeve' },
  { id: 'rsleeve', label: 'Right sleeve' },
];

export const garments: Garment[] = [
  {
    id: 'classic-tee',
    name: 'Classic Crew T-shirt',
    basePrice: 18,
    colours: [
      { name: 'White', hex: '#f7f7f5' },
      { name: 'Black', hex: '#1d1d1f' },
      { name: 'Orvalta Red', hex: '#941434' },
      { name: 'Royal Purple', hex: '#5b3b94' },
      { name: 'Navy', hex: '#1f2a44' },
      { name: 'Heather Grey', hex: '#b9bbbd' },
      { name: 'Sand', hex: '#d8c7a8' },
      { name: 'Bottle Green', hex: '#1f4d3a' },
      { name: 'Sky', hex: '#8fbbe0' },
    ],
    fabrics: [
      { id: 'cotton-180', name: '100% Cotton 180 gsm', note: 'Soft everyday tee', surcharge: 0 },
      { id: 'cotton-220', name: 'Heavy Cotton 220 gsm', note: 'Premium, holds shape', surcharge: 6 },
      { id: 'drifit', name: 'Dri-Fit Polyester', note: 'Sports and outdoor staff', surcharge: 4 },
      { id: 'cvc', name: 'CVC 60/40 Blend', note: 'Less shrink, easy care', surcharge: 3 },
    ],
    sizes: ['XS', 'S', 'M', 'L', 'XL', '2XL', '3XL'],
    sizeSurcharge: { '2XL': 3, '3XL': 3 },
    areas: {
      front: { x: 130, y: 120, w: 140, h: 190, widthCm: 30 },
      back: { x: 125, y: 100, w: 150, h: 220, widthCm: 32 },
      lsleeve: { x: 150, y: 170, w: 100, h: 110, widthCm: 9 },
      rsleeve: { x: 150, y: 170, w: 100, h: 110, widthCm: 9 },
    },
  },
];

export interface MethodInfo {
  id: MethodId;
  name: string;
  tagline: string;
  /** Setup fee charged once per decorated position. */
  setupPerPosition: number;
  minQty: number;
  /** Largest allowed logo width in cm. */
  maxWidthCm: number;
  /** Per piece, per position, by logo width band. */
  pricePerPosition: { upToCm: number; price: number }[];
}

export const methods: Record<MethodId, MethodInfo> = {
  dtf: {
    id: 'dtf',
    name: 'DTF Print',
    tagline: 'Full colour, photo detail, any design',
    setupPerPosition: 0,
    minQty: 10,
    maxWidthCm: 32,
    pricePerPosition: [
      { upToCm: 10, price: 6 },
      { upToCm: 20, price: 10 },
      { upToCm: 32, price: 15 },
    ],
  },
  embroidery: {
    id: 'embroidery',
    name: 'Embroidery',
    tagline: 'Stitched, premium, lasts for years',
    setupPerPosition: 75,
    minQty: 12,
    maxWidthCm: 12,
    pricePerPosition: [
      { upToCm: 7, price: 9 },
      { upToCm: 10, price: 13 },
      { upToCm: 12, price: 17 },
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
