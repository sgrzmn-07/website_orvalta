// Product grid filter tabs (replaces Isotope) and the header search (?q=...).
import { gsap } from 'gsap';

// Masonry layout: place each visible item in the shortest column.
function masonry(grid: HTMLElement, items: HTMLElement[]) {
  const visible = items.filter((i) => i.style.display !== 'none');
  if (!visible.length) return;
  grid.style.position = 'relative';
  items.forEach((i) => { i.style.position = ''; i.style.left = ''; i.style.top = ''; });
  const gw = grid.clientWidth;
  const iw = visible[0].offsetWidth || gw;
  const cols = Math.max(1, Math.round(gw / iw));
  if (cols === 1) { grid.style.height = ''; return; }
  const heights = new Array(cols).fill(0);
  const pos = visible.map((it) => {
    const c = heights.indexOf(Math.min(...heights));
    const p = { it, left: c * iw, top: heights[c] };
    heights[c] += it.offsetHeight;
    return p;
  });
  pos.forEach(({ it, left, top }) => {
    it.style.position = 'absolute';
    it.style.left = `${left}px`;
    it.style.top = `${top}px`;
  });
  grid.style.height = `${Math.max(...heights)}px`;
}

export function initFilters() {
  document.querySelectorAll<HTMLElement>('[data-liquid-masonry]').forEach((grid) => {
    let opts: { filtersID?: string } = {};
    try {
      opts = JSON.parse(grid.getAttribute('data-masonry-options') || '{}');
    } catch {}
    const list = opts.filtersID ? document.querySelector<HTMLElement>(opts.filtersID) : null;
    const select = opts.filtersID
      ? document.querySelector<HTMLSelectElement>(`#lqd-filter-dropdown-${opts.filtersID.slice(1)}`)
      : null;
    const items = Array.from(grid.querySelectorAll<HTMLElement>(':scope > .masonry-item'));

    const apply = (filter: string, query = '') => {
      const q = query.trim().toLowerCase();
      const shown: HTMLElement[] = [];
      items.forEach((it) => {
        const byCat = filter === '*' || it.matches(filter);
        const byText = !q || (it.textContent || '').toLowerCase().includes(q);
        const show = byCat && byText;
        it.style.display = show ? '' : 'none';
        if (show) shown.push(it);
      });
      masonry(grid, items);
      gsap.fromTo(shown, { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 0.5, stagger: 0.03, ease: 'power3.out', clearProps: 'transform' });
      list?.querySelectorAll('li').forEach((li) => li.classList.toggle('active', li.dataset.filter === filter));
      if (select) select.value = filter;
    };

    list?.addEventListener('click', (e) => {
      const li = (e.target as Element).closest<HTMLElement>('li[data-filter]');
      if (li) apply(li.dataset.filter || '*');
    });
    select?.addEventListener('change', () => apply(select.value || '*'));

    const relayout = () => masonry(grid, items);
    relayout();
    window.addEventListener('load', relayout);
    let t: number | undefined;
    window.addEventListener('resize', () => { clearTimeout(t); t = window.setTimeout(relayout, 120); });
    grid.querySelectorAll('img').forEach((img) => { if (!img.complete) img.addEventListener('load', relayout, { once: true }); });

    // /products/#apparel (old category links) and /products/?q=hoodie (header search)
    const params = new URLSearchParams(location.search);
    const hash = location.hash.slice(1);
    const q = params.get('q') || '';
    if (hash && items.some((i) => i.classList.contains(hash))) apply('.' + hash);
    else if (q) apply('*', q);
  });
}
