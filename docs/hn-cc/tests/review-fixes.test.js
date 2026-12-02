// Kiểm thử các lỗi tìm được khi rà soát (mock ATTEND=1 FIELD=1)
const { chromium, devices } = require('playwright');
const SP = process.argv[2], APP = 'http://localhost:8765/index.html', SRV = 'http://localhost:8766', K40 = 'k'.repeat(40), TR = 1e6;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
const sync = async (...ps) => { for (const P of ps) { await P.evaluate(() => Sync.checkNow()); await P.waitForTimeout(1300); } };
const hidden = P => P.waitForSelector('#overlay', { state: 'hidden' });
const tok = async e => (await (await fetch(`${SRV}/auth/v1/token?grant_type=password`, { method: 'POST', headers: { apikey: K40, 'content-type': 'application/json' }, body: JSON.stringify({ email: e, password: 'matkhau123' }) })).json()).access_token;
(async () => {
  const b = await chromium.launch(), errs = [];
  let prompts = 0;
  const mk = async dev => { const P = await (await b.newContext(dev || { viewport: { width: 1280, height: 900 } })).newPage(); P.on('dialog', d => { if (d.type() === 'prompt') prompts++; d.accept(d.type() === 'prompt' ? 'Lý do' : undefined); }); return P; };
  const login = async (P, email, sample) => { await P.goto(APP); await P.evaluate(srv => localStorage.setItem('qlxd-sb', JSON.stringify({ url: srv, key: 'k'.repeat(40) })), SRV); await P.reload(); if (sample) await P.click('text=Xem thử dữ liệu mẫu'); await P.click('#nav >> text=Cài đặt'); await P.fill('#sbEmail', email); await P.fill('#sbPass', 'matkhau123'); await P.click('#sbLogin button[type=submit]'); await P.waitForSelector('#syncChip.ok', { timeout: 15000 }); };
  const W = await mk(); W.on('pageerror', e => errs.push('owner: ' + e.message));
  await login(W, 'chu@test.vn', true);
  const P = await W.evaluate(() => { const a = uid(), b2 = uid(); S.projects.unshift({ id: a, name: '[DEMO] A', status: 'active', start: today(), contract: 1e9, client: 'DEMO' }, { id: b2, name: '[DEMO] B', status: 'active', start: today(), contract: 5e8, client: 'DEMO' }); S.settings.hnax = { ...(S.settings.hnax || {}), enableCostControl: true }; save(); render(); return { a, b: b2 }; });
  // 1. Tách phiếu sau khi đã trả: công nợ không bị thổi phồng
  const r1 = await W.evaluate(p => { const c = { id: uid(), projectId: p, date: today(), type: 'chi', grp: 'VL', cat: 'Vật tư', desc: 'Xi măng', qty: 50, unit: 'bao', price: 95000, amount: 4750000, st: 'stock', paidNow: 0, fin: 1 }; S.costs.push(c, { id: uid(), projectId: p, date: today(), type: 'pay', amount: 4750000, party: 'NCC', allocs: [{ ref: 'c:' + c.id, amount: 4750000 }], fin: 1 }); save(); render(); return c.id; }, P.a);
  await W.evaluate(id => finMatOp(id, 'use'), r1); await W.fill('#fmQ', '30'); await W.click('footer >> text=Lưu'); await hidden(W);
  const a1 = await W.evaluate(p => { const r = finCalc(p); return { AP: r.AP, pre: r.prepaid, G: r.G, H: r.H }; }, P.a);
  ok(a1.AP === 0 && a1.pre === 0 && a1.G === 2850000 && a1.H === 1900000, `tách phiếu đã trả đủ: nợ 0, không "ứng trước" ảo (AP ${a1.AP}, ứng trước ${a1.pre})`);
  // 2. Duyệt đề nghị thiếu đơn giá: không tạo phiếu nào
  const fq = await W.evaluate(p => { const x = { id: uid(), projectId: p, date: today(), kind: 'mat', items: [{ name: 'Cát', qty: 5, unit: 'm³' }, { name: 'Đá', qty: 3, unit: 'm³' }], status: 'req', photos: [] }; S.freq.push(x); save(); return x.id; }, P.a);
  const n0 = await W.evaluate(() => S.costs.length);
  await W.evaluate(id => fqOk(id), fq); await W.fill('[data-k="0"]', '300000'); await W.click('footer >> text=Duyệt'); await W.waitForTimeout(300);
  ok(await W.evaluate(n => S.costs.length === n, n0) && await W.isVisible('#foV'), 'duyệt đề nghị thiếu đơn giá dòng 2 → không tạo phiếu nào, vẫn ở màn duyệt');
  await W.fill('[data-k="1"]', '350000'); await W.click('footer >> text=Duyệt'); await hidden(W);
  ok(await W.evaluate(n => S.costs.length === n + 2, n0), 'điền đủ rồi duyệt → đúng 2 phiếu, không trùng');
  // 4. Trừ tạm ứng không vượt số còn lại
  const fq2 = await W.evaluate(p => { S.costs.push({ id: 'adv1', projectId: p, date: today(), type: 'pay', adv: 'site', amount: 300000, party: 'GS', allocs: [], back: [], fin: 1 }); const x = { id: uid(), projectId: p, date: today(), kind: 'cost', amount: 500000, desc: 'Đinh', fromAdv: true, status: 'req', photos: [] }; S.freq.push(x); save(); return x.id; }, P.a);
  const co0 = await W.evaluate(p => finCalc(p).cashOut, P.a);
  await W.evaluate(id => fqOk(id), fq2); await W.click('footer >> text=Duyệt'); await hidden(W);
  const a4 = await W.evaluate(p => ({ left: finAdvOpen(p).find(a => a.rec.id === 'adv1').left, co: finCalc(p).cashOut, owe: finOpen(p).filter(o => /Đinh/.test(o.label)).reduce((t, o) => t + o.left, 0) }), P.a);
  ok(a4.left === 0 && a4.co === co0 && a4.owe === 200000, 'chi phí 500k "trừ tạm ứng" khi tạm ứng còn 300k → trừ 300k, 200k ghi chưa trả (tạm ứng không âm)');
  // 5. Mở phiếu cũ đã xác nhận, Lưu không đổi gì → không hỏi lý do, không thêm lịch sử
  await W.click('#nav >> text=Tài chính'); await W.selectOption('#pfilter', ''); await W.click('[data-act=finTab][data-id=log]');
  const old = await W.evaluate(() => S.costs.find(c => c.type === 'chi' && !c.fin && c.cat === 'Vật tư').id);
  prompts = 0; await W.click(`[data-act=finCost][data-id="${old}"]`); await W.click('footer >> text=Lưu'); await hidden(W);
  ok(prompts === 0 && await W.evaluate(id => !(S.costs.find(c => c.id === id).hist || []).length, old), 'phiếu cũ đã xác nhận: Lưu không thay đổi → không hỏi lý do, không ghi lịch sử');
  await W.click(`[data-act=finCost][data-id="${old}"]`); await W.fill('#fcD', 'Sửa nội dung'); await W.click('footer >> text=Lưu'); await hidden(W);
  ok(prompts === 1 && await W.evaluate(id => S.costs.find(c => c.id === id).hist.length === 1, old), 'sửa thật → hỏi lý do 1 lần, ghi 1 dòng lịch sử');
  // 7 + 8. Lương: tổ khoán không nhắc; trừ tiền đã ứng ở công trình khác
  await W.evaluate(([a, b2]) => {
    S.workers.push({ id: 'wA', name: 'An', projects: [a, b2], active: true }, { id: 'wK', name: 'Khoán', projects: [a], inSub: true, active: true });
    S.settings.fin = { ...(S.settings.fin || {}), rates: { wA: [{ from: '0000-01-01', day: 400000 }], wK: [{ from: '0000-01-01', day: 300000 }] } };
    for (const d of weekOf(today()).slice(0, 5)) S.attend.push({ id: attId(d, a, 'wA'), projectId: a, date: d, workerId: 'wA', u: 'day', ok: { at: '' } }, { id: attId(d, a, 'wK'), projectId: a, date: d, workerId: 'wK', u: 'day' });
    S.costs.push({ id: uid(), projectId: b2, date: today(), type: 'pay', amount: 1e6, party: 'An', allocs: [{ ref: 'w:wA@' + b2, amount: 1e6 }], adv: true, fin: 1 }); save(); render();
  }, [P.a, P.b]);
  ok(await W.evaluate(p => !finCalc(p).warn.some(w => /chưa xác nhận/.test(w.text)), P.a), 'chấm công người trong tổ khoán chưa xác nhận → không cảnh báo "0 ₫"');
  await W.evaluate(() => attPayW('wA'));
  ok(await W.inputValue(`[data-wp="${P.a}"]`) === '1.000.000' && /Đã ứng trước 1\.000\.000/.test(await W.textContent('#finF')), 'trả lương An: nợ 2tr ở A trừ 1tr đã ứng ở B → đề xuất trả 1tr');
  await W.click('footer >> text=Trả lương'); await hidden(W);
  const a8 = await W.evaluate(([a, b2]) => ({ A: wageOpen(a).find(o => o.wid === 'wA').left, B: wageOpen(b2).find(o => o.wid === 'wA').left, cash: finCalc(a).cashOut + finCalc(b2).cashOut }), [P.a, P.b]);
  ok(a8.A === 0 && a8.B === 0, `sau khi trả: nợ lương An ở A = ${a8.A}, ở B = ${a8.B} (không trả thừa)`);
  // 3. Giám sát sửa công đã bị chủ thầu xác nhận → lấy bản máy chủ, không kẹt lỗi
  const own = await tok('chu@test.vn');
  await fetch(`${SRV}/rest/v1/members`, { method: 'POST', headers: { apikey: K40, authorization: 'Bearer ' + own, 'content-type': 'application/json', prefer: 'resolution=merge-duplicates' }, body: JSON.stringify({ email: 'gs@test.vn', role: 'supervisor', name: 'GS', projects: [P.a] }) });
  await fetch(`${SRV}/auth/v1/signup`, { method: 'POST', headers: { apikey: K40, 'content-type': 'application/json' }, body: JSON.stringify({ email: 'gs@test.vn', password: 'matkhau123' }) });
  const d6 = await W.evaluate(() => weekOf(today())[5]);
  await W.evaluate(([a, d]) => { S.attend.push({ id: attId(d, a, 'wA'), projectId: a, date: d, workerId: 'wA', u: 'day' }); save(); }, [P.a, d6]);
  // chủ thầu chấm = đã xác nhận → tạo bản chưa xác nhận để giám sát có dòng của mình
  await W.evaluate(([a, d]) => { const r = S.attend.find(x => x.id === attId(d, a, 'wA')); delete r.ok; save(); }, [P.a, d6]);
  await sync(W);
  const G = await mk(devices['iPhone 14']); G.on('pageerror', e => errs.push('gs: ' + e.message));
  await login(G, 'gs@test.vn'); await sync(G, G);
  ok(await G.evaluate(([a, d]) => !!S.attend.find(x => x.id === attId(d, a, 'wA')), [P.a, d6]), 'giám sát có dòng công chưa xác nhận');
  await W.evaluate(([a, d]) => { S.attend.find(x => x.id === attId(d, a, 'wA')).ok = { at: new Date().toISOString(), by: 'chủ thầu' }; save(); }, [P.a, d6]); await sync(W);
  await G.evaluate(([a, d]) => { S.attend.find(x => x.id === attId(d, a, 'wA')).u = 'half'; save(); }, [P.a, d6]);
  await sync(G, G);
  const g3 = await G.evaluate(([a, d]) => ({ r: S.attend.find(x => x.id === attId(d, a, 'wA')), chip: document.querySelector('#syncChip').title }), [P.a, d6]);
  ok(g3.r.u === 'day' && !!g3.r.ok && !/Chưa đồng bộ/.test(g3.chip), 'giám sát sửa công vừa được xác nhận → máy chủ từ chối → máy giám sát nhận bản đã xác nhận, không kẹt lỗi');
  // 9. Kế toán không có tab Hôm nay
  ok(await W.evaluate(() => !ACCT_TABS.includes('today')), 'kế toán: bỏ tab Hôm nay (tránh thao tác không đồng bộ được)');
  console.log('ERRORS:', errs); await b.close();
})().catch(e => { console.error(e); process.exit(1); });
