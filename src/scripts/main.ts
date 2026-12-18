// Front-end behaviour for the site. Replaces jQuery, the ArcHub theme script,
// Elementor's frontend, Isotope and Slider Revolution with small modules on GSAP.
import { initAnimations } from './animations';
import { initCarousels } from './carousels';
import { initHeader } from './header';
import { initFilters } from './filters';
import { initForms, initNewsletter } from './forms';
import { initCookieNotice } from './cookies';
import { initCounters } from './counters';
import { initLightbox } from './lightbox';
import { initCursor } from './cursor';
import { initTextRotators } from './rotator';
import { initTurnstile } from './turnstile';
import { initTracking } from './tracking';

function run(name: string, fn: () => void) {
  try {
    fn();
  } catch (err) {
    console.error(`[${name}]`, err);
  }
}

function boot() {
  run('tracking', initTracking);
  run('header', initHeader);
  run('carousels', initCarousels);
  run('filters', initFilters);
  run('turnstile', initTurnstile);
  run('forms', initForms);
  run('newsletter', initNewsletter);
  run('cookies', initCookieNotice);
  run('counters', initCounters);
  run('lightbox', initLightbox);
  run('cursor', initCursor);
  run('rotators', initTextRotators);
  run('animations', initAnimations);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot, { once: true });
} else {
  boot();
}
