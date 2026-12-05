/* Student sign in — separate page and script from the staff sign-in. */
(function () {
  'use strict';
  const ROLE = 'student';
  const existing = App.currentUser();
  if (existing) { location.replace(existing.role === 'staff' ? 'dashboard.html' : 'profile.html'); return; }

  const form = document.getElementById('login-form');
  const errBox = document.getElementById('login-error');
  const secret = document.getElementById('secret');
  const toggle = document.getElementById('pw-toggle');
  const captcha = new Captcha(document.getElementById('captcha-img'));
  const capInput = document.getElementById('captcha-input');
  const langBtn = document.getElementById('lang-btn');

  function paintLang() { langBtn.textContent = App.lang() === 'ar' ? 'English' : 'العربية'; }
  langBtn.addEventListener('click', function () { App.setLang(App.lang() === 'ar' ? 'en' : 'ar'); });
  document.addEventListener('langchange', paintLang);
  paintLang();

  if (new URLSearchParams(location.search).get('reset')) document.getElementById('login-reset-ok').hidden = false;
  if (new URLSearchParams(location.search).get('expired')) document.getElementById('login-expired').hidden = false;

  toggle.addEventListener('click', function () {
    const show = secret.type === 'password';
    secret.type = show ? 'text' : 'password';
    toggle.dataset.i18n = show ? 'login.hide' : 'login.show';
    toggle.textContent = App.t(toggle.dataset.i18n);
  });
  document.getElementById('captcha-refresh').addEventListener('click', function () { captcha.refresh(); capInput.value = ''; capInput.focus(); });
  document.getElementById('captcha-audio').addEventListener('click', function () { captcha.speak(); });

  function showError(text) { errBox.textContent = text; errBox.hidden = false; }

    form.addEventListener('submit', async function (e) {
    e.preventDefault();
    errBox.hidden = true;

      const id = form.identifier.value, pw = secret.value;
      if (!id.trim() || !pw || !capInput.value.trim()) { showError(App.t('gate.err.fields')); return; }
      if (!captcha.check(capInput.value)) { showError(App.t('gate.err.captcha')); captcha.refresh(); capInput.value = ''; return; }

      try {
          await Api.studentLogin(id, pw);
          const me = await Api.me();
          sessionStorage.setItem('isus_profile', JSON.stringify(me));
          location.href = 'profile.html';
      } catch (e) {
          showError(e.code === 'account_locked' ? e.message : App.t('gate.err.invalid'));
          captcha.refresh(); capInput.value = ''; secret.value = '';
      }
  });
})();
