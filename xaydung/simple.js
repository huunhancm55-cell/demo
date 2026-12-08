'use strict';
/* "Báo cáo hôm nay" – màn chạm thay vì gõ cho cai thợ (và ai bật Chế độ đơn giản).
   Một lần gửi: tạo / sửa nhật ký hôm nay, đánh dấu mốc xong (kèm ảnh), báo vướng mắc. */

const SR_ISSUES = ['Thiếu vật tư', 'Thiếu thợ', 'Chờ bản vẽ', 'Chủ nhà đổi ý', 'Khác'];
const SR_WEATHER = [['☀️', 'Nắng', 0], ['⛅', 'Râm mát', 1], ['🌧️', 'Mưa', 2], ['⛈️', 'Mưa to', 3]];
const isSimple = () => isCrew() && !isSup() || !!S.ui.simple;
const myName = () => (window.Sync && Sync.signedIn() ? (Sync.me().name || Sync.me().email.split('@')[0]) : '') || S.settings.rep || '';
// Nhật ký hôm nay do người này gửi bằng màn đơn giản (mở lại để sửa, không tạo trùng)
const myTodayLog = pid => S.logs.find(l => l.projectId === pid && l.date === today() && l.simple && l.simple.by === myName());
// Danh sách tên thợ đã điểm danh ở các lần trước của công trình
// Gợi ý "Hôm nay làm gì?": việc thường gặp theo giai đoạn đang làm (chạm chọn, chọn nhiều được)
const SR_WORK = {
  prep: ['Dọn mặt bằng', 'Định vị tim mốc', 'Làm lán trại, kho vật tư', 'Che chắn công trình', 'Nhận vật tư'],
  pile: ['Ép cọc', 'Đào đất hố móng', 'Đập đầu cọc', 'Đổ bê tông lót'],
  found: ['Đào đất hố móng', 'Đổ bê tông lót', 'Gia công cốt thép', 'Lắp cốt thép móng, đà kiềng', 'Lắp cốp pha', 'Đổ bê tông móng', 'Xây tường móng', 'Lấp đất, đầm nền'],
  rough: ['Gia công cốt thép', 'Lắp cốt thép cột', 'Lắp cốt thép dầm sàn', 'Lắp cốp pha cột', 'Lắp cốp pha dầm sàn', 'Đổ bê tông cột', 'Đổ bê tông sàn', 'Tháo cốp pha', 'Xây tường', 'Tô trát', 'Đi ống điện âm', 'Đi ống nước âm', 'Kèo thép, lợp mái'],
  finish: ['Chống thấm', 'Cán nền', 'Ốp lát gạch', 'Bả matit', 'Sơn nước', 'Đóng trần thạch cao', 'Lắp đặt điện', 'Lắp thiết bị vệ sinh', 'Lắp cửa', 'Lắp lan can, cầu thang', 'Vệ sinh công trình'],
  any: ['Nhận vật tư', 'Dọn vệ sinh công trường', 'Sửa chữa, hoàn thiện lại', 'Nghiệm thu với chủ nhà'],
};
function srSuggest(pid) {
  const list = tasksOf(pid), cur = list.find(t => !t.done), g = cur ? `${cur.group} ${cur.name}` : '';
  const stage = !list.length ? ['prep', 'found', 'rough', 'finish'] : /chuẩn bị/i.test(g) ? ['prep', 'pile'] : /cọc/i.test(g) ? ['pile', 'found'] : /móng|đà kiềng|nền/i.test(g) ? ['found'] : /hoàn thiện|sơn|ốp|lát|chống thấm|cửa|thiết bị|trần|bàn giao/i.test(g) ? ['finish'] : ['rough'];
  // Việc đã ghi ở các báo cáo trước của công trình này (hay dùng nhất trước)
  const freq = new Map();
  for (const l of S.logs.filter(x => x.projectId === pid).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 30)) {
    const items = [...((l.simple && l.simple.sugg) || []), ...String((l.simple && l.simple.extra) || '').split(/\n|;/)].map(x => x.trim()).filter(x => x && x.length <= 40);
    for (const x of new Set(items)) freq.set(x, (freq.get(x) || 0) + 1);
  }
  const recent = [...freq].sort((a, b) => b[1] - a[1]).map(x => x[0]).slice(0, 8);
  const base = stage.flatMap(k => SR_WORK[k]).concat(SR_WORK.any);
  return { recent, base: [...new Set(base)].filter(x => !recent.includes(x)) };
}
const rosterOf = pid => [...new Set(S.logs.filter(l => l.projectId === pid).sort((a, b) => b.date.localeCompare(a.date)).flatMap(l => (l.simple && l.simple.attend) || []))];

function openSimpleReport(pid) {
  const live = S.projects.filter(p => !isArchived(p));
  if (!pid && live.length === 1) pid = live[0].id;
  const el = openSheet(`<header><h2>Báo cáo hôm nay</h2><button class="btn sm" data-act="closeSheet" type="button">Đóng</button></header><div class="body sr" id="srBody"></div><footer id="srFoot"></footer>`, true);
  const $s = q => $(q, el);
  const dt = toDate(today());
  // Chưa chọn công trình: chọn bằng nút to
  if (!pid) {
    $s('#srBody').innerHTML = `<p class="sr-sub">${WD[dt.getDay()]} ${ddmm(today())} · ${esc(myName())}</p><div class="sr-step"><h3><i>1</i>Báo cáo cho công trình nào?</h3>
      ${live.map(p => `<button type="button" class="sr-pick" data-pid="${p.id}">🏠 ${esc(p.name)}${myTodayLog(p.id) ? '<small>✅ Đã báo cáo hôm nay</small>' : ''}</button>`).join('') || '<p>Chưa có công trình.</p>'}</div>`;
    $s('#srFoot').innerHTML = '';
    $s('#srBody').onclick = e => { const b = e.target.closest('[data-pid]'); if (b) { closeSheet(); openSimpleReport(b.dataset.pid); } };
    return;
  }
  // Số thợ mặc định: báo cáo gần nhất của chính người này, không có thì nhật ký gần nhất của công trình
  const before = S.logs.filter(l => l.projectId === pid && l.date < today()).sort((a, b) => b.date.localeCompare(a.date));
  const p = proj(pid), old = myTodayLog(pid), prev = before.find(l => l.simple && l.simple.by === myName()) || before[0];
  const st = {
    weather: old ? WEATHER.indexOf(old.weather) : -1,
    workers: old ? +old.workers || 0 : prev ? +prev.workers || 0 : 0,
    attend: old ? [...((old.simple || {}).attend || [])] : [],
    showNames: !!(old && (old.simple || {}).attend && old.simple.attend.length),
    tasks: old ? { ...((old.simple || {}).tasks || {}) } : {},
    taskPh: {}, pick: null, photos: old ? [...(old.photos || [])] : [], added: [],
    issue: old ? ((old.simple || {}).issues || []).length > 0 || !!old.issue : null,
    issues: old ? [...((old.simple || {}).issues || [])] : [], note: old ? (old.simple || {}).note || '' : '', extra: old ? (old.simple || {}).extra || '' : '',
    sugg: old ? [...((old.simple || {}).sugg || [])] : [], moreSg: false,
  };
  const sg = srSuggest(pid);
  const roster = () => [...new Set([...rosterOf(pid), ...st.attend])];
  const td = today();
  // Việc của hôm nay: đang làm, trễ, bắt đầu trong 2 ngày tới (chưa xong)
  let work = tasksOf(pid).filter(t => !t.done && (t.start <= addDays(td, 2)) || st.tasks[t.id]).slice(0, 12);
  if (!work.length) work = tasksOf(pid).filter(t => !t.done).slice(0, 3);
  const draw = () => {
    const names = roster();
    $s('#srBody').innerHTML = `<p class="sr-sub">${WD[dt.getDay()]} ${ddmm(td)} · ${esc(myName())}${old ? ' · <b>đang sửa báo cáo đã gửi</b>' : ''}</p>
      <div class="sr-step"><h3><i>1</i>Công trình</h3><div class="sr-proj">🏠 ${esc(p.name)}</div></div>
      <div class="sr-step"><h3><i>2</i>Thời tiết</h3><div class="sr-g4">${SR_WEATHER.map(([ic, lb, i]) => `<button type="button" class="sr-big${st.weather === i ? ' on' : ''}" data-w="${i}" aria-pressed="${st.weather === i}"><b>${ic}</b>${lb}</button>`).join('')}</div></div>
      <div class="sr-step"><h3><i>3</i>Hôm nay có mấy thợ?</h3>
        <div class="sr-stepper"><button type="button" data-wk="-1" aria-label="Bớt 1 thợ">−</button><div><div class="sr-n">${st.workers}</div><small>người</small></div><button type="button" data-wk="1" aria-label="Thêm 1 thợ">+</button></div>
        <button type="button" class="sr-link" data-names>${st.showNames ? '▲ Ẩn điểm danh theo tên' : '👥 Điểm danh theo tên (không bắt buộc)'}</button>
        ${st.showNames ? `<div class="sr-names">${names.map(n => `<button type="button" class="sr-chip${st.attend.includes(n) ? ' on' : ''}" data-nm="${esc(n)}">${st.attend.includes(n) ? '✓ ' : ''}${esc(n)}</button>`).join('')}
          <div class="sr-addname"><input id="srName" placeholder="Tên thợ mới" autocomplete="off"><button type="button" class="btn" data-addname>+ Thêm</button></div>
          ${names.length ? '<p class="sr-hint">Chạm tên ai có mặt hôm nay. Số thợ tự đếm theo tên đã chọn.</p>' : '<p class="sr-hint">Thêm tên một lần, các hôm sau chỉ việc chạm.</p>'}</div>` : ''}</div>
      <div class="sr-step"><h3><i>4</i>Việc làm hôm nay</h3>
        ${work.length ? work.map(t => {
          const s = st.tasks[t.id];
          return `<div class="sr-task${s ? ' ' + s : ''}"><div class="sr-tn">${esc(t.name)}<small>${s === 'done' ? `XONG HẲN · ${(st.taskPh[t.id] || []).length || 'đã có'} ảnh` : taskState(t, td) === 'late' ? `Trễ ${diffDays(td, taskEnd(t))} ngày` : t.start > td ? `Bắt đầu ${ddmm(t.start)}` : `Hạn ${ddmm(taskEnd(t))}`}</small></div>
            ${st.pick === t.id ? `<div class="sr-pickph"><p>Báo xong cần 1 ảnh:</p><div class="sr-2btn"><button type="button" class="sr-b cam" data-xph="${t.id}" data-src="cam">📷 Chụp ngay</button><button type="button" class="sr-b lib" data-xph="${t.id}" data-src="lib">🖼 Ảnh có sẵn</button></div><button type="button" class="sr-link" data-xcancel>Hủy</button></div>` : `<div class="sr-2btn"><button type="button" class="sr-b doing${s === 'doing' ? ' on' : ''}" data-tk="${t.id}" data-st="doing" aria-pressed="${s === 'doing'}">${s === 'doing' ? '✓ ' : ''}Có làm</button><button type="button" class="sr-b done${s === 'done' ? ' on' : ''}" data-tk="${t.id}" data-st="done" aria-pressed="${s === 'done'}">${s === 'done' ? '✓ ' : '📷 '}Xong</button></div>`}</div>`;
        }).join('') + '<p class="sr-hint">Bấm <b>Xong</b> rồi chụp ảnh hoặc chọn ảnh có sẵn của việc đã làm xong.</p>' : ''}
        <label class="sr-lb">${work.length ? 'Việc khác (chạm để chọn, chọn nhiều được)' : 'Hôm nay làm gì? (chạm để chọn, chọn nhiều được)'}</label>
        ${(() => { const chip = x => `<button type="button" class="sr-chip${st.sugg.includes(x) ? ' on' : ''}" data-sg="${esc(x)}">${st.sugg.includes(x) ? '✓ ' : ''}${esc(x)}</button>`;
          const base = st.moreSg ? sg.base : sg.base.slice(0, sg.recent.length ? 6 : 10), extraPicked = st.sugg.filter(x => !sg.recent.includes(x) && !base.includes(x));
          return `${sg.recent.length ? `<p class="sr-hint">Hay làm ở công trình này:</p><div class="sr-names">${sg.recent.map(chip).join('')}</div>` : ''}
          <div class="sr-names">${[...extraPicked, ...base].map(chip).join('')}${sg.base.length > base.length ? '<button type="button" class="sr-chip more" data-sgmore>+ Xem thêm việc</button>' : ''}</div>`; })()}
        <textarea id="srExtra" rows="2" placeholder="Việc khác — gõ hoặc bấm 🎤 trên bàn phím để nói">${esc(st.extra)}</textarea></div>
      <div class="sr-step"><h3><i>5</i>Ảnh công trường</h3><div class="sr-g2"><button type="button" class="sr-cam" data-cam>📷 CHỤP ẢNH</button><button type="button" class="sr-cam lib" data-lib>🖼 ẢNH CÓ SẴN</button></div>
        <div class="sr-ths">${st.photos.map(ph => `<span class="sr-th"><img data-ph="${ph}" alt="Ảnh"><button type="button" data-rmph="${ph}" aria-label="Bỏ ảnh">×</button></span>`).join('')}</div></div>
      <div class="sr-step"><h3><i>6</i>Có vấn đề gì không?</h3>
        <div class="sr-g2"><button type="button" class="sr-big${st.issue === false ? ' on' : ''}" data-iss="0"><b>👍</b>Bình thường</button><button type="button" class="sr-big warn${st.issue ? ' on' : ''}" data-iss="1"><b>⚠️</b>Có vướng mắc</button></div>
        ${st.issue ? `<div class="sr-names">${SR_ISSUES.map(x => `<button type="button" class="sr-chip red${st.issues.includes(x) ? ' on' : ''}" data-is="${x}">${st.issues.includes(x) ? '✓ ' : ''}${x}</button>`).join('')}</div>
          <textarea id="srNote" rows="2" placeholder="Ghi thêm (bấm 🎤 trên bàn phím để nói)">${esc(st.note)}</textarea>` : ''}</div>`;
    hydratePhotos($s('#srBody'));
    $s('#srFoot').innerHTML = `<button class="sr-send" type="button" id="srSend">✅ ${old ? 'GỬI LẠI BÁO CÁO' : 'GỬI BÁO CÁO'}</button>`;
    $s('#srSend').onclick = send;
  };
  // Giữ chữ đang gõ khi vẽ lại
  const keep = () => { if ($s('#srExtra')) st.extra = $s('#srExtra').value; if ($s('#srNote')) st.note = $s('#srNote').value; };
  el.addEventListener('click', async e => {
    const b = e.target.closest('button');
    if (!b || !b.closest('#srBody')) return;
    keep();
    const scroll = $s('#srBody').scrollTop;
    const redraw = () => { draw(); $s('#srBody').scrollTop = scroll; };
    if (b.dataset.w !== undefined) { st.weather = +b.dataset.w; return redraw(); }
    if (b.dataset.wk) { st.workers = Math.max(0, st.workers + +b.dataset.wk); return redraw(); }
    if (b.dataset.names !== undefined) { st.showNames = !st.showNames; return redraw(); }
    if (b.dataset.nm !== undefined) {
      const n = b.dataset.nm, i = st.attend.indexOf(n);
      if (i >= 0) st.attend.splice(i, 1); else st.attend.push(n);
      st.workers = st.attend.length; return redraw();
    }
    if (b.dataset.addname !== undefined) {
      const n = $s('#srName').value.trim();
      if (!n) return $s('#srName').focus();
      if (!st.attend.includes(n)) st.attend.push(n);
      st.workers = st.attend.length; redraw(); return $s('#srName').focus();
    }
    if (b.dataset.tk) {
      const id = b.dataset.tk, want = b.dataset.st, cur = st.tasks[id];
      if (cur === want) { delete st.tasks[id]; return redraw(); } // bấm lại thì bỏ chọn
      if (want === 'done') { st.pick = id; return redraw(); } // hỏi chụp ngay hay chọn ảnh có sẵn
      st.tasks[id] = want; return redraw();
    }
    if (b.dataset.xcancel !== undefined) { st.pick = null; return redraw(); }
    if (b.dataset.xph) {
      const id = b.dataset.xph, ids = await pickPhotos(b.dataset.src === 'lib', b.dataset.src === 'cam');
      if (!ids.length) return toast('Cần 1 ảnh để báo xong');
      st.added.push(...ids); st.taskPh[id] = [...(st.taskPh[id] || []), ...ids];
      st.tasks[id] = 'done'; st.pick = null; return redraw();
    }
    if (b.dataset.lib !== undefined) { const ids = await pickPhotos(true, false); st.added.push(...ids); st.photos.push(...ids); return redraw(); }
    if (b.dataset.cam !== undefined) { const ids = await pickPhotos(true, true); st.added.push(...ids); st.photos.push(...ids); return redraw(); }
    if (b.dataset.rmph) { st.photos = st.photos.filter(x => x !== b.dataset.rmph); return redraw(); }
    if (b.dataset.iss !== undefined) { st.issue = b.dataset.iss === '1'; if (!st.issue) st.issues = []; return redraw(); }
    if (b.dataset.sg !== undefined) { const x = b.dataset.sg, i = st.sugg.indexOf(x); if (i >= 0) st.sugg.splice(i, 1); else st.sugg.push(x); return redraw(); }
    if (b.dataset.sgmore !== undefined) { st.moreSg = true; return redraw(); }
    if (b.dataset.is) { const i = st.issues.indexOf(b.dataset.is); if (i >= 0) st.issues.splice(i, 1); else st.issues.push(b.dataset.is); return redraw(); }
  });
  el.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'srName') { e.preventDefault(); $s('[data-addname]').click(); } });
  async function send() {
    keep();
    const picked = Object.keys(st.tasks);
    if (st.weather < 0) { toast('Chọn thời tiết hôm nay'); return $s('[data-w]').scrollIntoView({ block: 'center' }); }
    if (!picked.length && !st.sugg.length && !st.extra.trim() && !st.photos.length && !confirm('Chưa chọn việc nào, chưa chụp ảnh. Vẫn gửi báo cáo?')) return;
    if (st.issue === null) st.issue = false;
    // Nội dung nhật ký tự viết từ các việc đã chọn
    const lines = picked.map(id => { const t = S.tasks.find(x => x.id === id); return t ? `• ${t.name}${st.tasks[id] === 'done' ? ' — XONG' : ''}` : ''; }).filter(Boolean);
    if (st.sugg.length) lines.push(st.sugg.join(', '));
    if (st.extra.trim()) lines.push(st.extra.trim());
    const by = myName(), allPh = [...st.photos, ...Object.values(st.taskPh).flat().filter(x => !st.photos.includes(x))];
    const data = {
      projectId: pid, date: td, weather: WEATHER[st.weather], workers: st.workers, supervisor: by,
      content: lines.join('\n') || '(Không ghi nội dung)', issue: st.issue ? [st.issues.join(', '), st.note.trim()].filter(Boolean).join(' – ') : '',
      photos: allPh, simple: { by, at: new Date().toISOString(), tasks: st.tasks, attend: st.attend, issues: st.issues, note: st.note.trim(), extra: st.extra.trim(), sugg: [...st.sugg] },
    };
    if (old) { (old.photos || []).filter(x => !allPh.includes(x)).forEach(x => DB.del('photos', x)); Object.assign(old, data); }
    else S.logs.push({ id: uid(), ...data });
    // Mốc "Xong": đánh dấu xong kèm ảnh chụp lúc bấm Xong
    let nDone = 0;
    for (const id of picked) {
      const t = S.tasks.find(x => x.id === id);
      if (!t || st.tasks[id] !== 'done' || t.done) continue;
      t.done = true; t.doneDate = td; if (by) t.doneBy = by;
      t.photos = [...(t.photos || []), ...(st.taskPh[id] || [])];
      nDone++;
    }
    save(); render();
    $s('#srBody').innerHTML = `<div class="sr-ok"><div class="sr-okic">✅</div><h3>Đã gửi báo cáo</h3><p>${esc(p.name)}<br>${ddmm(td)} · ${st.workers} thợ${nDone ? ` · ${nDone} việc xong` : ''}${st.issue ? ' · có vướng mắc' : ''}</p></div>`;
    $s('#srFoot').innerHTML = '<button class="sr-send" type="button" data-act="closeSheet">Về trang chính</button>';
  }
  draw();
}

Object.assign(ACT, { simpleReport: d => openSimpleReport(d.id || '') });
window.openSimpleReport = openSimpleReport;
