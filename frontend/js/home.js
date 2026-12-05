/* Home page: contact form */
(function () {
  'use strict';
  const form = document.getElementById('contact-form');
  const err = document.getElementById('contact-error');

    form.addEventListener('submit', async function (e) {
    e.preventDefault();
    const v = {
      name: form.name.value.trim(),
      email: form.email.value.trim(),
      subject: form.subject.value.trim(),
      message: form.message.value.trim()
    };
    err.textContent = '';
    if (!v.name || !v.email || !v.subject || !v.message) { err.textContent = App.t('c.required'); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email)) { err.textContent = App.t('c.invalid'); return; }

        try {
            await Api.sendContact(v);
            form.reset();
            App.toast(App.t('c.sent'), 'ok');
        } catch (ex) { err.textContent = ex.message; }
  });
})();
