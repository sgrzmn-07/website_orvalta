// Product categories. Each one gets a landing page at /products/<slug>/.
//
// priceFrom, moq and turnaround are left empty on purpose: fill them in with
// real figures and they appear on the category page. Empty values are hidden.
export interface Category {
  slug: string;
  name: string;
  /** Page title (without the brand suffix) and H1. */
  heading: string;
  intro: string;
  description: string;
  priceFrom?: string; // e.g. 'AED 25 per piece'
  moq?: string; // e.g. '25 pieces'
  turnaround?: string; // e.g. '5–7 working days'
}

export const categories: Category[] = [
  {
    slug: 'uniforms',
    name: 'Uniforms',
    heading: 'Staff uniforms',
    intro:
      'Medical scrubs and lab coats, hospitality and housekeeping uniforms, security workwear and safety vests, made for your team.',
    description:
      'Custom staff uniforms in the UAE: medical scrubs, lab coats, hospitality, security and safety wear. Ask Orvalta for a quote.',
  },
  {
    slug: 'apparel',
    name: 'Apparel',
    heading: 'Custom apparel',
    intro:
      'Hoodies, pullovers, polo shirts, caps, bucket hats and varsity jackets, customised with your design for teams, events and merchandise.',
    description:
      'Custom hoodies, polo shirts, caps and varsity jackets with your logo. Order branded apparel in the UAE from Orvalta.',
  },
  {
    slug: 'business-cards',
    name: 'Business Cards',
    heading: 'Business cards',
    intro: 'Business cards from 350 gsm art paper to 760 mic PET, with matt, gloss or velvet lamination, spot UV, gold foil, die cuts and rounded corners.',
    description:
      'Business card printing in the UAE with matt, gloss and velvet lamination, spot UV, gold foil and die cuts. Get a quote from Orvalta.',
  },
  {
    slug: 'flyers',
    name: 'Flyers',
    heading: 'Flyers',
    intro: 'Flyers from A6 to A3 and B4 or B5, on glossy paper from 115 to 200 gsm, for promotions, menus and events.',
    description: 'Flyer and leaflet printing for UAE businesses in any size and paper. Get a quote from Orvalta.',
  },
  {
    slug: 'brochure',
    name: 'Brochure',
    heading: 'Brochures',
    intro: 'A4, A3 and B4 brochures on glossy 135 or 170 gsm paper.',
    description: 'Brochure printing in the UAE in A4, A3 and B4 on glossy paper. Ask Orvalta for a quote.',
  },
  {
    slug: 'table-mat',
    name: 'Table Mat',
    heading: 'Table mats',
    intro: 'Table mats for restaurants and cafés in 1, 2 or 4 colours, on economy paper or glossy 135 gsm.',
    description: 'Printed paper table mats for restaurants and cafés in the UAE. Get a quote for branded table mats from Orvalta.',
  },
];

export const categoryBySlug = (slug: string) => categories.find((c) => c.slug === slug);
