/* Student notifications: every email Student Affairs sent about documents, fees and meetings. */
(function () {
  'use strict';
  const user = App.requireAuth('student');
  if (!user) return;
  const root = document.getElementById('notif-root');
  const t = App.t, esc = App.esc;
  let seen = App.lastSeen(user);          // what was already read when the page opened

  function render() {
    const list = App.notificationsOf(user);
    const unread = list.filter(function (n) { return n.id > seen; }).length;
    root.innerHTML =
      '<div class="page-head"><div><h1>' + esc(t('nt.title')) + '</h1><p class="muted">' + esc(t('nt.sub')) + '</p></div>' +
      (unread ? '<button class="btn btn--sm" id="mark-all" type="button">' + esc(t('nt.markall')) + ' (' + unread + ')</button>' : '') + '</div>' +
      (list.length
        ? '<ul class="notif-list">' + list.map(function (n) {
            const isNew = n.id > seen;
            return '<li class="notif' + (isNew ? ' notif--new' : '') + '"><div class="notif__top"><strong>' + esc(n.subject) + '</strong>' +
              (isNew ? '<span class="badge badge--pending">' + esc(t('nt.new')) + '</span>' : '') + '</div>' +
              (n.body ? '<p>' + esc(n.body) + '</p>' : '') + '<time>' + esc(App.fmtDateTime(n.time)) + '</time></li>';
          }).join('') + '</ul>'
        : '<div class="card"><p class="muted" style="margin:0">' + esc(t('nt.empty')) + '</p></div>');
    const b = document.getElementById('mark-all');
    if (b) b.addEventListener('click', function () { App.markAllRead(user); seen = App.lastSeen(user); render(); App.renderHeader(); });
  }
  render();
  document.addEventListener('langchange', render);
})();
