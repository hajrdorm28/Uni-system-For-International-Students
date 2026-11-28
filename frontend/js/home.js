/* Home page: contact form */
(function () {
  'use strict';
  const form = document.getElementById('contact-form');
  const err = document.getElementById('contact-error');

  form.addEventListener('submit', function (e) {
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

    // Demo only: store locally. Replace with fetch('/api/contact', { method: 'POST', ... }).
    const data = App.db();
    data.messages.push({ id: App.nextId(data.messages), name: v.name, email: v.email, subject: v.subject, message: v.message, time: new Date().toISOString() });
    App.save(data);

    form.reset();
    App.toast(App.t('c.sent'), 'ok');
  });
})();
