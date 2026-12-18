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
| `src/data/products.ts` | The product list. Add or edit products here. |
| `src/data/categories.ts` | Product categories and their pages at `/products/<slug>/`. Fill in `priceFrom`, `moq` and `turnaround` to show them. |
| `src/components/QuoteForm.astro` | The quote form used on home, products, contact and category pages |
| `src/components/ProductGrid.astro` | Product cards with Get a quote / WhatsApp links |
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

All forms (quote form, footer "Register in our Community") post to `/contact.php`,
which sends an email with PHP `mail()`. The quote form can attach one artwork file
(PDF, image, AI, EPS or PSD, up to 8 MB). If uploads fail on the server, check that PHP's
`upload_max_filesize` and `post_max_size` in cPanel > MultiPHP INI Editor are at least 10M. This needs PHP, so forms only work on the
cPanel hosting, not on Vercel previews. Spam protection: hidden honeypot field and a
per-IP limit of 10 submissions an hour. Change the recipient in `public/contact.php`.

## Turnstile (spam protection on forms)

1. In Cloudflare, open **Turnstile**, then **Add widget**. Hostname: `orvalta.com`. Widget mode: **Managed**.
2. Put the **site key** in `src/site.config.ts` (`turnstileSiteKey`). It is public.
3. Put the **secret key** on the server only: in cPanel File Manager, create `orvalta-config.php`
   in your home folder (next to `public_html`, not inside it) containing
   `<?php return ['turnstile_secret' => 'YOUR_SECRET_KEY'];`
   Never commit the secret key to this repo.

With no site key, the widget isn't loaded. With no secret file, `contact.php` skips the check.

## Deploying to SpeedyPages (cPanel Git)

Every push to `main` runs `.github/workflows/build-deploy-branch.yml`, which builds the
site and pushes the finished files to the `deploy` branch (cPanel has no Node, so it
can't build the site itself). `deploy/.cpanel.yml` travels with them and tells cPanel
to copy the files into `public_html`.

One-time setup in cPanel:

1. Back up `public_html` (File Manager, then Compress), then remove the WordPress files from it.
2. Open **Git Version Control** and click **Create**.
3. Turn on **Clone a Repository**. Clone URL: `https://github.com/sgrzmn-07/website_orvalta.git`.
   Repository Path: `repositories/website_orvalta` (not inside public_html). Name: `orvalta`.
4. After it clones, click **Manage**, open **Basic Information**, set **Checked-Out Branch** to `deploy`, and click **Update**.
5. Open **Pull or Deploy**. Click **Update from Remote**, then **Deploy HEAD Commit**.

Each later release: merge to `main`, wait about a minute for the GitHub Action, then
in cPanel click **Update from Remote** and **Deploy HEAD Commit**.

Check that `https://orvalta.com/contact.php` returns a JSON "Method not allowed" message,
then send a test message from the contact page.

## Click tracking

`src/scripts/tracking.ts` pushes these events to the dataLayer (GA4 / GTM):
`whatsapp_click`, `phone_click`, `email_click`, `catalog_download`, and
`contact_form_submit` (with `form_type` and `product`). Mark them as key events in GA4.
