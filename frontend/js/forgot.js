/* Forgot password — works for students (ID/passport + email) and staff (username + email). */
(function () {
  'use strict';
  if (App.currentUser()) { const u = App.currentUser(); location.replace(u.role === 'staff' ? 'dashboard.html' : 'profile.html'); return; }

  const ROLE = new URLSearchParams(location.search).get('role') === 'staff' ? 'staff' : 'student';
  const form = document.getElementById('forgot-form');
  const err = document.getElementById('fg-error'), ok = document.getElementById('fg-ok');
  const captcha = new Captcha(document.getElementById('captcha-img'));
  const capInput = document.getElementById('captcha-input');
  const langBtn = document.getElementById('lang-btn');
  const idLabel = document.getElementById('id-label');

  document.getElementById('back-link').href = ROLE === 'staff' ? 'staff-login.html' : 'login.html';
  idLabel.dataset.i18n = ROLE === 'staff' ? 'fg.id.staff' : 'fg.id.student';
  idLabel.textContent = App.t(idLabel.dataset.i18n);
  document.addEventListener('langchange', function () { idLabel.textContent = App.t(idLabel.dataset.i18n); paintLang(); });

  function paintLang() { langBtn.textContent = App.lang() === 'ar' ? 'English' : 'العربية'; }
  langBtn.addEventListener('click', function () { App.setLang(App.lang() === 'ar' ? 'en' : 'ar'); });
  paintLang();
  document.getElementById('captcha-refresh').addEventListener('click', function () { captcha.refresh(); capInput.value = ''; capInput.focus(); });
  document.getElementById('captcha-audio').addEventListener('click', function () { captcha.speak(); });

    form.addEventListener('submit', async function (e) {
    e.preventDefault();
    err.hidden = true; ok.hidden = true;
    const id = form.identifier.value.trim(), email = form.email.value.trim();
    if (!id || !email || !capInput.value.trim()) { err.textContent = App.t('gate.err.fields'); err.hidden = false; return; }
    if (!captcha.check(capInput.value)) { err.textContent = App.t('gate.err.captcha'); err.hidden = false; captcha.refresh(); capInput.value = ''; return; }

        try { await Api.forgot(ROLE, id, email); } catch (e2) { /* same message either way */ }
        ok.textContent = App.t('fg.sent'); ok.hidden = false;
        captcha.refresh(); capInput.value = '';
  });
})();


   