# Orvalta website

The orvalta.com website as a static [Astro](https://astro.build) site. It was ported
from the WordPress site (ArcHub theme + Elementor), keeping the same design, and replaces
WordPress, jQuery, Elementor's scripts, Slider Revolution and the theme's 265 KB script
with a few small modules on GSAP and Flickity.

## Commands

```sh
npm install
npm run dev       # local dev server at http://localhost:4321
npm run build     # static site in dist/
npm run preview   # serve dist/ locally
```

Node 22.12 or newer.

## Where things are

| Path | What it is |
| --- | --- |
| `src/site.config.ts` | Site settings: email, phone, WhatsApp number, analytics IDs |
| `src/pages/` | One file per page. URLs are the same as on the old site. |
| `src/components/SiteHeader.astro`, `SiteFooter.astro` | Header and footer for inner pages (the home page has its own sidebar layout) |
| `src/layouts/Base.astro` | `<head>`, fonts, analytics, cookie notice, WhatsApp button |
| `src/styles/theme.css` | The theme + Elementor CSS from the old site |
| `src/styles/pages/*.css` | Per-page Elementor CSS |
| `src/styles/site.css` | Our own additions |
| `src/scripts/` | Front-end behaviour: carousels, scroll animations, sticky header, product filter, forms |
| `public/media/` | Images and the catalog PDF (was `wp-content/uploads`) |
| `public/contact.php` | Form handler. Emails form submissions to info@orvalta.com |
| `public/.htaccess` | HTTPS, redirects from old WordPress URLs, caching |
| `tools/port/` | The one-off scripts used to port the WordPress pages (kept for reference) |

## Forms

All forms (callback, contact, footer "Register in our Community") post to `/contact.php`,
which sends an email with PHP `mail()`. This needs PHP, so forms only work on the
cPanel hosting, not on Vercel previews. Spam protection: hidden honeypot field and a
per-IP limit of 10 submissions an hour. Change the recipient in `public/contact.php`.

## Deploying to SpeedyPages (cPanel)

1. `npm run build`
2. Upload everything inside `dist/` (including the hidden `.htaccess`) to `public_html/`,
   replacing the WordPress files. Keep a backup of the old `public_html` first.
3. Check that `https://orvalta.com/contact.php` returns a JSON "Method not allowed" message.
4. Send a test message from the contact page.

The `www` → bare domain and HTTPS redirects are in `.htaccess`. Cloudflare can stay as is.
