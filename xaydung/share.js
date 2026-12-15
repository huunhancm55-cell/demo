'use strict';
/* Tiến độ đợt 4: báo cáo tuần cho chủ nhà và link chỉ xem (tiến độ + ảnh, không có tiền).
   Link = một bản chụp dữ liệu (data.json + ảnh thu nhỏ) đặt trong kho công khai "share" của Supabase,
   ở thư mục có mã ngẫu nhiên khó đoán. Tắt link thì xóa thư mục đó. */

// % hoàn thành tính theo số ngày công của các mốc đã xong tới ngày d
function pctAt(list, d) {
  const total = list.reduce((a, t) => a + taskDays(t), 0);
  const done = list.filter(t => t.done && t.doneDate && t.doneDate <= d).reduce((a, t) => a + taskDays(t), 0);
  return total ? Math.round(done / total * 100) : 0;
}
const weekStartOf = iso => { const d = toDate(iso), wd = (d.getDay() + 6) % 7; return addDays(iso, -wd); };

// Số liệu một tuần (thứ Hai → Chủ nhật)
function weekReport(pid, from) {
  const p = proj(pid) || {}, list = tasksOf(pid), to = addDays(from, 6), td = today(), ref = to < td ? to : td;
  const inWeek = d => d && d >= from && d <= to;
  const st = planStats(list);
  const done = list.filter(t => t.done && inWeek(t.doneDate));
  const doing = list.filter(t => !t.done && t.start <= ref);
  const nextFrom = addDays(to, 1), nextTo = addDays(to, 7);
  const next = list.filter(t => !t.done && !(t.start <= ref) && t.start <= nextTo);
  const accs = list.filter(t => t.acc && inWeek(t.acc.date));
  const changes = (S.changes || []).filter(c => c.projectId === pid && c.status !== 'draft' && (inWeek(c.date) || inWeek(c.approvedDate)));
  const logs = S.logs.filter(l => l.projectId === pid && inWeek(l.date)).sort((a, b) => a.date.localeCompare(b.date));
  const photos = [...done.flatMap(t => t.photos || []), ...logs.flatMap(l => l.photos || [])];
  const late = doing.filter(t => taskEnd(t) < ref);
  return {
    p, from, to, nextFrom, nextTo, total: list.length,
    pctStart: pctAt(list, addDays(from, -1)), pctEnd: pctAt(list, to), finish: st.finish,
    late, lateDays: late.reduce((m, t) => Math.max(m, diffDays(ref, taskEnd(t))), 0),
    done, doing, next, accs, changes, logs, photos: [...new Set(photos)],
    designs: typeof dsWeek === 'function' ? dsWeek(pid, from, to) : [],
    dsPh: typeof dsTaskMat === 'function' && typeof designOn === 'function' && designOn() ? Object.fromEntries(done.map(t => [t.id, dsTaskMat(t, true).photos.slice(0, 3)]).filter(x => x[1].length)) : {},
  };
}

const WR_H = (n, x) => `<h2><i>${n}</i>${x}</h2>`;
function weekReportHTML(r, withPhotos = true) {
  const s = S.settings, delta = r.pctEnd - r.pctStart;
  const li = a => `<ul>${a.join('')}</ul>`;
  const tline = t => `<li><b>${esc(t.name)}</b> <span class="mu">· ${esc(t.group)}</span></li>`;
  let n = 0, h = `<div class="wr">${HN_LOGO}<h1>BÁO CÁO TIẾN ĐỘ TUẦN</h1><div class="sub">${esc(r.p.name || '')}${r.p.address ? ' · ' + esc(r.p.address) : ''}</div><div class="sub no">Tuần ${fdate(r.from)} – ${fdate(r.to)}</div>`;
  h += `<div class="wr-stats"><div><small>Hoàn thành</small><b>${r.pctEnd}%</b><span>${delta > 0 ? `+${delta}% trong tuần` : 'không đổi trong tuần'}</span></div>
    <div><small>Dự kiến bàn giao</small><b>${fdate(r.finish) || '—'}</b><span>${r.total} mốc công việc</span></div>
    <div><small>Tình trạng</small><b class="${r.late.length ? 'bad' : 'good'}">${r.late.length ? `Trễ ${r.lateDays} ngày` : 'Đúng tiến độ'}</b><span>${r.late.length ? `${r.late.length} mốc quá hạn` : 'không có mốc quá hạn'}</span></div></div>
    <div class="wr-bar"><i style="width:${r.pctEnd}%"></i></div>`;
  const dsImgs = t => ((r.dsPh || {})[t.id] || []).map(id => photoCache.get(id)).filter(Boolean);
  h += WR_H(++n, 'ĐÃ HOÀN THÀNH TRONG TUẦN') + (r.done.length ? li(r.done.map(t => `<li>✓ <b>${esc(t.name)}</b>${dsImgs(t).length ? `<div class="wr-dst">${dsImgs(t).map(src => `<img src="${src}" alt="">`).join('')}</div>` : ''} <span class="mu">· xong ${ddmm(t.doneDate)}${t.acc && t.acc.result === 'pass' ? ' · đã nghiệm thu' : ''}</span></li>`)) : '<p class="mu">Chưa có mốc nào hoàn thành trong tuần.</p>');
  if (r.doing.length) h += WR_H(++n, 'ĐANG THI CÔNG') + li(r.doing.map(t => `<li><b>${esc(t.name)}</b> <span class="mu">· ${ddmm(t.start)}–${ddmm(taskEnd(t))}</span>${taskEnd(t) < (r.to < today() ? r.to : today()) ? ' <span class="bad">⚠ trễ</span>' : ''}</li>`));
  h += WR_H(++n, `KẾ HOẠCH TUẦN TỚI (${ddmm(r.nextFrom)} – ${ddmm(r.nextTo)})`) + (r.next.length ? li(r.next.map(tline)) : '<p class="mu">Tiếp tục các công việc đang thi công.</p>');
  if (r.accs.length) h += WR_H(++n, 'NGHIỆM THU') + li(r.accs.map(t => `<li>${t.acc.result === 'pass' ? '✓' : '✗'} ${accCode(t.acc.no)} – <b>${esc(t.name)}</b> <span class="mu">· ${fdate(t.acc.date)} · ${t.acc.result === 'pass' ? 'Đạt' : 'Không đạt, yêu cầu sửa: ' + esc(t.acc.fix || '')}</span></li>`));
  if (r.changes.length) h += WR_H(++n, 'THAY ĐỔI / PHÁT SINH') + li(r.changes.map(c => `<li>${esc(c.no)} – <b>${esc(c.title || '')}</b> <span class="mu">· ${(CH_STATUS[c.status] || CH_STATUS.draft)[0]}${+c.days ? ` · ${c.days > 0 ? '+' : ''}${c.days} ngày` : ''}</span></li>`));
  if ((r.designs || []).length) h += WR_H(++n, 'PHƯƠNG ÁN THIẾT KẾ') + `<div class="wr-ds">${r.designs.map(d => `<div>${d.cover && photoCache.get(d.cover) ? `<img src="${photoCache.get(d.cover)}" alt="">` : ''}<p><b>${esc(d.name)}</b> <span class="mu">· v${d.v} · ${esc(d.stage)}</span><br>${d.chosen ? '✓ <b>Đã chốt</b>' : 'Gửi anh / chị xem'}${d.upd ? ' · <i>cập nhật trong tuần</i>' : ''}${d.note ? `<br><span class="mu">${esc(d.note)}</span>` : ''}</p></div>`).join('')}</div>`;
  if (r.logs.length) h += WR_H(++n, 'NHẬT KÝ CÔNG TRƯỜNG') + `<table class="t"><tr><th>Ngày</th><th>Thời tiết</th><th>Nội dung</th></tr>${r.logs.map(l => `<tr><td class="nw">${ddmm(l.date)}</td><td class="nw">${esc(l.weather || '')}${+l.workers ? `<br><span class="mu">${fmt(l.workers)} người</span>` : ''}</td><td class="pre">${esc(l.content || '')}</td></tr>`).join('')}</table>`;
  const ph = withPhotos ? r.photos.slice(-9).map(id => photoCache.get(id)).filter(Boolean) : [];
  if (ph.length) h += WR_H(++n, 'HÌNH ẢNH TRONG TUẦN') + `<div class="wr-ph">${ph.map(src => `<img src="${src}" alt="">`).join('')}</div>`;
  h += `<div class="foot"><div><small>Hotline/Zalo</small><div class="ph">${esc(s.phone || '')}</div></div><div class="ad">${esc(s.company || '')}<br><span>${esc(s.address || '')}</span></div></div></div>`;
  return h;
}
// Tin nhắn gửi chủ nhà qua Zalo
function weekReportText(r, link) {
  const L = [`📊 BÁO CÁO TIẾN ĐỘ TUẦN ${ddmm(r.from)} – ${fdate(r.to)}`, `🏠 ${r.p.name || ''}`, '',
    `✅ Hoàn thành: ${r.pctEnd}%${r.pctEnd > r.pctStart ? ` (+${r.pctEnd - r.pctStart}% trong tuần)` : ''}`,
    `🗓 Dự kiến bàn giao: ${fdate(r.finish) || '—'}`, r.late.length ? `⚠️ Đang trễ ${r.lateDays} ngày (${r.late.length} mốc)` : '👍 Đúng tiến độ'];
  const sec = (title, a) => { if (a.length) L.push('', title, ...a.map(x => '• ' + x)); };
  sec('Đã xong trong tuần:', r.done.map(t => `${t.name} (${ddmm(t.doneDate)})${t.acc && t.acc.result === 'pass' ? ' – đã nghiệm thu' : ''}`));
  sec('Đang thi công:', r.doing.map(t => t.name));
  sec(`Tuần tới (${ddmm(r.nextFrom)} – ${ddmm(r.nextTo)}):`, r.next.map(t => t.name));
  sec('Phương án thiết kế:', (r.designs || []).map(d => `${d.name} (v${d.v}) – ${d.chosen ? 'đã chốt' : 'gửi anh/chị xem'}${d.upd ? ', cập nhật trong tuần' : ''}`));
  sec('Phát sinh:', r.changes.map(c => `${c.no} ${c.title || ''} – ${(CH_STATUS[c.status] || CH_STATUS.draft)[0]}`));
  if (link) L.push('', '📷 Xem ảnh và tiến độ chi tiết:', link);
  if (S.settings.company) L.push('', S.settings.company + (S.settings.phone ? ' – ' + S.settings.phone : ''));
  return L.join('\n');
}

// ---------- Link cho chủ nhà ----------
const shareToken = () => Array.from(crypto.getRandomValues(new Uint8Array(18)), b => 'abcdefghijkmnpqrstuvwxyz23456789'[b % 32]).join('');
function shareLink(p) {
  if (!p.share || !p.share.on) return '';
  const base = new URL('xem.html', location.href).href.split('#')[0];
  const conf = (window.QLXD_CONFIG || {}).supabaseUrl || '', url = Sync.publicUrl('').replace(/\/storage\/v1\/object\/public\/share\/$/, '');
  return `${base}#${p.share.token}${url && url.replace(/\/+$/, '') !== conf.replace(/\/+$/, '') ? '&s=' + encodeURIComponent(url) : ''}`;
}
// Công trình đang ở bước nào trong quy trình thi công 7 bước (hiện cho chủ nhà); null = chưa vào giai đoạn thi công
const STEP_DESIGN = /thiết kế|mặt bằng|phối cảnh|hồ sơ/i;
// Hai quy trình: 'build' = khách đã có bản vẽ (7 bước); 'full' = Hữu Nhân thiết kế rồi thi công (11 bước, 5 bước thiết kế đứng trước)
function buildSteps(pid) {
  const p = proj(pid), all = tasksOf(pid), dT = all.filter(t => STEP_DESIGN.test(t.group || ''));
  const dQ = S.quotes.filter(q => q.projectId === pid && q.form === 'design');
  const full = dT.length > 0 || dQ.length > 0 || (S.design || []).some(d => d.projectId === pid);
  const b = buildStage(pid);
  if (!full) return b ? { v: 'build', ...b } : null;
  if (b) return { v: 'full', ...b, cur: b.cur + 4 }; // bước thi công 2–7 → 6–11
  let cur;
  if (dT.length) { const nx = dT.find(t => !t.done); cur = !nx ? 6 : /hồ sơ|kỹ thuật/i.test(nx.group) ? 5 : /phối cảnh|3d|cơ sở/i.test(nx.group) ? 4 : 3; }
  else cur = dQ.some(q => q.ct && q.ct.form === 'design') ? 3 : dQ.length ? 2 : 1;
  return { v: 'full', cur };
}
// Bước trong quy trình thi công 7 bước (null = chưa có báo giá / hợp đồng / kế hoạch thi công)
function buildStage(pid) {
  const p = proj(pid), cons = tasksOf(pid).filter(t => !STEP_DESIGN.test(t.group || ''));
  const consQ = S.quotes.filter(q => q.projectId === pid && q.form !== 'design');
  if (!cons.length) {
    if (consQ.some(q => q.ct && q.ct.form === q.form) || (p.pay && (p.pay.stages || []).length)) return { cur: 3 };
    return consQ.length ? { cur: 2 } : null;
  }
  const next = cons.find(t => !t.done);
  if (!next) {
    const end = cons.reduce((m, t) => (t.doneDate > m ? t.doneDate : m), ''), d = new Date((end || today()) + 'T00:00:00');
    d.setMonth(d.getMonth() + (+p.warranty || 12));
    return { cur: 7, done: true, warrantyTo: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` };
  }
  const g = next.group || '';
  return { cur: /chuẩn bị/i.test(g) ? 4 : /bàn giao/i.test(g) ? 7 : /hoàn thiện|sơn|ốp|lát|chống thấm|cửa|thiết bị|trần/i.test(g) ? 6 : 5 };
}
// Bản chụp gồm tiến độ, nghiệm thu, nhật ký, ảnh, việc cần chốt. Số tiền: chỉ lịch thanh toán theo hợp đồng khi chủ thầu bật (p.sharePay) — không giá vốn, lãi, lương
function shareSnapshot(pid) {
  const p = proj(pid), list = tasksOf(pid), st = planStats(list), td = today(), s = S.settings;
  const logs = S.logs.filter(l => l.projectId === pid).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 40);
  // Ảnh: mới nhất trước, tối đa 80 ảnh
  const dated = [...(S.materials || []).filter(m => m.projectId === pid && (m.status === 'chosen' || m.status === 'waiting')).flatMap(m => (m.photos || []).slice(0, 1).map(id => ['9998', id])), ...list.flatMap(t => (t.photos || []).map(id => [t.doneDate || t.start, id])), ...logs.flatMap(l => (l.photos || []).map(id => [l.date, id])), ...(p.photos || []).slice(0, 1).map(id => ['9999', id])];
  const photos = [...new Set(dated.sort((a, b) => b[0].localeCompare(a[0])).map(x => x[1]))].slice(0, 80);
  // Mốc thiết kế đã xong: kèm ảnh thiết kế của phương án đã gửi khách / đã chốt
  const dsT = typeof dsTaskMat === 'function' && typeof designOn === 'function' && designOn() ? new Map(list.filter(t => t.done).map(t => [t.id, dsTaskMat(t, true).photos.slice(0, 6)]).filter(x => x[1].length)) : new Map();
  photos.push(...[...dsT.values()].flat().filter(id => !photos.includes(id)));
  const keep = new Set(photos), ph = a => (a || []).filter(id => keep.has(id));
  const wk = weekReport(pid, weekStartOf(td));
  // Phương án thiết kế đã gửi khách / đã chốt (chỉ ảnh, tên phòng, ghi chú — không giá, không tệp bản vẽ)
  const designs = typeof dsShare === 'function' ? dsShare(pid) : [];
  return {
    v: 1, company: { name: s.company || '', phone: s.phone || '' },
    project: { name: p.name, address: p.address || '', client: p.client || '', start: p.start || (list[0] && list[0].start) || '', cover: ph((p.photos || []).slice(0, 1))[0] || '' },
    stats: { pct: st.pct, done: st.done, total: list.length, late: st.late, lateDays: st.lateDays, finish: st.finish, today: td },
    week: { from: wk.from, to: wk.to, pctStart: wk.pctStart, done: wk.done.map(t => t.name), next: wk.next.map(t => t.name) },
    tasks: list.map(t => ({ g: t.group, n: t.name, s: t.start, e: taskEnd(t), d: taskDays(t), st: taskState(t, td), dd: t.doneDate || '', acc: accState(t), accDate: t.acc ? t.acc.date : '', ph: [...new Set([...ph(t.photos), ...(dsT.get(t.id) || [])])] })),
    logs: logs.map(l => ({ date: l.date, weather: l.weather || '', workers: +l.workers || 0, content: l.content || '', ph: ph(l.photos) })),
    // Vật liệu đã chốt / chờ chốt (không có giá, nhà cung cấp)
    materials: (S.materials || []).filter(m => m.projectId === pid && (m.status === 'chosen' || m.status === 'waiting')).map(m => ({ area: m.area || '', name: m.name, brand: m.brand || '', spec: m.spec || '', st: m.status, date: m.chosenDate || '', ph: ph((m.photos || []).slice(0, 1)) })),
    changes: (S.changes || []).filter(c => c.projectId === pid && c.status !== 'draft').map(c => ({ no: c.no, title: c.title || '', status: (CH_STATUS[c.status] || CH_STATUS.draft)[0], days: +c.days || 0, date: c.date })),
    todo: shareTodo(pid, designs, ph),
    ...(p.sharePay ? sharePay(pid) : {}),
    photos: [...new Set([...photos, ...designs.flatMap(d => d.items.map(i => i.ph))])],
    ...(designs.length ? { designs } : {}),
    ...((st2 => (st2 ? { steps: st2 } : {}))(buildSteps(pid))),
    // Link danh sách công trình mẫu (chỉ khi bật tính năng thử nghiệm và đã tạo link)
    ...(typeof portfolioOn === 'function' && portfolioOn() && S.settings.portfolio && S.settings.portfolio.on ? { mau: S.settings.portfolio.token } : {}),
  };
}
// Việc chủ nhà cần chốt: vật liệu chờ chốt (kèm hạn), phiếu phát sinh chờ duyệt, phương án thiết kế chờ chọn
function shareTodo(pid, designs, ph) {
  const mats = (S.materials || []).filter(m => m.projectId === pid && m.status === 'waiting').map(m => { const d = typeof matDue === 'function' ? matDue(m) : null; return { k: 'mat', area: m.area || '', name: m.name, sub: [m.brand, m.spec].filter(Boolean).join(' · '), due: d ? d.date : '', ph: ph((m.photos || []).slice(0, 1))[0] || '' }; });
  const chg = (S.changes || []).filter(c => c.projectId === pid && c.status === 'sent').map(c => ({ k: 'chg', area: 'Phiếu phát sinh', name: `${c.no || ''} ${c.title || ''}`.trim(), sub: 'Xem và xác nhận để nhà thầu triển khai', due: '' }));
  const ds = designs.some(o => o.chosen) ? [] : designs.map(o => ({ k: 'ds', area: 'Phương án thiết kế', name: o.name, sub: 'Xem ở mục Phương án thiết kế', due: '' }));
  return [...mats, ...chg, ...ds].sort((a, b) => (a.due || '9999').localeCompare(b.due || '9999'));
}
// Lịch thanh toán theo hợp đồng (chỉ số tiền hợp đồng của chủ nhà)
function sharePay(pid) {
  const ps = typeof payStages === 'function' ? payStages(pid) : null;
  if (!ps || !ps.stages.length) return {};
  const cs = typeof changeSummary === 'function' ? changeSummary(pid) : null;
  return { pay: {
    value: Math.round(ps.value), no: ps.no || '',
    stages: ps.stages.map(s => ({ n: s.cap, t: s.title || '', pct: s.pct, amt: Math.round(s.amount), st: s.state, date: s.paid ? s.paid.date : s.dueDate || '',
      when: s.task ? s.task.name : s.link === 'sign' ? 'Ký hợp đồng' : String(s.link).startsWith('pct:') ? `Đạt ${s.link.slice(4)}% tiến độ` : '', exp: s.task && !s.task.done ? taskEnd(s.task) : '' })),
    chg: cs ? Math.round(cs.approved) : 0, chgDue: cs ? Math.round(cs.unpaid.reduce((a, c) => a + changeTotal(c), 0)) : 0,
  } };
}
// Ảnh gửi lên link: thu nhỏ còn cạnh dài 1280px
async function shareImage(id) {
  const src = await getPhoto(id);
  if (!src) return null;
  const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
  const k = Math.min(1, 1280 / Math.max(img.width, img.height)), c = document.createElement('canvas');
  c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return new Promise(res => c.toBlob(res, 'image/jpeg', 0.75));
}
const Share = (() => {
  let timer = 0, busy = false;
  const hashOf = str => { let h = 2166136261; for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619); return (h >>> 0).toString(36); };
  async function publish(pid, force) {
    const p = proj(pid);
    if (!p || !p.share || !p.share.on) return false;
    if (!window.Sync || !Sync.signedIn()) throw new Error('Cần đăng nhập đồng bộ (Cài đặt) để cập nhật link');
    const snap = shareSnapshot(pid), body = JSON.stringify(snap), hash = hashOf(body.replace(/"today":"[^"]*"/, ''));
    if (!force && p.share.hash === hash) return false;
    const dir = p.share.token + '/', sent = new Set(p.share.sent || []);
    for (const id of snap.photos) {
      if (sent.has(id)) continue;
      const blob = await shareImage(id);
      if (blob) { await Sync.shareUpload(dir + id + '.jpg', blob, 'image/jpeg'); sent.add(id); }
    }
    await Sync.shareUpload(dir + 'data.json', new Blob([JSON.stringify({ ...snap, updated: new Date().toISOString() })], { type: 'application/json' }), 'application/json');
    // Ảnh không còn trong bản chụp thì xóa khỏi link
    const gone = [...sent].filter(id => !snap.photos.includes(id));
    if (gone.length) { await Sync.shareRemove(gone.map(id => dir + id + '.jpg')).catch(() => {}); gone.forEach(id => sent.delete(id)); }
    Object.assign(p.share, { hash, sent: [...sent], at: new Date().toISOString() });
    save();
    return true;
  }
  async function enable(pid) {
    const p = proj(pid);
    p.share = { on: true, token: (p.share && p.share.token) || shareToken(), sent: [], hash: '' };
    try { await publish(pid, true); return true; }
    catch (e) { p.share.on = false; save(); throw e; }
  }
  async function disable(pid) {
    const p = proj(pid);
    if (!p.share) return;
    const dir = p.share.token + '/';
    await Sync.shareRemove([dir + 'data.json', ...(p.share.sent || []).map(id => dir + id + '.jpg')]);
    p.share = { on: false };
    save();
  }
  // Tự cập nhật link khi dữ liệu thay đổi (chờ 20 giây sau lần sửa cuối)
  function touch() {
    if (!window.Sync || !Sync.signedIn() || !S.projects.some(p => p.share && p.share.on)) return;
    clearTimeout(timer);
    timer = setTimeout(async () => {
      if (busy) return touch();
      busy = true;
      for (const p of S.projects.filter(x => x.share && x.share.on)) await publish(p.id).catch(() => {});
      busy = false;
    }, 20000);
  }
  return { publish, enable, disable, touch };
})();
window.Share = Share;
