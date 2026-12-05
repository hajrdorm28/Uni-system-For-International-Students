/* Choose a new password from an emailed, single-use, expiring link. */
(async function () {
  'use strict';
  const token = new URLSearchParams(location.search).get('token') || '';
    let role = null;
    if (token) {
        try { const info = await Api.checkReset(token); role = info && info.valid ? info.role : null; } catch (e) { role = null; }
    }
  const form = document.getElementById('reset-form'), bad = document.getElementById('rs-invalid');
  const err = document.getElementById('rs-error'), toggle = document.getElementById('pw-toggle');
  const langBtn = document.getElementById('lang-btn');

  document.getElementById('back-link').href = role === 'staff' ? 'staff-login.html' : 'login.html';
  function paintLang() { langBtn.textContent = App.lang() === 'ar' ? 'English' : 'العربية'; }
  langBtn.addEventListener('click', function () { App.setLang(App.lang() === 'ar' ? 'en' : 'ar'); });
  document.addEventListener('langchange', paintLang);
  paintLang();

  if (!role) { bad.hidden = false; return; }
  form.hidden = false;

  toggle.addEventListener('click', function () {
    const show = form.pw1.type === 'password';
    form.pw1.type = form.pw2.type = show ? 'text' : 'password';
    toggle.dataset.i18n = show ? 'login.hide' : 'login.show';
    toggle.textContent = App.t(toggle.dataset.i18n);
  });

    form.addEventListener('submit', async function (e) {
    e.preventDefault();
    err.hidden = true;
        if (form.pw1.value.length < 8) { err.textContent = App.t('pf.pwd.short'); err.hidden = false; return; }
        if (form.pw1.value !== form.pw2.value) { err.textContent = App.t('pf.pwd.match'); err.hidden = false; return; }
        try {
            await Api.completeReset(token, form.pw1.value, form.pw2.value);
            location.href = (role === 'staff' ? 'staff-login.html' : 'login.html') + '?reset=1';
        } catch (ex) {
            if (ex.code === 'invalid_token') { form.hidden = true; bad.hidden = false; return; }
            err.textContent = ex.message; err.hidden = false;
        }
  });
})();
