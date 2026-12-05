/*
 * api-client.js - drop-in replacement for the "4. Mock database" + "5. Authentication" sections of js/app.js.
 * Load it BEFORE app.js on every page:  <script src="js/api-client.js"></script>
 * Every method is async and returns the JSON from the backend (see API.md). Errors are thrown as ApiError.
 */
(function (global) {
  'use strict';
  // 1) BASE URL - change this one line (or set window.ISUS_API_BASE before loading this file).
  const BASE = (global.ISUS_API_BASE || 'http://localhost:5000').replace(/\/$/, '');
  const TOKEN_KEY = 'isus_token', SESSION_KEY = 'isus_session';   // sessionStorage (cleared when the tab closes)

  function ApiError(status, body) {
    this.status = status;
    this.code = (body && body.code) || 'error';
    this.message = (body && body.message) || 'Request failed';
    this.errors = (body && body.errors) || null;      // { field: [messages] } for validation errors
  }
  ApiError.prototype = Object.create(Error.prototype);

  const store = {
    get(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { sessionStorage.setItem(k, v); } catch (e) { /* ignore */ } },
    del(k) { try { sessionStorage.removeItem(k); } catch (e) { /* ignore */ } }
  };
  const token = () => store.get(TOKEN_KEY);
  function session() { try { return JSON.parse(store.get(SESSION_KEY)); } catch (e) { return null; } }

  function expire() {
    const s = session();
    store.del(TOKEN_KEY); store.del(SESSION_KEY);
    location.href = (s && s.role === 'staff' ? 'staff-login.html' : 'login.html') + '?expired=1';
  }

  async function request(method, path, opts) {
    opts = opts || {};
    const headers = { 'Accept': 'application/json' };
    const t = token();
    if (t && opts.auth !== false) headers['Authorization'] = 'Bearer ' + t;          // 2) how the JWT is sent
    let body;
    if (opts.form) body = opts.form;                                                  // FormData: browser sets the multipart boundary
    else if (opts.json !== undefined) { headers['Content-Type'] = 'application/json'; body = JSON.stringify(opts.json); }
    let res;
    try { res = await fetch(BASE + path, { method: method, headers: headers, body: body }); }
    catch (e) { throw new ApiError(0, { code: 'network', message: 'Cannot reach the server.' }); }
    if (opts.blob && res.ok) return res.blob();
    let data = null;
    if (res.status !== 204) { try { data = await res.json(); } catch (e) { data = null; } }
    if (!res.ok) {
      if (res.status === 401 && t && opts.auth !== false) expire();                   // token missing/expired -> sign in again
      throw new ApiError(res.status, data);
    }
    return data;
  }
  const get = (p, o) => request('GET', p, o), post = (p, json, o) => request('POST', p, Object.assign({ json: json }, o));

  async function login(role, identifier, password) {
    // 3) separate entry points per role
    const r = await post('/api/' + role + '/auth/login', { identifier: identifier, password: password }, { auth: false });
    store.set(TOKEN_KEY, r.token);
    store.set(SESSION_KEY, JSON.stringify({ role: r.user.role, id: r.user.id, name: r.user.fullName, last: Date.now() }));
    return r.user;
  }

  global.Api = {
    ApiError: ApiError, session: session, isSignedIn: () => !!token(),
    logout() { store.del(TOKEN_KEY); store.del(SESSION_KEY); },

    /* ---- public ---- */
    studentLogin: (id, pw) => login('student', id, pw),
    staffLogin: (id, pw) => login('staff', id, pw),
    forgot: (role, identifier, email) => post('/api/' + role + '/auth/forgot-password', { identifier: identifier, email: email }, { auth: false }),
    checkReset: (tokenValue) => post('/api/auth/reset-password/validate', { token: tokenValue }, { auth: false }),   // -> { valid, role }
    completeReset: (tokenValue, pw, confirm) => post('/api/auth/reset-password', { token: tokenValue, newPassword: pw, confirmPassword: confirm }, { auth: false }),
    sendContact: (v) => post('/api/contact', v, { auth: false }),

    /* ---- student ---- */
    me: () => get('/api/student/me'),
    services: () => get('/api/student/services'),                                   // { services[], progress, fees }
    upload(serviceKey, feeId, file) {
      const f = new FormData(); f.append('serviceKey', serviceKey); if (feeId) f.append('feeId', feeId); f.append('file', file);
      return request('POST', '/api/student/documents', { form: f });
    },
    myFile: (docId) => request('GET', '/api/student/documents/' + docId + '/file', { blob: true }),
    notifications: () => get('/api/student/notifications'),                          // { unread, items[] }
    markAllRead: () => post('/api/student/notifications/read-all'),
    changePassword: (role, cur, nw, conf) => post('/api/' + role + '/password', { currentPassword: cur, newPassword: nw, confirmPassword: conf }),

    /* ---- staff ---- */
    staffMe: () => get('/api/staff/me'),
    students: (search) => get('/api/staff/students' + (search ? '?search=' + encodeURIComponent(search) : '')),
    studentDetails: (id) => get('/api/staff/students/' + id),
    createStudent: (v) => post('/api/staff/students', v),
    importStudents: (rows) => post('/api/staff/students/bulk', rows),
    updateStudent: (id, v) => request('PUT', '/api/staff/students/' + id, { json: v }),
    addFee: (id, name, amount, due) => post('/api/staff/students/' + id + '/fees', { name: name, amount: amount, due: due || null }),
    documents: (status) => get('/api/staff/documents?status=' + (status || 'pending')),
    staffFile: (docId) => request('GET', '/api/staff/documents/' + docId + '/file', { blob: true }),
    decide: (docId, approve, note) => post('/api/staff/documents/' + docId + '/decision', { approve: approve, note: note || '' }),
    meetings: () => get('/api/staff/meetings'),
    scheduleMeeting: (v) => post('/api/staff/meetings', v),                          // { audience, studentId, date, time, place, note }
    announcements: () => get('/api/staff/announcements'),
    sendAnnouncement: (v) => post('/api/staff/announcements', v),
    emailLog: (limit) => get('/api/staff/notifications/log?limit=' + (limit || 8)),
    feeReport: () => get('/api/staff/reports/fees'),
    studentPayments: (id) => get('/api/staff/students/' + id + '/payments'),          // { student, registeredAt, totals, payments[], outstanding[] }
    staffServices: () => get('/api/staff/services'),
    createService: (v) => post('/api/staff/services', v),
    updateService: (id, v) => request('PUT', '/api/staff/services/' + id, { json: v }),
    deleteService: (id) => request('DELETE', '/api/staff/services/' + id),
    /* Word (.docx) print format of a service */
    uploadTemplate(id, file) { const f = new FormData(); f.append('file', file); return request('POST', '/api/staff/services/' + id + '/template', { form: f }); },   // -> { service, found[], unknown[] }
    deleteTemplate: (id) => request('DELETE', '/api/staff/services/' + id + '/template'),
    templateFile: (id) => request('GET', '/api/staff/services/' + id + '/template', { blob: true }),
    templateSample: (id) => request('GET', '/api/staff/services/' + id + '/template/sample', { blob: true }),
    paper: (serviceKey) => request('GET', '/api/student/services/' + encodeURIComponent(serviceKey) + '/paper', { blob: true })   // filled .docx (the page shows it and opens the print dialog); 404 no_template when staff uploaded none
  };
})(window);
