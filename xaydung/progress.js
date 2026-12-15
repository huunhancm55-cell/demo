'use strict';
/* Tiến độ công trình — đợt 1: lập kế hoạch theo mẫu từng tầng, đánh dấu xong kèm ảnh, % hoàn thành, cảnh báo trễ.
   Mỗi mốc là một bản ghi riêng (S.tasks) có projectId, để đồng bộ an toàn khi nhiều người cùng cập nhật. */

const DAY_MS = 86400000;
const toDate = iso => new Date(iso + 'T00:00:00');
const isoOf = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const addDays = (iso, n) => { const d = toDate(iso); d.setDate(d.getDate() + n); return isoOf(d); };
const diffDays = (a, b) => Math.round((toDate(a) - toDate(b)) / DAY_MS);
const ddmm = iso => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : '');
const taskDays = t => Math.max(1, Math.round(+t.days || 1));
// ---------- Ngày nghỉ (Tết…): số ngày của mốc là ngày làm việc, không tính những ngày nghỉ của công trình ----------
const TET = { 2026: '2026-02-17', 2027: '2027-02-06', 2028: '2028-01-26', 2029: '2029-02-13', 2030: '2030-02-03', 2031: '2031-01-23', 2032: '2032-02-11', 2033: '2033-01-31', 2034: '2034-02-19', 2035: '2035-02-08' };
const canChi = y => ['Canh', 'Tân', 'Nhâm', 'Quý', 'Giáp', 'Ất', 'Bính', 'Đinh', 'Mậu', 'Kỷ'][y % 10] + ' ' + ['Tý', 'Sửu', 'Dần', 'Mão', 'Thìn', 'Tỵ', 'Ngọ', 'Mùi', 'Thân', 'Dậu', 'Tuất', 'Hợi'][(y - 4) % 12];
// Mặc định nghỉ từ khoảng 23 tháng Chạp đến hết mùng 8 Tết (sửa được)
const tetBreak = y => ({ from: addDays(TET[y], -7), to: addDays(TET[y], 7), name: `Nghỉ Tết ${canChi(y)}`, tet: y });
// Các Tết nằm trong khoảng [a, b] chưa có ngày nghỉ nào trùng
const tetsIn = (a, b, br = []) => Object.keys(TET).map(Number).filter(y => { const t = tetBreak(y); return t.to >= a && t.from <= b && !br.some(x => x.from <= t.to && x.to >= t.from); });
const normBreaks = list => {
  const out = [];
  for (const b of (list || []).filter(b => b && b.from && b.to && b.to >= b.from).map(b => ({ ...b })).sort((a, b) => a.from.localeCompare(b.from))) {
    const l = out[out.length - 1];
    if (l && b.from <= addDays(l.to, 1)) { if (b.to > l.to) l.to = b.to; } else out.push(b);
  }
  return out;
};
const breaksOf = pid => { const p = pid && typeof proj === 'function' ? proj(pid) : null; return p && p.breaks && p.breaks.length ? p.breaks : []; };
const brLen = b => diffDays(b.to, b.from) + 1;
const inBreak = (br, iso) => br.find(b => iso >= b.from && iso <= b.to);
// Ngày làm việc đầu tiên từ iso (rơi vào ngày nghỉ thì sang ngày sau kỳ nghỉ)
const snapWork = (br, iso) => { for (const b of br) if (iso >= b.from && iso <= b.to) iso = addDays(b.to, 1); return iso; };
function workEnd(br, start, days) {
  if (!br.length) return addDays(start, days - 1);
  const s = snapWork(br, start);
  let e = addDays(s, days - 1);
  for (const b of br) { if (b.to < s) continue; if (b.from > e) break; e = addDays(e, brLen(b)); }
  return e;
}
// Số ngày làm việc trong [a, b)
function workCount(br, a, b) {
  if (b <= a) return 0;
  let n = diffDays(b, a);
  for (const b2 of br) { const l = b2.from > a ? b2.from : a, r = b2.to < addDays(b, -1) ? b2.to : addDays(b, -1); if (r >= l) n -= diffDays(r, l) + 1; }
  return n;
}
// Dời iso đi n ngày làm việc (n âm: sớm lại), bỏ qua ngày nghỉ
function workShift(br, iso, n) {
  if (!br.length) return addDays(iso, n);
  let d = n > 0 ? snapWork(br, iso) : iso;
  const st = n > 0 ? 1 : -1;
  for (let i = 0; i < Math.abs(n); i++) { d = addDays(d, st); let b; while ((b = inBreak(br, d))) d = st > 0 ? addDays(b.to, 1) : addDays(b.from, -1); }
  return d;
}
const workDiff = (br, a, b) => (a >= b ? workCount(br, b, a) : -workCount(br, a, b));
const wShift = (pid, iso, n) => workShift(breaksOf(pid), iso, n);
const wDiff = (pid, a, b) => workDiff(breaksOf(pid), a, b);
const wNext = (pid, iso) => snapWork(breaksOf(pid), addDays(iso, 1));
const taskEnd = t => workEnd(breaksOf(t.projectId), t.start, taskDays(t));
// Ngày nghỉ nằm trong thời gian của mốc
const taskOff = t => { const br = breaksOf(t.projectId); return br.length ? diffDays(taskEnd(t), t.start) + 1 - taskDays(t) : 0; };
// Đổi ngày nghỉ của công trình: giữ nguyên số ngày làm việc giữa các mốc chưa xong
function setBreaks(pid, list) {
  const p = proj(pid), ob = breaksOf(pid), nb = normBreaks(list), undone = tasksOf(pid).filter(t => !t.done);
  if (!undone.length) { p.breaks = nb; return; }
  const A0 = snapWork(ob, undone.reduce((m, t) => (t.start < m ? t.start : m), undone[0].start));
  const idx = undone.map(t => [t, workCount(ob, A0, snapWork(ob, t.start))]);
  p.breaks = nb;
  const A1 = snapWork(nb, A0);
  idx.forEach(([t, i]) => { t.start = workShift(nb, A1, i); });
}
const tasksOf = pid => S.tasks.filter(t => t.projectId === pid).sort((a, b) => a.order - b.order);
const LV = n => (n === 0 ? 'tầng trệt' : `lầu ${n}`);
const LVT = n => (n === 0 ? 'Tầng trệt' : `Lầu ${n}`);

// Mẫu tiến độ theo bảng tiến độ trong quy trình công ty (nhà trệt + 1 lầu ≈ 128–134 ngày), tách theo từng tầng.
// chk: mốc cần nghiệm thu công việc khuất (dùng cho đợt 3) · pay: mốc gắn đợt thanh toán (dùng cho đợt 2)
function buildPlan(o) {
  const L = Math.max(0, Math.min(6, +o.floors || 0)), out = [];
  const add = (group, name, days, x = {}) => out.push({ group, name, days, ...x });
  add('Chuẩn bị', 'Định vị ranh mốc, lập biên bản hiện trạng nhà lân cận', 1);
  add('Chuẩn bị', 'Lán trại, điện nước thi công, che chắn công trình', 1, { par: 1 });
  if (o.pile) add('Phần móng', 'Ép cọc', 3, { chk: 'coc' });
  add('Phần móng', 'Đào móng', 5, { chk: 'daomong' });
  add('Phần móng', 'Cốt thép, cốp pha móng và đà kiềng', 8, { chk: 'thep' });
  add('Phần móng', 'Đổ bê tông móng, đà kiềng', 2, { pay: 'mong' });
  add('Phần móng', 'Hầm tự hoại, hồ nước', 5);
  const topSlab = o.tum ? 'sàn sân thượng' : 'sàn mái';
  for (let n = 0; n <= L; n++) {
    const g = 'Phần thô – ' + LVT(n), next = n < L ? `sàn ${LV(n + 1)}` : topSlab;
    add(g, `Cốt thép, cốp pha, đổ bê tông cột ${LV(n)}`, 4, { chk: 'thep' });
    add(g, `Xây tường bao ${LV(n)}`, 5);
    if (n === L && !o.tum && o.roof !== 'btct') { add(g, o.roof === 'ngoi' ? 'Kèo thép, lợp mái ngói' : 'Kèo thép, lợp mái tôn', 6, { pay: 'mai' }); continue; }
    add(g, `Cốt thép, cốp pha dầm ${next}`, 7, { chk: 'thep' });
    add(g, `Đổ bê tông ${next}`, 1, { pay: n === 0 ? 'san2' : (n === L && !o.tum ? 'mai' : '') });
  }
  if (o.tum) {
    const g = 'Phần thô – Tum';
    add(g, 'Cột, xây tường tum thang', 4, { chk: 'thep' });
    if (o.roof === 'btct') { add(g, 'Cốt thép, cốp pha mái tum', 4, { chk: 'thep' }); add(g, 'Đổ bê tông mái tum', 1, { pay: 'mai' }); }
    else add(g, o.roof === 'ngoi' ? 'Kèo thép, lợp mái ngói tum' : 'Kèo thép, lợp mái tôn tum', 4, { pay: 'mai' });
  }
  for (let n = 0; n <= L; n++) {
    const g = 'Xây tô, điện nước – ' + LVT(n);
    add(g, `Xây tường ngăn ${LV(n)}`, 6);
    add(g, `Đi điện nước âm ${LV(n)}`, 4, { par: 1, chk: 'diennuoc' });
    add(g, `Tô trát ${LV(n)}`, 7);
  }
  if (o.tum) add('Xây tô, điện nước – Tum', 'Xây tô tum thang', 4);
  for (let i = out.length - 1; i >= 0; i--) if (out[i].group.startsWith('Xây tô')) { out[i].pay = 'xayto'; break; }
  add('Chống thấm', 'Chống thấm sàn vệ sinh, ban công, sân thượng (ngâm nước 48 giờ)', 5, { chk: 'chongtham' });
  for (let n = 0; n <= L; n++) {
    const g = 'Hoàn thiện – ' + LVT(n);
    add(g, `Ốp lát ${LV(n)}`, 6);
    add(g, `Trần thạch cao ${LV(n)}`, 4);
    add(g, `Sơn nước ${LV(n)}`, 4);
  }
  add('Cửa, thiết bị', 'Sơn ngoại thất', 4);
  add('Cửa, thiết bị', 'Lắp cửa, đá granite, lan can', 5, { pay: 'cua' });
  add('Cửa, thiết bị', 'Lắp thiết bị điện nước, chạy thử 2 giờ', 4, { chk: 'thietbi' });
  add('Bàn giao', 'Vệ sinh công nghiệp', 5);
  add('Bàn giao', 'Nghiệm thu, bàn giao công trình', 1, { pay: 'bangiao' });
  return out;
}
// Xếp ngày nối tiếp; mốc "par" làm song song với mốc ngay trước
function schedule(list, start, br = []) {
  let cursor = snapWork(br, start), prev = null;
  for (const t of list) {
    t.start = t.par && prev ? prev.start : cursor;
    const next = snapWork(br, addDays(workEnd(br, t.start, taskDays(t)), 1));
    if (next > cursor) cursor = next;
    prev = t;
  }
  return list;
}
function taskState(t, td = today()) {
  if (t.done) return 'done';
  if (taskEnd(t) < td) return 'late';
  if (t.start <= td) return 'doing';
  return 'todo';
}
function planStats(list) {
  const td = today(), total = list.reduce((a, t) => a + taskDays(t), 0), doneDays = list.filter(t => t.done).reduce((a, t) => a + taskDays(t), 0);
  const late = list.filter(t => taskState(t, td) === 'late');
  return {
    pct: total ? Math.round(doneDays / total * 100) : 0,
    done: list.filter(t => t.done).length,
    late: late.length,
    lateDays: late.reduce((m, t) => Math.max(m, diffDays(td, taskEnd(t))), 0),
    next: list.find(t => !t.done),
    finish: list.reduce((m, t) => (taskEnd(t) > m ? taskEnd(t) : m), ''),
  };
}
const STATE_BADGE = (t, td = today()) => {
  const s = taskState(t, td);
  if (s === 'done') return `<span class="badge green">Xong ${ddmm(t.doneDate)}</span>`;
  if (s === 'late') return `<span class="badge red">Trễ ${diffDays(td, taskEnd(t))} ngày</span>`;
  if (s === 'doing') return '<span class="badge orange">Đang làm</span>';
  return '<span class="badge">Chưa tới</span>';
};

// Mốc cần nghiệm thu đoán theo tên công việc (công trình cải tạo, danh sách tự nhập)
function guessChk(name) {
  const n = String(name || '').toLowerCase();
  if (/ép cọc|cọc/.test(n)) return 'coc';
  if (/đào/.test(n) && /móng|hố/.test(n)) return 'daomong';
  if (/cốt thép|thép sàn|thép dầm|cốp pha/.test(n)) return 'thep';
  if (/(điện|nước|(^|[\s,;(])ống|cấp thoát|pccc|điều hòa|máy lạnh)/.test(n) && /((^|\s)âm\s|(^|\s)đi\s|(^|[\s,;(])ống|dây)/.test(n)) return 'diennuoc';
  if (/chống thấm/.test(n)) return 'chongtham';
  if (/thiết bị|lắp đặt (đèn|máy|thiết)|chạy thử/.test(n)) return 'thietbi';
  return '';
}
// Danh sách dán từ hợp đồng: dòng giai đoạn (I. / A. / kết thúc bằng ":" / chữ in hoa), dòng công việc có thể ghi số ngày ở cuối
function parsePlanText(text) {
  const out = [];
  let group = 'Thi công';
  for (let line of String(text || '').split(/\r?\n/)) {
    line = line.replace(/\t+/g, ' | ').trim();
    if (!line) continue;
    const isGroup = /^(#+\s*|[IVXLC]+[.)]\s+|[A-HJ-Z][.)]\s+|(PHẦN|HẠNG MỤC|GIAI ĐOẠN)\b)/i.test(line) && !/\d+\s*ngày/i.test(line) || /:\s*$/.test(line)
      || (line.length > 3 && line === line.toUpperCase() && /[A-ZÀ-Ỹ]/.test(line) && !/\d+\s*NGÀY/.test(line));
    if (isGroup) { group = line.replace(/^#+\s*/, '').replace(/^[IVXLC]+[.)]\s+|^[A-Z][.)]\s+/i, '').replace(/:\s*$/, '').trim() || group; continue; }
    // Ngày bắt đầu – hoàn thành ghi trong dòng (dd/mm/yyyy), phần sau dấu | cuối cùng là ghi chú
    const dm = [...line.matchAll(/(\d{1,2})\/(\d{1,2})\/(\d{4})/g)].map(x => `${x[3]}-${x[2].padStart(2, '0')}-${x[1].padStart(2, '0')}`);
    let note = '', start = '';
    if (dm.length) {
      const parts = line.split('|').map(x => x.trim());
      const di = parts.findIndex(x => /\d{1,2}\/\d{1,2}\/\d{4}/.test(x));
      note = di >= 0 ? parts.slice(di + 1).join(' | ') : '';
      line = di > 0 ? parts.slice(0, di).join(' | ') : line.replace(/\d{1,2}\/\d{1,2}\/\d{4}/g, '').replace(/[–-]\s*$/, '');
      start = dm[0];
      if (dm[1] && dm[1] >= dm[0]) { const name = line.replace(/^(\d+(\.\d+)*[.)]?|[-–•*+])\s*/, '').replace(/[|–:-]\s*$/, '').trim(); if (name) out.push({ group, name, start, days: diffDays(dm[1], dm[0]) + 1, note, inc: true, src: true }); continue; }
    }
    let days = 2;
    const m = /(?:[-–:|(,]\s*)?(\d+(?:[.,]\d+)?)\s*(?:ngày|n)\s*\)?\s*$/i.exec(line) || /\|\s*(\d+(?:[.,]\d+)?)\s*$/.exec(line);
    if (m) { days = Math.max(1, Math.round(dec(m[1]))); line = line.slice(0, m.index).trim(); }
    const name = line.replace(/^(\d+(\.\d+)*[.)]?|[-–•*+])\s*/, '').replace(/[|–:-]\s*$/, '').trim();
    if (name) out.push({ group, name, days, ...(start ? { start } : {}), ...(note ? { note } : {}), inc: true, src: true });
  }
  return out;
}
// Lịch thanh toán dán từ hợp đồng: "Tên đợt – điều kiện | 15% | 384.192.282" (dấu | hoặc tab)
function parsePayText(text) {
  const out = [];
  for (let line of String(text || '').split(/\r?\n/)) {
    line = line.trim();
    if (!line || /^(tổng|cộng)\b/i.test(line)) continue;
    const parts = line.split(/\s*\|\s*|\t+/).map(x => x.trim()).filter(Boolean);
    let pct = 0, amount = 0;
    const rest = [];
    for (const x of parts) {
      const m = /^(\d+(?:[.,]\d+)?)\s*%/.exec(x);
      if (m && !pct) pct = dec(m[1]);
      else if (/^\d{1,3}([.,]\d{3})+(\s*(đ|đồng|₫))?$|^\d{5,}(\s*(đ|đồng|₫))?$/.test(x)) amount = num(x);
      else rest.push(x);
    }
    const label = rest.join(' – ').replace(/\s+/g, ' ');
    if (!label || (!pct && !amount)) continue;
    out.push({ label, pct, amount, ...(/bảo hành/i.test(label) ? { link: 'manual' } : {}) });
  }
  return out;
}
// Hạng mục trong báo giá / hợp đồng → mốc tiến độ (nhóm hạng mục → giai đoạn)
// Báo giá thiết kế: mỗi đợt thanh toán là một giai đoạn (công việc + số ngày lấy mức cao), đợt thu khi duyệt / bàn giao thành mốc gắn thanh toán
const DSG_GROUPS = ['Giai đoạn 1 – Mặt bằng', 'Giai đoạn 2 – Phối cảnh 3D', 'Giai đoạn 3 – Hồ sơ thiết kế'];
function designRows(pays) {
  const out = [];
  (pays || []).forEach((x, i) => {
    const group = pays.length === 3 ? DSG_GROUPS[i] : `Giai đoạn ${i + 1}`, days = Math.max(1, ...String(x.days || '').match(/\d+/g)?.map(Number) || [5]);
    out.push({ group, name: String(x.note || x.label || `Giai đoạn ${i + 1}`).trim(), days, inc: true, src: true });
    const link = autoLink(x.label);
    if (link && link !== 'sign') { const nm = String(x.label).replace(/^khi\s+/i, '').trim(); out.push({ group, name: nm.charAt(0).toUpperCase() + nm.slice(1), days: 1, inc: true, src: true, pay: link }); }
  });
  return out;
}
function planFromQuote(q) {
  if (q.form === 'design' && typeof designPays === 'function') return designRows(designPays(q));
  const out = [];
  let group = 'Thi công';
  for (const it of q.items || []) {
    if (it.head) { group = String(it.name || '').trim() || group; continue; }
    if (!String(it.name || '').trim()) continue;
    out.push({ group, name: String(it.name).trim(), days: 2, inc: true, src: true });
  }
  return out;
}

// ---------- Sổ vật liệu đã chốt ----------
const MAT_STATUS = { proposed: ['Đề xuất', ''], waiting: ['Chờ chủ nhà chốt', 'orange'], chosen: ['Đã chốt', 'green'], replaced: ['Đã thay', ''] };
const matsOf = pid => (S.materials || []).filter(m => m.projectId === pid).sort((a, b) => String(a.area || '').localeCompare(String(b.area || ''), 'vi') || ({ waiting: 0, chosen: 1, proposed: 2, replaced: 3 }[a.status] - { waiting: 0, chosen: 1, proposed: 2, replaced: 3 }[b.status]));
// Các bản đã bị thay (cũ nhất cuối)
function matHistory(m) {
  const out = [];
  let r = m;
  while (r && r.replaces && out.length < 20) { r = S.materials.find(x => x.id === r.replaces); if (r) out.push(r); }
  return out;
}
// Hạn chốt: ô "Cần chốt trước" do chủ thầu nhập; trống thì gợi ý = ngày bắt đầu mốc tiến độ dùng vật liệu đó – số ngày đặt hàng
// [chữ ở vị trí / tên vật liệu, chữ ở mốc tiến độ, số ngày đặt hàng]
const MAT_LEAD = [[/gạch|ốp|lát/i, /ốp|lát/i, 7], [/sơn|bả/i, /sơn|bả/i, 3], [/thiết bị vệ sinh|tbvs|lavabo|bồn cầu|vòi sen/i, /thiết bị|vệ sinh/i, 7], [/cửa|nhôm|kính/i, /cửa/i, 14], [/đá|granite|cầu thang/i, /ốp đá|lát đá|đá cầu thang|granite/i, 10], [/trần|thạch cao/i, /trần|thạch cao/i, 5], [/đèn|công tắc|ổ cắm/i, /đèn|thiết bị điện/i, 5], [/ngói/i, /lợp|ngói/i, 7]];
function matDue(m) {
  if (m.due) return { date: m.due, auto: false };
  // Mục tạo từ gợi ý: bám theo đúng mốc tiến độ đã gợi ý (kế hoạch dời thì hạn dời theo)
  if (m.sugTask) { const t = (S.tasks || []).find(x => x.id === m.sugTask); if (t && !t.done && t.start) return { date: addDays(t.start, -(+m.sugLead || 7)), auto: true, task: t.name, lead: +m.sugLead || 7 }; }
  const s = `${m.area || ''} ${m.name || ''}`, r = MAT_LEAD.find(x => x[0].test(s));
  if (!r) return null;
  const t = tasksOf(m.projectId).filter(t => !t.done && r[1].test(`${t.group || ''} ${t.name || ''}`)).sort((a, b) => String(a.start).localeCompare(String(b.start)))[0];
  return t && t.start ? { date: addDays(t.start, -r[2]), auto: true, task: t.name, lead: r[2] } : null;
}
// Gợi ý vật liệu chủ nhà cần chốt theo các mốc tiến độ chưa làm: [chữ ở tên mốc, danh mục (phần còn lại của tên mốc = tầng), số ngày đặt hàng]
// [chữ ở tên mốc, danh mục [tên, chữ nhận ra vật liệu đã có]] (phần còn lại của tên mốc = tầng), số ngày đặt hàng]
const MAT_SUG = [[/ốp lát/i, [['Gạch lát nền', /lát nền|gạch nền/], ['Gạch ốp vệ sinh', /ốp (tường )?(vệ sinh|wc|toilet)|gạch ốp/]], 7], [/trần thạch cao/i, [['Mẫu trần thạch cao', /trần/]], 5], [/sơn nước/i, [['Màu sơn nội thất', /sơn (nội|trong)|màu sơn(?! ngoại)/]], 3],
  [/sơn ngoại thất|sơn mặt tiền/i, [['Màu sơn ngoại thất', /sơn ngoại|sơn mặt tiền/]], 3], [/cửa/i, [['Cửa đi, cửa sổ (chất liệu, màu)', /cửa/]], 14], [/granite|ốp đá|đá cầu thang/i, [['Đá granite cầu thang, bậc tam cấp', /đá|granite/]], 10],
  [/lan can/i, [['Lan can cầu thang, ban công', /lan can/]], 10], [/thiết bị (điện nước|vệ sinh)|lắp thiết bị/i, [['Thiết bị vệ sinh (bồn cầu, lavabo, sen)', /thiết bị vệ sinh|tbvs|bồn cầu|lavabo/], ['Đèn, công tắc, ổ cắm', /đèn|công tắc|ổ cắm/]], 7], [/ngói/i, [['Ngói lợp mái', /ngói/]], 7]];
const LV_RE = /tầng|lầu|tum|trệt|sân thượng/i;
const MAT_TBD = 'Chờ chọn mẫu';
const matKey = s => String(s || '').toLowerCase().replace(/\s+/g, ' ').trim();
function matSuggest(pid) {
  const p = proj(pid) || {}, off = new Set(p.matSugOff || []);
  const have = (S.materials || []).filter(m => m.projectId === pid && m.status !== 'replaced').map(m => matKey(m.area + ' ' + m.name));
  // Đã có vật liệu cùng loại: cùng tầng, hoặc vật liệu đó không ghi tầng (dùng chung cả nhà)
  const covered = (re, lvl) => have.some(h => re.test(h) && (!lvl || h.includes(matKey(lvl)) || !LV_RE.test(h)));
  const out = [], seen = new Set();
  for (const t of tasksOf(pid).filter(t => !t.done && t.start).sort((a, b) => a.start.localeCompare(b.start))) {
    for (const [re, items, lead] of MAT_SUG) {
      if (!re.test(t.name || '')) continue;
      const lv = String(t.name).replace(re, '').replace(/^[\s,–-]+|[\s,–-]+$/g, ''), lvl = LV_RE.test(lv) ? lv : '';
      for (const [nm, alias] of items) {
        const area = `${nm} ${lvl}`.trim(), k = matKey(area);
        if (seen.has(k) || off.has(k) || covered(alias, lvl)) continue;
        seen.add(k); out.push({ area, key: k, task: t, lead, due: addDays(t.start, -lead) });
      }
    }
  }
  return out.sort((a, b) => a.due.localeCompare(b.due));
}
function matSugHTML(pid) {
  const L = matSuggest(pid);
  if (!L.length) return '';
  const td = today(), soon = addDays(td, 30), near = L.filter(x => x.due <= soon);
  const row = x => `<div class="row mat-sug" style="gap:8px;padding:6px 0"><div class="grow" style="min-width:0"><b>${esc(x.area)}</b><div class="small ${x.due < td ? 'neg' : x.due <= addDays(td, 7) ? 'warn' : 'muted'}">${x.due < td ? '⚠ đã qua hạn chốt' : 'cần chốt trước'} ${fdate(x.due)} · cho “${esc(x.task.name)}” bắt đầu ${ddmm(x.task.start)}</div></div>
    <button class="btn sm" type="button" data-sgadd="${esc(x.key)}">+ Thêm</button><button class="linkbtn" type="button" data-sgoff="${esc(x.key)}" aria-label="Bỏ gợi ý ${esc(x.area)}">Bỏ</button></div>`;
  return `<div class="card mb mat-sugs"><div class="row between wrap" style="gap:6px"><b>💡 Gợi ý cần chủ nhà chốt theo tiến độ</b>${near.length ? `<button class="btn sm primary" type="button" id="sgAll">+ Thêm ${near.length} mục 30 ngày tới</button>` : ''}</div>
    <p class="small muted">Theo các mốc chưa làm; hạn chốt = ngày bắt đầu mốc trừ thời gian đặt hàng. Thêm vào thì mục hiện ở “Việc cần chốt” trên link chủ nhà, hạn tự dời theo kế hoạch.</p>
    ${L.slice(0, 5).map(row).join('')}${L.length > 5 ? `<details><summary class="small">Xem thêm ${L.length - 5} gợi ý</summary>${L.slice(5).map(row).join('')}</details>` : ''}</div>`;
}
function matFromSug(pid, x) {
  const m = { id: uid(), projectId: pid, area: x.area, name: MAT_TBD, brand: '', spec: '', supplier: '', unit: '', price: 0, photos: [], status: 'waiting', chosenDate: '', chosenBy: '', note: '', due: '', sugTask: x.task.id, sugLead: x.lead };
  S.materials.push(m); return m;
}
const matDueText = m => { const d = m.status === 'waiting' && matDue(m); return d ? ` · ${d.date < today() ? '⚠ quá hạn chốt' : 'cần chốt trước'} ${fdate(d.date)}${d.auto ? ' (tự tính)' : ''}` : ''; };
function materialsHTML(pid, list, withPrice) {
  const p = proj(pid) || {}, s = S.settings;
  const th = x => `<th bgcolor="#eeeeee" style="background-color:#eeeeee">${x}</th>`;
  return `<p class="c"><b>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</b><br><b><u>Độc lập – Tự do – Hạnh phúc</u></b></p>
<h1>BẢNG CHỐT VẬT LIỆU, THIẾT BỊ HOÀN THIỆN</h1><p class="c">Công trình: <b>${esc(p.name || '')}</b>${p.address ? ' – ' + esc(p.address) : ''}</p>
<table><tr>${['STT', 'Vị trí / hạng mục', 'Vật liệu (tên, mã, thương hiệu)', 'Màu / quy cách', ...(withPrice ? ['Đơn giá (đ)'] : []), 'Chốt', 'Ảnh mẫu'].map(th).join('')}</tr>
${list.map((m, i) => `<tr><td class="c">${i + 1}</td><td>${esc(m.area || '')}</td><td><b>${esc(m.name)}</b>${m.brand ? '<br>' + esc(m.brand) : ''}${m.supplier ? '<br><i>NCC: ' + esc(m.supplier) + '</i>' : ''}</td><td>${esc(m.spec || '')}</td>${withPrice ? `<td class="r">${+m.price ? fmt(m.price) + (m.unit ? '/' + esc(m.unit) : '') : ''}</td>` : ''}<td>${m.status === 'chosen' ? `${fdate(m.chosenDate)}${m.chosenBy ? '<br>' + esc(m.chosenBy) : ''}` : '<i>chờ chốt</i>'}</td><td class="c">${(m.photos || [])[0] && photoCache.get(m.photos[0]) ? `<img src="${photoCache.get(m.photos[0])}" style="width:90px;height:70px;object-fit:cover">` : ''}</td></tr>`).join('')}</table>
<p><i>Bên A xác nhận đã chọn các vật liệu, thiết bị trên. Mọi thay đổi sau ngày chốt được lập bổ sung và có thể phát sinh chi phí, thời gian.</i></p>
<table class="nb signs"><tr><td class="c"><b>BÊN A (CHỦ NHÀ)</b><br><i>(Ký, ghi rõ họ tên)</i><br><br><br><br><br><b>${esc(p.client || '')}</b></td><td class="c"><b>BÊN B (NHÀ THẦU)</b><br><i>(Ký, ghi rõ họ tên)</i><br><br><br><br><br><b>${esc(s.rep || '')}</b></td></tr></table>`;
}

// Sửa ngày ở "Sửa dự án": đổi khởi công → dời các mốc chưa xong; đổi ngày xong → giãn / co các mốc chưa xong
function syncPlanDates(pid, oldStart, oldEnd, newStart, newEnd) {
  const undone = () => tasksOf(pid).filter(t => !t.done);
  let msg = [];
  const d1 = newStart && oldStart ? diffDays(newStart, oldStart) : 0;
  if (d1 && confirm(`Ngày khởi công đổi ${d1 > 0 ? 'lùi' : 'sớm'} ${Math.abs(d1)} ngày.\nDời cả kế hoạch ${tasksOf(pid).length} mốc theo? (mốc đã xong vẫn giữ trạng thái và ngày xong thực tế)`)) {
    tasksOf(pid).forEach(t => { t.start = breaksOf(pid).length ? (t.start === oldStart ? newStart : wShift(pid, t.start, wDiff(pid, newStart, oldStart))) : addDays(t.start, d1); });
    msg.push(`dời ${Math.abs(d1)} ngày`);
  }
  const curEnd = planStats(tasksOf(pid)).finish;
  // Chỉ giãn / co khi người dùng đổi ô "Dự kiến xong" (chỉ đổi khởi công thì ngày xong dời theo)
  if (newEnd && curEnd && newEnd !== oldEnd && newEnd !== curEnd && undone().length) {
    const r = fitPlanToEnd(pid, newEnd, true);
    if (r && confirm(`Kế hoạch tiến độ đang xong ngày ${fdate(curEnd)}.\n${newEnd > curEnd ? 'Giãn' : 'Co'} ${r.n} mốc chưa xong để xong đúng ngày ${fdate(newEnd)}?\n(Thời gian mỗi mốc ${newEnd > curEnd ? 'tăng' : 'giảm'} khoảng ${Math.abs(Math.round((r.k - 1) * 100))}%)`)) {
      fitPlanToEnd(pid, newEnd); msg.push(`${newEnd > curEnd ? 'giãn' : 'co'} để xong ${fdate(newEnd)}`);
    } else if (!r) toast('Ngày dự kiến xong quá sớm so với các mốc đang làm — không co được kế hoạch');
  }
  if (msg.length) setTimeout(() => toast('Đã cập nhật tiến độ: ' + msg.join(', ')), 300);
}
// Giãn / co đều các mốc chưa xong (giữ thứ tự và các việc gối đầu) để mốc cuối xong đúng ngày end
function fitPlanToEnd(pid, end, dry) {
  const list = tasksOf(pid).filter(t => !t.done);
  if (!list.length) return null;
  const br = breaksOf(pid), A = snapWork(br, list.reduce((m, t) => (t.start < m ? t.start : m), list[0].start)), F = list.reduce((m, t) => (taskEnd(t) > m ? taskEnd(t) : m), '');
  // Tính trên ngày làm việc (bỏ ngày nghỉ Tết…)
  const span = workCount(br, A, addDays(F, 1)), want = workCount(br, A, addDays(end, 1));
  if (want < Math.max(3, list.length / 4)) return null;
  const k = want / span;
  if (dry) return { k, n: list.length };
  for (const t of list) {
    const s0 = workCount(br, A, snapWork(br, t.start)), e0 = workCount(br, A, addDays(taskEnd(t), 1));
    const s1 = Math.round(s0 * k), e1 = Math.max(s1 + 1, Math.round(e0 * k));
    t.start = workShift(br, A, s1); t.days = e1 - s1;
  }
  // Làm tròn có thể lệch 1–2 ngày: chỉnh mốc kết thúc muộn nhất cho khớp đúng ngày xong
  const last = list.reduce((m, t) => (taskEnd(t) > taskEnd(m) ? t : m), list[0]), diff = workDiff(br, end, taskEnd(last));
  if (diff) last.days = Math.max(1, taskDays(last) + diff);
  return { k, n: list.length };
}

// Tóm tắt trên thẻ dự án
function progressSummaryHTML(p) {
  const list = tasksOf(p.id);
  if (!list.length) return '';
  const st = planStats(list);
  return `<div class="prog tap" data-act="openProgress" data-id="${p.id}">
    <div class="row between small"><span class="muted">Tiến độ</span><span><b>${st.pct}%</b> · ${st.done}/${list.length} mốc${st.finish ? ` · dự kiến xong ${fdate(st.finish)}` : ''}</span></div>
    <div class="bar mt"><i class="ok" style="width:${st.pct}%"></i></div>
    <div class="row between wrap small mt" style="gap:6px"><span class="clip grow">${st.next ? `Tiếp theo: <b>${esc(st.next.name)}</b> · ${ddmm(st.next.start)}–${ddmm(taskEnd(st.next))}` : '<b class="pos">Đã xong tất cả các mốc</b>'}</span>${st.late ? `<span class="badge red">Trễ ${st.lateDays} ngày · ${st.late} mốc</span>` : ''}</div>
    ${isCrew() ? '' : (() => { const due = [...dueStages(p.id).map(s => `${s.nm} · ${short(s.amount)}`), ...changeSummary(p.id).unpaid.map(c => `${c.no} · ${short(changeTotal(c))}`)]; return due.length ? `<div class="small mt warn">💰 Đến hạn thu: ${due.join(', ')}</div>` : ''; })()}
    ${(() => { const w = accWaiting(p.id); return w.length ? `<div class="small mt warn">📋 Chờ nghiệm thu: ${w.length} mốc (${esc(w[0].name)}${w.length > 1 ? '…' : ''})</div>` : ''; })()}</div>`;
}
function progressLinkLabel(p) { const l = tasksOf(p.id); return l.length ? `Tiến độ (${planStats(l).pct}%)` : 'Lập tiến độ'; }

// ---------- Thanh toán theo tiến độ (đợt 2) ----------
// Hợp đồng thi công của dự án = báo giá hình thức Nhân công / Trọn gói thô đã soạn hợp đồng (ưu tiên báo giá đã duyệt, mới nhất)
function contractFor(pid) {
  let qs = S.quotes.filter(q => q.projectId === pid && (q.form === 'labor' || q.form === 'rough') && q.ct && q.ct.form === q.form && Array.isArray(q.ct.pay) && q.ct.pay.length);
  if (!qs.length) qs = S.quotes.filter(q => q.projectId === pid && q.form === 'design' && q.ct && q.ct.form === 'design' && Array.isArray(q.ct.pay) && q.ct.pay.length);
  qs.sort((a, b) => (b.status === 'approved') - (a.status === 'approved') || String(b.date || '').localeCompare(String(a.date || '')));
  return qs[0] || null;
}
// Tự nhận mốc theo chữ trong "Thời điểm" của đợt: "Khi xong bê tông móng" → mốc đổ bê tông móng…
const PAY_RULES = [['sign', /ký hợp đồng|tạm ứng/i], ['bangiao', /bàn giao|quyết toán/i], ['duyet3d', /duyệt.*3d/i], ['pct', /(\d+)\s*%\s*(khối lượng|tiến độ)/i], ['mong', /móng/i], ['san2', /sàn (tầng 2|lầu 1)/i], ['mai', /mái/i], ['xayto', /xây tô|tô trát/i], ['cua', /cửa|thiết bị|granite/i]];
function autoLink(label) {
  for (const [k, re] of PAY_RULES) { const m = re.exec(label || ''); if (m) return k === 'pct' ? 'pct:' + m[1] : k; }
  return '';
}
// Nguồn lịch thanh toán: lịch lập riêng cho dự án (hợp đồng ký ngoài app) hoặc hợp đồng soạn trong app
function paySrc(pid) {
  const p = proj(pid);
  if (p && p.pay && Array.isArray(p.pay.stages) && p.pay.stages.length) return { kind: 'project', pay: p.pay.stages, value: +p.pay.value || p.pay.stages.reduce((a, x) => a + (+x.amount || 0), 0), no: p.pay.no || '', date: p.pay.date || '' };
  const q = contractFor(pid);
  return q ? { kind: 'quote', q, pay: q.ct.pay, value: contractValue(q, q.ct).value, no: q.ct.no || q.no, date: q.ct.date || '' } : null;
}
// "Đợt N" trong tên đợt ↔ mốc tiến độ có ghi chú "Mốc thanh toán Đợt N" (bảng tiến độ dán từ hợp đồng)
function noteLink(label, list) {
  const m = /Đợt\s*(\d+)/i.exec(label || '');
  if (!m) return '';
  const re = new RegExp(`Đợt\\s*${m[1]}(?!\\d)`, 'i'), t = list.find(x => re.test(x.note || ''));
  return t ? t.id : '';
}
function payStages(pid) {
  const src = paySrc(pid);
  if (!src) return null;
  const list = tasksOf(pid), st = planStats(list), value = src.value, calc = payAmounts(value, src.pay);
  const am = src.pay.map((x, i) => (+x.amount > 0 ? +x.amount : calc[i]));
  // Tên đợt: hợp đồng trong app đánh số "đợt N"; lịch tự lập lấy phần trước dấu " – " (VD "Ký hợp đồng", "Đợt 1")
  const nameOf = (x, i) => { if (src.kind !== 'project') return [`đợt ${i + 1}`, x.label]; const [a, ...b] = String(x.label || '').split(/\s+[–-]\s+/); return [a || `Đợt ${i + 1}`, b.join(' – ')]; };
  const stages = src.pay.map((x, i) => {
    const [nm, title] = nameOf(x, i), cap = nm.charAt(0).toUpperCase() + nm.slice(1);
    const link = x.link || noteLink(x.label, list) || autoLink(x.label);
    if (link === 'manual') return { i, nm, cap, title, label: x.label, pct: +x.pct || 0, amount: am[i], link, task: null, when: 'thu khi đến hạn – bấm Đã thu khi nhận tiền', dueDate: '', paid: x.paid || null, state: x.paid ? 'paid' : 'manual' };
    let task = null, due = false, dueDate = '', when = '';
    if (link === 'sign') { due = true; dueDate = src.date; when = 'khi ký hợp đồng'; }
    else if (link.startsWith('pct:')) { const need = +link.slice(4); due = list.length > 0 && st.pct >= need; when = `khi đạt ${need}% tiến độ (hiện ${st.pct}%)`; }
    else if (link) {
      task = list.find(t => t.id === link) || list.find(t => t.pay === link) || null;
      if (task) { due = !!task.done; dueDate = task.doneDate || ''; when = `khi xong "${task.name}"`; }
    }
    return { i, nm, cap, title, label: x.label, pct: +x.pct || 0, amount: am[i], link: task || link === 'sign' || link.startsWith('pct:') ? link : '', task, when, dueDate, paid: x.paid || null, state: x.paid ? 'paid' : due ? 'due' : 'wait' };
  });
  return { ...src, value, stages };
}
const dueStages = pid => { const ps = payStages(pid); return ps ? ps.stages.filter(s => s.state === 'due') : []; };
// Nhắc trên đầu trang Dự án: mọi đợt đến hạn thu chưa thu
function dueBannerHTML() {
  const rows = S.projects.flatMap(p => [
    ...dueStages(p.id).map(s => ({ p, text: `${s.nm} (${fmt(s.pct)}%) ${s.title}`, amount: s.amount })),
    ...changeSummary(p.id).unpaid.map(c => ({ p, text: `phát sinh ${c.no} ${c.title || ''}`, amount: changeTotal(c) })),
  ]);
  if (!rows.length) return '';
  return `<div class="card mb due-card"><div class="row between wrap" style="gap:6px"><b>💰 Đến hạn thu tiền · ${rows.length} khoản</b><b class="num">${money(rows.reduce((a, r) => a + r.amount, 0))}</b></div>
    ${rows.map(r => `<div class="row between small mt tap" data-act="openProgress" data-id="${r.p.id}"><span class="grow clip">${esc(r.p.name)} – ${esc(r.text)}</span><b class="num">${short(r.amount)}</b></div>`).join('')}</div>`;
}
function payCardHTML(pid, detailsOpen) {
  const ps = payStages(pid);
  if (!ps) return `<div class="card mb small"><div class="row between wrap" style="gap:8px"><b>💰 Thanh toán theo tiến độ</b><button class="btn sm primary" type="button" id="paySetup">+ Lập lịch thanh toán</button></div>
    <p class="muted mt">Chưa có lịch thanh toán. Nhập các đợt theo hợp đồng (dán từ bảng lịch thanh toán được) để app nhắc thu tiền khi xong mốc. Hợp đồng soạn từ báo giá <b>Nhân công</b> / <b>Trọn gói thô</b> trong app thì tự có lịch.</p></div>`;
  const list = tasksOf(pid), paid = ps.stages.filter(s => s.state === 'paid').reduce((a, s) => a + s.amount, 0);
  const opts = s => [['', `Tự động${s.link ? '' : ' (chưa nhận ra)'}`], ['sign', 'Khi ký hợp đồng'], ['pct:50', 'Khi đạt 50% tiến độ'], ['pct:70', 'Khi đạt 70% tiến độ'], ['manual', 'Thu tay (bấm Đã thu khi nhận)'], ...list.map(t => [t.id, `${t.group} › ${t.name}`])]
    .map(([v, l]) => `<option value="${esc(v)}"${(ps.pay[s.i].link || '') === v ? ' selected' : ''}>${esc(l)}</option>`).join('');
  return `<div class="card mb pay-card"><div class="row between wrap" style="gap:6px"><b>💰 Thanh toán theo tiến độ</b><span class="small muted">${ps.no ? 'HĐ ' + esc(ps.no) + ' · ' : ''}${short(ps.value)} · đã thu ${short(paid)}${ps.kind === 'project' ? ' · <button class="linkbtn" type="button" id="paySetup">Sửa lịch</button>' : ''}</span></div>
    ${ps.stages.map(s => `<div class="pay-row ${s.state}"><div class="grow" style="min-width:0"><div><b>${esc(s.cap)}</b> · ${fmt(s.pct)}%${s.title ? ' · ' + esc(s.title) : ''}</div>
      <div class="small ${s.state === 'due' ? 'warn' : 'muted'}">${s.state === 'paid' ? `✓ Đã thu ${fdate(s.paid.date)}`
        : s.state === 'due' ? `⚠ Đến hạn thu${s.task ? ` – đã xong "${esc(s.task.name)}"${s.dueDate ? ' ngày ' + ddmm(s.dueDate) : ''}` : ''}`
        : s.state === 'manual' ? `Thu tay – bấm Đã thu khi nhận tiền`
        : s.link ? `Chưa đến – ${esc(s.when)}${s.task ? ` · dự kiến ${fdate(taskEnd(s.task))}` : ''}` : 'Chưa gắn mốc – chọn ở mục bên dưới'}</div></div>
      <b class="num">${fmt(s.amount)}</b>${s.state === 'due' ? `<button class="btn sm primary" type="button" data-paid="${s.i}">Đã thu</button>` : s.state === 'manual' ? `<button class="btn sm" type="button" data-paid="${s.i}">Đã thu</button>` : s.state === 'paid' ? `<button class="linkbtn" type="button" data-unpaid="${s.i}">Bỏ</button>` : ''}</div>`).join('')}
    <details class="mt"${detailsOpen ? ' open' : ''}><summary class="small" data-pdet>Gắn đợt thanh toán với mốc tiến độ</summary>
      ${ps.stages.map(s => `<div class="kvrow plink"><span class="small">${esc(s.cap)}${s.title ? ' · ' + esc(s.title) : ''}</span><select data-plink="${s.i}" aria-label="Mốc cho ${esc(s.nm)}">${opts(s)}</select></div>`).join('')}
    </details>${(() => { const cs = changeSummary(pid); return cs.list.length ? `<div class="row between wrap small mt tap" data-gotab="chg" style="gap:6px"><span>➕ Phát sinh đã duyệt: <b>${cs.approved > 0 ? '+' : ''}${fmt(cs.approved)}</b>${cs.pending ? ` · ${cs.pending} phiếu chờ duyệt` : ''}</span>${cs.unpaid.length ? `<span class="warn">Chưa thu ${short(cs.unpaid.reduce((a, c) => a + changeTotal(c), 0))}</span>` : ''}</div>` : ''; })()}</div>`;
}

// ---------- Biểu đồ thời gian: kế hoạch (thanh xám) và thực tế (thanh màu theo trạng thái) ----------
function chartHTML(pid, list, show, width, edit) {
  const td = today(), rows = list.filter(show);
  if (!rows.length) return '<p class="muted small">Không có mốc nào.</p>';
  const NAME = width < 640 ? 132 : 250;
  let start = rows.reduce((m, t) => (t.start < m ? t.start : m), rows[0].start);
  let end = rows.reduce((m, t) => [taskEnd(t), t.doneDate || '', m].reduce((a, b) => (b > a ? b : a)), td);
  start = addDays(start, -2); end = addDays(end, 4);
  // Máy tính: thu nhỏ tỉ lệ để thấy trọn kế hoạch; điện thoại: giữ tối thiểu 6px/ngày và cho cuộn ngang
  const days = diffDays(end, start) + 1, ppd = Math.max(width >= 800 ? 2 : 6, Math.min(28, (width - NAME - 4) / days)), W = Math.ceil(days * ppd);
  const x = iso => Math.round(diffDays(iso, start) * ppd);
  const step = 7 * ppd >= 46 ? 7 : 14;
  let firstMon = start;
  while (toDate(firstMon).getDay() !== 1) firstMon = addDays(firstMon, 1);
  const ticks = [];
  for (let d = firstMon; d <= end; d = addDays(d, step)) ticks.push(`<span style="left:${x(d)}px">${ddmm(d)}</span>`);
  const pays = {};
  (payStages(pid) || { stages: [] }).stages.forEach(s => { if (s.task) pays[s.task.id] = s; });
  const bar = (a, b, cls, glyph) => {
    const l = x(a), w = Math.max(ppd, x(addDays(b, 1)) - l);
    return `<i class="gt-act ${cls}" style="left:${l}px;width:${w}px"></i>${glyph ? `<b class="gt-g ${cls}" style="left:${l + w + 3}px">${glyph}</b>` : ''}`;
  };
  let html = '', group = null;
  for (const t of rows) {
    if (t.group !== group) {
      group = t.group;
      const g = list.filter(y => y.group === group), gs = g.reduce((m, y) => (y.start < m ? y.start : m), g[0].start), ge = g.reduce((m, y) => (taskEnd(y) > m ? taskEnd(y) : m), '');
      html += `<div class="gt-row g"><div class="gt-name" style="width:${NAME}px">${esc(group)}</div><div class="gt-track" style="width:${W}px"><i class="gt-plan" style="left:${x(gs)}px;width:${Math.max(ppd, x(addDays(ge, 1)) - x(gs))}px"></i></div></div>`;
    }
    const s = taskState(t, td), late = s === 'done' ? diffDays(t.doneDate, taskEnd(t)) : diffDays(td, taskEnd(t));
    const status = s === 'done' ? `✓ Xong ${fdate(t.doneDate)}${late > 0 ? ` – trễ ${late} ngày` : late < 0 ? ` – sớm ${-late} ngày` : ' – đúng hạn'}`
      : s === 'late' ? `⚠ Trễ ${late} ngày (chưa xong)` : s === 'doing' ? 'Đang làm' : 'Chưa tới';
    const pay = pays[t.id];
    const tip = `${t.name}\nKế hoạch: ${fdate(t.start)} – ${fdate(taskEnd(t))} (${taskDays(t)} ngày${taskOff(t) ? ` + nghỉ ${taskOff(t)} ngày` : ''})\n${status}${pay ? `\n💰 ${pay.cap}: ${fmt(pay.amount)} đ${pay.state === 'paid' ? ' (đã thu)' : pay.state === 'due' ? ' (đến hạn thu)' : ''}` : ''}`;
    const act = s === 'done' ? bar(t.doneDate < t.start ? t.doneDate : t.start, t.doneDate, 'done', '✓') : (s === 'doing' || s === 'late') ? bar(t.start, td, s, s === 'late' ? '⚠' : '') : '';
    const pe = x(addDays(taskEnd(t), 1));
    html += `<div class="gt-row" data-edit="${t.id}" data-tip="${esc(tip)}"><div class="gt-name" style="width:${NAME}px">${t.ps ? '➕ ' : ''}${esc(t.name)}</div><div class="gt-track" style="width:${W}px"><i class="gt-plan${edit && !t.done ? ' drag' : ''}"${edit && !t.done ? ` data-drag="${t.id}" title="Kéo để dời ngày · kéo mép phải để đổi số ngày"` : ''} style="left:${x(t.start)}px;width:${Math.max(ppd, pe - x(t.start))}px">${edit && !t.done ? '<b class="gt-rs"></b>' : ''}</i>${act}${pay ? `<b class="gt-pay" style="left:${Math.max(pe, act ? x(addDays(s === 'done' ? t.doneDate : td, 1)) + 16 : pe) + 4}px">💰</b>` : ''}</div></div>`;
  }
  return `<div class="gt-legend small"><span><i class="sw plan"></i>Kế hoạch</span><span><i class="sw done"></i>✓ Đã xong</span><span><i class="sw doing"></i>Đang làm</span><span><i class="sw late"></i>⚠ Trễ</span><span><i class="sw today"></i>Hôm nay</span>${breaksOf(pid).length ? '<span><i class="sw brk"></i>Ngày nghỉ (không tính)</span>' : ''}<span>💰 Đợt thanh toán</span></div>
    ${edit ? '<p class="small muted mb">Kéo thanh xám để dời ngày, kéo mép phải để đổi số ngày làm.</p>' : ''}
    <div class="gantt"><div class="gt-in" data-ppd="${ppd}" style="--wk:${7 * ppd}px;--off:${x(firstMon)}px">
      <div class="gt-row gt-head"><div class="gt-name small muted" style="width:${NAME}px">Mốc / công việc</div><div class="gt-track" style="width:${W}px">${ticks.join('')}</div></div>
      ${html}
      ${breaksOf(pid).filter(b => b.to >= start && b.from <= end).map(b => { const a = b.from > start ? b.from : start, z = b.to < end ? b.to : end; return `<div class="gt-brk" style="left:${NAME + x(a)}px;width:${Math.max(ppd, x(addDays(z, 1)) - x(a))}px"><span>🧧 ${esc(b.name || 'Nghỉ')}</span></div>`; }).join('')}
      <div class="gt-today" style="left:${NAME + x(td) + Math.round(ppd / 2)}px"><span>Hôm nay ${ddmm(td)}</span></div>
    </div></div>`;
}

// ---------- Biểu đồ chung mọi công trình đang làm: mỗi công trình một dòng + các giai đoạn ----------
function allChartHTML(width, showDone) {
  const td = today(), projs = S.projects.filter(p => !isArchived(p) && tasksOf(p.id).length);
  if (!projs.length) return '<p class="muted">Chưa có công trình nào lập tiến độ.</p>';
  const NAME = width < 640 ? 140 : 260;
  const all = projs.flatMap(p => tasksOf(p.id));
  let start = all.reduce((m, t) => (t.start < m ? t.start : m), all[0].start), end = all.reduce((m, t) => [taskEnd(t), t.doneDate || '', m].reduce((a, b) => (b > a ? b : a)), td);
  if (!showDone) { const st2 = addDays(td, -30); if (st2 > start) start = st2; }
  start = addDays(start, -2); end = addDays(end, 4);
  end = addDays(end, Math.ceil(diffDays(end, start) * 0.06) + 3); // chừa chỗ cho nhãn % cuối dòng
  const days = diffDays(end, start) + 1, ppd = Math.max(width >= 800 ? 1.2 : 3, Math.min(20, (width - NAME - 4) / days)), W = Math.ceil(days * ppd);
  const x = iso => Math.round(diffDays(iso, start) * ppd);
  const span = (a, b) => { const l = Math.max(0, x(a)), r = Math.max(l + 2, x(addDays(b, 1))); return `left:${l}px;width:${Math.max(ppd, r - l)}px`; };
  let firstMon = start; while (toDate(firstMon).getDay() !== 1) firstMon = addDays(firstMon, 1);
  const step = 7 * ppd >= 46 ? 7 : 7 * ppd >= 20 ? 14 : 28, ticks = [];
  for (let d = firstMon; d <= end; d = addDays(d, step)) ticks.push(`<span style="left:${x(d)}px">${ddmm(d)}</span>`);
  let rows = '';
  for (const p of projs) {
    const list = tasksOf(p.id), st = planStats(list), s0 = list.reduce((m, t) => (t.start < m ? t.start : m), list[0].start), e0 = st.finish;
    const doneTo = st.pct ? addDays(s0, Math.round(diffDays(e0, s0) * st.pct / 100)) : '';
    rows += `<div class="gt-row g gt-proj" data-act="openProgress" data-id="${p.id}" data-tip="${esc(`${p.name}\n${fdate(s0)} – ${fdate(e0)} · ${st.pct}% hoàn thành${st.late ? `\n⚠ Trễ ${st.lateDays} ngày (${st.late} mốc)` : ''}`)}"><div class="gt-name" style="width:${NAME}px">${esc(p.name)}</div><div class="gt-track" style="width:${W}px"><i class="gt-plan" style="${span(s0, e0)}"></i>${doneTo ? `<i class="gt-act done" style="${span(s0, doneTo)}"></i>` : ''}<b class="gt-g ${st.late ? 'late' : ''}" style="left:${x(addDays(e0, 1)) + 4}px">${st.pct}%${st.late ? ' ⚠' : ''}</b></div></div>`;
    const groups = [];
    for (const t of list) { let g = groups.find(y => y.name === t.group); if (!g) groups.push(g = { name: t.group, items: [] }); g.items.push(t); }
    for (const g of groups) {
      const gs = g.items.reduce((m, t) => (t.start < m ? t.start : m), g.items[0].start), ge = g.items.reduce((m, t) => (taskEnd(t) > m ? taskEnd(t) : m), '');
      const done = g.items.every(t => t.done), late = g.items.some(t => taskState(t, td) === 'late'), doing = !done && gs <= td;
      if (done && !showDone) continue;
      if (ge < start) continue;
      const cls = done ? 'done' : late ? 'late' : doing ? 'doing' : '';
      rows += `<div class="gt-row gt-sub" data-act="openProgress" data-id="${p.id}" data-tip="${esc(`${p.name} › ${g.name}\n${fdate(gs)} – ${fdate(ge)} · ${g.items.filter(t => t.done).length}/${g.items.length} mốc${late ? '\n⚠ Có mốc trễ' : ''}`)}"><div class="gt-name" style="width:${NAME}px">${esc(g.name)}</div><div class="gt-track" style="width:${W}px">${cls ? `<i class="gt-act ${cls} gt-gbar" style="${span(gs, ge)}"></i>` : `<i class="gt-plan" style="${span(gs, ge)}"></i>`}</div></div>`;
    }
  }
  return `<div class="gt-legend small"><span><i class="sw plan"></i>Kế hoạch</span><span><i class="sw done"></i>Đã xong</span><span><i class="sw doing"></i>Đang làm</span><span><i class="sw late"></i>Có mốc trễ</span><span><i class="sw today"></i>Hôm nay</span></div>
    <div class="gantt"><div class="gt-in" style="--wk:${7 * ppd}px;--off:${x(firstMon)}px">
      <div class="gt-row gt-head"><div class="gt-name small muted" style="width:${NAME}px">Công trình / giai đoạn</div><div class="gt-track" style="width:${W}px">${ticks.join('')}</div></div>
      ${rows}
      <div class="gt-today" style="left:${NAME + x(td) + Math.round(ppd / 2)}px"><span>Hôm nay ${ddmm(td)}</span></div>
    </div></div>`;
}
function openAllChart() {
  let showDone = false;
  const el = openSheet(`<header><h2>📊 Tiến độ tất cả công trình</h2><button class="btn sm" data-act="closeSheet" type="button">Đóng</button></header><div class="body" id="acBody"></div>`, true);
  el.classList.add('xwide');
  const tip = document.createElement('div'); tip.className = 'gt-tip'; tip.hidden = true; el.appendChild(tip);
  const draw = () => {
    const b = $('#acBody', el);
    b.innerHTML = `<div class="row between wrap mb" style="gap:8px"><span class="small muted">Xem chồng lịch giữa các công trình để xếp đội thợ. Bấm một dòng để mở tiến độ công trình đó.</span><label class="chk small"><input type="checkbox" id="acDone"${showDone ? ' checked' : ''}> Hiện cả giai đoạn đã xong</label></div><div id="acChart"></div>`;
    $('#acChart', el).innerHTML = allChartHTML(b.clientWidth - 28, showDone);
    $('#acDone', el).onchange = e => { showDone = e.target.checked; draw(); };
  };
  el.addEventListener('mousemove', e => {
    const r = e.target.closest('[data-tip]');
    if (!r) { tip.hidden = true; return; }
    tip.textContent = r.dataset.tip; tip.hidden = false;
    tip.style.left = Math.min(innerWidth - tip.offsetWidth - 8, e.clientX + 14) + 'px';
    tip.style.top = (e.clientY + 16 + tip.offsetHeight > innerHeight ? e.clientY - tip.offsetHeight - 10 : e.clientY + 16) + 'px';
  });
  el.addEventListener('mouseleave', () => { tip.hidden = true; });
  draw();
}

// Chọn ảnh (máy ảnh hoặc thư viện), trả về danh sách mã ảnh đã lưu
function pickPhotos(multiple = true, camera = false) {
  return new Promise(resolve => {
    const inp = document.createElement('input');
    inp.type = 'file'; inp.accept = 'image/*'; inp.multiple = multiple; inp.hidden = true;
    if (camera) inp.setAttribute('capture', 'environment'); // mở thẳng máy ảnh sau trên điện thoại
    document.body.appendChild(inp);
    inp.addEventListener('cancel', () => { inp.remove(); resolve([]); });
    inp.onchange = async () => {
      const ids = [];
      for (const file of inp.files) {
        try { const id = uid(), src = await compressImage(file, 1600); await DB.set('photos', id, src); photoCache.set(id, src); ids.push(id); }
        catch (e) { toast('Không thêm được ảnh'); }
      }
      inp.remove(); resolve(ids);
    };
    inp.click();
  });
}


function openProgress(pid) {
  const p = proj(pid);
  if (!p) return;
  const el = openSheet(`<header><h2>Tiến độ · ${esc(p.name)}</h2><button class="btn sm" data-act="closeSheet" type="button">Đóng</button></header><div class="body" id="pgBody"></div><footer id="pgFoot"></footer>`, true);
  el.classList.add('xwide');
  const $p = s => $(s, el);
  let filter = 'all', openGroups = null, payOpen = false, tab = 'plan', repWeek = weekStartOf(today());
  const crew = isCrew(), sup = isSup(), SUP_TABS = ['plan', 'acc', 'rep'];
  const chosenHTML = () => (typeof dsChosen === 'function' && dsChosen(pid) ? `<button type="button" class="ds-chosen-bar" data-act="dsChosenView" data-id="${pid}">📐 <b>Thiết kế đã chốt:</b> ${esc(dsChosen(pid).name)} (bản ${dsChosen(pid).version}) — bấm để xem phối cảnh, mặt bằng, bản vẽ</button>` : '');
  const tabsHTML = () => {
    if (crew && !sup) return '';
    const w = accWaiting(pid).length, n = changesOf(pid).length;
    return `<div class="pg-tabs" role="tablist">${[['plan', '📅 Tiến độ'], ['acc', `📋 Nghiệm thu${w ? ` <span class="badge orange">${w}</span>` : ''}`], ['chg', `➕ Phát sinh${n ? ` <span class="badge">${n}</span>` : ''}`], ['mat', `🎨 Vật liệu${(() => { const w = matsOf(pid).filter(m => m.status === 'waiting').length; return w ? ` <span class="badge orange">${w}</span>` : ''; })()}`], ['rep', '📰 Báo cáo tuần']].filter(([k]) => !sup || SUP_TABS.includes(k))
      .concat(!crew && typeof designOn === 'function' && designOn() ? [['ds', `🖌 Thiết kế${dsLive(pid).length ? ` <span class="badge">${dsLive(pid).length}</span>` : ''}`]] : [])
      .map(([k, v]) => `<button class="${tab === k ? 'on' : ''}" type="button" role="tab" aria-selected="${tab === k}" data-tab="${k}">${v}</button>`).join('')}</div>`;
  };
  if (!S.ui.pgView) S.ui.pgView = innerWidth >= 900 ? 'chart' : 'list';

  const commit = () => { save(); render(); };
  const renumber = () => tasksOf(pid).forEach((t, i) => { if (t.order !== i) t.order = i; });

  // ---- Lập kế hoạch ----
  // ---- Lập kế hoạch: theo mẫu nhà phố, theo hợp đồng / báo giá, hoặc dán danh sách công việc ----
  let setupSrc = null, replacing = false;
  const drawSetup = () => {
    if (crew) { $p('#pgBody').innerHTML = '<p class="muted">Chủ thầu chưa lập kế hoạch tiến độ cho công trình này.</p>'; $p('#pgFoot').innerHTML = ''; return; }
    const o = p.plan || { floors: 1, roof: 'btct', tum: false, pile: true };
    const quotes = S.quotes.filter(q => q.projectId === pid && (q.items || []).some(i => !i.head && i.name));
    quotes.sort((a, b) => (b.ct ? 1 : 0) - (a.ct ? 1 : 0) || (b.status === 'approved') - (a.status === 'approved'));
    if (!setupSrc) setupSrc = quotes.length ? 'q:' + quotes[0].id : 'tpl';
    const old = tasksOf(pid);
    $p('#pgBody').innerHTML = (replacing ? '' : tabsHTML()) + `${replacing ? `<div class="card mb due-card small">⟳ Lập lại kế hoạch: ${old.length} mốc hiện có sẽ được thay bằng kế hoạch mới. Mốc nào trùng tên và đã xong thì giữ nguyên trạng thái xong, ảnh, nghiệm thu.</div>` : ''}
      <div class="fields">
        <div class="full"><label for="pgSrc">Lập theo</label><select id="pgSrc">
          ${quotes.map(q => `<option value="q:${q.id}"${setupSrc === 'q:' + q.id ? ' selected' : ''}>${q.ct ? 'Hợp đồng' : 'Báo giá'} ${esc(q.ct?.no || q.no || '')} – ${esc(FORMS[q.form]?.name || q.title || '')} (${(q.items || []).filter(i => !i.head && i.name).length} hạng mục)</option>`).join('')}
          <option value="paste"${setupSrc === 'paste' ? ' selected' : ''}>Dán danh sách công việc (từ hợp đồng, Excel, Zalo…)</option>
          <option value="tpl"${setupSrc === 'tpl' ? ' selected' : ''}>Mẫu nhà phố xây mới (chia theo từng tầng)</option>
          <option value="dsg"${setupSrc === 'dsg' ? ' selected' : ''}>Mẫu tiến độ thiết kế (mặt bằng → phối cảnh 3D → hồ sơ thiết kế, theo báo giá thiết kế)</option></select></div>
        <div><label for="pgStart">Ngày khởi công</label><input type="date" id="pgStart" value="${esc(p.start || (old[0] && old[0].start) || today())}"></div>
        <div class="full"><label class="chk"><input type="checkbox" id="pgTet"${(p.breaks || []).length && !(p.breaks || []).some(b => b.tet) ? '' : ' checked'}> 🧧 Trừ ngày nghỉ Tết (khoảng 23 tháng Chạp – mùng 8, sửa được sau)</label></div>
      </div>
      <div id="pgSrcBody" class="mt"></div>`;
    $p('#pgFoot').innerHTML = `${replacing ? '<button class="btn" type="button" id="pgCancel">← Tiến độ</button>' : ''}<button class="btn primary" type="button" id="pgCreate">${replacing ? 'Thay kế hoạch' : 'Tạo kế hoạch tiến độ'}</button>`;
    if (replacing) $p('#pgCancel').onclick = () => { replacing = false; setupSrc = null; draw(); };
    let rows = [], core = [];
    // Ngày nghỉ áp cho kế hoạch mới: giữ ngày nghỉ đã đặt, thêm Tết nằm trong thời gian thi công
    const setupBr = (start, fin) => {
      const base = p.breaks || [];
      if (!$p('#pgTet') || !$p('#pgTet').checked) return normBreaks(base.filter(b => !b.tet));
      return normBreaks([...base, ...tetsIn(start, addDays(fin, 25), base).map(tetBreak)]);
    };
    // Xếp ngày các dòng: dòng có ngày ghi sẵn giữ đúng ngày (số ngày tính lại theo ngày làm việc), dòng còn lại nối tiếp
    const seqRows = (inc, start, br) => {
      let cur = snapWork(br, start);
      return inc.map(r => {
        const d = Math.max(1, Math.round(+r.days || 1));
        const st = r.start ? snapWork(br, r.start) : cur, days = r.start ? Math.max(1, workCount(br, st, addDays(r.start, d))) : d, end = workEnd(br, st, days);
        const nx = snapWork(br, addDays(end, 1)); if (nx > cur) cur = nx;
        return { st, days, end };
      });
    };
    const seqAll = (inc, start) => {
      const r0 = seqRows(inc, start, []), br = setupBr(start, r0.reduce((m, x) => (x.end > m ? x.end : m), start));
      return { res: seqRows(inc, start, br), br };
    };
    const brNote = (br, a, b) => { const l = br.filter(x => x.to >= a && x.from <= b); return l.length ? ` · đã trừ ${l.map(x => `${esc(x.name || 'ngày nghỉ')} (${ddmm(x.from)}–${ddmm(x.to)})`).join(', ')}` : ''; };
    // Bảng xem trước sửa được: bỏ chọn, đổi tên, số ngày từng mốc
    const drawRows = () => {
      const box = $p('#pgRows');
      if (!box) return;
      let g = null;
      box.innerHTML = `<p class="small mb" id="pgRowsSum"></p>`
        + rows.map((r, i) => (r.group !== g ? `<div class="pg-sg">${esc(g = r.group)}</div>` : '') + `<div class="pg-sr${r.inc ? '' : ' off'}"><input type="checkbox" data-ri="${i}" data-rk="inc"${r.inc ? ' checked' : ''} aria-label="Chọn mốc"><input data-ri="${i}" data-rk="name" value="${esc(r.name)}" aria-label="Tên mốc"><input data-ri="${i}" data-rk="days" inputmode="numeric" value="${r.days}" aria-label="Số ngày"><span class="small muted">ngày</span>${r.start ? `<span class="small muted pg-sd">${ddmm(r.start)} – ${ddmm(addDays(r.start, Math.max(1, +r.days || 1) - 1))}${r.note ? ' · ' + esc(r.note) : ''}</span>` : ''}</div>`).join('');
      drawSum();
    };
    const drawSum = () => {
      const el2 = $p('#pgRowsSum');
      if (!el2) return;
      const inc = rows.filter(r => r.inc), start = $p('#pgStart').value || today();
      const { res, br } = seqAll(inc, start), first = res.reduce((m, x) => (!m || x.st < m ? x.st : m), ''), fin = res.reduce((m, x) => (x.end > m ? x.end : m), '');
      const fixed = inc.some(r => r.start);
      el2.innerHTML = inc.length ? `<b>${inc.length} mốc</b> · ${fixed ? `theo ngày ghi trong danh sách, từ ${fdate(first)}` : `${diffDays(fin, start) + 1} ngày thi công nối tiếp`} · dự kiến xong <b>${fdate(fin)}</b>${brNote(br, first, fin)} <span class="muted">(sửa số ngày, bỏ chọn mốc không cần; sau khi tạo vẫn sửa được)</span>` : '<span class="muted">Chưa có mốc nào.</span>';
    };
    const ends = () => [$p('#pgPrep')?.checked && { group: 'Chuẩn bị', name: 'Nhận mặt bằng, lập biên bản hiện trạng, che chắn công trình', days: 1, inc: true },
      $p('#pgHand')?.checked && { group: 'Bàn giao', name: 'Vệ sinh, nghiệm thu, bàn giao công trình', days: 2, inc: true, pay: 'bangiao' }];
    const bookends = list => { core = list; const [a, b] = ends(); return [...(a ? [a] : []), ...list, ...(b ? [b] : [])]; };
    const extras = `<div class="btns mt"><label class="chk"><input type="checkbox" id="pgPrep" checked> Thêm mốc Chuẩn bị đầu tiên</label><label class="chk"><input type="checkbox" id="pgHand" checked> Thêm mốc Bàn giao cuối cùng</label></div><div class="card mt" id="pgRows"></div>`;
    const drawSrc = () => {
      setupSrc = $p('#pgSrc').value;
      const b = $p('#pgSrcBody');
      if (setupSrc === 'tpl') {
        b.innerHTML = `<p class="small muted mb">Các mốc theo quy trình công ty cho nhà phố xây mới, chia theo từng tầng.</p><div class="fields">
          <div><label for="pgFloors">Số lầu (trên tầng trệt)</label><select id="pgFloors">${[0, 1, 2, 3, 4, 5, 6].map(n => `<option value="${n}"${+o.floors === n ? ' selected' : ''}>${n === 0 ? 'Chỉ tầng trệt' : `Trệt + ${n} lầu`}</option>`).join('')}</select></div>
          <div><label for="pgRoof">Mái</label><select id="pgRoof">${[['btct', 'Mái bê tông / sân thượng'], ['ngoi', 'Mái ngói kèo thép'], ['ton', 'Mái tôn']].map(([k, v]) => `<option value="${k}"${o.roof === k ? ' selected' : ''}>${v}</option>`).join('')}</select></div>
          <div class="full btns"><label class="chk"><input type="checkbox" id="pgTum"${o.tum ? ' checked' : ''}> Có tum thang</label><label class="chk"><input type="checkbox" id="pgPile"${o.pile ? ' checked' : ''}> Có ép cọc</label></div></div>
          <div class="card mt" id="pgPreview"></div>`;
        preview();
      } else if (setupSrc === 'dsg') {
        b.innerHTML = `<p class="small muted mb">3 giai đoạn theo báo giá thiết kế của công ty (đợt thu 40% khi chủ nhà duyệt 3D, 30% khi bàn giao hồ sơ). Sửa tên, số ngày hoặc bỏ bước không cần. Khi bắt đầu thi công: Tiến độ → Lập lại kế hoạch (bước thiết kế đã xong được giữ ở dạng đã xong nếu trùng tên).</p><div id="pgRows"></div>`;
        rows = designRows(FORMS.design.pay); drawRows();
      } else if (setupSrc === 'paste') {
        b.innerHTML = `<p class="small muted mb">Dán danh mục công việc trong hợp đồng, mỗi dòng một việc. Dòng tên giai đoạn ghi dạng <b>I. Phần tháo dỡ</b>, <b>A. …</b> hoặc kết thúc bằng dấu “:”. Số ngày ghi cuối dòng, VD “Tháo dỡ trần thạch cao – 3 ngày” (không ghi thì mặc định 2 ngày).</p>
          <textarea id="pgPaste" rows="8" placeholder="I. Phần tháo dỡ&#10;Tháo dỡ trần, vách ngăn cũ – 3 ngày&#10;Đục bỏ gạch nền – 2 ngày&#10;II. Phần xây dựng&#10;Xây tường ngăn phòng khám – 4 ngày">${esc(p.planText || '')}</textarea>${extras}`;
        rows = bookends(parsePlanText($p('#pgPaste').value)); drawRows();
      } else {
        const q = S.quotes.find(x => x.id === setupSrc.slice(2));
        b.innerHTML = `<p class="small muted mb">Mỗi nhóm hạng mục trong ${q.ct ? 'hợp đồng' : 'báo giá'} thành một giai đoạn, mỗi hạng mục thành một mốc. Nhập số ngày cho từng mốc.</p>${extras}`;
        if (q.form === 'design') { b.innerHTML = `<p class="small muted mb">Mỗi đợt thanh toán trong ${q.ct ? 'hợp đồng' : 'báo giá'} thiết kế thành một giai đoạn; đợt thu khi duyệt 3D / bàn giao hồ sơ thành mốc — xong mốc là app nhắc đến hạn thu.</p><div id="pgRows"></div>`; rows = planFromQuote(q); drawRows(); return; }
        rows = bookends(planFromQuote(q)); drawRows();
      }
    };
    const preview = () => {
      if (!$p('#pgPreview')) return;
      const o2 = readTpl(), { list, br } = tplPlan(o2), end = list.reduce((m, t) => (workEnd(br, t.start, taskDays(t)) > m ? workEnd(br, t.start, taskDays(t)) : m), '');
      const groups = [...new Set(list.map(t => t.group))];
      $p('#pgPreview').innerHTML = `<b>${list.length} mốc</b> trong ${groups.length} giai đoạn · dự kiến hoàn thành <b>${fdate(end)}</b> (${diffDays(end, o2.start) + 1} ngày${brNote(br, o2.start, end)})
        <div class="small muted mt">${groups.map(esc).join(' → ')}</div>`;
    };
    const tplPlan = o2 => {
      const l0 = schedule(buildPlan(o2), o2.start), br = setupBr(o2.start, l0.reduce((m, t) => (taskEnd(t) > m ? taskEnd(t) : m), o2.start));
      return { list: schedule(buildPlan(o2), o2.start, br), br };
    };
    const readTpl = () => ({ start: $p('#pgStart').value || today(), floors: +$p('#pgFloors').value, roof: $p('#pgRoof').value, tum: $p('#pgTum').checked, pile: $p('#pgPile').checked });
    $p('#pgBody').onchange = e => {
      if (e.target.id === 'pgSrc') return drawSrc();
      if (e.target.dataset.rk === 'inc') { rows[+e.target.dataset.ri].inc = e.target.checked; e.target.parentElement.classList.toggle('off', !e.target.checked); return drawSum(); }
      if (e.target.id === 'pgPrep' || e.target.id === 'pgHand') { rows = bookends(core); return drawRows(); }
      if (setupSrc === 'tpl') preview(); else drawSum();
    };
    $p('#pgBody').oninput = e => {
      if (e.target.id === 'pgPaste') {
        const parsed = parsePlanText(e.target.value);
        // Danh sách đã có ngày (bảng tiến độ hợp đồng) thường có sẵn mốc chuẩn bị / bàn giao, và ngày trong hợp đồng đã tính sẵn nghỉ Tết → giữ đúng ngày, không trừ thêm
        if (parsed.some(r => r.start)) { $p('#pgPrep').checked = false; $p('#pgHand').checked = false; if ($p('#pgTet')) $p('#pgTet').checked = false; }
        rows = bookends(parsed); return drawRows();
      }
      const i = e.target.dataset.ri;
      if (i !== undefined && e.target.dataset.rk !== 'inc') { rows[+i][e.target.dataset.rk] = e.target.dataset.rk === 'days' ? Math.max(1, Math.round(dec(e.target.value) || 1)) : e.target.value; drawSum(); }
    };
    drawSrc();
    $p('#pgCreate').onclick = () => {
      const start = $p('#pgStart').value || today();
      let list, br, plan;
      if (setupSrc === 'tpl') { const o2 = { ...readTpl(), start }; ({ list, br } = tplPlan(o2)); plan = { floors: o2.floors, roof: o2.roof, tum: o2.tum, pile: o2.pile }; }
      else {
        const inc = rows.filter(r => r.inc && String(r.name).trim());
        if (!inc.length) return toast('Chưa có mốc nào');
        // Mốc có ngày ghi sẵn (theo bảng tiến độ hợp đồng) giữ nguyên ngày, làm gối đầu được; mốc còn lại nối tiếp mốc trước
        const r2 = seqAll(inc, start);
        br = r2.br;
        list = inc.map((r, i) => ({ group: r.group || 'Thi công', name: String(r.name).trim(), start: r2.res[i].st, days: r2.res[i].days, chk: r.chk || guessChk(r.name), pay: r.pay || '', ...(r.note ? { note: r.note } : {}) }));
        plan = { src: setupSrc === 'paste' ? 'paste' : 'quote' };
      }
      if (replacing && !confirm(`Thay ${old.length} mốc hiện có bằng ${list.length} mốc mới?`)) return;
      if (setupSrc === 'paste') p.planText = $p('#pgPaste').value;
      p.plan = plan; p.breaks = br;
      // Giữ trạng thái của mốc trùng tên đã xong (ảnh, nghiệm thu, ghi chú)
      const keep = new Map(old.filter(t => t.done || (t.photos || []).length || t.acc || t.note).map(t => [t.name.trim().toLowerCase(), t]));
      const used = new Set();
      const created = list.map((t, i) => {
        delete t.par;
        const m = keep.get(t.name.toLowerCase());
        if (m) { used.add(m.id); return { ...m, ...t, id: m.id, order: i, done: m.done, doneDate: m.doneDate, doneBy: m.doneBy, photos: m.photos || [], note: m.note || '', acc: m.acc, chk: m.chk || t.chk }; }
        return { id: uid(), projectId: pid, order: i, done: false, doneDate: '', photos: [], note: '', ...t };
      });
      // Giai đoạn cũ đã xong hết (VD Chuẩn bị) mà kế hoạch mới có giai đoạn cùng tên: giữ trạng thái xong, chuyển ảnh sang
      let inherited = 0;
      for (const g of new Set(created.map(t => t.group))) {
        const og = old.filter(t => t.group === g && !used.has(t.id));
        if (!og.length || !og.every(t => t.done)) continue;
        const ng = created.filter(t => t.group === g && !t.done), dd = og.reduce((m, t) => (t.doneDate > m ? t.doneDate : m), '');
        if (!ng.length) continue;
        ng.forEach(t => { t.done = true; t.doneDate = dd; });
        ng[0].photos = [...ng[0].photos, ...og.flatMap(t => t.photos || [])];
        og.forEach(t => { used.add(t.id); t.photos = []; });
        inherited += ng.length;
      }
      old.filter(t => !used.has(t.id)).forEach(t => (t.photos || []).forEach(ph => DB.del('photos', ph)));
      S.tasks = S.tasks.filter(t => t.projectId !== pid).concat(created.map(t => { if (!t.acc) delete t.acc; if (!t.doneBy) delete t.doneBy; return t; }));
      if (!p.start || replacing) p.start = start;
      replacing = false; setupSrc = null; openGroups = null;
      commit(); toast(`Đã tạo ${created.length} mốc tiến độ${used.size ? ` (giữ trạng thái ${used.size} mốc đã làm${inherited ? `, ${inherited} mốc mới cùng giai đoạn đã xong` : ''})` : ''}`); draw();
    };
  };

  // ---- Danh sách mốc ----
  // ---- Ngày nghỉ (Tết, lễ…): các mốc không tính những ngày này ----
  const planRange = list => [list.reduce((m, t) => (t.start < m ? t.start : m), list[0].start), planStats(list).finish];
  const breakCardHTML = list => {
    const [a, f] = planRange(list), miss = tetsIn(a, f, breaksOf(pid)).filter(y => tetBreak(y).to >= today());
    if (miss.length) {
      const b = tetBreak(miss[0]);
      return `<div class="card mb brk-card"><div>🧧 Kế hoạch đi qua <b>Tết ${canChi(miss[0])} (mùng 1: ${fdate(TET[miss[0]])})</b> nhưng <b>chưa trừ ngày nghỉ Tết</b> — các mốc đang tính làm cả những ngày Tết.</div>
      <div class="btns mt"><button class="btn sm primary" type="button" data-brk="tet:${miss[0]}">Trừ nghỉ Tết ${ddmm(b.from)} – ${ddmm(b.to)} (${brLen(b)} ngày)</button><button class="btn sm" type="button" data-brk="edit">Chọn ngày nghỉ khác</button></div></div>`;
    }
    const on = breaksOf(pid).filter(b => b.to >= a && b.from <= f);
    return on.length ? `<div class="row between wrap small mb brk-line" style="gap:6px"><span>🧧 Không tính ngày nghỉ: ${on.map(b => `<b>${esc(b.name || 'Nghỉ')}</b> ${ddmm(b.from)}–${ddmm(b.to)} (${brLen(b)} ngày)`).join(', ')}</span><button class="linkbtn" type="button" data-brk="edit">Sửa</button></div>` : '';
  };
  // Thử áp ngày nghỉ mới rồi trả lại như cũ: biết trước ngày xong mới
  const tryBreaks = nb => {
    const P = proj(pid), keep = tasksOf(pid).map(t => [t, t.start]), ob = P.breaks;
    setBreaks(pid, nb);
    const fin = planStats(tasksOf(pid)).finish;
    keep.forEach(([t, s0]) => { t.start = s0; });
    if (ob === undefined) delete P.breaks; else P.breaks = ob;
    return fin;
  };
  const applyBreaks = nb => {
    const f0 = planStats(tasksOf(pid)).finish;
    setBreaks(pid, nb);
    const f1 = planStats(tasksOf(pid)).finish;
    const P = proj(pid);
    if (P.end && f0 && P.end === f0) P.end = f1;
    commit();
    toast(f1 !== f0 ? `Đã cập nhật ngày nghỉ · dự kiến xong ${fdate(f0)} → ${fdate(f1)}` : 'Đã cập nhật ngày nghỉ');
    draw();
  };
  const drawBreaks = () => {
    const list = tasksOf(pid), [a, f] = list.length ? planRange(list) : [today(), today()], f0 = list.length ? planStats(list).finish : '';
    const br = normBreaks(proj(pid).breaks || []);
    const render = () => {
      const years = Object.keys(TET).map(Number).filter(y => { const t = tetBreak(y); return t.to >= addDays(a, -30) && t.from <= addDays(f, 400) && !br.some(b => b.from <= t.to && b.to >= t.from); }).slice(0, 2);
      const valid = br.every(x => x.from && x.to && x.to >= x.from), f1 = list.length && valid ? tryBreaks(br) : f0;
      $p('#pgBody').innerHTML = `<h3 class="mb">🧧 Ngày nghỉ của công trình</h3>
        <p class="small muted mb">Những ngày này <b>không tính</b> vào số ngày của các mốc: mốc nào đang làm dở qua kỳ nghỉ thì tự kéo dài thêm, các mốc phía sau dời theo. Mốc đã xong giữ nguyên.</p>
        ${br.map((b, i) => `<div class="card mb brk-row"><div class="fields">
          <div class="full"><label for="brN${i}">Tên</label><input id="brN${i}" data-bi="${i}" data-bk="name" value="${esc(b.name || '')}" placeholder="VD: Nghỉ Tết, nghỉ lễ 30/4"></div>
          <div><label for="brF${i}">Nghỉ từ ngày</label><input type="date" id="brF${i}" data-bi="${i}" data-bk="from" value="${esc(b.from)}"></div>
          <div><label for="brT${i}">Đến hết ngày</label><input type="date" id="brT${i}" data-bi="${i}" data-bk="to" value="${esc(b.to)}"></div></div>
          <div class="row between small mt"><span class="muted">${b.to >= b.from ? `${brLen(b)} ngày${b.tet ? ` · mùng 1 Tết: ${fdate(TET[b.tet])}` : ''}` : '<span class="neg">Ngày kết thúc trước ngày bắt đầu</span>'}</span><button class="linkbtn neg" type="button" data-brm="${i}">Bỏ kỳ nghỉ này</button></div></div>`).join('') || '<p class="muted small mb">Chưa có ngày nghỉ nào — các mốc đang tính liên tục cả Tết, lễ.</p>'}
        <div class="btns">${years.map(y => `<button class="btn sm" type="button" data-badd="tet:${y}">+ Nghỉ Tết ${canChi(y)} ${y}</button>`).join('')}<button class="btn sm" type="button" data-badd="other">+ Ngày nghỉ khác</button></div>
        ${list.length ? `<div class="card mt small" id="brPrev">Dự kiến xong: ${f1 !== f0 ? `${fdate(f0)} → <b>${fdate(f1)}</b>` : `<b>${fdate(f0)}</b> (không đổi)`}</div>` : ''}`;
    };
    render();
    const b = $p('#pgBody');
    b.oninput = null;
    b.onchange = e => { const i = e.target.dataset.bi; if (i === undefined) return; br[+i][e.target.dataset.bk] = e.target.value; if (e.target.dataset.bk !== 'name') delete br[+i].tet; render(); };
    b.onclick = e => {
      const rm = e.target.closest('[data-brm]'), ad = e.target.closest('[data-badd]');
      if (rm) { br.splice(+rm.dataset.brm, 1); render(); }
      else if (ad) { const k = ad.dataset.badd, d0 = today() > a ? today() : a; br.push(k === 'other' ? { from: d0, to: d0, name: 'Ngày nghỉ' } : tetBreak(+k.slice(4))); br.sort((x, y) => x.from.localeCompare(y.from)); render(); }
    };
    $p('#pgFoot').innerHTML = `<button class="btn" type="button" id="brBack">← Tiến độ</button><button class="btn primary" type="button" id="brSave">Lưu ngày nghỉ</button>`;
    $p('#brBack').onclick = () => draw();
    $p('#brSave').onclick = () => {
      if (br.some(x => !x.from || !x.to || x.to < x.from)) return toast('Kiểm tra lại ngày nghỉ: ngày kết thúc phải sau ngày bắt đầu');
      applyBreaks(br);
    };
  };

  const drawPlan = list => {
    const td = today(), st = planStats(list);
    const groups = [];
    for (const t of list) { let g = groups.find(x => x.name === t.group); if (!g) groups.push(g = { name: t.group, items: [] }); g.items.push(t); }
    if (!openGroups) openGroups = new Set(groups.filter(g => g.items.some(t => !t.done)).slice(0, 3).map(g => g.name));
    const show = t => filter === 'all' || (filter === 'todo' && !t.done) || (filter === 'late' && taskState(t, td) === 'late');
    $p('#pgBody').innerHTML = tabsHTML() + chosenHTML() + `<div class="stats three">
        <div class="stat"><div class="k">Hoàn thành</div><div class="v">${st.pct}% <span class="small muted">· ${st.done}/${list.length} mốc</span></div><div class="bar mt"><i class="ok" style="width:${st.pct}%"></i></div></div>
        <div class="stat"><div class="k">Dự kiến xong</div><div class="v">${fdate(st.finish)}</div></div>
        <div class="stat"><div class="k">Trễ</div><div class="v ${st.late ? 'neg' : 'pos'}">${st.late ? `${st.late} mốc · ${st.lateDays} ngày` : 'Đúng tiến độ'}</div></div>
      </div>
      ${crew ? '' : payCardHTML(pid, payOpen)}
      ${crew ? '' : breakCardHTML(list, st)}
      ${crew ? '' : '<div class="row between wrap small mb" style="gap:6px"><span class="muted">Kế hoạch chưa khớp hợp đồng?</span><button class="linkbtn" type="button" id="pgRedo">⟳ Lập lại kế hoạch theo hợp đồng / danh sách</button></div>'}
      <div class="row between wrap" style="gap:8px;margin-bottom:12px">
        <div class="chips" style="margin:0">${[['all', 'Tất cả'], ['todo', 'Chưa xong'], ['late', `Trễ (${st.late})`]].map(([k, v]) => `<button class="chip ${filter === k ? 'on' : ''}" type="button" data-pf="${k}">${v}</button>`).join('')}</div>
        <div class="chips" style="margin:0">${[['list', '☰ Danh sách'], ['chart', '▤ Biểu đồ']].map(([k, v]) => `<button class="chip ${S.ui.pgView === k ? 'on' : ''}" type="button" data-view="${k}">${v}</button>`).join('')}</div>
      </div>
      ${S.ui.pgView === 'chart' ? '<div id="pgChart"></div>' : groups.map(g => {
        const items = g.items.filter(show);
        if (!items.length && filter !== 'all') return '';
        const gd = g.items.filter(t => t.done).length, undone = g.items.filter(t => !t.done).length;
        const gs = g.items.reduce((m, t) => (t.start < m ? t.start : m), g.items[0].start), ge = g.items.reduce((m, t) => (taskEnd(t) > m ? taskEnd(t) : m), '');
        const late = g.items.some(t => taskState(t, td) === 'late');
        const open = filter !== 'all' || openGroups.has(g.name);
        return `<div class="pg-group${gd === g.items.length ? ' gdone' : ''}">
          <div class="pg-gh" data-gt="${esc(g.name)}"><span class="pg-arrow">${open ? '▾' : '▸'}</span><b class="grow">${esc(g.name)}</b>
            <span class="small ${late ? 'neg' : 'muted'}">${gd}/${g.items.length} · ${ddmm(gs)}–${ddmm(ge)}</span></div>
          ${open ? items.map(t => `<div class="pg-t ${taskState(t, td)}">
              <button class="pg-ck" type="button" data-done="${t.id}" aria-label="${t.done ? 'Bỏ đánh dấu xong' : 'Đánh dấu xong'}">${t.done ? '✓' : ''}</button>
              <div class="grow tap" data-edit="${t.id}" style="min-width:0"><div class="pg-nm">${esc(t.name)} ${t.ps ? '<span class="badge ps">Phát sinh</span> ' : ''}${ACC_BADGE(t)}</div>
                <div class="small muted">${ddmm(t.start)}–${ddmm(taskEnd(t))} · ${taskDays(t)} ngày${(t.photos || []).length ? ` · 📷 ${t.photos.length}` : ''}${!crew && (t.files || []).length ? ` · 📄 ${t.files.length}` : ''}${t.note ? ' · 📝' : ''}${t.done && t.doneBy ? ` · 👷 ${esc(t.doneBy)}` : ''}</div>${!crew && typeof dsTaskStrip === 'function' ? dsTaskStrip(t) : ''}</div>
              ${STATE_BADGE(t, td)}${crew ? '' : `<button class="pg-ins" type="button" data-ins="${t.id}" aria-label="Chèn việc sau ${esc(t.name)}" title="Chèn việc mới sau mốc này">＋</button>`}</div>`).join('') + (undone > 1 ? `<div class="pg-gf"><button class="linkbtn" type="button" data-gdone="${esc(g.name)}">✓ Xong cả nhóm (${undone} mốc)</button></div>` : '') : ''}
        </div>`;
      }).join('') || '<p class="muted small">Không có mốc nào.</p>'}`;
    if (S.ui.pgView === 'chart') $p('#pgChart').innerHTML = chartHTML(pid, list, show, $p('#pgBody').clientWidth - 28, !crew);
    if (crew) { $p('#pgFoot').innerHTML = '<p class="small muted">Bấm ô tròn để đánh dấu xong (kèm ảnh) · bấm tên mốc để thêm ảnh, ghi chú</p>'; return; }
    $p('#pgFoot').innerHTML = `<button class="btn" type="button" id="pgAdd">+ Thêm mốc</button><button class="btn" type="button" id="pgShift">Dời kế hoạch</button><button class="btn" type="button" data-brk="edit">🧧 Ngày nghỉ</button><button class="btn danger" type="button" id="pgReset">Xóa kế hoạch</button>`;
    $p('#pgAdd').onclick = () => drawEdit(null);
    if ($p('#paySetup')) $p('#paySetup').onclick = drawPaySetup;
    $p('#pgRedo').onclick = () => { replacing = true; setupSrc = null; draw(); $p('#pgBody').scrollTop = 0; };
    $p('#pgShift').onclick = () => {
      const v = prompt('Dời tất cả các mốc CHƯA XONG thêm bao nhiêu ngày?\n(Nhập số âm để kéo sớm lại, VD: 5 hoặc -3)', '3');
      const n = Math.round(+String(v || '').replace(',', '.'));
      if (!n) return;
      tasksOf(pid).filter(t => !t.done).forEach(t => { t.start = wShift(pid, t.start, n); });
      commit(); toast(`Đã dời ${n > 0 ? 'thêm' : 'sớm'} ${Math.abs(n)} ngày`); draw();
    };
    $p('#pgReset').onclick = () => {
      if (!confirm('Xóa toàn bộ kế hoạch tiến độ của công trình này (cả ảnh của các mốc)?')) return;
      tasksOf(pid).forEach(t => (t.photos || []).forEach(ph => DB.del('photos', ph)));
      S.tasks = S.tasks.filter(t => t.projectId !== pid);
      openGroups = null; commit(); toast('Đã xóa kế hoạch tiến độ'); draw();
    };
  };

  // Đánh dấu xong: bắt buộc có ảnh
  const markDone = async ids => {
    const list = ids.map(id => S.tasks.find(t => t.id === id)).filter(Boolean), td = today();
    const dsHas = typeof dsTaskOk === 'function' && list.length && list.every(dsTaskOk);
    const photos = await pickPhotos(true);
    if (!photos.length && !dsHas) return toast('Cần ít nhất 1 ảnh để đánh dấu xong');
    // Ảnh gắn vào mốc cuối của nhóm; các mốc còn lại ghi chú đã xong cùng nhóm
    const last = list[list.length - 1];
    const dueBefore = new Set(dueStages(pid).map(s => s.i));
    last.photos = [...(last.photos || []), ...photos];
    const by = window.Sync && Sync.signedIn() ? (Sync.me().name || Sync.me().email.split('@')[0]) : '';
    list.forEach(t => { t.done = true; t.doneDate = td; if (by) t.doneBy = by; else delete t.doneBy; if (typeof dsOnDone === 'function') dsOnDone(t); });
    commit(); draw();
    // Xong mốc gắn đợt thanh toán → nhắc thu tiền
    const newDue = dueStages(pid).filter(s => !dueBefore.has(s.i));
    toast(newDue.length ? `💰 Đến hạn thu ${newDue.map(s => `${s.nm}: ${money(s.amount)}`).join(', ')} — bấm "Đã thu" khi nhận tiền` : list.length > 1 ? `Đã xong ${list.length} mốc` : 'Đã đánh dấu xong');
    // Mốc cần nghiệm thu công việc khuất: mở ngay phiếu nghiệm thu
    if (list.length === 1 && accState(last) === 'wait') { if (crew && !sup) toast('Đã xong — mốc này cần giám sát / chủ thầu nghiệm thu'); else drawAcc(last.id, true); }
  };

  // ---- Nghiệm thu ----
  const drawAccList = () => {
    const list = tasksOf(pid).filter(t => accState(t));
    const order = { fail: 0, wait: 1, todo: 2, pass: 3 };
    const rows = [...list].sort((a, b) => order[accState(a)] - order[accState(b)] || a.order - b.order);
    const pass = list.filter(t => accState(t) === 'pass').length, wait = accWaiting(pid).length;
    $p('#pgBody').innerHTML = tabsHTML() + (list.length ? `<div class="stats three">
        <div class="stat"><div class="k">Đã nghiệm thu</div><div class="v pos">${pass}/${list.length}</div></div>
        <div class="stat"><div class="k">Chờ nghiệm thu</div><div class="v ${wait ? 'warn' : ''}">${wait}</div></div>
        <div class="stat"><div class="k">Sắp tới</div><div class="v">${list.filter(t => accState(t) === 'todo').length}</div></div></div>
      <p class="small muted mb">Các mốc công việc khuất (cọc, móng, cốt thép, điện nước âm, chống thấm, thiết bị) phải nghiệm thu trước khi làm tiếp. Bấm một mốc để đánh giá theo bảng kiểm và in biên bản.</p>
      ${rows.map(t => `<div class="pg-t acc-${accState(t)} tap" data-acc="${t.id}"><div class="grow" style="min-width:0"><div class="pg-nm">${esc(t.name)}</div>
          <div class="small muted">${esc(t.group)} · ${t.acc ? `${accCode(t.acc.no)} · ${fdate(t.acc.date)}` : t.done ? `xong ${fdate(t.doneDate)}` : `dự kiến ${ddmm(taskEnd(t))}`}${accState(t) === 'fail' && t.acc.fix ? ` · Sửa: ${esc(t.acc.fix)}` : ''}</div></div>
          ${ACC_BADGE(t)}</div>`).join('')}`
      : `<p class="muted">${tasksOf(pid).length ? 'Kế hoạch chưa có mốc cần nghiệm thu.' : 'Lập kế hoạch tiến độ trước — các mốc cần nghiệm thu được đánh dấu sẵn theo quy trình.'}</p>`);
    $p('#pgFoot').innerHTML = '';
  };

  // Phiếu nghiệm thu một mốc: bảng kiểm Đạt / Không đạt, kết luận, ảnh, in biên bản
  const drawAcc = (id, fromDone) => {
    const t = S.tasks.find(x => x.id === id);
    if (!t) return draw();
    const p = proj(pid), { aDef, bDef } = partyLines(p);
    const a = t.acc ? JSON.parse(JSON.stringify(t.acc)) : { date: today(), a: aDef, b: bDef || (crew ? Sync.me().name : ''), items: checklistFor(t).map(x => ({ t: x, ok: null, note: '' })), note: '', fix: '', due: '' };
    const photos = [...(t.photos || [])], added = [];
    const result = () => (a.items.some(x => x.ok === false) ? 'fail' : a.items.every(x => x.ok === true) ? 'pass' : '');
    const drawItems = () => {
      $p('#acItems').innerHTML = a.items.map((x, i) => `<div class="ac-row"><div class="grow" style="min-width:0">${i + 1}. ${esc(x.t)}<input class="ac-note" data-an="${i}" value="${esc(x.note || '')}" placeholder="Ghi chú (nếu có)" aria-label="Ghi chú mục ${i + 1}"></div>
        <div class="seg"><button type="button" class="${x.ok === true ? 'on ok' : ''}" data-ok="${i}" aria-pressed="${x.ok === true}">✓ Đạt</button><button type="button" class="${x.ok === false ? 'on no' : ''}" data-no="${i}" aria-pressed="${x.ok === false}">✗ Không</button></div></div>`).join('');
      const r = result();
      $p('#acResult').innerHTML = r === 'pass' ? '<b class="pos">✓ Đạt – chấp nhận nghiệm thu, cho làm tiếp</b>'
        : r === 'fail' ? '<b class="neg">✗ Không đạt – yêu cầu sửa và nghiệm thu lại</b>' : `<span class="muted">Còn ${a.items.filter(x => x.ok === null).length} mục chưa đánh giá</span>`;
      $p('#acFix').hidden = r !== 'fail';
    };
    const drawPh = () => { $p('#acPh').innerHTML = photos.map(ph => `<div class="ph"><img data-ph="${ph}" data-act="viewPhoto" alt="Ảnh mốc"><button type="button" data-rmph="${ph}" aria-label="Bỏ ảnh">×</button></div>`).join(''); hydratePhotos($p('#acPh')); };
    $p('#pgBody').innerHTML = `${fromDone ? '<div class="card mb due-card small">📋 Mốc này là công việc khuất, cần nghiệm thu với chủ nhà trước khi làm tiếp. Có thể nghiệm thu ngay, hoặc bấm "← Tiến độ" để làm sau (mốc nằm ở thẻ Nghiệm thu).</div>' : ''}
      <h3 class="mb">${esc(t.name)}</h3><p class="small muted mb">${esc(t.group)} · ${fdate(t.start)} – ${t.doneDate ? 'xong ' + fdate(t.doneDate) : 'chưa xong'}${t.acc ? ' · ' + accCode(t.acc.no) : ''}</p>
      <div class="fields">
        <div><label for="acDate">Ngày nghiệm thu</label><input type="date" id="acDate" value="${esc(a.date)}"></div><div></div>
        <div><label for="acA">Đại diện Bên A (chủ nhà)</label><input id="acA" value="${esc(a.a)}"></div>
        <div><label for="acB">Đại diện Bên B (nhà thầu)</label><input id="acB" value="${esc(a.b)}"></div>
      </div>
      <div class="row between mt mb"><b>Bảng kiểm</b><button class="linkbtn" type="button" id="acAll">✓ Đạt tất cả</button></div>
      <div id="acItems"></div>
      <div class="card mt" id="acResult"></div>
      <div class="fields mt" id="acFix" hidden>
        <div class="full"><label for="acFixT">Nội dung yêu cầu sửa</label><input id="acFixT" value="${esc(a.fix || '')}" placeholder="VD: bổ sung con kê, chỉnh khoảng cách thép đai dầm D3"></div>
        <div><label for="acDue">Hạn sửa xong</label><input type="date" id="acDue" value="${esc(a.due || '')}"></div>
      </div>
      <div class="fields mt"><div class="full"><label for="acNote">Ý kiến khác</label><textarea id="acNote" rows="2">${esc(a.note || '')}</textarea></div>
        <div class="full"><label>Ảnh hiện trường (in kèm biên bản, bắt buộc khi đạt)</label><div class="thumbs" id="acPh"></div><div class="mt"><button type="button" class="btn sm" id="acAddPh">📷 Thêm ảnh</button></div></div>
        ${crew && !sup ? '' : '<div class="full"><label class="chk"><input type="checkbox" id="acDoc" checked> Lưu biên bản (Word) vào Hồ sơ dự án</label></div>'}</div>`;
    drawItems(); drawPh();
    const read = () => { a.date = $p('#acDate').value || today(); a.a = $p('#acA').value.trim(); a.b = $p('#acB').value.trim(); a.note = $p('#acNote').value.trim(); a.fix = $p('#acFixT').value.trim(); a.due = $p('#acDue').value; a.result = result(); };
    $p('#pgBody').oninput = e => { const i = e.target.dataset.an; if (i !== undefined) a.items[+i].note = e.target.value; };
    $p('#pgBody').onclick = async e => {
      const b = e.target.closest('[data-ok],[data-no],[data-rmph],#acAll,#acAddPh');
      if (!b) return;
      if (b.id === 'acAll') { a.items.forEach(x => { x.ok = true; }); drawItems(); }
      else if (b.id === 'acAddPh') { const ids = await pickPhotos(true); added.push(...ids); photos.push(...ids); drawPh(); }
      else if (b.dataset.rmph) { photos.splice(photos.indexOf(b.dataset.rmph), 1); drawPh(); }
      else { const i = +(b.dataset.ok ?? b.dataset.no), v = b.dataset.ok !== undefined; a.items[i].ok = a.items[i].ok === v ? null : v; drawItems(); }
    };
    const cleanup = keep => added.filter(ph => !keep || !photos.includes(ph)).forEach(ph => DB.del('photos', ph));
    $p('#pgFoot').innerHTML = `<button class="btn" type="button" id="acBack">← ${fromDone ? 'Tiến độ' : 'Nghiệm thu'}</button><button class="btn" type="button" id="acPrint">🖨 In biên bản</button><button class="btn primary" type="button" id="acSave">Lưu nghiệm thu</button>`;
    $p('#acBack').onclick = () => { cleanup(false); tab = fromDone ? 'plan' : 'acc'; draw(); };
    $p('#acPrint').onclick = () => { read(); printWithPhotos(photos, () => acceptanceHTML({ ...t, photos, acc: { ...a, no: a.no || nextAccNo(pid) } })); };
    $p('#acSave').onclick = async () => {
      read();
      const left = a.items.filter(x => x.ok === null).length;
      if (left) return toast(`Còn ${left} mục chưa đánh giá Đạt / Không đạt`);
      if (!a.a || !a.b) return toast('Nhập tên đại diện hai bên');
      if (a.result === 'pass' && !photos.length) return toast('Cần ít nhất 1 ảnh hiện trường khi nghiệm thu đạt');
      if (a.result === 'fail' && !a.fix) { toast('Ghi nội dung yêu cầu sửa'); return $p('#acFixT').focus(); }
      if (a.result === 'fail' && t.done && !confirm('Không đạt: mốc này sẽ chuyển lại "chưa xong" cho tới khi sửa và nghiệm thu lại. Tiếp tục?')) return;
      const dueBefore = new Set(dueStages(pid).map(s => s.i));
      if (!a.no) a.no = nextAccNo(pid);
      (t.photos || []).filter(ph => !photos.includes(ph)).forEach(ph => DB.del('photos', ph));
      cleanup(true);
      t.photos = photos; t.acc = a;
      if (a.result === 'pass' && !t.done) { t.done = true; t.doneDate = a.date; }
      if (a.result === 'fail') { t.done = false; t.doneDate = ''; }
      S.settings.lastAccB = a.b;
      if ($p('#acDoc') && $p('#acDoc').checked) {
        await saveDocFile({ pid, type: 'Biên bản nghiệm thu', title: `Biên bản nghiệm thu – ${t.name}`, no: accCode(a.no), date: a.date, party: a.a, amount: 0,
          note: a.result === 'pass' ? 'Đạt' : 'Không đạt: ' + a.fix, html: acceptanceHTML(t, false), name: `Bien ban nghiem thu ${accCode(a.no)} - ${t.name}` });
      }
      commit(); tab = 'acc'; draw();
      const newDue = dueStages(pid).filter(s => !dueBefore.has(s.i));
      toast(a.result === 'pass' ? `Đã nghiệm thu đạt ${accCode(a.no)}${newDue.length ? ` · 💰 Đến hạn thu ${newDue.map(s => s.nm).join(', ')}` : ''}` : `Đã lưu ${accCode(a.no)}: không đạt, chờ sửa`);
    };
  };

  // ---- Lịch thanh toán cho hợp đồng ký ngoài app (lưu trong dự án) ----
  const drawPaySetup = () => {
    const cur = p.pay ? JSON.parse(JSON.stringify(p.pay)) : { no: '', date: '', value: 0, stages: [] };
    if (!cur.stages.length) cur.stages = [{ label: 'Ký hợp đồng – Tạm ứng', pct: 15, amount: 0 }];
    const sumLine = () => {
      const pct = cur.stages.reduce((a, x) => a + (+x.pct || 0), 0), calc = payAmounts(+cur.value || 0, cur.stages);
      const tot = cur.stages.reduce((a, x, i) => a + (+x.amount > 0 ? +x.amount : calc[i]), 0);
      $p('#psSum').innerHTML = `Tổng: <b>${fmt(pct)}%</b> · <b>${fmt(tot)}</b> đ${+cur.value && Math.abs(tot - cur.value) > 1 ? ` <span class="neg">(lệch ${fmt(tot - cur.value)} đ so với giá trị hợp đồng)</span>` : ''}${Math.abs(pct - 100) > 1e-9 ? ' <span class="neg">— tỷ lệ chưa đủ 100%</span>' : ''}`;
    };
    const drawRows = () => {
      const calc = payAmounts(+cur.value || 0, cur.stages);
      $p('#psRows').innerHTML = cur.stages.map((x, i) => `<div class="ps-row" data-i="${i}">
          <input data-k="label" value="${esc(x.label)}" placeholder="VD: Đợt 1 – Hoàn thành tháo dỡ" aria-label="Tên / điều kiện đợt ${i + 1}">
          <input data-k="pct" inputmode="decimal" class="right" value="${x.pct ?? ''}" aria-label="Tỷ lệ"><span class="small muted">%</span>
          <input data-k="amount" data-money inputmode="numeric" class="right" value="${+x.amount ? fmt(x.amount) : ''}" placeholder="${fmt(calc[i] || 0)}" aria-label="Số tiền">
          <button type="button" class="del" data-rm="${i}" aria-label="Xóa đợt">×</button>${x.paid ? '<span class="small pos ps-paid">✓ đã thu</span>' : ''}</div>`).join('');
      sumLine();
    };
    $p('#pgBody').innerHTML = `<p class="small muted mb">Dùng cho hợp đồng ký ngoài app. Tên đợt ghi dạng “<b>Đợt 1 – điều kiện</b>”: app tự gắn với mốc tiến độ có ghi chú “Mốc thanh toán Đợt 1”; “Ký hợp đồng” đến hạn ngay; đợt <b>bảo hành</b> để thu tay. Gắn lại mốc được ở thẻ Thanh toán.</p>
      <div class="fields">
        <div><label for="psNo">Số hợp đồng</label><input id="psNo" value="${esc(cur.no)}"></div>
        <div><label for="psDate">Ngày ký</label><input type="date" id="psDate" value="${esc(cur.date)}"></div>
        <div class="full"><label for="psVal">Giá trị hợp đồng (đã gồm VAT nếu có)</label><input id="psVal" data-money inputmode="numeric" class="right" value="${+cur.value ? fmt(cur.value) : ''}"></div>
        <div class="full"><details${p.pay ? '' : ' open'}><summary class="small bold">Dán lịch thanh toán từ hợp đồng</summary>
          <p class="small muted mt">Mỗi dòng một đợt: <b>Tên đợt – điều kiện | tỷ lệ % | số tiền</b> (số tiền bỏ trống thì tính theo %).</p>
          <textarea id="psPaste" rows="5" placeholder="Ký hợp đồng – Tạm ứng | 15% | 384.192.282&#10;Đợt 1 – Hoàn thành tháo dỡ | 10% | 256.128.188"></textarea>
          <button class="btn sm mt" type="button" id="psParse">Điền vào bảng bên dưới</button></details></div>
      </div>
      <div class="bold small mt mb">Các đợt thanh toán</div><div id="psRows"></div>
      <button class="linkbtn" type="button" id="psAdd">+ Thêm đợt</button><p class="small mt" id="psSum"></p>`;
    drawRows();
    $p('#pgBody').oninput = e => {
      const t = e.target, r = t.closest('.ps-row');
      if (t.id === 'psVal') { cur.value = num(t.value); drawRowsKeep(); }
      else if (r) { const x = cur.stages[+r.dataset.i]; x[t.dataset.k] = t.dataset.k === 'amount' ? num(t.value) : t.dataset.k === 'pct' ? dec(t.value) : t.value; if (t.dataset.k !== 'label') drawRowsKeep(); }
    };
    // Cập nhật số tiền gợi ý mà không vẽ lại ô đang gõ
    const drawRowsKeep = () => { const calc = payAmounts(+cur.value || 0, cur.stages); $p('#psRows').querySelectorAll('.ps-row').forEach((r, i) => { r.querySelector('[data-k=amount]').placeholder = fmt(calc[i] || 0); }); sumLine(); };
    $p('#pgBody').onclick = e => {
      const t = e.target;
      if (t.dataset.rm !== undefined) { if (cur.stages[+t.dataset.rm].paid && !confirm('Đợt này đã thu. Vẫn xóa? (Khoản thu trong Chi phí giữ nguyên)')) return; cur.stages.splice(+t.dataset.rm, 1); drawRows(); }
      else if (t.id === 'psAdd') { cur.stages.push({ label: `Đợt ${cur.stages.length} – `, pct: 0, amount: 0 }); drawRows(); }
      else if (t.id === 'psParse') {
        const rows = parsePayText($p('#psPaste').value);
        if (!rows.length) return toast('Không đọc được đợt nào');
        // Giữ trạng thái đã thu của đợt trùng tên
        rows.forEach(r => { const o = cur.stages.find(x => x.label.split(/\s+[–-]\s+/)[0] === r.label.split(/\s+[–-]\s+/)[0]); if (o) { if (o.paid) r.paid = o.paid; if (o.link && !r.link) r.link = o.link; } });
        cur.stages = rows;
        if (!+cur.value) { cur.value = rows.reduce((a, x) => a + (+x.amount || 0), 0); $p('#psVal').value = cur.value ? fmt(cur.value) : ''; }
        drawRows(); toast(`Đã điền ${rows.length} đợt`);
      }
    };
    $p('#pgFoot').innerHTML = `<button class="btn" type="button" id="psBack">← Tiến độ</button>${p.pay ? '<button class="btn danger" type="button" id="psDel">Xóa lịch</button>' : ''}<button class="btn primary" type="button" id="psSave">Lưu lịch thanh toán</button>`;
    $p('#psBack').onclick = () => draw();
    if (p.pay) $p('#psDel').onclick = () => { if (!confirm('Xóa lịch thanh toán của dự án? (Các khoản đã thu trong Chi phí giữ nguyên)')) return; delete p.pay; commit(); toast('Đã xóa lịch thanh toán'); draw(); };
    $p('#psSave').onclick = () => {
      cur.no = $p('#psNo').value.trim(); cur.date = $p('#psDate').value; cur.value = num($p('#psVal').value);
      cur.stages = cur.stages.filter(x => String(x.label || '').trim() && (+x.pct || +x.amount)).map(x => ({ ...x, label: x.label.trim(), pct: +x.pct || 0, amount: +x.amount || 0 }));
      if (!cur.stages.length) return toast('Nhập ít nhất một đợt có tỷ lệ hoặc số tiền');
      if (!cur.value && cur.stages.some(x => !x.amount)) return toast('Nhập giá trị hợp đồng để tính số tiền theo %');
      p.pay = cur;
      if (!+p.contract && cur.value) p.contract = cur.value; // thẻ dự án dùng giá trị hợp đồng này
      commit(); toast(`Đã lưu lịch thanh toán ${cur.stages.length} đợt`); draw();
    };
  };

  // ---- Thiết kế: xem nhanh phương án, mở màn Thiết kế, gửi link khách ----
  const drawDesign = () => {
    const ds = dsLive(pid);
    $p('#pgBody').innerHTML = tabsHTML() + `<p class="small muted mb">Phương án "Đã gửi khách" / "Đã chốt" tự hiện trong link chủ nhà và báo cáo tuần.</p>
      <div class="ds-grid">${ds.map(d => { const c = dsCover(d); return `<div class="ds-card${d.status === 'chosen' ? ' chosen' : ''}"><div class="ds-ph">${c ? `<img data-ph="${c}" data-act="viewPhoto" alt="">` : '<span>Chưa có ảnh</span>'}${d.status === 'chosen' ? '<b class="ds-tag">✓ Đã chốt</b>' : ''}</div>
        <div class="ds-meta"><b>${esc(d.name)}</b> <span class="small muted">v${d.version} · ${DS_STAGE[d.stage] || ''}</span><br>${badge(DS_ST[d.status] || DS_ST.draft)}</div></div>`; }).join('') || '<p class="muted">Chưa có phương án nào.</p>'}</div>`;
    hydratePhotos($p('#pgBody'));
    $p('#pgFoot').innerHTML = `<button class="btn" type="button" data-act="dsLink" data-id="${pid}">🔗 Link cho khách</button><button class="btn primary" type="button" data-act="dsOpen" data-id="${pid}">🎨 Mở Thiết kế</button>`;
  };
  // ---- Báo cáo tuần + link cho chủ nhà ----
  const drawReport = () => {
    const p = proj(pid), r = weekReport(pid, repWeek), link = shareLink(p), signed = window.Sync && Sync.signedIn();
    const thisWeek = weekStartOf(today());
    $p('#pgBody').innerHTML = tabsHTML() + (crew ? '' : `<div class="card mb share-card"><div class="row between wrap" style="gap:8px"><b>🔗 Link xem tiến độ cho chủ nhà</b>${link ? '<span class="badge green">Đang bật</span>' : ''}</div>
        <p class="small muted mt">Chủ nhà mở link trên điện thoại để xem % hoàn thành, các mốc, nghiệm thu, nhật ký và ảnh công trình. ${p.sharePay ? '<b>Có hiện lịch thanh toán theo hợp đồng</b> (không bao giờ hiện giá vốn, lãi, lương thợ).' : '<b>Không hiện số tiền.</b>'} Link tự cập nhật khi có thay đổi.</p>
        <label class="row small mt" style="gap:8px;align-items:flex-start"><input type="checkbox" id="shPay"${p.sharePay ? ' checked' : ''} style="margin-top:3px"><span>Hiện <b>đợt thanh toán</b> cho chủ nhà: số tiền từng đợt theo hợp đồng, đã thanh toán, đến hạn, còn lại${paySrc(pid) ? '' : ' <span class="warn">(dự án chưa có lịch thanh toán — lập ở tab Kế hoạch)</span>'}</span></label>
        ${!signed ? '<p class="small warn mt">Cần đăng nhập đồng bộ trong Cài đặt để tạo link.</p>'
          : link ? `<div class="row mt" style="gap:6px"><input id="shLink" readonly value="${esc(link)}" aria-label="Link cho chủ nhà" class="grow"><button class="btn sm" type="button" id="shCopy">Sao chép</button></div>
            <div class="btns mt"><a class="btn sm" href="${esc(link)}" target="_blank" rel="noopener">Mở xem thử</a><button class="btn sm" type="button" id="shNow">⟳ Cập nhật ngay</button><button class="btn sm danger" type="button" id="shOff">Tắt link</button></div>
            <p class="small muted mt" id="shAt">${p.share.at ? 'Cập nhật lần cuối: ' + new Date(p.share.at).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' }) : ''}</p>`
          : '<div class="btns mt"><button class="btn primary sm" type="button" id="shOn">Tạo link cho chủ nhà</button></div>'}</div>`) + `
      <div class="row between wrap mb" style="gap:8px"><div class="btns" style="align-items:center"><button class="btn sm" type="button" id="wkPrev" aria-label="Tuần trước">‹</button><b>Tuần ${ddmm(r.from)} – ${fdate(r.to)}</b><button class="btn sm" type="button" id="wkNext" aria-label="Tuần sau"${repWeek >= thisWeek ? ' disabled' : ''}>›</button></div>
        <div class="btns"><button class="btn sm" type="button" id="wkCopy">📋 Sao chép tin nhắn Zalo</button><button class="btn sm" type="button" id="wkPrint">🖨 In / PDF</button></div></div>
      <div class="paper wr-paper" id="wkDoc"></div>`;
    $p('#wkDoc').innerHTML = weekReportHTML(r, true);
    Promise.all([...r.photos.slice(-9), ...(r.designs || []).map(d => d.cover), ...Object.values(r.dsPh || {}).flat()].filter(Boolean).map(getPhoto)).then(() => { if ($p('#wkDoc')) $p('#wkDoc').innerHTML = weekReportHTML(r, true); });
    $p('#pgFoot').innerHTML = '';
    const copy = async (text, msg) => {
      try { await navigator.clipboard.writeText(text); toast(msg); }
      catch (e) { const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); toast(msg); }
    };
    $p('#wkPrev').onclick = () => { repWeek = addDays(repWeek, -7); draw(); };
    $p('#wkNext').onclick = () => { repWeek = addDays(repWeek, 7); draw(); };
    $p('#wkCopy').onclick = () => copy(weekReportText(r, link), 'Đã sao chép — dán vào Zalo để gửi chủ nhà');
    $p('#wkPrint').onclick = async () => { for (const id of [...r.photos.slice(-9), ...(r.designs || []).map(d => d.cover), ...Object.values(r.dsPh || {}).flat()].filter(Boolean)) await getPhoto(id); printHTML(weekReportHTML(r, true)); };
    const run = async (btn, fn, ok) => { btn.disabled = true; try { await fn(); toast(ok); } catch (e) { toast(/bucket not found/i.test(e.message || '') ? 'Supabase chưa có kho "share": chạy file supabase/share.sql một lần trong SQL Editor rồi thử lại' : e.message || 'Không kết nối được máy chủ'); } draw(); };
    if ($p('#shOn')) $p('#shOn').onclick = e => run(e.target, () => Share.enable(pid), 'Đã tạo link — bấm Sao chép để gửi chủ nhà');
    if ($p('#shNow')) $p('#shNow').onclick = e => run(e.target, () => Share.publish(pid, true), 'Đã cập nhật link');
    if ($p('#shOff')) $p('#shOff').onclick = e => { if (confirm('Tắt link? Chủ nhà sẽ không mở được link này nữa.')) run(e.target, () => Share.disable(pid), 'Đã tắt link'); };
    if ($p('#shCopy')) $p('#shCopy').onclick = () => copy(link, 'Đã sao chép link');
    if ($p('#shPay')) $p('#shPay').onchange = e => { if (e.target.checked) p.sharePay = true; else delete p.sharePay; commit(); draw(); toast(e.target.checked ? 'Link sẽ hiện lịch thanh toán' : 'Đã ẩn lịch thanh toán khỏi link'); };
  };

  // ---- Sổ vật liệu đã chốt ----
  let matFilter = 'all';
  const drawMaterials = () => {
    const all = matsOf(pid), cur = all.filter(m => m.status !== 'replaced');
    const cnt = k => cur.filter(m => m.status === k).length;
    const show = cur.filter(m => matFilter === 'all' || m.status === matFilter);
    const areas = [...new Set(show.map(m => m.area || 'Khác'))];
    $p('#pgBody').innerHTML = tabsHTML() + `<div class="stats three">
        <div class="stat"><div class="k">Đã chốt</div><div class="v pos">${cnt('chosen')}</div></div>
        <div class="stat"><div class="k">Chờ chủ nhà chốt</div><div class="v ${cnt('waiting') ? 'warn' : ''}">${cnt('waiting')}</div></div>
        <div class="stat"><div class="k">Đang đề xuất</div><div class="v">${cnt('proposed')}</div></div></div>
      <p class="small muted mb">Ghi lại vật liệu, thiết bị đã chốt (mẫu gạch, màu sơn, thiết bị vệ sinh…) kèm ảnh mẫu, ngày và người chốt. Đổi vật liệu sau khi chốt thì bản cũ được giữ trong lịch sử. Chủ nhà xem được danh sách này qua link tiến độ (không hiện giá).</p>
      ${matSugHTML(pid)}
      <div class="chips">${[['all', 'Tất cả'], ['waiting', 'Chờ chốt'], ['chosen', 'Đã chốt'], ['proposed', 'Đề xuất']].map(([k, v]) => `<button class="chip ${matFilter === k ? 'on' : ''}" type="button" data-mf="${k}">${v}</button>`).join('')}</div>
      ${show.length ? areas.map(a => `<div class="mat-area">${esc(a)}</div>${show.filter(m => (m.area || 'Khác') === a).map(m => {
        const hist = matHistory(m);
        return `<div class="mat-row tap mat-${m.status}" data-mat="${m.id}">${(m.photos || [])[0] ? `<img class="mat-ph" data-ph="${m.photos[0]}" alt="">` : '<span class="mat-ph none">🎨</span>'}
          <div class="grow" style="min-width:0"><div class="pg-nm"><b>${esc(m.name || '(chưa có tên)')}</b></div>
            <div class="small muted">${esc([m.brand, m.spec].filter(Boolean).join(' · '))}</div>
            <div class="small ${m.status === 'chosen' ? 'pos' : m.status === 'waiting' ? 'warn' : 'muted'}">${m.status === 'chosen' ? `✓ Chốt ${fdate(m.chosenDate)}${m.chosenBy ? ' · ' + esc(m.chosenBy) : ''}` : MAT_STATUS[m.status][0] + matDueText(m)}${hist.length ? ` · đổi ${hist.length} lần` : ''}</div></div>
          ${m.status !== 'chosen' ? `<button class="btn sm primary" type="button" data-mchoose="${m.id}">Chốt</button>` : ''}</div>`;
      }).join('')}`).join('') : `<p class="muted">${cur.length ? 'Không có mục nào.' : 'Chưa có vật liệu nào. Bấm “+ Thêm vật liệu” để ghi mẫu đề xuất hoặc mẫu đã chốt.'}</p>`}`;
    hydratePhotos($p('#pgBody'));
    $p('#pgFoot').innerHTML = `<button class="btn" type="button" id="mtPrint">🖨 In bảng chốt</button><button class="btn primary" type="button" id="mtAdd">+ Thêm vật liệu</button>`;
    $p('#mtAdd').onclick = () => drawMaterial(null);
    const sugs = () => matSuggest(pid);
    $p('#pgBody').querySelectorAll('[data-sgadd]').forEach(b => { b.onclick = e => { e.stopPropagation(); const x = sugs().find(s => s.key === b.dataset.sgadd); if (!x) return; matFromSug(pid, x); commit(); toast(`Đã thêm “${x.area}” – chờ chủ nhà chốt`); draw(); }; });
    $p('#pgBody').querySelectorAll('[data-sgoff]').forEach(b => { b.onclick = e => { e.stopPropagation(); const p = proj(pid); p.matSugOff = [...new Set([...(p.matSugOff || []), b.dataset.sgoff])]; commit(); draw(); }; });
    if ($p('#sgAll')) $p('#sgAll').onclick = () => { const L = sugs().filter(x => x.due <= addDays(today(), 30)); L.forEach(x => matFromSug(pid, x)); commit(); toast(`Đã thêm ${L.length} mục chờ chủ nhà chốt`); draw(); };
    $p('#mtPrint').onclick = async () => {
      const list = cur.filter(m => m.status === 'chosen' || m.status === 'waiting');
      if (!list.length) return toast('Chưa có vật liệu đã chốt / chờ chốt để in');
      const withPrice = confirm('In kèm đơn giá?\nOK = có đơn giá · Hủy = không in giá (gửi chủ nhà)');
      for (const m of list) for (const id of (m.photos || []).slice(0, 1)) await getPhoto(id);
      printHTML(`<div class="ct">${materialsHTML(pid, list, withPrice)}</div>`);
    };
  };
  const chooseMat = id => {
    const m = S.materials.find(x => x.id === id);
    if (!m) return;
    if (m.name === MAT_TBD) { toast('Ghi tên / mã mẫu chủ nhà chọn rồi chọn trạng thái “Đã chốt”'); return drawMaterial(id); }
    const who = prompt('Người chốt (VD: chủ nhà, anh Minh):', m.chosenBy || proj(pid).client || 'Chủ nhà');
    if (who === null) return;
    Object.assign(m, { status: 'chosen', chosenDate: today(), chosenBy: who.trim() });
    commit(); toast(`Đã chốt ${m.name}`); draw();
  };
  const drawMaterial = (id, replaceOf) => {
    const orig = id ? S.materials.find(x => x.id === id) : null, base = replaceOf ? S.materials.find(x => x.id === replaceOf) : null;
    const m = orig ? JSON.parse(JSON.stringify(orig)) : { id: uid(), projectId: pid, area: base ? base.area : '', name: '', brand: '', spec: '', supplier: '', unit: base ? base.unit : '', price: 0, photos: [], status: 'proposed', chosenDate: '', chosenBy: '', note: '', ...(base ? { replaces: base.id } : {}) };
    const added = [], areas = [...new Set(matsOf(pid).map(x => x.area).filter(Boolean))];
    const hist = orig ? matHistory(orig) : [];
    $p('#pgBody').innerHTML = `${base ? `<div class="card mb due-card small">Đổi vật liệu cho <b>${esc(base.area || '')}</b>: thay “${esc(base.name)}” (đã chốt ${fdate(base.chosenDate)}). Bản cũ được giữ trong lịch sử.</div>` : ''}
      <div class="fields">
        <div class="full"><label for="mtArea">Vị trí / hạng mục</label><input id="mtArea" list="mtAreas" value="${esc(m.area)}" placeholder="VD: Gạch lát nền tầng 1"><datalist id="mtAreas">${[...areas, 'Gạch lát nền', 'Gạch ốp vệ sinh', 'Sơn nội thất', 'Sơn ngoại thất', 'Thiết bị vệ sinh', 'Đá cầu thang', 'Cửa', 'Đèn', 'Trần thạch cao'].map(a => `<option value="${esc(a)}">`).join('')}</datalist></div>
        <div class="full"><label for="mtName">Tên / mã vật liệu</label><input id="mtName" value="${esc(m.name === MAT_TBD ? '' : m.name)}" placeholder="VD: Gạch Viglacera ECO-6012 60×60"></div>
        <div><label for="mtBrand">Thương hiệu</label><input id="mtBrand" value="${esc(m.brand)}"></div>
        <div><label for="mtSpec">Màu / quy cách</label><input id="mtSpec" value="${esc(m.spec)}" placeholder="VD: xám nhạt, men mờ"></div>
        <div><label for="mtSup">Nhà cung cấp</label><input id="mtSup" value="${esc(m.supplier)}"></div>
        <div><label for="mtPrice">Đơn giá (không hiện cho chủ nhà)</label><input id="mtPrice" data-money inputmode="numeric" class="right" value="${+m.price ? fmt(m.price) : ''}" placeholder="đ / ${esc(m.unit || 'đơn vị')}"></div>
        <div><label for="mtUnit">Đơn vị</label><input id="mtUnit" value="${esc(m.unit || '')}" placeholder="m², viên, bộ…"></div>
        <div><label for="mtSt">Trạng thái</label><select id="mtSt">${Object.entries(MAT_STATUS).filter(([k]) => k !== 'replaced' || m.status === 'replaced').map(([k, v]) => `<option value="${k}"${m.status === k ? ' selected' : ''}>${v[0]}</option>`).join('')}</select></div>
        <div><label for="mtDue">Cần chốt trước</label><input type="date" id="mtDue" value="${esc(m.due || '')}">${(g => g ? `<div class="small muted mt">Để trống: tự tính ${fdate(g.date)} (bắt đầu “${esc(g.task)}” trừ ${g.lead} ngày đặt hàng)</div>` : '<div class="small muted mt">Hiện cho chủ nhà ở mục “Việc cần chốt”</div>')(matDue({ ...m, due: '' }))}</div>
        <div><label for="mtDate">Ngày chốt</label><input type="date" id="mtDate" value="${esc(m.chosenDate)}"></div>
        <div><label for="mtBy">Người chốt</label><input id="mtBy" value="${esc(m.chosenBy)}" placeholder="VD: Chủ nhà – anh Minh"></div>
        <div class="full"><label for="mtNote">Ghi chú</label><textarea id="mtNote" rows="2">${esc(m.note || '')}</textarea></div>
        <div class="full"><label>Ảnh mẫu / ảnh xác nhận</label><div class="thumbs" id="mtPh"></div><div class="mt"><button type="button" class="btn sm" id="mtAddPh">📷 Thêm ảnh</button></div></div>
        ${hist.length ? `<div class="full"><label>Lịch sử thay đổi</label>${hist.map(h => `<div class="small mat-hist">⟲ ${esc(h.name)}${h.spec ? ' · ' + esc(h.spec) : ''} — chốt ${fdate(h.chosenDate)}${h.chosenBy ? ' (' + esc(h.chosenBy) + ')' : ''}, đã thay</div>`).join('')}</div>` : ''}
      </div>`;
    const drawPh = () => { $p('#mtPh').innerHTML = m.photos.map(ph => `<div class="ph"><img data-ph="${ph}" data-act="viewPhoto" alt="Ảnh mẫu"><button type="button" data-rmph="${ph}" aria-label="Bỏ ảnh">×</button></div>`).join(''); hydratePhotos($p('#mtPh')); };
    drawPh();
    $p('#mtSt').onchange = e => { if (e.target.value === 'chosen' && !$p('#mtDate').value) { $p('#mtDate').value = today(); if (!$p('#mtBy').value) $p('#mtBy').value = proj(pid).client || 'Chủ nhà'; } };
    $p('#pgBody').onclick = async e => {
      if (e.target.id === 'mtAddPh') { const ids = await pickPhotos(true); added.push(...ids); m.photos.push(...ids); drawPh(); }
      else if (e.target.dataset.rmph) { m.photos = m.photos.filter(x => x !== e.target.dataset.rmph); drawPh(); }
    };
    const cleanup = keep => added.filter(ph => !keep || !m.photos.includes(ph)).forEach(ph => DB.del('photos', ph));
    $p('#pgFoot').innerHTML = `<button class="btn" type="button" id="mtBack">← Vật liệu</button>${orig && orig.status === 'chosen' ? '<button class="btn" type="button" id="mtSwap">⟲ Đổi vật liệu</button>' : ''}${orig ? '<button class="btn danger" type="button" id="mtDel">Xóa</button>' : ''}<button class="btn primary" type="button" id="mtSave">Lưu</button>`;
    $p('#mtBack').onclick = () => { cleanup(false); draw(); };
    if ($p('#mtSwap')) $p('#mtSwap').onclick = () => { cleanup(false); drawMaterial(null, orig.id); };
    if (orig) $p('#mtDel').onclick = () => {
      if (!confirm(`Xóa “${orig.name}”?`)) return;
      cleanup(false); (orig.photos || []).forEach(ph => DB.del('photos', ph));
      // Xóa bản đang dùng thì bản cũ nó thay trở lại hiệu lực
      if (orig.replaces) { const old = S.materials.find(x => x.id === orig.replaces); if (old && old.status === 'replaced') { old.status = 'chosen'; delete old.replacedBy; } }
      S.materials = S.materials.filter(x => x.id !== orig.id); commit(); toast('Đã xóa'); draw();
    };
    $p('#mtSave').onclick = () => {
      Object.assign(m, { area: $p('#mtArea').value.trim(), name: $p('#mtName').value.trim(), brand: $p('#mtBrand').value.trim(), spec: $p('#mtSpec').value.trim(), supplier: $p('#mtSup').value.trim(), price: num($p('#mtPrice').value), unit: $p('#mtUnit').value.trim(), status: $p('#mtSt').value, chosenDate: $p('#mtDate').value, chosenBy: $p('#mtBy').value.trim(), due: $p('#mtDue').value, note: $p('#mtNote').value.trim() });
      if (!m.name && m.status === 'waiting') m.name = MAT_TBD;
      if (!m.name) { toast('Nhập tên / mã vật liệu'); return $p('#mtName').focus(); }
      if (m.status === 'chosen' && !m.chosenDate) m.chosenDate = today();
      (orig ? orig.photos || [] : []).filter(ph => !m.photos.includes(ph)).forEach(ph => DB.del('photos', ph));
      cleanup(true);
      if (orig) Object.assign(orig, m);
      else {
        S.materials.push(m);
        if (base) { base.status = 'replaced'; base.replacedBy = m.id; }
      }
      commit(); toast('Đã lưu vật liệu'); draw();
    };
    if (!orig) $p('#mtName').focus();
  };

  // ---- Phiếu phát sinh ----
  const drawChanges = () => {
    const cs = changeSummary(pid);
    $p('#pgBody').innerHTML = tabsHTML() + `<div class="stats three">
        <div class="stat"><div class="k">Đã duyệt</div><div class="v ${cs.approved < 0 ? 'neg' : ''}">${cs.approved > 0 ? '+' : ''}${short(cs.approved)}</div></div>
        <div class="stat"><div class="k">Thêm thời gian</div><div class="v">${cs.days ? `${cs.days > 0 ? '+' : ''}${cs.days} ngày` : '0'}</div></div>
        <div class="stat"><div class="k">Chờ duyệt</div><div class="v ${cs.pending ? 'warn' : ''}">${cs.pending}</div></div></div>
      <p class="small muted mb">Mọi thay đổi so với hợp đồng phải lập phiếu, chủ nhà ký hoặc xác nhận qua Zalo trước khi thi công. Phiếu đã duyệt được cộng vào tiền cần thu.</p>
      ${cs.list.length ? cs.list.map(c => {
        const tot = changeTotal(c), st = CH_STATUS[c.status] || CH_STATUS.draft;
        return `<div class="pg-t tap ch-row" data-chg="${c.id}"><div class="grow" style="min-width:0"><div class="pg-nm"><b>${esc(c.no)}</b> · ${esc(c.title || '(chưa có nội dung)')}</div>
          <div class="small muted">${fdate(c.date)}${+c.days ? ` · ${+c.days > 0 ? '+' : ''}${c.days} ngày` : ''}${c.paid ? ` · ✓ đã thu ${fdate(c.paid.date)}` : ''}</div></div>
          <div class="r"><b class="num ${tot < 0 ? 'neg' : ''}">${tot > 0 ? '+' : ''}${fmt(tot)}</b><div class="mt">${badge(st)}</div></div>
          ${c.status === 'approved' && tot > 0 ? (c.paid ? `<button class="linkbtn" type="button" data-chunpaid="${c.id}">Bỏ</button>` : `<button class="btn sm primary" type="button" data-chpaid="${c.id}">Đã thu</button>`) : ''}</div>`;
      }).join('') : '<p class="muted">Chưa có phiếu phát sinh.</p>'}`;
    $p('#pgFoot').innerHTML = '<button class="btn primary" type="button" id="chAdd">+ Lập phiếu phát sinh</button>';
    $p('#chAdd').onclick = () => drawChange(null);
  };
  const setChangePaid = (id, on) => {
    const c = S.changes.find(x => x.id === id);
    if (!c) return;
    const tot = changeTotal(c);
    if (on) {
      if (!confirm(`Ghi nhận đã thu phát sinh ${c.no}: ${money(tot)}?\nKhoản thu sẽ được ghi vào mục Chi phí.`)) return;
      const costId = uid();
      S.costs.push({ id: costId, projectId: pid, date: today(), type: 'thu', cat: '', amount: tot, desc: `Thu phát sinh ${c.no} – ${c.title || ''}`.trim(), vendor: '' });
      c.paid = { date: today(), costId }; toast(`Đã ghi khoản thu ${money(tot)}`);
    } else {
      if (!confirm(`Bỏ đánh dấu đã thu ${c.no}? Khoản thu đã ghi trong Chi phí cũng bị xóa.`)) return;
      S.costs = S.costs.filter(x => x.id !== c.paid.costId); delete c.paid;
    }
    commit(); draw();
  };
  // Chèn công tác phát sinh thành một mốc tiến độ; hỏi dời các mốc chưa xong phía sau
  const addChangeTask = (c, place) => {
    const list = tasksOf(pid), days = Math.max(1, Math.abs(+c.days || 0) || 1);
    let group, after;
    if (place === 'new') {
      group = 'Phát sinh';
      const ps = list.filter(t => t.group === 'Phát sinh'), hand = list.find(t => /bàn giao/i.test(t.group));
      after = ps.length ? ps[ps.length - 1] : hand ? list[list.indexOf(hand) - 1] : list[list.length - 1];
    } else { group = place.slice(2); const g = list.filter(t => t.group === group); after = g[g.length - 1]; }
    const start = after ? wNext(pid, taskEnd(after)) : today();
    const t = { id: uid(), projectId: pid, group, name: `${c.no}: ${c.title}`, start, days, order: (after ? after.order : -1) + 0.5, done: false, doneDate: '', photos: [], note: c.reason || '', ps: c.id, chk: guessChk(c.title) };
    const later = list.filter(x => x.order > t.order && !x.done);
    if (later.length && confirm(`Đã thêm mốc “${t.name}” (${days} ngày) vào tiến độ.\nDời ${later.length} mốc chưa xong phía sau thêm ${days} ngày?`)) { later.forEach(x => { x.start = wShift(pid, x.start, days); }); c.shifted = true; }
    S.tasks.push(t); renumber();
    openGroups = null;
    toast(`Đã đưa ${c.no} vào tiến độ`);
  };
  const drawChange = id => {
    const orig = id ? S.changes.find(c => c.id === id) : null;
    const c = orig ? JSON.parse(JSON.stringify(orig)) : { id: uid(), projectId: pid, no: nextChangeNo(pid), date: today(), sign: 'add', title: '', reason: CH_REASONS[0], items: [{ name: '', unit: '', qty: '', price: 0 }], days: 0, status: 'draft', note: '', photos: [] };
    const q = contractFor(pid) || S.quotes.find(x => x.projectId === pid);
    const lib = q ? q.items.filter(i => !i.head && i.name) : [];
    const added = [];
    const drawItems = () => {
      $p('#chItems').innerHTML = c.items.map((x, i) => `<div class="ch-it" data-i="${i}">
          <input data-k="name" list="chLib" value="${esc(x.name)}" placeholder="Nội dung công việc" aria-label="Nội dung dòng ${i + 1}">
          <input data-k="unit" value="${esc(x.unit || '')}" placeholder="ĐVT" aria-label="Đơn vị tính">
          <input data-k="qty" inputmode="decimal" class="right" value="${esc(String(x.qty ?? ''))}" placeholder="KL" aria-label="Khối lượng">
          <input data-k="price" data-money inputmode="numeric" class="right" value="${+x.price ? fmt(x.price) : ''}" placeholder="Đơn giá" aria-label="Đơn giá">
          <b class="num right" data-line>${fmt(Math.round(dec(x.qty) * (+x.price || 0)))}</b>
          <button type="button" class="del" data-rm="${i}" aria-label="Xóa dòng">×</button></div>`).join('');
      sum();
    };
    const sum = () => { const t = changeTotal(c); $p('#chSum').innerHTML = `Tổng ${c.sign === 'sub' ? 'giảm trừ' : 'phát sinh'}: <b class="${t < 0 ? 'neg' : ''}">${t > 0 ? '+' : ''}${money(t)}</b>`; };
    const drawPh = () => { $p('#chPh').innerHTML = c.photos.map(ph => `<div class="ph"><img data-ph="${ph}" data-act="viewPhoto" alt="Ảnh"><button type="button" data-rmph="${ph}" aria-label="Bỏ ảnh">×</button></div>`).join(''); hydratePhotos($p('#chPh')); };
    $p('#pgBody').innerHTML = `<div class="fields">
        <div><label for="chNo">Số phiếu</label><input id="chNo" value="${esc(c.no)}"></div>
        <div><label for="chDate">Ngày lập</label><input type="date" id="chDate" value="${esc(c.date)}"></div>
        <div><label for="chSign">Loại</label><select id="chSign"><option value="add"${c.sign !== 'sub' ? ' selected' : ''}>Phát sinh tăng</option><option value="sub"${c.sign === 'sub' ? ' selected' : ''}>Giảm trừ</option></select></div>
        <div><label for="chSt">Trạng thái</label><select id="chSt">${Object.entries(CH_STATUS).map(([k, v]) => `<option value="${k}"${c.status === k ? ' selected' : ''}>${v[0]}</option>`).join('')}</select></div>
        <div class="full"><label for="chTitle">Nội dung phát sinh</label><input id="chTitle" value="${esc(c.title)}" placeholder="VD: Nâng nền tầng trệt thêm 20 cm"></div>
        <div class="full"><label for="chReason">Lý do</label><input id="chReason" list="chRs" value="${esc(c.reason)}"><datalist id="chRs">${CH_REASONS.map(r => `<option value="${esc(r)}">`).join('')}</datalist></div>
      </div>
      <div class="mt"><b>Khối lượng – đơn giá</b></div>${lib.length ? '<p class="small muted mb">Gõ tên để chọn hạng mục từ báo giá hợp đồng (tự điền ĐVT, đơn giá).</p>' : '<div class="mb"></div>'}
      <datalist id="chLib">${lib.map(i => `<option value="${esc(i.name)}">`).join('')}</datalist>
      <div id="chItems"></div><button class="linkbtn" type="button" id="chAddIt">+ Thêm dòng</button>
      <p class="mt" id="chSum"></p>
      <div class="fields mt">
        <div><label for="chDays">Ảnh hưởng tiến độ (ngày)</label><input id="chDays" inputmode="numeric" value="${+c.days || ''}" placeholder="0"></div>
        <div>${(() => {
          const linked = S.tasks.find(t => t.projectId === pid && t.ps === c.id), groups = [...new Set(tasksOf(pid).map(t => t.group))];
          if (linked) return `<label>Trong tiến độ</label><div class="small" style="padding-top:8px">✓ Mốc “${esc(linked.name)}” · ${esc(linked.group)}</div>`;
          if (!groups.length) return '';
          return `<label for="chTask">Đưa vào tiến độ</label><select id="chTask"><option value="">Không</option>${groups.map(g => `<option value="g:${esc(g)}">Cuối giai đoạn: ${esc(g)}</option>`).join('')}<option value="new">Giai đoạn riêng “Phát sinh” (trước bàn giao)</option></select>`;
        })()}</div>
        <div class="full"><label for="chNote">Ghi chú</label><textarea id="chNote" rows="2">${esc(c.note || '')}</textarea></div>
        <div class="full"><label>Ảnh hiện trạng / bản vẽ thay đổi</label><div class="thumbs" id="chPh"></div><div class="mt"><button type="button" class="btn sm" id="chAddPh">📷 Thêm ảnh</button></div></div>
        <div class="full btns"><button class="btn sm" type="button" id="chDoc">📁 Lưu phiếu vào Hồ sơ (Word)</button>${orig ? '<button class="btn sm danger" type="button" id="chDel">Xóa phiếu</button>' : ''}</div>
      </div>`;
    drawItems(); drawPh();
    $p('#pgBody').oninput = e => {
      const r = e.target.closest('.ch-it');
      if (r) {
        const x = c.items[+r.dataset.i], k = e.target.dataset.k;
        x[k] = k === 'price' ? num(e.target.value) : e.target.value;
        if (k === 'name') { const m = lib.find(i => i.name === x.name); if (m) { x.unit = m.unit || ''; x.price = +m.price || 0; $('[data-k=unit]', r).value = x.unit; $('[data-k=price]', r).value = x.price ? fmt(x.price) : ''; } }
        $('[data-line]', r).textContent = fmt(Math.round(dec(x.qty) * (+x.price || 0)));
        sum();
      } else if (e.target.id === 'chSign') { c.sign = e.target.value; sum(); }
    };
    $p('#pgBody').onclick = async e => {
      const b = e.target.closest('[data-rm],[data-rmph],#chAddIt,#chAddPh');
      if (!b) return;
      if (b.id === 'chAddIt') { c.items.push({ name: '', unit: '', qty: '', price: 0 }); drawItems(); $p(`.ch-it[data-i="${c.items.length - 1}"] input`).focus(); }
      else if (b.id === 'chAddPh') { const ids = await pickPhotos(true); added.push(...ids); c.photos.push(...ids); drawPh(); }
      else if (b.dataset.rmph) { c.photos = c.photos.filter(x => x !== b.dataset.rmph); drawPh(); }
      else { c.items.splice(+b.dataset.rm, 1); if (!c.items.length) c.items.push({ name: '', unit: '', qty: '', price: 0 }); drawItems(); }
    };
    const read = () => Object.assign(c, { no: $p('#chNo').value.trim() || nextChangeNo(pid), date: $p('#chDate').value || today(), sign: $p('#chSign').value, status: $p('#chSt').value, title: $p('#chTitle').value.trim(), reason: $p('#chReason').value.trim(), days: Math.round(dec($p('#chDays').value)), note: $p('#chNote').value.trim() });
    const cleanup = keep => added.filter(ph => !keep || !c.photos.includes(ph)).forEach(ph => DB.del('photos', ph));
    $p('#pgFoot').innerHTML = `<button class="btn" type="button" id="chBack">← Phát sinh</button><button class="btn" type="button" id="chPrint">🖨 In phiếu</button><button class="btn primary" type="button" id="chSave">Lưu phiếu</button>`;
    $p('#chBack').onclick = () => { cleanup(false); draw(); };
    $p('#chPrint').onclick = () => { read(); printWithPhotos(c.photos, () => changeHTML(c)); };
    if (orig) $p('#chDel').onclick = () => {
      if (!confirm(`Xóa phiếu ${orig.no}?${orig.paid ? ' Khoản thu đã ghi trong Chi phí cũng bị xóa.' : ''}`)) return;
      cleanup(false); (orig.photos || []).forEach(ph => DB.del('photos', ph));
      if (orig.paid) S.costs = S.costs.filter(x => x.id !== orig.paid.costId);
      const lk = S.tasks.find(t => t.projectId === pid && t.ps === orig.id);
      if (lk) { if (!lk.done && confirm(`Xóa luôn mốc “${lk.name}” trong tiến độ?`)) { (lk.photos || []).forEach(ph => DB.del('photos', ph)); S.tasks = S.tasks.filter(t => t !== lk); renumber(); } else lk.ps = true; }
      S.changes = S.changes.filter(x => x.id !== orig.id); commit(); toast('Đã xóa phiếu'); draw();
    };
    const store = () => {
      read();
      c.items = c.items.filter(x => (x.name || '').trim() || +x.price || dec(x.qty));
      if (!c.title) { toast('Nhập nội dung phát sinh'); $p('#chTitle').focus(); return false; }
      if (!c.items.length) { c.items.push({ name: '', unit: '', qty: '', price: 0 }); drawItems(); toast('Nhập ít nhất một dòng khối lượng'); return false; }
      if (S.changes.some(x => x.id !== c.id && x.projectId === pid && x.no === c.no)) { toast(`Số phiếu ${c.no} đã có`); return false; }
      const wasApproved = orig && orig.status === 'approved';
      if (c.status === 'approved' && !wasApproved) c.approvedDate = today();
      if (c.status !== 'approved' && c.paid) { S.costs = S.costs.filter(x => x.id !== c.paid.costId); delete c.paid; }
      (orig ? orig.photos || [] : []).filter(ph => !c.photos.includes(ph)).forEach(ph => DB.del('photos', ph));
      cleanup(true);
      // Duyệt phiếu có ảnh hưởng tiến độ: hỏi dời các mốc chưa xong
      const place = $p('#chTask') ? $p('#chTask').value : '';
      const shift = !place && c.status === 'approved' && !wasApproved && !c.shifted && +c.days && tasksOf(pid).some(t => !t.done)
        && confirm(`Phiếu được duyệt ${c.days > 0 ? 'thêm' : 'bớt'} ${Math.abs(c.days)} ngày. Dời các mốc tiến độ chưa xong ${c.days > 0 ? 'lùi' : 'sớm'} ${Math.abs(c.days)} ngày?`);
      if (shift) { tasksOf(pid).filter(t => !t.done).forEach(t => { t.start = wShift(pid, t.start, c.days); }); c.shifted = true; }
      if (orig) Object.assign(orig, c); else S.changes.push(c);
      if (place) addChangeTask(orig || c, place);
      const lk = S.tasks.find(t => t.projectId === pid && t.ps === c.id);
      if (lk && !place) { lk.name = `${c.no}: ${c.title}`; }
      commit(); return true;
    };
    $p('#chSave').onclick = () => { if (store()) { toast(`Đã lưu phiếu ${c.no}`); draw(); } };
    $p('#chDoc').onclick = async () => {
      if (!store()) return;
      const t = changeTotal(c);
      if (await saveDocFile({ pid, type: 'Phiếu phát sinh', title: `Phiếu ${c.sign === 'sub' ? 'giảm trừ' : 'phát sinh'} ${c.no} – ${c.title}`, no: c.no, date: c.date, party: proj(pid).client || '', amount: t, note: CH_STATUS[c.status][0], html: changeHTML(c, false), name: `Phieu phat sinh ${c.no} - ${pname(pid)}` })) toast('Đã lưu phiếu vào Hồ sơ dự án');
      draw();
    };
    if (!orig) $p('#chTitle').focus();
  };

  // ---- Sửa / thêm mốc ----
  const drawEdit = (id, afterId) => {
    const orig = id ? S.tasks.find(t => t.id === id) : null;
    const list = tasksOf(pid), lastGroup = list.length ? list[list.length - 1].group : 'Khác';
    // Chèn vào giữa: việc mới đứng ngay sau mốc afterId, mặc định làm nối tiếp mốc đó
    const after = !orig && afterId ? list.find(x => x.id === afterId) : null;
    const t = orig ? JSON.parse(JSON.stringify(orig)) : { id: uid(), projectId: pid, group: after ? after.group : lastGroup, name: '', start: after ? wNext(pid, taskEnd(after)) : today(), days: after ? 2 : 1, done: false, doneDate: '', photos: [], note: '' };
    const later = after ? list.filter(x => x.order > after.order && !x.done) : [];
    const added = [];
    const groups = [...new Set(list.map(x => x.group))];
    $p('#pgBody').innerHTML = `${after ? `<div class="card mb ins-card"><div class="small muted">Chèn việc mới ngay sau</div><b>${esc(after.name)}</b><div class="small muted">${esc(after.group)} · ${ddmm(after.start)}–${ddmm(taskEnd(after))}</div>
        <div class="ins-mode mt"><label class="chk"><input type="radio" name="insMode" value="seq" checked> Làm <b>sau</b> mốc này (nối tiếp)</label><label class="chk"><input type="radio" name="insMode" value="par"> Làm <b>song song</b> (cùng lúc)</label></div></div>` : ''}
      <div class="fields">
        <div class="full"><label for="pgN">Tên mốc / công việc</label><input id="pgN" value="${esc(t.name)}" placeholder="VD: Đổ bê tông sàn lầu 1"></div>
        <div class="full"><label for="pgG">Giai đoạn</label><input id="pgG" list="pgGL" value="${esc(t.group)}"><datalist id="pgGL">${groups.map(g => `<option value="${esc(g)}">`).join('')}</datalist></div>
        <div><label for="pgS">Ngày bắt đầu</label><input type="date" id="pgS" value="${esc(t.start)}"></div>
        <div><label for="pgD">Số ngày</label><input id="pgD" inputmode="numeric" value="${taskDays(t)}"></div>
        ${orig ? `<div class="full"><label class="chk"><input type="checkbox" id="pgShiftNext" checked> Đổi ngày thì dời các mốc chưa xong phía sau theo</label></div>` : ''}
        ${after && later.length ? `<div class="full"><label class="chk"><input type="checkbox" id="pgInsShift" checked> Dời các mốc chưa xong phía sau theo việc mới</label><div class="small ins-prev" id="pgInsPrev"></div></div>` : ''}
        <div><label class="chk" style="margin-top:8px"><input type="checkbox" id="pgDone"${t.done ? ' checked' : ''}> Đã xong</label></div>
        <div><label for="pgDD">Ngày xong</label><input type="date" id="pgDD" value="${esc(t.doneDate || '')}"></div>
        ${crew ? '' : `<div class="full"><label class="chk"><input type="checkbox" id="pgPs"${t.ps ? ' checked' : ''}> Công tác phát sinh (ngoài hợp đồng)</label>
          <select id="pgPsLink" class="mt"${t.ps ? '' : ' hidden'} aria-label="Phiếu phát sinh"><option value="1">Chưa gắn phiếu phát sinh</option>${changesOf(pid).map(c => `<option value="${c.id}"${t.ps === c.id ? ' selected' : ''}>${esc(c.no)} – ${esc(c.title || '')}</option>`).join('')}</select></div>`}
        <div class="full"><label for="pgNote">Ghi chú</label><textarea id="pgNote" rows="2">${esc(t.note || '')}</textarea></div>
        ${crew ? '' : `<div class="full"><label>Tệp đính kèm (PDF, bản vẽ, biên bản…)</label><div id="pgFl"></div><div class="mt"><button type="button" class="btn sm" id="pgAddFl">📎 Thêm tệp</button><input type="file" id="pgFlIn" multiple hidden></div></div>
        ${typeof dsTaskStrip === 'function' && orig ? `<div class="full">${dsTaskStrip(orig)}</div>` : ''}`}
        <div class="full"><label>Ảnh hiện trường (bắt buộc khi đã xong)</label><div class="thumbs" id="pgPh"></div><div class="mt"><button type="button" class="btn sm" id="pgAddPh">📷 Thêm ảnh</button></div></div>
        ${orig && (!crew || sup) ? `<div class="full card row between wrap" style="gap:8px"><span class="small">📋 Nghiệm thu: ${ACC_BADGE(orig) || '<span class="muted">không bắt buộc</span>'}${orig.acc ? ` · ${accCode(orig.acc.no)}` : ''}</span><button type="button" class="btn sm" data-acc="${orig.id}">${orig.acc ? 'Xem / in biên bản' : 'Nghiệm thu mốc này'}</button></div>` : ''}
      </div>`;
    if (crew) { ['#pgN', '#pgG', '#pgS', '#pgD'].forEach(sel => { $p(sel).readOnly = true; }); }
    const drawPh = () => {
      $p('#pgPh').innerHTML = t.photos.map(ph => `<div class="ph"><img data-ph="${ph}" data-act="viewPhoto" alt="Ảnh mốc"><button type="button" data-rmph="${ph}" aria-label="Bỏ ảnh">×</button></div>`).join('');
      hydratePhotos($p('#pgPh'));
    };
    drawPh();
    $p('#pgPh').onclick = e => { const ph = e.target.dataset.rmph; if (ph) { t.photos = t.photos.filter(x => x !== ph); drawPh(); } };
    $p('#pgAddPh').onclick = async () => { const ids = await pickPhotos(true); added.push(...ids); t.photos.push(...ids); drawPh(); };
    t.files = [...(t.files || [])];
    const addedF = [];
    const drawFl = () => { if ($p('#pgFl')) $p('#pgFl').innerHTML = t.files.map(f => `<div class="frow"><span class="grow clip tap" data-act="openFile" data-id="${f.id}">📄 ${esc(f.name)}</span><span class="small muted">${fsize(f.size)}</span><button type="button" class="btn sm" data-rmf="${f.id}" aria-label="Bỏ tệp">×</button></div>`).join(''); };
    drawFl();
    if ($p('#pgAddFl')) {
      $p('#pgAddFl').onclick = () => $p('#pgFlIn').click();
      $p('#pgFlIn').onchange = async e => { for (const f of e.target.files) { if (f.size > 30e6) { toast('Tệp quá lớn (tối đa 30 MB)'); continue; } const blob = await shrinkImage(f), fid = uid(); await DB.set('files', fid, blob); t.files.push({ id: fid, name: f.name, type: blob.type || f.type || 'application/octet-stream', size: blob.size }); addedF.push(fid); } e.target.value = ''; drawFl(); };
      $p('#pgFl').onclick = e => { const x = e.target.dataset.rmf; if (x) { t.files = t.files.filter(f => f.id !== x); drawFl(); } };
    }
    if ($p('#pgPs')) $p('#pgPs').onchange = e => { $p('#pgPsLink').hidden = !e.target.checked; };
    $p('#pgDone').onchange = e => { if (e.target.checked && !$p('#pgDD').value) $p('#pgDD').value = today(); };
    // Số ngày phải dời các mốc phía sau khi chèn: phần việc mới kéo dài quá ngày kết thúc của mốc đứng trước
    const insDelta = () => {
      if (!after) return 0;
      const st = $p('#pgS').value || t.start, d = Math.max(1, Math.round(dec($p('#pgD').value) || 1)), end = workEnd(breaksOf(pid), st, d);
      return Math.max(0, wDiff(pid, end, taskEnd(after)));
    };
    const insPrev = () => {
      if (!$p('#pgInsPrev')) return;
      const dl = insDelta(), fin = later.reduce((m, x) => (taskEnd(x) > m ? taskEnd(x) : m), '');
      $p('#pgInsPrev').innerHTML = dl && $p('#pgInsShift').checked ? `→ Dời <b>${later.length} mốc</b> phía sau thêm <b>${dl} ngày</b> · dự kiến xong: ${fdate(fin)} → <b>${fdate(wShift(pid, fin, dl))}</b>` : dl ? `<span class="warn">Không dời: các mốc phía sau có thể bị chồng lịch.</span>` : 'Việc mới nằm gọn trong thời gian mốc trước — không cần dời mốc nào.';
    };
    if (after) {
      $p('#pgBody').onchange = e => {
        if (e.target.name === 'insMode') { $p('#pgS').value = e.target.value === 'par' ? after.start : wNext(pid, taskEnd(after)); }
        insPrev();
      };
      $p('#pgBody').oninput = e => { if (e.target.id === 'pgD' || e.target.id === 'pgS') insPrev(); };
      insPrev();
    }
    const back = () => { added.filter(ph => !t.photos.includes(ph) || !saved).forEach(ph => DB.del('photos', ph)); draw(); };
    let saved = false;
    if (orig && !crew) $p('#pgBody').insertAdjacentHTML('beforeend', `<button type="button" class="btn ins-btn mt" data-ins="${orig.id}">➕ Chèn việc mới sau mốc này</button>`);
    $p('#pgFoot').innerHTML = `<button class="btn" type="button" id="pgBack">← Tiến độ</button>${orig && !crew ? '<button class="btn danger" type="button" id="pgDel">Xóa</button>' : ''}<button class="btn primary" type="button" id="pgSave">Lưu mốc</button>`;
    $p('#pgBack').onclick = back;
    if (orig && !crew) $p('#pgDel').onclick = () => {
      if (!confirm('Xóa mốc này?')) return;
      // Bỏ một việc nối tiếp: hỏi kéo các mốc chưa xong phía sau sớm lại
      const prevT = tasksOf(pid).filter(x => x.order < orig.order).pop(), behind = tasksOf(pid).filter(x => x.order > orig.order && !x.done);
      const gap = orig.done ? 0 : Math.max(0, wDiff(pid, taskEnd(orig), prevT ? taskEnd(prevT) : wShift(pid, orig.start, -1)));
      const pull = gap && behind.length && confirm(`Kéo ${behind.length} mốc chưa xong phía sau sớm lại ${gap} ngày?`);
      (orig.photos || []).forEach(ph => DB.del('photos', ph));
      S.tasks = S.tasks.filter(x => x.id !== orig.id);
      if (pull) behind.forEach(x => { x.start = wShift(pid, x.start, -gap); });
      renumber(); commit(); toast(pull ? `Đã xóa mốc, kéo ${behind.length} mốc sớm lại ${gap} ngày` : 'Đã xóa mốc'); draw();
    };
    $p('#pgSave').onclick = () => {
      const name = $p('#pgN').value.trim(), days = Math.max(1, Math.round(dec($p('#pgD').value) || 1)), start = snapWork(breaksOf(pid), $p('#pgS').value || today());
      const done = $p('#pgDone').checked;
      if (!name) { toast('Vui lòng nhập tên mốc'); return $p('#pgN').focus(); }
      if (done && !t.photos.length && !(t.files || []).length && !(typeof dsTaskOk === 'function' && dsTaskOk({ ...t, group: $p('#pgG').value.trim(), name }))) return toast('Cần ít nhất 1 ảnh (hoặc tệp) để đánh dấu xong');
      const oldEnd = orig ? taskEnd(orig) : null;
      Object.assign(t, { name, group: $p('#pgG').value.trim() || 'Khác', start, days, done, doneDate: done ? ($p('#pgDD').value || today()) : '', note: $p('#pgNote').value.trim() });
      if ($p('#pgPs')) { if ($p('#pgPs').checked) t.ps = $p('#pgPsLink').value === '1' ? true : $p('#pgPsLink').value; else delete t.ps; }
      added.filter(ph => !t.photos.includes(ph)).forEach(ph => DB.del('photos', ph));
      addedF.filter(id => !t.files.some(f => f.id === id)).forEach(id => DB.del('files', id));
      if (!t.files.length) delete t.files;
      if (done && typeof dsOnDone === 'function') dsOnDone(t);
      if (orig) {
        (orig.photos || []).filter(ph => !t.photos.includes(ph)).forEach(ph => DB.del('photos', ph));
        (orig.files || []).filter(f => !(t.files || []).some(x => x.id === f.id)).forEach(f => DB.del('files', f.id));
        const delta = wDiff(pid, taskEnd(t), oldEnd);
        if (delta && $p('#pgShiftNext')?.checked) tasksOf(pid).filter(x => x.order > orig.order && !x.done).forEach(x => { x.start = wShift(pid, x.start, delta); });
        Object.assign(orig, t);
        if (!t.ps) delete orig.ps;
      } else if (after) {
        // Chèn ngay sau mốc đã chọn; dời các mốc chưa xong phía sau để biểu đồ tự khớp
        const dl = insDelta(), shift = dl && $p('#pgInsShift') && $p('#pgInsShift').checked;
        t.order = after.order + 0.5;
        if (shift) later.forEach(x => { x.start = wShift(pid, x.start, dl); });
        S.tasks.push(t); renumber();
        saved = true; commit(); toast(shift ? `Đã chèn “${name}”, dời ${later.length} mốc thêm ${dl} ngày` : `Đã chèn “${name}”`); return draw();
      } else {
        // Thêm vào cuối giai đoạn đã chọn (hoặc cuối danh sách nếu là giai đoạn mới)
        const inGroup = tasksOf(pid).filter(x => x.group === t.group);
        t.order = (inGroup.length ? inGroup[inGroup.length - 1].order : tasksOf(pid).length) + 0.5;
        S.tasks.push(t); renumber();
      }
      saved = true; commit(); toast('Đã lưu mốc'); draw();
    };
    $p('#pgN').focus();
  };

  const draw = () => {
    if (crew && !(sup && SUP_TABS.includes(tab))) tab = 'plan';
    const b = $p('#pgBody'); b.onchange = b.oninput = b.onclick = null;
    if (tab === 'acc') return drawAccList();
    if (tab === 'chg') return drawChanges();
    if (tab === 'rep') return drawReport();
    if (tab === 'mat') return drawMaterials();
    if (tab === 'ds' && typeof designOn === 'function' && designOn()) return drawDesign();
    const list = tasksOf(pid); if (list.length && !replacing) drawPlan(list); else drawSetup();
  };
  // Đã thu / bỏ đã thu: ghi hoặc xóa khoản thu bên Chi phí
  const setPaid = (i, on) => {
    const ps = payStages(pid), s = ps && ps.stages[i], x = ps && ps.pay[i];
    if (!s) return;
    if (on) {
      if (!confirm(`Ghi nhận đã thu ${s.nm}: ${money(s.amount)}?\nKhoản thu sẽ được ghi vào mục Chi phí.`)) return;
      const costId = uid();
      S.costs.push({ id: costId, projectId: pid, date: today(), type: 'thu', cat: '', amount: s.amount, desc: `Thu ${s.nm} (${fmt(s.pct)}%)${s.title ? ' – ' + s.title : ''}`, vendor: '' });
      x.paid = { date: today(), costId };
      commit(); toast(`Đã ghi khoản thu ${money(s.amount)}`);
    } else {
      if (!confirm(`Bỏ đánh dấu đã thu ${s.nm}? Khoản thu đã ghi trong Chi phí cũng bị xóa.`)) return;
      S.costs = S.costs.filter(c => c.id !== x.paid.costId);
      delete x.paid;
      commit();
    }
    draw();
  };
  el.addEventListener('change', e => {
    const i = e.target.dataset.plink;
    if (i === undefined) return;
    const src = paySrc(pid);
    if (e.target.value) src.pay[+i].link = e.target.value; else delete src.pay[+i].link;
    commit(); draw();
  });
  // Gợi ý khi rê chuột lên biểu đồ
  const tip = document.createElement('div');
  tip.className = 'gt-tip'; tip.hidden = true; el.appendChild(tip);
  el.addEventListener('mousemove', e => {
    if (drag) return;
    const r = e.target.closest('[data-tip]');
    if (!r) { tip.hidden = true; return; }
    tip.textContent = r.dataset.tip; tip.hidden = false;
    const w = tip.offsetWidth, h = tip.offsetHeight;
    tip.style.left = Math.min(innerWidth - w - 8, e.clientX + 14) + 'px';
    tip.style.top = (e.clientY + 16 + h > innerHeight ? e.clientY - h - 10 : e.clientY + 16) + 'px';
  });
  el.addEventListener('mouseleave', () => { tip.hidden = true; });
  // ---- Kéo thanh kế hoạch trên biểu đồ: dời ngày (kéo thân) / đổi số ngày (kéo mép phải) ----
  let drag = null, justDragged = false;
  // Kéo trên biểu đồ theo ngày lịch; số ngày của mốc tính theo ngày làm việc (bỏ ngày nghỉ)
  const dragResult = (t, mode, dd) => {
    const br = breaksOf(pid);
    if (mode === 'move') { const start = snapWork(br, addDays(t.start, dd)); return { start, days: taskDays(t), end: workEnd(br, start, taskDays(t)) }; }
    const end = addDays(taskEnd(t), dd), days = Math.max(1, workCount(br, snapWork(br, t.start), addDays(end, 1)));
    return { start: t.start, days, end: workEnd(br, t.start, days) };
  };
  el.addEventListener('pointerdown', e => {
    const bar = e.target.closest('.gt-plan.drag');
    if (!bar || crew || (e.pointerType === 'mouse' && e.button !== 0)) return;
    const t = S.tasks.find(x => x.id === bar.dataset.drag);
    if (!t) return;
    const ppd = +bar.closest('.gt-in').dataset.ppd || 6;
    drag = { bar, t, ppd, mode: e.target.classList.contains('gt-rs') ? 'resize' : 'move', x0: e.clientX, left: bar.offsetLeft, width: bar.offsetWidth, dd: 0 };
    bar.setPointerCapture(e.pointerId); bar.classList.add('on'); e.preventDefault();
  });
  el.addEventListener('pointermove', e => {
    if (!drag) return;
    const dd = Math.round((e.clientX - drag.x0) / drag.ppd);
    drag.dd = drag.mode === 'resize' ? Math.max(1 - taskDays(drag.t), dd) : dd;
    if (drag.mode === 'move') drag.bar.style.left = drag.left + drag.dd * drag.ppd + 'px';
    else drag.bar.style.width = Math.max(drag.ppd, drag.width + drag.dd * drag.ppd) + 'px';
    const g = dragResult(drag.t, drag.mode, drag.dd), off = diffDays(g.end, g.start) + 1 - g.days;
    tip.textContent = `${drag.t.name}\n${fdate(g.start)} – ${fdate(g.end)} · ${g.days} ngày${off ? ` (+${off} ngày nghỉ)` : ''}${drag.dd ? ` (${drag.dd > 0 ? '+' : ''}${drag.dd} ngày)` : ''}`;
    tip.hidden = false; tip.style.left = Math.min(innerWidth - tip.offsetWidth - 8, e.clientX + 14) + 'px'; tip.style.top = Math.max(8, e.clientY - tip.offsetHeight - 14) + 'px';
  });
  const endDrag = () => {
    if (!drag) return;
    const { t, dd, mode } = drag;
    drag.bar.classList.remove('on'); drag = null; tip.hidden = true;
    if (!dd) return;
    justDragged = true; setTimeout(() => { justDragged = false; }, 300);
    const oldEnd = taskEnd(t);
    const g = dragResult(t, mode, dd);
    t.start = g.start; t.days = g.days;
    const delta = wDiff(pid, taskEnd(t), oldEnd), later = tasksOf(pid).filter(x => x.order > t.order && !x.done && x.id !== t.id);
    if (delta && later.length && confirm(`Mốc “${t.name}” ${delta > 0 ? 'kết thúc trễ thêm' : 'xong sớm'} ${Math.abs(delta)} ngày.\nDời ${later.length} mốc chưa xong phía sau theo?`)) later.forEach(x => { x.start = wShift(pid, x.start, delta); });
    commit(); draw();
    toast(mode === 'move' ? `Đã dời “${t.name}” ${dd > 0 ? 'thêm' : 'sớm'} ${Math.abs(dd)} ngày` : `“${t.name}” giờ ${taskDays(t)} ngày`);
  };
  el.addEventListener('pointerup', endDrag);
  el.addEventListener('pointercancel', () => { if (drag) { drag.bar.style.left = drag.left + 'px'; drag.bar.style.width = drag.width + 'px'; drag.bar.classList.remove('on'); drag = null; tip.hidden = true; } });
  el.addEventListener('click', e => { if (justDragged) { e.stopPropagation(); e.preventDefault(); justDragged = false; } }, true);
  el.addEventListener('click', e => {
    if (e.target.closest('.ds-strip')) return; // nút tài liệu thiết kế: để ACT.dsTaskView xử lý, không mở sửa mốc
    const x = e.target.closest('[data-brk],[data-pf],[data-gt],[data-done],[data-gdone],[data-edit],[data-view],[data-paid],[data-unpaid],[data-pdet],[data-ins],[data-tab],[data-acc],[data-chg],[data-chpaid],[data-chunpaid],[data-gotab],[data-mf],[data-mchoose],[data-mat]');
    if (!x) return;
    if (x.dataset.tab || x.dataset.gotab) { tab = x.dataset.tab || x.dataset.gotab; tip.hidden = true; draw(); $p('#pgBody').scrollTop = 0; return; }
    if (x.dataset.ins) { tip.hidden = true; return drawEdit(null, x.dataset.ins); }
    if (x.dataset.brk) { tip.hidden = true; if (x.dataset.brk === 'edit') { drawBreaks(); $p('#pgBody').scrollTop = 0; return; } return applyBreaks([...(proj(pid).breaks || []), tetBreak(+x.dataset.brk.slice(4))]); }
    if (x.dataset.mf) { matFilter = x.dataset.mf; return draw(); }
    if (x.dataset.mchoose) return chooseMat(x.dataset.mchoose);
    if (x.dataset.mat) return drawMaterial(x.dataset.mat);
    if (x.dataset.chpaid) return setChangePaid(x.dataset.chpaid, true);
    if (x.dataset.chunpaid) return setChangePaid(x.dataset.chunpaid, false);
    if (x.dataset.acc) return drawAcc(x.dataset.acc);
    if (x.dataset.chg) return drawChange(x.dataset.chg);
    if (x.dataset.pdet !== undefined) { payOpen = !x.parentElement.open; return; }
    if (x.dataset.view) { S.ui.pgView = x.dataset.view; save(); tip.hidden = true; draw(); return; }
    if (x.dataset.paid !== undefined) return setPaid(+x.dataset.paid, true);
    if (x.dataset.unpaid !== undefined) return setPaid(+x.dataset.unpaid, false);
    if (x.dataset.pf) { filter = x.dataset.pf; draw(); }
    else if (x.dataset.gt !== undefined) { const g = x.dataset.gt; openGroups.has(g) ? openGroups.delete(g) : openGroups.add(g); draw(); }
    else if (x.dataset.gdone !== undefined) markDone(tasksOf(pid).filter(t => t.group === x.dataset.gdone && !t.done).map(t => t.id));
    else if (x.dataset.done) {
      const t = S.tasks.find(y => y.id === x.dataset.done);
      if (!t) return;
      if (t.done) { if (confirm('Bỏ đánh dấu xong mốc này? (Ảnh vẫn được giữ)')) { t.done = false; t.doneDate = ''; commit(); draw(); } }
      else markDone([t.id]);
    } else if (x.dataset.edit) { tip.hidden = true; drawEdit(x.dataset.edit); }
  });
  draw();
}
