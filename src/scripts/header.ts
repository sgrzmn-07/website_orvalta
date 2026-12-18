// Header: active menu item, collapse toggles (side drawer, search), smart sticky header.

function markActiveMenu() {
  const here = location.pathname.replace(/\/?$/, '/');
  document.querySelectorAll<HTMLAnchorElement>('.main-nav a[href], .lqd-fancy-menu a[href], .menu a[href]').forEach((a) => {
    const href = a.getAttribute('href') || '';
    if (!href.startsWith('/')) return;
    const path = href.split('#')[0].replace(/\/?$/, '/');
    if (path === here) {
      a.setAttribute('aria-current', 'page');
      a.closest('li')?.classList.add('current-menu-item', 'is-active');
    }
  });
}

function setOpen(trigger: Element | null, target: HTMLElement, open: boolean) {
  target.classList.toggle('in', open);
  target.classList.toggle('is-active', open);
  target.setAttribute('aria-expanded', String(open));
  const triggers = document.querySelectorAll(`[data-target="#${CSS.escape(target.id)}"]`);
  triggers.forEach((t) => {
    t.classList.toggle('collapsed', !open);
    t.classList.toggle('is-active', open);
    t.setAttribute('aria-expanded', String(open));
  });
  target.closest('.ld-module-sd, .ld-module-search')?.classList.toggle('is-open', open);
  if (open) {
    const input = target.querySelector<HTMLInputElement>('input[type="search"]');
    if (input) setTimeout(() => input.focus(), 150);
  }
}

function initToggles() {
  document.addEventListener('click', (e) => {
    const trigger = (e.target as Element).closest('[data-ld-toggle], [data-toggle="collapse"]');
    if (trigger) {
      const sel = trigger.getAttribute('data-target') || trigger.getAttribute('href');
      const target = sel && sel.startsWith('#') ? document.querySelector<HTMLElement>(sel) : null;
      if (!target) return;
      e.preventDefault();
      setOpen(trigger, target, !target.classList.contains('is-active'));
      return;
    }
    // click on a backdrop or outside an open dropdown closes it
    document.querySelectorAll<HTMLElement>('.ld-module-dropdown.is-active').forEach((dd) => {
      const holder = dd.closest('.ld-module-sd, .ld-module-search') || dd;
      if (!holder.contains(e.target as Node) || (e.target as Element).classList.contains('lqd-module-backdrop')) {
        setOpen(null, dd, false);
      }
    });
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    document.querySelectorAll<HTMLElement>('.ld-module-dropdown.is-active').forEach((dd) => setOpen(null, dd, false));
  });
}

// Header search: send the query to the products page, which filters by title.
function initSearch() {
  document.querySelectorAll<HTMLFormElement>('form.ld-search-form').forEach((form) => {
    form.setAttribute('action', '/products/');
    const input = form.querySelector<HTMLInputElement>('input[name="s"]');
    if (input) input.name = 'q';
  });
}

function initStickyHeader() {
  const header = document.querySelector<HTMLElement>('header.main-header[data-sticky-header]');
  if (!header) return;
  let opts: { disableOnMobile?: boolean; smartSticky?: boolean } = {};
  try {
    opts = JSON.parse(header.getAttribute('data-sticky-options') || '{}');
  } catch {}
  const placeholder = document.querySelector<HTMLElement>('.lqd-sticky-placeholder');
  const mq = window.matchMedia('(max-width: 1199px)');
  let stuck = false;
  let lastY = window.scrollY;
  let threshold = 0;

  const measure = () => {
    threshold = header.offsetTop + header.offsetHeight;
  };

  const update = () => {
    const y = window.scrollY;
    const enabled = !(opts.disableOnMobile && mq.matches);
    const shouldStick = enabled && y > threshold;
    if (shouldStick !== stuck) {
      stuck = shouldStick;
      if (stuck) {
        if (placeholder) {
          placeholder.style.height = `${header.offsetHeight}px`;
          placeholder.classList.remove('d-none');
        }
        header.classList.add('is-stuck', 'lqd-just-stuck');
        header.classList.remove('is-not-stuck');
      } else {
        header.classList.remove('is-stuck', 'lqd-just-stuck', 'lqd-smart-sticky-hide', 'lqd-smart-sticky-show');
        header.classList.add('is-not-stuck');
        placeholder?.classList.add('d-none');
      }
    }
    if (stuck && opts.smartSticky) {
      const goingDown = y > lastY;
      header.classList.remove('lqd-just-stuck');
      header.classList.toggle('lqd-smart-sticky-hide', goingDown);
      header.classList.toggle('lqd-smart-sticky-show', !goingDown);
    }
    lastY = y;
  };

  measure();
  update();
  window.addEventListener('scroll', update, { passive: true });
  window.addEventListener('resize', () => {
    if (!stuck) measure();
    update();
  });
}

export function initHeader() {
  markActiveMenu();
  initToggles();
  initSearch();
  initStickyHeader();
}
