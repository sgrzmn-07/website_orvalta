// Cloudflare Turnstile on every form. The widget runs in "interaction-only"
// mode, so visitors only see it in the rare case Cloudflare wants a click.
// Its token is posted with the form as `cf-turnstile-response` and checked in contact.php.

declare global {
  interface Window {
    turnstile?: {
      render: (el: HTMLElement, opts: Record<string, unknown>) => string;
      reset: (id?: string) => void;
      getResponse: (id?: string) => string | undefined;
    };
    __orvTurnstileReady?: () => void;
  }
}

const widgets = new Map<HTMLFormElement, string>();
let loading: Promise<void> | null = null;

function load(): Promise<void> {
  if (window.turnstile) return Promise.resolve();
  if (loading) return loading;
  loading = new Promise((resolve, reject) => {
    window.__orvTurnstileReady = () => resolve();
    const s = document.createElement('script');
    s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=__orvTurnstileReady';
    s.async = true;
    s.defer = true;
    s.onerror = () => reject(new Error('Turnstile failed to load'));
    document.head.appendChild(s);
  });
  return loading;
}

export function initTurnstile() {
  const siteKey = document.body.dataset.turnstileSitekey;
  if (!siteKey) return;
  const forms = Array.from(document.querySelectorAll<HTMLFormElement>('form[data-contact-form], form[data-newsletter-form]'));
  if (!forms.length) return;

  const render = () =>
    load().then(() => {
      forms.forEach((form) => {
        if (widgets.has(form)) return;
        const box = document.createElement('div');
        box.className = 'orv-turnstile';
        form.appendChild(box);
        const id = window.turnstile!.render(box, {
          sitekey: siteKey,
          appearance: 'interaction-only',
          action: form.hasAttribute('data-newsletter-form') ? 'newsletter' : 'contact',
        });
        widgets.set(form, id);
      });
    });

  // Load the script only when someone starts using a form, or when the browser is idle.
  forms.forEach((form) => form.addEventListener('focusin', () => void render(), { once: true }));
  const idle = (window as any).requestIdleCallback || ((cb: () => void) => setTimeout(cb, 2500));
  idle(() => void render());
}

/** Wait up to `ms` for a token on this form. */
export async function turnstileToken(form: HTMLFormElement, ms = 8000): Promise<string | null> {
  if (!document.body.dataset.turnstileSitekey) return '';
  const id = widgets.get(form);
  const start = Date.now();
  while (Date.now() - start < ms) {
    const t = id !== undefined ? window.turnstile?.getResponse(id) : undefined;
    if (t) return t;
    await new Promise((r) => setTimeout(r, 200));
  }
  return null;
}

export function resetTurnstile(form: HTMLFormElement) {
  const id = widgets.get(form);
  if (id !== undefined) window.turnstile?.reset(id);
}
