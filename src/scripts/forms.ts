import { turnstileToken, resetTurnstile } from './turnstile';

// Callback / contact forms: post to /contact.php (sends mail from the cPanel host).
export function initForms() {
  document.querySelectorAll<HTMLFormElement>('form[data-contact-form]').forEach((form) => {
    const wrap = form.closest('.wpcf7');
    const output = form.querySelector<HTMLElement>('.wpcf7-response-output');
    const submit = form.querySelector<HTMLInputElement | HTMLButtonElement>('[type="submit"]');
    const setState = (state: 'init' | 'submitting' | 'sent' | 'failed' | 'invalid', msg = '') => {
      form.classList.remove('init', 'submitting', 'sent', 'failed', 'invalid');
      form.classList.add(state);
      form.setAttribute('data-status', state);
      if (output) {
        output.textContent = msg;
        output.setAttribute('aria-hidden', msg ? 'false' : 'true');
      }
    };

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      form.querySelectorAll('.wpcf7-not-valid-tip').forEach((n) => n.remove());
      form.querySelectorAll('.wpcf7-not-valid').forEach((n) => n.classList.remove('wpcf7-not-valid'));

      let valid = true;
      form.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('[aria-required="true"], [required]').forEach((f) => {
        const empty = f.type === 'checkbox' ? !(f as HTMLInputElement).checked : !f.value.trim();
        const badEmail = f.type === 'email' && f.value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.value);
        if (empty || badEmail) {
          valid = false;
          f.classList.add('wpcf7-not-valid');
          const tip = document.createElement('span');
          tip.className = 'wpcf7-not-valid-tip';
          tip.textContent = badEmail ? 'Please enter a valid email address.' : 'Please fill out this field.';
          f.closest('.wpcf7-form-control-wrap')?.appendChild(tip);
        }
      });
      const accept = form.querySelector<HTMLInputElement>('input[type="checkbox"][name^="acceptance"]');
      if (accept && !accept.checked) valid = false;
      if (!valid) {
        setState('invalid', 'One or more fields have an error. Please check and try again.');
        return;
      }

      setState('submitting');
      if (submit) submit.disabled = true;
      const token = await turnstileToken(form);
      if (token === null) {
        setState('failed', 'Please wait a moment and try again. We are checking that you are not a robot.');
        if (submit) submit.disabled = false;
        return;
      }
      try {
        const res = await fetch(form.action, {
          method: 'POST',
          body: new FormData(form),
          headers: { Accept: 'application/json' },
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.ok) {
          setState('sent', data.message || 'Thank you for your message. We will call you back soon.');
          form.reset();
          (window as any).dataLayer?.push({ event: 'contact_form_submit' });
        } else {
          setState('failed', data.message || 'There was an error trying to send your message. Please try again later.');
        }
      } catch {
        setState('failed', 'There was an error trying to send your message. Please try again later.');
      } finally {
        if (submit) submit.disabled = false;
        resetTurnstile(form);
      }
    });
    wrap?.classList.remove('no-js');
    wrap?.classList.add('js');
  });
}

// Footer "Register in our Community" signup: emails the address to the team.
export function initNewsletter() {
  document.querySelectorAll<HTMLFormElement>('form[data-newsletter-form]').forEach((form) => {
    const out = form.parentElement?.querySelector<HTMLElement>('.ld_sf_response');
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = form.querySelector<HTMLInputElement>('input[type="email"]');
      if (!email?.value || !email.checkValidity()) {
        if (out) out.textContent = 'Please enter a valid email address.';
        return;
      }
      form.classList.add('form-submitting');
      const token = await turnstileToken(form);
      if (token === null) {
        if (out) out.textContent = 'Please wait a moment and try again.';
        form.classList.remove('form-submitting');
        return;
      }
      try {
        const res = await fetch(form.action, { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' } });
        const data = await res.json().catch(() => ({}));
        if (out) out.textContent = res.ok && data.ok ? 'Thank you for subscribing!' : data.message || 'Something went wrong. Please try again.';
        if (res.ok && data.ok) form.reset();
      } catch {
        if (out) out.textContent = 'Something went wrong. Please try again.';
      } finally {
        form.classList.remove('form-submitting');
        resetTurnstile(form);
      }
    });
  });
}
