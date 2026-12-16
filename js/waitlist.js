// The waitlist (owner, 14 Dec 2026): the free-trial popup and the #waitlist form on Home.
// The email goes to Brevo (a subscription form with double opt-in) only when the visitor sends it.
// No cookies and no storage: the popup opens once per page view, a few seconds in, and from every "Get free trial".

const dialog = document.getElementById('trial-dialog');
const section = document.getElementById('waitlist');
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
let shown = false, joined = false, sectionSeen = false;

/* ---------- popup */
function openPopup() {
  if (!dialog || dialog.open) return;
  shown = true;
  dialog.showModal();
}
function closePopup() { if (dialog?.open) dialog.close(); }

if (dialog) {
  document.querySelectorAll('[data-trial]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); openPopup(); }));
  dialog.querySelector('[data-close]')?.addEventListener('click', closePopup);
  // A tap outside the card closes it, as the X and Escape do.
  dialog.addEventListener('click', (e) => { if (e.target === dialog) closePopup(); });

  // Opens by itself once, unless the visitor is already at the form, typing in it, or has joined.
  if (section && 'IntersectionObserver' in window) {
    new IntersectionObserver(([en]) => { if (en.isIntersecting) sectionSeen = true; }, { threshold: 0.3 }).observe(section);
  }
  const delay = Number(dialog.dataset.delay) || 0;
  if (delay > 0) setTimeout(() => {
    if (shown || joined || sectionSeen || section?.contains(document.activeElement)) return;
    openPopup();
  }, delay);
}

/* ---------- forms */
document.querySelectorAll('form[data-waitlist]').forEach((form) => {
  const input = form.querySelector('input[name=EMAIL]');
  const msg = form.querySelector('.wl-msg');
  const btn = form.querySelector('.wl-submit');
  const label = btn.textContent;
  const say = (text, bad) => { msg.textContent = text || ''; msg.classList.toggle('bad', Boolean(bad)); input.toggleAttribute('aria-invalid', Boolean(bad)); };
  input.addEventListener('input', () => { if (msg.classList.contains('bad')) say(''); });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = input.value.trim();
    if (!EMAIL.test(email)) { say(form.dataset.invalid, true); input.focus(); return; }
    const action = form.getAttribute('action') || '';
    if (!/^https:\/\//.test(action)) { say(form.dataset.notReady, true); return; }
    if (!navigator.onLine) { say(form.dataset.offline, true); return; }

    btn.disabled = true; btn.textContent = form.dataset.sending; say('');
    let ok = false;
    try {
      const res = await fetch(action, { method: 'POST', body: new FormData(form), mode: 'cors', credentials: 'omit', referrerPolicy: 'no-referrer' });
      ok = res.ok;
      // Brevo answers JSON; a refusal comes with success: false.
      const data = await res.clone().json().catch(() => null);
      if (data && data.success === false) ok = false;
    } catch { ok = false; }
    btn.disabled = false; btn.textContent = label;
    if (!ok) { say(form.dataset.failed, true); return; }

    joined = true;
    // Every copy of the card (popup and section) now shows only "confirm your email", with the address they typed.
    document.querySelectorAll('form[data-waitlist]').forEach((f) => {
      f.hidden = true;
      const done = f.parentElement.querySelector('.wl-done');
      done.querySelectorAll('[data-wl-email]').forEach((el) => { el.textContent = email; });
      done.hidden = false;
      f.closest('.wl-card')?.classList.add('is-done');
    });
    form.parentElement.querySelector('.wl-done').focus();
  });
});
