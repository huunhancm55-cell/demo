'use strict';
/* Trang khách xem công trình mẫu: chỉ đọc bản chụp data.json đã lọc trong kho công khai, không đăng nhập. */
(() => {
  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const params = new URLSearchParams(location.hash.slice(1).replace(/^([a-z0-9]+)(&|$)/, 'k=$1$2'));
  const token = /^[a-z0-9]{10,40}$/.test(params.get('k') || '') ? params.get('k') : '';
  let server = ((window.QLXD_CONFIG || {}).supabaseUrl || '').replace(/\/+$/, '');
  const alt = params.get('s') || '';
  if (/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(alt) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(alt)) server = alt;
  const base = `${server}/storage/v1/object/public/share/${token}/`;
  const img = id => `${base}${encodeURIComponent(id)}.jpg`;
  const safeUrl = u => (/^https:\/\//i.test(u || '') ? u : '');
  const STEPS = [['Nhận bản vẽ & khảo sát', 'Xem bản vẽ, khảo sát hiện trạng công trình'], ['Lập dự toán & báo giá', 'Báo giá chi tiết 3 gói: Trọn gói / Thô + nhân công hoàn thiện / Nhân công'], ['Ký hợp đồng', 'Giá chốt theo dự toán, thanh toán theo từng mốc tiến độ'], ['Chuẩn bị khởi công', 'Định vị ranh mốc, ghi nhận hiện trạng nhà lân cận'], ['Thi công phần thô', 'Nghiệm thu thép, cốp pha trước mỗi lần đổ bê tông'], ['Hoàn thiện', 'Chống thấm, ốp lát, sơn, lắp thiết bị; phát sinh đều ký xác nhận trước'], ['Bàn giao & bảo hành', 'Nghiệm thu bàn giao, bảo hành 12 tháng']];
  const STEPS_FULL = [['Khảo sát & tư vấn', 'Khảo sát hiện trạng, trao đổi nhu cầu, công năng, ngân sách'], ['Báo giá & ký hợp đồng thiết kế', 'Phí thiết kế theo diện tích; thanh toán 30% khi ký'], ['Lên mặt bằng', 'Đo đạc, lên mặt bằng công năng, sửa đến khi chốt (7–10 ngày)'], ['Phối cảnh 3D', '3D mặt tiền, sửa 3 lần; thanh toán 40% khi duyệt (10–15 ngày)'], ['Hồ sơ thiết kế & xin phép', 'Kiến trúc, kết cấu, điện nước; nộp hồ sơ xin phép; thanh toán 30% khi bàn giao (15–20 ngày)'], ['Lập dự toán & báo giá thi công', '3 gói: Trọn gói / Thô + nhân công hoàn thiện / Nhân công; ký thi công trong 6 tháng được trừ 50% / 30% phí thiết kế'], ['Ký hợp đồng thi công', 'Giá chốt theo dự toán, thanh toán theo từng mốc tiến độ'], ...STEPS.slice(3)];
  let D = null, filter = '', fkind = '', proc = 'build';
  const KINDS = { tk: 'Thiết kế', tc: 'Thi công', tktc: 'Thiết kế & thi công' };
  const BY = { tk: 'Thiết kế bởi', tc: 'Thi công bởi', tktc: 'Thiết kế & thi công bởi' };

  const hashFor = key => `#${token}${alt ? '&s=' + encodeURIComponent(alt) : ''}${key ? '&i=' + encodeURIComponent(key) : ''}`;
  function list() {
    const items = D.items.filter(i => (!filter || i.style === filter) && (!fkind || i.kind === fkind || (fkind !== 'tktc' && i.kind === 'tktc'))),
      styles = [...new Set(D.items.map(i => i.style).filter(Boolean))], kinds = Object.keys(KINDS).filter(k => D.items.some(i => i.kind === k));
    const nk = k => D.items.filter(i => i.kind === k || (k !== 'tktc' && i.kind === 'tktc')).length;
    document.title = `Công trình mẫu – ${D.company.name || 'Hữu Nhân'}`;
    $('#app').innerHTML = `<header class="top"><img src="logo.png" alt=""><div><b>HỮU NHÂN</b><span>${esc(D.company.name)}</span></div>
        ${D.company.phone ? `<div class="ph"><span>Hotline / Zalo</span><strong>${esc(D.company.phone)}</strong></div>` : ''}</header>
      <h1>Công trình mẫu</h1>
      ${D.intro ? `<p class="intro">${esc(D.intro)}</p>` : `<p class="intro">${D.items.length} công trình do ${esc(D.company.name || 'công ty')} thực hiện. Chạm vào từng công trình để xem ảnh và thông tin.</p>`}
      ${kinds.length > 1 ? `<div class="chips" role="group" aria-label="Lọc theo hạng mục"><button type="button" data-fk="" class="${fkind ? '' : 'on'}">Tất cả hạng mục</button>${kinds.map(k => `<button type="button" data-fk="${k}" class="${fkind === k ? 'on' : ''}">${KINDS[k]} (${nk(k)})</button>`).join('')}</div>` : ''}
      ${styles.length > 1 ? `<div class="chips" role="group" aria-label="Lọc theo phong cách"><button type="button" data-f="" class="${filter ? '' : 'on'}">Tất cả (${D.items.length})</button>${styles.map(s => `<button type="button" data-f="${esc(s)}" class="${filter === s ? 'on' : ''}">${esc(s)} (${D.items.filter(i => i.style === s).length})</button>`).join('')}</div>` : ''}
      <div class="grid">${items.map(i => `<button type="button" class="item" data-i="${esc(i.key)}"><div class="ph"><img loading="lazy" src="${img(i.cover)}" alt="${esc(i.title)}">${KINDS[i.kind] ? `<span class="k">${KINDS[i.kind]}</span>` : ''}<span class="n">${i.photos.length} ảnh${i.tour ? ' · 3D' : ''}</span></div>
        <h2>${esc(i.title)}</h2><p>${[i.scale, i.style, i.place].filter(Boolean).map(esc).join(' · ')}</p></button>`).join('') || '<p class="empty">Không có công trình phù hợp.</p>'}</div>
      <h2 class="mau-h2">Quy trình làm việc</h2>
      <div class="chips" role="group" aria-label="Chọn quy trình"><button type="button" data-proc="build" class="${proc === 'build' ? 'on' : ''}">Đã có bản vẽ (${STEPS.length} bước)</button><button type="button" data-proc="full" class="${proc === 'full' ? 'on' : ''}">Thiết kế & thi công (${STEPS_FULL.length} bước)</button></div>
      <p class="intro">${proc === 'full' ? 'Hữu Nhân thiết kế trọn bộ rồi thi công — một đầu mối từ bản vẽ đến chìa khóa.' : 'Anh / chị đã có bản vẽ: gửi bản vẽ để nhận báo giá dự toán chi tiết.'} Rõ ràng từng bước, minh bạch từng chi phí.</p>
      <ol class="mau-steps">${(proc === 'full' ? STEPS_FULL : STEPS).map(([t, n], i) => `<li><i>${i + 1}</i><div><b>${esc(t)}</b><span>${esc(n)}</span></div></li>`).join('')}</ol>
      <p class="foot">© ${esc(D.company.name)}${D.updated ? ` · cập nhật ${new Date(D.updated).toLocaleDateString('vi-VN')}` : ''}</p>`;
  }
  function detail(key) {
    const i = D.items.find(x => x.key === key);
    const dt = $('#dt');
    if (!i) { dt.hidden = true; document.body.style.overflow = ''; return; }
    const real = new Set(i.real || []), tag = id => (real.size ? `<span class="tg${real.has(id) ? ' r' : ''}">${real.has(id) ? 'Ảnh thực tế' : 'Phối cảnh'}</span>` : '');
    const specs = [['Hạng mục', KINDS[i.kind]], ['Quy mô', i.scale], ['Phong cách', i.style], ['Kích thước đất', i.land], ['Diện tích sàn', i.floorArea ? `${i.floorArea} m²` : ''], ['Khu vực', i.place], ['Năm', i.year]].filter(x => x[1]);
    dt.innerHTML = `<div class="dt-bar"><button type="button" class="btn" data-back aria-label="Quay lại danh sách">← Danh sách</button><span class="t">${esc(i.title)}</span></div>
      <div class="gal" id="gal" tabindex="0" aria-label="Ảnh công trình">${i.photos.map((p, n) => `<figure><img ${n > 1 ? 'loading="lazy" ' : ''}src="${img(p)}" alt="${esc(i.title)} – ${real.has(p) ? 'ảnh thực tế' : 'ảnh'} ${n + 1}">${tag(p)}</figure>`).join('')}</div>
      ${i.photos.length > 1 ? `<div class="galnav"><button type="button" data-g="-1" aria-label="Ảnh trước">‹</button><span id="gpos">1 / ${i.photos.length}</span><button type="button" data-g="1" aria-label="Ảnh sau">›</button></div>
      <div class="ths">${i.photos.map((p, n) => `<button type="button" data-t="${n}" class="${n ? '' : 'on'}" aria-label="Ảnh ${n + 1}"><img loading="lazy" src="${img(p)}" alt="">${real.has(p) ? '<b class="rd" title="Ảnh thực tế"></b>' : ''}</button>`).join('')}</div>` : ''}
      <div class="info"><h2>${esc(i.title)}</h2>
        ${specs.length ? `<div class="specs">${specs.map(([k, v]) => `<div><small>${k}</small><b>${esc(v)}</b></div>`).join('')}</div>` : ''}
        ${i.summary ? `<p class="sum">${esc(i.summary)}</p>` : ''}
        <div class="cta">${safeUrl(i.tour) ? `<a class="btn pri" href="${esc(safeUrl(i.tour))}" target="_blank" rel="noopener noreferrer">🎬 Tham quan 3D</a>` : ''}
          ${D.company.phone ? `<a class="btn" href="tel:${esc(D.company.phone.replace(/\s/g, ''))}">📞 Gọi tư vấn</a><span class="phn">Hotline / Zalo: <strong>${esc(D.company.phone)}</strong></span>` : ''}</div>
        <p class="foot">${BY[i.kind] || 'Thực hiện bởi'} ${esc(D.company.name)}</p></div>`;
    dt.hidden = false; dt.scrollTop = 0; document.body.style.overflow = 'hidden';
    const gal = $('#gal'), n = i.photos.length;
    const cur = () => Math.round(gal.scrollLeft / gal.clientWidth);
    const go = k => gal.scrollTo({ left: Math.max(0, Math.min(n - 1, k)) * gal.clientWidth, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    gal.onscroll = () => { const k = cur(); const g = $('#gpos'); if (g) g.textContent = `${k + 1} / ${n}`; dt.querySelectorAll('.ths button').forEach((b, j) => b.classList.toggle('on', j === k)); };
    dt.onclick = e => {
      const b = e.target.closest('[data-back],[data-g],[data-t]');
      if (!b) return;
      if (b.dataset.back !== undefined) { location.hash = hashFor(''); return; }
      if (b.dataset.g) go(cur() + +b.dataset.g); else go(+b.dataset.t);
    };
    gal.onkeydown = e => { if (e.key === 'ArrowRight') go(cur() + 1); if (e.key === 'ArrowLeft') go(cur() - 1); };
    gal.focus({ preventScroll: true });
  }
  function route() {
    if (!D) return;
    const k = new URLSearchParams(location.hash.slice(1).replace(/^([a-z0-9]+)(&|$)/, 'k=$1$2')).get('i');
    detail(k || '');
  }
  document.addEventListener('click', e => {
    const f = e.target.closest('[data-f]'), k = e.target.closest('[data-fk]'), it = e.target.closest('.item');
    if (f) { filter = f.dataset.f; list(); }
    const pr = e.target.closest('[data-proc]'); if (pr) { proc = pr.dataset.proc; list(); }
    if (k) { fkind = k.dataset.fk; list(); }
    if (it) location.hash = hashFor(it.dataset.i);
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#dt').hidden) location.hash = hashFor(''); });
  window.addEventListener('hashchange', route);
  (async () => {
    if (!token || !server) { $('#app').innerHTML = '<p class="err">Link không đúng. Vui lòng xin lại link từ Hữu Nhân.</p>'; return; }
    try {
      const r = await fetch(base + 'data.json', { cache: 'no-cache' });
      if (!r.ok) throw new Error(r.status);
      D = await r.json();
      if (!Array.isArray(D.items) || !D.items.length) throw new Error('empty');
      D.company = D.company || {};
      list(); route();
    } catch (e) { $('#app').innerHTML = '<p class="err">Danh sách công trình mẫu hiện không còn chia sẻ hoặc link đã được thay. Vui lòng liên hệ Hữu Nhân để nhận link mới.</p>'; }
  })();
})();
