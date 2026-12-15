'use strict';
/* Màn "Hôm nay": gom mọi việc cần xử lý của tất cả công trình đang làm vào một chỗ, mở app là thấy. */

const WD = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];

function todayData() {
  const td = today(), soon = addDays(td, 3), crew = isCrew(), sup = isSup();
  const live = S.projects.filter(p => !isArchived(p));
  const P = id => S.projects.find(p => p.id === id) || {};
  const tasks = live.flatMap(p => tasksOf(p.id));
  const d = {
    late: tasks.filter(t => taskState(t, td) === 'late').sort((a, b) => taskEnd(a).localeCompare(taskEnd(b))),
    dueToday: tasks.filter(t => !t.done && taskEnd(t) === td),
    startToday: tasks.filter(t => !t.done && t.start === td && taskEnd(t) !== td),
    soon: tasks.filter(t => !t.done && t.start > td && t.start <= soon).sort((a, b) => a.start.localeCompare(b.start)),
    acc: crew && !sup ? [] : live.flatMap(p => accWaiting(p.id)),
    pay: crew ? [] : S.projects.flatMap(p => [
      ...dueStages(p.id).map(s => ({ pid: p.id, text: `${s.cap} (${fmt(s.pct)}%) ${s.title || ''}`, amount: s.amount })),
      ...changeSummary(p.id).unpaid.map(c => ({ pid: p.id, text: `Phát sinh ${c.no} ${c.title || ''}`, amount: changeTotal(c) })),
    ]),
    changes: crew ? [] : (S.changes || []).filter(c => c.status === 'sent' && live.some(p => p.id === c.projectId)),
    mats: crew ? [] : (S.materials || []).filter(m => m.status === 'waiting' && live.some(p => p.id === m.projectId)),
    noLog: live.filter(p => p.status === 'active' && !S.logs.some(l => l.projectId === p.id && l.date === td)),
    accounts: window.Sync && Sync.pendingCount ? Sync.pendingCount() : 0,
    P, td,
  };
  d.urgent = d.late.length + d.dueToday.length + d.acc.length + d.pay.length + d.accounts;
  return d;
}
// Số trên thanh điều hướng: việc gấp (trễ, đến hạn hôm nay, chờ nghiệm thu, đến hạn thu, tài khoản chờ duyệt)
function todayCount() { try { return todayData().urgent; } catch (e) { return 0; } }

VIEWS.today = function () {
  if (!S.projects.length) return empty('☀️', 'Chưa có công trình', isCrew() ? 'Khi được giao công trình, việc cần làm mỗi ngày sẽ hiện ở đây.' : 'Tạo dự án và lập tiến độ — việc cần làm mỗi ngày sẽ hiện ở đây.',
    isCrew() ? '' : '<button class="btn primary" data-act="tab" data-id="projects">Đến trang Dự án</button>');
  const d = todayData(), dt = toDate(d.td);
  const pn = pid => esc(d.P(pid).name || '');
  const task = (t, extra) => `<div class="td-item tap" data-act="openProgress" data-id="${t.projectId}"><div class="grow" style="min-width:0"><div class="clip">${esc(t.name)}</div><div class="small muted clip">${pn(t.projectId)} · ${esc(t.group)}</div></div>${extra}</div>`;
  const sec = (icon, title, n, body, cls = '') => (n ? `<div class="card td-sec${cls ? ' td-' + cls : ''}"><div class="row between"><b>${icon} ${title}</b><span class="badge ${cls === 'bad' ? 'red' : cls === 'warn' ? 'orange' : ''}">${n}</span></div>${body}</div>` : '');
  const more = (list, max, fn) => list.slice(0, max).map(fn).join('') + (list.length > max ? `<div class="small muted mt">… và ${list.length - max} mục khác</div>` : '');
  // Cai thợ / chế độ đơn giản: nút to "Báo cáo hôm nay" cho từng công trình
  const live = S.projects.filter(p => !isArchived(p));
  const cta = typeof isSimple === 'function' && isSimple() ? live.map(p => {
    const lg = myTodayLog(p.id);
    return lg ? `<button type="button" class="sr-cta done" data-act="simpleReport" data-id="${p.id}">✅ Đã báo cáo lúc ${new Date(lg.simple.at).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}<small>${esc(p.name)} · bấm để sửa</small></button>`
      : `<button type="button" class="sr-cta" data-act="simpleReport" data-id="${p.id}">📝 BÁO CÁO HÔM NAY<small>${esc(p.name)}</small></button>`;
  }).join('') : '';
  let h = cta + `<div class="td-head"><div class="td-date">${WD[dt.getDay()]}, ${fdate(d.td)}</div><div class="small muted">${d.urgent ? `${d.urgent} việc cần xử lý` : 'Không có việc gấp'} · ${S.projects.filter(p => !isArchived(p)).length} công trình đang làm</div></div>`;
  h += `<div class="td-grid">`;
  h += sec('⚠️', 'Trễ tiến độ', d.late.length, more(d.late, 6, t => task(t, `<span class="badge red">Trễ ${diffDays(d.td, taskEnd(t))} ngày</span>`)), 'bad');
  h += sec('📅', 'Hạn hôm nay', d.dueToday.length + d.startToday.length,
    d.dueToday.map(t => task(t, '<span class="badge orange">Hạn hôm nay</span>')).join('') + d.startToday.map(t => task(t, '<span class="badge blue">Bắt đầu</span>')).join(''), 'warn');
  h += sec('📋', 'Chờ nghiệm thu', d.acc.length, more(d.acc, 6, t => task(t, ACC_BADGE(t))), 'warn');
  h += sec('💰', 'Đến hạn thu tiền', d.pay.length, more(d.pay, 6, r => `<div class="td-item tap" data-act="openProgress" data-id="${r.pid}"><div class="grow" style="min-width:0"><div class="clip">${esc(r.text)}</div><div class="small muted clip">${pn(r.pid)}</div></div><b class="num">${short(r.amount)}</b></div>`), 'warn');
  h += sec('🔔', 'Tài khoản chờ duyệt', d.accounts, `<div class="td-item tap" data-act="tab" data-id="settings"><div class="grow">${d.accounts} người xin quyền truy cập</div><span class="linkbtn">Duyệt →</span></div>`, 'warn');
  h += sec('🎨', 'Vật liệu chờ chủ nhà chốt', d.mats.length, more(d.mats, 6, m => `<div class="td-item tap" data-act="openProgress" data-id="${m.projectId}"><div class="grow" style="min-width:0"><div class="clip">${esc(m.name)}</div><div class="small muted clip">${pn(m.projectId)} · ${esc(m.area || '')}${typeof matDueText === 'function' ? esc(matDueText(m)) : ''}</div></div></div>`));
  h += sec('➕', 'Phát sinh chờ chủ nhà duyệt', d.changes.length, more(d.changes, 6, c => `<div class="td-item tap" data-act="openProgress" data-id="${c.projectId}"><div class="grow" style="min-width:0"><div class="clip">${esc(c.no)} · ${esc(c.title || '')}</div><div class="small muted clip">${pn(c.projectId)}</div></div><b class="num">${short(changeTotal(c))}</b></div>`));
  h += sec('🔜', '3 ngày tới', d.soon.length, more(d.soon, 8, t => task(t, `<span class="small muted">${ddmm(t.start)}</span>`)));
  h += sec('📝', 'Chưa ghi nhật ký hôm nay', d.noLog.length, d.noLog.map(p => `<div class="td-item tap" data-act="todayLog" data-id="${p.id}"><div class="grow clip">${esc(p.name)}</div><span class="linkbtn">+ Ghi nhật ký</span></div>`).join(''));
  h += `</div>`;
  if (!d.urgent && !d.soon.length && !d.noLog.length && !d.mats.length && !d.changes.length) h += `<div class="empty"><div class="big">✓</div><h3>Mọi việc đều ổn</h3><p>Không có mốc trễ, việc đến hạn hay khoản cần thu.</p></div>`;
  return h;
};

Object.assign(ACT, {
  todayLog: d => { if (typeof isSimple === 'function' && isSimple()) return openSimpleReport(d.id); S.ui.pid = d.id; S.ui.tab = 'logs'; save(); render(); formLog(); },
});
window.todayCount = todayCount;
