// HN COST CONTROL 2.5–2.7 + GĐ 3 (mock: ATTEND=1 FIELD=1 = đã chạy attend.sql + fieldops.sql)
const { chromium, devices } = require('playwright');
const SP = process.argv[2], APP = 'http://localhost:8765/index.html', SRV = 'http://localhost:8766', K40 = 'k'.repeat(40), TR = 1e6;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
const sync = async (...ps) => { for (const P of ps) { await P.evaluate(() => Sync.checkNow()); await P.waitForTimeout(1300); } };
const hidden = P => P.waitForSelector('#overlay', { state: 'hidden' });
const tok = async e => (await (await fetch(`${SRV}/auth/v1/token?grant_type=password`, { method: 'POST', headers: { apikey: K40, 'content-type': 'application/json' }, body: JSON.stringify({ email: e, password: 'matkhau123' }) })).json()).access_token;
const api = (t, path, opt = {}) => fetch(`${SRV}${path}`, { ...opt, headers: { apikey: K40, authorization: 'Bearer ' + t, 'content-type': 'application/json', prefer: 'resolution=merge-duplicates', ...(opt.headers || {}) } });
(async () => {
  const b = await chromium.launch(), errs = [];
  const mk = async (dev) => { const P = await (await b.newContext(dev || { viewport: { width: 1280, height: 900 }, acceptDownloads: true })).newPage(); P.on('dialog', d => d.accept(d.type() === 'prompt' ? (d.message().includes('hoàn lại') ? '' : 'Lý do kiểm thử') : undefined)); return P; };
  const login = async (P, email, sample) => { await P.goto(APP); await P.evaluate(srv => localStorage.setItem('qlxd-sb', JSON.stringify({ url: srv, key: 'k'.repeat(40) })), SRV); await P.reload(); if (sample) await P.click('text=Xem thử dữ liệu mẫu'); await P.click('#nav >> text=Cài đặt'); await P.fill('#sbEmail', email); await P.fill('#sbPass', 'matkhau123'); await P.click('#sbLogin button[type=submit]'); await P.waitForSelector('#syncChip.ok', { timeout: 15000 }); };
  const W = await mk(); W.on('pageerror', e => errs.push('owner: ' + e.message));
  await login(W, 'chu@test.vn', true);
  const P = await W.evaluate(() => { const a = uid(), b2 = uid(); S.projects.unshift({ id: a, name: '[DEMO] Nhà phố – vật tư', status: 'active', start: today(), contract: 1e9, budget: 0, client: 'DEMO' }, { id: b2, name: '[DEMO] Công trình nhận điều chuyển', status: 'active', start: today(), contract: 5e8, budget: 0, client: 'DEMO' }); S.settings.hnax = { ...(S.settings.hnax || {}), enableCostControl: true }; save(); render(); return { a, b: b2 }; });
  // Thiết lập: dán mã công tác từ Excel (Tab), định mức
  await W.click('#nav >> text=Tài chính'); await W.selectOption('#pfilter', P.a); await W.click('[data-act=finTab][data-id=ov]'); await W.click('[data-act=finSetup]');
  await W.selectOption('#fsCt', 'TURNKEY'); await W.fill('#fsT', '15');
  await W.fill('#fsK', 'BT1\tBê tông móng\tVL\t2000000\nXT1\tXây tô\tNC\t50000000\nMTC1\tMáy đào\tMTC\t10000000');
  await W.click('#fsKB'); await W.fill('#fsBCPC', '20000000');
  await W.fill('#fsNm', 'Xi măng | 30 | bao');
  await W.click('footer >> text=Lưu'); await hidden(W);
  const f = await W.evaluate(p => proj(p).fin, P.a);
  ok(f.codes.length === 3 && f.codes[0].code === 'BT1' && f.bud.VL === 2e6 && f.bud.NC === 5e7 && f.norms[0].qty === 30, 'dán ngân sách mã công tác từ Excel → tự cộng ngân sách 4 nhóm; định mức vật tư lưu được');
  // Giám sát
  const own = await tok('chu@test.vn');
  await api(own, '/rest/v1/members', { method: 'POST', body: JSON.stringify({ email: 'gs@test.vn', role: 'supervisor', name: 'GS Hùng', projects: [P.a] }) });
  await fetch(`${SRV}/auth/v1/signup`, { method: 'POST', headers: { apikey: K40, 'content-type': 'application/json' }, body: JSON.stringify({ email: 'gs@test.vn', password: 'matkhau123' }) });
  await sync(W);
  const G = await mk(devices['iPhone 14']); G.on('pageerror', e => errs.push('gs: ' + e.message));
  await login(G, 'gs@test.vn'); await sync(G, G);
  await G.click('#nav >> text=Dự án'); await G.waitForSelector('[data-act=fqNew]', { timeout: 15000 });
  ok(await G.evaluate(() => Sync.fieldOn() && isSup()), 'giám sát: có nút "Đề nghị vật tư", "Chi phí hiện trường" (máy chủ đã chạy fieldops.sql)');
  await G.click(`[data-act=fqNew][data-id="${P.a}|mat"]`);
  await G.fill('#fqI [data-i="0"] [data-k=name]', 'Xi măng Hà Tiên'); await G.fill('#fqI [data-i="0"] [data-k=qty]', '50'); await G.fill('#fqI [data-i="0"] [data-k=unit]', 'bao');
  await G.click('#fqAddI'); await G.fill('#fqI [data-i="1"] [data-k=name]', 'Thép D10'); await G.fill('#fqI [data-i="1"] [data-k=qty]', '200'); await G.fill('#fqI [data-i="1"] [data-k=unit]', 'kg');
  const [fc] = await Promise.all([G.waitForEvent('filechooser'), G.click('#fqPhB')]); await fc.setFiles(`${SP}/pf-GF_01.jpg`); await G.waitForSelector('#fqPh img');
  await G.click('footer >> text=Gửi đề nghị'); await hidden(G);
  await G.click(`[data-act=fqNew][data-id="${P.a}|cost"]`); await G.fill('#fqA', '350000'); await G.fill('#fqD', 'Mua đinh, kẽm buộc'); await G.check('#fqAdv'); await G.click('footer >> text=Gửi đề nghị'); await hidden(G);
  await sync(G, W, W);
  const c0 = await W.evaluate(p => ({ n: S.freq.filter(x => x.status === 'req').length, G: finCalc(p).G, H: finCalc(p).H, w: finCalc(p).warn.some(w => /đề nghị/.test(w.text)), ph: S.freq.find(x => x.kind === 'mat').photos.length }), P.a);
  ok(c0.n === 2 && c0.G === 0 && c0.H === 0 && c0.w && c0.ph === 1, 'chủ thầu nhận 2 đề nghị (kèm ảnh) — CHƯA là chi phí / cam kết; cảnh báo chờ duyệt');
  // Tạm ứng công trường 2tr
  await W.click('[data-act=finTab][data-id=cash]'); await W.click('[data-act=finAdv]'); await W.fill('#adA', '2000000'); await W.fill('#adW', 'GS Hùng'); await W.click('footer >> text=Lưu'); await hidden(W);
  const c1 = await W.evaluate(p => ({ G: finCalc(p).G, co: finCalc(p).cashOut }), P.a);
  ok(c1.G === 0 && c1.co === 2 * TR, 'tạm ứng công trường 2tr: tiền chi +2tr, chi phí vẫn 0');
  // Duyệt vật tư → nhận hàng (tồn)
  await W.click('[data-act=finTab][data-id=req]');
  await W.click('.card:has-text("Đề nghị vật tư") >> [data-act=fqOk]'); await W.fill('#foV', 'VLXD Minh Phát'); await W.selectOption('#foSt', 'stock');
  await W.fill('[data-k="0"]', '95000'); await W.fill('[data-k="1"]', '18000'); await W.click('footer >> text=Duyệt'); await hidden(W);
  const c2 = await W.evaluate(p => ({ G: finCalc(p).G, H: finCalc(p).H, AP: finCalc(p).AP }), P.a);
  ok(c2.G === 0 && c2.H === 8.35 * TR && c2.AP === 8.35 * TR, 'duyệt vật tư (đã nhận, chưa dùng): cam kết 8,35tr (50 bao × 95k + 200 kg × 18k), nợ NCC 8,35tr, chi phí 0');
  // Duyệt chi phí hiện trường trừ tạm ứng
  await W.click('.card:has-text("Chi phí hiện trường") >> [data-act=fqOk]');
  ok(/tạm ứng của GS Hùng/.test(await W.textContent('#foP')), 'duyệt chi phí hiện trường: gợi ý trừ vào tạm ứng của giám sát');
  await W.click('footer >> text=Duyệt'); await hidden(W);
  const c3 = await W.evaluate(p => ({ G: finCalc(p).G, co: finCalc(p).cashOut, left: finAdvOpen(p)[0].left }), P.a);
  ok(c3.G === 350000 && c3.co === 2 * TR && c3.left === 1.65 * TR, 'chi phí hiện trường 350k ghi vào chi phí, trả bằng tạm ứng (không tính tiền chi 2 lần); tạm ứng còn 1,65tr');
  // Vật tư: dùng một phần / điều chuyển / trả hàng / hao hụt
  const xm = await W.evaluate(() => S.costs.find(c => c.desc === 'Xi măng Hà Tiên').id);
  const op = async (o, q, to) => { await W.evaluate(([id, o]) => finMatOp(id, o), [xm, o]); await W.fill('#fmQ', String(q)); if (to) await W.selectOption('#fmP', to); await W.click('footer >> text=Lưu'); await hidden(W); };
  await op('use', 30); await op('xfer', 5, P.b); await op('ret', 5); await op('loss', 2);
  const c4 = await W.evaluate(([a, b]) => { const r = finCalc(a), r2 = finCalc(b), all = S.costs.filter(c => /Xi măng Hà Tiên/.test(c.desc || '')); return { G: r.G, H: r.H, H2: r2.H, qty: all.reduce((t, c) => t + (+c.qty || 0), 0), amt: all.reduce((t, c) => t + c.amount, 0), AP: r.AP, AP2: r2.AP, norm: r.warn.some(w => /Xi măng.*vượt định mức/.test(w.text)) }; }, [P.a, P.b]);
  ok(c4.G === 350000 + 32 * 95000 && c4.H === 8 * 95000 + 3.6 * TR && c4.H2 === 5 * 95000, `xi măng 50 bao: dùng 30 + hao hụt 2 → chi phí; còn 8 bao tồn; điều chuyển 5 bao sang công trình khác; trả 5 bao (G ${c4.G / TR}tr, H ${c4.H / TR}tr)`);
  ok(c4.qty === 45 && c4.amt === 45 * 95000 && c4.AP + c4.AP2 === 8.35 * TR - 5 * 95000, 'tổng không cộng trùng: còn 45 bao = 4.275.000 ₫ trên các phiếu; công nợ NCC giảm đúng phần trả hàng');
  ok(c4.norm, 'cảnh báo đỏ: xi măng đã dùng 32 bao vượt định mức 30 bao');
  await W.evaluate(id => { const c = S.costs.find(x => x.splitOf === id && x.st === 'used' && !x.loss); c.code = 'BT1'; save(); render(); }, xm);
  ok(await W.evaluate(p => finCalc(p).warn.some(w => /Mã BT1.*vượt ngân sách/.test(w.text)), P.a), 'cảnh báo theo mã công tác (mức 2): BT1 2,85tr vượt 2tr');
  // Hoàn ứng
  await W.click('[data-act=finTab][data-id=cash]');
  await W.evaluate(() => { window.prompt = () => '1.650.000'; });
  await W.click('[data-act=finAdvBack]'); await W.waitForTimeout(300);
  const c5 = await W.evaluate(p => ({ left: finAdvOpen(p)[0].left, co: finCalc(p).cashOut }), P.a);
  ok(c5.left === 0 && c5.co === 2 * TR - 1.65 * TR, 'giám sát hoàn ứng 1,65tr → tạm ứng quyết toán xong; tiền chi ròng 350k');
  await W.evaluate(p => { S.costs.push({ id: uid(), projectId: p, date: '2026-10-01', type: 'pay', adv: 'site', amount: 5e6, party: 'Chỉ huy Tài', allocs: [], back: [], fin: 1 }); save(); }, P.a);
  ok(await W.evaluate(p => finCalc(p).warn.some(w => /tạm ứng công trường quá \d+ ngày chưa quyết toán/.test(w.text)), P.a), 'cảnh báo tạm ứng công trường lâu chưa quyết toán');
  // Giám sát: thấy kết quả, không sửa được đề nghị đã duyệt
  await sync(W, G, G);
  ok(await G.evaluate(() => S.freq.filter(x => x.status === 'done').length === 2 && !S.costs.length), 'giám sát thấy 2 đề nghị "Đã duyệt"; trên máy giám sát không có phiếu chi nào');
  const gs = await tok('gs@test.vn'), rows = await (await api(gs, '/rest/v1/records?select=id,kind,data')).json();
  const done = rows.find(r => r.kind === 'freq' && r.data.status === 'done');
  ok(!rows.some(r => r.kind === 'costs') && (await api(gs, '/rest/v1/records', { method: 'POST', body: JSON.stringify({ id: done.id, kind: 'freq', data: { ...done.data, status: 'req', amount: 9e9 }, deleted: false }) })).status === 403, 'API trực tiếp: giám sát không đọc được chi phí; sửa đề nghị đã duyệt → 403');
  // 2.7 Đối chiếu: đợt tạm ứng đến hạn chưa thu
  await W.evaluate(p => { proj(p).pay = { value: 1e9, date: '2026-11-01', stages: [{ label: 'Ký hợp đồng – tạm ứng 30%', amount: 3e8, link: 'sign' }, { label: 'Đợt 1 – xong móng', amount: 3e8 }] }; save(); render(); }, P.a);
  await W.click('[data-act=finTab][data-id=ov]');
  ok(/Đối chiếu thanh toán hợp đồng[^]*Tạm ứng \(không tính doanh thu nghiệm thu\)[^]*Đến hạn/.test(await W.textContent('#main')) && await W.evaluate(p => finCalc(p).warn.some(w => /đợt thanh toán đến hạn chưa thu/.test(w.text)) && finCalc(p).D === 0, P.a), '2.7: bảng đối chiếu đợt thanh toán; đợt tạm ứng đến hạn chưa thu → cảnh báo; tạm ứng không tính doanh thu nghiệm thu');
  // Phân bổ chi phí chung
  await W.evaluate(() => { S.costs.push({ id: uid(), projectId: '__co', date: today(), type: 'chi', grp: 'CPC', cat: 'Khác', amount: 10e6, desc: 'Lương văn phòng', fin: 1 }); save(); render(); });
  const k0 = await W.evaluate(p => finCalc(p).Gg.CPC, P.a);
  await W.selectOption('#pfilter', ''); await W.click('[data-act=finTab][data-id=ov]'); await W.click('[data-act=finOh]');
  await W.fill(`[data-p="${P.a}"]`, '6000000'); await W.click('footer >> text=Phân bổ'); await hidden(W);
  const oh = await W.evaluate(p => ({ cpc: finCalc(p).Gg.CPC, tot: finOhTotal(), co: finCalc('__co').G }), P.a);
  ok(oh.cpc - k0 === 6e6 && oh.tot === 6e6 && oh.co === 10e6 && /chi phí chung chưa phân bổ 4 tr/.test(await W.textContent('#main')), 'phân bổ 6tr chi phí chung vào công trình; lợi nhuận toàn công ty chỉ trừ 4tr chưa phân bổ (không trừ trùng)');
  // Số dư quỹ
  await W.click('[data-act=finOpenBal]'); await W.fill('#obD', '2026-01-01'); await W.fill('#obC', '50000000'); await W.fill('#obB', '100000000'); await W.click('footer >> text=Lưu'); await hidden(W);
  const bal = await W.evaluate(() => { const b = finBal(); let cash = 50e6, bank = 100e6; for (const c of S.costs) { if (c.void || c.date < '2026-01-01') continue; const m = c.method === 'bank' ? 'bank' : 'cash', d = c.type === 'thu' ? +c.amount : c.type === 'pay' ? -c.amount + (c.back || []).reduce((t, x) => t + x.amount, 0) : finOwes(c) ? -finPaidNow(c) : 0; if (m === 'bank') bank += d; else cash += d; } return { ok: b.cash === cash && b.bank === bank, b }; });
  ok(bal.ok, `số dư tiền mặt / ngân hàng từ số dư đầu kỳ (tiền mặt ${bal.b.cash.toLocaleString('vi')}, NH ${bal.b.bank.toLocaleString('vi')})`);
  ok(await W.locator('.fin-chart svg .fin-col').count() === 6 && await W.isVisible('.fin-leg'), 'biểu đồ dòng tiền 6 tháng (thu / chi, có chú thích + bảng số liệu)');
  // Báo cáo
  await W.selectOption('#pfilter', P.a); await W.click('[data-act=finTab][data-id=rep]');
  const wr = await W.textContent('#main .card');
  ok(/BÁO CÁO TUẦN/.test(wr) && /Chi phí phát sinh trong tuần/.test(wr) && /Ngân sách còn lại/.test(wr) && /Cảnh báo cần xử lý/.test(wr), 'báo cáo tuần công trình: chi phí tuần theo nhóm, lũy kế, thu chi, công nợ, ngân sách còn lại, lợi nhuận dự báo, cảnh báo');
  await W.evaluate(() => { window.print = () => { window.__printed = document.querySelector('#print').innerHTML.length; }; });
  await W.click('[data-act=finRepPrint][data-id=w]'); await W.waitForFunction(() => window.__printed > 500, null, { timeout: 8000 });
  const [d1] = await Promise.all([W.waitForEvent('download'), W.click('[data-act=finRepXlsx][data-id=w]')]);
  await W.click('[data-act=finRep][data-id=m]');
  const mr = await W.textContent('#main .card');
  ok(/Lợi nhuận dự báo các công trình \(0\/\d+ đủ dữ liệu\)\s*chưa đủ dữ liệu[^]*Lợi nhuận dự báo toàn công ty\s*chưa đủ dữ liệu/.test(mr), 'báo cáo tháng: chưa công trình nào đủ dữ liệu → lợi nhuận "chưa đủ dữ liệu", không ra số');
  ok(/BÁO CÁO THÁNG/.test(mr) && /Hiệu quả theo loại hợp đồng/.test(mr) && /Lương công nhân trong tháng/.test(mr) && /Dòng tiền 6 tháng/.test(mr), 'báo cáo tháng công ty: từng công trình, theo loại hợp đồng, chi phí chung, dòng tiền, công nợ, lương tháng');
  const [d2] = await Promise.all([W.waitForEvent('download'), W.click('[data-act=finRepXlsx][data-id=m]')]);
  ok(/bao-cao-tuan-.*\.xlsx/.test(d1.suggestedFilename()) && /bao-cao-thang-.*\.xlsx/.test(d2.suggestedFilename()), 'in PDF (hộp thoại in) + xuất Excel báo cáo tuần và tháng');
  await W.screenshot({ path: SP + '/t40-month.png', fullPage: true });
  // Kế toán
  await sync(W);
  await api(own, '/rest/v1/members', { method: 'POST', body: JSON.stringify({ email: 'kt@test.vn', role: 'accountant', name: 'KT Lan', projects: [] }) });
  await fetch(`${SRV}/auth/v1/signup`, { method: 'POST', headers: { apikey: K40, 'content-type': 'application/json' }, body: JSON.stringify({ email: 'kt@test.vn', password: 'matkhau123' }) });
  const A = await mk(); A.on('pageerror', e => errs.push('kt: ' + e.message));
  await login(A, 'kt@test.vn'); await sync(A, A);
  const tabs = await A.$$eval('#nav button', bs => bs.map(x => x.textContent.trim().replace(/\d+$/, '')));
  ok(tabs.join('|') === 'Hôm nay|Tài chính|Hồ sơ|Cài đặt' && await A.evaluate(() => isAcct() && S.projects.length > 2 && hnaxOn('enableCostControl')), `kế toán: chỉ Hôm nay / Tài chính / Hồ sơ / Cài đặt, thấy đủ số liệu (${tabs.join(', ')})`);
  await A.click('#nav >> text=Tài chính'); await A.selectOption('#pfilter', P.a); await A.click('[data-act=finTab][data-id=ov]');
  ok(!(await A.$('[data-act=finSetup]')) && !(await A.$('[data-act=finFc]')), 'kế toán không có nút sửa ngân sách / dự báo');
  await A.evaluate(p => finSetup(p), P.a); ok(!(await A.isVisible('#fsCt')), 'gọi thẳng màn sửa ngân sách bằng tài khoản kế toán → bị chặn');
  await A.click('#fab'); await A.fill('#fcA', '1200000'); await A.fill('#fcD', 'Hóa đơn điện công trường T12'); await A.click('#fcG [data-g=CPC]'); await A.click('footer >> text=Lưu'); await hidden(A).catch(() => {});
  await A.evaluate(() => { const p = S.projects.find(x => /vật tư/.test(x.name)); p.fin.bud.VL = 9e9; save(); });
  await sync(A, A, W, W);
  const srv = await (await fetch(SRV + '/__stats')).json();
  ok(srv.rows.some(r => r.kind === 'costs' && r.data && r.data.desc === 'Hóa đơn điện công trường T12') && srv.rows.find(r => r.id === P.a).data.fin.bud.VL === 2e6, 'kế toán nhập chứng từ → lên máy chủ; sửa ngân sách trên máy kế toán KHÔNG lên máy chủ (vẫn 2tr)');
  ok(/Đã đồng bộ/.test(await A.textContent('#syncChip')), 'kế toán: đồng bộ không lỗi (không đẩy dự án / cài đặt)');
  const kt = await tok('kt@test.vn');
  ok((await api(kt, '/rest/v1/records', { method: 'POST', body: JSON.stringify({ id: P.a, kind: 'projects', data: { id: P.a, name: 'hack' }, deleted: false }) })).status === 403 && (await api(kt, '/rest/v1/records', { method: 'POST', body: JSON.stringify({ id: 'settings', kind: 'settings', data: {}, deleted: false }) })).status === 403, 'API trực tiếp: kế toán ghi dự án / cài đặt → 403');
  console.log('ERRORS:', errs); await b.close();
})().catch(e => { console.error(e); process.exit(1); });
