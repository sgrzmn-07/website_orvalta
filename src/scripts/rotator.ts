// Rotating keywords in headings ("Precision / Support / Impact").
export function initTextRotators() {
  document.querySelectorAll<HTMLElement>('[data-text-rotator="true"]').forEach((el) => {
    const wrap = el.querySelector<HTMLElement>('.txt-rotate-keywords');
    const words = Array.from(el.querySelectorAll<HTMLElement>('.txt-rotate-keyword'));
    if (!wrap || words.length < 2) return;
    el.classList.add('text-rotator-activated');
    let i = Math.max(0, words.findIndex((w) => w.classList.contains('active')));
    const fit = () => (wrap.style.width = `${words[i].offsetWidth}px`);
    fit();
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    setInterval(() => {
      const cur = words[i];
      i = (i + 1) % words.length;
      const next = words[i];
      words.forEach((w) => w.classList.remove('lqd-keyword-slide-in', 'lqd-keyword-slide-out', 'is-next'));
      cur.classList.remove('active');
      cur.classList.add('lqd-keyword-slide-out');
      next.classList.add('active', 'lqd-keyword-slide-in');
      fit();
    }, 2600);
    window.addEventListener('resize', fit);
  });
}
