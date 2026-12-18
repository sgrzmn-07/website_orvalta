// Cookie notice: show until accepted, remember the choice.
const KEY = 'orvalta-cookie-accepted';

export function initCookieNotice() {
  const box = document.getElementById('lqd-gdpr');
  if (!box) return;
  let accepted = false;
  try {
    accepted = localStorage.getItem(KEY) === '1';
  } catch {}
  if (accepted) {
    box.remove();
    return;
  }
  requestAnimationFrame(() => box.classList.add('lqd-gdpr-ready', 'lqd-gdpr-visible'));
  document.body.classList.add('orv-cookie-open');
  box.querySelector('.lqd-gdpr-accept')?.addEventListener('click', (e) => {
    e.preventDefault();
    try {
      localStorage.setItem(KEY, '1');
    } catch {}
    box.classList.remove('lqd-gdpr-visible');
    document.body.classList.remove('orv-cookie-open');
    box.style.transition = 'opacity .4s'; box.style.opacity = '0';
    setTimeout(() => box.remove(), 600);
  });
}
