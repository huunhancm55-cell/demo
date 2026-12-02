// HN COST CONTROL: TEST 01–12 (trừ 10 = hồi quy, 12 = khôi phục: chạy riêng). Máy chủ giả lập, 3 công trình DEMO.
const { chromium, devices } = require('playwright');
const SP = process.argv[2], APP = 'http://localhost:8765/index.html', SRV = 'http://localhost:8766';
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
const TR = 1e6;
(async () => {
  const b = await chromium.launch(), errs = [];
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } }), W = await ctx.newPage();
  W.on('pageerror', e => errs.push('owner: ' + e.message));
  W.on('dialog', d => (d.type() === 'prompt' ? d.accept('Lý do kiểm thử') : d.accept()));
  await W.goto(APP); await W.evaluate(srv => localStorage.setItem('qlxd-sb', JSON.stringify({ url: srv, key: 'k'.repeat(40) })), SRV); await W.reload();
  await W.click('text=Xem thử dữ liệu mẫu');
  await W.click('#nav >> text=Cài đặt'); await W.waitForTimeout(300);
  await W.fill('#sbEmail', 'chu@test.vn'); await W.fill('#sbPass', 'matkhau123'); await W.click('#sbLogin button[type=submit]'); await W.waitForSelector('#syncChip.ok', { timeout: 15000 });
  // Cờ mặc định tắt: tab vẫn là "Chi phí" kiểu cũ
  await W.click('#nav >> text=Chi phí'); await W.waitForTimeout(200);
  const oldTotals = await W.textContent('#main .stats');
  ok(!(await W.$('.fin-tabs')) && await W.evaluate(() => !hnaxOn('enableCostControl')), 'cờ Tài chính mặc định TẮT: màn hình Chi phí cũ giữ nguyên');
  // 3 công trình DEMO (tách biệt dữ liệu thật: chỉ trên máy chủ giả lập)
  const ids = await W.evaluate(() => {
    const mk = (name, ct) => { const id = uid(); S.projects.unshift({ id, name: '[DEMO] ' + name, client: 'Khách DEMO', address: 'DEMO', status: 'active', start: today(), contract: 0, budget: 0, note: 'DEMO' }); return id; };
    const r = { L: mk('Cải tạo – khoán nhân công', 'LABOR_ONLY'), R: mk('Nhà phố – phần thô', 'ROUGH_CONSTRUCTION'), T: mk('Nhà phố – trọn gói', 'TURNKEY') };
    save(); render(); return r;
  });
  await W.click('#nav >> text=Cài đặt'); await W.click('#hnaxCard summary').catch(() => {});
  if (!(await W.isVisible('[data-id=enableCostControl]'))) await W.click('#hnaxCard summary');
  await W.click('[data-act=hnaxFlag][data-id=enableCostControl]'); await W.waitForTimeout(300);
  ok(await W.isVisible('#nav >> text=Tài chính'), 'bật cờ → menu "Tài chính" (thay chỗ Chi phí, không thêm màn hình nhập trùng)');
  await W.click('#nav >> text=Tài chính'); await W.waitForSelector('.fin-tabs');
  ok(await W.locator('.fin-tabs .chip').count() === 7 && await W.isVisible('.fin-env'), 'có 7 chức năng (thêm Đề nghị, Báo cáo) + nhãn môi trường thử nghiệm');
  // Thiết lập hợp đồng cho từng công trình qua giao diện
  const setup = async (pid, ct, A, target, bud) => {
    await W.selectOption('#pfilter', pid); await W.click('[data-act=finTab][data-id=ov]'); await W.click('[data-act=finSetup]');
    await W.selectOption('#fsCt', ct); await W.fill('#fsA', String(A)); await W.fill('#fsT', String(target));
    for (const [k, v] of Object.entries(bud || {})) await W.fill('#fsB' + k, String(v));
    await W.click('footer >> text=Lưu'); await W.waitForSelector('#overlay', { state: 'hidden' });
  };
  await setup(ids.L, 'LABOR_ONLY', 300 * TR, 15, { VL: 20 * TR, NC: 180 * TR, MTC: 20 * TR, CPC: 20 * TR });
  await setup(ids.R, 'ROUGH_CONSTRUCTION', 1000 * TR, 20, { VL: 450 * TR, NC: 250 * TR, MTC: 50 * TR, CPC: 50 * TR });
  await setup(ids.T, 'TURNKEY', 2000 * TR, 18);
  const ct = await W.evaluate(i => [proj(i.L).fin.ctype, proj(i.R).fin.ctype, proj(i.T).fin.ctype, proj(i.L).fin.revs.length], ids);
  ok(ct.join() === 'LABOR_ONLY,ROUGH_CONSTRUCTION,TURNKEY,1', 'ba loại hợp đồng lưu đúng; ngân sách gốc được ghi lịch sử');
  ok(await W.evaluate(() => S.projects.filter(p => !/DEMO/.test(p.name)).every(p => !(p.fin && p.fin.ctype))), 'công trình cũ giữ "chưa phân loại", không tự gán');
  const calc = pid => W.evaluate(p => { const r = finCalc(p); return { A: r.A, C: r.C, D: r.D, E: r.E, F: r.F, G: r.G, H: r.H, I: r.I, J: r.J, K: r.K, L: r.L, M: r.M, O: r.O, AP: r.AP, cashOut: r.cashOut, Gg: r.Gg, owner: r.owner }; }, pid);
  // Ghi chi phí qua form
  const cost = async (o) => {
    await W.selectOption('#pfilter', o.pid); await W.click('[data-act=finTab][data-id=log]'); await W.click('.btns >> text=+ Ghi chi phí');
    await W.fill('#fcA', String(o.amount)); await W.click(`#fcG [data-g=${o.g}]`); await W.fill('#fcD', o.desc); await W.fill('#fcV', o.vendor || '');
    if (o.payer) await W.selectOption('#fcPy', o.payer);
    if (o.st) { if (!(await W.isVisible('#fcSt'))) await W.click('.fin-more summary'); await W.selectOption('#fcSt', o.st); }
    if (o.pm && o.payer !== 'owner' && o.st !== 'order') { await W.click(`#fcPm [data-pm=${o.pm}]`); if (o.pm === 'part') await W.fill('#fcPaid', String(o.paid)); }
    if (o.qty) { if (!(await W.isVisible('#fcQ'))) await W.click('.fin-more summary'); await W.fill('#fcQ', String(o.qty)); await W.fill('#fcU', o.unit); }
    await W.click('footer >> text=Lưu'); await W.waitForSelector('#overlay', { state: 'hidden' });
    return W.evaluate(() => S.costs.filter(c => c.type === 'chi').sort((a, b) => (b.at || '').localeCompare(a.at || ''))[0].id);
  };
  // TEST 01: khoán NC, CĐT cấp 50tr vật tư
  const c0 = await calc(ids.L);
  await cost({ pid: ids.L, amount: 50 * TR, g: 'VL', desc: 'Xi măng, thép do bệnh viện cấp', payer: 'owner', qty: 200, unit: 'bao' });
  const c1 = await calc(ids.L);
  ok(c1.G === c0.G && c1.owner.n === 1 && c1.owner.v === 50 * TR && c1.AP === 0, 'TEST 01: vật tư CĐT cấp 50tr → theo dõi số lượng, giá vốn KHÔNG tăng, không tạo công nợ phải trả');
  // TEST 02: NC 10tr xác nhận, trả 4tr
  const n10 = await cost({ pid: ids.L, amount: 10 * TR, g: 'NC', desc: 'Lương tuần 1', vendor: 'Tổ anh Ba', pm: 'part', paid: 4 * TR });
  const c2 = await calc(ids.L);
  ok(c2.G === 10 * TR && c2.cashOut === 4 * TR && c2.AP === 6 * TR, `TEST 02: chi phí 10tr, thực chi 4tr, còn phải trả 6tr (G=${c2.G / TR}, chi=${c2.cashOut / TR}, nợ=${c2.AP / TR})`);
  // TEST 03: trả tiếp 6tr qua "Thu chi & công nợ"
  await W.click('[data-act=finTab][data-id=cash]'); await W.click(`[data-act=finPay][data-id="|c:${n10}"]`);
  ok(await W.inputValue('#fpA') === '6.000.000', 'mở "Trả" từ khoản nợ: tự điền số còn nợ 6tr');
  await W.click('footer >> text=Lưu'); await W.waitForSelector('#overlay', { state: 'hidden' });
  const c3 = await calc(ids.L);
  ok(c3.G === 10 * TR && c3.AP === 0 && c3.cashOut === 10 * TR, 'TEST 03: trả thêm 6tr → chi phí vẫn 10tr, công nợ 0 (thanh toán không thành chi phí mới)');
  // TEST 04: CĐT tạm ứng 100tr (phần thô)
  await W.selectOption('#pfilter', ids.R); await W.click('[data-act=finTab][data-id=cash]'); await W.click('.btns >> text=+ Thu tiền chủ đầu tư');
  await W.fill('#frA', String(100 * TR)); await W.fill('#frN', 'Tạm ứng khi ký hợp đồng'); await W.click('footer >> text=Lưu'); await W.waitForSelector('#overlay', { state: 'hidden' });
  const c4 = await calc(ids.R);
  ok(c4.E === 100 * TR && c4.D === null, 'TEST 04: tạm ứng 100tr → tiền thực thu +100tr, doanh thu nghiệm thu KHÔNG tăng (chưa có nghiệm thu → chưa đủ dữ liệu)');
  // TEST 05: đặt 30tr → nhận → dùng → thanh toán
  const o30 = await cost({ pid: ids.R, amount: 30 * TR, g: 'VL', desc: 'Thép Pomina D10–D16', vendor: 'Cửa hàng VLXD Minh Phát', st: 'order' });
  const a = await calc(ids.R);
  await W.click(`[data-act=finCost][data-id="${o30}"]`); await W.selectOption('#fcSt', 'stock'); await W.click('#fcPm [data-pm=none]'); await W.click('footer >> text=Lưu'); await W.waitForSelector('#overlay', { state: 'hidden' });
  const b5 = await calc(ids.R);
  await W.click(`[data-act=finCost][data-id="${o30}"]`); await W.selectOption('#fcSt', 'used'); await W.click('footer >> text=Lưu'); await W.waitForSelector('#overlay', { state: 'hidden' });
  const c5 = await calc(ids.R);
  await W.click('[data-act=finTab][data-id=cash]'); await W.click(`[data-act=finPay][data-id="|c:${o30}"]`); await W.click('footer >> text=Lưu'); await W.waitForSelector('#overlay', { state: 'hidden' });
  const d5 = await calc(ids.R);
  ok(a.G === 0 && a.H === 30 * TR && a.AP === 0, 'TEST 05a: đặt hàng 30tr = cam kết, chưa là chi phí, chưa nợ');
  ok(b5.G === 0 && b5.H === 30 * TR && b5.AP === 30 * TR, 'TEST 05b: nhận hàng chưa dùng = tồn (cam kết) + phát sinh nợ nhà cung cấp');
  ok(c5.G === 30 * TR && c5.H === 0, 'TEST 05c: đã dùng → chi phí 30tr, hết cam kết');
  ok(d5.G === 30 * TR && d5.AP === 0 && d5.cashOut === 30 * TR, `TEST 05: tổng chi phí chỉ 30tr sau cả 4 bước (không 60 / 90tr); đã trả 30tr`);
  ok(await W.evaluate(id => S.costs.filter(c => c.type === 'chi' && /Pomina/.test(c.desc)).length === 1 && (S.costs.find(c => c.id === id).hist || []).length >= 2, o30), '1 phiếu duy nhất đi qua các bước, có lịch sử chỉnh sửa');
  // TEST 06: khoán tổ đội 100tr, nghiệm thu 40tr, tạm ứng 10tr
  await W.click('[data-act=finTab][data-id=team]'); await W.click('[data-act=attSeg][data-id=sub]'); await W.click('.btns >> text=+ Giao khoán tổ đội');
  await W.fill('#fsTeam', 'Tổ xây anh Tư'); await W.fill('#fsW', 'Xây tô tầng trệt – lầu 1'); await W.fill('#fsV', String(100 * TR)); await W.click('footer >> text=Lưu'); await W.waitForSelector('#overlay', { state: 'hidden' });
  const sid = await W.evaluate(() => S.costs.find(c => c.type === 'sub').id);
  await W.click(`[data-act=finPay][data-id="|s:${sid}"]`); await W.fill('#fpA', String(10 * TR)); await W.click('footer >> text=Lưu'); await W.waitForSelector('#overlay', { state: 'hidden' });
  const e6a = await calc(ids.R);
  await W.click(`[data-act=finAcc][data-id="${sid}"]`); await W.fill('#faA', String(40 * TR)); await W.click('footer >> text=Ghi nghiệm thu'); await W.waitForSelector('#overlay', { state: 'hidden' });
  const e6 = await calc(ids.R), sub = await W.evaluate(id => { const s = S.costs.find(c => c.id === id), paid = finAllocs('').get('s:' + id) || 0; return { acc: subAcc(s), paid, left: subAcc(s) - paid, rest: s.value - subAcc(s) }; }, sid);
  ok(e6a.G === 30 * TR, 'tạm ứng tổ đội 10tr trước nghiệm thu: chưa tính là chi phí');
  ok(e6.G - d5.G === 40 * TR && sub.paid === 10 * TR && sub.left === 30 * TR && sub.rest === 60 * TR && e6.cashOut - d5.cashOut === 10 * TR, 'TEST 06: chi phí thực tế 40tr, thực chi 10tr, phải trả 30tr, khoán chưa hoàn thành 60tr');
  ok(/Còn phải trả\s*30\.000\.000/.test(await W.textContent('.fin-grid')), 'màn hình Tổ đội hiện đúng còn phải trả 30tr');
  // TEST 07: trọn gói — doanh thu 1 tỷ, đã phát sinh 300tr, còn 500tr (trong đó 100tr cam kết)
  await setup(ids.T, 'TURNKEY', 1000 * TR, 18);
  await W.evaluate(pid => { S.costs.push({ id: uid(), projectId: pid, date: today(), type: 'chi', grp: 'VL', cat: 'Vật tư', amount: 300e6, desc: 'Chi phí đã phát sinh (DEMO)', fin: 1, at: new Date().toISOString() }, { id: uid(), projectId: pid, date: today(), type: 'chi', grp: 'VL', cat: 'Vật tư', amount: 100e6, desc: 'Đơn hàng gạch ốp (DEMO)', st: 'order', paidNow: 0, fin: 1, at: new Date().toISOString() }); save(); render(); }, ids.T);
  const t11 = await calc(ids.T);
  await W.selectOption('#pfilter', ids.T); await W.click('[data-act=finTab][data-id=ov]');
  const ovTxt = await W.textContent('.fin-ind');
  ok(t11.I === null && t11.K === null && /K\. Lợi nhuận dự báo[^]*chưa đủ dữ liệu/.test(ovTxt), 'TEST 11: chưa nhập chi phí còn lại → lợi nhuận "chưa đủ dữ liệu" (không mặc định còn lại = 0)');
  await W.click('.btns >> text=Cập nhật chi phí còn lại');
  await W.fill('#fcVL', String(400 * TR)); await W.fill('#fcNC', String(80 * TR)); await W.fill('#fcMTC', String(10 * TR)); await W.fill('#fcCPC', String(10 * TR));
  await W.click('footer >> text=Lưu dự báo'); await W.waitForSelector('#overlay', { state: 'hidden' });
  const t7 = await calc(ids.T);
  ok(t7.G === 300 * TR && t7.H === 100 * TR && t7.I === 500 * TR && t7.J === 800 * TR && t7.K === 200 * TR && Math.abs(t7.L - 20) < 1e-9, `TEST 07: tổng chi phí dự báo 800tr, lợi nhuận 200tr, biên 20% (cam kết 100tr không cộng lần 2)`);
  ok(t7.M === null, 'TEST 11b: chưa có doanh thu nghiệm thu → giá vốn tương ứng / lãi gộp đã thực hiện "chưa đủ dữ liệu"');
  ok(/cập nhật \d\d\/\d\d\/\d{4}/.test(await W.textContent('.fin-ind')), 'hiển thị thời điểm cập nhật dự báo gần nhất');
  // Cảnh báo + dashboard
  await W.evaluate(pid => { const p = proj(pid); p.fin.bud = { VL: 200e6, NC: 50e6, MTC: 10e6, CPC: 10e6 }; save(); render(); }, ids.T);
  const wt = await W.evaluate(pid => finCalc(pid).warn.map(w => w.lv + ':' + w.text), ids.T);
  ok(wt.some(w => /^red:.*vượt ngân sách/.test(w)), 'cảnh báo đỏ: thực tế + cam kết vượt ngân sách');
  await W.selectOption('#pfilter', ''); await W.click('[data-act=finTab][data-id=ov]');
  ok(/\[DEMO\] Nhà phố – trọn gói/.test(await W.textContent('.fin-card >> nth=0')), 'tổng quan công ty: công trình cảnh báo đỏ lên đầu');
  await W.click('.fin-card >> nth=0 >> .fin-w'); await W.waitForTimeout(200);
  ok(await W.evaluate(pid => S.ui.pid === pid, ids.T), 'bấm cảnh báo → mở đúng công trình / dữ liệu gây cảnh báo');
  await W.screenshot({ path: SP + '/t36-ov.png', fullPage: true });
  // Nhập trùng: cảnh báo, không tự xóa
  await W.evaluate(pid => { for (let i = 0; i < 2; i++) S.costs.push({ id: uid(), projectId: pid, date: today(), type: 'chi', grp: 'CPC', cat: 'Khác', amount: 500000, vendor: 'Điện lực', desc: 'Tiền điện', fin: 1, at: new Date().toISOString() }); save(); render(); }, ids.R);
  ok(await W.evaluate(pid => finCalc(pid).warn.some(w => /nhập trùng/.test(w.text)) && S.costs.filter(c => c.desc === 'Tiền điện').length === 2, ids.R), 'cảnh báo khoản có thể nhập trùng, không tự xóa');
  // Hủy phiếu đã xác nhận: không xóa cứng
  await W.selectOption('#pfilter', ids.R); await W.click('[data-act=finTab][data-id=log]');
  const g0 = (await calc(ids.R)).G;
  await W.click('.card:has-text("Tiền điện") >> nth=0'); await W.click('footer >> text=Hủy phiếu'); await W.waitForSelector('#overlay', { state: 'hidden' });
  ok(await W.evaluate(() => S.costs.filter(c => c.desc === 'Tiền điện').length === 2 && S.costs.some(c => c.desc === 'Tiền điện' && c.void && c.void.reason)) && (await calc(ids.R)).G === g0 - 500000, 'hủy phiếu đã xác nhận: giữ bản ghi + lý do, không còn tính chi phí');
  // Nháp không tính
  await W.click('.btns >> text=+ Ghi chi phí'); await W.fill('#fcA', '777000'); await W.fill('#fcD', 'Nháp cát'); await W.check('#fcDr'); await W.click('footer >> text=Lưu'); await W.waitForSelector('#overlay', { state: 'hidden' });
  ok((await calc(ids.R)).G === g0 - 500000, 'phiếu nháp chưa tính vào chi phí');
  // Màn hình cũ khi tắt cờ: không đếm trả nợ / khoán / nháp / CĐT cấp
  await W.click('#nav >> text=Cài đặt'); if (!(await W.isVisible('[data-id=enableCostControl]'))) await W.click('#hnaxCard summary');
  await W.click('[data-act=hnaxFlag][data-id=enableCostControl]'); await W.waitForTimeout(200);
  await W.click('#nav >> text=Chi phí'); await W.selectOption('#pfilter', ids.L);
  ok(/Tổng chi\s*10 tr/.test(await W.textContent('#main .stats')) && !(await W.$('.fin-tabs')), 'tắt cờ: màn hình cũ quay lại, tổng chi công trình khoán = 10tr (không cộng 50tr CĐT cấp, không cộng lần trả 6tr)');
  await W.click('#nav >> text=Cài đặt'); if (!(await W.isVisible('[data-id=enableCostControl]'))) await W.click('#hnaxCard summary');
  await W.click('[data-act=hnaxFlag][data-id=enableCostControl]'); await W.waitForTimeout(200);
  // TEST 09: tải lại + thiết bị thứ 2
  await W.waitForFunction(() => document.querySelector('#syncChip') && /ok/.test(document.querySelector('#syncChip').className), null, { timeout: 15000 });
  await W.waitForTimeout(2500);
  const nLocal = await W.evaluate(() => S.costs.length);
  await W.reload(); await W.waitForSelector('#syncChip.ok', { timeout: 15000 }); await W.waitForTimeout(1500);
  const nReload = await W.evaluate(() => S.costs.length);
  const W2 = await (await b.newContext({ viewport: { width: 1280, height: 900 } })).newPage(); W2.on('pageerror', e => errs.push('máy 2: ' + e.message));
  await W2.goto(APP); await W2.evaluate(srv => localStorage.setItem('qlxd-sb', JSON.stringify({ url: srv, key: 'k'.repeat(40) })), SRV); await W2.reload();
  await W2.click('#nav >> text=Cài đặt'); await W2.fill('#sbEmail', 'chu@test.vn'); await W2.fill('#sbPass', 'matkhau123'); await W2.click('#sbLogin button[type=submit]'); await W2.waitForSelector('#syncChip.ok', { timeout: 15000 });
  await W2.waitForFunction(n => S.costs.length >= n, nLocal, { timeout: 15000 });
  await W2.waitForTimeout(2000);
  const two = await W2.evaluate(p => ({ n: S.costs.length, ids: new Set(S.costs.map(c => c.id)).size, K: hnaxOn('enableCostControl') && finCalc(p).K }), ids.T);
  ok(nReload === nLocal && two.n === nLocal && two.ids === nLocal && two.K === 200 * TR, `TEST 09: tải lại + máy thứ 2: ${two.n} bản ghi, không trùng, số liệu khớp (lợi nhuận dự báo 200tr)`);
  // Máy 2 sửa, máy 1 nhận — không nhân bản
  await W2.evaluate(() => { const c = S.costs.find(x => /Lương tuần 1/.test(x.desc || '')); c.note = 'sửa từ máy 2'; save(); });
  await W2.waitForTimeout(2500); await W.evaluate(() => Sync.checkNow());
  await W.waitForFunction(() => (S.costs.find(x => /Lương tuần 1/.test(x.desc || '')) || {}).note === 'sửa từ máy 2', null, { timeout: 20000 });
  ok(await W.evaluate(() => S.costs.filter(x => /Lương tuần 1/.test(x.desc || '')).length === 1), 'sửa trên máy 2 → máy 1 cập nhật đúng bản ghi, không sinh bản sao');
  // TEST 08: khách / đội thợ / gọi API trực tiếp
  await W.evaluate(async pid => { await Share.enable(pid); }, ids.R);
  const sl = await W.evaluate(pid => shareLink(proj(pid)), ids.R), tok = /#([a-z0-9]+)/.exec(sl)[1];
  const snap = await (await fetch(`${SRV}/storage/v1/object/public/share/${tok}/data.json`)).text();
  ok(!/"fin"|Pomina|Tổ xây anh Tư|Minh Phát|Lương tuần|budget|"costs"|cashOut|30000000|100000000/.test(snap), 'TEST 08a: dữ liệu link chủ nhà không có ngân sách, chi phí, tổ đội, nhà cung cấp, lương');
  const anon = await fetch(`${SRV}/rest/v1/records?select=*`, { headers: { apikey: 'k'.repeat(40) } });
  const anonRows = anon.ok ? await anon.json() : [];
  ok(!anonRows.length, `TEST 08b: gọi thẳng API không đăng nhập → không đọc được bản ghi nào (HTTP ${anon.status}, ${anonRows.length} dòng)`);
  // Đổi URL: thử mã link khác / đường dẫn khác
  const guess = await fetch(`${SRV}/storage/v1/object/public/share/${tok}/../files/x`);
  ok(guess.status !== 200 || !/fin|Pomina/.test(await guess.text()), 'TEST 08c: đổi URL không lấy được dữ liệu nội bộ');
  // Đội thợ được giao công trình: không nhận bản ghi chi phí
  const K40 = 'k'.repeat(40), tokOf = async (email) => (await (await fetch(`${SRV}/auth/v1/token?grant_type=password`, { method: 'POST', headers: { apikey: K40, 'content-type': 'application/json' }, body: JSON.stringify({ email, password: 'matkhau123' }) })).json()).access_token;
  const own = await tokOf('chu@test.vn');
  await fetch(`${SRV}/rest/v1/members`, { method: 'POST', headers: { apikey: K40, authorization: 'Bearer ' + own, 'content-type': 'application/json' }, body: JSON.stringify({ email: 'gs@test.vn', role: 'supervisor', projects: [ids.R] }) });
  await fetch(`${SRV}/auth/v1/signup`, { method: 'POST', headers: { apikey: K40, 'content-type': 'application/json' }, body: JSON.stringify({ email: 'gs@test.vn', password: 'matkhau123' }) });
  const gs = await tokOf('gs@test.vn');
  const crew = await (await fetch(`${SRV}/rest/v1/records?select=id,kind,data`, { headers: { apikey: K40, authorization: 'Bearer ' + gs } })).json();
  const crewP = await (await fetch(`${SRV}/rest/v1/crew_projects_v?select=id,kind,data`, { headers: { apikey: K40, authorization: 'Bearer ' + gs } })).json();
  const ownAll = await (await fetch(`${SRV}/rest/v1/records?select=id,kind,data`, { headers: { apikey: K40, authorization: 'Bearer ' + own } })).json();
  ok(gs && ownAll.some(r => r.kind === 'costs') && !crew.some(r => r.kind === 'costs') && !crewP.some(r => r.data && r.data.fin) && crewP.some(r => r.id === ids.R),
    `TEST 08d: giám sát được giao công trình gọi API trực tiếp → thấy công trình được giao (bản rút gọn) nhưng 0 bản ghi chi phí, không có p.fin`);
  // Ảnh chứng từ: lưu vào Hồ sơ "Chứng từ chi phí", liên kết phiếu
  await W.click('#nav >> text=Tài chính'); await W.selectOption('#pfilter', ids.R); await W.click('[data-act=finTab][data-id=log]'); await W.click('.btns >> text=+ Ghi chi phí');
  await W.fill('#fcA', '1250000'); await W.fill('#fcD', 'Cát xây 5 m³'); await W.fill('#fcV', 'Bãi cát Hòa Thành');
  const [fc] = await Promise.all([W.waitForEvent('filechooser'), W.click('#fcPh')]); await fc.setFiles(`${SP}/pf-GF_01.jpg`);
  await W.waitForFunction(() => /tệp mới/.test(document.querySelector('#fcPhN').textContent));
  await W.click('footer >> text=Lưu'); await W.waitForSelector('#overlay', { state: 'hidden' });
  ok(await W.evaluate(() => { const c = S.costs.find(x => x.desc === 'Cát xây 5 m³'), d = S.docs.find(x => x.id === c.docId); return d && d.type === 'Chứng từ chi phí' && d.costId === c.id && d.files.length === 1; }), 'ảnh chứng từ lưu vào Hồ sơ "Chứng từ chi phí", liên kết với phiếu (đồng bộ như hồ sơ)');
  // Excel đối chiếu
  const [dl] = await Promise.all([W.waitForEvent('download'), W.click('text=⬇ Excel đối chiếu')]);
  ok(/doi-chieu-chi-phi-.*\.xlsx$/.test(dl.suggestedFilename()), 'xuất Excel bảng đối chiếu chi phí cho kế toán');
  // Điện thoại: nhập 1 khoản chi nhanh
  const P = await (await b.newContext({ ...devices['iPhone 14'] })).newPage(); P.on('pageerror', e => errs.push('iphone: ' + e.message));
  await P.goto(APP); await P.evaluate(srv => localStorage.setItem('qlxd-sb', JSON.stringify({ url: srv, key: 'k'.repeat(40) })), SRV); await P.reload();
  await P.click('#nav >> text=Cài đặt').catch(() => {});
  await P.fill('#sbEmail', 'chu@test.vn'); await P.fill('#sbPass', 'matkhau123'); await P.click('#sbLogin button[type=submit]'); await P.waitForSelector('#syncChip.ok', { timeout: 15000 });
  await P.waitForFunction(() => hnaxOn('enableCostControl'), null, { timeout: 15000 });
  await P.evaluate(() => { S.ui.tab = 'costs'; S.ui.ftab = 'log'; render(); });
  const t0 = Date.now();
  await P.click('#fab'); await P.fill('#fcA', '450000'); await P.click('#fcG [data-g=CPC]'); await P.fill('#fcD', 'Nước uống công nhân'); await P.click('footer >> text=Lưu'); await P.waitForSelector('#overlay', { state: 'hidden' });
  ok(await P.evaluate(() => S.costs.some(c => c.desc === 'Nước uống công nhân' && c.grp === 'CPC' && c.amount === 450000)), `iPhone: nút + → nhập 1 khoản chi tối thiểu (số tiền, nhóm, nội dung) — ${(Date.now() - t0) / 1000}s thao tác tự động`);
  await P.evaluate(() => { S.ui.ftab = 'ov'; S.ui.pid = ''; render(); }); await P.screenshot({ path: SP + '/t36-iphone.png', fullPage: true });
  await P.evaluate(() => { finCost(); }); await P.waitForTimeout(300); await P.screenshot({ path: SP + '/t36-iphone-form.png' });
  console.log('ERRORS:', errs); await b.close();
})().catch(e => { console.error(e); process.exit(1); });
