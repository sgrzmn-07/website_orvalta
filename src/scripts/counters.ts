// Animated number counters ("1320 projects completed").
import { gsap } from 'gsap';

export function initCounters() {
  const els = document.querySelectorAll<HTMLElement>('[data-enable-counter="true"]');
  if (!els.length) return;
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        io.unobserve(entry.target);
        run(entry.target as HTMLElement);
      });
    },
    { threshold: 0.4 },
  );
  els.forEach((el) => {
    let target = '';
    try {
      target = JSON.parse(el.getAttribute('data-counter-options') || '{}').targetNumber || '';
    } catch {}
    const span = el.querySelector<HTMLElement>(':scope > span:not(.lqd-counter-element-hover)');
    if (!span || !target) return;
    (el as any)._target = target;
    // render the final text first so layout doesn't jump, then animate digits
    span.textContent = target;
    io.observe(el);
  });

  function run(el: HTMLElement) {
    const target: string = (el as any)._target;
    const span = el.querySelector<HTMLElement>(':scope > span:not(.lqd-counter-element-hover)');
    const m = target.match(/^([^\d]*)([\d.,]+)(.*)$/);
    if (!span || !m) return;
    const [, pre, num, post] = m;
    const decimals = (num.split('.')[1] || '').length;
    const end = parseFloat(num.replace(/,/g, ''));
    const state = { v: 0 };
    gsap.to(state, {
      v: end,
      duration: 2,
      ease: 'power2.out',
      onUpdate: () => {
        span.textContent = pre + state.v.toFixed(decimals) + post;
      },
      onComplete: () => {
        span.textContent = target;
      },
    });
  }
}
