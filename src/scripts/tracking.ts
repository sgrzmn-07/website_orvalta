// Sends click events to GA4 / GTM through the dataLayer:
// whatsapp_click, phone_click, email_click and catalog_download.
export function initTracking() {
  document.addEventListener(
    'click',
    (e) => {
      const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
      if (!a) return;
      const href = a.getAttribute('href') || '';
      let event = '';
      if (/^https:\/\/(wa\.me|api\.whatsapp\.com)\//.test(href)) event = 'whatsapp_click';
      else if (href.startsWith('tel:')) event = 'phone_click';
      else if (href.startsWith('mailto:')) event = 'email_click';
      else if (/\.pdf($|\?)/i.test(href)) event = 'catalog_download';
      if (!event) return;
      const w = window as any;
      w.dataLayer = w.dataLayer || [];
      w.dataLayer.push({
        event,
        link_url: href,
        link_text: (a.textContent || a.getAttribute('aria-label') || '').trim().slice(0, 80),
        product: a.dataset.waProduct || undefined,
        page_path: location.pathname,
      });
    },
    { capture: true },
  );
}
