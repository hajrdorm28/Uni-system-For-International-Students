/* Service page — shows one service: requirement, steps, print/upload and live status */
(function () {
  'use strict';
  const user = App.requireAuth('student');
  if (!user) return;

  const t = App.t, esc = App.esc;
  const root = document.getElementById('service-root');
  const fileInput = document.getElementById('file-input');
  const MAX_BYTES = 5 * 1024 * 1024;
  const params = new URLSearchParams(location.search);
  const key = params.get('key') || '';
  const feeId = params.get('fee') ? Number(params.get('fee')) : null;


    let rows = [];
    function findRow() {
        const r = rows.find(function (x) { return x.key === key && (x.feeId || null) === (feeId || null); });
        return r ? Object.assign({}, r, { label: App.rowLabel(r) }) : r;
    }
    async function load() {
        try {
            const r = await Api.services();
            rows = r.services;
        } catch (e) { rows = []; }
        render();
    }
  function statusBlock(r) {
    const u = r.upload;
    let html = '';
    if (r.status !== 'not_started') {
      html += '<div class="alert ' + (r.status === 'completed' ? 'alert--ok' : r.status === 'rejected' ? 'alert--bad' : 'alert--info') + '">' + esc(t('sv.msg.' + r.status));
      if (r.status === 'rejected' && r.reason) html += '<br><strong>' + esc(t('sv.reason')) + ':</strong> ' + esc(r.reason);
      html += '</div>';
    }
    if (u) {
      html += '<dl class="info-list svc-file"><div><dt>' + esc(t('sv.file')) + '</dt><dd dir="ltr" style="text-align:start">' + esc(u.fileName) + '</dd></div>' +
        '<div><dt>' + esc(t('sv.date')) + '</dt><dd>' + esc(App.fmtDate(u.date)) + '</dd></div></dl>';
    }
    return html;
  }

  function render() {
    const r = findRow();
    if (!r) {
      root.innerHTML = '<a class="back-link" href="profile.html">' + App.icon('back', 18) + '<span>' + esc(t('sv.back')) + '</span></a><div class="card empty">' + esc(t('sv.notfound')) + '</div>';
      return;
    }
    document.title = r.label + ' — ' + t('brand');
    const isFee = r.key === 'additional' || r.amount > 0;
    const canUpload = r.status === 'not_started' || r.status === 'rejected';
    const amount = r.amount ? App.money(r.amount) : '';
    root.innerHTML =
      '<a class="back-link" href="profile.html">' + App.icon('back', 18) + '<span>' + esc(t('sv.back')) + '</span></a>' +
      '<h1 class="service-title"><span class="service-title__ico">' + App.icon(r.key, 28) + '</span>' + esc(r.label) + '</h1>' +
      '<section class="card service-detail">' +
      '<div class="service-detail__head"><h2>' + esc(r.label) + '</h2>' + App.badge(r.status) + '</div>' +
      '<p class="service-req">' + esc(r.key === 'additional' ? t('sv.req.additional') : App.rowDescription(r)) + (amount ? ' <strong>' + esc(t('sv.paper.amount')) + ': ' + esc(amount) + '</strong>' : '') + '</p>' +
      statusBlock(r) +
      '<h3>' + esc(t('sv.what')) + '</h3>' +
      '<ol class="service-steps"><li>' + esc(t('sv.s1')) + '</li><li>' + esc(t(isFee ? 's2.fee' : 's2.req')) + '</li><li>' + esc(t('sv.s3')) + '</li><li>' + esc(t('sv.s4')) + '</li></ol>' +
      '<div class="service-actions">' +
      (r.upload ? '<button class="btn btn--ghost" type="button" id="view-btn">' + App.icon('file', 18) + ' ' + esc(t('sv.viewfile')) + '</button>' : '') +
      '<button class="btn btn--ghost" type="button" id="print-btn">' + App.icon('printer', 18) + ' ' + esc(t('sv.print')) + '</button>' +
      (canUpload ? '<button class="btn btn--primary" type="button" id="upload-btn">' + App.icon('upload', 18) + ' ' + esc(t(r.status === 'rejected' ? 'sv.reupload' : 'sv.upload')) + '</button>' : '') +
      '</div></section>';
  }

  /* Show the filled Word file in a new window and open the print dialog (choose "Save as PDF"). */
  async function printDocx(blob, title) {
    const w = window.open('', '_blank');
    if (!w) { App.toast(t('sv.popup'), 'bad'); return; }
    const box = document.createElement('div');
    box.style.cssText = 'position:fixed;left:-99999px;top:0';
    document.body.appendChild(box);
    try {
      await docx.renderAsync(blob, box, box, { inWrapper: false, ignoreWidth: false });
      w.document.write('<!DOCTYPE html><html><head><meta charset="utf-8"><title>' + esc(title) + '</title>' +
        '<style>body{margin:0;background:#fff}@page{margin:0}</style></head><body>' + box.innerHTML + '</body></html>');
      w.document.close();
      let printed = false;
      const go = function () { if (printed) return; printed = true; w.print(); };
      w.onload = function () { setTimeout(go, 500); };
      setTimeout(go, 1500);
    } catch (e) {
      w.close();
      throw e;
    } finally {
      box.remove();
    }
  }

  /* If staff uploaded a Word format for this service, the server fills it with this student's name and the amount. */
  async function printPaper() {
    const r = findRow(); if (!r) return;
    if (r.hasTemplate && r.key !== 'additional') {
      try {
        const blob = await Api.paper(r.key);
        await printDocx(blob, r.label);
        return;
      } catch (ex) {
        if (ex.code !== 'no_template') { App.toast(ex.message || t('sv.docx.fail'), 'bad'); return; }
        /* no Word file after all: fall through to the website's standard page */
      }
    }
    printHtmlPaper(r);
  }

  /* The website's built-in page (used when staff have not uploaded a Word format). */
  function printHtmlPaper(r) {
    const me = App.currentUser() || user;
    const rtl = App.lang() === 'ar';
    const base = location.href.replace(/[^\/]*$/, '');
    const row = function (k, v) { return '<tr><th>' + esc(k) + '</th><td>' + esc(v || '—') + '</td></tr>'; };
    const w = window.open('', '_blank');
    if (!w) { App.toast(t('sv.popup'), 'bad'); return; }
    w.document.write('<!DOCTYPE html><html lang="' + App.lang() + '" dir="' + (rtl ? 'rtl' : 'ltr') + '"><head><meta charset="utf-8"><title>' + esc(r.label) + '</title>' +
      '<style>body{font-family:Arial,Tahoma,sans-serif;color:#111;margin:2cm}header{display:flex;align-items:center;justify-content:space-between;border-bottom:3px solid #0f2747;padding-bottom:12px;margin-bottom:24px}' +
      'header img{height:80px}h1{font-size:22px;margin:0 0 6px;color:#0f2747}h2{font-size:18px;margin:0 0 18px}table{width:100%;border-collapse:collapse;margin-bottom:24px}th,td{border:1px solid #999;padding:9px 12px;text-align:start;font-size:14px}th{width:35%;background:#f0f0f0}' +
      '.sig{display:flex;justify-content:space-between;gap:40px;margin-top:70px}.sig div{flex:1;border-top:1px solid #000;padding-top:6px;text-align:center;font-size:13px}@media print{body{margin:1cm}}</style></head><body>' +
      '<header><img src="' + base + 'img/university-logo.png" alt=""><div style="text-align:center"><h1>' + esc(t('logo.uni')) + '</h1><div>' + esc(t('logo.fci')) + '</div></div><img src="' + base + 'img/faculty-logo.png" alt=""></header>' +
      '<h2>' + esc(t('sv.paper.title')) + ': ' + esc(r.label) + '</h2><table>' +
      row(t('pf.studentNo'), me.studentNo) + row(t('db.f.name'), me.fullName) + row(t('pf.passport'), me.passport) + row(t('pf.nationality'), me.nationality) +
      row(t('pf.faculty'), me.faculty) + row(t('pf.program'), me.program) + row(t('sv.paper.service'), r.label) +
      row(t('sv.paper.amount'), r.amount ? App.money(r.amount) : '—') + row(t('sv.paper.date'), App.fmtDate(new Date().toISOString().slice(0, 10))) +
      '</table><div class="sig"><div>' + esc(t('sv.paper.sig')) + '</div><div>' + esc(t('sv.paper.stamp')) + '</div></div>' +
      '<script>window.onload=function(){setTimeout(function(){window.print()},300)}<\/script></body></html>');
    w.document.close();
  }

  root.addEventListener('click', function (e) {
    const b = e.target.closest('button'); if (!b) return;
    if (b.id === 'print-btn') printPaper();
    else if (b.id === 'view-btn') { const r = findRow(); if (r && r.upload) App.previewUpload(r.upload, r.upload.fileName); }
    else if (b.id === 'upload-btn') { fileInput.value = ''; fileInput.click(); }
  });

    fileInput.addEventListener('change', async function () {
    const f = fileInput.files[0]; if (!f) return;
    const okType = f.type === 'application/pdf' || f.type.indexOf('image/') === 0;
    if (!okType || f.size > MAX_BYTES) { App.toast(t('pf.upload.bad'), 'bad'); return; }
        try {
            await Api.upload(key, feeId, f);
            await load();
            App.toast(t('pf.upload.ok'), 'ok');
        } catch (ex) { App.toast(ex.message, 'bad'); }
  });

  document.addEventListener('langchange', render);
    load();
})();
