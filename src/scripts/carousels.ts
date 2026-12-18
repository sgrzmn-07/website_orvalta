// Carousels (hero slider, product carousel, marquee) on Flickity.
import Flickity from 'flickity';

const ARROW_PREV =
  '<svg width="16" height="16" xmlns="http://www.w3.org/2000/svg"><polygon transform="rotate(180 8,8)" points="9.3,1.3 7.9,2.7 12.2,7 0,7 0,9 12.2,9 7.9,13.3 9.3,14.7 16,8"/></svg>';
const ARROW_NEXT =
  '<svg width="16" height="16" viewBox="0 0 16 16" xmlns="http://www.w3.org/2000/svg"><polygon points="9.3,1.3 7.9,2.7 12.2,7 0,7 0,9 12.2,9 7.9,13.3 9.3,14.7 16,8"/></svg>';

type CarouselOptions = {
  wrapAround?: boolean;
  autoPlay?: number | boolean;
  prevNextButtons?: boolean;
  cellAlign?: string;
  groupCells?: boolean | number;
  pauseAutoPlayOnHover?: boolean;
  pageDots?: boolean;
  marquee?: boolean;
  marqueeTickerSpeed?: string | number;
  randomVerOffset?: boolean;
  fullwidthSide?: boolean;
  navOffsets?: { nav?: Record<string, string> };
};

function parseOptions(el: Element): CarouselOptions {
  try {
    return JSON.parse(el.getAttribute('data-lqd-flickity') || '{}');
  } catch {
    return {};
  }
}

// The server markup has a pre-built viewport/slider; Flickity builds its own.
function unwrapCells(el: HTMLElement) {
  const slider = el.querySelector(':scope .flickity-slider');
  const viewport = el.querySelector(':scope .flickity-viewport');
  (el as any)._lqdClasses = { slider: slider?.className || '', viewport: viewport?.className || '' };
  if (!slider) return;
  const cells = Array.from(slider.children);
  const wrap = el.querySelector(':scope > .flickity-viewport-wrap, :scope > .flickity-viewport');
  cells.forEach((c) => el.appendChild(c));
  wrap?.remove();
}

function buildNav(container: HTMLElement, el: HTMLElement, flkty: Flickity, opts: CarouselOptions) {
  const navClasses = Array.from(container.classList).filter((c) => c.startsWith('carousel-nav-'));
  const widget = el.closest<HTMLElement>('.elementor-element[data-id]');
  const nav = document.createElement('div');
  nav.className = ['carousel-nav', ...navClasses].join(' ');
  if (widget) nav.classList.add('elementor-element', `elementor-element-${widget.dataset.id}`);
  const offsets = opts.navOffsets?.nav;
  if (offsets) Object.assign(nav.style, offsets);
  const prev = document.createElement('button');
  prev.type = 'button';
  prev.className = 'flickity-button flickity-prev-next-button previous';
  prev.setAttribute('aria-label', 'Previous');
  prev.innerHTML = ARROW_PREV;
  const next = prev.cloneNode() as HTMLButtonElement;
  next.className = 'flickity-button flickity-prev-next-button next';
  next.setAttribute('aria-label', 'Next');
  next.innerHTML = ARROW_NEXT;
  prev.addEventListener('click', () => flkty.previous());
  next.addEventListener('click', () => flkty.next());
  nav.append(prev, next);
  container.appendChild(nav);
  container.classList.add('carousel-nav-appended');
  container.classList.remove(...navClasses);
}

function fullwidthSide(el: HTMLElement, flkty: Flickity) {
  const viewport = el.querySelector<HTMLElement>('.flickity-viewport');
  if (!viewport) return;
  const apply = () => {
    viewport.style.marginRight = '0px';
    const rect = viewport.getBoundingClientRect();
    const gap = document.documentElement.clientWidth - rect.right;
    viewport.style.marginRight = `${-gap}px`;
    flkty.resize();
  };
  apply();
  let t: number | undefined;
  window.addEventListener('resize', () => {
    clearTimeout(t);
    t = window.setTimeout(apply, 150);
  });
}

function marquee(flkty: Flickity, speed: number) {
  const f = flkty as any;
  let paused = false;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce) return;
  const tick = () => {
    if (!paused && !f.isPointerDown && f.slideableWidth) {
      f.x = (f.x - speed) % f.slideableWidth;
      f.settle(f.x);
    }
    requestAnimationFrame(tick);
  };
  document.addEventListener('visibilitychange', () => (paused = document.hidden));
  requestAnimationFrame(tick);
}

export function initCarousels() {
  document.querySelectorAll<HTMLElement>('[data-lqd-flickity]').forEach((el) => {
    const opts = parseOptions(el);
    const container = (el.closest('.carousel-container') as HTMLElement) || el.parentElement!;
    unwrapCells(el);
    if (opts.randomVerOffset) {
      el.querySelectorAll<HTMLElement>(':scope > .carousel-item').forEach((c) => {
        c.style.marginTop = `${Math.round(Math.random() * 60)}px`;
      });
    }
    const flkty = new Flickity(el, {
      cellSelector: '.carousel-item',
      wrapAround: opts.wrapAround ?? !!opts.marquee,
      autoPlay: opts.marquee ? false : opts.autoPlay ?? false,
      pauseAutoPlayOnHover: opts.pauseAutoPlayOnHover ?? true,
      cellAlign: (opts.cellAlign as any) || 'left',
      groupCells: opts.groupCells ?? false,
      contain: !opts.wrapAround && !opts.marquee,
      prevNextButtons: false,
      // the theme swaps arrows for dots on phones (products carousel)
      pageDots: opts.pageDots ?? (!!opts.fullwidthSide && window.matchMedia('(max-width: 767px)').matches),
      freeScroll: !!opts.marquee,
      imagesLoaded: true,
      percentPosition: true,
      selectedAttraction: 0.025,
      friction: 0.28,
    });
    el.classList.add('lqd-carousel-ready');
    // keep the theme's layout classes on Flickity's own viewport/slider
    const keep = (el as any)._lqdClasses || {};
    el.querySelector('.flickity-viewport')?.classList.add(...String(keep.viewport).split(/\s+/).filter(Boolean));
    el.querySelector('.flickity-slider')?.classList.add(...String(keep.slider).split(/\s+/).filter(Boolean));
    flkty.resize();
    (el as any).flickity = flkty;
    // Several cells are visible at once, so Flickity's aria-hidden on every
    // unselected cell would hide visible links from screen readers. Drop it.
    const unhide = () => el.querySelectorAll('.flickity-cell[aria-hidden]').forEach((c) => c.removeAttribute('aria-hidden'));
    unhide();
    flkty.on('select', unhide);
    flkty.on('settle', unhide);
    if (opts.prevNextButtons) buildNav(container, el, flkty, opts);
    if (opts.fullwidthSide) fullwidthSide(el, flkty);
    if (opts.marquee) marquee(flkty, Number(opts.marqueeTickerSpeed) || 0.5);
    window.addEventListener('load', () => flkty.resize(), { once: true });
  });
}
