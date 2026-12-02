'use strict';
/* HN Architectural Experience — Thiết kế & Trình diễn (Design Manager). Cờ enableDesignManager, MẶC ĐỊNH TẮT, chỉ chủ thầu.
   Bản ghi "design" (loại mới, máy chủ: chỉ chủ thầu đọc / ghi; đội thợ, giám sát không thấy; máy bản cũ bỏ qua):
   { id, projectId, name: 'Phương án A', stage: concept|basic|tech, status: draft|sent|chosen|dropped,
     version: 1, prev: <id bản trước>, items: [{ id, kind, title, room, photo?: <id ảnh>, file?: {id,name,type,size} }],
     cover, note, at, upd }
   - photos[] / files[] trên bản ghi = danh sách ảnh / tệp của items (để đồng bộ tệp như nhật ký, hồ sơ).
   - Phiên bản mới = bản ghi mới (version + 1, prev → bản cũ); bản cũ giữ nguyên để xem lại (status 'old').
   - Chốt phương án: chỉ một phương án "chosen" mỗi dự án.
   - Trình diễn: xem toàn màn hình (gặp khách trực tiếp / chiếu màn hình lớn), vuốt hoặc phím ← →. */

const DS_STAGE = { concept: 'Ý tưởng', basic: 'Thiết kế cơ sở', tech: 'Thiết kế kỹ thuật' };
const DS_ST = { draft: ['Đang làm', ''], sent: ['Đã gửi khách', 'blue'], chosen: ['Đã chốt', 'green'], dropped: ['Không chọn', ''], old: ['Bản cũ', ''] };
const DS_KIND = { render: 'Phối cảnh', plan: 'Mặt bằng', elev: 'Mặt đứng', section: 'Mặt cắt', interior: 'Nội thất', doc: 'Hồ sơ / bản vẽ PDF', other: 'Khác' };
const designOn = () => typeof hnaxOn === 'function' && hnaxOn('enableDesignManager') && !(typeof isCrew === 'function' && isCrew()) && !(typeof isAcct === 'function' && isAcct());
const dsOf = pid => (S.design || []).filter(d => d.projectId === pid);
const dsLive = pid => dsOf(pid).filter(d => d.status !== 'old').sort((a, b) => (b.status === 'chosen') - (a.status === 'chosen') || String(a.name).localeCompare(String(b.name), 'vi', { numeric: true }));
const dsSync = d => { d.photos = d.items.filter(i => i.photo).map(i => i.photo); d.files = d.items.filter(i => i.file).map(i => i.file); d.upd = new Date().toISOString(); };
const dsCover = d => d.cover && d.items.some(i => i.photo === d.cover) ? d.cover : (d.items.find(i => i.photo && i.kind === 'render') || d.items.find(i => i.photo) || {}).photo || '';

// Nút trên thẻ dự án
function designLinkHTML(p) {
  if (!designOn()) return '';
  const n = dsLive(p.id).length, ch = dsLive(p.id).find(d => d.status === 'chosen');
  return `<button class="linkbtn" data-act="dsOpen" data-id="${p.id}">🎨 Thiết kế${n ? ` (${n}${ch ? ' · đã chốt' : ''})` : ''}</button>`;
}

function dsOpen(pid) {
  if (!designOn()) return;
  const p = proj(pid); if (!p) return;
  const el = openSheet(`<header><h2>Thiết kế &amp; Trình diễn</h2><button class="btn sm" data-act="closeSheet" type="button">Đóng</button></header><div class="body" id="dsBody"></div><footer id="dsFoot"></footer>`, true);
  const $d = s => $(s, el);
  const list = () => {
    const ds = dsLive(pid);
    $d('#dsBody').innerHTML = `<p class="small muted mb"><b>${esc(p.name)}</b> · Phương án, mặt bằng, phối cảnh, hồ sơ kỹ thuật. Chỉ chủ thầu xem.</p>
      <div class="ds-grid">${ds.map(d => { const c = dsCover(d), np = d.items.filter(i => i.photo).length, nf = d.items.filter(i => i.file).length; return `<button type="button" class="ds-card${d.status === 'chosen' ? ' chosen' : ''}" data-ds="${d.id}">
        <div class="ds-ph">${c ? `<img data-ph="${c}" alt="">` : '<span>Chưa có ảnh</span>'}${d.status === 'chosen' ? '<b class="ds-tag">✓ Đã chốt</b>' : ''}</div>
        <div class="ds-meta"><b>${esc(d.name)}</b> <span class="small muted">v${d.version}</span><br><span class="small muted">${DS_STAGE[d.stage] || ''} · ${np} ảnh${nf ? ` · ${nf} tệp` : ''}</span> ${badge(DS_ST[d.status] || DS_ST.draft)}</div></button>`; }).join('') || '<p class="muted">Chưa có phương án nào.</p>'}</div>`;
    hydratePhotos($d('#dsBody'));
    const nSent = ds.filter(d => d.status === 'sent' || d.status === 'chosen').length;
    $d('#dsFoot').innerHTML = `<button class="btn" type="button" data-act="dsLink" data-id="${pid}" title="Phương án Đã gửi khách / Đã chốt hiện trong link chủ nhà">🔗 Link cho khách${nSent ? ` (${nSent})` : ''}</button><button class="btn" type="button" id="dsShowAll"${ds.some(d => d.items.some(i => i.photo)) ? '' : ' disabled'}>▶ Trình diễn</button><button class="btn primary" type="button" id="dsNew">+ Phương án</button>`;
    $d('#dsNew').onclick = () => {
      const used = new Set(dsOf(pid).map(d => d.name)), name = ['A', 'B', 'C', 'D', 'E', 'F'].map(x => 'Phương án ' + x).find(x => !used.has(x)) || 'Phương án mới';
      const d = { id: uid(), projectId: pid, name, stage: 'concept', status: 'draft', version: 1, items: [], note: '', at: new Date().toISOString() };
      dsSync(d); (S.design = S.design || []).push(d); save(); detail(d.id);
    };
    $d('#dsShowAll').onclick = () => dsShow(pid, dsLive(pid).map(d => d.id));
    $d('#dsBody').onclick = e => { const c = e.target.closest('[data-ds]'); if (c) detail(c.dataset.ds); };
  };
  const detail = id => {
    const d = (S.design || []).find(x => x.id === id); if (!d) return list();
    const vers = dsOf(pid).filter(x => x.name === d.name).sort((a, b) => b.version - a.version);
    const ro = d.status === 'old';
    $d('#dsBody').innerHTML = `${ro ? `<p class="fin-w yellow">Bản cũ v${d.version} — chỉ xem. Bản đang dùng: v${vers[0].version}.</p>` : ''}
      <div class="fields"><div><label for="dsN">Tên phương án</label><input id="dsN" value="${esc(d.name)}"${ro ? ' disabled' : ''}></div>
        <div><label for="dsSt">Giai đoạn</label><select id="dsSt"${ro ? ' disabled' : ''}>${Object.entries(DS_STAGE).map(([k, v]) => `<option value="${k}"${d.stage === k ? ' selected' : ''}>${v}</option>`).join('')}</select></div>
        <div class="full"><label for="dsNote">Ghi chú / ý tưởng chính</label><textarea id="dsNote" rows="2"${ro ? ' disabled' : ''}>${esc(d.note || '')}</textarea></div></div>
      <div class="row between wrap mt" style="gap:8px"><b class="small">v${d.version} · ${badge(DS_ST[d.status] || DS_ST.draft)}</b>
        ${ro ? '' : `<span class="btns"><button type="button" class="btn sm" id="dsAddP">🖼 Thêm ảnh</button><button type="button" class="btn sm" id="dsAddF">📎 Thêm tệp PDF</button><input type="file" id="dsFile" accept="application/pdf,.dwg,.dxf,.skp,.zip" multiple hidden></span>`}</div>
      <div id="dsItems" class="mt"></div>
      ${vers.length > 1 ? `<div class="mt"><b class="small">Các phiên bản</b>${vers.map(v => `<button type="button" class="linkbtn small" data-ver="${v.id}" style="display:block">v${v.version} · ${new Date(v.at).toLocaleDateString('vi-VN')}${v.id === d.id ? ' (đang xem)' : ''}</button>`).join('')}</div>` : ''}`;
    const drawItems = () => {
      const groups = Object.keys(DS_KIND).map(k => [k, d.items.filter(i => i.kind === k)]).filter(([, l]) => l.length);
      $d('#dsItems').innerHTML = groups.map(([k, l]) => `<div class="mb"><div class="bold small mb">${DS_KIND[k]} (${l.length})</div><div class="ds-items">${l.map(i => `<div class="ds-it${d.cover === i.photo && i.photo ? ' cover' : ''}" data-it="${i.id}">
        ${i.photo ? `<img data-ph="${i.photo}" data-act="viewPhoto" alt="${esc(i.title || DS_KIND[k])}">` : `<button type="button" class="ds-file" data-act="openFile" data-id="${i.file.id}">📄 ${esc(i.file.name)}</button>`}
        ${ro ? `<span class="small">${esc(i.title || '')}${i.room ? ' · ' + esc(i.room) : ''}</span>` : `<input data-f="title" value="${esc(i.title || '')}" placeholder="Tiêu đề" aria-label="Tiêu đề"><div class="row" style="gap:4px"><select data-f="kind" aria-label="Loại">${Object.entries(DS_KIND).map(([kk, v]) => `<option value="${kk}"${i.kind === kk ? ' selected' : ''}>${v}</option>`).join('')}</select><input data-f="room" value="${esc(i.room || '')}" placeholder="Phòng / khu vực" aria-label="Phòng"></div>
        <div class="row" style="gap:4px">${i.photo ? `<button type="button" class="btn sm" data-cover="${i.photo}" title="Đặt làm ảnh đại diện">★</button>` : ''}<button type="button" class="btn sm" data-up="${i.id}" aria-label="Lên">↑</button><button type="button" class="btn sm danger" data-rm="${i.id}" aria-label="Bỏ">×</button></div>`}</div>`).join('')}</div></div>`).join('') || '<p class="muted small">Chưa có ảnh / tệp. Bấm "Thêm ảnh" để thêm phối cảnh, mặt bằng…</p>';
      hydratePhotos($d('#dsItems'));
    };
    drawItems();
    const touch = () => { dsSync(d); save(); };
    if (!ro) {
      $d('#dsN').onchange = e => { const v = e.target.value.trim(); if (v) { dsOf(pid).filter(x => x.name === d.name).forEach(x => { x.name = v; }); touch(); } };
      $d('#dsSt').onchange = e => { d.stage = e.target.value; touch(); };
      $d('#dsNote').onchange = e => { d.note = e.target.value.trim(); touch(); };
      $d('#dsAddP').onclick = async () => { const ids = await pickDesignPhotos(); if (!ids.length) return; ids.forEach(ph => d.items.push({ id: uid(), kind: d.items.some(i => i.photo) ? 'render' : 'render', title: '', room: '', photo: ph })); touch(); drawItems(); };
      $d('#dsAddF').onclick = () => $d('#dsFile').click();
      $d('#dsFile').onchange = async e => { for (const f of e.target.files) { if (f.size > 30e6) { toast('Tệp quá lớn (tối đa 30 MB)'); continue; } const fid = uid(); await DB.set('files', fid, f); d.items.push({ id: uid(), kind: 'doc', title: f.name.replace(/\.[^.]+$/, ''), room: '', file: { id: fid, name: f.name, type: f.type || 'application/octet-stream', size: f.size } }); } e.target.value = ''; touch(); drawItems(); };
      $d('#dsItems').addEventListener('change', e => { const row = e.target.closest('[data-it]'), f = e.target.dataset.f; if (!row || !f) return; const it = d.items.find(i => i.id === row.dataset.it); it[f] = e.target.value.trim(); touch(); if (f === 'kind') drawItems(); });
      $d('#dsItems').addEventListener('click', e => {
        const c = e.target.closest('[data-cover]'), up = e.target.closest('[data-up]'), rm = e.target.closest('[data-rm]');
        if (c) { d.cover = c.dataset.cover; touch(); drawItems(); }
        if (up) { const i = d.items.findIndex(x => x.id === up.dataset.up); if (i > 0) { [d.items[i - 1], d.items[i]] = [d.items[i], d.items[i - 1]]; touch(); drawItems(); } }
        if (rm && confirm('Bỏ ảnh / tệp này khỏi phương án?')) { const it = d.items.find(x => x.id === rm.dataset.rm); d.items = d.items.filter(x => x !== it); touch(); dsFreeBlobs([it]); drawItems(); }
      });
    }
    $d('#dsBody').addEventListener('click', e => { const v = e.target.closest('[data-ver]'); if (v) detail(v.dataset.ver); });
    const chosen = d.status === 'chosen';
    $d('#dsFoot').innerHTML = `<button class="btn" type="button" id="dsBack">← Danh sách</button>
      ${d.items.some(i => i.photo) ? '<button class="btn" type="button" id="dsShow">▶ Trình diễn</button>' : ''}
      ${ro ? '' : `<details class="fin-mat"><summary class="btn">Thêm ▾</summary><div>
        <button class="btn sm" type="button" id="dsVer">Tạo phiên bản mới (v${d.version + 1})</button>
        <button class="btn sm" type="button" id="dsSent">${d.status === 'sent' ? 'Bỏ đánh dấu đã gửi khách' : 'Đánh dấu đã gửi khách'}</button>
        <button class="btn sm" type="button" id="dsPf"${d.items.some(i => i.photo) && typeof portfolioOn === 'function' && portfolioOn() ? '' : ' disabled'}>Gửi ảnh sang Công trình mẫu</button>
        <button class="btn sm" type="button" id="dsDrop">${d.status === 'dropped' ? 'Dùng lại phương án' : 'Không chọn phương án này'}</button>
        <button class="btn sm danger" type="button" id="dsDel">Xóa phương án</button></div></details>
        <button class="btn primary" type="button" id="dsChoose">${chosen ? '✓ Đã chốt' : 'Chốt phương án'}</button>`}`;
    $d('#dsBack').onclick = list;
    $d('#dsFoot').addEventListener('click', e => { const m = e.target.closest('.fin-mat > div button'); if (m) m.closest('details').open = false; });
    if ($d('#dsShow')) $d('#dsShow').onclick = () => dsShow(pid, [d.id]);
    if (ro) return;
    $d('#dsChoose').onclick = () => {
      if (chosen) return;
      if (!confirm(`Chốt "${d.name}" (v${d.version}) là phương án thực hiện? Phương án đang chốt khác (nếu có) chuyển về "Đang làm".`)) return;
      dsLive(pid).forEach(x => { if (x.status === 'chosen') { x.status = 'draft'; dsSync(x); } });
      d.status = 'chosen'; d.chosenAt = new Date().toISOString(); touch(); toast('Đã chốt phương án'); detail(d.id);
    };
    $d('#dsSent').onclick = () => { d.status = d.status === 'sent' ? 'draft' : 'sent'; touch(); detail(d.id); };
    $d('#dsDrop').onclick = () => { d.status = d.status === 'dropped' ? 'draft' : 'dropped'; touch(); detail(d.id); };
    $d('#dsVer').onclick = () => {
      const n = { ...JSON.parse(JSON.stringify(d)), id: uid(), version: d.version + 1, prev: d.id, at: new Date().toISOString(), status: d.status === 'chosen' ? 'chosen' : 'draft' };
      n.items = n.items.map(i => ({ ...i, id: uid() }));
      d.status = 'old'; dsSync(d); dsSync(n); S.design.push(n); save(); toast(`Đã tạo v${n.version} — v${d.version} được giữ lại để xem`); detail(n.id);
    };
    $d('#dsPf').onclick = async () => {
      // Bản sao ảnh riêng cho công trình mẫu: xóa bên này không mất bên kia
      const ids = [];
      for (const i of d.items.filter(x => x.photo && x.kind !== 'doc')) { const src = await getPhoto(i.photo); if (!src) continue; const nid = uid(); await DB.set('photos', nid, src); photoCache.set(nid, src); ids.push(nid); }
      if (!ids.length) return toast('Ảnh chưa tải về máy này');
      if (p.showcase && p.showcase.on) { p.showcase.photos = [...new Set([...(p.showcase.photos || []), ...ids])]; toast(`Đã thêm ${ids.length} ảnh vào công trình mẫu — bấm "Cập nhật link" để khách thấy`); }
      else { p.photos = [...new Set([...(p.photos || []), ...ids])]; toast('Đã chuyển ảnh vào ảnh dự án — mở Công trình mẫu → Thêm để đưa dự án này lên danh sách mẫu'); }
      save(); render();
    };
    $d('#dsDel').onclick = () => {
      if (!confirm(`Xóa "${d.name}" và mọi phiên bản? Không khôi phục được (trừ từ file sao lưu).`)) return;
      const all = dsOf(pid).filter(x => x.name === d.name);
      S.design = S.design.filter(x => !all.includes(x)); save(); dsFreeBlobs(all.flatMap(x => x.items)); toast('Đã xóa'); list();
    };
  };
  list();
}
// Xóa ảnh / tệp trên máy khi không còn ai dùng (công trình mẫu, ảnh dự án, phiên bản khác)
function dsFreeBlobs(items) {
  const used = new Set([...(S.design || []).flatMap(d => d.items.flatMap(i => [i.photo, i.file && i.file.id])), ...S.projects.flatMap(p => [...(p.photos || []), ...((p.showcase && p.showcase.photos) || [])])]);
  for (const i of items) { if (i.photo && !used.has(i.photo)) DB.del('photos', i.photo); if (i.file && !used.has(i.file.id)) DB.del('files', i.file.id); }
}

// ---------- Trình diễn toàn màn hình ----------
function dsShow(pid, ids) {
  const slides = ids.map(id => S.design.find(d => d.id === id)).filter(Boolean).flatMap(d => d.items.filter(i => i.photo).map(i => ({ ...i, opt: d.name, v: d.version, chosen: d.status === 'chosen' })));
  if (!slides.length) return toast('Chưa có ảnh để trình diễn');
  const p = proj(pid), box = document.createElement('div');
  box.className = 'ds-show'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Trình diễn thiết kế');
  box.innerHTML = `<div class="ds-top"><span><b>${esc(p ? p.name : '')}</b><br><small id="dsCap"></small></span><span class="btns"><button class="btn sm" id="dsFs" type="button">⛶</button><button class="btn sm" id="dsX" type="button" aria-label="Đóng">✕</button></span></div>
    <div class="ds-track" id="dsTrack" tabindex="0">${slides.map(s => `<figure><img data-ph="${s.photo}" alt="${esc(s.title || DS_KIND[s.kind])}"></figure>`).join('')}</div>
    <div class="ds-nav"><button class="btn" id="dsPrev" type="button" aria-label="Ảnh trước">‹</button><span id="dsPos"></span><button class="btn" id="dsNext" type="button" aria-label="Ảnh sau">›</button></div>`;
  document.body.appendChild(box); document.body.style.overflow = 'hidden';
  hydratePhotos(box);
  const tr = $('#dsTrack', box), cur = () => Math.round(tr.scrollLeft / tr.clientWidth);
  const cap = () => { const k = cur(), s = slides[k]; $('#dsCap', box).textContent = `${s.opt} v${s.v}${s.chosen ? ' · đã chốt' : ''} · ${DS_KIND[s.kind] || ''}${s.title ? ' · ' + s.title : ''}${s.room ? ' · ' + s.room : ''}`; $('#dsPos', box).textContent = `${k + 1} / ${slides.length}`; };
  const go = k => tr.scrollTo({ left: Math.max(0, Math.min(slides.length - 1, k)) * tr.clientWidth, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  const close = () => { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); box.remove(); document.body.style.overflow = ''; document.removeEventListener('keydown', key, true); };
  // Bắt phím trước các màn khác: Esc chỉ thoát trình diễn, không đóng màn Thiết kế phía sau
  const key = e => { if (e.key === 'ArrowRight') go(cur() + 1); else if (e.key === 'ArrowLeft') go(cur() - 1); else if (e.key === 'Escape') { if (!document.fullscreenElement) close(); } else return; e.preventDefault(); e.stopImmediatePropagation(); };
  tr.onscroll = cap; cap(); tr.focus({ preventScroll: true });
  document.addEventListener('keydown', key, true);
  $('#dsPrev', box).onclick = () => go(cur() - 1); $('#dsNext', box).onclick = () => go(cur() + 1); $('#dsX', box).onclick = close;
  $('#dsFs', box).onclick = () => { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); else if (box.requestFullscreen) box.requestFullscreen().catch(() => toast('Thiết bị không hỗ trợ toàn màn hình')); };
}
// Dữ liệu đưa lên link chủ nhà: phương án đã gửi khách / đã chốt (bản mới nhất), tối đa 40 ảnh
function dsShare(pid) {
  if (!designOn()) return [];
  let n = 0;
  return dsLive(pid).filter(d => d.status === 'sent' || d.status === 'chosen').map(d => ({
    name: d.name, v: d.version, stage: DS_STAGE[d.stage] || '', chosen: d.status === 'chosen', note: d.note || '',
    items: d.items.filter(i => i.photo && n++ < 40).map(i => ({ k: DS_KIND[i.kind] || '', t: i.title || '', r: i.room || '', ph: i.photo })),
  })).filter(d => d.items.length);
}
// ---------- Thiết kế đã chốt (chỉ xem): chủ thầu + đội thi công ----------
const dsChosen = pid => (S.design || []).find(d => d.projectId === pid && d.status === 'chosen');
function dsChosenBtnHTML(p) {
  const d = dsChosen(p.id);
  return d ? `<div class="mt"><button class="btn sm ds-chosen-btn" data-act="dsChosenView" data-id="${p.id}">📐 Thiết kế đã chốt · ${esc(d.name)}</button></div>` : '';
}
function dsChosenView(pid) {
  const d = dsChosen(pid), p = proj(pid);
  if (!d) return toast('Chưa có phương án thiết kế đã chốt');
  const groups = Object.keys(DS_KIND).map(k => [k, d.items.filter(i => i.kind === k)]).filter(([, l]) => l.length);
  const el = openSheet(`<header><h2>📐 Thiết kế đã chốt</h2><button class="btn sm" data-act="closeSheet" type="button">Đóng</button></header>
    <div class="body"><p class="mb"><b>${esc(p ? p.name : '')}</b><br><span class="small muted">${esc(d.name)} · bản ${d.version} · ${DS_STAGE[d.stage] || ''}${d.chosenAt ? ` · chốt ${new Date(d.chosenAt).toLocaleDateString('vi-VN')}` : ''}</span></p>
      ${d.note ? `<p class="small mb">${esc(d.note)}</p>` : ''}
      ${groups.map(([k, l]) => `<div class="mb"><div class="bold small mb">${DS_KIND[k]} (${l.length})</div><div class="ds-items">${l.map(i => i.photo
        ? `<figure class="ds-it ro"><img data-ph="${i.photo}" data-act="viewPhoto" alt="${esc(i.title || DS_KIND[k])}"><figcaption class="small">${esc([i.title, i.room].filter(Boolean).join(' · '))}</figcaption></figure>`
        : `<button type="button" class="ds-file" data-act="openFile" data-id="${i.file.id}">📄 ${esc(i.file.name)}</button>`).join('')}</div></div>`).join('') || '<p class="muted">Phương án chưa có ảnh / tệp.</p>'}
      <p class="small muted">Thi công theo đúng phương án này. Thay đổi so với thiết kế cần lập phiếu phát sinh.</p></div>
    <footer>${d.items.some(i => i.photo) ? `<button class="btn primary" type="button" id="dcShow">▶ Trình diễn</button>` : ''}</footer>`, true);
  hydratePhotos(el);
  if ($('#dcShow', el)) $('#dcShow', el).onclick = () => dsShow(pid, [d.id]);
}
// ---------- Mốc tiến độ thiết kế ↔ tài liệu trong 🎨 Thiết kế ----------
// Loại mốc theo giai đoạn / tên: mặt bằng, phối cảnh, duyệt 3D, hồ sơ, bàn giao hồ sơ
function dsTaskKind(t) {
  const g = t.group || '', n = t.name || '';
  if (!/thiết kế|mặt bằng|phối cảnh|3d|hồ sơ/i.test(g)) return '';
  if (/hồ sơ|kỹ thuật/i.test(g)) return /bàn giao/i.test(n) ? 'handover' : 'docs';
  if (/phối cảnh|3d|cơ sở/i.test(g)) return /duyệt|chốt/i.test(n) ? 'approve' : 'render';
  if (/mặt bằng|ý tưởng/i.test(g)) return 'plan';
  return '';
}
const DS_SAFE = d => ['sent', 'chosen', 'old'].includes(d.status);
// Ảnh / tệp thiết kế của một mốc. clientSafe: chỉ phương án đã gửi khách / đã chốt (cho link khách, báo cáo tuần)
function dsTaskMat(t, clientSafe) {
  const kind = dsTaskKind(t), out = { kind, photos: [], files: [], ref: null };
  if (!kind || !(S.design || []).length) return out;
  let recs;
  if (t.dsRef) { const r = S.design.find(d => d.id === t.dsRef.id); recs = r ? [r] : []; out.ref = t.dsRef; }
  else recs = dsLive(t.projectId).filter(d => d.status !== 'dropped').sort((a, b) => (b.status === 'chosen') - (a.status === 'chosen'));
  if (clientSafe) recs = recs.filter(DS_SAFE);
  const kinds = kind === 'plan' ? ['plan'] : kind === 'render' || kind === 'approve' ? ['render', 'interior', 'elev', 'section'] : [];
  for (const d of recs) for (const i of d.items) {
    if (i.photo && kinds.includes(i.kind)) out.photos.push(i.photo);
    if (i.file && (kind === 'docs' || kind === 'handover') && !clientSafe) out.files.push(i.file);
  }
  out.photos = [...new Set(out.photos)].slice(0, 12);
  return out;
}
const dsTaskOk = t => { const m = dsTaskMat(t); return m.photos.length > 0 || m.files.length > 0; };
// Xong mốc duyệt 3D / bàn giao hồ sơ: ghi lại đúng phương án, phiên bản lúc đó
function dsOnDone(t) {
  const kind = dsTaskKind(t);
  if (!(kind === 'approve' || kind === 'handover') || t.dsRef) return;
  const d = dsLive(t.projectId).find(x => x.status === 'chosen') || dsLive(t.projectId).filter(x => x.status === 'sent').sort((a, b) => String(b.upd || '').localeCompare(String(a.upd || '')))[0];
  if (d) t.dsRef = { id: d.id, name: d.name, v: d.version, at: today() };
}
function dsTaskStrip(t) {
  if (!designOn()) return '';
  const m = dsTaskMat(t);
  if (!m.kind || (!m.photos.length && !m.files.length && !m.ref)) return '';
  return `<button type="button" class="ds-strip" data-act="dsTaskView" data-id="${t.id}">🎨 ${m.ref ? `${esc(m.ref.name)} bản ${m.ref.v} · ` : ''}${m.photos.length ? `${m.photos.length} ảnh` : ''}${m.photos.length && m.files.length ? ' · ' : ''}${m.files.length ? `📄 ${m.files.length} tệp` : ''}</button>`;
}
function dsTaskView(id) {
  const t = S.tasks.find(x => x.id === id); if (!t) return;
  const m = dsTaskMat(t), own = t.files || [];
  const el = openSheet(`<header><h2>${esc(t.name)}</h2><button class="btn sm" data-act="closeSheet" type="button">Đóng</button></header>
    <div class="body"><p class="small muted mb">${esc(t.group)}${t.done ? ` · xong ${fdate(t.doneDate)}` : ''}${m.ref ? ` · <b>${m.kind === 'approve' ? 'Chủ nhà duyệt' : 'Bàn giao'}: ${esc(m.ref.name)} bản ${m.ref.v}</b>` : ''}</p>
      ${m.photos.length ? `<div class="ds-items">${m.photos.map(ph => `<img class="ds-tv" data-ph="${ph}" data-act="viewPhoto" alt="">`).join('')}</div>` : ''}
      ${m.files.length || own.length ? `<div class="mt">${[...m.files, ...own].map(f => `<button type="button" class="ds-file" style="min-height:44px;width:100%;margin-bottom:6px" data-act="openFile" data-id="${f.id}">📄 ${esc(f.name)}</button>`).join('')}</div>` : ''}
      <p class="small muted mt">Ảnh / tệp lấy từ 🎨 Thiết kế${m.ref ? ' (đúng phương án, phiên bản lúc xong mốc)' : ''}. Khách chỉ thấy ảnh của phương án đã gửi khách / đã chốt.</p></div>
    <footer><button class="btn primary" type="button" data-act="dsOpen" data-id="${t.projectId}">🎨 Mở Thiết kế</button></footer>`, true);
  hydratePhotos(el);
}
// Báo cáo tuần: phương án đã gửi khách / đã chốt, đánh dấu cái được cập nhật trong tuần
function dsWeek(pid, from, to) {
  if (!designOn()) return [];
  const inW = iso => !!iso && iso.slice(0, 10) >= from && iso.slice(0, 10) <= to;
  return dsLive(pid).filter(d => d.status === 'sent' || d.status === 'chosen').map(d => ({ name: d.name, v: d.version, stage: DS_STAGE[d.stage] || '', chosen: d.status === 'chosen', note: d.note || '', cover: dsCover(d), upd: inW(d.upd) || inW(d.chosenAt) || inW(d.at) }));
}
// Nút trong màn Thiết kế: tạo / chép link cho khách
async function dsLink(pid) {
  const p = proj(pid); if (!p) return;
  if (!dsShare(pid).length) return toast('Chưa có phương án nào "Đã gửi khách" hoặc "Đã chốt" — đánh dấu ở Thêm ▾ trước');
  try {
    if (!(p.share && p.share.on)) { toast('Đang tạo link…'); await Share.enable(pid); }
    else { toast('Đang cập nhật link…'); await Share.publish(pid, true); }
  } catch (e) { return toast(e.message || 'Không tạo được link — kiểm tra đăng nhập đồng bộ, mạng'); }
  const link = shareLink(p);
  try { await navigator.clipboard.writeText(link); toast('Đã sao chép link — dán vào Zalo gửi khách'); } catch (e) { prompt('Sao chép link gửi khách:', link); }
  render();
}
if (typeof ACT !== 'undefined') Object.assign(ACT, { dsOpen: d => dsOpen(d.id), dsLink: d => dsLink(d.id), dsChosenView: d => dsChosenView(d.id), dsTaskView: d => dsTaskView(d.id) });
