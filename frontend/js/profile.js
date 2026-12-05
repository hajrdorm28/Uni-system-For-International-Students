/* Profile page — shared by students and Student Affairs staff */
(function () {
  'use strict';
  const user = App.requireAuth();           // any signed-in role
  if (!user) return;

  const root = document.getElementById('profile-root');
  const fileInput = document.getElementById('file-input');
  const MAX_BYTES = 5 * 1024 * 1024;
  let uploadTarget = null;
  const t = App.t, esc = App.esc;

  function infoItem(labelKey, value, dir) {
    return '<div><dt>' + esc(t(labelKey)) + '</dt><dd' + (dir ? ' dir="' + dir + '"' : '') + '>' + esc(value || '—') + '</dd></div>';
  }

  function passwordCard() {
    return '<section class="card"><h2>' + esc(t('pf.security')) + '</h2>' +
      '<div class="alert alert--bad" id="pw-error" role="alert" hidden></div>' +
      '<form id="pw-form" novalidate>' +
      '<div class="field"><label for="pw-cur">' + esc(t('pf.cur')) + '</label><input id="pw-cur" type="password" autocomplete="current-password" required></div>' +
      '<div class="field"><label for="pw-new">' + esc(t('pf.new')) + '</label><input id="pw-new" type="password" autocomplete="new-password" minlength="8" required></div>' +
      '<div class="field"><label for="pw-conf">' + esc(t('pf.confirm')) + '</label><input id="pw-conf" type="password" autocomplete="new-password" required></div>' +
      '<button class="btn btn--primary" type="submit">' + esc(t('pf.change')) + '</button></form></section>';
  }

  function header(u) {
    const sub = u.role === 'staff' ? u.staffNo + ' · ' + u.department : u.studentNo + ' · ' + u.program;
    return '<section class="card profile-head">' +
      '<div class="avatar" aria-hidden="true">' + esc(App.initials(u.fullName)) + '</div>' +
      '<div style="flex:1;min-width:200px"><h1>' + esc(u.fullName) + '</h1><div class="muted">' + esc(sub) + '</div></div>' +
      '<span class="badge badge--role">' + esc(t(u.role === 'staff' ? 'pf.staff' : 'pf.student')) + '</span></section>';
  }

  /* ---------- Student view ---------- */
    async function renderStudent(u) {
        let svcData, nt;
        try { [svcData, nt] = await Promise.all([Api.services(), Api.notifications()]); }
        catch (e) { root.innerHTML = '<div class="card empty">' + esc(e.message) + '</div>'; return; }
        const rows = svcData.services;
        const prog = svcData.progress;
        const notes = nt.items.slice(0, 4);

    const svc = '<div class="svc-grid">' + rows.map(function (r) {
      const amount = r.amount ? App.money(r.amount) : t('amount.none');
        const href = 'service.html?key=' + encodeURIComponent(r.key) + (r.feeId ? '&fee=' + r.feeId : '');
        const extra = r.status === 'rejected' && r.reason ? '<span class="svc-tile__note">' + esc(r.reason) + '</span>' : '';
      return '<a class="svc-tile svc-tile--' + esc(r.status) + '" href="' + href + '">' +
        '<span class="svc-tile__ico">' + App.icon(r.key, 26) + '</span>' +
          '<span class="svc-tile__name">' + esc(r.label || t('svc.' + r.key)) + '</span>' +
        '<span class="svc-tile__amt">' + esc(amount) + '</span>' + extra +
        '<span class="svc-tile__foot">' + App.badge(r.status) + '<span class="svc-tile__go">' + App.icon('arrow', 18) + '</span></span></a>';
    }).join('') + '</div>';

    const noteHtml = notes.length
      ? '<ul class="note-list">' + notes.map(function (n) { return '<li><strong>' + esc(n.subject) + '</strong>' + (n.body ? '<div>' + esc(n.body) + '</div>' : '') + '<time>' + esc(App.fmtDateTime(n.time)) + '</time></li>'; }).join('') + '</ul>'
      : '<p class="muted">' + esc(t('pf.notifs.empty')) + '</p>';

    root.innerHTML = header(u) +
      '<div class="profile-grid"><div class="stack">' +
      '<section class="card"><h2>' + esc(t('pf.personal')) + '</h2><dl class="info-list">' +
      infoItem('pf.studentNo', u.studentNo) + infoItem('pf.nationality', u.nationality) +
      infoItem('pf.passport', u.passport ? '•••• ' + u.passport.slice(-3) : '', 'ltr') + infoItem('pf.dob', App.fmtDate(u.dob)) +
      infoItem('pf.faculty', u.faculty) + infoItem('pf.program', u.program) +
      infoItem('pf.email', u.email, 'ltr') + infoItem('pf.phone', u.phone, 'ltr') +
      '</dl><p class="muted" style="margin:1rem 0 0;font-size:.88rem">' + esc(t('pf.readonly')) + '</p></section>' +
      '<section class="card" id="services"><div style="display:flex;justify-content:space-between;align-items:center;gap:1rem;flex-wrap:wrap"><h2 style="margin:0">' + esc(t('pf.services')) + '</h2>' +
      '<div style="min-width:180px"><small class="muted">' + prog.done + '/' + prog.total + ' ' + esc(t('pf.completed')) + '</small><div class="progress"><i style="width:' + prog.pct + '%"></i></div></div></div>' +
      '<div style="margin-top:1rem">' + svc + '</div></section>' +
      '</div><div class="stack">' +
      '<section class="card"><h2>' + esc(t('pf.notifs')) + '</h2>' + noteHtml + '<p style="margin:1rem 0 0"><a class="link-arrow" href="notifications.html">' + esc(t('nt.viewall')) + '</a></p></section>' + passwordCard() +
      '</div></div>';
  }

  /* ---------- Staff view ---------- */
    async function renderStaff(u) {
        let pending = 0, studentsCount = 0;
        try { const r = await Promise.all([Api.documents('pending'), Api.students()]); pending = r[0].length; studentsCount = r[1].length; } catch (e) { /* zeros */ }
    root.innerHTML = header(u) +
      '<div class="profile-grid"><div class="stack">' +
      '<section class="card"><h2>' + esc(t('pf.personal')) + '</h2><dl class="info-list">' +
      infoItem('pf.staffNo', u.staffNo) + infoItem('pf.dept', u.department) +
      infoItem('pf.email', u.email, 'ltr') + infoItem('pf.phone', u.phone, 'ltr') +
      '</dl></section>' +
      '<section class="card"><h2>' + esc(t('pf.work')) + '</h2>' +
      '<div class="stats" style="grid-template-columns:1fr 1fr;margin:0 0 1rem">' +
      '<div class="stat stat--accent"><div class="stat__label">' + esc(t('pf.pending')) + '</div><div class="stat__value">' + pending + '</div></div>' +
        '<div class="stat"><div class="stat__label">' + esc(t('pf.students')) + '</div><div class="stat__value">' + studentsCount + '</div></div></div>' +
      '<a class="btn btn--primary" href="dashboard.html">' + esc(t('pf.open')) + '</a></section>' +
      '</div><div class="stack">' + passwordCard() + '</div></div>';
  }

  function render() {
    const u = App.currentUser();
    if (!u) return;
    u.role === 'staff' ? renderStaff(u) : renderStudent(u);
  }

  /* ---------- Events ---------- */
  /*root.addEventListener('click', function (e) {
    const btn = e.target.closest('[data-upload]');
    if (!btn) return;
    uploadTarget = { key: btn.dataset.key, feeId: btn.dataset.fee ? Number(btn.dataset.fee) : null };
    fileInput.value = '';
    fileInput.click();
  });

  fileInput.addEventListener('change', function () {
    const f = fileInput.files[0];
    if (!f || !uploadTarget) return;
    const okType = f.type === 'application/pdf' || f.type.indexOf('image/') === 0;
    if (!okType || f.size > MAX_BYTES) { App.toast(t('pf.upload.bad'), 'bad'); return; }
    // Demo only: store the file name. In production send the file to your server (multipart/form-data).
    const data = App.db();
    data.uploads.push({
      id: App.nextId(data.uploads), studentId: user.id, key: uploadTarget.key, feeId: uploadTarget.feeId,
      fileName: f.name, date: new Date().toISOString().slice(0, 10), status: 'pending', note: ''
    });
    App.save(data);
    uploadTarget = null;
    App.toast(t('pf.upload.ok'), 'ok');
    render();
  });*/

    root.addEventListener('submit', async function (e) {
        if (e.target.id !== 'pw-form') return;
        e.preventDefault();
        const form = e.target;
        const box = document.getElementById('pw-error');
        const cur = form.querySelector('#pw-cur').value, nw = form.querySelector('#pw-new').value, conf = form.querySelector('#pw-conf').value;
        if (nw.length < 8) { box.textContent = t('pf.pwd.short'); box.hidden = false; return; }
        if (nw !== conf) { box.textContent = t('pf.pwd.match'); box.hidden = false; return; }
        try {
            await Api.changePassword(user.role, cur, nw, conf);
        } catch (ex) {
            box.textContent = (ex.errors && ex.errors.currentPassword) ? t('pf.pwd.cur') : ex.message;
            box.hidden = false; return;
        }
        form.reset(); box.hidden = true;
        App.toast(t('pf.pwd.ok'), 'ok');
    });

  document.addEventListener('langchange', render);
  render();
  if (location.hash === '#services') { const el = document.getElementById('services'); if (el) el.scrollIntoView(); }
})();
