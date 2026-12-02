'use strict';
/* HN COST CONTROL — Giai đoạn 2.1–2.4: công nhân, chấm công, lương tuần.
   - S.workers (bản ghi "workers"): { id, name, team, inSub, active, projects[] } — KHÔNG có tiền (giám sát xem được tên).
   - Đơn giá: S.settings.fin.rates[workerId] = [{ from: 'YYYY-MM-DD', day }] — cài đặt chỉ chủ thầu đọc được (máy chủ chặn).
   - S.attend (bản ghi "attend"): một dòng / người / ngày / công trình, mã cố định att_<ngày>_<công trình>_<người>
     → chấm lại không sinh bản trùng. { projectId, date, workerId, u: day|half|hour|off, h (giờ khi u=hour), ot (giờ tăng ca), by, ok? }
   - Chi phí NC ghi nhận từ công ĐÃ XÁC NHẬN (ok); chủ thầu chấm = xác nhận luôn; giám sát chấm → chủ thầu xác nhận tuần.
   - Người thuộc tổ đang khoán (inSub): chấm để theo dõi, không tính tiền (đã nằm trong giá khoán).
   - Trả lương / ứng lương = bản ghi 'pay' đối trừ 'w:<người>@<công trình>' (dòng tiền, không thêm chi phí).
   Quy ước (chủ hệ thống 02/12/2026): 1 công = 8 giờ; trả lương theo tuần (Thứ 2 – Chủ nhật); tăng ca = giờ × đơn giá công / 8 × hệ số (mặc định 1). */

const ATT_U = { day: ['Cả ngày', 1], half: ['Nửa ngày', 0.5], hour: ['Theo giờ', 0], off: ['Nghỉ', 0] };
const attSet = () => ({ dayHours: 8, otK: 1, ...((S.settings && S.settings.fin) || {}) });
const attId = (date, pid, wid) => `att_${date}_${pid}_${wid}`;
const attUnits = a => (a.u === 'hour' ? (+a.h || 0) / attSet().dayHours : (ATT_U[a.u] || [, 0])[1]);   // số công
const attHours = a => attUnits(a) * attSet().dayHours + (+a.ot || 0);
const worker = id => (S.workers || []).find(w => w.id === id);
const wName = id => (worker(id) || {}).name || '(công nhân đã xóa)';
// Đơn giá công áp dụng tại ngày (đơn giá đổi từ ngày nào thì công từ ngày đó tính giá mới)
function rateAt(wid, date) {
  const l = ((attSet().rates || {})[wid] || []).filter(r => r.from <= date).sort((a, b) => b.from.localeCompare(a.from));
  return l.length ? +l[0].day : null;
}
// Tiền công một dòng chấm công; null = chưa có đơn giá
function attPay(a) {
  const w = worker(a.workerId);
  if (w && w.inSub) return 0;
  const r = rateAt(a.workerId, a.date);
  if (r === null) return null;
  return attUnits(a) * r + (+a.ot || 0) * r / attSet().dayHours * (+attSet().otK || 1);
}
const isoD = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
function weekOf(date) { const d = new Date(date + 'T00:00:00'); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return Array.from({ length: 7 }, (_, i) => { const x = new Date(d); x.setDate(d.getDate() + i); return isoD(x); }); }
// Dùng trong finCalc: chi phí nhân công từ chấm công của công trình
function attCalc(pid) {
  const list = (S.attend || []).filter(a => a.projectId === pid && a.u !== 'off');
  let cost = 0, pend = 0, pendV = 0; const noRate = new Set();
  for (const a of list) {
    const v = attPay(a);
    if (v === null) { noRate.add(a.workerId); continue; }
    if (a.ok) cost += v; else if (v > 0) { pend++; pendV += v; } // người trong tổ khoán: không tính tiền, không cần nhắc
  }
  const oldest = list.filter(a => !a.ok).map(a => a.date).sort()[0] || '';
  return { cost, pend, pendV, noRate: [...noRate], oldest };
}
// Công nợ lương theo người × công trình (dùng chung với Thu chi & công nợ)
function wageOpen(pid) {
  const out = [], earned = new Map();
  for (const a of S.attend || []) {
    if ((pid && a.projectId !== pid) || !a.ok || a.u === 'off') continue;
    const v = attPay(a); if (!v) continue;
    const k = a.workerId + '@' + a.projectId; earned.set(k, (earned.get(k) || 0) + v);
  }
  const paid = new Map();
  for (const x of S.costs) if (x.type === 'pay' && !x.void) for (const al of x.allocs || []) if (al.ref.startsWith('w:')) paid.set(al.ref.slice(2), (paid.get(al.ref.slice(2)) || 0) + (+al.amount || 0));
  for (const k of new Set([...earned.keys(), ...[...paid.keys()].filter(k => !pid || k.endsWith('@' + pid))])) {
    const [wid, p] = k.split('@'), due = earned.get(k) || 0, pd = paid.get(k) || 0;
    out.push({ ref: 'w:' + k, rec: { projectId: p }, kind: 'w', party: wName(wid), label: 'Lương ' + wName(wid), date: '', dueDate: '', due, paid: pd, left: due - pd, wid });
  }
  return out;
}
// Cảnh báo chấm công cho một công trình
function attWarn(pid) {
  const w = [], c = attCalc(pid);
  if (c.noRate.length) w.push({ lv: 'yellow', text: `${c.noRate.length} công nhân chưa có đơn giá công (${c.noRate.slice(0, 3).map(wName).join(', ')}) — chưa tính được tiền công`, go: 'team' });
  if (c.pend) w.push({ lv: c.oldest && c.oldest < isoD(new Date(Date.now() - 7 * 864e5)) ? 'red' : 'yellow', text: `${c.pend} công chưa xác nhận (${short(c.pendV)}) — chưa tính vào chi phí`, go: 'team' });
  const byDay = new Map(), byU = new Map();
  for (const a of S.attend || []) { if (a.u === 'off') continue; const k = a.workerId + '|' + a.date; byDay.set(k, (byDay.get(k) || 0) + attHours(a)); byU.set(k, (byU.get(k) || 0) + attUnits(a)); }
  const bad = [...byDay].filter(([k, h]) => (h > 12 || byU.get(k) > 1.5) && (S.attend || []).some(a => a.projectId === pid && a.workerId + '|' + a.date === k));
  if (bad.length) w.push({ lv: 'yellow', text: `${bad.length} lượt chấm công bất hợp lý (> 1,5 công hoặc > 12 giờ / ngày) (${bad.slice(0, 2).map(([k, h]) => `${wName(k.split('|')[0])} ${fdate(k.split('|')[1])}: ${fmt(h)} giờ`).join('; ')})`, go: 'team' });
  return w;
}

// ---------- Bảng chấm công (chủ thầu và giám sát dùng chung) ----------
const attCanMoney = () => typeof finOn === 'function' && finOn();
function attendBtnHTML(p) { return window.Sync && Sync.attendOn && Sync.attendOn() ? `<div class="mt"><button class="btn sm" data-act="attOpen" data-id="${p.id}">👷 Chấm công</button></div>` : ''; }
function attSheet(pid, date) {
  date = date || today();
  const p = proj(pid); if (!p) return;
  const owner = !(typeof isCrew === 'function' && isCrew()), showM = owner && attCanMoney();
  const ws = (S.workers || []).filter(w => w.active !== false && ((w.projects || []).includes(pid)) || (S.attend || []).some(a => a.projectId === pid && a.date === date && a.workerId === w.id)).sort((a, b) => String(a.team || '').localeCompare(String(b.team || ''), 'vi') || a.name.localeCompare(b.name, 'vi'));
  const cur = id => (S.attend || []).find(a => a.id === attId(date, pid, id));
  const st = new Map(ws.map(w => { const a = cur(w.id); return [w.id, a ? { u: a.u, h: a.h || '', ot: a.ot || '', ok: !!a.ok } : { u: '', h: '', ot: '', ok: false }]; }));
  const others = (S.workers || []).filter(w => w.active !== false && !ws.includes(w));
  const el = openSheet(`<header><h2>Chấm công</h2><button class="btn sm" data-act="closeSheet" type="button">Đóng</button></header>
    <div class="body"><div class="row wrap" style="gap:8px"><b class="grow clip">${esc(p.name)}</b><input type="date" id="atD" value="${date}" aria-label="Ngày chấm công"></div>
      <p class="small muted mt">1 công = ${attSet().dayHours} giờ. Tăng ca ghi số giờ.${owner ? '' : ' Công đã được chủ thầu xác nhận thì không sửa được.'}</p>
      <div class="btns mt"><button class="btn sm" type="button" id="atAll">✓ Cả tổ cả ngày</button><button class="btn sm" type="button" id="atNew">+ Công nhân mới</button>${others.length ? `<select class="fin-sel" id="atAdd" aria-label="Thêm người có sẵn"><option value="">+ Thêm người có sẵn…</option>${others.map(w => `<option value="${w.id}">${esc(w.name)}${w.team ? ' · ' + esc(w.team) : ''}</option>`).join('')}</select>` : ''}</div>
      <div id="atL" class="mt"></div><p class="small mt" id="atSum"></p></div>
    <footer><button class="btn primary" type="button" id="atSave">Lưu chấm công</button></footer>`, true);
  const draw = () => {
    $('#atL', el).innerHTML = ws.map(w => {
      const s = st.get(w.id), lock = s.ok && !owner, r = showM ? rateAt(w.id, date) : null;
      return `<div class="att-row${lock ? ' lock' : ''}" data-w="${w.id}"><div class="att-n"><b>${esc(w.name)}</b><span class="small muted">${esc(w.team || '')}${w.inSub ? ' · trong khoán (không tính tiền)' : ''}${showM ? (w.inSub ? '' : r === null ? ' · <span class="neg">chưa có đơn giá</span>' : ` · ${short(r)}/công`) : ''}${s.ok ? ' · ✓ đã xác nhận' : ''}</span></div>
        <div class="fin-seg att-seg">${Object.entries(ATT_U).map(([k, [t]]) => `<button type="button" class="btn sm${s.u === k ? ' primary' : ''}" data-u="${k}"${lock ? ' disabled' : ''}>${t}</button>`).join('')}</div>
        <div class="att-x">${s.u === 'hour' ? `<label class="small">Giờ <input inputmode="decimal" data-h value="${s.h}"${lock ? ' disabled' : ''}></label>` : ''}${s.u && s.u !== 'off' ? `<label class="small">Tăng ca (giờ) <input inputmode="decimal" data-ot value="${s.ot}"${lock ? ' disabled' : ''}></label>` : ''}</div></div>`;
    }).join('') || '<p class="muted">Chưa có công nhân ở công trình này — bấm "+ Công nhân mới".</p>';
    const n = [...st.values()].reduce((t, s) => t + (s.u ? attUnits(s) : 0), 0);
    let tien = 0; if (showM) for (const w of ws) { const s = st.get(w.id); if (s.u) { const v = attPay({ ...s, workerId: w.id, date }); if (v) tien += v; } }
    $('#atSum', el).innerHTML = `Tổng: <b>${fmt(n)} công</b>${showM ? ` · tiền công ${money(tien)}` : ''}`;
  };
  draw();
  $('#atL', el).addEventListener('click', e => { const b = e.target.closest('[data-u]'); if (!b || b.disabled) return; const wid = b.closest('[data-w]').dataset.w, s = st.get(wid); s.u = s.u === b.dataset.u ? '' : b.dataset.u; draw(); });
  $('#atL', el).addEventListener('input', e => { const row = e.target.closest('[data-w]'); if (!row) return; const s = st.get(row.dataset.w); if ('h' in e.target.dataset) s.h = e.target.value; if ('ot' in e.target.dataset) s.ot = e.target.value; const n = [...st.values()].reduce((t, x) => t + (x.u ? attUnits({ u: x.u, h: dec(x.h) }) : 0), 0); $('#atSum', el).innerHTML = `Tổng: <b>${fmt(n)} công</b>`; });
  $('#atAll', el).onclick = () => { for (const [, s] of st) if (!(s.ok && !owner)) s.u = 'day'; draw(); };
  $('#atD', el).onchange = e => { closeSheet(); attSheet(pid, e.target.value || today()); };
  if ($('#atAdd', el)) $('#atAdd', el).onchange = e => { const w = worker(e.target.value); if (!w) return; if (owner && !(w.projects || []).includes(pid)) { w.projects = [...(w.projects || []), pid]; save(); } ws.push(w); st.set(w.id, { u: 'day', h: '', ot: '', ok: false }); e.target.remove(); draw(); };
  $('#atNew', el).onclick = () => {
    const name = (prompt('Tên công nhân:', '') || '').trim(); if (!name) return;
    const team = (prompt('Tổ / nhóm (có thể để trống):', '') || '').trim();
    const w = { id: uid(), name, team, inSub: false, active: true, projects: [pid], by: (window.Sync && Sync.me ? Sync.me().name || Sync.me().email : '') };
    S.workers = [...(S.workers || []), w]; save(); ws.push(w); st.set(w.id, { u: 'day', h: '', ot: '', ok: false }); draw();
  };
  $('#atSave', el).onclick = () => {
    const by = window.Sync && Sync.me ? Sync.me().name || Sync.me().email : '';
    let n = 0;
    for (const w of ws) {
      const s = st.get(w.id), id = attId(date, pid, w.id), old = (S.attend || []).find(a => a.id === id);
      if (!s.u && !old) continue;
      if (old && old.ok && !owner) continue;
      const rec = { id, projectId: pid, date, workerId: w.id, u: s.u || 'off', h: s.u === 'hour' ? dec(s.h) : '', ot: s.u && s.u !== 'off' ? dec(s.ot) || '' : '', by };
      if (owner) rec.ok = old && old.ok ? old.ok : { at: new Date().toISOString(), by };
      if (old) { if (JSON.stringify({ ...old, by: '', ok: !!old.ok }) === JSON.stringify({ ...rec, by: '', ok: !!rec.ok })) continue; Object.assign(old, rec); if (!owner) delete old.ok; } else (S.attend = S.attend || []).push(rec);
      n++;
    }
    closeSheet(); save(); render(); toast(n ? `Đã lưu chấm công ${n} người` : 'Không có thay đổi');
  };
}

// ---------- Màn hình chủ thầu: Tài chính → Nhân công ----------
function attTeamView(pid) {
  const seg = S.ui.fteam || 'att';
  const tabs = [['att', 'Chấm công'], ['pay', 'Lương tuần'], ['wk', 'Công nhân'], ['sub', 'Tổ khoán']];
  const head = `<div class="chips" style="margin-bottom:10px">${tabs.map(([k, n]) => `<button class="chip ${seg === k ? 'on' : ''}" data-act="attSeg" data-id="${k}">${n}</button>`).join('')}</div>`;
  if (seg === 'sub') return head + finTeamViewSub(pid);
  if (seg === 'wk') return head + attWorkers();
  if (seg === 'pay') return head + attPayroll(pid);
  return head + attDays(pid);
}
function attWeekNav() {
  const wk = weekOf(S.ui.fweek || today());
  return { wk, html: `<div class="row between mb" style="gap:8px"><button class="btn sm" data-act="attWeek" data-id="-7" aria-label="Tuần trước">‹</button><b class="small">Tuần ${fdate(wk[0])} – ${fdate(wk[6])}</b><button class="btn sm" data-act="attWeek" data-id="7" aria-label="Tuần sau">›</button></div>` };
}
function attDays(pid) {
  const { wk, html } = attWeekNav(), ps = pid ? [proj(pid)].filter(Boolean) : S.projects.filter(p => p.status === 'active');
  const pend = (S.attend || []).filter(a => !a.ok && wk.includes(a.date) && (!pid || a.projectId === pid));
  return html + `${pend.length ? `<div class="fin-w yellow mb">${pend.length} công giám sát đã chấm chưa xác nhận trong tuần này <button class="btn sm primary" data-act="attOk" data-id="${pid || ''}">Xác nhận bảng công tuần</button></div>` : ''}
    <div class="list">${ps.map(p => {
      const rows = (S.attend || []).filter(a => a.projectId === p.id && wk.includes(a.date) && a.u !== 'off');
      return `<div class="card"><div class="row between" style="gap:8px"><b class="clip">${esc(p.name)}</b><span class="small muted">${fmt(sum(rows, attUnits))} công · ${short(sum(rows, a => attPay(a) || 0))}</span></div>
        <div class="att-week mt">${wk.map(d => { const n = sum(rows.filter(a => a.date === d), attUnits), un = rows.some(a => a.date === d && !a.ok); return `<button class="att-day${d === today() ? ' now' : ''}${un ? ' un' : ''}" data-act="attOpen" data-id="${p.id}|${d}"><small>${['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'][wk.indexOf(d)]}</small><b>${n ? fmt(n) : '–'}</b></button>`; }).join('')}</div></div>`;
    }).join('') || '<p class="muted">Không có công trình đang thi công.</p>'}</div>`;
}
function attPayroll(pid) {
  const { wk, html } = attWeekNav();
  const inW = (S.attend || []).filter(a => wk.includes(a.date) && a.u !== 'off' && (!pid || a.projectId === pid));
  const ids = [...new Set([...inW.map(a => a.workerId)])];
  const open = wageOpen('');
  const pays = S.costs.filter(x => x.type === 'pay' && !x.void && wk.includes(x.date));
  return html + `<p class="small muted mb">Tiền công tính từ công <b>đã xác nhận</b>. "Còn nợ" là lũy kế tới hôm nay (âm = đã ứng trước). Trả lương / ứng lương là dòng tiền, không thêm chi phí.</p>
    <div class="list">${ids.map(wid => {
      const w = worker(wid) || {}, rows = inW.filter(a => a.workerId === wid), earned = sum(rows.filter(a => a.ok), a => attPay(a) || 0), un = rows.filter(a => !a.ok).length;
      const paidW = sum(pays, x => sum((x.allocs || []).filter(a => a.ref.startsWith('w:' + wid + '@')), a => a.amount)), left = sum(open.filter(o => o.wid === wid), o => o.left);
      return `<div class="card"><div class="row between" style="gap:8px"><div class="grow" style="min-width:0"><b class="clip">${esc(w.name || wName(wid))}</b><div class="small muted clip">${esc(w.team || '')}${w.inSub ? ' · trong khoán' : ''}</div></div><span class="small">${wk.map(d => { const n = sum(rows.filter(a => a.date === d), attUnits); return n ? fmt(n) : '·'; }).join(' ')}</span></div>
        <div class="fin-grid small mt">${finRow('Công trong tuần', fmt(sum(rows, attUnits)) + (sum(rows, a => +a.ot || 0) ? ` + ${fmt(sum(rows, a => +a.ot || 0))} giờ TC` : ''))}${finRow('Tiền công tuần', w.inSub ? 'trong giá khoán' : rateAt(wid, wk[6]) === null ? '<span class="neg">chưa có đơn giá</span>' : money(earned) + (un ? ` <small>+${un} công chưa xác nhận</small>` : ''))}${finRow('Đã trả / ứng trong tuần', money(paidW))}${finRow(left < 0 ? 'Đã ứng trước' : 'Còn nợ (lũy kế)', money(Math.abs(left)), left > 0 ? 'warn' : '')}</div>
        ${w.inSub ? '' : `<div class="btns mt"><button class="btn sm primary" data-act="attPayW" data-id="${wid}"${left > 0 ? '' : ' disabled'}>Trả lương</button><button class="btn sm" data-act="attAdv" data-id="${wid}">Ứng lương</button></div>`}</div>`;
    }).join('') || '<p class="muted">Tuần này chưa có chấm công.</p>'}</div>`;
}
function attWorkers() {
  const ws = (S.workers || []).slice().sort((a, b) => (b.active !== false) - (a.active !== false) || a.name.localeCompare(b.name, 'vi'));
  return `<div class="btns mb"><button class="btn primary" data-act="attWk">+ Thêm công nhân</button></div><div class="list">${ws.map(w => { const r = rateAt(w.id, today()); return `<div class="card tap row${w.active === false ? ' fin-void' : ''}" data-act="attWk" data-id="${w.id}" style="gap:10px"><div class="grow" style="min-width:0"><div class="bold clip">${esc(w.name)}</div><div class="small muted clip">${esc(w.team || 'Chưa có tổ')}${w.inSub ? ' · thuộc tổ khoán' : ''} · ${(w.projects || []).length} công trình${w.by ? ' · tạo bởi ' + esc(w.by) : ''}</div></div><b class="num ${r === null && !w.inSub ? 'neg' : ''}">${w.inSub ? 'khoán' : r === null ? 'chưa có giá' : short(r) + '/công'}</b></div>`; }).join('') || '<p class="muted">Chưa có công nhân.</p>'}</div>`;
}
function attWk(id) {
  const w = id ? worker(id) : null, v = w || { name: '', team: '', inSub: false, active: true, projects: S.ui.pid ? [S.ui.pid] : [] };
  const rates = ((attSet().rates || {})[w ? w.id : ''] || []).slice().sort((a, b) => b.from.localeCompare(a.from));
  const el = openSheet(`<header><h2>${w ? 'Sửa công nhân' : 'Công nhân mới'}</h2><button class="btn sm" data-act="closeSheet" type="button">Đóng</button></header>
    <form class="body" id="finF" novalidate><div class="fields">
      <div class="full"><label for="wkN">Họ tên *</label><input id="wkN" value="${esc(v.name)}"></div>
      <div><label for="wkT">Tổ / nhóm</label><input id="wkT" value="${esc(v.team || '')}" list="wkTL"><datalist id="wkTL">${[...new Set((S.workers || []).map(x => x.team).filter(Boolean))].map(x => `<option value="${esc(x)}">`).join('')}</datalist></div>
      <div><label for="wkR">Đơn giá công (₫/công ${attSet().dayHours} giờ)</label><input id="wkR" data-money inputmode="numeric" class="right" value="${rates[0] ? fmt(rates[0].day) : ''}"></div>
      <div><label for="wkF">Áp dụng từ ngày</label><input id="wkF" type="date" value="${rates.length ? today() : ''}"><p class="small muted">${rates.length ? 'Đổi giá: công từ ngày này tính giá mới, công trước đó giữ giá cũ.' : 'Để trống: áp dụng cho mọi ngày công.'}</p></div>
      <div><label class="chk row" style="gap:8px;margin-top:26px"><input type="checkbox" id="wkS"${v.inSub ? ' checked' : ''}> Thuộc tổ nhận khoán</label></div>
      <div class="full"><p class="small muted">Thuộc tổ nhận khoán: vẫn chấm công để theo dõi nhưng <b>không tính tiền công</b> (đã nằm trong giá khoán tổ đội).</p></div>
      <div class="full"><label>Công trình (giám sát công trình nào thì thấy người này)</label>${S.projects.filter(p => p.status !== 'done' || (v.projects || []).includes(p.id)).map(p => `<label class="chk row" style="gap:8px"><input type="checkbox" data-wp="${p.id}"${(v.projects || []).includes(p.id) ? ' checked' : ''}> ${esc(p.name)}</label>`).join('')}</div>
      ${w ? `<div class="full"><label class="chk row" style="gap:8px"><input type="checkbox" id="wkA"${w.active === false ? ' checked' : ''}> Ngừng làm (ẩn khỏi bảng chấm công)</label></div>` : ''}
    </div>${rates.length ? `<div class="mt"><b class="small">Lịch sử đơn giá</b>${rates.map(r => `<div class="small fin-rev">${r.from === '0000-01-01' ? 'Ban đầu' : 'Từ ' + fdate(r.from)}: <b class="num">${money(r.day)}</b>/công</div>`).join('')}</div>` : ''}</form>
    <footer><button class="btn primary" type="submit" form="finF">Lưu</button></footer>`);
  $('#finF', el).onsubmit = e => {
    e.preventDefault();
    const name = $('#wkN', el).value.trim(); if (!name) { toast('Nhập họ tên'); return $('#wkN', el).focus(); }
    const n = { name, team: $('#wkT', el).value.trim(), inSub: $('#wkS', el).checked, projects: $$('[data-wp]', el).filter(x => x.checked).map(x => x.dataset.wp), active: !($('#wkA', el) && $('#wkA', el).checked) };
    let rec = w; if (rec) Object.assign(rec, n); else { rec = { id: uid(), ...n }; S.workers = [...(S.workers || []), rec]; }
    const day = num($('#wkR', el).value), from = $('#wkF', el).value || (rates.length ? today() : '0000-01-01');
    if (day && (!rates[0] || rates[0].day !== day)) {
      const fin = S.settings.fin = { ...(S.settings.fin || {}) }, all = { ...(fin.rates || {}) };
      all[rec.id] = [...(all[rec.id] || []).filter(r => r.from !== from), { from, day }]; fin.rates = all;
    }
    closeSheet(); save(); render(); toast('Đã lưu');
  };
}
// Trả lương: mỗi công trình một bản ghi trả (đúng dòng tiền từng công trình), đối trừ công nợ lương
function attPayW(wid) {
  const all = wageOpen('').filter(o => o.wid === wid), items = all.filter(o => o.left > 0), adv = all.filter(o => o.left < 0);
  if (!items.length) return toast('Không còn nợ lương người này');
  // Đã ứng lương ở công trình khác (số âm): trừ vào số phải trả bằng bút toán chuyển (không có tiền mặt)
  let net = -sum(adv, o => o.left);
  for (const o of items) { const d = Math.min(net, o.left); o.pre = o.left - d; o.off = d; net -= d; }
  const el = openSheet(`<header><h2>Trả lương: ${esc(wName(wid))}</h2><button class="btn sm" data-act="closeSheet" type="button">Đóng</button></header>
    <form class="body" id="finF" novalidate>${adv.length ? `<p class="small mb">Đã ứng trước ${money(-sum(adv, o => o.left))} (${adv.map(o => esc(pname(o.rec.projectId))).join(', ')}) — đã trừ vào số trả dưới đây.</p>` : ''}${items.map(o => `<div class="row between fin-open" style="gap:8px"><span class="grow clip small">${esc(pname(o.rec.projectId))} · còn ${money(o.left)}${o.off ? ` · trừ ứng ${money(o.off)}` : ''}</span><input class="right" style="width:140px" data-money inputmode="numeric" data-wp="${o.rec.projectId}" value="${o.pre ? fmt(o.pre) : ''}" aria-label="Số trả"></div>`).join('')}
    <div class="fields mt"><div><label for="pwD">Ngày</label><input id="pwD" type="date" value="${today()}"></div><div><label for="pwM">Hình thức</label><select id="pwM"><option value="cash">Tiền mặt</option><option value="bank">Chuyển khoản</option></select></div></div></form>
    <footer><button class="btn primary" type="submit" form="finF">Trả lương</button></footer>`);
  $('#finF', el).onsubmit = e => {
    e.preventDefault();
    const g = uid(), date = $('#pwD', el).value || today(), method = $('#pwM', el).value;
    let n = 0;
    // Bút toán chuyển tiền đã ứng (số tiền 0, chỉ đối trừ công nợ lương giữa các công trình)
    let moved = 0;
    for (const o of items) if (o.off) { S.costs.push({ id: uid(), projectId: o.rec.projectId, date, type: 'pay', amount: 0, party: wName(wid), method, allocs: [{ ref: o.ref, amount: o.off }], desc: 'Trừ tiền đã ứng lương ' + wName(wid), cat: '', grp: 'NC', group: g, fin: 1, at: new Date().toISOString() }); moved += o.off; }
    let rest = moved;
    for (const o of adv) { const d = Math.min(rest, -o.left); if (!d) continue; S.costs.push({ id: uid(), projectId: o.rec.projectId, date, type: 'pay', amount: 0, party: wName(wid), method, allocs: [{ ref: o.ref, amount: -d }], desc: 'Chuyển tiền đã ứng lương ' + wName(wid), cat: '', grp: 'NC', group: g, fin: 1, at: new Date().toISOString() }); rest -= d; }
    for (const inp of $$('[data-wp]', el)) { const a = num(inp.value); if (!a) continue; S.costs.push({ id: uid(), projectId: inp.dataset.wp, date, type: 'pay', amount: a, party: wName(wid), method, allocs: [{ ref: `w:${wid}@${inp.dataset.wp}`, amount: a }], desc: 'Trả lương ' + wName(wid), cat: '', grp: 'NC', group: g, fin: 1, at: new Date().toISOString() }); n++; }
    if (!n && !moved) return toast('Nhập số tiền');
    closeSheet(); save(); render(); toast('Đã ghi trả lương');
  };
}
function attAdv(wid) {
  const ps = [...new Set((S.attend || []).filter(a => a.workerId === wid).map(a => a.projectId)), ...((worker(wid) || {}).projects || [])].filter((x, i, a) => proj(x) && a.indexOf(x) === i);
  const el = openSheet(`<header><h2>Ứng lương: ${esc(wName(wid))}</h2><button class="btn sm" data-act="closeSheet" type="button">Đóng</button></header>
    <form class="body" id="finF" novalidate><div class="fields"><div class="full"><label for="avA">Số tiền ứng (₫) *</label><input id="avA" data-money inputmode="numeric" class="right fin-big"></div>
      <div><label for="avP">Công trình</label><select id="avP">${ps.map(p => `<option value="${p}">${esc(pname(p))}</option>`).join('')}</select></div><div><label for="avD">Ngày</label><input id="avD" type="date" value="${today()}"></div></div>
      <p class="small muted mt">Tiền ứng trừ dần vào tiền công các tuần sau; không tính thêm chi phí.</p></form>
    <footer><button class="btn primary" type="submit" form="finF">Ghi ứng lương</button></footer>`);
  $('#finF', el).onsubmit = e => {
    e.preventDefault();
    const a = num($('#avA', el).value), p = $('#avP', el).value; if (!a) return toast('Nhập số tiền'); if (!p) return toast('Chọn công trình');
    S.costs.push({ id: uid(), projectId: p, date: $('#avD', el).value || today(), type: 'pay', amount: a, party: wName(wid), method: 'cash', allocs: [{ ref: `w:${wid}@${p}`, amount: a }], desc: 'Ứng lương ' + wName(wid), cat: '', grp: 'NC', adv: true, fin: 1, at: new Date().toISOString() });
    closeSheet(); save(); render(); toast('Đã ghi ứng lương');
  };
}
if (typeof ACT !== 'undefined') Object.assign(ACT, {
  attOpen: d => { const [pid, date] = d.id.split('|'); attSheet(pid, date); },
  attSeg: d => { S.ui.fteam = d.id; save(); render(); },
  attWeek: d => { const x = new Date((S.ui.fweek || today()) + 'T00:00:00'); x.setDate(x.getDate() + +d.id); S.ui.fweek = isoD(x); save(); render(); },
  attOk: d => {
    const wk = weekOf(S.ui.fweek || today()), list = (S.attend || []).filter(a => !a.ok && wk.includes(a.date) && (!d.id || a.projectId === d.id));
    if (!list.length || !confirm(`Xác nhận ${list.length} công trong tuần ${fdate(wk[0])} – ${fdate(wk[6])}? Sau khi xác nhận, tiền công được tính vào chi phí và giám sát không sửa được nữa.`)) return;
    const by = window.Sync && Sync.me ? Sync.me().name || Sync.me().email : '', at = new Date().toISOString();
    list.forEach(a => { a.ok = { at, by }; }); save(); render(); toast(`Đã xác nhận ${list.length} công`);
  },
  attWk: d => attWk(d.id || ''), attPayW: d => attPayW(d.id), attAdv: d => attAdv(d.id),
});
