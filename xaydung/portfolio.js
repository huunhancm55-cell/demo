'use strict';
/* HN Architectural Experience — Công trình mẫu (portfolio) cho khách tham khảo.
   - Dữ liệu nằm trên chính dự án: p.showcase = { on, key, kind, title, style, scale, land, floorArea, place, year, summary, cover, photos[], real[], tour, order }.
     kind: 'tk' | 'tc' | 'tktc'; real: id các ảnh chụp thực tế (còn lại là phối cảnh).
     Ảnh của công trình mẫu luôn nằm trong p.photos để đồng bộ giữa các máy như ảnh dự án.
   - Link: một bản chụp ĐÃ LỌC (chỉ thông tin trưng bày, không tên chủ nhà, không địa chỉ cụ thể, không tiền) + ảnh,
     đưa lên kho "share" dưới mã ngẫu nhiên riêng của danh sách mẫu. Trang xem: mau.html#<mã>.
   - Tính năng chính (từ 12/2026, không còn là thử nghiệm): luôn bật cho chủ thầu; đội thợ, giám sát, kế toán không thấy. */
const SC_STYLES = ['Hiện đại', 'Tối giản', 'Nhiệt đới', 'Tân cổ điển', 'Indochine', 'Khác'];
// Loại công việc công ty đã làm cho công trình (đợt 2). Thiếu = chưa chọn (dữ liệu cũ) → không hiện nhãn.
const SC_KINDS = { tk: 'Thiết kế', tc: 'Thi công', tktc: 'Thiết kế & thi công' };
const showcaseOf = p => (p && p.showcase && p.showcase.on ? p.showcase : null);
const showcaseList = () => S.projects.filter(p => showcaseOf(p)).sort((a, b) => (a.showcase.order || 0) - (b.showcase.order || 0) || String(a.showcase.title).localeCompare(String(b.showcase.title), 'vi'));
const portfolioOn = () => !(typeof isCrew === 'function' && isCrew()) && !(typeof isAcct === 'function' && isAcct());
// Nút ở trang Dự án
function portfolioBtnHTML() {
  if (!portfolioOn()) return '';
  const n = showcaseList().length;
  return `<button class="btn sm" type="button" data-act="openPortfolio">🏠 Công trình mẫu${n ? ` (${n})` : ''}</button>`;
}
const pfConf = () => S.settings.portfolio || (S.settings.portfolio = {});

function portfolioLink() {
  const c = S.settings.portfolio;
  if (!c || !c.on || !c.token) return '';
  const base = new URL('mau.html', location.href).href.split('#')[0];
  const conf = ((window.QLXD_CONFIG || {}).supabaseUrl || '').replace(/\/+$/, ''), url = window.Sync ? Sync.publicUrl('').replace(/\/storage\/v1\/object\/public\/share\/$/, '').replace(/\/+$/, '') : '';
  return `${base}#${c.token}${url && url !== conf ? '&s=' + encodeURIComponent(url) : ''}`;
}
// Thẻ trong Cài đặt
function portfolioCardHTML() {
  if (!portfolioOn() || (typeof isCrew === 'function' && isCrew())) return '';
  const n = showcaseList().length, c = S.settings.portfolio || {};
  return `<div class="card" id="pfCard"><div class="row between wrap" style="gap:8px"><div><div class="bold">🏠 Công trình mẫu</div>
    <div class="small muted">${n ? `${n} công trình` : 'Chưa có công trình nào'}${c.on ? ` · link cập nhật ${c.at ? fdate(c.at.slice(0, 10)) : ''}` : ' · chưa tạo link'}</div></div>
    <button class="btn" data-act="openPortfolio">Quản lý</button></div></div>`;
}

// Ảnh phối cảnh: giữ chất lượng cao hơn ảnh nhật ký (cạnh dài 2048 px, JPEG 0.86)
function pickDesignPhotos() {
  return new Promise(resolve => {
    const inp = document.createElement('input');
    inp.type = 'file'; inp.accept = 'image/*'; inp.multiple = true; inp.hidden = true;
    document.body.appendChild(inp);
    inp.addEventListener('cancel', () => { inp.remove(); resolve([]); });
    inp.onchange = async () => {
      const ids = [];
      for (const file of inp.files) {
        try {
          const src = await new Promise((res, rej) => {
            const url = URL.createObjectURL(file), img = new Image();
            img.onload = () => { const k = Math.min(1, 2048 / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); res(c.toDataURL('image/jpeg', 0.86)); };
            img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('Ảnh không đọc được')); };
            img.src = url;
          });
          const id = uid(); await DB.set('photos', id, src); photoCache.set(id, src); ids.push(id);
        } catch (e) { toast('Không thêm được ảnh ' + file.name); }
      }
      inp.remove(); resolve(ids);
    };
    inp.click();
  });
}

function openPortfolio() {
  if (!portfolioOn()) return;
  const el = openSheet(`<header><h2>Công trình mẫu</h2><button class="btn sm" data-act="closeSheet" type="button">Đóng</button></header><div class="body" id="pfBody"></div><footer id="pfFoot"></footer>`, true);
  const $p = s => $(s, el);
  const draw = () => {
    const list = showcaseList(), c = S.settings.portfolio || {}, link = portfolioLink();
    $p('#pfBody').innerHTML = `<p class="small muted mb">Các công trình công ty đã thiết kế / thi công. Khách mở link xem ảnh, quy mô, phong cách — <b>không</b> hiện tên chủ nhà, địa chỉ cụ thể hay chi phí.</p>
      <div class="card mb"><div class="bold mb">Link cho khách</div>
        ${link ? `<div class="pf-link small"><code>${esc(link)}</code></div><div class="btns mt"><button class="btn sm" type="button" id="pfCopy">📋 Sao chép link</button><a class="btn sm" href="${esc(link)}" target="_blank" rel="noopener">Xem trang</a><button class="btn sm" type="button" id="pfPub">⟳ Cập nhật link</button><button class="btn sm danger" type="button" id="pfOff">Thu hồi link</button></div>
          <p class="small muted mt">Cập nhật lần cuối ${c.at ? new Date(c.at).toLocaleString('vi-VN') : ''}. Sửa danh sách xong bấm "Cập nhật link" để khách thấy bản mới.</p>`
        : `<p class="small muted">Chưa tạo link.</p><div class="btns mt"><button class="btn sm primary" type="button" id="pfPub"${list.length ? '' : ' disabled'}>Tạo link cho khách</button></div>`}
        <div class="fields mt"><div class="full"><label for="pfIntro">Lời giới thiệu ở đầu trang</label><textarea id="pfIntro" rows="2" placeholder="VD: Một số công trình nhà phố Hữu Nhân đã thiết kế và thi công tại Cà Mau.">${esc(c.intro || '')}</textarea></div></div></div>
      ${list.length ? `<div class="list pf-list">${list.map((p, i) => { const s = p.showcase; return `<div class="card row pf-row" style="gap:12px">
          <img class="pf-th" data-ph="${esc(s.cover || '')}" alt="">
          <div class="grow" style="min-width:0"><div class="bold clip">${esc(s.title)}</div><div class="small muted clip">${[SC_KINDS[s.kind], s.scale, s.style, s.place, s.year].filter(Boolean).map(esc).join(' · ')}</div><div class="small muted">${(s.photos || []).length} ảnh${s.tour ? ' · có tham quan 3D' : ''}</div></div>
          <div class="pf-acts"><button class="btn sm" type="button" data-pfu="${i}" aria-label="Lên"${i ? '' : ' disabled'}>↑</button><button class="btn sm" type="button" data-pfd="${i}" aria-label="Xuống"${i < list.length - 1 ? '' : ' disabled'}>↓</button><button class="btn sm" type="button" data-pfe="${p.id}">Sửa</button></div></div>`; }).join('')}</div>`
        : '<p class="muted">Chưa có công trình mẫu nào.</p>'}`;
    hydratePhotos($p('#pfBody'));
    $p('#pfFoot').innerHTML = `<button class="btn primary" type="button" id="pfAdd">+ Thêm công trình mẫu</button>`;
    $p('#pfAdd').onclick = () => drawPick();
    if ($p('#pfPub')) $p('#pfPub').onclick = async () => {
      const b = $p('#pfPub'); b.disabled = true; b.textContent = 'Đang tải ảnh lên…';
      try { await Portfolio.publish(); toast('Đã cập nhật link công trình mẫu'); } catch (e) { toast(e.message || 'Không tạo được link — kiểm tra kết nối'); }
      draw();
    };
    if ($p('#pfOff')) $p('#pfOff').onclick = async () => { if (!confirm('Thu hồi link? Khách mở link cũ sẽ không xem được nữa.')) return; try { await Portfolio.disable(); toast('Đã thu hồi link'); } catch (e) { toast('Không thu hồi được — kiểm tra kết nối'); } draw(); };
    if ($p('#pfCopy')) $p('#pfCopy').onclick = () => { navigator.clipboard?.writeText(link).then(() => toast('Đã sao chép link'), () => toast('Không sao chép được — giữ vào link để chép')); };
    $p('#pfIntro').onchange = e => { pfConf().intro = e.target.value.trim(); save(); };
    $p('#pfBody').onclick = e => {
      const x = e.target.closest('[data-pfe],[data-pfu],[data-pfd]');
      if (!x) return;
      if (x.dataset.pfe) return drawEdit(x.dataset.pfe);
      const l = showcaseList(), i = +(x.dataset.pfu ?? x.dataset.pfd), j = x.dataset.pfu !== undefined ? i - 1 : i + 1;
      [l[i], l[j]] = [l[j], l[i]]; l.forEach((p, k) => { p.showcase.order = k; }); save(); draw();
    };
  };
  // Chọn dự án có sẵn hoặc tạo công trình mới chỉ để làm mẫu
  const drawPick = () => {
    const free = S.projects.filter(p => !showcaseOf(p));
    $p('#pfBody').innerHTML = `<div class="fields"><div class="full"><label for="pfProj">Công trình</label><select id="pfProj"><option value="">➕ Công trình mới (chỉ để trưng bày)</option>${free.map(p => `<option value="${p.id}">${esc(p.name)}</option>`).join('')}</select></div></div>
      <p class="small muted mt">Chọn một dự án có sẵn để dùng lại ảnh của dự án, hoặc tạo công trình mới — công trình mới được xếp vào mục Lưu trữ của danh sách dự án.</p>`;
    $p('#pfFoot').innerHTML = `<button class="btn" type="button" id="pfBack">← Danh sách</button><button class="btn primary" type="button" id="pfNext">Tiếp tục</button>`;
    $p('#pfBack').onclick = draw;
    $p('#pfNext').onclick = () => {
      let id = $p('#pfProj').value;
      if (!id) { const p = { id: uid(), name: 'Công trình mẫu mới', client: '', address: '', status: 'done', start: '', end: '', budget: 0, note: 'Công trình mẫu (trưng bày cho khách tham khảo)', photos: [], createdAt: today() }; S.projects.unshift(p); id = p.id; }
      drawEdit(id, true);
    };
  };
  const drawEdit = (pid, fresh) => {
    const p = proj(pid);
    if (!p) return draw();
    const s = { title: fresh && p.name !== 'Công trình mẫu mới' ? p.name : '', kind: '', style: '', scale: '', land: '', floorArea: '', place: '', year: '', summary: '', tour: '', photos: [], cover: '', ...(p.showcase || {}) };
    s.real = [...(s.real || [])];
    if (!s.photos.length && fresh) s.photos = [...(p.photos || [])];
    const all = () => [...new Set([...(p.photos || []), ...s.photos])];
    $p('#pfBody').innerHTML = `<div class="fields">
        <div class="full"><label for="scT">Tên hiển thị cho khách</label><input id="scT" value="${esc(s.title)}" placeholder="VD: Nhà phố 3 tầng hiện đại – Phường 5"></div>
        <div class="full"><label>Công ty đã làm</label><div class="pf-kind" id="scK" role="radiogroup" aria-label="Công ty đã làm">${Object.entries(SC_KINDS).map(([k, t]) => `<button type="button" class="btn sm${s.kind === k ? ' primary' : ''}" role="radio" aria-checked="${s.kind === k}" data-k="${k}">${t}</button>`).join('')}</div></div>
        <div><label for="scSt">Phong cách</label><input id="scSt" list="scStL" value="${esc(s.style)}" placeholder="Hiện đại"><datalist id="scStL">${SC_STYLES.map(x => `<option value="${x}">`).join('')}</datalist></div>
        <div><label for="scSc">Quy mô</label><input id="scSc" value="${esc(s.scale)}" placeholder="VD: 1 trệt 2 lầu, sân thượng"></div>
        <div><label for="scL">Kích thước đất</label><input id="scL" value="${esc(s.land)}" placeholder="VD: 5 × 20 m"></div>
        <div><label for="scA">Tổng diện tích sàn (m²)</label><input id="scA" inputmode="decimal" value="${esc(s.floorArea)}" placeholder="VD: 260"></div>
        <div><label for="scP">Khu vực</label><input id="scP" value="${esc(s.place)}" placeholder="VD: TP. Cà Mau (không ghi số nhà)"></div>
        <div><label for="scY">Năm</label><input id="scY" inputmode="numeric" value="${esc(s.year)}" placeholder="2025"></div>
        <div class="full"><label for="scS">Mô tả ngắn</label><textarea id="scS" rows="3" placeholder="Ý tưởng thiết kế, công năng nổi bật, vật liệu chính…">${esc(s.summary)}</textarea></div>
        <div class="full"><label for="scTour">Link tham quan 3D / video (nếu có)</label><input id="scTour" inputmode="url" value="${esc(s.tour)}" placeholder="https://…"></div>
        <div class="full"><label>Ảnh trưng bày <span class="small muted">— chạm ảnh để chọn / bỏ, ★ đặt làm ảnh bìa, 📷 đánh dấu ảnh chụp thực tế</span></label><div class="pf-grid" id="scPh"></div>
          <div class="mt"><button class="btn sm" type="button" id="scAdd">🖼 Thêm ảnh</button></div></div>
      </div>`;
    const drawPh = () => {
      const sel = new Set(s.photos);
      if (!s.cover || !sel.has(s.cover)) s.cover = s.photos[0] || '';
      $p('#scPh').innerHTML = all().map(id => `<div class="pf-ph${sel.has(id) ? ' on' : ''}${s.cover === id ? ' cover' : ''}"><img data-ph="${id}" data-pft="${id}" alt=""><button type="button" class="pf-star" data-pfc="${id}" aria-label="Đặt làm ảnh bìa">★</button><button type="button" class="pf-real${s.real.includes(id) ? ' on' : ''}" data-pfr="${id}" aria-label="Ảnh chụp thực tế" aria-pressed="${s.real.includes(id)}">📷</button><i>${sel.has(id) ? s.photos.indexOf(id) + 1 : ''}</i></div>`).join('') || '<p class="small muted">Chưa có ảnh — bấm "Thêm ảnh phối cảnh".</p>';
      hydratePhotos($p('#scPh'));
    };
    drawPh();
    $p('#scPh').onclick = e => {
      const t = e.target.closest('[data-pft],[data-pfc],[data-pfr]');
      if (!t) return;
      if (t.dataset.pfr) { const id = t.dataset.pfr; s.real = s.real.includes(id) ? s.real.filter(x => x !== id) : [...s.real, id]; }
      else if (t.dataset.pfc) { const id = t.dataset.pfc; if (!s.photos.includes(id)) s.photos.push(id); s.cover = id; s.photos = [id, ...s.photos.filter(x => x !== id)]; }
      else { const id = t.dataset.pft; s.photos = s.photos.includes(id) ? s.photos.filter(x => x !== id) : [...s.photos, id]; }
      drawPh();
    };
    $p('#scK').onclick = e => { const b = e.target.closest('[data-k]'); if (!b) return; s.kind = s.kind === b.dataset.k ? '' : b.dataset.k; $p('#scK').querySelectorAll('[data-k]').forEach(x => { const on = x.dataset.k === s.kind; x.classList.toggle('primary', on); x.setAttribute('aria-checked', on); }); };
    $p('#scAdd').onclick = async () => { const ids = await pickDesignPhotos(); if (!ids.length) return; p.photos = [...(p.photos || []), ...ids]; s.photos.push(...ids); save(); drawPh(); };
    $p('#pfFoot').innerHTML = `<button class="btn" type="button" id="pfBack">← Danh sách</button>${p.showcase ? '<button class="btn danger" type="button" id="pfDel">Bỏ khỏi danh sách</button>' : ''}<button class="btn primary" type="button" id="pfSave">Lưu</button>`;
    $p('#pfBack').onclick = () => { if (fresh && !p.showcase && p.name === 'Công trình mẫu mới' && !(p.photos || []).length) S.projects = S.projects.filter(x => x.id !== p.id); draw(); };
    if ($p('#pfDel')) $p('#pfDel').onclick = () => { if (!confirm('Bỏ công trình này khỏi danh sách mẫu? (Dự án và ảnh vẫn giữ nguyên)')) return; p.showcase = { ...p.showcase, on: false }; save(); toast('Đã bỏ khỏi danh sách — bấm "Cập nhật link" để khách thấy thay đổi'); draw(); };
    $p('#pfSave').onclick = () => {
      const v = { kind: s.kind || '', title: $p('#scT').value.trim(), style: $p('#scSt').value.trim(), scale: $p('#scSc').value.trim(), land: $p('#scL').value.trim(), floorArea: $p('#scA').value.trim(), place: $p('#scP').value.trim(), year: $p('#scY').value.trim(), summary: $p('#scS').value.trim(), tour: $p('#scTour').value.trim() };
      if (!v.title) { toast('Nhập tên hiển thị cho khách'); return $p('#scT').focus(); }
      if (!s.photos.length) return toast('Chọn ít nhất 1 ảnh trưng bày');
      if (v.tour && !/^https:\/\//i.test(v.tour)) return toast('Link tham quan phải bắt đầu bằng https://');
      p.showcase = { ...(p.showcase || {}), ...v, on: true, key: (p.showcase && p.showcase.key) || shareToken().slice(0, 10), photos: s.photos, real: s.real.filter(id => s.photos.includes(id)), cover: s.cover || s.photos[0], order: p.showcase && p.showcase.on ? p.showcase.order : showcaseList().length };
      if (p.name === 'Công trình mẫu mới') p.name = v.title;
      save(); render(); toast((S.settings.portfolio || {}).on ? 'Đã lưu — bấm "Cập nhật link" để khách thấy bản mới' : 'Đã lưu công trình mẫu'); draw();
    };
  };
  draw();
}

// ---------- Đưa danh sách mẫu lên link ----------
// Bản chụp chỉ gồm thông tin trưng bày. Không có: tên / SĐT chủ nhà, địa chỉ, ngân sách, chi phí, báo giá, nhật ký, mã dự án.
function portfolioSnapshot() {
  const s = S.settings, c = s.portfolio || {};
  const items = showcaseList().map(p => { const x = p.showcase; return { key: x.key, kind: SC_KINDS[x.kind] ? x.kind : '', title: x.title, style: x.style || '', scale: x.scale || '', land: x.land || '', floorArea: x.floorArea || '', place: x.place || '', year: x.year || '', summary: x.summary || '', tour: /^https:\/\//i.test(x.tour || '') ? x.tour : '', cover: x.cover, photos: x.photos || [], real: (x.real || []).filter(id => (x.photos || []).includes(id)) }; });
  return { v: 1, company: { name: s.company || '', phone: s.phone || '' }, intro: c.intro || '', items, photos: [...new Set(items.flatMap(i => i.photos))] };
}
async function portfolioImage(id) {
  const src = await getPhoto(id);
  if (!src) return null;
  const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
  const k = Math.min(1, 1920 / Math.max(img.width, img.height)), cv = document.createElement('canvas');
  cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k);
  cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
  return new Promise(res => cv.toBlob(res, 'image/jpeg', 0.85));
}
const Portfolio = {
  async publish() {
    if (!portfolioOn()) throw new Error('Tài khoản này không quản lý công trình mẫu');
    if (!window.Sync || !Sync.signedIn()) throw new Error('Cần đăng nhập đồng bộ (Cài đặt) để tạo link');
    const c = pfConf();
    if (!c.token) c.token = shareToken();
    const snap = portfolioSnapshot(), dir = c.token + '/', sent = new Set(c.sent || []);
    if (!snap.items.length) throw new Error('Chưa có công trình mẫu nào');
    for (const id of snap.photos) {
      if (sent.has(id)) continue;
      const blob = await portfolioImage(id);
      if (blob) { await Sync.shareUpload(dir + id + '.jpg', blob, 'image/jpeg'); sent.add(id); }
    }
    await Sync.shareUpload(dir + 'data.json', new Blob([JSON.stringify({ ...snap, updated: new Date().toISOString() })], { type: 'application/json' }), 'application/json');
    const gone = [...sent].filter(id => !snap.photos.includes(id));
    if (gone.length) { await Sync.shareRemove(gone.map(id => dir + id + '.jpg')).catch(() => {}); gone.forEach(id => sent.delete(id)); }
    Object.assign(c, { on: true, sent: [...sent], at: new Date().toISOString() });
    save();
  },
  async disable() {
    const c = S.settings.portfolio;
    if (!c || !c.token) return;
    await Sync.shareRemove([c.token + '/data.json', ...(c.sent || []).map(id => c.token + '/' + id + '.jpg')]);
    // Mã mới cho lần tạo sau: link cũ không dùng lại được
    S.settings.portfolio = { intro: c.intro || '' };
    save();
  },
};
window.Portfolio = Portfolio;
if (typeof ACT !== 'undefined') Object.assign(ACT, { openPortfolio: () => openPortfolio() });
