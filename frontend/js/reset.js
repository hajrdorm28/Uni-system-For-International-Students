/* Choose a new password from an emailed, single-use, expiring link. */
(function () {
  'use strict';
  const token = new URLSearchParams(location.search).get('token') || '';
  const role = token ? App.resetRole(token) : null;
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

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    err.hidden = true;
    // Demo only: replace with a POST of { token, newPassword } to your API.
    const key = App.completeReset(token, form.pw1.value, form.pw2.value);
    if (key) {
      if (key === 'rs.invalid') { form.hidden = true; bad.hidden = false; return; }
      err.textContent = App.t(key); err.hidden = false; return;
    }
    location.href = (role === 'staff' ? 'staff-login.html' : 'login.html') + '?reset=1';
  });
})();
