import type { APIRoute } from 'astro';
import { site } from '../site.config';
import { categories } from '../data/categories';

// Pages to list in the sitemap. Add new pages here.
const pages = [
  '/',
  '/products/',
  ...categories.map((c) => `/products/${c.slug}/`),
  '/about-us/',
  '/contact-orvalta/',
  '/privacy-policy/',
];

export const GET: APIRoute = () => {
  const urls = pages.map((p) => `  <url><loc>${new URL(p, site.url).href}</loc></url>`).join('\n');
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
    { headers: { 'Content-Type': 'application/xml' } },
  );
};
