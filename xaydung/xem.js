'use strict';
/* Trang chủ nhà xem tiến độ: chỉ đọc bản chụp data.json trong kho công khai, không có số tiền, không đăng nhập. */
(() => {
  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fdate = iso => (iso ? iso.split('-').reverse().join('/') : '');
  const ddmm = iso => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : '');
  const params = new URLSearchParams(location.hash.slice(1).replace(/^([a-z0-9]+)(&|$)/, 'k=$1$2'));
  const token = params.get('k') || '';
  // Máy chủ: theo cấu hình của app; chỉ nhận máy chủ khác nếu là Supabase hoặc máy thử nghiệm
  let server = ((window.QLXD_CONFIG || {}).supabaseUrl || '').replace(/\/+$/, '');
  const alt = params.get('s') || '';
  if (/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(alt) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(alt)) server = alt;
  const base = `${server}/storage/v1/object/public/share/${token}/`;
  const img = id => `${base}${encodeURIComponent(id)}.jpg`;
  const ST = { done: ['Đã xong', 'green'], doing: ['Đang làm', 'orange'], late: ['Đang trễ', 'red'], todo: ['Sắp tới', ''] };
  const ACC = { pass: ['Đã nghiệm thu', 'green'], fail: ['Nghiệm thu chưa đạt – đang sửa', 'red'], wait: ['Chờ nghiệm thu', 'orange'] };
  const STEPS = [['Nhận bản vẽ & khảo sát', 'Xem bản vẽ, khảo sát hiện trạng công trình'], ['Lập dự toán & báo giá', 'Báo giá chi tiết 3 gói: Trọn gói / Thô + nhân công hoàn thiện / Nhân công'], ['Ký hợp đồng', 'Giá chốt theo dự toán, thanh toán theo từng mốc tiến độ'], ['Chuẩn bị khởi công', 'Định vị ranh mốc, ghi nhận hiện trạng nhà lân cận'], ['Thi công phần thô', 'Nghiệm thu thép, cốp pha trước mỗi lần đổ bê tông'], ['Hoàn thiện', 'Chống thấm, ốp lát, sơn, lắp thiết bị; phát sinh đều ký xác nhận trước'], ['Bàn giao & bảo hành', 'Nghiệm thu bàn giao, bảo hành 12 tháng']];
  const STEPS_FULL = [['Khảo sát & tư vấn', 'Khảo sát hiện trạng, trao đổi nhu cầu, công năng, ngân sách'], ['Báo giá & ký hợp đồng thiết kế', 'Phí thiết kế theo diện tích; thanh toán 30% khi ký'], ['Lên mặt bằng', 'Đo đạc, lên mặt bằng công năng, sửa đến khi chốt (7–10 ngày)'], ['Phối cảnh 3D', '3D mặt tiền, sửa 3 lần; thanh toán 40% khi duyệt (10–15 ngày)'], ['Hồ sơ thiết kế & xin phép', 'Kiến trúc, kết cấu, điện nước; nộp hồ sơ xin phép; thanh toán 30% khi bàn giao (15–20 ngày)'], ['Lập dự toán & báo giá thi công', '3 gói: Trọn gói / Thô + nhân công hoàn thiện / Nhân công; ký thi công trong 6 tháng được trừ 50% / 30% phí thiết kế'], ['Ký hợp đồng thi công', 'Giá chốt theo dự toán, thanh toán theo từng mốc tiến độ'], ...STEPS.slice(3)];
  // Nút mở / thu gọn phần còn lại (.xv-rest đứng ngay trước nút)
  const more = t => `<button type="button" class="btn sm xv-more" data-more="${esc(t)}">${esc(t)} ▾</button>`;
  const badge = ([t, c]) => `<span class="badge ${c}">${t}</span>`;
  const thumbs = (ids, cls = 'xv-ths') => (ids && ids.length ? `<div class="${cls}">${ids.map(id => `<img loading="lazy" src="${img(id)}" alt="Ảnh công trình" data-full>`).join('')}</div>` : '');

  function render(d) {
    const s = d.stats, p = d.project, w = d.week || {};
    document.title = `${p.name} – Tiến độ`;
    const groups = [];
    for (const t of d.tasks) { let g = groups.find(x => x.name === t.g); if (!g) groups.push(g = { name: t.g, items: [] }); g.items.push(t); }
    const cur = groups.find(g => g.items.some(t => t.st !== 'done'));
    const plan = d.tasks.length > 0, ds = d.designs || [];
    const dsHTML = ds.length ? `<h2>Phương án thiết kế</h2>${ds.map(o => `<div class="card xv-ds"><div class="row between wrap" style="gap:8px"><b>${esc(o.name)}</b>${badge(o.chosen ? ['Đã chốt', 'green'] : ['Gửi anh / chị xem', 'orange'])}</div>
        <div class="small muted">${esc(o.stage)}${o.v > 1 ? ` · bản sửa lần ${o.v - 1}` : ''}</div>${o.note ? `<p class="small">${esc(o.note)}</p>` : ''}
        <div class="xv-dsg">${o.items.map(i => `<figure><img loading="lazy" src="${img(i.ph)}" alt="${esc(i.t || i.k)}" data-full><figcaption class="small">${esc([i.k, i.t, i.r].filter(Boolean).join(' · '))}</figcaption></figure>`).join('')}</div></div>`).join('')}` : '';
    $('#xv').innerHTML = `<div class="xv-top"><img src="logo.png" alt="Hữu Nhân"><div><div class="co">${esc(d.company.name)}</div>${d.company.phone ? `<div class="ph">Hotline/Zalo: <a href="tel:${esc(d.company.phone.replace(/\s/g, ''))}">${esc(d.company.phone)}</a></div>` : ''}</div></div>
      ${p.cover ? `<img class="xv-cover" src="${img(p.cover)}" alt="Phối cảnh công trình" data-full>` : ''}
      <h1>${esc(p.name)}</h1><p class="small muted">${esc(p.address)}${p.start && plan ? ` · Khởi công ${fdate(p.start)}` : ''}</p>
      ${dsHTML}
      ${d.steps ? (() => { const L = d.steps.v === 'full' ? STEPS_FULL : STEPS; return `<h2>${d.steps.v === 'full' ? 'Quy trình thiết kế & thi công' : 'Quy trình thi công'}</h2><ol class="xv-steps">${L.map(([t, n], i) => { const k = i + 1, cls = k < d.steps.cur || d.steps.done ? 'ok' : k === d.steps.cur ? 'now' : ''; return `<li class="${cls}${d.steps.v === 'full' && k === 6 ? ' xv-sep' : ''}"><b>${k}. ${esc(t)}</b>${k === d.steps.cur && !d.steps.done ? ' <span class="badge orange">Đang ở bước này</span>' : ''}<span class="small muted">${esc(n)}${k === L.length && d.steps.warrantyTo ? ` · <b>bảo hành tới ${fdate(d.steps.warrantyTo)}</b>` : ''}</span></li>`; }).join('')}</ol>`; })() : ''}
      ${plan ? `<div class="card mt"><div class="row between wrap" style="gap:8px"><div><div class="small muted">Đã hoàn thành</div><div class="xv-pct">${s.pct}%</div></div>
        ${s.late ? badge([`Trễ ${s.lateDays} ngày`, 'red']) : badge(['Đúng tiến độ', 'green'])}</div>
        <div class="bar xv-bar"><i class="ok" style="width:${s.pct}%"></i></div>
        <div class="xv-kv"><div><small>Mốc đã xong</small><b>${s.done}/${s.total}</b></div><div><small>Dự kiến bàn giao</small><b>${fdate(s.finish) || '—'}</b></div><div><small>Đang thi công</small><b>${esc(cur ? cur.name : 'Đã hoàn thành')}</b></div></div></div>` : ''}
      ${plan && w.from ? `<h2>Tuần này (${ddmm(w.from)} – ${ddmm(w.to)})</h2><div class="card">
        ${w.done.length ? `<div class="bold small">Đã xong</div><ul class="small">${w.done.map(n => `<li>${esc(n)}</li>`).join('')}</ul>` : '<p class="small muted">Chưa có mốc nào hoàn thành trong tuần.</p>'}
        ${w.next.length ? `<div class="bold small mt">Sắp làm</div><ul class="small">${w.next.map(n => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}</div>` : ''}
      ${(() => { const dsIds = new Set(ds.flatMap(o => o.items.map(i => i.ph))), ph = d.photos.filter(id => id !== p.cover && !dsIds.has(id)); return ph.length ? `<h2>Hình ảnh mới nhất</h2>${thumbs(ph.slice(0, 3), 'xv-gal')}${ph.length > 3 ? `<div class="xv-rest" hidden>${thumbs(ph.slice(3), 'xv-gal')}</div>${more(`Xem toàn bộ ${ph.length} ảnh`)}` : ''}` : ''; })()}
      ${plan ? '<h2>Các giai đoạn thi công</h2>' : ''}
      ${groups.map(g => {
        const done = g.items.filter(t => t.st === 'done').length, late = g.items.some(t => t.st === 'late');
        const st = done === g.items.length ? 'done' : late ? 'late' : g.items.some(t => t.st !== 'todo') ? 'doing' : 'todo';
        return `<details class="xv-g"${g === cur ? ' open' : ''}><summary><span class="dot ${st}"></span><span class="grow">${esc(g.name)}</span><span class="small muted">${done}/${g.items.length} · ${ddmm(g.items[0].s)}–${ddmm(g.items.reduce((m, t) => (t.e > m ? t.e : m), ''))}</span></summary>
          ${g.items.map(t => `<div class="xv-t"><div class="row"><span class="dot ${t.st}"></span><div class="grow"><div>${esc(t.n)}</div>
            <div class="small muted">${t.st === 'done' ? `Xong ${fdate(t.dd)}` : `Kế hoạch ${ddmm(t.s)} – ${ddmm(t.e)}`}</div></div>
            <div style="text-align:right">${badge(ST[t.st] || ST.todo)}${ACC[t.acc] ? `<div class="mt">${badge(ACC[t.acc])}</div>` : ''}</div></div>${thumbs(t.ph)}</div>`).join('')}</details>`;
      }).join('')}
      ${(d.materials || []).length ? `<h2>Vật liệu, thiết bị đã chốt</h2><div class="card">${d.materials.map(m => `<div class="row xv-mat" style="gap:10px;padding:6px 0">${m.ph && m.ph[0] ? `<img loading="lazy" src="${img(m.ph[0])}" alt="" data-full class="xv-mph">` : ''}<div class="grow" style="min-width:0"><div class="small muted">${esc(m.area)}</div><b>${esc(m.name)}</b><div class="small muted">${esc([m.brand, m.spec].filter(Boolean).join(' · '))}</div></div>${m.st === 'chosen' ? badge([`Đã chốt ${ddmm(m.date)}`, 'green']) : badge(['Chờ chốt', 'orange'])}</div>`).join('')}</div>` : ''}
      ${d.changes.length ? `<h2>Thay đổi / phát sinh</h2><div class="card">${d.changes.map(c => `<div class="row between small" style="padding:4px 0"><span><b>${esc(c.no)}</b> ${esc(c.title)}${c.days ? ` · ${c.days > 0 ? '+' : ''}${c.days} ngày` : ''}</span>${badge([esc(c.status), /duyệt$/.test(c.status) && !/Chờ|Không/.test(c.status) ? 'green' : /Chờ/.test(c.status) ? 'orange' : ''])}</div>`).join('')}</div>` : ''}
      ${d.logs.length ? `<h2>Nhật ký công trường</h2><div class="card">${d.logs.map((l, i) => `${i === 3 ? '<div class="xv-rest" hidden>' : ''}<div class="xv-log"><div class="small"><b>${fdate(l.date)}</b>${l.weather ? ` · ${esc(l.weather)}` : ''}${l.workers ? ` · ${l.workers} người` : ''}</div><div class="xv-pre small mt">${esc(l.content)}</div>${thumbs(l.ph)}</div>`).join('')}${d.logs.length > 3 ? `</div>${more(`Xem toàn bộ nhật ký (${d.logs.length} ngày)`)}` : ''}</div>` : ''}
      ${/^[a-z0-9]{10,40}$/.test(d.mau || '') ? `<a class="card xv-mau" href="mau.html#${d.mau}${alt ? '&s=' + encodeURIComponent(alt) : ''}"><b>🏠 Xem các công trình mẫu ${esc(d.company.name || '')} đã thiết kế</b><span class="small muted">Ảnh phối cảnh, quy mô, phong cách để tham khảo thêm</span></a>` : ''}
      <p class="xv-foot">Cập nhật lúc ${new Date(d.updated).toLocaleString('vi-VN')}<br>Trang chỉ để xem, do ${esc(d.company.name || 'nhà thầu')} gửi.</p>`;
  }
  function fail(msg) { $('#xv').innerHTML = `<div class="card"><b>Không mở được trang tiến độ</b><p class="small muted mt">${msg}</p></div>`; }

  document.addEventListener('click', e => {
    const im = e.target.closest('img[data-full]');
    const mb = e.target.closest('.xv-more');
    if (mb) { const r = mb.previousElementSibling, open = r.hidden; r.hidden = !open; mb.textContent = open ? 'Thu gọn ▴' : mb.dataset.more + ' ▾'; if (!open) mb.scrollIntoView({ block: 'center' }); return; }
    if (im) { $('#lb img').src = im.src; $('#lb').hidden = false; }
    else if (e.target.closest('#lb')) $('#lb').hidden = true;
  });
  if (!/^[a-z0-9]{12,}$/.test(token) || !server) return fail('Link không đúng. Vui lòng hỏi lại nhà thầu link mới.');
  fetch(base + 'data.json?t=' + Date.now(), { cache: 'no-store' })
    .then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(render)
    .catch(() => fail('Link đã tắt hoặc chưa có dữ liệu. Vui lòng liên hệ nhà thầu.'));
})();
