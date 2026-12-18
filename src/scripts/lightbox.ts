// Minimal image lightbox for product images (replaces Fresco).
export function initLightbox() {
  const links = Array.from(document.querySelectorAll<HTMLAnchorElement>('a.fresco[href]'));
  if (!links.length) return;
  let box: HTMLDivElement | null = null;
  let group: HTMLAnchorElement[] = [];
  let index = 0;

  const show = () => {
    if (!box) return;
    const a = group[index];
    const img = box.querySelector('img')!;
    img.src = a.href;
    const title = a.closest('.lqd-pf-item, .masonry-item, .carousel-item')?.querySelector('h2, h3')?.textContent?.trim() || '';
    img.alt = title;
    box.querySelector('.lb-caption')!.textContent = title;
  };
  const close = () => {
    box?.remove();
    box = null;
    document.documentElement.style.overflow = '';
  };
  const open = (a: HTMLAnchorElement) => {
    const g = a.dataset.frescoGroup;
    group = g ? links.filter((l) => l.dataset.frescoGroup === g && l.offsetParent !== null) : [a];
    index = Math.max(0, group.indexOf(a));
    box = document.createElement('div');
    box.className = 'orv-lightbox';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.innerHTML =
      '<button class="lb-close" aria-label="Close">&times;</button>' +
      '<button class="lb-prev" aria-label="Previous">&#8249;</button>' +
      '<figure><img alt=""><figcaption class="lb-caption"></figcaption></figure>' +
      '<button class="lb-next" aria-label="Next">&#8250;</button>';
    box.addEventListener('click', (e) => {
      const t = e.target as Element;
      if (t.closest('.lb-prev')) { index = (index - 1 + group.length) % group.length; show(); }
      else if (t.closest('.lb-next')) { index = (index + 1) % group.length; show(); }
      else if (t.closest('.lb-close') || t === box) close();
    });
    if (group.length < 2) box.querySelectorAll('.lb-prev, .lb-next').forEach((b) => b.remove());
    document.body.appendChild(box);
    document.documentElement.style.overflow = 'hidden';
    show();
    (box.querySelector('.lb-close') as HTMLElement).focus();
  };

  document.addEventListener('click', (e) => {
    const a = (e.target as Element).closest<HTMLAnchorElement>('a.fresco[href]');
    if (!a) return;
    e.preventDefault();
    open(a);
  });
  document.addEventListener('keydown', (e) => {
    if (!box) return;
    if (e.key === 'Escape') close();
    if (e.key === 'ArrowLeft' && group.length > 1) { index = (index - 1 + group.length) % group.length; show(); }
    if (e.key === 'ArrowRight' && group.length > 1) { index = (index + 1) % group.length; show(); }
  });
}
