// Custom "Explore" / "Drag" cursor shown over product cards and carousels (desktop only).
import { gsap } from 'gsap';

export function initCursor() {
  if (!document.body.hasAttribute('data-lqd-cc')) return;
  if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  const explore = document.querySelector<HTMLElement>('.lqd-cc-explore');
  const drag = document.querySelector<HTMLElement>('.lqd-cc-drag');
  if (!explore && !drag) return;
  document.documentElement.classList.add('lqd-cc-init');
  const els = [explore, drag].filter(Boolean) as HTMLElement[];
  const setters = els.map((el) => ({
    x: gsap.quickTo(el, 'x', { duration: 0.35, ease: 'power3' }),
    y: gsap.quickTo(el, 'y', { duration: 0.35, ease: 'power3' }),
  }));
  let active: HTMLElement | null = null;
  const activate = (el: HTMLElement | null) => {
    if (active === el) return;
    active?.classList.remove('lqd-is-active');
    active = el;
    el?.classList.add('lqd-is-active');
    document.documentElement.classList.toggle('lqd-cc-explore-visible', el === explore);
    document.documentElement.classList.toggle('lqd-cc-drag-visible', el === drag);
  };
  window.addEventListener('pointermove', (e) => {
    setters.forEach((s) => { s.x(e.clientX); s.y(e.clientY); });
    const t = e.target as Element;
    if (explore && t.closest('.lqd-cc-label-trigger')) activate(explore);
    else if (drag && t.closest('.flickity-enabled.is-draggable .flickity-viewport')) activate(drag);
    else activate(null);
  }, { passive: true });
  document.addEventListener('pointerleave', () => activate(null));
}

// pointer-down state shows the drag arrows
document.addEventListener('pointerdown', (e) => {
  if ((e.target as Element).closest?.('.flickity-viewport')) document.querySelector('.lqd-cc-drag')?.classList.add('lqd-carousel-pointer-down');
});
document.addEventListener('pointerup', () => document.querySelector('.lqd-cc-drag')?.classList.remove('lqd-carousel-pointer-down'));
