'use strict';
/* HN COST CONTROL v1.0 — Tài chính & chi phí công trình. Cờ enableCostControl (hnax-flags.js), MẶC ĐỊNH TẮT.
   Nguyên tắc: nhập một lần – liên kết – tự tổng hợp. Không thêm loại bản ghi đồng bộ mới, dùng lại:
   - S.costs (bản ghi "costs" sẵn có, máy chủ đã chặn đội thợ / giám sát đọc):
       type 'thu'  tiền thu từ chủ đầu tư (như cũ; đợt thanh toán / phát sinh "Đã thu" tự tạo)
       type 'chi'  khoản chi phí (như cũ) + trường mới: grp VL|NC|MTC|CPC, payer co|owner|behalf, st used|order|stock,
                   qty, unit, price, vat, vatDed, paidNow, due, code, stage, draft, void, hist, docId
                   (bản ghi cũ không có trường mới = chi phí công ty, đã dùng, đã trả đủ — đúng nghĩa cũ)
       type 'pay'  lần trả tiền (nhà cung cấp / tổ đội / lương), allocs [{ref:'c:<id>'|'s:<id>', amount}]
       type 'sub'  hợp đồng khoán tổ đội, acc [{id, date, amount, note}] = nghiệm thu nội bộ
   - p.fin trên dự án: ctype, contractNet, target, accManual, bud{VL,NC,MTC,CPC}, stages[], revs[], fc{}, fcAt
     (bản dự án đội thợ thấy là bản rút gọn ở máy chủ, không có p.fin)
   - Ảnh chứng từ: hồ sơ loại "Chứng từ chi phí" (S.docs, tệp đồng bộ như hồ sơ), liên kết docId / costId.
   Tiền lưu đúng số đồng, không làm tròn sớm. Thiếu dữ liệu → null → hiển thị "chưa đủ dữ liệu". */

const FIN_GK = ['VL', 'NC', 'MTC', 'CPC'];
const FIN_G = { VL: 'Vật liệu', NC: 'Nhân công', MTC: 'Máy thi công', CPC: 'Chi phí chung' };
const FIN_GHINT = { VL: 'Thép, xi măng, cát đá, gạch, vật tư hoàn thiện, điện nước, vật tư phụ', NC: 'Công nhật, tăng ca, khoán tổ đội, nhân công thầu phụ', MTC: 'Thuê máy đào, ép cọc, máy móc, nhiên liệu máy', CPC: 'Giám sát, điện nước công trường, vận chuyển, dụng cụ, bảo hộ, vệ sinh' };
const FIN_LEGACY = { 'Vật tư': 'VL', 'Nhân công': 'NC', 'Máy thi công': 'MTC', 'Thầu phụ': 'NC', 'Vận chuyển': 'CPC', 'Khác': 'CPC' };
const FIN_CAT = { VL: 'Vật tư', NC: 'Nhân công', MTC: 'Máy thi công', CPC: 'Khác' }; // nhóm cũ để màn hình cũ vẫn hiểu
const FIN_CT = {
  LABOR_ONLY: { name: 'Khoán nhân công', note: 'Vật tư chủ đầu tư cấp chỉ theo dõi số lượng, không tính vào giá vốn công ty.',
    items: [['NC', 'Lương công nhân trực tiếp'], ['NC', 'Khoán tổ đội'], ['NC', 'Nhà thầu phụ'], ['VL', 'Vật tư phụ (công ty chịu)'], ['MTC', 'Máy móc, thiết bị'], ['CPC', 'Chi phí chung công trường']] },
  ROUGH_CONSTRUCTION: { name: 'Thi công phần thô', note: 'Vật tư móng, kết cấu, xây tô, điện nước phần thô (nếu thuộc hợp đồng) + nhân công + máy.',
    items: [['VL', 'Vật tư phần móng'], ['VL', 'Vật tư kết cấu'], ['VL', 'Vật tư xây tô'], ['VL', 'Vật tư điện nước phần thô'], ['NC', 'Nhân công phần thô'], ['MTC', 'Máy thi công'], ['NC', 'Nhà thầu phụ'], ['CPC', 'Chi phí chung']] },
  TURNKEY: { name: 'Thi công trọn gói', note: 'Toàn bộ vật tư thô + hoàn thiện, nhân công, máy; nội thất nếu thuộc hợp đồng.',
    items: [['VL', 'Vật tư phần thô'], ['VL', 'Vật tư hoàn thiện'], ['VL', 'Điện nước'], ['VL', 'Sơn nước'], ['VL', 'Cửa, kính, lan can'], ['VL', 'Thiết bị vệ sinh'], ['VL', 'Nội thất'], ['NC', 'Nhân công'], ['MTC', 'Máy thi công'], ['NC', 'Nhà thầu phụ'], ['CPC', 'Chi phí chung']] },
};
const FIN_PAYER = { co: 'Công ty chịu', owner: 'Chủ đầu tư cấp (chỉ theo dõi)', behalf: 'Công ty mua hộ chủ đầu tư (thu lại)' };
const FIN_ST = { used: 'Đã dùng cho công trình', stock: 'Đã nhận, chưa dùng (tồn)', order: 'Đã đặt hàng, chưa nhận' };
const FIN_DOC = 'Chứng từ chi phí';
const FIN_CO = '__co'; // chi phí quản lý chung toàn công ty (không thuộc công trình)

const finOn = () => typeof hnaxOn === 'function' && hnaxOn('enableCostControl') && !(typeof isCrew === 'function' && isCrew());
const finSet = () => ({ warnPct: 80, staleDays: 14, ...((S.settings && S.settings.fin) || {}) });
const finNum = v => (v === '' || v === null || v === undefined || isNaN(+v) ? null : +v);
const finPct = v => (v === null || !isFinite(v) ? '—' : fmt(Math.round(v * 10) / 10) + '%');
const finMoney = v => (v === null ? '<span class="fin-na">chưa đủ dữ liệu</span>' : money(v));
const finShort = v => (v === null ? '<span class="fin-na">chưa đủ</span>' : short(v));
const finPname = id => (id === FIN_CO ? 'Chi phí chung công ty' : pname(id));

// ---------- Phân loại một khoản chi ----------
const finGrp = c => (FIN_GK.includes(c.grp) ? c.grp : FIN_LEGACY[c.cat] || 'CPC');
const finLive = c => !c.void && !c.draft;
const finGross = c => (+c.amount || 0) + (+c.vat || 0);                          // số tiền phải trả người bán
const finCostVal = c => (+c.amount || 0) + (c.vatDed ? 0 : +c.vat || 0);           // VAT được khấu trừ không tính vào chi phí
const finIsCost = c => c.type === 'chi' && finLive(c) && (c.payer || 'co') === 'co' && (c.st || 'used') === 'used';
const finIsCommit = c => c.type === 'chi' && finLive(c) && (c.payer || 'co') === 'co' && (c.st === 'order' || c.st === 'stock');
const finOwes = c => c.type === 'chi' && finLive(c) && c.payer !== 'owner' && c.st !== 'order';  // phát sinh nghĩa vụ trả người bán
const finPaidNow = c => (c.paidNow === undefined || c.paidNow === null ? finGross(c) : +c.paidNow || 0); // bản cũ: đã trả đủ
const subAcc = s => sum(s.acc || [], a => a.amount);
// Dùng cho màn hình cũ (khi cờ tắt): chỉ khoản chi phí thật của công ty + khoản thu
const finLedger = c => c.type === 'thu' || finIsCost(c);

// ---------- Bộ máy tính giá thành và lợi nhuận (dùng chung) ----------
function finAllocs(pid) {
  const m = new Map();
  for (const x of S.costs) if (x.type === 'pay' && !x.void && (!pid || x.projectId === pid)) for (const a of x.allocs || []) m.set(a.ref, (m.get(a.ref) || 0) + (+a.amount || 0));
  return m;
}
// Các khoản còn nợ (theo khoản chi / hợp đồng khoán)
function finOpen(pid, al = finAllocs(pid)) {
  const out = [];
  for (const c of S.costs) {
    if (pid && c.projectId !== pid) continue;
    if (finOwes(c)) { const due = finGross(c), paid = finPaidNow(c) + (al.get('c:' + c.id) || 0); out.push({ ref: 'c:' + c.id, rec: c, kind: 'c', party: c.vendor || '', label: c.desc || FIN_G[finGrp(c)], date: c.date, dueDate: c.due || '', due, paid, left: due - paid }); }
    else if (c.type === 'sub' && !c.void) { const due = subAcc(c), paid = al.get('s:' + c.id) || 0; out.push({ ref: 's:' + c.id, rec: c, kind: 's', party: c.team || '', label: 'Khoán: ' + (c.work || ''), date: c.date, dueDate: '', due, paid, left: due - paid }); }
  }
  if (typeof wageOpen === 'function') out.push(...wageOpen(pid));
  return out;
}
function finCalc(pid) {
  const p = proj(pid) || (pid === FIN_CO ? { id: FIN_CO, name: 'Chi phí chung công ty' } : null);
  if (!p) return null;
  const f = p.fin || {}, set = finSet(), cs = S.costs.filter(c => c.projectId === pid), miss = [];
  const A = finNum(f.contractNet) ?? (+p.contract > 0 ? +p.contract : null);
  const B = typeof changeSummary === 'function' && pid !== FIN_CO ? changeSummary(pid).approved : 0;
  const C = A === null ? null : A + B;
  if (A === null && pid !== FIN_CO) miss.push('giá trị hợp đồng');
  // D: doanh thu nghiệm thu — từ các mốc thanh toán gắn công việc đã xong (không tính đợt ký hợp đồng / tạm ứng), hoặc nhập tay
  let D = finNum(f.accManual), Dsrc = D === null ? '' : 'nhập tay';
  if (D === null && typeof payStages === 'function' && pid !== FIN_CO) {
    const ps = payStages(pid);
    if (ps) { D = sum(ps.stages.filter(s => (s.state === 'due' || s.state === 'paid') && s.link && s.link !== 'sign' && s.link !== 'manual'), s => s.amount); Dsrc = 'theo mốc nghiệm thu của lịch thanh toán'; }
  }
  const E = sum(cs.filter(c => c.type === 'thu' && !c.void), c => c.amount);
  const g0 = () => ({ VL: 0, NC: 0, MTC: 0, CPC: 0 });
  const Gg = g0(), Hg = g0(), owner = { n: 0, v: 0 }, behalf = { v: 0 };
  for (const c of cs) {
    if (finIsCost(c)) Gg[finGrp(c)] += finCostVal(c);
    else if (finIsCommit(c)) Hg[finGrp(c)] += finCostVal(c);
    else if (c.type === 'chi' && finLive(c) && c.payer === 'owner') { owner.n++; owner.v += +c.amount || 0; }
    else if (c.type === 'chi' && finLive(c) && c.payer === 'behalf') behalf.v += finGross(c);
    else if (c.type === 'sub' && !c.void) { const g = FIN_GK.includes(c.grp) ? c.grp : 'NC', a = subAcc(c); Gg[g] += a; Hg[g] += Math.max(0, (+c.value || 0) - a); }
  }
  const att = typeof attCalc === 'function' ? attCalc(pid) : null;
  if (att) Gg.NC += att.cost; // nhân công từ chấm công đã xác nhận
  if (pid !== FIN_CO && typeof finOhFor === 'function') Gg.CPC += finOhFor(pid); // chi phí chung công ty đã phân bổ
  const G = FIN_GK.reduce((t, k) => t + Gg[k], 0), H = FIN_GK.reduce((t, k) => t + Hg[k], 0);
  // Ngân sách
  const bud = f.bud || {}, hasBud = FIN_GK.some(k => finNum(bud[k]) !== null);
  const Fg = hasBud ? Object.fromEntries(FIN_GK.map(k => [k, finNum(bud[k]) || 0])) : null;
  const F = hasBud ? FIN_GK.reduce((t, k) => t + Fg[k], 0) : (+p.budget > 0 ? +p.budget : null);
  if (F === null && pid !== FIN_CO) miss.push('ngân sách');
  // I: chi phí còn phải thực hiện (đã gồm cam kết H) — người quản lý cập nhật theo nhóm
  const fc = f.fc || {}, hasFc = FIN_GK.every(k => finNum(fc[k]) !== null);
  const Ig = hasFc ? Object.fromEntries(FIN_GK.map(k => [k, +fc[k]])) : null;
  const I = hasFc ? FIN_GK.reduce((t, k) => t + Ig[k], 0) : null;
  if (!hasFc && pid !== FIN_CO) miss.push('chi phí còn phải thực hiện');
  const J = I === null ? null : G + I;
  const K = C === null || J === null ? null : C - J;
  const L = K === null || !C ? null : K / C * 100;
  // M: giá vốn tương ứng khối lượng đã nghiệm thu (ước tính theo tỷ lệ nghiệm thu / doanh thu dự kiến)
  const M = J === null || D === null || !C ? null : J * D / C;
  const N = M === null ? null : D - M;
  // Dòng tiền
  const al = finAllocs(pid), open = finOpen(pid, al);
  const cashOut = sum(cs.filter(c => finOwes(c)), finPaidNow) + sum(cs.filter(c => c.type === 'pay' && !c.void), c => c.amount - sum(c.back || [], b => b.amount));
  const O = E - cashOut;
  const AP = sum(open, o => Math.max(0, o.left)), prepaid = sum(open, o => Math.max(0, -o.left));
  const AR = D === null ? null : D - E;
  // Chi theo giai đoạn
  const stages = (f.stages || []).map(s => ({ ...s, used: sum(cs.filter(c => (finIsCost(c) || finIsCommit(c)) && c.stage === s.name), finCostVal) }));
  const target = finNum(f.target);
  const fcAge = f.fcAt ? Math.floor((Date.now() - Date.parse(f.fcAt)) / 864e5) : null;
  const r = { att, p, f, ctype: f.ctype || '', A, B, C, D, Dsrc, E, F, Fg, G, Gg, H, Hg, I, Ig, J, K, L, M, N, O, cashOut, AP, AR, prepaid, owner, behalf, stages, target, fcAge, miss, open };
  r.warn = finWarn(r, cs, set);
  r.level = r.warn.some(w => w.lv === 'red') ? 'red' : r.warn.some(w => w.lv === 'yellow') ? 'yellow' : 'green';
  return r;
}
// ---------- Cảnh báo ----------
function finWarn(r, cs, set) {
  const w = [], add = (lv, text, go) => w.push({ lv, text, go });
  if (r.p.id === FIN_CO) return w;
  const GH = r.G + r.H;
  if (r.F) {
    if (GH > r.F) add('red', `Chi phí thực tế + cam kết ${short(GH)} vượt ngân sách ${short(r.F)} (${finPct(GH / r.F * 100)})`, 'bud');
    else if (GH / r.F * 100 >= set.warnPct) add('yellow', `Đã dùng ${finPct(GH / r.F * 100)} ngân sách (ngưỡng ${set.warnPct}%)`, 'bud');
    if (r.Fg) for (const k of FIN_GK) if (r.Fg[k] && r.Gg[k] + r.Hg[k] > r.Fg[k]) add('red', `${FIN_G[k]}: ${short(r.Gg[k] + r.Hg[k])} vượt ngân sách nhóm ${short(r.Fg[k])}`, 'log:' + k);
  }
  for (const s of r.stages) if (+s.amount && s.used > +s.amount) add('red', `Giai đoạn "${s.name}": ${short(s.used)} vượt ngân sách ${short(+s.amount)}`, 'log');
  if (r.J !== null && r.C !== null && r.J > r.C) add('red', `Chi phí dự báo khi hoàn thành ${short(r.J)} vượt doanh thu dự kiến ${short(r.C)} — công trình dự báo LỖ`, 'ov');
  else if (r.L !== null && r.target !== null && r.L < r.target) add('yellow', `Lợi nhuận dự báo ${finPct(r.L)} thấp hơn mục tiêu ${finPct(r.target)}`, 'ov');
  if (r.Ig) for (const k of FIN_GK) if (r.Ig[k] < r.Hg[k]) add('yellow', `${FIN_G[k]}: chi phí còn lại ${short(r.Ig[k])} nhỏ hơn phần đã cam kết ${short(r.Hg[k])} — kiểm tra dự báo`, 'fc');
  const d = finDups(cs); if (d.length) add('yellow', `${d.length} khoản chi có thể bị nhập trùng (cùng ngày, người nhận, số tiền)`, 'dup');
  const ch = typeof changeSummary === 'function' ? changeSummary(r.p.id).pending : 0;
  if (ch) add('yellow', `${ch} phiếu phát sinh chưa được chủ nhà duyệt`, 'chg');
  const late = r.open.filter(o => o.left > 0 && o.dueDate && o.dueDate < today());
  if (late.length) add('red', `${late.length} khoản nợ quá hạn thanh toán (${short(sum(late, o => o.left))})`, 'cash');
  if (typeof attWarn === 'function') w.push(...attWarn(r.p.id));
  if (typeof finWarn2 === 'function') w.push(...finWarn2(r));
  if (r.f.fcAt && r.fcAge > set.staleDays) add('yellow', `Dự báo chi phí còn lại chưa cập nhật ${r.fcAge} ngày`, 'fc');
  if (!r.f.fcAt && cs.some(finIsCost)) add('yellow', 'Chưa nhập chi phí còn phải thực hiện — chưa dự báo được lợi nhuận', 'fc');
  return w;
}
function finDups(cs) {
  const m = new Map(), out = [];
  for (const c of cs) {
    if (c.type !== 'chi' || c.void || c.ok) continue;
    const k = [c.date, (c.vendor || '').trim().toLowerCase(), +c.amount].join('|');
    if (m.has(k)) out.push(c, m.get(k)); else m.set(k, c);
  }
  return [...new Set(out)];
}

// ---------- Giao diện ----------
const FIN_TABS = [['ov', 'Tổng quan'], ['bud', 'Ngân sách'], ['log', 'Nhật ký chi phí'], ['team', 'Nhân công & tổ đội'], ['cash', 'Thu chi & công nợ'], ['req', 'Đề nghị'], ['rep', 'Báo cáo']];
const finTab = () => (FIN_TABS.some(t => t[0] === S.ui.ftab) ? S.ui.ftab : 'ov');
const lvBadge = lv => `<span class="fin-dot ${lv}" aria-label="${{ red: 'Cần xử lý', yellow: 'Cần theo dõi', green: 'Trong kiểm soát' }[lv]}"></span>`;
const finRow = (k, v, cls = '') => `<div class="fin-kv ${cls}"><span>${k}</span><b class="num">${v}</b></div>`;
function finBar(used, commit, budget) {
  if (!budget) return '';
  const a = Math.min(100, used / budget * 100), b = Math.min(100 - a, commit / budget * 100), over = used + commit > budget;
  return `<div class="fin-bar${over ? ' over' : ''}" role="img" aria-label="Thực tế ${short(used)}, cam kết ${short(commit)} trên ngân sách ${short(budget)}"><i style="width:${a}%"></i><i class="c" style="width:${b}%"></i></div>`;
}
function finView() {
  finEnsure();
  const t = finTab(), pid = S.ui.pid;
  const head = `<div class="fin-env small">🧪 Tính năng thử nghiệm — Tài chính &amp; chi phí. Số liệu chỉ chủ thầu xem; đội thợ, giám sát và link chủ nhà không thấy.</div>
    <div class="chips fin-tabs" role="tablist">${FIN_TABS.map(([k, n]) => { const c = k === 'req' ? (S.freq || []).filter(x => x.status === 'req' && (!pid || x.projectId === pid)).length : 0; return `<button class="chip ${t === k ? 'on' : ''}" role="tab" aria-selected="${t === k}" data-act="finTab" data-id="${k}">${n}${c ? ` <b class="fin-cnt">${c}</b>` : ''}</button>`; }).join('')}</div>`;
  return head + ({ ov: pid ? finProjectOv : finDash, bud: finBudView, log: finLogView, team: pid => (typeof attTeamView === 'function' ? attTeamView(pid) : finTeamViewSub(pid)), cash: finCashView, req: p => (typeof fqView === 'function' ? fqView(p) : ''), rep: p => (typeof finRepView === 'function' ? finRepView(p) : '') }[t])(pid);
}
// Tổng quan toàn công ty
function finDash() {
  const fl = S.ui.ffl || {}, live = S.projects.filter(p => (!fl.ct || (p.fin?.ctype || '') === (fl.ct === 'none' ? '' : fl.ct)) && (!fl.st || p.status === fl.st));
  const rs = live.map(p => finCalc(p.id)).filter(Boolean);
  const T = k => sum(rs, r => r[k] || 0), known = k => rs.filter(r => r[k] !== null);
  const co = finCalc(FIN_CO), Ks = known('K'), Ns = known('N');
  const order = { red: 0, yellow: 1, green: 2 };
  rs.sort((a, b) => order[a.level] - order[b.level] || (b.p.status === 'active') - (a.p.status === 'active'));
  const sel = (k, opts, v) => `<select class="fin-sel" data-act="finFl" data-id="${k}" aria-label="Lọc">${opts.map(([a, b]) => `<option value="${a}"${v === a ? ' selected' : ''}>${b}</option>`).join('')}</select>`;
  return `<div class="row wrap fin-filters" style="gap:8px">${sel('ct', [['', 'Mọi loại hợp đồng'], ...Object.entries(FIN_CT).map(([k, v]) => [k, v.name]), ['none', 'Chưa phân loại']], fl.ct || '')}${sel('st', [['', 'Mọi trạng thái'], ...Object.entries(P_STATUS).map(([k, v]) => [k, v[0]])], fl.st || '')}</div>
  <div class="stats fin-stats">
    <div class="stat"><div class="k">Giá trị hợp đồng (gồm phát sinh duyệt)</div><div class="v num">${short(T('C'))}</div></div>
    <div class="stat"><div class="k">Doanh thu nghiệm thu</div><div class="v num">${short(T('D'))}</div></div>
    <div class="stat"><div class="k">Tiền thực thu</div><div class="v num pos">${short(T('E'))}</div></div>
    <div class="stat"><div class="k">Chi phí thực tế</div><div class="v num">${short(T('G'))}</div></div>
    <div class="stat"><div class="k">Tiền thực chi</div><div class="v num neg">${short(T('cashOut'))}</div></div>
    <div class="stat"><div class="k">Phải thu (nghiệm thu − đã thu)</div><div class="v num">${short(sum(known('AR'), r => Math.max(0, r.AR)))}</div></div>
    <div class="stat"><div class="k">Phải trả nhà cung cấp / tổ đội</div><div class="v num">${short(T('AP'))}</div></div>
    <div class="stat"><div class="k">Lợi nhuận dự báo (${Ks.length}/${rs.length} công trình đủ dữ liệu)</div><div class="v num ${sum(Ks, r => r.K) < 0 ? 'neg' : ''}">${Ks.length ? short(sum(Ks, r => r.K)) : '<span class="fin-na">chưa đủ</span>'}</div></div>
    <div class="stat"><div class="k">Lãi gộp đã thực hiện (${Ns.length} công trình)</div><div class="v num">${Ns.length ? short(sum(Ns, r => r.N)) : '<span class="fin-na">chưa đủ</span>'}</div></div>
    <div class="stat"><div class="k">Chi phí quản lý chung công ty</div><div class="v num">${short(co ? co.G : 0)}</div></div>
  </div>
  ${(() => { const al = typeof finOhTotal === 'function' ? finOhTotal() : 0, un = (co ? co.G : 0) - al; return `<p class="small muted mb">Lợi nhuận công trình đã trừ phần chi phí chung được phân bổ (${short(al)}). Lợi nhuận toàn công ty (dự báo) = lợi nhuận các công trình − chi phí chung chưa phân bổ ${short(un)} = ${Ks.length ? `<b class="num">${short(sum(Ks, r => r.K) - un)}</b>` : 'chưa đủ dữ liệu'}.</p>`; })()}
  ${typeof finDash2 === 'function' ? finDash2() : ''}
  <div class="list cols">${rs.map(finCard).join('') || '<p class="muted">Không có công trình phù hợp.</p>'}</div>`;
}
function finCard(r) {
  const p = r.p, ct = FIN_CT[r.ctype], pct = typeof tasksOf === 'function' && tasksOf(p.id).length ? planStats(tasksOf(p.id)).pct : null, w = r.warn[0];
  return `<div class="card fin-card ${r.level}"><div class="row between tap" data-act="finOpen" data-id="${p.id}" style="gap:8px">
      <div class="grow" style="min-width:0"><div class="bold clip">${lvBadge(r.level)} ${esc(p.name)}</div><div class="small muted clip">${ct ? ct.name : 'Chưa phân loại hợp đồng'} · ${(P_STATUS[p.status] || P_STATUS.prep)[0]}${pct !== null ? ` · tiến độ ${pct}%` : ''}</div></div><span class="linkbtn">Chi tiết</span></div>
    ${finBar(r.G, r.H, r.F)}
    <div class="fin-grid small">${finRow('Hợp đồng', finShort(r.C))}${finRow('Ngân sách', finShort(r.F))}${finRow('Thực tế', short(r.G))}${finRow('Cam kết', short(r.H))}${finRow('Còn phải chi (dự báo)', finShort(r.I))}${finRow('Lợi nhuận dự báo', finShort(r.K) + (r.L !== null ? ` · ${finPct(r.L)}` : ''), r.K !== null && r.K < 0 ? 'neg' : '')}</div>
    ${w ? `<button class="fin-w ${w.lv}" data-act="finGo" data-id="${p.id}|${w.go}">${esc(w.text)}${r.warn.length > 1 ? ` <span class="muted">(+${r.warn.length - 1})</span>` : ''}</button>` : '<div class="fin-w green">Trong kiểm soát</div>'}</div>`;
}
// Tổng quan một công trình (tab Tài chính của công trình)
function finProjectOv(pid) {
  if (pid === FIN_CO) return finLogView(pid);
  const r = finCalc(pid);
  if (!r) return '';
  const ct = FIN_CT[r.ctype], f = r.f;
  const lines = [
    ['A. Giá trị hợp đồng gốc (trước VAT)', finMoney(r.A)], ['B. Phát sinh được duyệt', money(r.B)], ['C. Doanh thu dự kiến = A + B', finMoney(r.C)],
    ['D. Doanh thu nghiệm thu lũy kế', finMoney(r.D) + (r.Dsrc ? `<small>${r.Dsrc}</small>` : '')], ['E. Tiền thực thu từ chủ đầu tư', money(r.E)],
    ['F. Ngân sách chi phí được duyệt', finMoney(r.F)], ['G. Chi phí thực tế lũy kế', money(r.G)], ['H. Chi phí cam kết chưa phát sinh', money(r.H)],
    ['I. Chi phí còn phải thực hiện (gồm H)', finMoney(r.I) + (f.fcAt ? `<small>cập nhật ${fdate(f.fcAt.slice(0, 10))}</small>` : '')],
    ['J. Tổng chi phí dự báo khi hoàn thành = G + I', finMoney(r.J)], ['K. Lợi nhuận dự báo = C − J', finMoney(r.K)], ['L. Biên lợi nhuận dự báo', r.L === null ? '<span class="fin-na">chưa đủ dữ liệu</span>' : finPct(r.L)],
    ['M. Giá vốn tương ứng phần đã nghiệm thu', finMoney(r.M) + (r.M !== null ? '<small>ước tính = J × D / C</small>' : '')], ['N. Lãi gộp đã thực hiện = D − M', finMoney(r.N)],
    ['O. Dòng tiền ròng = thực thu − thực chi', money(r.O)],
  ];
  return `<div class="card mb"><div class="row between wrap" style="gap:8px"><div><div class="bold">${lvBadge(r.level)} ${esc(r.p.name)}</div><div class="small muted">${ct ? ct.name : '<b>Chưa phân loại hợp đồng</b>'}${r.target !== null ? ` · lợi nhuận mục tiêu ${finPct(r.target)}` : ''}</div></div>
      ${typeof isAcct === 'function' && isAcct() ? '<span class="small muted">Kế toán: chỉ xem ngân sách / dự báo</span>' : `<div class="btns"><button class="btn sm" data-act="finSetup" data-id="${pid}">⚙ Thiết lập hợp đồng &amp; ngân sách</button><button class="btn sm" data-act="finFc" data-id="${pid}">📈 Cập nhật chi phí còn lại</button></div>`}</div>
    ${r.miss.length ? `<p class="small fin-miss mt">Chưa đủ dữ liệu để dự báo lợi nhuận: thiếu ${r.miss.join(', ')}.</p>` : ''}</div>
  ${r.warn.length ? `<div class="card mb"><div class="bold small mb">Cảnh báo</div>${r.warn.map(w => `<button class="fin-w ${w.lv}" data-act="finGo" data-id="${pid}|${w.go}">${esc(w.text)}</button>`).join('')}</div>` : '<div class="card mb fin-w green">Trong kiểm soát — chưa có cảnh báo</div>'}
  <div class="card mb"><div class="bold small mb">Chi phí theo 4 nhóm</div>${FIN_GK.map(k => `<div class="fin-g"><div class="row between small"><span><b>${k}</b> ${FIN_G[k]}</span><span class="num">${short(r.Gg[k])}${r.Hg[k] ? ` + cam kết ${short(r.Hg[k])}` : ''}${r.Fg ? ` / ${short(r.Fg[k])}` : ''}</span></div>${r.Fg ? finBar(r.Gg[k], r.Hg[k], r.Fg[k]) : ''}</div>`).join('')}
    ${r.owner.n ? `<p class="small muted mt">Vật tư chủ đầu tư cấp: ${r.owner.n} phiếu (giá trị tham khảo ${short(r.owner.v)}) — chỉ theo dõi, không tính vào giá vốn.</p>` : ''}
    ${r.behalf.v ? `<p class="small muted mt">Chi hộ chủ đầu tư (cần thu lại): ${short(r.behalf.v)} — không tính vào giá vốn.</p>` : ''}</div>
  <div class="card mb fin-ind">${lines.map(([k, v]) => finRow(k, v, /^[KL]\./.test(k) && r.K !== null && r.K < 0 ? 'neg' : '')).join('')}</div>
  ${typeof finReconHTML === 'function' ? finReconHTML(pid) : ''}
  <div class="card mb"><div class="bold small mb">Công nợ</div>${finRow('Phải thu chủ đầu tư (D − E)', r.AR === null ? '<span class="fin-na">chưa đủ dữ liệu</span>' : r.AR < 0 ? `${money(-r.AR)} <small>khách ứng trước</small>` : money(r.AR))}${finRow('Phải trả nhà cung cấp / tổ đội', money(r.AP))}${r.prepaid ? finRow('Đã ứng trước cho NCC / tổ đội', money(r.prepaid)) : ''}</div>`;
}
// Ngân sách
function finBudView(pid) {
  if (!pid || pid === FIN_CO) return '<p class="muted">Chọn một công trình ở ô "Dự án" phía trên để xem và lập ngân sách.</p>';
  const r = finCalc(pid), f = r.f, revs = f.revs || [];
  const target = r.C !== null && r.target !== null ? r.C * (1 - r.target / 100) : null;
  return `<div class="card mb"><div class="row between wrap" style="gap:8px"><b>Ngân sách công trình</b>${typeof isAcct === 'function' && isAcct() ? '' : `<button class="btn sm primary" data-act="finSetup" data-id="${pid}">${r.Fg ? 'Điều chỉnh' : 'Lập ngân sách'}</button>`}</div>
    ${target !== null ? `<p class="small muted mt">Ngân sách chi phí mục tiêu = doanh thu dự kiến × (1 − ${finPct(r.target)}) = <b class="num">${money(target)}</b></p>` : ''}
    ${r.Fg ? `<div class="mt">${FIN_GK.map(k => finRow(`${k} – ${FIN_G[k]}`, money(r.Fg[k]))).join('')}${finRow('Tổng ngân sách', money(r.F), 'bold')}</div>` : r.F ? `<p class="small mt">Ngân sách tổng (từ hồ sơ dự án): <b class="num">${money(r.F)}</b> — chưa chia theo 4 nhóm.</p>` : '<p class="small muted mt">Chưa có ngân sách.</p>'}
    ${(f.codes || []).length ? `<div class="bold small mt mb">Theo mã công tác</div>${f.codes.map(k => { const u = sum(S.costs.filter(c => c.projectId === pid && (finIsCost(c) || finIsCommit(c)) && (c.code || '').toLowerCase() === k.code.toLowerCase()), finCostVal); return `<div class="fin-g"><div class="row between small"><span><b>${esc(k.code)}</b> ${esc(k.name || '')}</span><span class="num">${short(u)} / ${short(+k.amount || 0)}</span></div>${finBar(u, 0, +k.amount || 0)}</div>`; }).join('')}` : ''}
    ${(f.norms || []).length ? `<div class="bold small mt mb">Định mức vật tư</div>${f.norms.map(n => { const u = sum(S.costs.filter(c => c.projectId === pid && finIsCost(c) && c.qty && (c.desc || '').toLowerCase().includes(n.name.toLowerCase()) && (!n.unit || (c.unit || '').toLowerCase() === n.unit.toLowerCase())), c => +c.qty); return `<div class="fin-g"><div class="row between small"><span>${esc(n.name)}</span><span class="num">${fmt(u)} / ${fmt(+n.qty || 0)} ${esc(n.unit || '')}</span></div>${finBar(u, 0, +n.qty || 0)}</div>`; }).join('')}` : ''}
    ${r.stages.length ? `<div class="bold small mt mb">Theo giai đoạn</div>${r.stages.map(s => `<div class="fin-g"><div class="row between small"><span>${esc(s.name)}</span><span class="num">${short(s.used)} / ${short(+s.amount || 0)}</span></div>${finBar(s.used, 0, +s.amount || 0)}</div>`).join('')}` : ''}</div>
  <div class="card"><div class="bold small mb">Lịch sử ngân sách</div>${revs.length ? revs.slice().reverse().map((v, i) => `<div class="fin-rev small"><b>${i === revs.length - 1 ? 'Ngân sách gốc' : 'Điều chỉnh'}</b> · ${new Date(v.at).toLocaleString('vi-VN')} · tổng <b class="num">${money(FIN_GK.reduce((t, k) => t + (+v.bud[k] || 0), 0))}</b>${v.reason ? `<br><span class="muted">Lý do: ${esc(v.reason)}</span>` : ''}</div>`).join('') : '<p class="small muted">Chưa có.</p>'}</div>`;
}
// Nhật ký chi phí
function finPeriod(list) {
  const pr = S.ui.fper || '', d = new Date(), iso = x => `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`;
  if (pr === 'd') return list.filter(c => c.date === today());
  if (pr === 'w') { const s = new Date(d); s.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return list.filter(c => c.date >= iso(s)); }
  if (pr === 'm') return list.filter(c => (c.date || '').slice(0, 7) === today().slice(0, 7));
  return list;
}
const finPerChips = () => `<div class="chips" style="margin:0">${[['', 'Tất cả'], ['d', 'Hôm nay'], ['w', 'Tuần này'], ['m', 'Tháng này']].map(([k, n]) => `<button class="chip ${(S.ui.fper || '') === k ? 'on' : ''}" data-act="finPer" data-id="${k}">${n}</button>`).join('')}</div>`;
function finLogView(pid) {
  const q = (S.ui.fq || '').toLowerCase(), g = S.ui.fgrp || '';
  let list = S.costs.filter(c => c.type === 'chi' && (!pid || c.projectId === pid));
  list = finPeriod(list).filter(c => (!g || finGrp(c) === g) && (!q || `${c.desc} ${c.vendor} ${c.code} ${c.note}`.toLowerCase().includes(q))).sort(byDateDesc);
  const dups = new Set(finDups(S.costs.filter(c => !pid || c.projectId === pid)).map(c => c.id)), dupOnly = S.ui.fdup;
  if (dupOnly) list = list.filter(c => dups.has(c.id));
  const tot = sum(list.filter(finIsCost), finCostVal);
  return `<div class="btns mb"><button class="btn primary" data-act="finCost">+ Ghi chi phí</button>${!pid ? `<button class="btn" data-act="finCost" data-id="|co">+ Chi phí chung công ty</button>` : ''}<button class="btn" data-act="finXlsx">⬇ Excel đối chiếu</button></div>
    ${finPerChips()}
    <div class="row wrap mt" style="gap:8px"><input class="fin-q grow" type="search" placeholder="Tìm nội dung, người nhận, mã công tác…" value="${esc(S.ui.fq || '')}" data-fin-q aria-label="Tìm kiếm">
      <select class="fin-sel" data-act="finGrp" aria-label="Nhóm chi phí"><option value="">Mọi nhóm</option>${FIN_GK.map(k => `<option value="${k}"${g === k ? ' selected' : ''}>${k} – ${FIN_G[k]}</option>`).join('')}</select></div>
    ${dups.size ? `<button class="fin-w yellow mt" data-act="finDupOnly">${dupOnly ? '✓ Đang xem các khoản có thể trùng — bấm để xem tất cả' : `⚠ ${dups.size} khoản có thể bị nhập trùng — bấm để xem`}</button>` : ''}
    <p class="small muted mt">${list.length} phiếu · chi phí công ty đã dùng: <b class="num">${money(tot)}</b></p>
    <div class="list mt">${list.map(c => {
      const st = c.void ? '<span class="badge red">Đã hủy</span>' : c.draft ? '<span class="badge">Nháp</span>' : c.payer === 'owner' ? '<span class="badge blue">CĐT cấp</span>' : c.payer === 'behalf' ? '<span class="badge blue">Chi hộ CĐT</span>' : c.st === 'order' ? '<span class="badge orange">Đã đặt hàng</span>' : c.st === 'stock' ? '<span class="badge orange">Tồn kho</span>' : '';
      const left = finOwes(c) ? finGross(c) - finPaidNow(c) - (finAllocs(c.projectId).get('c:' + c.id) || 0) : 0;
      return `<div class="card tap row${c.void ? ' fin-void' : ''}" data-act="finCost" data-id="${c.id}" style="gap:10px">
        <span class="fin-gk">${finGrp(c)}</span><div class="grow" style="min-width:0"><div class="bold clip">${esc(c.desc || FIN_G[finGrp(c)])} ${dups.has(c.id) ? '⚠' : ''}</div>
        <div class="small muted clip">${fdate(c.date)}${pid ? '' : ' · ' + esc(finPname(c.projectId))}${c.vendor ? ' · ' + esc(c.vendor) : ''}${c.code ? ' · ' + esc(c.code) : ''}</div>
        <div class="small">${st}${left > 0 ? ` <span class="badge orange">Còn nợ ${short(left)}</span>` : ''}${c.docId ? ' 📎' : ''}</div></div>
        <div class="bold num">${money(finCostVal(c))}</div></div>`;
    }).join('') || '<p class="muted">Chưa có khoản chi nào.</p>'}</div>`;
}
// Tổ đội (khoán)
function finTeamViewSub(pid) {
  const list = S.costs.filter(c => c.type === 'sub' && (!pid || c.projectId === pid)).sort(byDateDesc), al = finAllocs('');
  return `<div class="btns mb"><button class="btn primary" data-act="finSub">+ Giao khoán tổ đội</button></div>
    <p class="small muted mb">Chi phí ghi nhận theo giá trị <b>nghiệm thu nội bộ</b>, không theo tiền tạm ứng. Nhân công đã nằm trong giá khoán thì không ghi thêm công nhật.</p>
    <div class="list">${list.map(s => {
      const a = subAcc(s), paid = al.get('s:' + s.id) || 0;
      return `<div class="card${s.void ? ' fin-void' : ''}"><div class="row between tap" data-act="finSub" data-id="${s.id}" style="gap:8px"><div class="grow" style="min-width:0"><div class="bold clip">${esc(s.team || 'Tổ đội')} — ${esc(s.work || '')}</div><div class="small muted clip">${fdate(s.date)}${pid ? '' : ' · ' + esc(pname(s.projectId))}${s.void ? ' · Đã hủy' : ''}</div></div><span class="linkbtn">Sửa</span></div>
        ${finBar(a, 0, +s.value || 0)}
        <div class="fin-grid small">${finRow('Giá trị khoán', money(+s.value || 0))}${finRow('Đã nghiệm thu', money(a))}${finRow('Đã trả / tạm ứng', money(paid))}${finRow(paid > a ? 'Đã ứng vượt nghiệm thu' : 'Còn phải trả', money(Math.abs(a - paid)), paid > a ? 'warn' : '')}${finRow('Chưa hoàn thành', money(Math.max(0, (+s.value || 0) - a)))}</div>
        ${s.void ? '' : `<div class="btns mt"><button class="btn sm" data-act="finAcc" data-id="${s.id}">+ Nghiệm thu nội bộ</button><button class="btn sm" data-act="finPay" data-id="|s:${s.id}">Trả tiền / tạm ứng</button></div>`}</div>`;
    }).join('') || '<p class="muted">Chưa giao khoán tổ đội nào.</p>'}</div>`;
}
// Thu chi & công nợ
function finCashView(pid) {
  const all = S.costs.filter(c => (!pid || c.projectId === pid)), open = finOpen(pid).filter(o => o.left > 0).sort((a, b) => (a.dueDate || '9').localeCompare(b.dueDate || '9'));
  const flow = finPeriod(all.filter(c => (c.type === 'thu' || c.type === 'pay' || (finOwes(c) && finPaidNow(c) > 0)) && !c.void)).sort(byDateDesc);
  const parties = new Map(); for (const o of open) parties.set(o.party || '(chưa ghi tên)', (parties.get(o.party || '(chưa ghi tên)') || 0) + o.left);
  return `<div class="btns mb"><button class="btn primary" data-act="finPay">− Trả tiền</button><button class="btn" data-act="finRcv">+ Thu tiền chủ đầu tư</button></div>
    ${typeof finAdvHTML === 'function' ? finAdvHTML(pid) : ''}
    <div class="card mb"><div class="bold small mb">Còn phải trả theo người nhận</div>${[...parties].sort((a, b) => b[1] - a[1]).map(([n, v]) => finRow(esc(n), money(v))).join('') || '<p class="small muted">Không còn nợ.</p>'}</div>
    <div class="card mb"><div class="bold small mb">Các khoản còn nợ</div>${open.map(o => `<div class="row between fin-open small" style="gap:8px"><span class="grow clip">${esc(o.party || '—')} · ${esc(o.label)}${pid ? '' : ' · ' + esc(pname(o.rec.projectId))}${o.dueDate ? ` · hạn ${fdate(o.dueDate)}${o.dueDate < today() ? ' <b class="neg">quá hạn</b>' : ''}` : ''}</span><b class="num">${money(o.left)}</b><button class="btn sm" data-act="finPay" data-id="|${o.ref}">Trả</button></div>`).join('') || '<p class="small muted">Không còn khoản nợ.</p>'}</div>
    ${finPerChips()}
    <div class="list mt">${flow.map(c => {
      const inn = c.type === 'thu', v = c.type === 'pay' ? c.amount - sum(c.back || [], b => b.amount) : inn ? c.amount : finPaidNow(c);
      const label = inn ? (c.desc || 'Thu tiền chủ đầu tư') : c.adv === 'site' ? `Tạm ứng công trường: ${c.party || ''}` : c.type === 'pay' ? `Trả ${c.party || ''}${(c.allocs || []).length ? ` (đối trừ ${c.allocs.length} khoản)` : ' (ứng trước)'}` : `Trả khi ghi chi phí: ${c.desc || ''}`;
      return `<div class="card tap row" data-act="${inn ? 'finRcv' : c.type === 'pay' ? 'finPay' : 'finCost'}" data-id="${c.id}" style="gap:10px"><div class="grow" style="min-width:0"><div class="bold clip">${esc(label)}</div><div class="small muted clip">${fdate(c.date)}${pid ? '' : ' · ' + esc(finPname(c.projectId))}${c.method ? ' · ' + (c.method === 'bank' ? 'Chuyển khoản' : 'Tiền mặt') : ''}</div></div><b class="num ${inn ? 'pos' : 'neg'}">${inn ? '+' : '−'}${money(v)}</b></div>`;
    }).join('') || '<p class="muted">Chưa có giao dịch.</p>'}</div>`;
}

// ---------- Biểu mẫu ----------
const finActive = () => S.projects.filter(p => p.status === 'active').concat(S.projects.filter(p => p.status !== 'active'));
const finProjOpts = (co) => [...finActive().map(p => [p.id, (p.status === 'active' ? '● ' : '') + p.name]), ...(co ? [[FIN_CO, 'Chi phí chung công ty (không thuộc công trình)']] : [])];
const opt = (list, v) => list.map(([k, t]) => `<option value="${esc(k)}"${k === v ? ' selected' : ''}>${esc(t)}</option>`).join('');
function finSheet(title, body, foot) {
  return openSheet(`<header><h2>${title}</h2><button class="btn sm" data-act="closeSheet" type="button">Đóng</button></header><form class="body" id="finF" novalidate>${body}</form><footer>${foot}</footer>`);
}
function finCtSuggest(pid) {
  const q = typeof contractFor === 'function' ? contractFor(pid) : null;
  return q ? (q.form === 'labor' ? 'LABOR_ONLY' : q.form === 'rough' ? 'ROUGH_CONSTRUCTION' : '') : '';
}
// Thiết lập hợp đồng & ngân sách (lưu bản gốc + lịch sử điều chỉnh, không ghi đè lặng lẽ)
function finSetup(pid) {
  if (typeof isAcct === 'function' && isAcct()) return toast('Ngân sách và dự báo do chủ thầu cập nhật');
  const p = proj(pid); if (!p) return;
  const f = p.fin || {}, sug = finCtSuggest(pid), b = f.bud || {};
  const el = finSheet('Hợp đồng & ngân sách', `<div class="fields">
    <div class="full"><label for="fsCt">Loại hợp đồng</label><select id="fsCt"><option value="">— Chưa phân loại —</option>${opt(Object.entries(FIN_CT).map(([k, v]) => [k, v.name]), f.ctype || '')}</select>
      ${!f.ctype && sug ? `<p class="small mt">Gợi ý theo hợp đồng trong app: <button type="button" class="linkbtn" id="fsSug">${FIN_CT[sug].name}</button></p>` : ''}<p class="small muted mt" id="fsCtN">${f.ctype ? esc(FIN_CT[f.ctype].note) : ''}</p></div>
    <div><label for="fsA">Giá trị hợp đồng trước VAT (₫)</label><input id="fsA" data-money inputmode="numeric" class="right" value="${fmt(finNum(f.contractNet) ?? (+p.contract || 0)) || ''}"></div>
    <div><label for="fsT">Lợi nhuận mục tiêu (%)</label><input id="fsT" inputmode="decimal" value="${f.target ?? ''}" placeholder="VD: 15"></div>
    <div class="full"><label for="fsD">Doanh thu nghiệm thu lũy kế (₫) <span class="small muted">— để trống: tự lấy theo mốc nghiệm thu của lịch thanh toán</span></label><input id="fsD" data-money inputmode="numeric" class="right" value="${finNum(f.accManual) !== null ? fmt(f.accManual) : ''}"></div>
    <div class="full"><label>Ngân sách theo 4 nhóm (₫)</label><p class="small muted" id="fsSugB"></p></div>
    ${FIN_GK.map(k => `<div><label for="fsB${k}">${k} – ${FIN_G[k]}</label><input id="fsB${k}" data-money inputmode="numeric" class="right" value="${finNum(b[k]) !== null ? fmt(b[k]) : ''}"></div>`).join('')}
    <div class="full"><label for="fsS">Ngân sách theo giai đoạn <span class="small muted">— mỗi dòng: Tên giai đoạn | số tiền (không bắt buộc)</span></label><textarea id="fsS" rows="3" placeholder="Phần móng | 250000000&#10;Phần thân | 600000000">${esc((f.stages || []).map(s => `${s.name} | ${s.amount}`).join('\n'))}</textarea></div>
    <div class="full"><label for="fsK">Ngân sách theo mã công tác (mức 2, không bắt buộc) <span class="small muted">— mỗi dòng: Mã | Tên | Nhóm | Số tiền. Dán thẳng từ Excel được (cột cách bằng Tab)</span></label><textarea id="fsK" rows="3" placeholder="BT1 | Bê tông móng | VL | 120000000">${esc((f.codes || []).map(k => [k.code, k.name, k.grp, k.amount].join(' | ')).join('\n'))}</textarea><button type="button" class="linkbtn small" id="fsKB">Lấy ngân sách 4 nhóm = tổng theo mã công tác</button></div>
    <div class="full"><label for="fsNm">Định mức vật tư (không bắt buộc) <span class="small muted">— mỗi dòng: Tên vật tư | Khối lượng | ĐVT</span></label><textarea id="fsNm" rows="2" placeholder="Xi măng | 420 | bao&#10;Thép | 12500 | kg">${esc((f.norms || []).map(n => [n.name, n.qty, n.unit].join(' | ')).join('\n'))}</textarea></div>
    ${(f.revs || []).length ? `<div class="full"><label for="fsR">Lý do điều chỉnh ngân sách *</label><input id="fsR" placeholder="VD: Chủ nhà đổi gạch ốp, phát sinh PS-02 đã duyệt"></div>` : ''}
  </div>`, `<button class="btn primary" type="submit" form="finF">Lưu</button>`);
  const ctN = () => { const v = $('#fsCt', el).value; $('#fsCtN', el).textContent = v ? FIN_CT[v].note : ''; };
  $('#fsCt', el).onchange = ctN;
  if ($('#fsSug', el)) $('#fsSug', el).onclick = () => { $('#fsCt', el).value = sug; ctN(); };
  const sugB = () => { const a = num($('#fsA', el).value) + (typeof changeSummary === 'function' ? changeSummary(pid).approved : 0), t = dec($('#fsT', el).value); $('#fsSugB', el).innerHTML = a && $('#fsT', el).value ? `Ngân sách mục tiêu = ${short(a)} × (1 − ${fmt(t)}%) = <b class="num">${money(a * (1 - t / 100))}</b>` : 'Nhập giá trị hợp đồng và lợi nhuận mục tiêu để có gợi ý.'; };
  el.addEventListener('input', sugB); sugB();
  const parseCodes = () => $('#fsK', el).value.split('\n').map(l => l.split(/\t|\|/).map(x => x.trim())).filter(x => x[0]).map(([code, name, grp, amount]) => ({ code, name: name || '', grp: FIN_GK.includes((grp || '').toUpperCase()) ? grp.toUpperCase() : 'VL', amount: num(amount) }));
  $('#fsKB', el).onclick = () => { const ks = parseCodes(); if (!ks.length) return toast('Chưa có dòng mã công tác'); for (const k of FIN_GK) $('#fsB' + k, el).value = fmt(sum(ks.filter(x => x.grp === k), x => x.amount)) || ''; toast('Đã điền ngân sách 4 nhóm'); };
  $('#finF', el).onsubmit = e => {
    e.preventDefault();
    const bud = Object.fromEntries(FIN_GK.map(k => [k, $('#fsB' + k, el).value.trim() ? num($('#fsB' + k, el).value) : null]));
    const stages = $('#fsS', el).value.split('\n').map(l => l.split('|')).filter(x => x[0].trim()).map(([n, a]) => ({ name: n.trim(), amount: num(a) }));
    const hasB = FIN_GK.some(k => bud[k] !== null), revs = [...(f.revs || [])], last = revs[revs.length - 1];
    const changed = hasB && (!last || FIN_GK.some(k => (+last.bud[k] || 0) !== (+bud[k] || 0)));
    const reason = $('#fsR', el) ? $('#fsR', el).value.trim() : '';
    if (changed && last && !reason) { toast('Ghi lý do điều chỉnh ngân sách'); return $('#fsR', el).focus(); }
    if (changed) revs.push({ at: new Date().toISOString(), bud, reason: last ? reason : 'Ngân sách gốc' });
    const t = $('#fsT', el).value.trim();
    const norms = $('#fsNm', el).value.split('\n').map(l => l.split(/\t|\|/).map(x => x.trim())).filter(x => x[0]).map(([name, qty, unit]) => ({ name, qty: dec(qty), unit: unit || '' }));
    p.fin = { ...f, codes: parseCodes(), norms, ctype: $('#fsCt', el).value, contractNet: $('#fsA', el).value.trim() ? num($('#fsA', el).value) : null, target: t ? dec(t) : null,
      accManual: $('#fsD', el).value.trim() ? num($('#fsD', el).value) : null, bud: hasB ? bud : f.bud, stages, revs };
    closeSheet(); save(); render(); toast(changed && last ? 'Đã lưu điều chỉnh ngân sách (giữ lịch sử)' : 'Đã lưu');
  };
}
// Cập nhật chi phí còn phải thực hiện (cuối tuần)
function finFc(pid) {
  if (typeof isAcct === 'function' && isAcct()) return toast('Ngân sách và dự báo do chủ thầu cập nhật');
  const r = finCalc(pid); if (!r) return;
  const fc = r.f.fc || {};
  const el = finSheet('Chi phí còn phải thực hiện', `<p class="small muted mb">Ước tính số tiền <b>còn phải chi</b> tới khi hoàn thành cho từng nhóm, <b>đã gồm</b> phần đã đặt hàng / giao khoán chưa nghiệm thu (cam kết). Không để trống: chưa rõ thì ghi ước tính.</p>
    <div class="fields">${FIN_GK.map(k => `<div class="full"><label for="fc${k}">${k} – ${FIN_G[k]}</label><input id="fc${k}" data-money inputmode="numeric" class="right" value="${finNum(fc[k]) !== null ? fmt(fc[k]) : ''}">
      <p class="small muted">Đã chi ${short(r.Gg[k])} · cam kết ${short(r.Hg[k])}${r.Fg ? ` · ngân sách còn ${short(r.Fg[k] - r.Gg[k])} <button type="button" class="linkbtn" data-fcs="${k}" data-v="${Math.max(r.Fg[k] - r.Gg[k], r.Hg[k])}">dùng số này</button>` : ''}</p></div>`).join('')}</div>`,
    `<button class="btn primary" type="submit" form="finF">Lưu dự báo</button>`);
  el.addEventListener('click', e => { const b = e.target.closest('[data-fcs]'); if (b) $('#fc' + b.dataset.fcs, el).value = fmt(+b.dataset.v); });
  $('#finF', el).onsubmit = e => {
    e.preventDefault();
    const v = {}; for (const k of FIN_GK) { const s = $('#fc' + k, el).value.trim(); if (!s) { toast(`Nhập chi phí còn lại nhóm ${FIN_G[k]} (ghi 0 nếu đã xong)`); return $('#fc' + k, el).focus(); } v[k] = num(s); }
    const p = proj(pid); p.fin = { ...(p.fin || {}), fc: v, fcAt: new Date().toISOString(), fcHist: [...((p.fin || {}).fcHist || []).slice(-30), { at: new Date().toISOString(), fc: v }] };
    closeSheet(); save(); render(); toast('Đã cập nhật dự báo');
  };
}
// Ghi / sửa một khoản chi phí (mobile-first: chỉ số tiền là bắt buộc)
function finCost(id) {
  if (!needProject()) return;
  let preset = {};
  if (id && id.startsWith('|')) { if (id === '|co') preset = { projectId: FIN_CO, grp: 'CPC' }; id = ''; }
  const c = id ? S.costs.find(x => x.id === id) : null;
  if (c && c.type !== 'chi') return c.type === 'thu' ? finRcv(c.id) : c.type === 'pay' ? finPay(c.id) : finSub(c.id);
  const lastPid = (S.costs.filter(x => x.type === 'chi' && x.fin).sort((a, b) => (b.at || '').localeCompare(a.at || ''))[0] || {}).projectId;
  const pidDef = S.ui.pid || (proj(lastPid) && proj(lastPid).status === 'active' ? lastPid : (finActive()[0] || {}).id);
  const v = c ? { ...c } : { projectId: pidDef, date: today(), grp: 'VL', payer: 'co', st: 'used', paidMode: 'full', ...preset };
  if (c) v.paidMode = finPaidNow(c) >= finGross(c) ? 'full' : finPaidNow(c) > 0 ? 'part' : 'none';
  const locked = c && !c.draft, voided = c && c.void;
  const recent = [...new Set(S.costs.filter(x => x.type === 'chi' && x.desc).sort(byDateDesc).map(x => x.desc))].slice(0, 30);
  const vendors = [...new Set(S.costs.filter(x => x.vendor).map(x => x.vendor))].slice(0, 30);
  const el = finSheet(c ? (voided ? 'Phiếu đã hủy' : locked ? 'Sửa khoản chi (đã xác nhận)' : 'Sửa nháp') : 'Ghi chi phí', `
    ${voided ? `<p class="fin-w red">Đã hủy ${new Date(c.void.at).toLocaleString('vi-VN')}: ${esc(c.void.reason)}</p>` : ''}
    <div class="fields">
      <div class="full"><label for="fcA">Thành tiền (₫) *</label><input id="fcA" data-money inputmode="numeric" class="right fin-big" value="${v.amount ? fmt(v.amount) : ''}" placeholder="0"></div>
      <div class="full"><label>Nhóm chi phí</label><div class="fin-seg" id="fcG">${FIN_GK.map(k => `<button type="button" class="btn sm${v.grp === k || (!v.grp && finGrp(v) === k) ? ' primary' : ''}" data-g="${k}" title="${FIN_GHINT[k]}">${k}<small>${FIN_G[k]}</small></button>`).join('')}</div></div>
      <div class="full"><label for="fcD">Nội dung</label><input id="fcD" list="fcDL" value="${esc(v.desc || '')}" placeholder="VD: Xi măng Hà Tiên 50 bao"><datalist id="fcDL">${recent.map(x => `<option value="${esc(x)}">`).join('')}</datalist></div>
      <div><label for="fcP">Công trình</label><select id="fcP">${opt(finProjOpts(true), v.projectId)}</select></div>
      <div><label for="fcDt">Ngày phát sinh</label><input id="fcDt" type="date" value="${v.date || today()}"></div>
      <div class="full"><label for="fcV">Nhà cung cấp / người nhận</label><input id="fcV" list="fcVL" value="${esc(v.vendor || '')}"><datalist id="fcVL">${vendors.map(x => `<option value="${esc(x)}">`).join('')}</datalist></div>
      <div class="full"><label for="fcPy">Bên chịu chi phí</label><select id="fcPy">${opt(Object.entries(FIN_PAYER), v.payer || 'co')}</select></div>
      <div class="full" id="fcPayBox"><label>Thanh toán</label><div class="fin-seg" id="fcPm">${[['full', 'Đã trả đủ'], ['none', 'Chưa trả'], ['part', 'Trả một phần']].map(([k, t]) => `<button type="button" class="btn sm${v.paidMode === k ? ' primary' : ''}" data-pm="${k}">${t}</button>`).join('')}</div>
        <div class="row mt" style="gap:8px" id="fcPartBox"${v.paidMode === 'part' ? '' : ' hidden'}><input id="fcPaid" data-money inputmode="numeric" class="right grow" value="${v.paidMode === 'part' ? fmt(v.paidNow) : ''}" placeholder="Số đã trả" aria-label="Số tiền đã trả"></div>
        <div class="mt" id="fcDueBox"${v.paidMode === 'full' ? ' hidden' : ''}><label for="fcDue">Hạn thanh toán</label><input id="fcDue" type="date" value="${v.due || ''}"></div></div>
    </div>
    <details class="mt fin-more"${v.qty || v.code || v.stage || v.vat || (v.st && v.st !== 'used') || v.note ? ' open' : ''}><summary class="small bold">Thêm chi tiết: khối lượng, đơn giá, VAT, mã công tác, tình trạng vật tư…</summary><div class="fields mt">
      <div><label for="fcQ">Số lượng</label><input id="fcQ" inputmode="decimal" value="${v.qty || ''}"></div>
      <div><label for="fcU">Đơn vị tính</label><input id="fcU" value="${esc(v.unit || '')}" placeholder="bao, m³, công…"></div>
      <div class="full"><label for="fcPr">Đơn giá (₫) <span class="small muted">— nhập SL × đơn giá thì thành tiền tự tính</span></label><input id="fcPr" data-money inputmode="numeric" class="right" value="${v.price ? fmt(v.price) : ''}"></div>
      <div><label for="fcVat">Tiền VAT (₫)</label><input id="fcVat" data-money inputmode="numeric" class="right" value="${v.vat ? fmt(v.vat) : ''}"></div>
      <div><label class="chk row" style="gap:8px;margin-top:26px"><input type="checkbox" id="fcVd"${v.vatDed ? ' checked' : ''}> VAT được khấu trừ</label></div>
      <div class="full"><label for="fcSt">Tình trạng</label><select id="fcSt">${opt(Object.entries(FIN_ST), v.st || 'used')}</select></div>
      <div><label for="fcC">Mã công tác / hạng mục</label><input id="fcC" value="${esc(v.code || '')}" placeholder="VD: BT1"></div>
      <div><label for="fcSg">Giai đoạn</label><input id="fcSg" list="fcSgL" value="${esc(v.stage || '')}"><datalist id="fcSgL">${((proj(v.projectId) || {}).fin?.stages || []).map(s => `<option value="${esc(s.name)}">`).join('')}</datalist></div>
      <div class="full"><label for="fcN">Ghi chú</label><textarea id="fcN" rows="2">${esc(v.note || '')}</textarea></div>
    </div></details>
    <div class="mt"><button type="button" class="btn sm" id="fcPh">📷 ${v.docId ? 'Thêm ảnh chứng từ' : 'Chụp / tải ảnh chứng từ'}</button><input type="file" id="fcFile" accept="image/*,application/pdf" multiple hidden><span class="small muted" id="fcPhN">${v.docId ? ` ${((S.docs.find(d => d.id === v.docId) || {}).files || []).length} tệp đính kèm` : ''}</span></div>
    ${!c ? `<label class="chk row mt" style="gap:8px"><input type="checkbox" id="fcDr"> Lưu nháp (chưa tính vào chi phí)</label>` : ''}
    ${c && (c.hist || []).length ? `<details class="mt"><summary class="small">Lịch sử chỉnh sửa (${c.hist.length})</summary>${c.hist.slice().reverse().map(h => `<div class="small muted fin-rev">${new Date(h.at).toLocaleString('vi-VN')}: trước đó ${money(h.v.amount)} · ${esc(h.v.desc || '')}${h.why ? ' — ' + esc(h.why) : ''}</div>`).join('')}</details>` : ''}`,
    `${c && locked && !voided && c.grp === 'VL' && c.st !== 'order' && typeof finMatOp === 'function' ? `<details class="fin-mat"><summary class="btn">Vật tư ▾</summary><div>${(c.st === 'stock' ? ['use', 'xfer', 'ret', 'loss'] : ['xfer', 'ret', 'loss']).map(o => `<button class="btn sm" type="button" data-act="finMat" data-id="${c.id}|${o}">${FM_OP[o]}</button>`).join('')}</div></details>` : ''}${!c ? '<button class="btn" type="button" id="fcDup">⧉ Nhân bản phiếu gần nhất</button>' : ''}${c && !voided ? `<button class="btn danger" type="button" id="fcDel">${locked ? 'Hủy phiếu' : 'Xóa nháp'}</button>` : ''}${c && c.draft ? '<button class="btn" type="button" id="fcOk">Xác nhận</button>' : ''}${voided ? '' : '<button class="btn primary" type="submit" form="finF">Lưu</button>'}`);
  let grp = v.grp || finGrp(v), pm = v.paidMode, files = [];
  const seg = (box, attr, val) => $$(`#${box} [${attr}]`, el).forEach(b => b.classList.toggle('primary', b.getAttribute(attr) === val));
  $('#fcG', el).onclick = e => { const b = e.target.closest('[data-g]'); if (b) { grp = b.dataset.g; seg('fcG', 'data-g', grp); } };
  $('#fcPm', el).onclick = e => { const b = e.target.closest('[data-pm]'); if (!b) return; pm = b.dataset.pm; seg('fcPm', 'data-pm', pm); $('#fcPartBox', el).hidden = pm !== 'part'; $('#fcDueBox', el).hidden = pm === 'full'; };
  const payBox = () => { $('#fcPayBox', el).hidden = $('#fcPy', el).value === 'owner' || $('#fcSt', el).value === 'order'; };
  $('#fcPy', el).onchange = payBox; $('#fcSt', el).onchange = payBox; payBox();
  const autoAmt = () => { const q = dec($('#fcQ', el).value), pr = num($('#fcPr', el).value); if (q && pr) $('#fcA', el).value = fmt(Math.round(q * pr)); };
  $('#fcQ', el).oninput = autoAmt; $('#fcPr', el).addEventListener('input', autoAmt);
  $('#fcPh', el).onclick = () => $('#fcFile', el).click();
  $('#fcFile', el).onchange = async e => { for (const file of e.target.files) { if (file.size > 30e6) { toast('Tệp quá lớn'); continue; } const blob = await shrinkImage(file), fid = uid(); await DB.set('files', fid, blob); files.push({ id: fid, name: file.name, type: blob.type || file.type, size: blob.size }); } e.target.value = ''; $('#fcPhN', el).textContent = ` +${files.length} tệp mới`; };
  sheetCleanup = () => files.forEach(f => DB.del('files', f.id));
  if ($('#fcDup', el)) $('#fcDup', el).onclick = () => {
    const l = S.costs.filter(x => x.type === 'chi' && !x.void).sort((a, b) => (b.at || b.date || '').localeCompare(a.at || a.date || ''))[0];
    if (!l) return toast('Chưa có phiếu nào để nhân bản');
    $('#fcA', el).value = fmt(l.amount); $('#fcD', el).value = l.desc || ''; $('#fcV', el).value = l.vendor || ''; $('#fcP', el).value = l.projectId; $('#fcPy', el).value = l.payer || 'co';
    $('#fcQ', el).value = l.qty || ''; $('#fcU', el).value = l.unit || ''; $('#fcPr', el).value = l.price ? fmt(l.price) : ''; $('#fcC', el).value = l.code || ''; $('#fcSt', el).value = l.st || 'used';
    grp = finGrp(l); seg('fcG', 'data-g', grp); payBox(); toast('Đã điền theo phiếu gần nhất — sửa số liệu rồi Lưu');
  };
  const read = () => {
    const amount = num($('#fcA', el).value), gross = amount + num($('#fcVat', el).value);
    return { projectId: $('#fcP', el).value, date: $('#fcDt', el).value || today(), type: 'chi', grp, cat: FIN_CAT[grp], desc: $('#fcD', el).value.trim(), vendor: $('#fcV', el).value.trim(), amount,
      qty: dec($('#fcQ', el).value) || '', unit: $('#fcU', el).value.trim(), price: num($('#fcPr', el).value) || '', vat: num($('#fcVat', el).value) || 0, vatDed: $('#fcVd', el).checked,
      payer: $('#fcPy', el).value, st: $('#fcSt', el).value, code: $('#fcC', el).value.trim(), stage: $('#fcSg', el).value.trim(), note: $('#fcN', el).value.trim(),
      paidNow: $('#fcPy', el).value === 'owner' || $('#fcSt', el).value === 'order' ? 0 : pm === 'full' ? gross : pm === 'none' ? 0 : Math.min(gross, num($('#fcPaid', el).value)), due: pm === 'full' ? '' : $('#fcDue', el).value };
  };
  const attach = rec => {
    if (!files.length) return;
    let d = rec.docId && S.docs.find(x => x.id === rec.docId);
    if (!d) { d = { id: uid(), projectId: rec.projectId === FIN_CO ? '' : rec.projectId, type: FIN_DOC, title: rec.desc || 'Chứng từ chi phí', date: rec.date, party: rec.vendor, amount: finGross(rec), note: '', files: [], costId: rec.id }; S.docs.push(d); rec.docId = d.id; }
    d.files.push(...files); files = [];
  };
  $('#finF', el).onsubmit = e => {
    e.preventDefault();
    const n = read();
    if (!n.amount) { toast('Nhập thành tiền'); return $('#fcA', el).focus(); }
    if (!n.projectId) { toast('Chọn công trình'); return; }
    if (pm === 'part' && !num($('#fcPaid', el).value)) { toast('Nhập số tiền đã trả'); return $('#fcPaid', el).focus(); }
    // Cảnh báo nhập trùng (không tự xóa)
    const dup = S.costs.find(x => x.type === 'chi' && !x.void && x.id !== (c && c.id) && x.projectId === n.projectId && x.date === n.date && +x.amount === n.amount && (x.vendor || '').trim().toLowerCase() === n.vendor.toLowerCase());
    if (dup && !confirm(`Đã có khoản chi cùng ngày, cùng người nhận, cùng số tiền: "${dup.desc || ''}". Vẫn lưu khoản này?`)) return;
    const draft = !c && $('#fcDr', el) && $('#fcDr', el).checked;
    if (!draft && !finOverOk(n, c)) return;
    if (c) {
      // So sánh đã chuẩn hóa: trống / 0 / false / chưa có là như nhau; bản cũ chưa có paidNow = đã trả đủ
      const nz = v => (v === undefined || v === null || v === '' || v === 0 || v === false ? '' : String(v)), old = { ...c, paidNow: finPaidNow(c), grp: finGrp(c), cat: FIN_CAT[finGrp(c)], payer: c.payer || 'co', st: c.st || 'used' };
      const changed = Object.keys(n).some(k => nz(n[k]) !== nz(old[k]));
      if (locked && !changed && !files.length) { sheetCleanup = null; closeSheet(); return toast('Không có thay đổi'); }
      if (locked && changed) { const why = prompt('Khoản này đã xác nhận. Ghi lý do sửa (lưu vào lịch sử):', ''); if (why === null) return; c.hist = [...(c.hist || []), { at: new Date().toISOString(), v: { amount: c.amount, desc: c.desc, vendor: c.vendor, date: c.date, grp: finGrp(c), paidNow: c.paidNow }, why }]; }
      Object.assign(c, n); attach(c);
    } else { const rec = { id: uid(), ...n, fin: 1, at: new Date().toISOString(), ...(draft ? { draft: true } : {}) }; S.costs.push(rec); attach(rec); }
    sheetCleanup = null; closeSheet(); save(); render(); toast(draft ? 'Đã lưu nháp' : 'Đã lưu');
  };
  if ($('#fcOk', el)) $('#fcOk', el).onclick = () => { const n = read(); if (!n.amount) return toast('Nhập thành tiền'); if (!finOverOk(n, c)) return; Object.assign(c, n); delete c.draft; attach(c); sheetCleanup = null; closeSheet(); save(); render(); toast('Đã xác nhận'); };
  if ($('#fcDel', el)) $('#fcDel', el).onclick = () => {
    if (!locked) { if (!confirm('Xóa phiếu nháp?')) return; S.costs = S.costs.filter(x => x !== c); closeSheet(); save(); render(); return toast('Đã xóa nháp'); }
    const why = prompt('Hủy phiếu đã xác nhận (phiếu vẫn được lưu để đối chiếu). Lý do hủy:', '');
    if (!why || !why.trim()) return toast('Cần ghi lý do hủy');
    c.void = { at: new Date().toISOString(), reason: why.trim() }; closeSheet(); save(); render(); toast('Đã hủy phiếu');
  };
}
// Vượt ngân sách: không khóa cứng, chủ thầu xác nhận và ghi lý do (lưu lịch sử)
function finOverOk(n, c) {
  const p = proj(n.projectId);
  if (!p || n.payer !== 'co') return true;
  const r = finCalc(p.id); if (!r || !r.F) return true;
  const before = r.G + r.H - (c && (finIsCost(c) || finIsCommit(c)) ? finCostVal(c) : 0), after = before + finCostVal(n);
  if (after <= r.F || before > r.F) return true;
  const why = prompt(`Khoản này làm chi phí vượt ngân sách (${short(after)} / ${short(r.F)}). Ghi lý do xác nhận vượt ngân sách:`, '');
  if (!why || !why.trim()) { toast('Chưa lưu — cần lý do xác nhận vượt ngân sách'); return false; }
  p.fin = { ...(p.fin || {}), overLog: [...((p.fin || {}).overLog || []), { at: new Date().toISOString(), amount: after, budget: r.F, reason: why.trim(), desc: n.desc }] };
  return true;
}
// Thu tiền chủ đầu tư (bản ghi 'thu' như cũ: tạm ứng không phải doanh thu nghiệm thu)
function finRcv(id) {
  if (!needProject()) return;
  const c = id ? S.costs.find(x => x.id === id) : null, v = c || { projectId: S.ui.pid || (finActive()[0] || {}).id, date: today(), method: 'bank' };
  const el = finSheet(c ? 'Sửa khoản thu' : 'Thu tiền chủ đầu tư', `<div class="fields">
    <div class="full"><label for="frA">Số tiền (₫) *</label><input id="frA" data-money inputmode="numeric" class="right fin-big" value="${v.amount ? fmt(v.amount) : ''}"></div>
    <div><label for="frP">Công trình</label><select id="frP">${opt(finProjOpts(false), v.projectId)}</select></div>
    <div><label for="frD">Ngày</label><input id="frD" type="date" value="${v.date}"></div>
    <div class="full"><label for="frN">Nội dung</label><input id="frN" value="${esc(v.desc || '')}" placeholder="VD: Tạm ứng đợt 1 / Thanh toán đợt 2"></div>
    <div class="full"><label for="frM">Hình thức</label><select id="frM">${opt([['bank', 'Chuyển khoản'], ['cash', 'Tiền mặt']], v.method || 'bank')}</select></div>
  </div><p class="small muted mt">Tiền thu (kể cả tạm ứng) là dòng tiền, không tự tính thành doanh thu nghiệm thu.${c && c.cat === '' && /^Thu (đợt|phát sinh)/i.test(c.desc || '') ? ' Khoản này tạo từ "Đã thu" của lịch thanh toán / phiếu phát sinh — sửa ở đó.' : ''}</p>`,
    `${c ? '<button class="btn danger" type="button" id="frDel">Xóa</button>' : ''}<button class="btn primary" type="submit" form="finF">Lưu</button>`);
  $('#finF', el).onsubmit = e => {
    e.preventDefault();
    const n = { projectId: $('#frP', el).value, date: $('#frD', el).value || today(), type: 'thu', cat: '', amount: num($('#frA', el).value), desc: $('#frN', el).value.trim(), vendor: '', method: $('#frM', el).value };
    if (!n.amount) { toast('Nhập số tiền'); return $('#frA', el).focus(); }
    if (c) Object.assign(c, n); else S.costs.push({ id: uid(), ...n, fin: 1, at: new Date().toISOString() });
    closeSheet(); save(); render(); toast('Đã lưu');
  };
  if ($('#frDel', el)) $('#frDel', el).onclick = () => { if (!confirm('Xóa khoản thu này?')) return; S.costs = S.costs.filter(x => x !== c); closeSheet(); save(); render(); toast('Đã xóa'); };
}
// Trả tiền: một lần trả đối trừ được nhiều khoản nợ; phần dư = ứng trước. Không tạo chi phí mới.
function finPay(id) {
  if (!needProject()) return;
  let pre = '';
  if (id && id.startsWith('|')) { pre = id.slice(1); id = ''; }
  const c = id ? S.costs.find(x => x.id === id) : null;
  const preRec = pre ? finOpen('').find(o => o.ref === pre) : null;
  const v = c || { projectId: preRec ? preRec.rec.projectId : S.ui.pid || (finActive()[0] || {}).id, date: today(), method: 'cash', party: preRec ? preRec.party : '', amount: preRec ? Math.max(0, preRec.left) : 0, allocs: [] };
  const el = finSheet(c ? 'Sửa lần trả tiền' : 'Trả tiền', `${c && c.void ? `<p class="fin-w red">Đã hủy: ${esc(c.void.reason)}</p>` : ''}<div class="fields">
    <div class="full"><label for="fpA">Số tiền trả (₫) *</label><input id="fpA" data-money inputmode="numeric" class="right fin-big" value="${v.amount ? fmt(v.amount) : ''}"></div>
    <div><label for="fpP">Công trình</label><select id="fpP">${opt(finProjOpts(true), v.projectId)}</select></div>
    <div><label for="fpD">Ngày</label><input id="fpD" type="date" value="${v.date}"></div>
    <div class="full"><label for="fpW">Trả cho (nhà cung cấp / tổ đội / người nhận)</label><input id="fpW" value="${esc(v.party || '')}" list="fpWL"><datalist id="fpWL">${[...new Set(finOpen('').map(o => o.party).filter(Boolean))].map(x => `<option value="${esc(x)}">`).join('')}</datalist></div>
    <div class="full"><label for="fpM">Hình thức</label><select id="fpM">${opt([['cash', 'Tiền mặt'], ['bank', 'Chuyển khoản']], v.method || 'cash')}</select></div>
    <div class="full"><label>Đối trừ vào khoản nợ</label><div id="fpL"></div><p class="small muted" id="fpRest"></p></div>
  </div>`, `${c && !c.void ? '<button class="btn danger" type="button" id="fpDel">Hủy lần trả</button>' : ''}${c && c.void ? '' : '<button class="btn primary" type="submit" form="finF">Lưu</button>'}`);
  let al = new Map((v.allocs || []).map(a => [a.ref, +a.amount]));
  const isSub = ref => ref.startsWith('s:');
  if (preRec && !al.size) al.set(pre, Math.max(0, preRec.left));
  const draw = () => {
    const pid = $('#fpP', el).value, party = $('#fpW', el).value.trim().toLowerCase(), base = finAllocs('');
    if (c) for (const a of c.allocs || []) base.set(a.ref, (base.get(a.ref) || 0) - a.amount);
 const items = finOpen(pid, base).filter(o => (o.left > 0 || al.has(o.ref) || (isSub(o.ref) && o.ref === pre)) && (!party || (o.party || '').toLowerCase() === party || al.has(o.ref)));
    $('#fpL', el).innerHTML = items.map(o => `<label class="row fin-open small" style="gap:8px"><input type="checkbox" data-r="${o.ref}"${al.has(o.ref) ? ' checked' : ''}><span class="grow clip">${esc(o.party || '—')} · ${esc(o.label)} · còn ${short(o.left)}</span><input class="right" style="width:120px" data-ra="${o.ref}" data-max="${isSub(o.ref) ? 1e15 : o.left}" data-money inputmode="numeric" value="${al.has(o.ref) ? fmt(al.get(o.ref)) : ''}" aria-label="Số đối trừ"></label>`).join('') || '<p class="small muted">Không có khoản nợ phù hợp — số tiền sẽ ghi là ứng trước.</p>';
    rest();
  };
  // Tạm ứng tổ đội trước nghiệm thu: số tiền gắn vào hợp đồng khoán đang trả
  const subPre = () => { if (pre && isSub(pre) && (al.get(pre) || 0) === 0 && $(`[data-ra="${pre}"]`, el)) { al.set(pre, num($('#fpA', el).value)); $(`[data-ra="${pre}"]`, el).value = fmt(al.get(pre)); $(`[data-r="${pre}"]`, el).checked = true; } };
  const rest = () => { subPre(); const a = num($('#fpA', el).value), u = [...al.values()].reduce((t, x) => t + x, 0); $('#fpRest', el).textContent = u > a ? `Tổng đối trừ ${fmt(u)} lớn hơn số tiền trả` : a - u > 0 ? `Phần không đối trừ ${fmt(a - u)} ₫ ghi là ứng trước / tạm ứng.` : ''; };
  draw();
  $('#fpP', el).onchange = draw; $('#fpW', el).onchange = draw; $('#fpA', el).addEventListener('input', rest);
  $('#fpL', el).addEventListener('change', e => {
    const r = e.target.dataset.r;
    if (r) { if (e.target.checked) { const left = +$(`[data-ra="${r}"]`, el).dataset.max, a = num($('#fpA', el).value), used = [...al.values()].reduce((t, x) => t + x, 0); al.set(r, Math.max(0, Math.min(left, a - used > 0 ? a - used : left))); } else al.delete(r); draw(); }
  });
  $('#fpL', el).addEventListener('input', e => { const r = e.target.dataset.ra; if (r) { al.set(r, num(e.target.value)); const cb = $(`[data-r="${r}"]`, el); if (cb) cb.checked = true; rest(); } });
  $('#finF', el).onsubmit = e => {
    e.preventDefault();
    const amount = num($('#fpA', el).value), allocs = [...al].filter(([, a]) => a > 0).map(([ref, a]) => ({ ref, amount: a }));
    if (!amount) { toast('Nhập số tiền trả'); return $('#fpA', el).focus(); }
    if (allocs.reduce((t, a) => t + a.amount, 0) > amount) return toast('Tổng đối trừ lớn hơn số tiền trả');
    const n = { projectId: $('#fpP', el).value, date: $('#fpD', el).value || today(), type: 'pay', amount, party: $('#fpW', el).value.trim(), method: $('#fpM', el).value, allocs, desc: 'Trả ' + $('#fpW', el).value.trim(), cat: '' };
    if (c) { c.hist = [...(c.hist || []), { at: new Date().toISOString(), v: { amount: c.amount, allocs: c.allocs, party: c.party, date: c.date } }]; Object.assign(c, n); }
    else S.costs.push({ id: uid(), ...n, fin: 1, at: new Date().toISOString() });
    closeSheet(); save(); render(); toast('Đã ghi trả tiền');
  };
  if ($('#fpDel', el)) $('#fpDel', el).onclick = () => { const why = prompt('Lý do hủy lần trả tiền:', ''); if (!why || !why.trim()) return toast('Cần ghi lý do'); c.void = { at: new Date().toISOString(), reason: why.trim() }; closeSheet(); save(); render(); toast('Đã hủy'); };
}
// Giao khoán tổ đội
function finSub(id) {
  if (!needProject()) return;
  const s = id ? S.costs.find(x => x.id === id) : null, v = s || { projectId: S.ui.pid || (finActive()[0] || {}).id, date: today(), grp: 'NC' };
  const el = finSheet(s ? 'Sửa hợp đồng khoán' : 'Giao khoán tổ đội', `${s && s.void ? `<p class="fin-w red">Đã hủy: ${esc(s.void.reason)}</p>` : ''}<div class="fields">
    <div class="full"><label for="fsTeam">Tên tổ đội *</label><input id="fsTeam" value="${esc(v.team || '')}" list="fsTL"><datalist id="fsTL">${[...new Set(S.costs.filter(x => x.type === 'sub').map(x => x.team))].map(x => `<option value="${esc(x)}">`).join('')}</datalist></div>
    <div class="full"><label for="fsW">Công việc giao khoán</label><input id="fsW" value="${esc(v.work || '')}" placeholder="VD: Xây tô tầng 1–2"></div>
    <div><label for="fsP">Công trình</label><select id="fsP">${opt(finProjOpts(false), v.projectId)}</select></div>
    <div><label for="fsD">Ngày giao</label><input id="fsD" type="date" value="${v.date}"></div>
    <div><label for="fsQ">Khối lượng</label><input id="fsQ" inputmode="decimal" value="${v.qty || ''}"></div>
    <div><label for="fsU">Đơn vị</label><input id="fsU" value="${esc(v.unit || '')}" placeholder="m², m³, gói"></div>
    <div><label for="fsPr">Đơn giá khoán (₫)</label><input id="fsPr" data-money inputmode="numeric" class="right" value="${v.price ? fmt(v.price) : ''}"></div>
    <div><label for="fsV">Giá trị giao khoán (₫) *</label><input id="fsV" data-money inputmode="numeric" class="right" value="${v.value ? fmt(v.value) : ''}"></div>
    <div class="full"><label for="fsG">Nhóm chi phí</label><select id="fsG">${opt(FIN_GK.map(k => [k, `${k} – ${FIN_G[k]}`]), v.grp || 'NC')}</select><p class="small muted">Thầu phụ cả nhân công lẫn vật liệu mà không tách được: chọn nhóm chiếm phần lớn, ghi một lần, không ghi thêm vật tư.</p></div>
  </div>${s && (s.acc || []).length ? `<div class="mt"><b class="small">Nghiệm thu nội bộ</b>${s.acc.map(a => `<div class="row between small fin-open"><span>${fdate(a.date)} ${esc(a.note || '')}</span><b class="num">${money(a.amount)}</b></div>`).join('')}</div>` : ''}`,
    `${s && !s.void ? '<button class="btn danger" type="button" id="fsDel">Hủy hợp đồng</button>' : ''}${s && s.void ? '' : '<button class="btn primary" type="submit" form="finF">Lưu</button>'}`);
  const auto = () => { const q = dec($('#fsQ', el).value), p = num($('#fsPr', el).value); if (q && p) $('#fsV', el).value = fmt(Math.round(q * p)); };
  $('#fsQ', el).oninput = auto; $('#fsPr', el).addEventListener('input', auto);
  $('#finF', el).onsubmit = e => {
    e.preventDefault();
    const n = { projectId: $('#fsP', el).value, date: $('#fsD', el).value || today(), type: 'sub', team: $('#fsTeam', el).value.trim(), work: $('#fsW', el).value.trim(), qty: dec($('#fsQ', el).value) || '', unit: $('#fsU', el).value.trim(), price: num($('#fsPr', el).value) || '', value: num($('#fsV', el).value), grp: $('#fsG', el).value, amount: 0, cat: '', desc: '' };
    if (!n.team) { toast('Nhập tên tổ đội'); return $('#fsTeam', el).focus(); }
    if (!n.value) { toast('Nhập giá trị giao khoán'); return $('#fsV', el).focus(); }
    n.desc = `Khoán ${n.team}: ${n.work}`;
    if (s) Object.assign(s, n); else S.costs.push({ id: uid(), ...n, acc: [], fin: 1, at: new Date().toISOString() });
    closeSheet(); save(); render(); toast('Đã lưu');
  };
  if ($('#fsDel', el)) $('#fsDel', el).onclick = () => { const why = prompt('Lý do hủy hợp đồng khoán:', ''); if (!why || !why.trim()) return toast('Cần ghi lý do'); s.void = { at: new Date().toISOString(), reason: why.trim() }; closeSheet(); save(); render(); toast('Đã hủy'); };
}
function finAcc(id) {
  const s = S.costs.find(x => x.id === id); if (!s) return;
  const a = subAcc(s);
  const el = finSheet('Nghiệm thu nội bộ', `<p class="small mb"><b>${esc(s.team)}</b> — ${esc(s.work)}<br>Giá trị khoán ${money(+s.value || 0)} · đã nghiệm thu ${money(a)} · còn ${money((+s.value || 0) - a)}</p><div class="fields">
    <div class="full"><label for="faA">Giá trị nghiệm thu đợt này (₫) *</label><input id="faA" data-money inputmode="numeric" class="right fin-big"></div>
    ${s.price ? `<div class="full"><label for="faQ">hoặc khối lượng hoàn thành (${esc(s.unit || '')})</label><input id="faQ" inputmode="decimal"></div>` : ''}
    <div><label for="faD">Ngày</label><input id="faD" type="date" value="${today()}"></div><div><label for="faN">Ghi chú</label><input id="faN"></div></div>`,
    `<button class="btn primary" type="submit" form="finF">Ghi nghiệm thu</button>`);
  if ($('#faQ', el)) $('#faQ', el).oninput = e => { $('#faA', el).value = fmt(Math.round(dec(e.target.value) * s.price)); };
  $('#finF', el).onsubmit = e => {
    e.preventDefault();
    const amt = num($('#faA', el).value); if (!amt) return toast('Nhập giá trị nghiệm thu');
    if (a + amt > (+s.value || 0) && !confirm(`Lũy kế nghiệm thu ${money(a + amt)} vượt giá trị khoán ${money(+s.value || 0)}. Vẫn ghi?`)) return;
    s.acc = [...(s.acc || []), { id: uid(), date: $('#faD', el).value || today(), amount: amt, qty: $('#faQ', el) ? dec($('#faQ', el).value) || '' : '', note: $('#faN', el).value.trim() }];
    closeSheet(); save(); render(); toast('Đã ghi nghiệm thu nội bộ');
  };
}
// Bảng đối chiếu chi phí (Excel) cho kế toán
function finXlsx() {
  const pid = S.ui.pid, list = S.costs.filter(c => (c.type === 'chi' || c.type === 'pay' || c.type === 'thu') && (!pid || c.projectId === pid)).sort((a, b) => (a.date || '').localeCompare(b.date || ''));
  const wb = XL.book(), sh = wb.sheet('Đối chiếu chi phí', [11, 24, 8, 30, 20, 10, 8, 14, 14, 12, 14, 14, 14, 16, 18]);
  const th = wb.style({ b: 1, sz: 11, color: 'FFFFFF', fill: '2AA8E0', border: 1, h: 'center', wrap: 1 }), tx = wb.style({ border: 1, wrap: 1 }), m = wb.style({ border: 1, fmt: 3 }), ti = wb.style({ b: 1, sz: 14 });
  sh.put(1, 0, `BẢNG ĐỐI CHIẾU CHI PHÍ – ${pid ? finPname(pid) : 'Tất cả công trình'} – xuất ${fdate(today())}`, ti);
  const H = ['Ngày', 'Công trình', 'Loại', 'Nội dung', 'Người nhận', 'Nhóm', 'ĐVT', 'Số lượng', 'Đơn giá', 'VAT', 'Thành tiền (trước VAT)', 'Chi phí tính giá vốn', 'Tiền đã trả / thu', 'Bên chịu', 'Trạng thái'];
  H.forEach((h, i) => sh.put(3, i, h, th));
  let r = 4;
  for (const c of list) {
    const type = c.type === 'thu' ? 'Thu' : c.type === 'pay' ? 'Trả nợ' : 'Chi phí';
    const row = [fdate(c.date), finPname(c.projectId), type, c.desc || '', c.vendor || c.party || '', c.type === 'chi' ? finGrp(c) : '', c.unit || '', +c.qty || '', +c.price || '', +c.vat || '', c.type === 'chi' ? +c.amount || 0 : '', finIsCost(c) ? finCostVal(c) : '', c.type === 'chi' ? (finOwes(c) ? finPaidNow(c) : 0) : +c.amount || 0, c.type === 'chi' ? FIN_PAYER[c.payer || 'co'] : '', c.void ? 'Đã hủy: ' + c.void.reason : c.draft ? 'Nháp' : c.type === 'chi' ? FIN_ST[c.st || 'used'] : ''];
    row.forEach((x, i) => sh.put(r, i, x, typeof x === 'number' ? m : tx)); r++;
  }
  download(`doi-chieu-chi-phi-${pid ? finPname(pid).replace(/[\\/:*?"<>|]/g, '') + '-' : ''}${today()}.xlsx`, wb.blob());
}

// ---------- Tích hợp vào app (chỉ khi bật cờ) ----------
function finEnsure() {
  if (typeof DOC_TYPES !== 'undefined' && !DOC_TYPES.includes(FIN_DOC)) DOC_TYPES.splice(DOC_TYPES.length - 1, 0, FIN_DOC);
}
function finTabLabel() {
  const t = typeof TABS !== 'undefined' && TABS.find(x => x[0] === 'costs');
  if (t) t[1] = finOn() ? 'Tài chính' : 'Chi phí';
}
// Tên menu theo cờ trước mỗi lần vẽ (cờ có thể đổi từ máy khác qua đồng bộ)
if (typeof render === 'function') { const oldRender = render; render = function () { finTabLabel(); return oldRender.apply(this, arguments); }; }
if (typeof VIEWS !== 'undefined') {
  const oldCosts = VIEWS.costs;
  VIEWS.costs = function () { finTabLabel(); return finOn() ? finView() : oldCosts.apply(this, arguments); };
}
if (typeof ACT !== 'undefined') {
  const oldAdd = ACT.add, oldEdit = ACT.editCost, oldFlag = ACT.hnaxFlag;
  Object.assign(ACT, {
    add: (d, el) => (finOn() && S.ui.tab === 'costs' ? ({ team: () => finSub(), cash: () => finPay() }[finTab()] || (() => finCost()))() : oldAdd(d, el)),
    editCost: (d, el) => (finOn() ? finCost(d.id) : oldEdit(d, el)),
    hnaxFlag: (d, el) => { oldFlag(d, el); finTabLabel(); render(); },
    finTab: d => { S.ui.ftab = d.id; save(); render(); },
    finOpen: d => { S.ui.pid = d.id; S.ui.ftab = 'ov'; save(); render(); window.scrollTo(0, 0); },
    finGo: d => {
      const [pid, go] = d.id.split('|'); S.ui.pid = pid;
      if (go === 'fc') { S.ui.ftab = 'ov'; save(); render(); return finFc(pid); }
      if (go === 'chg') { save(); return typeof openProgress === 'function' ? ACT.openProgress({ id: pid }) : render(); }
      if (go === 'dup') { S.ui.ftab = 'log'; S.ui.fdup = true; S.ui.fgrp = ''; }
      else if (go.startsWith('log')) { S.ui.ftab = 'log'; S.ui.fgrp = go.split(':')[1] || ''; S.ui.fdup = false; }
      else S.ui.ftab = go;
      save(); render(); window.scrollTo(0, 0);
    },
    finFl: (d, el) => { S.ui.ffl = { ...(S.ui.ffl || {}), [d.id]: el.value }; save(); render(); },
    finPer: d => { S.ui.fper = d.id; save(); render(); },
    finGrp: (d, el) => { S.ui.fgrp = el.value; save(); render(); },
    finDupOnly: () => { S.ui.fdup = !S.ui.fdup; save(); render(); },
    finSetup: d => finSetup(d.id), finFc: d => finFc(d.id), finCost: d => finCost(d.id || ''), finRcv: d => finRcv(d.id || ''), finPay: d => finPay(d.id || ''),
    finSub: d => finSub(d.id || ''), finAcc: d => finAcc(d.id), finXlsx: () => finXlsx(),
  });
}
// Ô tìm kiếm: lọc khi gõ (không vẽ lại cả trang mỗi phím)
document.addEventListener('input', e => {
  if (!e.target.matches || !e.target.matches('[data-fin-q]')) return;
  clearTimeout(finTabLabel.t);
  finTabLabel.t = setTimeout(() => { S.ui.fq = e.target.value; render(); const q = $('[data-fin-q]'); if (q) { q.focus(); q.setSelectionRange(q.value.length, q.value.length); } }, 300);
});
