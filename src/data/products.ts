// Product list shown on /products/ and the category pages.
// Add a product by adding an entry here. `category` must match a slug in categories.ts.
export interface Product {
  name: string;
  slug: string;
  category: string;
  src: string;
  srcset: string;
  width: number;
  height: number;
  /** Large image opened in the lightbox. */
  full: string;
}

export const products: Product[] = [
  {
    "name": "Custom Men Full Zipper Hoodies",
    "slug": "custom-men-full-zipper-hoodies",
    "category": "apparel",
    "src": "/media/2025/11/Mens-Hoodie-Jacket-Men-Heavy-Full-Zipper.webp",
    "srcset": "/media/2025/11/Mens-Hoodie-Jacket-Men-Heavy-Full-Zipper.webp 800w, /media/2025/11/Mens-Hoodie-Jacket-Men-Heavy-Full-Zipper-300x300.webp 300w, /media/2025/11/Mens-Hoodie-Jacket-Men-Heavy-Full-Zipper-150x150.webp 150w",
    "width": 800,
    "height": 800,
    "full": "/media/2025/11/Mens-Hoodie-Jacket-Men-Heavy-Full-Zipper.webp"
  },
  {
    "name": "Custom Design Quarter Zip Pullover",
    "slug": "custom-design-quarter-zip-pullover",
    "category": "apparel",
    "src": "/media/2025/11/Custom-Design-Quarter-Zip-Pullover.webp",
    "srcset": "/media/2025/11/Custom-Design-Quarter-Zip-Pullover.webp 800w, /media/2025/11/Custom-Design-Quarter-Zip-Pullover-300x300.webp 300w, /media/2025/11/Custom-Design-Quarter-Zip-Pullover-150x150.webp 150w",
    "width": 800,
    "height": 800,
    "full": "/media/2025/11/Custom-Design-Quarter-Zip-Pullover.webp"
  },
  {
    "name": "Custom Polo Shirt",
    "slug": "custom-polo-shirt",
    "category": "apparel",
    "src": "/media/2025/11/polo_shirt.webp",
    "srcset": "/media/2025/11/polo_shirt.webp 1024w, /media/2025/11/polo_shirt-300x300.webp 300w, /media/2025/11/polo_shirt-150x150.webp 150w",
    "width": 1024,
    "height": 1024,
    "full": "/media/2025/11/polo_shirt.webp"
  },
  {
    "name": "Custom Cotton Cap",
    "slug": "custom-cotton-cap",
    "category": "apparel",
    "src": "/media/2025/11/Recycled-Cotton-Cap-Black.webp",
    "srcset": "/media/2025/11/Recycled-Cotton-Cap-Black.webp 1024w, /media/2025/11/Recycled-Cotton-Cap-Black-300x300.webp 300w, /media/2025/11/Recycled-Cotton-Cap-Black-150x150.webp 150w",
    "width": 1024,
    "height": 1024,
    "full": "/media/2025/11/Recycled-Cotton-Cap-Black.webp"
  },
  {
    "name": "Custom Bucket Hat",
    "slug": "custom-bucket-hat",
    "category": "apparel",
    "src": "/media/2025/11/Bucket-Hat-All-Over-Print-Custom.webp",
    "srcset": "/media/2025/11/Bucket-Hat-All-Over-Print-Custom.webp 700w, /media/2025/11/Bucket-Hat-All-Over-Print-Custom-263x300.webp 263w",
    "width": 700,
    "height": 800,
    "full": "/media/2025/11/Bucket-Hat-All-Over-Print-Custom.webp"
  },
  {
    "name": "Custom Visor Cap",
    "slug": "custom-visor-cap",
    "category": "apparel",
    "src": "/media/2025/11/Visor-caps.webp",
    "srcset": "/media/2025/11/Visor-caps.webp 500w, /media/2025/11/Visor-caps-300x300.webp 300w, /media/2025/11/Visor-caps-150x150.webp 150w",
    "width": 500,
    "height": 500,
    "full": "/media/2025/11/Visor-caps.webp"
  },
  {
    "name": "Leather Sleeve Varsity Jacket",
    "slug": "leather-sleeve-varsity-jacket",
    "category": "apparel",
    "src": "/media/2025/11/Original-design-manufacturer-Wholesale-price-men-Plain-varsity-jacket-custom-logo-baseball-Letterman-varsity-jacket.webp",
    "srcset": "/media/2025/11/Original-design-manufacturer-Wholesale-price-men-Plain-varsity-jacket-custom-logo-baseball-Letterman-varsity-jacket.webp 1000w, /media/2025/11/Original-design-manufacturer-Wholesale-price-men-Plain-varsity-jacket-custom-logo-baseball-Letterman-varsity-jacket-300x300.webp 300w, /media/2025/11/Original-design-manufacturer-Wholesale-price-men-Plain-varsity-jacket-custom-logo-baseball-Letterman-varsity-jacket-150x150.webp 150w",
    "width": 1000,
    "height": 1000,
    "full": "/media/2025/11/Original-design-manufacturer-Wholesale-price-men-Plain-varsity-jacket-custom-logo-baseball-Letterman-varsity-jacket.webp"
  },
  {
    "name": "Custom Made Bomber Varsity Jackets",
    "slug": "custom-made-bomber-varsity-jackets",
    "category": "apparel",
    "src": "/media/2025/11/Custom-Letterman-Jackets-Varsity-Jackets.webp",
    "srcset": "/media/2025/11/Custom-Letterman-Jackets-Varsity-Jackets.webp 800w, /media/2025/11/Custom-Letterman-Jackets-Varsity-Jackets-300x263.webp 300w",
    "width": 800,
    "height": 700,
    "full": "/media/2025/11/Custom-Letterman-Jackets-Varsity-Jackets.webp"
  },
  {
    "name": "Medical Scrub Suit",
    "slug": "medical-scrub-suit",
    "category": "uniforms",
    "src": "/media/2025/11/Medical-Scrub-Suit.webp",
    "srcset": "/media/2025/11/Medical-Scrub-Suit.webp 400w, /media/2025/11/Medical-Scrub-Suit-300x300.webp 300w, /media/2025/11/Medical-Scrub-Suit-150x150.webp 150w",
    "width": 400,
    "height": 400,
    "full": "/media/2025/11/Medical-Scrub-Suit.webp"
  },
  {
    "name": "Medical Doctor Lab Coat",
    "slug": "medical-doctor-lab-coat",
    "category": "uniforms",
    "src": "/media/2025/11/Medical-Doctor-Lab-Coat.webp",
    "srcset": "/media/2025/11/Medical-Doctor-Lab-Coat.webp 400w, /media/2025/11/Medical-Doctor-Lab-Coat-300x300.webp 300w, /media/2025/11/Medical-Doctor-Lab-Coat-150x150.webp 150w",
    "width": 400,
    "height": 400,
    "full": "/media/2025/11/Medical-Doctor-Lab-Coat.webp"
  },
  {
    "name": "Customize Housekeeping or Staff or Hospitality Uniforms",
    "slug": "customize-housekeeping-or-staff-or-hospitality-uniforms",
    "category": "uniforms",
    "src": "/media/2025/11/Customize-Housekeeping-or-Staff-or-or-Hospitality-Uniforms.webp",
    "srcset": "/media/2025/11/Customize-Housekeeping-or-Staff-or-or-Hospitality-Uniforms.webp 400w, /media/2025/11/Customize-Housekeeping-or-Staff-or-or-Hospitality-Uniforms-300x300.webp 300w, /media/2025/11/Customize-Housekeeping-or-Staff-or-or-Hospitality-Uniforms-150x150.webp 150w",
    "width": 400,
    "height": 400,
    "full": "/media/2025/11/Customize-Housekeeping-or-Staff-or-or-Hospitality-Uniforms.webp"
  },
  {
    "name": "Custom Security Work Uniform",
    "slug": "custom-security-work-uniform",
    "category": "uniforms",
    "src": "/media/2025/11/Customized-Security-Work-Uniform-Full-Sleeve-Shirt.webp",
    "srcset": "/media/2025/11/Customized-Security-Work-Uniform-Full-Sleeve-Shirt.webp 400w, /media/2025/11/Customized-Security-Work-Uniform-Full-Sleeve-Shirt-300x300.webp 300w, /media/2025/11/Customized-Security-Work-Uniform-Full-Sleeve-Shirt-150x150.webp 150w",
    "width": 400,
    "height": 400,
    "full": "/media/2025/11/Customized-Security-Work-Uniform-Full-Sleeve-Shirt.webp"
  },
  {
    "name": "Custom Safety Vest",
    "slug": "custom-safety-vest",
    "category": "uniforms",
    "src": "/media/2025/11/Custom-Safety-Vest.webp",
    "srcset": "/media/2025/11/Custom-Safety-Vest.webp 400w, /media/2025/11/Custom-Safety-Vest-300x300.webp 300w, /media/2025/11/Custom-Safety-Vest-150x150.webp 150w",
    "width": 400,
    "height": 400,
    "full": "/media/2025/11/Custom-Safety-Vest.webp"
  },
  {
    "name": "Table Mat – 4 Color (Economy Paper)",
    "slug": "table-mat-4-color-economy-paper",
    "category": "table-mat",
    "src": "/media/2025/11/Table-Mat-4-Color-Economy-Paper.webp",
    "srcset": "/media/2025/11/Table-Mat-4-Color-Economy-Paper.webp 800w, /media/2025/11/Table-Mat-4-Color-Economy-Paper-300x225.webp 300w",
    "width": 800,
    "height": 600,
    "full": "/media/2025/11/Table-Mat-4-Color-Economy-Paper.webp"
  },
  {
    "name": "Table Mat – 1 or 2 Color (Economy Paper)",
    "slug": "table-mat-1-or-2-color-economy-paper",
    "category": "table-mat",
    "src": "/media/2025/11/Table-Mat-1-or-2-Color-Economy-Paper.webp",
    "srcset": "/media/2025/11/Table-Mat-1-or-2-Color-Economy-Paper.webp 800w, /media/2025/11/Table-Mat-1-or-2-Color-Economy-Paper-300x225.webp 300w",
    "width": 800,
    "height": 600,
    "full": "/media/2025/11/Table-Mat-1-or-2-Color-Economy-Paper.webp"
  },
  {
    "name": "Table Mat – 4 Color (Glossy 135 gsm)",
    "slug": "table-mat-4-color-glossy-135-gsm",
    "category": "table-mat",
    "src": "/media/2025/11/Table-Mat-4-Color-Glossy-135gsm.webp",
    "srcset": "/media/2025/11/Table-Mat-4-Color-Glossy-135gsm.webp 800w, /media/2025/11/Table-Mat-4-Color-Glossy-135gsm-300x225.webp 300w",
    "width": 800,
    "height": 600,
    "full": "/media/2025/11/Table-Mat-4-Color-Glossy-135gsm.webp"
  },
  {
    "name": "Table Mat – 1 or 2 Color (Glossy 135 gsm)",
    "slug": "table-mat-1-or-2-color-glossy-135-gsm",
    "category": "table-mat",
    "src": "/media/2025/11/Table-Mat-1-or-2-Color-Glossy-135gsm.webp",
    "srcset": "/media/2025/11/Table-Mat-1-or-2-Color-Glossy-135gsm.webp 800w, /media/2025/11/Table-Mat-1-or-2-Color-Glossy-135gsm-300x225.webp 300w",
    "width": 800,
    "height": 600,
    "full": "/media/2025/11/Table-Mat-1-or-2-Color-Glossy-135gsm.webp"
  },
  {
    "name": "Flyer Economy (Glossy paper 170 gsm)",
    "slug": "flyer-economy-glossy-paper-170-gsm",
    "category": "flyers",
    "src": "/media/2025/11/Flyer-Economy-Glossy-paper-170-gsm.webp",
    "srcset": "/media/2025/11/Flyer-Economy-Glossy-paper-170-gsm.webp 800w, /media/2025/11/Flyer-Economy-Glossy-paper-170-gsm-300x225.webp 300w",
    "width": 800,
    "height": 600,
    "full": "/media/2025/11/Flyer-Economy-Glossy-paper-170-gsm.webp"
  },
  {
    "name": "Flyer A6 or A5 or A4 or A3 (Glossy paper 170 gsm)",
    "slug": "flyer-a6-or-a5-or-a4-or-a3-glossy-paper-170-gsm",
    "category": "flyers",
    "src": "/media/2025/11/Flyer-A6-or-A5-or-A4-or-A3-Glossy-paper-170-gsm.webp",
    "srcset": "/media/2025/11/Flyer-A6-or-A5-or-A4-or-A3-Glossy-paper-170-gsm.webp 800w, /media/2025/11/Flyer-A6-or-A5-or-A4-or-A3-Glossy-paper-170-gsm-300x225.webp 300w",
    "width": 800,
    "height": 600,
    "full": "/media/2025/11/Flyer-A6-or-A5-or-A4-or-A3-Glossy-paper-170-gsm.webp"
  },
  {
    "name": "Flyer Economy (Glossy paper 115 gsm)",
    "slug": "flyer-economy-glossy-paper-115-gsm",
    "category": "flyers",
    "src": "/media/2025/11/Flyer-Economy-Glossy-paper-115gsm.webp",
    "srcset": "/media/2025/11/Flyer-Economy-Glossy-paper-115gsm.webp 800w, /media/2025/11/Flyer-Economy-Glossy-paper-115gsm-300x225.webp 300w",
    "width": 800,
    "height": 600,
    "full": "/media/2025/11/Flyer-Economy-Glossy-paper-115gsm.webp"
  },
  {
    "name": "Flyer B4 or B5 (Glossy paper 170 gsm)",
    "slug": "flyer-b4-or-b5-glossy-paper-170-gsm",
    "category": "flyers",
    "src": "/media/2025/11/Flyer-B4-or-B5-Glossy-paper-170-gsm.webp",
    "srcset": "/media/2025/11/Flyer-B4-or-B5-Glossy-paper-170-gsm.webp 801w, /media/2025/11/Flyer-B4-or-B5-Glossy-paper-170-gsm-300x225.webp 300w",
    "width": 801,
    "height": 601,
    "full": "/media/2025/11/Flyer-B4-or-B5-Glossy-paper-170-gsm.webp"
  },
  {
    "name": "Flyer A6 or A5 or A4 or A3 (Glossy paper 200gsm)",
    "slug": "flyer-a6-or-a5-or-a4-or-a3-glossy-paper-200gsm",
    "category": "flyers",
    "src": "/media/2025/11/Flyer-Real-Size-Glossy-paper-200gsm.webp",
    "srcset": "/media/2025/11/Flyer-Real-Size-Glossy-paper-200gsm.webp 801w, /media/2025/11/Flyer-Real-Size-Glossy-paper-200gsm-300x225.webp 300w",
    "width": 801,
    "height": 602,
    "full": "/media/2025/11/Flyer-Real-Size-Glossy-paper-200gsm.webp"
  },
  {
    "name": "Brochure A3 (Glossy paper 135 gsm)",
    "slug": "brochure-a3-glossy-paper-135-gsm",
    "category": "brochure",
    "src": "/media/2025/11/Brochure-A3-Glossy-paper-135-gsm.webp",
    "srcset": "/media/2025/11/Brochure-A3-Glossy-paper-135-gsm.webp 801w, /media/2025/11/Brochure-A3-Glossy-paper-135-gsm-300x225.webp 300w",
    "width": 801,
    "height": 601,
    "full": "/media/2025/11/Brochure-A3-Glossy-paper-135-gsm.webp"
  },
  {
    "name": "Brochure B4 (Glossy paper 170 gsm)",
    "slug": "brochure-b4-glossy-paper-170-gsm",
    "category": "brochure",
    "src": "/media/2025/11/Brochure-A4-Glossy-paper-170gsm.webp",
    "srcset": "/media/2025/11/Brochure-A4-Glossy-paper-170gsm.webp 800w, /media/2025/11/Brochure-A4-Glossy-paper-170gsm-300x225.webp 300w",
    "width": 800,
    "height": 600,
    "full": "/media/2025/11/Brochure-A4-Glossy-paper-170gsm.webp"
  },
  {
    "name": "Brochure A4 (Glossy paper 170 gsm)",
    "slug": "brochure-a4-glossy-paper-170-gsm",
    "category": "brochure",
    "src": "/media/2025/11/Brochure-B4-Glossy-paper-170gsm.webp",
    "srcset": "/media/2025/11/Brochure-B4-Glossy-paper-170gsm.webp 800w, /media/2025/11/Brochure-B4-Glossy-paper-170gsm-300x225.webp 300w",
    "width": 800,
    "height": 600,
    "full": "/media/2025/11/Brochure-B4-Glossy-paper-170gsm.webp"
  },
  {
    "name": "Brochure A4 or A3 (Glossy paper 170 gsm)",
    "slug": "brochure-a4-or-a3-glossy-paper-170-gsm",
    "category": "brochure",
    "src": "/media/2025/11/Brochure-A4-or-A3-Glossy-paper-170gsm.webp",
    "srcset": "/media/2025/11/Brochure-A4-or-A3-Glossy-paper-170gsm.webp 801w, /media/2025/11/Brochure-A4-or-A3-Glossy-paper-170gsm-300x225.webp 300w",
    "width": 801,
    "height": 601,
    "full": "/media/2025/11/Brochure-A4-or-A3-Glossy-paper-170gsm.webp"
  },
  {
    "name": "Custom Die Cut Gold Foil Spot UV Matt Lamination 400 gsm",
    "slug": "custom-die-cut-gold-foil-spot-uv-matt-lamination-400-gsm",
    "category": "business-cards",
    "src": "/media/2025/11/Custom-Die-Cut-Gold-Foil-Spot-UV-Matt-Lamination-400-gsm.webp",
    "srcset": "/media/2025/11/Custom-Die-Cut-Gold-Foil-Spot-UV-Matt-Lamination-400-gsm.webp 801w, /media/2025/11/Custom-Die-Cut-Gold-Foil-Spot-UV-Matt-Lamination-400-gsm-300x225.webp 300w",
    "width": 801,
    "height": 601,
    "full": "/media/2025/11/Custom-Die-Cut-Gold-Foil-Spot-UV-Matt-Lamination-400-gsm.webp"
  },
  {
    "name": "Rounded Corner PETT Glossy Lamination 760 mic",
    "slug": "rounded-corner-pett-glossy-lamination-760-mic",
    "category": "business-cards",
    "src": "/media/2025/11/Rounded-Corner-PETT-Glossy-Lamination-760mic.webp",
    "srcset": "/media/2025/11/Rounded-Corner-PETT-Glossy-Lamination-760mic.webp 801w, /media/2025/11/Rounded-Corner-PETT-Glossy-Lamination-760mic-300x225.webp 300w",
    "width": 801,
    "height": 601,
    "full": "/media/2025/11/Rounded-Corner-PETT-Glossy-Lamination-760mic.webp"
  },
  {
    "name": "Custom Die Cut Matt Lamination 400 gsm",
    "slug": "custom-die-cut-matt-lamination-400-gsm",
    "category": "business-cards",
    "src": "/media/2025/11/Custom-Die-Cut-Matt-Lamination-400gsm.webp",
    "srcset": "/media/2025/11/Custom-Die-Cut-Matt-Lamination-400gsm.webp 800w, /media/2025/11/Custom-Die-Cut-Matt-Lamination-400gsm-300x225.webp 300w",
    "width": 800,
    "height": 600,
    "full": "/media/2025/11/Custom-Die-Cut-Matt-Lamination-400gsm.webp"
  },
  {
    "name": "Gold Foil Matt Lamination 400 gsm",
    "slug": "gold-foil-matt-lamination-400-gsm",
    "category": "business-cards",
    "src": "/media/2025/11/Gold-Foil-Matt-Lamination-400gsm.webp",
    "srcset": "/media/2025/11/Gold-Foil-Matt-Lamination-400gsm.webp 801w, /media/2025/11/Gold-Foil-Matt-Lamination-400gsm-300x225.webp 300w",
    "width": 801,
    "height": 601,
    "full": "/media/2025/11/Gold-Foil-Matt-Lamination-400gsm.webp"
  },
  {
    "name": "Rounded Corner Spot UV Velvet Lamination 760 mic",
    "slug": "rounded-corner-spot-uv-velvet-lamination-760-mic",
    "category": "business-cards",
    "src": "/media/2025/11/Rounded-Corner-Spot-UV-Velvet-Lamination-760mic.webp",
    "srcset": "/media/2025/11/Rounded-Corner-Spot-UV-Velvet-Lamination-760mic.webp 800w, /media/2025/11/Rounded-Corner-Spot-UV-Velvet-Lamination-760mic-300x225.webp 300w",
    "width": 800,
    "height": 600,
    "full": "/media/2025/11/Rounded-Corner-Spot-UV-Velvet-Lamination-760mic.webp"
  },
  {
    "name": "Rounded Corner Spot UV Matt Lamination 400 gsm",
    "slug": "rounded-corner-spot-uv-matt-lamination-400-gsm",
    "category": "business-cards",
    "src": "/media/2025/11/Rounded-Corner-Spot-UV-Matt-Lamination-400gsm.webp",
    "srcset": "/media/2025/11/Rounded-Corner-Spot-UV-Matt-Lamination-400gsm.webp 800w, /media/2025/11/Rounded-Corner-Spot-UV-Matt-Lamination-400gsm-300x225.webp 300w",
    "width": 800,
    "height": 600,
    "full": "/media/2025/11/Rounded-Corner-Spot-UV-Matt-Lamination-400gsm.webp"
  },
  {
    "name": "Art Paper 400 gsm (Without Lamination)",
    "slug": "art-paper-400-gsm-without-lamination",
    "category": "business-cards",
    "src": "/media/2025/11/Art-Paper-400gsm-Without-Lamination.webp",
    "srcset": "/media/2025/11/Art-Paper-400gsm-Without-Lamination.webp 567w, /media/2025/11/Art-Paper-400gsm-Without-Lamination-300x225.webp 300w",
    "width": 567,
    "height": 425,
    "full": "/media/2025/11/Art-Paper-400gsm-Without-Lamination.webp"
  },
  {
    "name": "Glossy Lamination 400 gsm",
    "slug": "glossy-lamination-400-gsm",
    "category": "business-cards",
    "src": "/media/2025/11/Glossy-Lamination-400gsm.webp",
    "srcset": "/media/2025/11/Glossy-Lamination-400gsm.webp 800w, /media/2025/11/Glossy-Lamination-400gsm-300x225.webp 300w",
    "width": 800,
    "height": 600,
    "full": "/media/2025/11/Glossy-Lamination-400gsm.webp"
  },
  {
    "name": "Matt Lamination 400 gsm",
    "slug": "matt-lamination-400-gsm",
    "category": "business-cards",
    "src": "/media/2025/11/Matt-Lamination-400-Gsm.webp",
    "srcset": "/media/2025/11/Matt-Lamination-400-Gsm.webp 400w, /media/2025/11/Matt-Lamination-400-Gsm-300x225.webp 300w",
    "width": 400,
    "height": 300,
    "full": "/media/2025/11/Matt-Lamination-400-Gsm.webp"
  },
  {
    "name": "Matt Lamination 350 gsm",
    "slug": "matt-lamination-350-gsm",
    "category": "business-cards",
    "src": "/media/2025/11/matt-lamination-350-gsm.webp",
    "srcset": "/media/2025/11/matt-lamination-350-gsm.webp 400w, /media/2025/11/matt-lamination-350-gsm-300x225.webp 300w",
    "width": 400,
    "height": 300,
    "full": "/media/2025/11/matt-lamination-350-gsm.webp"
  }
];
