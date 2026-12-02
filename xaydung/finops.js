'use strict';
/* HN COST CONTROL — Giai đoạn 2.5–2.7 + Giai đoạn 3.
   2.5 Đề nghị của giám sát (bản ghi "freq"): vật tư (items) hoặc chi phí hiện trường (amount + ảnh). CHƯA phải chi phí.
       Chủ thầu duyệt → tạo phiếu chi (đặt hàng = cam kết / mua dùng ngay) có freqId; từ chối có lý do.
       Vật tư: dùng một phần, điều chuyển công trình, trả hàng, hao hụt = tách / giảm phiếu (giữ lịch sử, không cộng trùng).
       Định mức vật tư + ngân sách theo mã công tác (mức 2) trong p.fin.norms / p.fin.codes.
   2.6 Tạm ứng công trường: bản ghi 'pay' adv:'site' (dòng tiền); quyết toán = đối trừ vào khoản chi; hoàn ứng = back[].
   2.7 Đối chiếu đợt thanh toán ↔ nghiệm thu ↔ tiền thu; cảnh báo đợt đến hạn chưa thu.
   3   Phân bổ chi phí chung công ty (bản ghi 'oh'), số dư tiền mặt / ngân hàng, biểu đồ dòng tiền theo tháng,
       báo cáo tuần công trình + tháng công ty (xem / in PDF / Excel). */

const FQ_ST = { req: ['Chờ duyệt', 'orange'], done: ['Đã duyệt', 'green'], rej: ['Từ chối', 'red'] };
const finAcct = () => typeof isAcct === 'function' && isAcct();
const meName = () => (window.Sync && Sync.me ? Sync.me().name || Sync.me().email : '');

// ===================== 2.5 Đề nghị của giám sát =====================
if (typeof attendBtnHTML === 'function') {
  const oldBtn = attendBtnHTML;
  attendBtnHTML = function (p) {
    const f = window.Sync && Sync.fieldOn && Sync.fieldOn(), n = (S.freq || []).filter(x => x.projectId === p.id && x.status === 'req').length;
    return oldBtn(p) + (f ? `<div class="btns mt"><button class="btn sm" data-act="fqNew" data-id="${p.id}|mat">📦 Đề nghị vật tư</button><button class="btn sm" data-act="fqNew" data-id="${p.id}|cost">🧾 Chi phí hiện trường</button><button class="btn sm" data-act="fqMine" data-id="${p.id}">Đã gửi${n ? ` (${n} chờ)` : ''}</button></div>` : '');
  };
}
function fqForm(pid, kind, id) {
  const r = id ? (S.freq || []).find(x => x.id === id) : null, v = r || { projectId: pid, date: today(), kind, items: [{ name: '', qty: '', unit: '' }], photos: [] };
  if (r && r.status !== 'req') return toast('Đề nghị đã được xử lý, không sửa được');
  let photos = [...(v.photos || [])];
  const el = finSheet(kind === 'mat' ? 'Đề nghị cấp vật tư' : 'Chi phí hiện trường', `<p class="small muted mb">${esc(pname(pid))}</p>
    ${kind === 'mat' ? `<div id="fqI"></div><button type="button" class="btn sm mt" id="fqAddI">+ Thêm dòng</button>`
      : `<div class="fields"><div class="full"><label for="fqA">Số tiền (₫) *</label><input id="fqA" data-money inputmode="numeric" class="right fin-big" value="${v.amount ? fmt(v.amount) : ''}"></div>
        <div class="full"><label for="fqD">Nội dung</label><input id="fqD" value="${esc(v.desc || '')}" placeholder="VD: Mua đinh, kẽm buộc"></div>
        <div class="full"><label for="fqV">Nơi mua / người nhận</label><input id="fqV" value="${esc(v.vendor || '')}"></div>
        <div class="full"><label class="chk row" style="gap:8px"><input type="checkbox" id="fqAdv"${v.fromAdv ? ' checked' : ''}> Chi từ tiền tạm ứng công trường</label></div></div>`}
    <div class="fields mt"><div><label for="fqDt">Ngày</label><input id="fqDt" type="date" value="${v.date}"></div><div class="full"><label for="fqN">Ghi chú</label><textarea id="fqN" rows="2">${esc(v.note || '')}</textarea></div></div>
    <div class="mt"><div class="thumbs" id="fqPh"></div><button type="button" class="btn sm mt" id="fqPhB">📷 Ảnh ${kind === 'mat' ? 'hiện trường' : 'hóa đơn / chứng từ'}</button><input type="file" id="fqF" accept="image/*" multiple hidden></div>`,
    `<button class="btn primary" type="submit" form="finF">Gửi đề nghị</button>`);
  let items = (v.items || []).map(x => ({ ...x }));
  const drawI = () => { if (!$('#fqI', el)) return; $('#fqI', el).innerHTML = items.map((x, i) => `<div class="fq-item" data-i="${i}"><input data-k="name" value="${esc(x.name)}" placeholder="Tên vật tư, quy cách" aria-label="Tên vật tư"><input data-k="qty" inputmode="decimal" value="${x.qty}" placeholder="SL" aria-label="Số lượng"><input data-k="unit" value="${esc(x.unit)}" placeholder="ĐVT" aria-label="Đơn vị"></div>`).join(''); };
  drawI();
  if ($('#fqI', el)) { $('#fqI', el).addEventListener('input', e => { const row = e.target.closest('[data-i]'); if (row) items[+row.dataset.i][e.target.dataset.k] = e.target.value; }); $('#fqAddI', el).onclick = () => { items.push({ name: '', qty: '', unit: '' }); drawI(); }; }
  const drawP = () => { $('#fqPh', el).innerHTML = photos.map(p => `<div class="ph"><img data-ph="${p}" alt="Ảnh"><button type="button" data-rm="${p}" aria-label="Bỏ ảnh">×</button></div>`).join(''); hydratePhotos($('#fqPh', el)); };
  drawP();
  $('#fqPh', el).onclick = e => { const x = e.target.dataset.rm; if (x) { photos = photos.filter(p => p !== x); drawP(); } };
  $('#fqPhB', el).onclick = () => $('#fqF', el).click();
  $('#fqF', el).onchange = async e => { for (const f of e.target.files) { try { const pid2 = uid(), src = await compressImage(f, 1600); await DB.set('photos', pid2, src); photoCache.set(pid2, src); photos.push(pid2); } catch (er) { toast('Không thêm được ảnh'); } } e.target.value = ''; drawP(); };
  $('#finF', el).onsubmit = e => {
    e.preventDefault();
    const n = { projectId: pid, date: $('#fqDt', el).value || today(), kind, note: $('#fqN', el).value.trim(), photos, status: 'req', by: meName(), at: new Date().toISOString() };
    if (kind === 'mat') { n.items = items.filter(x => x.name.trim()).map(x => ({ name: x.name.trim(), qty: dec(x.qty) || '', unit: x.unit.trim() })); if (!n.items.length) return toast('Nhập ít nhất 1 vật tư'); }
    else { n.amount = num($('#fqA', el).value); n.desc = $('#fqD', el).value.trim(); n.vendor = $('#fqV', el).value.trim(); n.fromAdv = $('#fqAdv', el).checked; if (!n.amount) return toast('Nhập số tiền'); }
    if (r) Object.assign(r, n); else (S.freq = S.freq || []).push({ id: uid(), ...n });
    closeSheet(); save(); render(); toast('Đã gửi đề nghị');
  };
}
function fqMine(pid) {
  const list = (S.freq || []).filter(x => x.projectId === pid).sort(byDateDesc);
  openSheet(`<header><h2>Đề nghị đã gửi</h2><button class="btn sm" data-act="closeSheet" type="button">Đóng</button></header><div class="body">${list.map(x => `<div class="card mb${x.status === 'req' ? ' tap' : ''}"${x.status === 'req' ? ` data-act="fqEdit" data-id="${x.id}"` : ''}><div class="row between" style="gap:8px"><b class="clip">${x.kind === 'mat' ? '📦 ' + esc(x.items.map(i => i.name).join(', ')) : '🧾 ' + esc(x.desc || 'Chi phí hiện trường') + (x.amount ? ' · ' + money(x.amount) : '')}</b>${badge(FQ_ST[x.status] || FQ_ST.req)}</div><div class="small muted">${fdate(x.date)}${x.ans && x.ans.note ? ' · ' + esc(x.ans.note) : ''}</div></div>`).join('') || '<p class="muted">Chưa có đề nghị.</p>'}</div>`);
}
// Chủ thầu: Tài chính → Đề nghị
function fqView(pid) {
  const list = (S.freq || []).filter(x => !pid || x.projectId === pid).sort((a, b) => (a.status === 'req' ? 0 : 1) - (b.status === 'req' ? 0 : 1) || byDateDesc(a, b));
  return `<p class="small muted mb">Đề nghị của giám sát <b>chưa phải chi phí</b>. Duyệt vật tư → thành phiếu đặt hàng (cam kết) hoặc đã dùng; duyệt chi phí hiện trường → ghi vào nhật ký chi phí.</p>
  <div class="list">${list.map(x => `<div class="card"><div class="row between" style="gap:8px"><div class="grow" style="min-width:0"><b class="clip">${x.kind === 'mat' ? '📦 Đề nghị vật tư' : '🧾 Chi phí hiện trường'}${x.amount ? ' · ' + money(x.amount) : ''}</b><div class="small muted clip">${fdate(x.date)}${pid ? '' : ' · ' + esc(pname(x.projectId))}${x.by ? ' · ' + esc(x.by) : ''}${x.fromAdv ? ' · chi từ tạm ứng' : ''}</div></div>${badge(FQ_ST[x.status] || FQ_ST.req)}</div>
    ${x.kind === 'mat' ? `<ul class="small fq-ul">${x.items.map(i => `<li>${esc(i.name)} — ${fmt(i.qty || 0)} ${esc(i.unit || '')}</li>`).join('')}</ul>` : `<p class="small">${esc(x.desc || '')}${x.vendor ? ' · ' + esc(x.vendor) : ''}</p>`}
    ${x.note ? `<p class="small muted">${esc(x.note)}</p>` : ''}${(x.photos || []).length ? `<div class="thumbs">${x.photos.map(p => `<div class="ph"><img data-ph="${p}" data-act="viewPhoto" alt="Ảnh đề nghị"></div>`).join('')}</div>` : ''}
    ${x.status === 'req' ? `<div class="btns mt"><button class="btn sm primary" data-act="fqOk" data-id="${x.id}">${x.kind === 'mat' ? 'Duyệt & đặt hàng' : 'Duyệt & ghi chi phí'}</button><button class="btn sm danger" data-act="fqRej" data-id="${x.id}">Từ chối</button></div>` : x.ans ? `<p class="small muted mt">${FQ_ST[x.status][0]} ${new Date(x.ans.at).toLocaleDateString('vi-VN')}${x.ans.note ? ': ' + esc(x.ans.note) : ''}${(x.costIds || []).length ? ` · ${x.costIds.length} phiếu chi` : ''}</p>` : ''}</div>`).join('') || '<p class="muted">Chưa có đề nghị nào.</p>'}</div>`;
}
function fqOk(id) {
  const x = (S.freq || []).find(r => r.id === id); if (!x) return;
  const advs = finAdvOpen(x.projectId).filter(a => a.left > 0);
  const el = finSheet(x.kind === 'mat' ? 'Duyệt đề nghị vật tư' : 'Duyệt chi phí hiện trường', `<p class="small muted mb">${esc(pname(x.projectId))} · ${fdate(x.date)}${x.by ? ' · ' + esc(x.by) : ''}</p>
    ${x.kind === 'mat' ? `<div class="fields"><div class="full"><label for="foV">Nhà cung cấp</label><input id="foV"></div><div class="full"><label for="foSt">Tình trạng</label><select id="foSt"><option value="order">Đã đặt hàng, chưa nhận (cam kết)</option><option value="stock">Đã nhận, chưa dùng (tồn)</option><option value="used">Mua về dùng ngay</option></select></div></div>
      ${x.items.map((i, k) => `<div class="row fin-open small" style="gap:8px"><span class="grow">${esc(i.name)} · ${fmt(i.qty || 0)} ${esc(i.unit || '')}</span><input class="right" style="width:120px" data-money inputmode="numeric" data-k="${k}" placeholder="Đơn giá" aria-label="Đơn giá"></div>`).join('')}`
      : `<div class="fields"><div class="full"><label for="foA">Số tiền duyệt (₫)</label><input id="foA" data-money inputmode="numeric" class="right fin-big" value="${fmt(x.amount)}"></div>
        <div class="full"><label>Nhóm chi phí</label><select id="foG">${opt(FIN_GK.map(k => [k, `${k} – ${FIN_G[k]}`]), 'CPC')}</select></div>
        <div class="full"><label for="foP">Thanh toán</label><select id="foP">${advs.map(a => `<option value="adv:${a.rec.id}"${x.fromAdv ? ' selected' : ''}>Trừ vào tạm ứng của ${esc(a.rec.party)} (còn ${short(a.left)})</option>`).join('')}<option value="full"${x.fromAdv && advs.length ? '' : ' selected'}>Công ty đã trả</option><option value="none">Chưa trả (nợ người bán)</option></select></div></div>`}
    <div class="fields mt"><div class="full"><label for="foN">Ghi chú gửi giám sát</label><input id="foN"></div></div>`, `<button class="btn primary" type="submit" form="finF">Duyệt</button>`);
  $('#finF', el).onsubmit = e => {
    e.preventDefault();
    const base = { projectId: x.projectId, date: today(), type: 'chi', fin: 1, at: new Date().toISOString(), freqId: x.id, payer: 'co' }, ids = [];
    if (x.kind === 'mat') {
      const st = $('#foSt', el).value, vendor = $('#foV', el).value.trim(), prices = x.items.map((i, k) => num($(`[data-k="${k}"]`, el).value));
      if (prices.some(p => !p)) return toast('Nhập đơn giá cho từng vật tư');
      for (const [k, i] of x.items.entries()) {
        const price = prices[k];
        const amount = Math.round(price * (+i.qty || 1)), c = { id: uid(), ...base, grp: 'VL', cat: 'Vật tư', desc: i.name, vendor, qty: i.qty, unit: i.unit, price, amount, st, paidNow: 0 };
        S.costs.push(c); ids.push(c.id);
      }
    } else {
      const amount = num($('#foA', el).value), pay = $('#foP', el).value, grp = $('#foG', el).value; if (!amount) return toast('Nhập số tiền');
      const c = { id: uid(), ...base, date: x.date, grp, cat: FIN_CAT[grp], desc: x.desc || 'Chi phí hiện trường', vendor: x.vendor || '', amount, st: 'used', paidNow: pay === 'full' ? amount : 0, note: x.note || '' };
      S.costs.push(c); ids.push(c.id);
      if (pay.startsWith('adv:')) {
        const a = S.costs.find(r => r.id === pay.slice(4)), left = (finAdvOpen(a.projectId).find(o => o.rec.id === a.id) || { left: 0 }).left, v = Math.max(0, Math.min(amount, left));
        if (v) a.allocs = [...(a.allocs || []), { ref: 'c:' + c.id, amount: v }];
        if (v < amount) toast(`Tạm ứng chỉ còn ${money(left)} — phần ${money(amount - v)} ghi là chưa trả`);
      }
    }
    Object.assign(x, { status: 'done', costIds: ids, ans: { at: new Date().toISOString(), by: meName(), note: $('#foN', el).value.trim() } });
    closeSheet(); save(); render(); toast(`Đã duyệt — ${ids.length} phiếu chi`);
  };
}

// ---------- Vật tư: dùng một phần / điều chuyển / trả hàng / hao hụt ----------
const FM_OP = { use: 'Ghi đã dùng một phần', xfer: 'Điều chuyển sang công trình khác', ret: 'Trả hàng cho nhà cung cấp', loss: 'Ghi hao hụt' };
function finMatOp(id, op) {
  const c = S.costs.find(x => x.id === id); if (!c) return;
  const q = +c.qty || 0, basis = q ? `${fmt(q)} ${esc(c.unit || '')}` : money(c.amount);
  const el = finSheet(FM_OP[op], `<p class="small mb"><b>${esc(c.desc || '')}</b> · ${esc(pname(c.projectId))}<br>Hiện có: ${basis} · ${esc(FIN_ST[c.st || 'used'])}</p><div class="fields">
    <div class="full"><label for="fmQ">${q ? `Số lượng (${esc(c.unit || '')})` : 'Giá trị (₫)'}</label><input id="fmQ" inputmode="decimal"${q ? '' : ' data-money'}></div>
    ${op === 'xfer' ? `<div class="full"><label for="fmP">Sang công trình</label><select id="fmP">${opt(finProjOpts(false).filter(([k]) => k !== c.projectId), '')}</select></div>` : ''}
    <div class="full"><label for="fmN">Ghi chú</label><input id="fmN"></div></div>`, `<button class="btn primary" type="submit" form="finF">Lưu</button>`);
  $('#finF', el).onsubmit = e => {
    e.preventDefault();
    const raw = $('#fmQ', el).value, part = q ? dec(raw) : num(raw), whole = q || +c.amount;
    if (!part || part > whole + 1e-9) return toast(`Nhập số từ 0 tới ${q ? fmt(q) : money(c.amount)}`);
    const k = part / whole, note = $('#fmN', el).value.trim(), hist = { at: new Date().toISOString(), v: { amount: c.amount, qty: c.qty, st: c.st, projectId: c.projectId }, why: FM_OP[op] + (note ? ': ' + note : '') };
    const share = f => Math.round((+c[f] || 0) * k);
    const piece = { ...c, id: uid(), hist: [], docId: c.docId, amount: share('amount'), vat: share('vat'), paidNow: c.paidNow === undefined ? undefined : share('paidNow'), qty: q ? part : '', splitOf: c.id, at: new Date().toISOString(), note };
    const shrink = () => { c.amount -= piece.amount; c.vat = (+c.vat || 0) - piece.vat; if (c.paidNow !== undefined) c.paidNow = (+c.paidNow || 0) - (piece.paidNow || 0); if (q) c.qty = Math.round((q - part) * 1e6) / 1e6; c.hist = [...(c.hist || []), hist]; };
    if (op === 'ret') { shrink(); toast('Đã ghi trả hàng — giảm giá trị và công nợ'); }
    else {
      if (k >= 1 - 1e-9 && op !== 'xfer') { c.hist = [...(c.hist || []), hist]; c.st = 'used'; if (op === 'loss') c.loss = true; }
      else {
        shrink();
        if (op === 'xfer') { const to = $('#fmP', el).value; if (!to) return toast('Chọn công trình nhận'); Object.assign(piece, { projectId: to, st: c.st === 'order' ? 'order' : 'stock', xferFrom: c.projectId, desc: (c.desc || '') + ' (điều chuyển)' }); }
        else Object.assign(piece, { st: 'used', loss: op === 'loss' || undefined, desc: (c.desc || '') + (op === 'loss' ? ' (hao hụt)' : '') });
        S.costs.push(piece);
        // Phần đã trả bằng các lần trả tiền / tạm ứng (đối trừ vào phiếu gốc) chia theo tỷ lệ sang phiếu mới
        for (const pay of S.costs) if (pay.type === 'pay' && !pay.void) for (const al of [...(pay.allocs || [])]) if (al.ref === 'c:' + c.id) { const mv = Math.round(al.amount * k); if (mv) { al.amount -= mv; pay.allocs.push({ ref: 'c:' + piece.id, amount: mv }); } }
      }
      toast('Đã lưu');
    }
    closeSheet(); save(); render();
  };
}

// ===================== 2.6 Tạm ứng công trường =====================
function finAdvOpen(pid) {
  return S.costs.filter(x => x.type === 'pay' && x.adv === 'site' && !x.void && (!pid || x.projectId === pid)).map(a => {
    const settled = sum(a.allocs || [], al => al.amount), back = sum(a.back || [], b => b.amount);
    return { rec: a, settled, back, left: a.amount - settled - back };
  });
}
function finAdvHTML(pid) {
  const list = finAdvOpen(pid).sort((a, b) => b.left - a.left || byDateDesc(a.rec, b.rec));
  return `<div class="card mb"><div class="row between" style="gap:8px"><b class="small">Tạm ứng công trường</b><button class="btn sm" data-act="finAdv">+ Tạm ứng</button></div>
    ${list.map(a => `<div class="fin-open small"><div class="row between" style="gap:8px"><span class="grow clip">${esc(a.rec.party || '—')} · ${fdate(a.rec.date)}${pid ? '' : ' · ' + esc(pname(a.rec.projectId))}</span><b class="num">${money(a.rec.amount)}</b></div>
      <div class="row between" style="gap:8px"><span class="muted">Đã quyết toán ${short(a.settled)}${a.back ? ` · hoàn ${short(a.back)}` : ''} · <b class="${a.left > 0 ? 'neg' : ''}">còn ${short(a.left)}</b></span>${a.left > 0 ? `<span class="btns"><button class="btn sm" data-act="finAdvSet" data-id="${a.rec.id}">Quyết toán</button><button class="btn sm" data-act="finAdvBack" data-id="${a.rec.id}">Hoàn ứng</button></span>` : '<span class="badge green">Đã quyết toán xong</span>'}</div></div>`).join('') || '<p class="small muted">Chưa có tạm ứng.</p>'}</div>`;
}
function finAdv() {
  if (!needProject()) return;
  const el = finSheet('Tạm ứng công trường', `<div class="fields"><div class="full"><label for="adA">Số tiền (₫) *</label><input id="adA" data-money inputmode="numeric" class="right fin-big"></div>
    <div class="full"><label for="adW">Người nhận (giám sát / chỉ huy trưởng) *</label><input id="adW" list="adWL"><datalist id="adWL">${[...new Set(S.costs.filter(x => x.adv === 'site').map(x => x.party))].map(x => `<option value="${esc(x)}">`).join('')}</datalist></div>
    <div><label for="adP">Công trình</label><select id="adP">${opt(finProjOpts(false), S.ui.pid || (finActive()[0] || {}).id)}</select></div><div><label for="adD">Ngày</label><input id="adD" type="date" value="${today()}"></div>
    <div class="full"><label for="adM">Hình thức</label><select id="adM"><option value="cash">Tiền mặt</option><option value="bank">Chuyển khoản</option></select></div></div>
    <p class="small muted mt">Tạm ứng là dòng tiền, <b>chưa phải chi phí</b>. Chi phí ghi nhận khi quyết toán bằng các khoản chi có chứng từ.</p>`, `<button class="btn primary" type="submit" form="finF">Lưu</button>`);
  $('#finF', el).onsubmit = e => {
    e.preventDefault();
    const a = num($('#adA', el).value), w = $('#adW', el).value.trim(); if (!a) return toast('Nhập số tiền'); if (!w) return toast('Nhập người nhận');
    S.costs.push({ id: uid(), projectId: $('#adP', el).value, date: $('#adD', el).value || today(), type: 'pay', adv: 'site', amount: a, party: w, method: $('#adM', el).value, allocs: [], back: [], desc: 'Tạm ứng công trường ' + w, cat: '', fin: 1, at: new Date().toISOString() });
    closeSheet(); save(); render(); toast('Đã ghi tạm ứng');
  };
}
function finAdvSet(id) {
  const a = S.costs.find(x => x.id === id); if (!a) return;
  const left0 = finAdvOpen(a.projectId).find(x => x.rec.id === id).left;
  const items = finOpen(a.projectId).filter(o => o.kind === 'c' && o.left > 0);
  const el = finSheet('Quyết toán tạm ứng', `<p class="small mb">${esc(a.party)} · tạm ứng ${money(a.amount)} · còn <b>${money(left0)}</b></p>
    <p class="small muted mb">Chọn các khoản chi (chưa trả) được thanh toán bằng tiền tạm ứng này. Chưa có khoản chi thì ghi chi phí trước (Nhật ký chi phí, chọn "Chưa trả").</p>
    ${items.map(o => `<label class="row fin-open small" style="gap:8px"><input type="checkbox" data-r="${o.ref}" data-l="${o.left}"><span class="grow clip">${esc(o.label)}${o.party ? ' · ' + esc(o.party) : ''} · ${fdate(o.date)}</span><b class="num">${short(o.left)}</b></label>`).join('') || '<p class="small muted">Không có khoản chi chưa trả.</p>'}`,
    `<button class="btn primary" type="submit" form="finF">Quyết toán</button>`);
  $('#finF', el).onsubmit = e => {
    e.preventDefault();
    let rest = left0; const add = [];
    for (const cb of $$('[data-r]', el)) if (cb.checked) { const v = Math.min(rest, +cb.dataset.l); if (v > 0) { add.push({ ref: cb.dataset.r, amount: v }); rest -= v; } }
    if (!add.length) return toast('Chọn khoản chi');
    a.allocs = [...(a.allocs || []), ...add]; closeSheet(); save(); render(); toast(`Đã quyết toán ${money(left0 - rest)}`);
  };
}
function finAdvBack(id) {
  const a = S.costs.find(x => x.id === id); if (!a) return;
  const left = finAdvOpen(a.projectId).find(x => x.rec.id === id).left;
  const v = num(prompt(`Số tiền ${a.party} hoàn lại (tối đa ${fmt(left)} ₫):`, fmt(left)) || '');
  if (!v) return; if (v > left) return toast('Lớn hơn số còn lại');
  a.back = [...(a.back || []), { date: today(), amount: v }]; save(); render(); toast('Đã ghi hoàn ứng');
}

// ===================== 2.7 Đối chiếu thanh toán hợp đồng =====================
function finRecon(pid) {
  const ps = typeof payStages === 'function' ? payStages(pid) : null;
  if (!ps) return null;
  return ps.stages.map(s => ({ ...s, late: s.state === 'due' && s.dueDate ? Math.floor((Date.now() - Date.parse(s.dueDate)) / 864e5) : 0 }));
}
function finReconHTML(pid) {
  const st = finRecon(pid);
  if (!st) return '<div class="card mb"><div class="bold small">Đối chiếu thanh toán hợp đồng</div><p class="small muted mt">Công trình chưa có lịch thanh toán (Tiến độ → Thanh toán theo tiến độ). Doanh thu nghiệm thu nhập tay trong Thiết lập.</p></div>';
  const lab = s => (s.state === 'paid' ? '<span class="badge green">Đã thu</span>' : s.state === 'due' ? `<span class="badge ${s.late > 7 ? 'red' : 'orange'}">Đến hạn${s.late > 0 ? ` ${s.late} ngày` : ''}</span>` : s.state === 'manual' ? '<span class="badge">Thu khi đến hạn</span>' : '<span class="badge">Chưa tới</span>');
  return `<div class="card mb"><div class="bold small mb">Đối chiếu thanh toán hợp đồng</div>${st.map(s => `<div class="fin-open small"><div class="row between" style="gap:8px"><span class="grow clip"><b>${esc(s.cap)}</b> ${esc(s.title || '')}</span><b class="num">${short(s.amount)}</b></div><div class="row between" style="gap:8px"><span class="muted clip">${s.link === 'sign' ? 'Tạm ứng (không tính doanh thu nghiệm thu)' : esc(s.when || '')}${s.task && s.task.done ? ` · nghiệm thu ${fdate(s.task.doneDate || '')}` : ''}${s.paid && s.paid.date ? ` · thu ${fdate(s.paid.date)}` : ''}</span>${lab(s)}</div></div>`).join('')}</div>`;
}

// ===================== Cảnh báo bổ sung =====================
function finWarn2(r) {
  const w = [], add = (lv, text, go) => w.push({ lv, text, go }), pid = r.p.id, set = finSet(), f = r.f || {};
  const cs = S.costs.filter(c => c.projectId === pid);
  // 6. vật tư vượt định mức
  for (const n of f.norms || []) {
    const used = sum(cs.filter(c => finIsCost(c) && c.qty && (c.desc || '').toLowerCase().includes(n.name.toLowerCase()) && (!n.unit || (c.unit || '').toLowerCase() === n.unit.toLowerCase())), c => +c.qty);
    if (+n.qty && used > +n.qty) add('red', `Vật tư "${n.name}" đã dùng ${fmt(used)} ${n.unit || ''} vượt định mức ${fmt(n.qty)}`, 'log');
  }
  // Ngân sách theo mã công tác (mức 2)
  for (const k of f.codes || []) { const u = sum(cs.filter(c => (finIsCost(c) || finIsCommit(c)) && (c.code || '').toLowerCase() === k.code.toLowerCase()), finCostVal); if (+k.amount && u > +k.amount) add('red', `Mã ${k.code}${k.name ? ' – ' + k.name : ''}: ${short(u)} vượt ngân sách ${short(+k.amount)}`, 'log'); }
  // 10. tạm ứng công trường chưa quyết toán
  const old = finAdvOpen(pid).filter(a => a.left > 0 && a.rec.date < isoD(new Date(Date.now() - set.staleDays * 864e5)));
  if (old.length) add('yellow', `${old.length} khoản tạm ứng công trường quá ${set.staleDays} ngày chưa quyết toán (${short(sum(old, a => a.left))})`, 'cash');
  // 2.7 đợt thanh toán đến hạn chưa thu
  const due = (finRecon(pid) || []).filter(s => s.state === 'due');
  if (due.length) add(due.some(s => s.late > 7) ? 'red' : 'yellow', `${due.length} đợt thanh toán đến hạn chưa thu (${short(sum(due, s => s.amount))})`, 'ov');
  // Đề nghị chờ duyệt
  const fq = (S.freq || []).filter(x => x.projectId === pid && x.status === 'req').length;
  if (fq) add('yellow', `${fq} đề nghị của giám sát chờ duyệt`, 'req');
  return w;
}

// ===================== 3. Phân bổ chi phí chung, số dư, dòng tiền =====================
const finOhFor = pid => sum(S.costs.filter(x => x.type === 'oh' && !x.void), x => sum((x.lines || []).filter(l => l.pid === pid), l => l.amount));
const finOhTotal = () => sum(S.costs.filter(x => x.type === 'oh' && !x.void), x => sum(x.lines || [], l => l.amount));
function finOh() {
  const co = finCalc(FIN_CO), left = (co ? co.G : 0) - finOhTotal(), ps = S.projects.filter(p => p.status === 'active');
  const el = finSheet('Phân bổ chi phí chung công ty', `<p class="small mb">Chi phí quản lý chung: ${money(co ? co.G : 0)} · đã phân bổ ${money(finOhTotal())} · <b>còn ${money(left)}</b></p>
    <p class="small muted mb">Phân bổ để xem lãi / lỗ công trình sau chi phí chung. Phần đã phân bổ không bị trừ lần nữa ở lợi nhuận toàn công ty.</p>
    ${ps.map(p => `<div class="row fin-open small" style="gap:8px"><span class="grow clip">${esc(p.name)}</span><input class="right" style="width:140px" data-money inputmode="numeric" data-p="${p.id}" aria-label="Số phân bổ"></div>`).join('')}
    <button type="button" class="btn sm mt" id="ohEq">Chia đều phần còn lại</button><div class="fields mt"><div class="full"><label for="ohN">Ghi chú (VD: tháng 12/2026)</label><input id="ohN"></div></div>`,
    `<button class="btn primary" type="submit" form="finF">Phân bổ</button>`);
  $('#ohEq', el).onclick = () => { const n = ps.length; if (!n || left <= 0) return; $$('[data-p]', el).forEach((i, k) => { i.value = fmt(Math.floor(left / n) + (k === 0 ? left - Math.floor(left / n) * n : 0)); }); };
  $('#finF', el).onsubmit = e => {
    e.preventDefault();
    const lines = $$('[data-p]', el).map(i => ({ pid: i.dataset.p, amount: num(i.value) })).filter(l => l.amount > 0), t = sum(lines, l => l.amount);
    if (!t) return toast('Nhập số phân bổ'); if (t > left) return toast('Vượt phần chi phí chung còn lại');
    S.costs.push({ id: uid(), projectId: FIN_CO, date: today(), type: 'oh', lines, amount: t, desc: 'Phân bổ chi phí chung ' + $('#ohN', el).value.trim(), cat: '', fin: 1, at: new Date().toISOString() });
    closeSheet(); save(); render(); toast('Đã phân bổ');
  };
}
// Số dư tiền mặt / ngân hàng (từ số dư đầu kỳ)
function finBal() {
  const o = finSet().open; if (!o || !o.date) return null;
  const b = { cash: +o.cash || 0, bank: +o.bank || 0 }, m = x => (x === 'bank' ? 'bank' : 'cash');
  for (const c of S.costs) {
    if (c.void || (c.date || '') < o.date) continue;
    if (c.type === 'thu') b[m(c.method)] += +c.amount || 0;
    else if (c.type === 'pay') { b[m(c.method)] -= +c.amount || 0; for (const k of c.back || []) if (k.date >= o.date) b[m(c.method)] += k.amount; }
    else if (finOwes(c)) b[m(c.method)] -= finPaidNow(c);
  }
  return { ...b, date: o.date };
}
function finOpenBal() {
  const o = finSet().open || {};
  const el = finSheet('Số dư đầu kỳ', `<div class="fields"><div class="full"><label for="obD">Tính từ ngày</label><input id="obD" type="date" value="${o.date || today()}"></div>
    <div><label for="obC">Tiền mặt (₫)</label><input id="obC" data-money inputmode="numeric" class="right" value="${o.cash ? fmt(o.cash) : ''}"></div><div><label for="obB">Ngân hàng (₫)</label><input id="obB" data-money inputmode="numeric" class="right" value="${o.bank ? fmt(o.bank) : ''}"></div></div>
    <p class="small muted mt">Khoản chi ghi "Đã trả" lúc nhập được tính là tiền mặt.</p>`, `<button class="btn primary" type="submit" form="finF">Lưu</button>`);
  $('#finF', el).onsubmit = e => { e.preventDefault(); S.settings.fin = { ...(S.settings.fin || {}), open: { date: $('#obD', el).value || today(), cash: num($('#obC', el).value), bank: num($('#obB', el).value) } }; closeSheet(); save(); render(); toast('Đã lưu số dư đầu kỳ'); };
}
// Dòng tiền theo tháng (6 tháng gần nhất)
function finFlow(months = 6, pid = '') {
  const now = new Date(), keys = Array.from({ length: months }, (_, i) => { const d = new Date(now.getFullYear(), now.getMonth() - (months - 1 - i), 1); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; });
  const row = Object.fromEntries(keys.map(k => [k, { inn: 0, out: 0 }]));
  for (const c of S.costs) {
    if (c.void || (pid && c.projectId !== pid)) continue;
    const k = (c.date || '').slice(0, 7);
    if (c.type === 'thu' && row[k]) row[k].inn += +c.amount || 0;
    else if (c.type === 'pay') { if (row[k]) row[k].out += +c.amount || 0; for (const b of c.back || []) { const kb = (b.date || '').slice(0, 7); if (row[kb]) row[kb].out -= b.amount; } }
    else if (finOwes(c) && row[k]) row[k].out += finPaidNow(c);
  }
  return keys.map(k => ({ k, ...row[k] }));
}
function finFlowChart(data) {
  const W = 640, H = 200, P = { l: 8, r: 8, t: 14, b: 26 }, max = Math.max(1, ...data.flatMap(d => [d.inn, d.out]));
  const gw = (W - P.l - P.r) / data.length, bw = Math.min(26, gw / 2 - 6), y = v => H - P.b - v / max * (H - P.t - P.b);
  const bar = (x, v, cls, label) => { const top = y(v), h = H - P.b - top; return h > 0 ? `<path class="${cls}" d="M${x},${H - P.b} V${top + Math.min(4, h)} Q${x},${top} ${x + Math.min(4, bw / 2)},${top} H${x + bw - Math.min(4, bw / 2)} Q${x + bw},${top} ${x + bw},${top + Math.min(4, h)} V${H - P.b} Z"><title>${label}</title></path>` : ''; };
  const ml = k => `T${+k.slice(5)}/${k.slice(2, 4)}`;
  return `<figure class="fin-chart" aria-label="Dòng tiền theo tháng"><figcaption class="row between small"><b>Dòng tiền 6 tháng</b><span class="fin-leg"><i class="in"></i>Tiền thu <i class="out"></i>Tiền chi</span></figcaption>
    <svg viewBox="0 0 ${W} ${H}" role="img" preserveAspectRatio="none"><line class="base" x1="${P.l}" x2="${W - P.r}" y1="${H - P.b}" y2="${H - P.b}"/>
    ${data.map((d, i) => { const x0 = P.l + i * gw + gw / 2 - bw - 1; return `<g class="fin-col">${bar(x0, d.inn, 'in', `${ml(d.k)} · thu ${money(d.inn)}`)}${bar(x0 + bw + 2, d.out, 'out', `${ml(d.k)} · chi ${money(d.out)}`)}<rect class="hit" x="${P.l + i * gw}" y="0" width="${gw}" height="${H}"><title>${ml(d.k)}: thu ${money(d.inn)} · chi ${money(d.out)} · ròng ${money(d.inn - d.out)}</title></rect><text x="${P.l + i * gw + gw / 2}" y="${H - 8}" text-anchor="middle">${ml(d.k)}</text></g>`; }).join('')}</svg>
    <details class="small"><summary>Xem bảng số liệu</summary><table class="fin-tbl"><thead><tr><th>Tháng</th><th>Thu</th><th>Chi</th><th>Ròng</th></tr></thead><tbody>${data.map(d => `<tr><td>${ml(d.k)}</td><td class="num">${fmt(d.inn)}</td><td class="num">${fmt(d.out)}</td><td class="num ${d.inn - d.out < 0 ? 'neg' : ''}">${fmt(d.inn - d.out)}</td></tr>`).join('')}</tbody></table></details></figure>`;
}
function finDash2() {
  const b = finBal(), own = !finAcct();
  return `<div class="card mb">${finFlowChart(finFlow())}</div>
  <div class="card mb"><div class="row between wrap" style="gap:8px"><b class="small">Quỹ tiền</b><span class="btns">${own ? '<button class="btn sm" data-act="finOpenBal">Số dư đầu kỳ</button>' : ''}<button class="btn sm" data-act="finOh">Phân bổ chi phí chung</button></span></div>
    ${b ? `<div class="fin-grid small mt">${finRow('Tiền mặt', money(b.cash), b.cash < 0 ? 'neg' : '')}${finRow('Ngân hàng', money(b.bank), b.bank < 0 ? 'neg' : '')}</div><p class="small muted">Tính từ số dư ngày ${fdate(b.date)}.</p>` : '<p class="small muted mt">Nhập số dư đầu kỳ để theo dõi tiền mặt / ngân hàng.</p>'}</div>`;
}

// ===================== 3. Báo cáo tuần / tháng =====================
const inR = (d, a, b) => d && d >= a && d <= b;
function finCostIn(pid, a, b) {
  const g = { VL: 0, NC: 0, MTC: 0, CPC: 0 };
  for (const c of S.costs) {
    if (pid && c.projectId !== pid) continue;
    if (finIsCost(c) && inR(c.date, a, b)) g[finGrp(c)] += finCostVal(c);
    if (c.type === 'sub' && !c.void) for (const x of c.acc || []) if (inR(x.date, a, b)) g[FIN_GK.includes(c.grp) ? c.grp : 'NC'] += +x.amount || 0;
  }
  for (const x of S.attend || []) if ((!pid || x.projectId === pid) && x.ok && inR(x.date, a, b)) g.NC += attPay(x) || 0;
  return g;
}
function finCashIn(pid, a, b) {
  let inn = 0, out = 0, newDebt = 0;
  for (const c of S.costs) {
    if (c.void || (pid && c.projectId !== pid)) continue;
    if (c.type === 'thu' && inR(c.date, a, b)) inn += +c.amount || 0;
    if (c.type === 'pay') { if (inR(c.date, a, b)) out += +c.amount || 0; for (const k of c.back || []) if (inR(k.date, a, b)) out -= k.amount; }
    if (finOwes(c) && inR(c.date, a, b)) { out += finPaidNow(c); newDebt += finGross(c) - finPaidNow(c); }
  }
  return { inn, out, newDebt };
}
function finWeekRep(pid, wk) {
  const r = finCalc(pid), a = wk[0], b = wk[6], g = finCostIn(pid, a, b), cash = finCashIn(pid, a, b), tot = FIN_GK.reduce((t, k) => t + g[k], 0);
  return { r, a, b, g, cash, tot, labor: g.NC, subs: sum(S.costs.filter(c => c.type === 'sub' && c.projectId === pid && !c.void), c => sum((c.acc || []).filter(x => inR(x.date, a, b)), x => x.amount)) };
}
function finMonthRep(m) {
  const a = m + '-01', d = new Date(+m.slice(0, 4), +m.slice(5), 0), b = `${m}-${pad(d.getDate())}`;
  const rs = S.projects.map(p => finCalc(p.id)).filter(r => r && (r.C !== null || r.G || r.E)), co = finCalc(FIN_CO);
  const byCt = {}; for (const r of rs) { const k = r.ctype || ''; const x = byCt[k] = byCt[k] || { n: 0, C: 0, K: 0, nK: 0 }; x.n++; if (r.K !== null) { x.C += r.C; x.K += r.K; x.nK++; } }
  const coM = sum(S.costs.filter(c => c.projectId === FIN_CO && finIsCost(c) && inR(c.date, a, b)), finCostVal);
  const cash = finCashIn('', a, b), cost = finCostIn('', a, b);
  const pay = new Map(); for (const x of S.attend || []) if (x.ok && inR(x.date, a, b) && x.u !== 'off') { const o = pay.get(x.workerId) || { cong: 0, tien: 0 }; o.cong += attUnits(x); o.tien += attPay(x) || 0; pay.set(x.workerId, o); }
  for (const c of S.costs) if (c.type === 'pay' && !c.void && inR(c.date, a, b)) for (const al of c.allocs || []) if (al.ref.startsWith('w:')) { const wid = al.ref.slice(2).split('@')[0], o = pay.get(wid) || { cong: 0, tien: 0 }; o.tra = (o.tra || 0) + al.amount; pay.set(wid, o); }
  const ks = rs.filter(r => r.K !== null).sort((x, y) => y.L - x.L);
  return { m, a, b, rs, byCt, coM, coG: co ? co.G : 0, ohAlloc: finOhTotal(), cash, cost, pay, top: ks.slice(0, 3), low: ks.slice(-3).reverse(), flow: finFlow(6) };
}
function finRepView(pid) {
  const mode = S.ui.frep || (pid ? 'w' : 'm');
  const head = `<div class="chips" style="margin-bottom:10px"><button class="chip ${mode === 'w' ? 'on' : ''}" data-act="finRep" data-id="w">Báo cáo tuần công trình</button><button class="chip ${mode === 'm' ? 'on' : ''}" data-act="finRep" data-id="m">Báo cáo tháng công ty</button></div>`;
  if (mode === 'w') {
    if (!pid || pid === FIN_CO) return head + '<p class="muted">Chọn một công trình ở ô "Dự án" phía trên.</p>';
    const { wk, html } = attWeekNav();
    return head + html + `<div class="btns mb"><button class="btn sm" data-act="finRepPrint" data-id="w">🖨 In / lưu PDF</button><button class="btn sm" data-act="finRepXlsx" data-id="w">⬇ Excel</button></div><div class="card">${finWeekHTML(finWeekRep(pid, wk))}</div>`;
  }
  const m = S.ui.fmonth || today().slice(0, 7);
  return head + `<div class="row between mb" style="gap:8px"><button class="btn sm" data-act="finMonth" data-id="-1" aria-label="Tháng trước">‹</button><b class="small">Tháng ${+m.slice(5)}/${m.slice(0, 4)}</b><button class="btn sm" data-act="finMonth" data-id="1" aria-label="Tháng sau">›</button></div>
    <div class="btns mb"><button class="btn sm" data-act="finRepPrint" data-id="m">🖨 In / lưu PDF</button><button class="btn sm" data-act="finRepXlsx" data-id="m">⬇ Excel</button></div><div class="card">${finMonthHTML(finMonthRep(m))}</div>`;
}
const tr = (k, v, cls = '') => `<tr${cls ? ` class="${cls}"` : ''}><td>${k}</td><td class="num">${v}</td></tr>`;
const nv = v => (v === null ? 'chưa đủ dữ liệu' : money(v));
function finWeekHTML(x) {
  const r = x.r;
  return `<h3 class="fin-rh">BÁO CÁO TUẦN — ${esc(r.p.name)}</h3><p class="small muted">Tuần ${fdate(x.a)} – ${fdate(x.b)} · ${FIN_CT[r.ctype] ? FIN_CT[r.ctype].name : 'Chưa phân loại hợp đồng'} · lập ${fdate(today())}</p>
  <table class="fin-tbl"><tbody>
    ${tr('<b>Chi phí phát sinh trong tuần</b>', `<b>${money(x.tot)}</b>`)}${tr('— Vật liệu (VL)', money(x.g.VL))}${tr('— Nhân công (NC, gồm chấm công + nghiệm thu khoán)', money(x.g.NC))}${tr('&nbsp;&nbsp;trong đó tổ đội khoán', money(x.subs))}${tr('— Máy thi công (MTC)', money(x.g.MTC))}${tr('— Chi phí chung (CPC)', money(x.g.CPC))}
    ${tr('<b>Chi phí lũy kế</b>', `<b>${money(r.G)}</b>`)}${tr('Chi phí cam kết chưa phát sinh', money(r.H))}
    ${tr('Tiền thu trong tuần', money(x.cash.inn))}${tr('Tiền chi trong tuần', money(x.cash.out))}${tr('Công nợ mới phát sinh trong tuần', money(x.cash.newDebt))}${tr('Còn phải trả (lũy kế)', money(r.AP))}
    ${tr('Ngân sách còn lại (F − G − H)', r.F === null ? 'chưa có ngân sách' : money(r.F - r.G - r.H), r.F !== null && r.F - r.G - r.H < 0 ? 'neg' : '')}
    ${tr('Lợi nhuận dự báo', nv(r.K) + (r.L !== null ? ` (${finPct(r.L)})` : ''), r.K !== null && r.K < 0 ? 'neg' : '')}
  </tbody></table>
  <div class="fin-rsec"><b>Cảnh báo cần xử lý</b>${r.warn.length ? `<ul>${r.warn.map(w => `<li class="${w.lv}">${w.lv === 'red' ? '🔴' : '🟡'} ${esc(w.text)}</li>`).join('')}</ul>` : '<p>🟢 Trong kiểm soát.</p>'}</div>`;
}
function finMonthHTML(x) {
  const Ks = x.rs.filter(r => r.K !== null), sK = sum(Ks, r => r.K);
  return `<h3 class="fin-rh">BÁO CÁO THÁNG ${+x.m.slice(5)}/${x.m.slice(0, 4)} — TOÀN CÔNG TY</h3><p class="small muted">${esc(S.settings.company || '')} · lập ${fdate(today())}</p>
  <table class="fin-tbl"><tbody>${tr('Chi phí công trình phát sinh trong tháng', money(FIN_GK.reduce((t, k) => t + x.cost[k], 0)))}${tr('Chi phí quản lý chung trong tháng', money(x.coM))}${tr('Tiền thu trong tháng', money(x.cash.inn))}${tr('Tiền chi trong tháng', money(x.cash.out))}${tr('Dòng tiền ròng trong tháng', money(x.cash.inn - x.cash.out), x.cash.inn - x.cash.out < 0 ? 'neg' : '')}
    ${tr('Phải thu chủ đầu tư', money(sum(x.rs.filter(r => r.AR !== null), r => Math.max(0, r.AR))))}${tr('Phải trả NCC / tổ đội / lương', money(sum(x.rs, r => r.AP)))}
    ${tr(`Lợi nhuận dự báo các công trình (${Ks.length}/${x.rs.length} đủ dữ liệu)`, Ks.length ? money(sK) : 'chưa đủ dữ liệu')}${tr('Chi phí chung công ty chưa phân bổ', money(x.coG - x.ohAlloc))}${tr(`<b>Lợi nhuận dự báo toàn công ty</b>${Ks.length && Ks.length < x.rs.length ? ' <small>(chỉ gồm công trình đủ dữ liệu)</small>' : ''}`, Ks.length ? `<b>${money(sK - (x.coG - x.ohAlloc))}</b>` : 'chưa đủ dữ liệu')}
    ${(() => { const Ns = x.rs.filter(r => r.N !== null); return tr(`Lãi gộp đã thực hiện (${Ns.length} công trình đủ dữ liệu)`, Ns.length ? money(sum(Ns, r => r.N)) : 'chưa đủ dữ liệu'); })()}</tbody></table>
  <div class="fin-rsec"><b>Từng công trình</b><table class="fin-tbl"><thead><tr><th>Công trình</th><th>Doanh thu dự kiến</th><th>Chi phí lũy kế</th><th>Lợi nhuận dự báo</th><th>Biên</th></tr></thead><tbody>${x.rs.map(r => `<tr><td>${esc(r.p.name)}</td><td class="num">${r.C === null ? '—' : fmt(r.C)}</td><td class="num">${fmt(r.G)}</td><td class="num ${r.K !== null && r.K < 0 ? 'neg' : ''}">${r.K === null ? 'chưa đủ' : fmt(r.K)}</td><td class="num">${finPct(r.L)}</td></tr>`).join('')}</tbody></table></div>
  <div class="fin-rsec"><b>Hiệu quả theo loại hợp đồng</b><table class="fin-tbl"><thead><tr><th>Loại</th><th>Số công trình</th><th>Biên lợi nhuận dự báo</th></tr></thead><tbody>${Object.entries(x.byCt).map(([k, v]) => `<tr><td>${k ? FIN_CT[k].name : 'Chưa phân loại'}</td><td class="num">${v.n}</td><td class="num">${v.nK ? finPct(v.K / v.C * 100) : 'chưa đủ'}</td></tr>`).join('')}</tbody></table></div>
  ${x.top.length ? `<div class="fin-rsec"><b>Biên cao nhất:</b> ${x.top.map(r => `${esc(r.p.name)} (${finPct(r.L)})`).join(' · ')}<br><b>Biên thấp nhất:</b> ${x.low.map(r => `${esc(r.p.name)} (${finPct(r.L)})`).join(' · ')}</div>` : ''}
  <div class="fin-rsec"><b>Lương công nhân trong tháng</b>${x.pay.size ? `<table class="fin-tbl"><thead><tr><th>Công nhân</th><th>Công</th><th>Tiền công</th><th>Đã trả / ứng</th></tr></thead><tbody>${[...x.pay].map(([w, o]) => `<tr><td>${esc(wName(w))}</td><td class="num">${fmt(o.cong)}</td><td class="num">${fmt(o.tien)}</td><td class="num">${fmt(o.tra || 0)}</td></tr>`).join('')}</tbody></table>` : '<p class="small muted">Không có chấm công.</p>'}</div>
  <div class="fin-rsec"><b>Dòng tiền 6 tháng</b><table class="fin-tbl"><thead><tr><th>Tháng</th><th>Thu</th><th>Chi</th><th>Ròng</th></tr></thead><tbody>${x.flow.map(d => `<tr><td>${+d.k.slice(5)}/${d.k.slice(0, 4)}</td><td class="num">${fmt(d.inn)}</td><td class="num">${fmt(d.out)}</td><td class="num">${fmt(d.inn - d.out)}</td></tr>`).join('')}</tbody></table></div>`;
}
function finRepPrint(mode) {
  const pid = S.ui.pid, body = mode === 'w' ? finWeekHTML(finWeekRep(pid, weekOf(S.ui.fweek || today()))) : finMonthHTML(finMonthRep(S.ui.fmonth || today().slice(0, 7)));
  printHTML(`<div class="fin-print">${typeof HN_LOGO !== 'undefined' ? HN_LOGO : ''}${companyHead()}${body}<p class="small" style="margin-top:24px">Báo cáo nội bộ — không gửi chủ đầu tư.</p></div>`);
}
function finRepXlsx(mode) {
  const wb = XL.book(), ti = wb.style({ b: 1, sz: 14 }), th = wb.style({ b: 1, color: 'FFFFFF', fill: '2AA8E0', border: 1, wrap: 1 }), tx = wb.style({ border: 1, wrap: 1 }), m = wb.style({ border: 1, fmt: 3 });
  const put = (sh, r, row, st) => row.forEach((v, i) => sh.put(r, i, v, st || (typeof v === 'number' ? m : tx)));
  if (mode === 'w') {
    const x = finWeekRep(S.ui.pid, weekOf(S.ui.fweek || today())), r = x.r, sh = wb.sheet('Báo cáo tuần', [46, 18]);
    sh.put(1, 0, `BÁO CÁO TUẦN ${fdate(x.a)} – ${fdate(x.b)} — ${r.p.name}`, ti);
    [['Chi phí trong tuần', x.tot], ['VL', x.g.VL], ['NC', x.g.NC], ['Trong đó tổ khoán', x.subs], ['MTC', x.g.MTC], ['CPC', x.g.CPC], ['Chi phí lũy kế', r.G], ['Cam kết', r.H], ['Tiền thu trong tuần', x.cash.inn], ['Tiền chi trong tuần', x.cash.out], ['Công nợ mới', x.cash.newDebt], ['Còn phải trả', r.AP], ['Ngân sách còn lại', r.F === null ? 'chưa có' : r.F - r.G - r.H], ['Lợi nhuận dự báo', r.K === null ? 'chưa đủ dữ liệu' : r.K]]
      .forEach((row, i) => put(sh, 3 + i, row));
    r.warn.forEach((w, i) => put(sh, 19 + i, [w.lv === 'red' ? 'ĐỎ' : 'VÀNG', w.text]));
    return download(`bao-cao-tuan-${fileSafe(r.p.name)}-${x.a}.xlsx`, wb.blob());
  }
  const x = finMonthRep(S.ui.fmonth || today().slice(0, 7)), sh = wb.sheet('Công trình', [36, 16, 16, 16, 16, 16, 16, 10]);
  sh.put(1, 0, `BÁO CÁO THÁNG ${+x.m.slice(5)}/${x.m.slice(0, 4)}`, ti);
  put(sh, 3, ['Công trình', 'Loại HĐ', 'Doanh thu dự kiến', 'Nghiệm thu', 'Thực thu', 'Chi phí lũy kế', 'Lợi nhuận dự báo', 'Biên %'], th);
  x.rs.forEach((r, i) => put(sh, 4 + i, [r.p.name, FIN_CT[r.ctype] ? FIN_CT[r.ctype].name : '', r.C ?? '', r.D ?? '', r.E, r.G, r.K ?? '', r.L === null ? '' : Math.round(r.L * 10) / 10]));
  const s2 = wb.sheet('Lương tháng', [30, 10, 16, 16]); put(s2, 1, ['Công nhân', 'Công', 'Tiền công', 'Đã trả / ứng'], th);
  [...x.pay].forEach(([w, o], i) => put(s2, 2 + i, [wName(w), o.cong, o.tien, o.tra || 0]));
  const s3 = wb.sheet('Dòng tiền', [12, 16, 16, 16]); put(s3, 1, ['Tháng', 'Thu', 'Chi', 'Ròng'], th);
  x.flow.forEach((d, i) => put(s3, 2 + i, [d.k, d.inn, d.out, d.inn - d.out]));
  download(`bao-cao-thang-${x.m}.xlsx`, wb.blob());
}

if (typeof ACT !== 'undefined') Object.assign(ACT, {
  fqNew: d => { const [p, k] = d.id.split('|'); fqForm(p, k); }, fqEdit: d => { const x = (S.freq || []).find(r => r.id === d.id); if (x) { closeSheet(); fqForm(x.projectId, x.kind, x.id); } },
  fqMine: d => fqMine(d.id), fqOk: d => fqOk(d.id),
  fqRej: d => { const x = (S.freq || []).find(r => r.id === d.id); const why = prompt('Lý do từ chối (gửi giám sát):', ''); if (!x || why === null) return; Object.assign(x, { status: 'rej', ans: { at: new Date().toISOString(), by: meName(), note: why.trim() } }); save(); render(); toast('Đã từ chối'); },
  finMat: d => { const [id, op] = d.id.split('|'); closeSheet(); finMatOp(id, op); },
  finAdv: () => finAdv(), finAdvSet: d => finAdvSet(d.id), finAdvBack: d => finAdvBack(d.id),
  finOh: () => finOh(), finOpenBal: () => finOpenBal(),
  finRep: d => { S.ui.frep = d.id; save(); render(); }, finRepPrint: d => finRepPrint(d.id), finRepXlsx: d => finRepXlsx(d.id),
  finMonth: d => { const m = S.ui.fmonth || today().slice(0, 7), x = new Date(+m.slice(0, 4), +m.slice(5) - 1 + +d.id, 1); S.ui.fmonth = `${x.getFullYear()}-${pad(x.getMonth() + 1)}`; save(); render(); },
});
