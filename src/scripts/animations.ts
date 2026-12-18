// Scroll animations driven by the data attributes the page markup already carries:
// data-split-text, data-custom-animations, data-parallax, data-reveal, data-inview,
// data-hover3d and the scroll indicator. Built on GSAP + ScrollTrigger + SplitText.
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(ScrollTrigger, SplitText);

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Run a callback once when an element scrolls into view. IntersectionObserver
// doesn't cache positions, so late-loading images can't make it miss.
const onceIO = new IntersectionObserver(
  (entries) => entries.forEach((e) => {
    if (!e.isIntersecting) return;
    onceIO.unobserve(e.target);
    const cb = callbacks.get(e.target);
    callbacks.delete(e.target);
    cb?.();
  }),
  { rootMargin: '0px 0px -8% 0px' },
);
const callbacks = new WeakMap<Element, () => void>();
function whenVisible(el: Element, cb: () => void) {
  callbacks.set(el, cb);
  onceIO.observe(el);
}

function json<T = any>(el: Element, attr: string, fallback: T): T {
  try {
    const v = el.getAttribute(attr);
    return v ? JSON.parse(v) : fallback;
  } catch {
    return fallback;
  }
}

function easeOf(e: unknown, fallback = 'power4.out'): string {
  if (Array.isArray(e)) return (e[0] as string) || fallback;
  return (e as string) || fallback;
}

// ---------------------------------------------------------------- split text
function splitText() {
  document.querySelectorAll<HTMLElement>('[data-split-text="true"]').forEach((el) => {
    const { type = 'words' } = json<{ type?: string }>(el, 'data-split-options', {});
    const types = type.split(',').map((t) => t.trim());
    const split = SplitText.create(el, {
      type: types.join(','),
      linesClass: 'lqd-lines split-unit',
      wordsClass: 'lqd-words split-unit',
      charsClass: 'lqd-chars split-unit',
      aria: 'auto',
    });
    const deepest = types.includes('chars') ? split.chars : types.includes('words') ? split.words : split.lines;
    deepest.forEach((u) => {
      const inner = document.createElement('span');
      inner.className = 'split-inner';
      while (u.firstChild) inner.appendChild(u.firstChild);
      u.appendChild(inner);
    });
    types.forEach((t) => el.classList.add(`lqd-split-${t}`));
    el.classList.add('split-text-applied');
  });
}

// ---------------------------------------------------------------- custom animations
type CAOptions = {
  animationTarget?: string;
  duration?: number;
  delay?: number;
  startDelay?: number;
  ease?: string | string[];
  initValues?: Record<string, unknown> | unknown[];
  animations?: Record<string, unknown> | unknown[];
};

function customAnimations() {
  document.querySelectorAll<HTMLElement>('[data-custom-animations="true"]').forEach((el) => {
    const o = json<CAOptions>(el, 'data-ca-options', {});
    const init = Array.isArray(o.initValues) ? {} : { ...(o.initValues || {}) };
    const to = Array.isArray(o.animations) ? {} : { ...(o.animations || {}) };
    let targets: Element[] = [];
    if (o.animationTarget && o.animationTarget !== 'this') {
      try {
        targets = Array.from(el.querySelectorAll(o.animationTarget));
      } catch {
        targets = [];
      }
    }
    if (!targets.length) targets = [el];
    el.classList.add('ca-initvalues-applied');
    if (reduceMotion || !Object.keys(init).length) {
      el.classList.add('lqd-animations-done');
      return;
    }
    if ('rotationY' in init || 'rotationX' in init || 'z' in init) {
      targets.forEach((t) => {
        const parent = t.parentElement;
        if (parent) parent.style.perspective = '1400px';
      });
    }
    gsap.set(targets, init);
    whenVisible(el, () => {
      gsap.to(targets, {
        ...to,
        duration: (o.duration ?? 1600) / 1000,
        delay: (o.startDelay ?? 0) / 1000,
        stagger: (o.delay ?? 160) / 1000,
        ease: easeOf(o.ease),
        clearProps: 'transform,opacity,transform-origin',
        onComplete: () => el.classList.add('lqd-animations-done'),
      });
    });
  });
}

// ---------------------------------------------------------------- parallax
function parallax() {
  if (reduceMotion) return;
  document.querySelectorAll<HTMLElement>('[data-parallax="true"], [data-parallax-from], [data-parallax-to]').forEach((el) => {
    const from = json<Record<string, unknown>>(el, 'data-parallax-from', {});
    const to = json<Record<string, unknown>>(el, 'data-parallax-to', {});
    if (!Object.keys(from).length && !Object.keys(to).length) return;
    const opts = json<{ start?: string; end?: string; ease?: unknown; scrub?: number; parallaxElement?: string }>(
      el, 'data-parallax-options', {});
    const targets = opts.parallaxElement ? el.querySelectorAll(opts.parallaxElement) : [el];
    gsap.fromTo(targets, from, {
      ...to,
      ease: easeOf(opts.ease, 'none') === 'linear' ? 'none' : easeOf(opts.ease, 'none'),
      scrollTrigger: {
        trigger: el,
        start: opts.start || 'top bottom',
        end: opts.end || 'bottom top',
        scrub: opts.scrub ?? 0.55,
      },
    });
  });
}

// ---------------------------------------------------------------- block reveal
function reveal() {
  document.querySelectorAll<HTMLElement>('[data-reveal="true"]').forEach((el) => {
    const o = json<{ direction?: string; bgcolor?: string; duration?: number }>(el, 'data-reveal-options', {});
    const content = Array.from(el.children) as HTMLElement[];
    if (reduceMotion) {
      el.querySelectorAll('img').forEach((i) => ((i as HTMLElement).style.opacity = '1'));
      return;
    }
    if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
    const bar = document.createElement('div');
    bar.className = 'block-revealer__element';
    Object.assign(bar.style, {
      position: 'absolute', inset: '0', zIndex: '10', pointerEvents: 'none',
      background: o.bgcolor || '#f0f0f0', transform: 'scaleX(0)',
      transformOrigin: o.direction === 'rl' ? '100% 50%' : '0% 50%',
    });
    el.appendChild(bar);
    content.forEach((c) => (c.style.opacity = '0'));
    const d = o.duration ?? 0.5;
    const tl = gsap.timeline({ paused: true })
      .to(bar, { scaleX: 1, duration: d, ease: 'power4.inOut' })
      .add(() => {
        content.forEach((c) => (c.style.opacity = '1'));
        el.querySelectorAll('img').forEach((i) => ((i as HTMLElement).style.opacity = '1'));
        bar.style.transformOrigin = o.direction === 'rl' ? '0% 50%' : '100% 50%';
      })
      .to(bar, { scaleX: 0, duration: d, ease: 'power4.inOut' })
      .add(() => bar.remove());
    whenVisible(el, () => tl.play());
  });
}

// ---------------------------------------------------------------- in-view classes
function inview() {
  const io = new IntersectionObserver(
    (entries) => entries.forEach((e) => {
      if (e.isIntersecting) {
        e.target.classList.add('is-in-view', 'lqd-is-in-view');
        io.unobserve(e.target);
      }
    }),
    { rootMargin: '0px 0px -10% 0px' },
  );
  document.querySelectorAll('[data-inview="true"]').forEach((el) => io.observe(el));
}

// ---------------------------------------------------------------- 3D hover tilt
function hover3d() {
  if (!window.matchMedia('(hover: hover)').matches || reduceMotion) return;
  document.querySelectorAll<HTMLElement>('[data-hover3d="true"]').forEach((el) => {
    const inner = (el.firstElementChild as HTMLElement) || el;
    el.style.perspective = '1200px';
    const rx = gsap.quickTo(inner, 'rotationX', { duration: 0.6, ease: 'power3' });
    const ry = gsap.quickTo(inner, 'rotationY', { duration: 0.6, ease: 'power3' });
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      ry(((e.clientX - r.left) / r.width - 0.5) * 12);
      rx(-((e.clientY - r.top) / r.height - 0.5) * 12);
    });
    el.addEventListener('pointerleave', () => { rx(0); ry(0); });
  });
}

// ---------------------------------------------------------------- scroll indicator
function scrollIndicator() {
  document.querySelectorAll<HTMLElement>('[data-lqd-scroll-indicator="true"]').forEach((el) => {
    const link = el.querySelector<HTMLAnchorElement>('a[href^="#"]');
    link?.addEventListener('click', (e) => {
      const target = document.querySelector(link.getAttribute('href')!);
      if (!target) return;
      e.preventDefault();
      const header = document.querySelector('header.main-header') as HTMLElement | null;
      const top = (target as HTMLElement).getBoundingClientRect().bottom + window.scrollY - (header?.offsetHeight || 0);
      window.scrollTo({ top: Math.max(0, top - window.innerHeight * 0.6), behavior: 'smooth' });
    });
    const bar = el.querySelector<HTMLElement>('.lqd-scrl-indc-el');
    if (bar && !reduceMotion) {
      gsap.fromTo(bar, { scaleY: 0, transformOrigin: 'top' }, {
        scaleY: 1, ease: 'none',
        scrollTrigger: { trigger: document.body, start: 'top top', end: 'bottom bottom', scrub: true },
      });
    }
  });
}

export function initAnimations() {
  const start = () => {
    splitText();
    customAnimations();
    parallax();
    reveal();
    inview();
    hover3d();
    scrollIndicator();
    ScrollTrigger.refresh();
  };
  // splitting lines needs the final fonts
  if (document.fonts?.ready) {
    Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 1500))]).then(start);
  } else {
    start();
  }
  window.addEventListener('load', () => ScrollTrigger.refresh(), { once: true });
}
