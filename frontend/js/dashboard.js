/* Staff dashboard: students, document review, meetings, fee reports */
(function () {
    'use strict';
    const user = App.requireAuth('staff');
    if (!user) return;

    const t = App.t, esc = App.esc;
    const view = document.getElementById('view');

    /* ---------- data (loaded from the API, shaped like the old mock so the views stay unchanged) ---------- */
    let DATA = { students: [], uploads: [], meetings: [], announcements: [], outbox: [], services: [] };
    async function refresh() {
        const r = await Promise.all([Api.students(), Api.documents('all'), Api.meetings(), Api.announcements(), Api.emailLog(8), Api.staffServices()]);
        DATA = {
            services: r[5],
            students: r[0].map(function (i) { return Object.assign({}, i.student, { progress: i.progress, pendingCount: i.pendingCount, feeTotals: i.fees, registeredAt: i.registeredAt, lastPaymentAt: i.lastPaymentAt }); }),
            uploads: r[1].map(function (d) {
                return { id: d.documentId, studentId: d.studentId, key: d.serviceKey, feeId: d.feeId, label: d.label, labelAr: d.labelAr, fileName: d.fileName, date: d.date, status: d.status, note: d.note || '' };
            }),
            meetings: r[2].map(function (m) { return Object.assign({}, m, { audience: m.audience === 'student' ? undefined : m.audience }); }),
            announcements: r[3],
            outbox: r[4]
        };
    }
    const csvInput = document.getElementById('csv-input');
    let current = (location.hash || '#overview').slice(1);
    let query = '', studentFilter = 'all', reviewFilter = 'pending';
    const VIEWS = ['overview', 'students', 'review', 'services', 'meetings', 'notifications', 'reports'];
    if (VIEWS.indexOf(current) < 0) current = 'overview';

    /* ---------- shared bits ---------- */
    function studentById(data, id) { return data.students.find(function (s) { return s.id === id; }); }
    /* Service name in the current language: the API sends the name and the Arabic name staff typed in. */
    function svcName(key, label, labelAr) {
        if (key === 'additional') return label || t('svc.additional');
        if (App.lang() === 'ar' && labelAr) return labelAr;
        return label || t('svc.' + key);
    }
    function serviceLabel(data, u) { return svcName(u.key, u.label, u.labelAr); }
    function defName(d) { return svcName(d.key, d.name, d.nameAr); }
    function shorten(s, n) { s = String(s || ''); return s.length > n ? s.slice(0, n) + '…' : s; }
    function pendingUploads(data) { return data.uploads.filter(function (u) { return u.status === 'pending'; }); }
    function field(id, labelKey, val, type, extra) {
        return '<div class="field"><label for="' + id + '">' + esc(t(labelKey)) + '</label><input id="' + id + '" type="' + (type || 'text') + '" value="' + esc(val || '') + '" ' + (extra || '') + '></div>';
    }
    function foot(saveKey) {
        return '<div class="modal__foot"><button type="button" class="btn btn--ghost" data-close>' + esc(t('cancel')) + '</button>' +
            '<button type="submit" class="btn btn--primary">' + esc(t(saveKey || 'save')) + '</button></div>';
    }
    function studentSelect(data, selectedId) {
        return '<div class="field"><label for="f-student">' + esc(t('db.f.student')) + '</label><select id="f-student">' +
            data.students.map(function (s) { return '<option value="' + s.id + '"' + (s.id === selectedId ? ' selected' : '') + '>' + esc(s.fullName + ' (' + s.studentNo + ')') + '</option>'; }).join('') + '</select></div>';
    }


    /* ---------- audiences (everyone / one faculty / one student) ---------- */
    function facultyList(data) {
        return data.students.map(function (s) { return s.faculty; }).filter(function (f, i, a) { return f && a.indexOf(f) === i; }).sort();
    }
    function audienceSelect(id, data, withStudent, selected) {
        const opts = [];
        if (withStudent) opts.push(['student', t('db.aud.student')]);
        opts.push(['all', t('db.aud.all') + ' (' + data.students.length + ')']);
        facultyList(data).forEach(function (f) {
            opts.push(['faculty:' + f, t('db.aud.faculty') + ' ' + f + ' (' + data.students.filter(function (s) { return s.faculty === f; }).length + ')']);
        });
        return '<div class="field"><label for="' + id + '">' + esc(t('db.aud')) + '</label><select id="' + id + '">' +
            opts.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (o[0] === selected ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select></div>';
    }
    function recipientsFor(data, aud, studentId) {
        if (aud === 'student') { const s = studentById(data, studentId); return s ? [s] : []; }
        if (aud === 'all') return data.students.slice();
        if (aud.indexOf('faculty:') === 0) return data.students.filter(function (s) { return s.faculty === aud.slice(8); });
        return [];
    }
    function audienceLabel(aud) {
        return aud === 'all' ? t('db.aud.all') : aud && aud.indexOf('faculty:') === 0 ? t('db.aud.faculty') + ' ' + aud.slice(8) : t('db.aud.student');
    }
    function willSendText(n) { return t('db.n.willsend') + ' ' + n + ' ' + t('db.n.students'); }

    /* ---------- views ---------- */
    function overview(data) {
        const pend = pendingUploads(data);
        let done = 0, totalRows = 0, unpaid = 0, paid = 0;
        data.students.forEach(function (s) {
            const p = s.progress; done += p.done; totalRows += p.total; const ft = s.feeTotals; unpaid += ft.unpaid; paid += ft.paid;
        });
        const today = new Date().toISOString().slice(0, 10);
        const upcoming = data.meetings.filter(function (m) { return m.date >= today; }).sort(function (a, b) { return a.date.localeCompare(b.date); }).slice(0, 5);

        const pendHtml = pend.length ? '<div class="table-wrap"><table><tbody>' + pend.slice(0, 5).map(function (u) {
            const s = studentById(data, u.studentId);
            return '<tr><td class="cell-name"><strong>' + esc(s ? s.fullName : '?') + '</strong><small>' + esc(serviceLabel(data, u)) + ' · ' + esc(u.fileName) + '</small></td>' +
                '<td><div class="row-actions"><button class="btn btn--sm btn--ghost" data-file="' + u.id + '">' + esc(t('db.viewfile')) + '</button><button class="btn btn--sm btn--ok" data-approve="' + u.id + '">' + esc(t('db.approve')) + '</button>' +
                '<button class="btn btn--sm btn--ghost" data-reject="' + u.id + '">' + esc(t('db.reject')) + '</button></div></td></tr>';
        }).join('') + '</tbody></table></div>' : '<div class="card empty">' + esc(t('db.none')) + '</div>';

        const upHtml = upcoming.length ? '<div class="card"><ul class="note-list">' + upcoming.map(function (m) {
            const s = studentById(data, m.studentId);
            return '<li><strong>' + esc(m.audience ? audienceLabel(m.audience) : (s ? s.fullName : '?')) + '</strong><div>' + esc(m.place) + '</div><time>' + esc(App.fmtDate(m.date) + ' · ' + m.time) + '</time></li>';
        }).join('') + '</ul></div>' : '<div class="card empty">' + esc(t('db.none')) + '</div>';

        return '<div class="dash__head"><div><p class="muted" style="margin:0">' + esc(t('db.hello')) + ', ' + esc(user.fullName.split(' ')[0]) + '</p><h1>' + esc(t('db.overview')) + '</h1></div></div>' +
            '<div class="stats">' +
            '<div class="stat"><span class="stat__ico">' + App.icon('users', 22) + '</span><div class="stat__label">' + esc(t('db.s.students')) + '</div><div class="stat__value">' + data.students.length + '</div></div>' +
            '<div class="stat stat--accent"><span class="stat__ico">' + App.icon('filecheck', 22) + '</span><div class="stat__label">' + esc(t('db.s.pending')) + '</div><div class="stat__value">' + pend.length + '</div></div>' +
            '<div class="stat"><span class="stat__ico">' + App.icon('enrollment', 22) + '</span><div class="stat__label">' + esc(t('db.s.done')) + '</div><div class="stat__value">' + done + '<small class="muted" style="font-size:1rem"> / ' + totalRows + '</small></div></div>' +
            '<div class="stat stat--paid"><span class="stat__ico">' + App.icon('filecheck', 22) + '</span><div class="stat__label">' + esc(t('db.s.paid')) + '</div><div class="stat__value">' + App.money(paid) + '</div>' +
            '<div class="progress" style="margin-top:.5rem" title="' + (paid + unpaid ? Math.round(paid / (paid + unpaid) * 100) : 0) + '%"><i style="width:' + (paid + unpaid ? Math.round(paid / (paid + unpaid) * 100) : 0) + '%"></i></div></div>' +
            '<div class="stat"><span class="stat__ico">' + App.icon('wallet', 22) + '</span><div class="stat__label">' + esc(t('db.s.unpaid')) + '</div><div class="stat__value">' + App.money(unpaid) + '</div></div></div>' +
            '<div class="two-col"><div><h2 style="font-size:1.2rem">' + esc(t('db.recent')) + '</h2>' + pendHtml + '</div>' +
            '<div><h2 style="font-size:1.2rem">' + esc(t('db.upcoming')) + '</h2>' + upHtml + '</div></div>';
    }

    function studentRowsHtml(data) {
        const q = query.trim().toLowerCase();
        const list = data.students.filter(function (s) {
            const hay = [s.fullName, s.studentNo, s.passport, s.email, s.nationality, s.program].join(' ').toLowerCase();
            if (q && hay.indexOf(q) < 0) return false;
            const p = s.progress;
            const pend = pendingUploads(data).some(function (u) { return u.studentId === s.id; });
            if (studentFilter === 'pending') return pend;
            if (studentFilter === 'incomplete') return p.done < p.total;
            if (studentFilter === 'done') return p.done === p.total;
            return true;
        });
        if (!list.length) return '<tr><td colspan="6" class="empty">' + esc(t('db.none')) + '</td></tr>';
        return list.map(function (s) {
            const p = s.progress;
            const pend = pendingUploads(data).filter(function (u) { return u.studentId === s.id; }).length;
            return '<tr><td class="cell-name"><strong>' + esc(s.fullName) + '</strong><small>' + esc(s.studentNo) + ' · ' + esc(s.email) + '</small></td>' +
                '<td>' + esc(s.nationality) + '</td><td>' + esc(s.program) + '</td>' +
                '<td><div class="progress" title="' + p.pct + '%"><i style="width:' + p.pct + '%"></i></div><small class="muted">' + p.done + '/' + p.total + '</small></td>' +
                '<td>' + (pend ? '<span class="badge badge--pending">' + pend + '</span>' : '—') + '</td>' +
                '<td><div class="row-actions">' +
                '<button class="btn btn--sm btn--ghost" data-view-student="' + s.id + '">' + esc(t('db.view')) + '</button>' +
                '<button class="btn btn--sm btn--ghost" data-edit="' + s.id + '">' + esc(t('db.edit')) + '</button>' +
                '<button class="btn btn--sm btn--ghost" data-fee="' + s.id + '">' + esc(t('db.fee')) + '</button>' +
                '<button class="btn btn--sm btn--ghost" data-meet="' + s.id + '">' + esc(t('db.meet')) + '</button></div></td></tr>';
        }).join('');
    }

    function students(data) {
        const opts = [['all', 'db.f.all'], ['pending', 'db.f.pending'], ['incomplete', 'db.f.incomplete'], ['done', 'db.f.done']]
            .map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === studentFilter ? ' selected' : '') + '>' + esc(t(o[1])) + '</option>'; }).join('');
        return '<div class="dash__head"><h1>' + esc(t('db.students')) + '</h1><div class="row-actions">' +
            '<button class="btn btn--ghost" id="import-btn" type="button" title="' + esc(t('db.csvHint')) + '">' + esc(t('db.import')) + '</button>' +
            '<button class="btn btn--primary" id="add-student" type="button">' + esc(t('db.add')) + '</button></div></div>' +
            '<div class="toolbar"><input type="search" id="student-search" value="' + esc(query) + '" placeholder="' + esc(t('db.search')) + '" aria-label="' + esc(t('db.search')) + '">' +
            '<select id="student-filter" aria-label="Filter">' + opts + '</select></div>' +
            '<div class="table-wrap"><table><thead><tr><th>' + esc(t('db.col.student')) + '</th><th>' + esc(t('db.col.nat')) + '</th><th>' + esc(t('db.col.program')) + '</th><th>' +
            esc(t('db.col.progress')) + '</th><th>' + esc(t('db.col.review')) + '</th><th>' + esc(t('db.col.actions')) + '</th></tr></thead><tbody id="student-rows">' + studentRowsHtml(data) + '</tbody></table></div>';
    }

    function review(data) {
        const list = data.uploads.filter(function (u) { return reviewFilter === 'all' || u.status === 'pending'; })
            .sort(function (a, b) { return (a.status === 'pending' ? 0 : 1) - (b.status === 'pending' ? 0 : 1) || b.id - a.id; });
        const body = list.length ? list.map(function (u) {
            const s = studentById(data, u.studentId);
            const viewBtn = '<button class="btn btn--sm btn--ghost" data-file="' + u.id + '">' + esc(t('db.viewfile')) + '</button>';
            const actions = u.status === 'pending'
                ? '<div class="row-actions">' + viewBtn + '<button class="btn btn--sm btn--ok" data-approve="' + u.id + '">' + esc(t('db.approve')) + '</button><button class="btn btn--sm btn--danger" data-reject="' + u.id + '">' + esc(t('db.reject')) + '</button></div>' : '<div class="row-actions">' + viewBtn + '</div>';
            return '<tr><td class="cell-name"><strong>' + esc(s ? s.fullName : '?') + '</strong><small>' + esc(s ? s.studentNo : '') + '</small></td>' +
                '<td>' + esc(serviceLabel(data, u)) + '</td><td dir="ltr" style="text-align:start">' + esc(u.fileName) + '</td><td>' + esc(App.fmtDate(u.date)) + '</td>' +
                '<td>' + App.badge(u.status === 'approved' ? 'completed' : u.status) + '</td><td>' + actions + '</td></tr>';
        }).join('') : '<tr><td colspan="6" class="empty">' + esc(t('db.none')) + '</td></tr>';
        return '<div class="dash__head"><h1>' + esc(t('db.review')) + '</h1></div>' +
            '<div class="toolbar"><select id="review-filter"><option value="pending"' + (reviewFilter === 'pending' ? ' selected' : '') + '>' + esc(t('db.f.pendingOnly')) + '</option><option value="all"' + (reviewFilter === 'all' ? ' selected' : '') + '>' + esc(t('db.f.allDocs')) + '</option></select></div>' +
            '<div class="table-wrap"><table><thead><tr><th>' + esc(t('db.col.student')) + '</th><th>' + esc(t('db.col.service')) + '</th><th>' + esc(t('db.col.file')) + '</th><th>' + esc(t('db.col.date')) + '</th><th>' + esc(t('db.col.status')) + '</th><th></th></tr></thead><tbody>' + body + '</tbody></table></div>';
    }

    function meetings(data) {
        const list = data.meetings.slice().sort(function (a, b) { return (b.date + b.time).localeCompare(a.date + a.time); });
        const body = list.length ? list.map(function (m) {
            const s = studentById(data, m.studentId);
            const who = m.audience
                ? '<strong>' + esc(audienceLabel(m.audience)) + '</strong><small>' + esc(t('db.m.groupnote')) + ' · ' + m.recipients + ' ' + esc(t('db.n.students')) + '</small>'
                : '<strong>' + esc(s ? s.fullName : '?') + '</strong><small>' + esc(s ? s.email : '') + '</small>';
            return '<tr><td class="cell-name">' + who + '</td>' +
                '<td>' + esc(App.fmtDate(m.date) + ' · ' + m.time) + '</td><td>' + esc(m.place) + '</td><td>' + esc(m.note) + '</td></tr>';
        }).join('') : '<tr><td colspan="4" class="empty">' + esc(t('db.none')) + '</td></tr>';
        return '<div class="dash__head"><h1>' + esc(t('db.meetings')) + '</h1><div class="row-actions"><button class="btn btn--ghost" id="new-group-meeting" type="button">' + esc(t('db.m.group')) + '</button><button class="btn btn--primary" id="new-meeting" type="button">' + esc(t('db.schedule')) + '</button></div></div>' +
            '<div class="table-wrap"><table><thead><tr><th>' + esc(t('db.col.student')) + '</th><th>' + esc(t('db.col.when')) + '</th><th>' + esc(t('db.col.where')) + '</th><th>' + esc(t('db.f.note')) + '</th></tr></thead><tbody>' + body + '</tbody></table></div>';
    }

    function notificationsView(data) {
        const ann = (data.announcements || []).slice().sort(function (a, b) { return b.id - a.id; });
        const annRows = ann.length ? ann.map(function (a) {
            return '<tr><td class="cell-name"><strong>' + esc(a.subject) + '</strong><small>' + esc(a.body.length > 90 ? a.body.slice(0, 90) + '…' : a.body) + '</small></td>' +
                '<td>' + esc(audienceLabel(a.audience)) + '</td><td>' + a.count + '</td><td>' + esc(App.fmtDateTime(a.time)) + '</td></tr>';
        }).join('') : '<tr><td colspan="4" class="empty">' + esc(t('db.none')) + '</td></tr>';
        const log = data.outbox.filter(function (o) { return o.kind !== 'reset'; }).slice().sort(function (a, b) { return b.id - a.id; }).slice(0, 8);
        const logRows = log.length ? log.map(function (o) {
            return '<tr><td class="cell-name"><strong>' + esc(o.subject) + '</strong><small>' + esc(o.to) + '</small></td><td>' + esc(App.fmtDateTime(o.time)) + '</td></tr>';
        }).join('') : '<tr><td colspan="2" class="empty">' + esc(t('db.none')) + '</td></tr>';
        return '<div class="dash__head"><div><h1>' + esc(t('db.notifs')) + '</h1><p class="muted" style="margin:.35rem 0 0">' + esc(t('db.n.sub')) + '</p></div></div>' +
            '<section class="card" style="margin-bottom:1.5rem"><h2>' + esc(t('db.n.compose')) + '</h2>' +
            '<form id="announce-form" novalidate>' + audienceSelect('n-aud', data, true, 'all') +
            '<div id="n-student-wrap" hidden>' + studentSelect(data) + '</div>' +
            '<div class="field"><label for="n-subject">' + esc(t('db.n.subject')) + '</label><input id="n-subject" type="text" maxlength="120" required></div>' +
            '<div class="field"><label for="n-body">' + esc(t('db.n.message')) + '</label><textarea id="n-body" maxlength="1000" required></textarea></div>' +
            '<p class="field-error" id="n-err" role="alert"></p>' +
            '<div style="display:flex;align-items:center;justify-content:space-between;gap:1rem;flex-wrap:wrap"><span class="muted" id="n-count">' + esc(willSendText(data.students.length)) + '</span>' +
            '<button class="btn btn--primary" type="submit">' + esc(t('db.n.send')) + '</button></div></form></section>' +
            '<div class="two-col"><div><h2 style="font-size:1.2rem">' + esc(t('db.n.history')) + '</h2>' +
            '<div class="table-wrap"><table><thead><tr><th>' + esc(t('db.n.subject')) + '</th><th>' + esc(t('db.col.audience')) + '</th><th>' + esc(t('db.col.recips')) + '</th><th>' + esc(t('db.col.sent')) + '</th></tr></thead><tbody>' + annRows + '</tbody></table></div></div>' +
            '<div><h2 style="font-size:1.2rem">' + esc(t('db.n.log')) + '</h2>' +
            '<div class="table-wrap"><table><thead><tr><th>' + esc(t('db.col.subject')) + '</th><th>' + esc(t('db.col.sent')) + '</th></tr></thead><tbody>' + logRows + '</tbody></table></div></div></div>';
    }

    async function sendAnnouncement(form) {
        const g = function (id) { return form.querySelector('#' + id).value.trim(); };
        const err = form.querySelector('#n-err'), aud = g('n-aud'), sid = Number(g('f-student'));
        const subject = g('n-subject'), body = g('n-body');
        err.textContent = '';
        if (!subject || !body) { err.textContent = t('db.f.required'); return; }
        const list = recipientsFor(DATA, aud, sid);
        if (!list.length) { err.textContent = t('db.n.norecip'); return; }
        try {
            const res = await Api.sendAnnouncement({ audience: aud, studentId: aud === 'student' ? sid : null, subject: subject, body: body });
            App.toast(t('db.n.sent') + ' ' + res.count + ' ' + t('db.n.students'), 'ok');
            render();
        } catch (ex) { err.textContent = ex.message; }
    }

    function servicesView(data) {
        const list = data.services || [];
        const body = list.length ? list.map(function (d) {
            const other = App.lang() === 'ar' ? d.name : d.nameAr;
            const desc = App.lang() === 'ar' ? (d.descriptionAr || d.description) : d.description;
            return '<tr><td class="cell-name"><strong>' + esc(defName(d)) + '</strong><small>' + esc(other || '') + (d.isSystem ? (other ? ' · ' : '') + esc(t('db.svc.builtin')) : '') + (d.templateFileName ? ' · 📄 ' + esc(d.templateFileName) : '') + '</small></td>' +
                '<td>' + esc(desc ? shorten(desc, 80) : '—') + '</td>' +
                '<td>' + (d.amount ? App.money(d.amount) : esc(t('amount.none'))) + '</td>' +
                '<td><span class="badge ' + (d.isActive ? 'badge--completed' : 'badge--not_started') + '">' + esc(t(d.isActive ? 'db.svc.on' : 'db.svc.off')) + '</span></td>' +
                '<td>' + d.studentsStarted + '</td>' +
                '<td><div class="row-actions"><button class="btn btn--sm btn--ghost" data-svc-edit="' + d.id + '">' + esc(t('db.edit')) + '</button>' +
                (d.isSystem ? '' : '<button class="btn btn--sm btn--ghost" data-svc-del="' + d.id + '">' + esc(t('db.svc.delete')) + '</button>') + '</div></td></tr>';
        }).join('') : '<tr><td colspan="6" class="empty">' + esc(t('db.none')) + '</td></tr>';
        return '<div class="dash__head"><div><h1>' + esc(t('db.services')) + '</h1><p class="muted" style="margin:.35rem 0 0">' + esc(t('db.svc.sub')) + '</p></div>' +
            '<button class="btn btn--primary" id="add-service" type="button">' + esc(t('db.svc.add')) + '</button></div>' +
            '<div class="table-wrap"><table><thead><tr><th>' + esc(t('db.col.service')) + '</th><th>' + esc(t('db.svc.col.desc')) + '</th><th>' + esc(t('db.svc.col.fee')) + '</th><th>' + esc(t('db.col.status')) + '</th><th>' +
            esc(t('db.svc.started')) + '</th><th>' + esc(t('db.col.actions')) + '</th></tr></thead><tbody>' + body + '</tbody></table></div>';
    }

    function reports(data) {
        let T = 0, P = 0, U = 0;
        const body = data.students.map(function (s) {
            const f = s.feeTotals; T += f.total; P += f.paid; U += f.unpaid;
            return '<tr><td class="cell-name"><strong>' + esc(s.fullName) + '</strong><small>' + esc(s.studentNo) + '</small></td>' +
                '<td>' + esc(App.fmtDate(s.registeredAt)) + '</td><td>' + App.money(f.total) + '</td>' +
                '<td class="money-ok">' + App.money(f.paid) + '</td><td class="' + (f.unpaid ? 'money-bad' : 'money-ok') + '">' + App.money(f.unpaid) + '</td>' +
                '<td>' + esc(s.lastPaymentAt ? App.fmtDate(s.lastPaymentAt) : '—') + '</td>' +
                '<td><button class="btn btn--sm btn--ghost" data-view-student="' + s.id + '">' + esc(t('db.col.payments')) + '</button></td></tr>';
        }).join('');
        return '<div class="dash__head"><div><h1>' + esc(t('db.reports')) + '</h1><p class="muted" style="margin:.35rem 0 0">' + esc(t('db.pay.sub')) + '</p></div>' +
            '<button class="btn btn--ghost" id="export-csv" type="button">' + esc(t('db.export')) + '</button></div>' +
            '<div class="table-wrap"><table><thead><tr><th>' + esc(t('db.col.student')) + '</th><th>' + esc(t('db.col.registered')) + '</th><th>' + esc(t('db.col.total')) + '</th><th>' + esc(t('db.col.paidSince')) + '</th><th>' + esc(t('db.col.unpaid')) +
            '</th><th>' + esc(t('db.col.lastpay')) + '</th><th></th></tr></thead><tbody>' + body +
            '</tbody><tfoot><tr><td>' + esc(t('db.totals')) + '</td><td></td><td>' + App.money(T) + '</td><td class="money-ok">' + App.money(P) + '</td><td class="money-bad">' + App.money(U) + '</td><td></td><td></td></tr></tfoot></table></div>';
    }

    /* ---------- render ---------- */
    async function render(reload) {
        if (reload !== false) { try { await refresh(); } catch (e) { view.innerHTML = '<div class="card empty">' + esc(e.message) + '</div>'; return; } }
        const data = DATA;
        document.querySelectorAll('.side-btn').forEach(function (b) { b.setAttribute('aria-current', b.dataset.view === current); });
        const rc = document.getElementById('review-count'), n = pendingUploads(data).length;
        rc.textContent = n; rc.hidden = !n;
        App.fillIcons(document.querySelector('.sidebar'));
        view.innerHTML = { overview: overview, students: students, review: review, services: servicesView, meetings: meetings, notifications: notificationsView, reports: reports }[current](data);
    }
    function go(v) { current = v; location.hash = v; render(); }

    /* ---------- modals ---------- */
    /* The system serves one faculty with three departments (the API enforces the same list). */
    const FACULTY = 'Faculty of Computers & Information';
    const DEPARTMENTS = ['Information Systems', 'Computer Science', 'Information Technology'];
    function departmentSelect(id, val) {
        return '<div class="field"><label for="' + id + '">' + esc(t('pf.dept')) + '</label><select id="' + id + '" required>' +
            DEPARTMENTS.map(function (d) { return '<option value="' + esc(d) + '"' + (d === val ? ' selected' : '') + '>' + esc(d) + '</option>'; }).join('') +
            '</select></div>';
    }
    /* Enrollment / book / residency are charged per student. New students start from the amounts on the Services page. */
    function feeFields(s, edit) {
        const defs = DATA.services || [];
        return '<h3 style="margin:.25rem 0 .5rem">' + esc(t('db.f.fees')) + '</h3><div class="field-row" style="grid-template-columns:repeat(3,1fr)">' +
            ['enrollment', 'book', 'residency'].map(function (k) {
                const d = defs.find(function (x) { return x.key === k; });
                const v = edit ? s[k + 'Fee'] : (d ? d.amount : 0);
                return '<div class="field"><label for="s-fee-' + k + '">' + esc(d ? defName(d) : t('svc.' + k)) + '</label>' +
                    '<input id="s-fee-' + k + '" type="number" min="0" step="0.01" value="' + esc(String(v == null ? '' : v)) + '"></div>';
            }).join('') + '</div>';
    }
    function studentForm(s) {
        const edit = !!s; s = s || {};
        const m = App.modal(t(edit ? 'db.m.editStudent' : 'db.m.addStudent'),
            '<form id="student-form" novalidate>' +
            field('s-name', 'db.f.name', s.fullName, 'text', 'required') +
            '<div class="field-row">' + field('s-email', 'pf.email', s.email, 'email', 'required') + field('s-phone', 'pf.phone', s.phone, 'tel') + '</div>' +
            '<div class="field-row">' + field('s-nat', 'pf.nationality', s.nationality) + field('s-pass', 'pf.passport', s.passport, 'text', 'required') + '</div>' +
            '<div class="field-row">' + field('s-dob', 'pf.dob', s.dob, 'date', 'required') + field('s-fac', 'pf.faculty', FACULTY, 'text', 'readonly') + '</div>' +
            departmentSelect('s-prog', s.program) + feeFields(s, edit) +
            '<p class="field-error" id="s-err" role="alert"></p>' + foot() + '</form>');
        m.el.querySelector('#student-form').addEventListener('submit', async function (e) {
            e.preventDefault();
            const g = function (id) { return m.el.querySelector('#' + id).value.trim(); };
            const fee = function (id) { const v = g(id); return v === '' ? null : Number(v); };
            const f = { fullName: g('s-name'), email: g('s-email'), phone: g('s-phone'), nationality: g('s-nat'), passport: g('s-pass'), dob: g('s-dob'), faculty: g('s-fac'), program: g('s-prog'),
                enrollmentFee: fee('s-fee-enrollment'), bookFee: fee('s-fee-book'), residencyFee: fee('s-fee-residency') };
            const err = m.el.querySelector('#s-err');
            if (!f.fullName || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email)) { err.textContent = t('db.f.required'); return; }
            if (f.passport.length < 5 || String(f.dob).replace(/\D/g, '').length !== 8) { err.textContent = t('db.need'); return; }
            if ([f.enrollmentFee, f.bookFee, f.residencyFee].some(function (n) { return n != null && !(n >= 0); })) { err.textContent = t('db.f.required'); return; }
            try {
                if (edit) {
                    await Api.updateStudent(s.id, f);
                    m.close(); App.toast(t('db.toast.student'), 'ok'); render();
                } else {
                    const res = await Api.createStudent(f);
                    m.close(); render();
                    App.modal(t('db.m.created'),
                        '<p class="muted">' + esc(t('db.m.created.d2')) + '</p><div class="alert alert--info"><strong>' + esc(t('gate.id.label')) + ':</strong> <code dir="ltr">' + esc(res.student.passport) +
                        '</code><br><strong>' + esc(t('db.m.first')) + ':</strong> <code dir="ltr">' + esc(res.firstLoginPasscode) + '</code></div><div class="modal__foot"><button class="btn btn--primary" data-close>OK</button></div>');
                }
            } catch (ex) {
                err.textContent = ex.code === 'duplicate_student' ? t('db.dup') : ex.message;
            }
        });
    }

    function serviceForm(def) {
        const edit = !!def; def = def || { amount: 0, isActive: true, isSystem: false };
        const feeKey = ['enrollment', 'book', 'residency'].indexOf(def.key) >= 0;
        const m = App.modal(t(edit ? 'db.svc.edit' : 'db.svc.new'),
            '<form id="svc-form" novalidate>' +
            '<div class="field-row">' + field('sv-name', 'db.svc.name', def.name, 'text', 'required maxlength="120"') + field('sv-nameAr', 'db.svc.nameAr', def.nameAr, 'text', 'dir="rtl" maxlength="120"') + '</div>' +
            '<div class="field"><label for="sv-desc">' + esc(t('db.svc.desc')) + '</label><textarea id="sv-desc" maxlength="1000" style="min-height:70px">' + esc(def.description || '') + '</textarea></div>' +
            '<div class="field"><label for="sv-descAr">' + esc(t('db.svc.descAr')) + '</label><textarea id="sv-descAr" dir="rtl" maxlength="1000" style="min-height:70px">' + esc(def.descriptionAr || '') + '</textarea></div>' +
            '<div class="field-row">' + field('sv-amount', 'db.svc.amount', String(def.amount), 'number', 'min="0" step="0.01" required') +
            '<div class="field"><label for="sv-active">' + esc(t('db.svc.status')) + '</label><select id="sv-active">' +
            '<option value="1"' + (def.isActive ? ' selected' : '') + '>' + esc(t('db.svc.on')) + '</option><option value="0"' + (def.isActive ? '' : ' selected') + '>' + esc(t('db.svc.off')) + '</option></select></div></div>' +
            (feeKey ? '<label class="muted" style="display:flex;gap:.5rem;align-items:center;margin:0 0 .75rem"><input type="checkbox" id="sv-all"> ' + esc(t('db.svc.applyAll')) + '</label>' : '') +
            '<p class="muted" style="margin:0 0 .5rem;font-size:.88rem">' + esc(t(feeKey ? 'db.svc.hintFee' : 'db.svc.hint')) + '</p>' +
            templateBlock(def, edit) +
            '<p class="field-error" id="sv-err" role="alert"></p>' + foot() + '</form>');
        m.el.querySelector('#svc-form').addEventListener('submit', async function (e) {
            e.preventDefault();
            const g = function (id) { return m.el.querySelector('#' + id).value.trim(); };
            const err = m.el.querySelector('#sv-err');
            const amount = g('sv-amount');
            if (!g('sv-name') || amount === '' || !(Number(amount) >= 0)) { err.textContent = t('db.f.required'); return; }
            const all = m.el.querySelector('#sv-all');
            const body = { name: g('sv-name'), nameAr: g('sv-nameAr'), description: g('sv-desc'), descriptionAr: g('sv-descAr'),
                amount: Number(amount), isActive: g('sv-active') === '1', applyToAll: !!(all && all.checked) };
            try {
                if (edit) await Api.updateService(def.id, body); else await Api.createService(body);
                m.close(); App.toast(t(edit ? 'db.svc.saved' : 'db.svc.created'), 'ok'); render();
            } catch (ex) { err.textContent = ex.code === 'duplicate_service' ? t('db.svc.dup') : ex.message; }
        });
        if (edit) wireTemplate(m, def);
    }

    /* ----- Word (.docx) print format of a service ----- */
    const TPL_KEYS = ['student_name', 'amount', 'amount_words_ar', 'currency', 'student_no', 'passport', 'nationality', 'faculty', 'program', 'email', 'date_of_birth', 'service_name', 'service_name_ar', 'date', 'academic_year'];

    function templateInfo(def) {
        return def.templateFileName
            ? '<strong dir="ltr">📄 ' + esc(def.templateFileName) + '</strong> <span class="muted">· ' + esc(App.fmtDate(def.templateUploadedAt)) + '</span>'
            : '<span class="muted">' + esc(t('db.svc.tpl.none')) + '</span>';
    }
    function templateButtons(def) {
        return '<button type="button" class="btn btn--sm btn--primary" data-tpl="pick">' + esc(t(def.templateFileName ? 'db.svc.tpl.replace' : 'db.svc.tpl.upload')) + '</button>' +
            (def.templateFileName ? ' <button type="button" class="btn btn--sm btn--ghost" data-tpl="download">' + esc(t('db.svc.tpl.download')) + '</button>' +
                ' <button type="button" class="btn btn--sm btn--ghost" data-tpl="sample">' + esc(t('db.svc.tpl.sample')) + '</button>' +
                ' <button type="button" class="btn btn--sm btn--ghost" data-tpl="remove">' + esc(t('db.svc.tpl.remove')) + '</button>' : '');
    }
    function templateBlock(def, edit) {
        const keys = TPL_KEYS.map(function (k) { return '<code dir="ltr">{{' + k + '}}</code>'; }).join(' ');
        return '<div class="field" id="sv-tpl" style="margin-top:.75rem"><label>' + esc(t('db.svc.tpl')) + '</label>' +
            (edit ? '<div id="sv-tpl-info" style="margin:.25rem 0 .5rem">' + templateInfo(def) + '</div>' +
                '<div id="sv-tpl-btns" class="row-actions" style="margin-bottom:.5rem">' + templateButtons(def) + '</div>' +
                '<input type="file" id="sv-tpl-file" accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document" hidden>'
                : '<div class="muted" style="margin:.25rem 0 .5rem">' + esc(t('db.svc.tpl.save1st')) + '</div>') +
            '<p class="muted" style="margin:0;font-size:.85rem">' + esc(t('db.svc.tpl.hint')) + '<br>' + keys + '</p></div>';
    }
    function wireTemplate(m, def) {
        const box = m.el.querySelector('#sv-tpl'), fileIn = m.el.querySelector('#sv-tpl-file'), err = m.el.querySelector('#sv-err');
        function paint() {
            m.el.querySelector('#sv-tpl-info').innerHTML = templateInfo(def);
            m.el.querySelector('#sv-tpl-btns').innerHTML = templateButtons(def);
        }
        fileIn.addEventListener('change', async function () {
            const f = fileIn.files[0]; fileIn.value = ''; if (!f) return;
            err.textContent = '';
            if (!/\.docx$/i.test(f.name) || f.size > 5 * 1024 * 1024) { err.textContent = t('db.svc.tpl.bad'); return; }
            try {
                const r = await Api.uploadTemplate(def.id, f);
                def.templateFileName = r.service.templateFileName; def.templateUploadedAt = r.service.templateUploadedAt;
                paint();
                App.toast(t('db.svc.tpl.ok'), 'ok');
                if (!r.found.length) err.textContent = t('db.svc.tpl.noph');
                else if (r.unknown.length) err.textContent = t('db.svc.tpl.unknown') + ' ' + r.unknown.map(function (k) { return '{{' + k + '}}'; }).join(' ');
                render();
            } catch (ex) { err.textContent = (ex.errors && ex.errors.file && ex.errors.file[0]) || ex.message; }
        });
        box.addEventListener('click', async function (e) {
            const b = e.target.closest('[data-tpl]'); if (!b) return;
            err.textContent = '';
            try {
                if (b.dataset.tpl === 'pick') fileIn.click();
                else if (b.dataset.tpl === 'download') App.saveBlob(await Api.templateFile(def.id), def.templateFileName || 'format.docx');
                else if (b.dataset.tpl === 'sample') App.saveBlob(await Api.templateSample(def.id), (def.key || 'service') + '-sample.docx');
                else if (b.dataset.tpl === 'remove') {
                    await Api.deleteTemplate(def.id);
                    def.templateFileName = null; def.templateUploadedAt = null;
                    paint(); App.toast(t('db.svc.tpl.removed'), 'ok'); render();
                }
            } catch (ex) { err.textContent = ex.message; }
        });
    }

    function deleteService(id) {
        const d = (DATA.services || []).find(function (x) { return x.id === id; });
        if (!d) return;
        const m = App.modal(t('db.svc.delete'),
            '<p>' + esc(t('db.svc.deleteAsk')) + ' <strong>' + esc(defName(d)) + '</strong>?</p><p class="field-error" id="sd-err" role="alert"></p>' +
            '<div class="modal__foot"><button type="button" class="btn btn--ghost" data-close>' + esc(t('cancel')) + '</button><button type="button" class="btn btn--danger" id="sd-ok">' + esc(t('db.svc.delete')) + '</button></div>');
        m.el.querySelector('#sd-ok').addEventListener('click', async function () {
            try { await Api.deleteService(id); m.close(); App.toast(t('db.svc.deleted'), 'ok'); render(); }
            catch (ex) { m.el.querySelector('#sd-err').textContent = ex.message; }
        });
    }

    function feeForm(studentId) {
        const data = DATA;
        const m = App.modal(t('db.m.fee'),
            '<form id="fee-form" novalidate>' + studentSelect(data, studentId) + field('f-title', 'db.f.title', '', 'text', 'required') +
            '<div class="field-row">' + field('f-amount', 'db.f.amount', '', 'number', 'min="1" step="1" required') + field('f-due', 'db.f.date', App.addDays(14), 'date') + '</div>' +
            '<p class="field-error" id="f-err" role="alert"></p>' + foot() + '</form>');
        m.el.querySelector('#fee-form').addEventListener('submit', async function (e) {
            e.preventDefault();
            const title = m.el.querySelector('#f-title').value.trim();
            const amount = Number(m.el.querySelector('#f-amount').value);
            const sid = Number(m.el.querySelector('#f-student').value);
            if (!title || !(amount > 0)) { m.el.querySelector('#f-err').textContent = t('db.f.required'); return; }
            try {
                await Api.addFee(sid, title, amount, m.el.querySelector('#f-due').value);
                m.close(); render();
            } catch (ex) { m.el.querySelector('#f-err').textContent = ex.message; }
        });
    }

    function meetingForm(studentId, aud) {
        const data = DATA;
        aud = aud || 'student';
        const m = App.modal(aud === 'student' ? t('db.m.meet') : t('db.m.group'),
            '<form id="meet-form" novalidate>' + audienceSelect('m-aud', data, true, aud) +
            '<div id="m-student-wrap"' + (aud === 'student' ? '' : ' hidden') + '>' + studentSelect(data, studentId) + '</div>' +
            '<div class="field-row">' + field('m-date', 'db.f.date', App.addDays(2), 'date', 'required') + field('m-time', 'db.f.time', '10:00', 'time', 'required') + '</div>' +
            field('m-place', 'db.f.place', 'Student Affairs Office', 'text', 'required') +
            '<div class="field"><label for="m-note">' + esc(t('db.f.note')) + '</label><textarea id="m-note" style="min-height:80px"></textarea></div>' +
            '<p class="field-error" id="m-err" role="alert"></p>' +
            '<p class="muted" id="m-count" style="margin:0 0 .5rem"></p>' + foot() + '</form>');
        const audEl = m.el.querySelector('#m-aud'), wrap = m.el.querySelector('#m-student-wrap'), count = m.el.querySelector('#m-count');
        function sync() {
            const a = audEl.value;
            wrap.hidden = a !== 'student';
            count.textContent = a === 'student' ? '' : willSendText(recipientsFor(DATA, a).length);
        }
        audEl.addEventListener('change', sync); sync();
        m.el.querySelector('#meet-form').addEventListener('submit', async function (e) {
            e.preventDefault();
            const g = function (id) { return m.el.querySelector('#' + id).value.trim(); };
            if (!g('m-date') || !g('m-time') || !g('m-place')) { m.el.querySelector('#m-err').textContent = t('db.f.required'); return; }
            const a = g('m-aud');
            if (a !== 'student' && !recipientsFor(DATA, a).length) { m.el.querySelector('#m-err').textContent = t('db.n.norecip'); return; }
            try {
                const res = await Api.scheduleMeeting({ audience: a, studentId: a === 'student' ? Number(g('f-student')) : null, date: g('m-date'), time: g('m-time'), place: g('m-place'), note: g('m-note') });
                if (a !== 'student') App.toast(t('db.n.sent') + ' ' + res.recipients + ' ' + t('db.n.students'), 'ok');
                m.close(); render();
            } catch (ex) { m.el.querySelector('#m-err').textContent = ex.message; }
        });
    }

    function rejectForm(uploadId) {
        const m = App.modal(t('db.m.reject'),
            '<form id="rej-form"><div class="field"><label for="r-reason">' + esc(t('db.f.reason')) + '</label><textarea id="r-reason" required></textarea></div>' + foot('db.reject') + '</form>');
        m.el.querySelector('#rej-form').addEventListener('submit', function (e) {
            e.preventDefault();
            decide(uploadId, 'rejected', m.el.querySelector('#r-reason').value.trim());
            m.close();
        });
    }

    async function decide(uploadId, status, note) {
        try { await Api.decide(uploadId, status === 'approved', note || ''); }
        catch (ex) { App.toast(ex.message, 'bad'); }
        render();
    }

    /* Student card: details, how much they paid since they were registered (with every payment), and their services. */
    async function studentDetails(id) {
        let det, pay;
        try { const r = await Promise.all([Api.studentDetails(id), Api.studentPayments(id)]); det = r[0]; pay = r[1]; }
        catch (ex) { App.toast(ex.message, 'bad'); return; }
        const s = det.student, tot = pay.totals;
        const rows = det.services.map(function (r) {
            return '<div class="svc-item"><div class="svc-item__name"><strong>' + esc(svcName(r.key, r.label, r.labelAr)) + '</strong><small>' + esc(r.amount ? App.money(r.amount) : t('amount.none')) + '</small></div>' + App.badge(r.status) + '</div>';
        }).join('');
        const stat = function (label, value, cls) {
            return '<div class="stat' + (cls ? ' ' + cls : '') + '"><div class="stat__label">' + esc(label) + '</div><div class="stat__value" style="font-size:1.35rem">' + value + '</div></div>';
        };
        const payName = function (p) {
            const d = (DATA.services || []).find(function (x) { return x.key === p.serviceKey; });
            return d ? defName(d) : p.label;
        };
        const history = pay.payments.length
            ? '<div class="table-wrap"><table><thead><tr><th>' + esc(t('db.col.date')) + '</th><th>' + esc(t('db.col.service')) + '</th><th>' + esc(t('db.f.amount')) + '</th><th></th></tr></thead><tbody>' +
              pay.payments.map(function (p) {
                  return '<tr><td>' + esc(App.fmtDate(p.paidAt)) + '</td><td>' + esc(payName(p)) + '</td><td class="money-ok">' + App.money(p.amount) + '</td><td>' +
                      (p.documentId ? '<button type="button" class="btn btn--sm btn--ghost" data-receipt="' + p.documentId + '" data-name="' + esc(payName(p)) + '">' + esc(t('db.pay.receipt')) + '</button>' : '') + '</td></tr>';
              }).join('') +
              '</tbody><tfoot><tr><td colspan="2">' + esc(t('db.pay.total')) + '</td><td class="money-ok">' + App.money(tot.paid) + '</td><td></td></tr></tfoot></table></div>'
            : '<div class="card empty">' + esc(t('db.pay.none')) + '</div>';
        const m = App.modal(s.fullName,
            '<dl class="info-list" style="margin-bottom:1rem">' +
            [['pf.studentNo', s.studentNo], ['pf.nationality', s.nationality], ['pf.passport', s.passport], ['pf.dob', App.fmtDate(s.dob)], ['pf.faculty', s.faculty], ['pf.program', s.program], ['pf.email', s.email], ['pf.phone', s.phone]]
                .map(function (x) { return '<div><dt>' + esc(t(x[0])) + '</dt><dd>' + esc(x[1] || '—') + '</dd></div>'; }).join('') + '</dl>' +
            '<div class="stats" style="margin-bottom:1rem">' + stat(t('db.pay.registered'), esc(App.fmtDate(pay.registeredAt))) +
            stat(t('db.pay.total'), App.money(tot.paid), 'stat--paid') + stat(t('db.pay.unpaid'), App.money(tot.unpaid)) + '</div>' +
            '<h3>' + esc(t('db.pay.history')) + '</h3>' + history +
            '<h3 style="margin-top:1.25rem">' + esc(t('pf.services')) + '</h3>' + rows);
        m.el.classList.add('modal--wide');
        m.el.addEventListener('click', function (ev) {
            const b = ev.target.closest('[data-receipt]');
            if (b) App.previewUpload({ id: Number(b.dataset.receipt), fileName: b.dataset.name || 'receipt' }, b.dataset.name || t('db.pay.receipt'));
        });
    }

    /* ---------- CSV ---------- */
    function download(name, text) {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob(['﻿' + text], { type: 'text/csv;charset=utf-8' }));
        a.download = name; document.body.appendChild(a); a.click(); a.remove();
    }
    function csvCell(v) { return '"' + String(v).replace(/"/g, '""') + '"'; }

    async function exportReport() {
        let rep;
        try { rep = await Api.feeReport(); } catch (ex) { App.toast(ex.message, 'bad'); return; }
        const day = function (v) { return v ? String(v).slice(0, 10) : ''; };
        const lines = [['Student no', 'Name', 'Registered on', 'Total (USD)', 'Paid since registration (USD)', 'Unpaid (USD)', 'Payments', 'Last payment'].map(csvCell).join(',')];
        rep.items.forEach(function (f) { lines.push([f.studentNo, f.fullName, day(f.registeredAt), f.total, f.paid, f.unpaid, f.paymentsCount, day(f.lastPaymentAt)].map(csvCell).join(',')); });
        download('fees-report.csv', lines.join('\r\n'));
    }

    csvInput.addEventListener('change', function () {
        const file = csvInput.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = async function () {
            const rows = [];
            String(reader.result).replace(/^\uFEFF/, '').split(/\r?\n/).forEach(function (line) {
                const c = line.split(',').map(function (x) { return x.trim().replace(/^"|"$/g, ''); });
                if (c.length < 6 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c[1])) return;   // skips header and invalid rows
                const digits = c[5].replace(/\D/g, '');
                if (c[4].length < 5 || digits.length !== 8) return;                        // needs passport + DOB
                rows.push({ fullName: c[0], email: c[1], phone: c[2], nationality: c[3], passport: c[4], dob: digits.slice(0, 4) + '-' + digits.slice(4, 6) + '-' + digits.slice(6, 8), faculty: c[6] || '', program: c[7] || '' });
            });
            if (!rows.length) { App.toast(t('db.toast.importBad'), 'bad'); return; }
            try {
                const res = await Api.importStudents(rows);
                if (res.created) { App.toast(res.created + ' ' + t('db.toast.import'), 'ok'); render(); } else App.toast(t('db.toast.importBad'), 'bad');
            } catch (ex) { App.toast(ex.message, 'bad'); }
        };
        reader.readAsText(file);
        csvInput.value = '';
    });

    /* ---------- events (delegated) ---------- */
    document.querySelector('.sidebar').addEventListener('click', function (e) {
        const b = e.target.closest('[data-view]'); if (b) go(b.dataset.view);
    });

    view.addEventListener('click', function (e) {
        const el = e.target.closest('button'); if (!el) return;
        const ds = el.dataset;
        if (el.id === 'add-student') studentForm();
        else if (el.id === 'import-btn') csvInput.click();
        else if (el.id === 'new-meeting') meetingForm();
        else if (el.id === 'new-group-meeting') meetingForm(null, 'all');
        else if (el.id === 'export-csv') exportReport();
        else if (el.id === 'add-service') serviceForm();
        else if (ds.svcEdit) serviceForm((DATA.services || []).find(function (x) { return x.id === Number(ds.svcEdit); }));
        else if (ds.svcDel) deleteService(Number(ds.svcDel));
        else if (ds.edit) studentForm(studentById(DATA, Number(ds.edit)));
        else if (ds.fee) feeForm(Number(ds.fee));
        else if (ds.meet) meetingForm(Number(ds.meet));
        else if (ds.viewStudent) studentDetails(Number(ds.viewStudent));
        else if (ds.file) {
            const dd = DATA, up = dd.uploads.find(function (x) { return x.id === Number(ds.file); });
            if (up) {
                const st = studentById(dd, up.studentId);
                const m = App.previewUpload(up, (st ? st.fullName + ' — ' : '') + serviceLabel(dd, up),
                    up.status === 'pending' ? '<div class="modal__foot"><button class="btn btn--ghost" data-reject-modal="' + up.id + '">' + esc(t('db.reject')) + '</button><button class="btn btn--ok" data-approve-modal="' + up.id + '">' + esc(t('db.approve')) + '</button></div>' : '');
                m.el.addEventListener('click', function (ev) {
                    const a = ev.target.closest('[data-approve-modal]'), r = ev.target.closest('[data-reject-modal]');
                    if (a) { m.close(); decide(Number(a.dataset.approveModal), 'approved', ''); }
                    else if (r) { m.close(); rejectForm(Number(r.dataset.rejectModal)); }
                });
            }
        }
        else if (ds.approve) decide(Number(ds.approve), 'approved', '');
        else if (ds.reject) rejectForm(Number(ds.reject));
    });

    view.addEventListener('input', function (e) {
        if (e.target.id === 'student-search') { query = e.target.value; document.getElementById('student-rows').innerHTML = studentRowsHtml(DATA); }
    });
    view.addEventListener('submit', function (e) {
        if (e.target.id === 'announce-form') { e.preventDefault(); sendAnnouncement(e.target); }
    });
    view.addEventListener('change', function (e) {
        if (e.target.id === 'n-aud') {
            const a = e.target.value, form = e.target.form;
            form.querySelector('#n-student-wrap').hidden = a !== 'student';
            form.querySelector('#n-count').textContent = a === 'student' ? '' : willSendText(recipientsFor(DATA, a).length);
        }
        if (e.target.id === 'student-filter') { studentFilter = e.target.value; document.getElementById('student-rows').innerHTML = studentRowsHtml(DATA); }
        if (e.target.id === 'review-filter') { reviewFilter = e.target.value; render(); }
    });

    window.addEventListener('hashchange', function () {
        const h = location.hash.slice(1);
        if (VIEWS.indexOf(h) >= 0 && h !== current) { current = h; render(); }
    });
    document.addEventListener('langchange', function () { render(false); });
    render();
})();
