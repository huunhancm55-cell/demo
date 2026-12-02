// HN COST CONTROL GĐ 2: công nhân, chấm công, lương tuần, giám sát chấm công (mock chạy với ATTEND=1 = đã chạy attend.sql)
const { chromium, devices } = require('playwright');
const SP = process.argv[2], APP = 'http://localhost:8765/index.html', SRV = 'http://localhost:8766', K40 = 'k'.repeat(40);
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
const login = async (P, email) => { await P.goto(APP); await P.evaluate(srv => localStorage.setItem('qlxd-sb', JSON.stringify({ url: srv, key: 'k'.repeat(40) })), SRV); await P.reload(); await P.click('#nav >> text=Cài đặt'); await P.fill('#sbEmail', email); await P.fill('#sbPass', 'matkhau123'); await P.click('#sbLogin button[type=submit]'); await P.waitForSelector('#syncChip.ok', { timeout: 15000 }).catch(async e => { console.log('CHIP', await P.evaluate(() => [document.querySelector('#syncChip').className, document.querySelector('#syncChip').title, JSON.stringify(Sync.me())])); throw e; }); };
const sync = async (...ps) => { for (const P of ps) { await P.evaluate(() => Sync.checkNow()); await P.waitForTimeout(1200); } };
(async () => {
  const b = await chromium.launch(), errs = [];
  const W = await (await b.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
  W.on('pageerror', e => errs.push('owner: ' + e.message)); W.on('dialog', d => d.accept(d.type() === 'prompt' ? (d.message().includes('Tổ') ? 'Tổ sắt' : 'Lê Văn Em') : undefined));
  await W.goto(APP); await W.evaluate(srv => localStorage.setItem('qlxd-sb', JSON.stringify({ url: srv, key: 'k'.repeat(40) })), SRV); await W.reload();
  await W.click('text=Xem thử dữ liệu mẫu');
  await W.click('#nav >> text=Cài đặt'); await W.fill('#sbEmail', 'chu@test.vn'); await W.fill('#sbPass', 'matkhau123'); await W.click('#sbLogin button[type=submit]'); await W.waitForSelector('#syncChip.ok', { timeout: 15000 });
  const P = await W.evaluate(() => { const id = uid(), id2 = uid(); S.projects.unshift({ id, name: '[DEMO] Nhà phố – chấm công', status: 'active', start: today(), contract: 9e8, budget: 0, client: 'DEMO' }, { id: id2, name: '[DEMO] Cải tạo – công trình 2', status: 'active', start: today(), contract: 3e8, budget: 0, client: 'DEMO' }); S.settings.hnax = { ...(S.settings.hnax || {}), enableCostControl: true }; save(); render(); return { a: id, b: id2 }; });
  await W.click('#nav >> text=Tài chính'); await W.selectOption('#pfilter', P.a); await W.click('[data-act=finTab][data-id=team]');
  ok(await W.locator('[data-act=attSeg]').count() === 4, 'Tài chính → Nhân công & tổ đội: Chấm công / Lương tuần / Công nhân / Tổ khoán');
  // Công nhân + đơn giá
  await W.click('[data-act=attSeg][data-id=wk]');
  const addW = async (name, team, rate, inSub) => { await W.click('.btns >> text=+ Thêm công nhân'); await W.fill('#wkN', name); await W.fill('#wkT', team); if (rate) await W.fill('#wkR', String(rate)); if (inSub) await W.check('#wkS'); await W.check(`[data-wp="${P.a}"]`); await W.click('footer >> text=Lưu'); await W.waitForSelector('#overlay', { state: 'hidden' }); };
  await addW('Nguyễn Văn An', 'Tổ xây', 400000); await addW('Trần Văn Bình', 'Tổ xây', 350000); await addW('Phạm Văn Cường', 'Tổ khoán điện', 300000, true);
  const wid = await W.evaluate(() => Object.fromEntries(S.workers.map(w => [w.name.split(' ').pop(), w.id])));
  ok(await W.evaluate(() => S.workers.every(w => !('rate' in w) && !('day' in w)) && Object.keys(S.settings.fin.rates).length === 3), 'đơn giá công lưu trong cài đặt chủ thầu, hồ sơ công nhân không có tiền');
  // Chấm công 5 ngày (T2–T6 tuần này)
  const wk = await W.evaluate(() => weekOf(today()));
  for (let i = 0; i < 5; i++) {
    await W.evaluate(([p, d]) => attSheet(p, d), [P.a, wk[i]]);
    await W.click(`#atL [data-w="${wid.An}"] [data-u=day]`); await W.click(`#atL [data-w="${wid.Cường}"] [data-u=day]`);
    await W.click(`#atL [data-w="${wid.Bình}"] [data-u=${i === 4 ? 'half' : 'day'}]`);
    if (i === 0) await W.fill(`#atL [data-w="${wid.Bình}"] [data-ot]`, '2');
    await W.click('#atSave'); await W.waitForSelector('#overlay', { state: 'hidden' });
  }
  const c1 = await W.evaluate(p => { const r = finCalc(p); return { NC: r.Gg.NC, att: r.att }; }, P.a);
  ok(c1.NC === 2000000 + 4.5 * 350000 + 2 * 350000 / 8 && c1.att.pend === 0, `chấm 3 người × 5 ngày (Bình nửa ngày + 2 giờ tăng ca, Cường trong khoán): chi phí NC = ${c1.NC.toLocaleString('vi')} ₫ (đúng từng đồng: 2.000.000 + 1.575.000 + 87.500)`);
  ok(await W.evaluate(() => new Set(S.attend.map(a => a.id)).size === S.attend.length && S.attend.length === 15), 'mỗi người × ngày × công trình 1 dòng (15 dòng), mã cố định');
  // Chấm lại cùng ngày: không sinh bản trùng
  await W.evaluate(([p, d]) => attSheet(p, d), [P.a, wk[0]]); await W.click('#atSave'); await W.waitForSelector('#overlay', { state: 'hidden' });
  ok(await W.evaluate(() => S.attend.length === 15), 'mở lại và lưu bảng công cũ: không sinh dòng trùng');
  // Ứng lương + trả lương
  const g0 = c1.NC, co0 = await W.evaluate(p => finCalc(p).cashOut, P.a);
  await W.click('[data-act=attSeg][data-id=pay]'); await W.click(`[data-act=attAdv][data-id="${wid.An}"]`); await W.fill('#avA', '1000000'); await W.click('footer >> text=Ghi ứng lương'); await W.waitForSelector('#overlay', { state: 'hidden' });
  const c2 = await W.evaluate(([p, w]) => ({ G: finCalc(p).Gg.NC, co: finCalc(p).cashOut, left: wageOpen(p).find(o => o.wid === w).left }), [P.a, wid.An]);
  ok(c2.G === g0 && c2.co === co0 + 1e6 && c2.left === 1e6, 'ứng lương 1tr: chi phí không đổi, thực chi +1tr, còn nợ An 1tr');
  await W.click(`[data-act=attPayW][data-id="${wid.An}"]`); await W.click('footer >> text=Trả lương'); await W.waitForSelector('#overlay', { state: 'hidden' });
  const c3 = await W.evaluate(([p, w]) => ({ G: finCalc(p).Gg.NC, left: wageOpen(p).find(o => o.wid === w).left, AP: finCalc(p).AP }), [P.a, wid.An]);
  ok(c3.G === g0 && c3.left === 0 && c3.AP === 4.5 * 350000 + 87500, 'trả lương cuối tuần: chi phí vẫn như cũ, nợ lương An = 0; còn nợ Bình 1.662.500 trong "Phải trả"');
  ok(/Tiền công tuần\s*trong giá khoán/.test(await W.textContent('#main')), 'Cường (tổ khoán): bảng lương ghi "trong giá khoán", không tính tiền');
  // Một người 2 công trình cùng ngày > 12 giờ: cảnh báo, không chặn
  await W.evaluate(([p, d]) => attSheet(p, d), [P.b, wk[0]]);
  await W.selectOption('#atAdd', wid.An); await W.fill(`#atL [data-w="${wid.An}"] [data-ot]`, '5'); await W.click('#atSave'); await W.waitForSelector('#overlay', { state: 'hidden' });
  ok(await W.evaluate(p => finCalc(p).warn.some(w => /> 12 giờ/.test(w.text)), P.a), 'An làm 2 công trình cùng ngày (21 giờ) → cảnh báo tổng thời gian bất hợp lý, vẫn lưu');
  // Giám sát chấm công
  const tok = async e => (await (await fetch(`${SRV}/auth/v1/token?grant_type=password`, { method: 'POST', headers: { apikey: K40, 'content-type': 'application/json' }, body: JSON.stringify({ email: e, password: 'matkhau123' }) })).json()).access_token;
  const own = await tok('chu@test.vn');
  await fetch(`${SRV}/rest/v1/members`, { method: 'POST', headers: { apikey: K40, authorization: 'Bearer ' + own, 'content-type': 'application/json' }, body: JSON.stringify({ email: 'gs@test.vn', role: 'supervisor', name: 'GS Hùng', projects: [P.a] }) });
  await fetch(`${SRV}/auth/v1/signup`, { method: 'POST', headers: { apikey: K40, 'content-type': 'application/json' }, body: JSON.stringify({ email: 'gs@test.vn', password: 'matkhau123' }) });
  await sync(W);
  const G = await (await b.newContext({ ...devices['iPhone 14'] })).newPage(); G.on('pageerror', e => errs.push('giám sát: ' + e.message));
  G.on('dialog', d => d.accept(d.type() === 'prompt' ? (d.message().includes('Tổ') ? 'Tổ sắt' : 'Lê Văn Em') : undefined));
  await login(G, 'gs@test.vn'); await sync(G, G);
  await G.click('#nav >> text=Dự án'); await G.waitForSelector('[data-act=attOpen]', { timeout: 15000 });
  ok(await G.evaluate(() => isSup() && Sync.attendOn() && S.workers.length === 3 && !S.settings.fin), 'giám sát: có nút "Chấm công" ở công trình được giao, thấy 3 công nhân, KHÔNG có đơn giá trên máy');
  const d6 = wk[5];
  await G.evaluate(([p, d]) => attSheet(p, d), [P.a, d6]);
  ok(!/₫|tiền công|\/công/.test(await G.textContent('#atL')), 'bảng chấm công của giám sát không hiện tiền');
  await G.click(`#atL [data-w="${wid.An}"] [data-u=day]`); await G.click('#atNew'); await G.click('#atSave'); await G.waitForSelector('#overlay', { state: 'hidden' });
  await sync(G, W, W);
  const o1 = await W.evaluate(([p, d]) => ({ n: S.attend.filter(a => a.projectId === p && a.date === d).length, ok: S.attend.filter(a => a.date === d).some(a => a.ok), em: S.workers.some(w => w.name === 'Lê Văn Em'), pend: finCalc(p).att.pend, warn: finCalc(p).warn.some(w => /chưa xác nhận/.test(w.text)), noRate: finCalc(p).warn.some(w => /chưa có đơn giá/.test(w.text)) }), [P.a, d6]);
  ok(o1.n === 2 && !o1.ok && o1.em && o1.pend === 1 && o1.warn && o1.noRate, 'chủ thầu nhận công giám sát chấm (chưa xác nhận, chưa tính chi phí) + công nhân mới "Lê Văn Em" + cảnh báo chưa có đơn giá');
  const gBefore = await W.evaluate(p => finCalc(p).Gg.NC, P.a);
  await W.evaluate(() => { S.ui.fteam = 'att'; render(); });
  await W.click('[data-act=attOk]'); await W.waitForTimeout(300);
  const gAfter = await W.evaluate(p => finCalc(p).Gg.NC, P.a);
  ok(gAfter - gBefore === 400000, 'chủ thầu xác nhận bảng công tuần → công của An được tính vào chi phí (+400.000)');
  await sync(W, G, G);
  await G.evaluate(([p, d]) => attSheet(p, d), [P.a, d6]);
  ok(await G.locator(`#atL [data-w="${wid.An}"] [data-u=day][disabled]`).count() === 1, 'giám sát: công đã xác nhận bị khóa, không sửa được');
  await G.click('[data-act=closeSheet]');
  // Gọi API trực tiếp bằng tài khoản giám sát
  const gs = await tok('gs@test.vn');
  const rows = await (await fetch(`${SRV}/rest/v1/records?select=id,kind,data`, { headers: { apikey: K40, authorization: 'Bearer ' + gs } })).json();
  ok(rows.some(r => r.kind === 'attend') && !rows.some(r => ['costs', 'settings', 'quotes'].includes(r.kind)) && !JSON.stringify(rows).match(/400000|350000|rates/), 'API trực tiếp (giám sát): đọc được chấm công + công nhân, KHÔNG có chi phí, cài đặt, đơn giá, lương');
  const conf = rows.find(r => r.kind === 'attend' && r.data.ok);
  const hack = await fetch(`${SRV}/rest/v1/records`, { method: 'POST', headers: { apikey: K40, authorization: 'Bearer ' + gs, 'content-type': 'application/json', prefer: 'resolution=merge-duplicates' }, body: JSON.stringify({ id: conf.id, kind: 'attend', data: { ...conf.data, ok: undefined, u: 'off' }, deleted: false }) });
  ok(hack.status === 403, `API trực tiếp: giám sát sửa công đã xác nhận → máy chủ từ chối (HTTP ${hack.status})`);
  const hack2 = await fetch(`${SRV}/rest/v1/records`, { method: 'POST', headers: { apikey: K40, authorization: 'Bearer ' + gs, 'content-type': 'application/json', prefer: 'resolution=merge-duplicates' }, body: JSON.stringify({ id: 'att_x', kind: 'attend', data: { id: 'att_x', projectId: P.b, date: d6, workerId: wid.An, u: 'day' }, deleted: false }) });
  ok(hack2.status === 403, 'API trực tiếp: giám sát chấm công cho công trình không được giao → bị từ chối');
  // Giám sát và chủ thầu cùng chấm 1 người 1 ngày → 1 dòng
  await G.evaluate(([p, d]) => attSheet(p, d), [P.a, wk[6]]); await G.click(`#atL [data-w="${wid.Bình}"] [data-u=day]`); await G.click('#atSave');
  await W.evaluate(([p, d]) => attSheet(p, d), [P.a, wk[6]]); await W.click(`#atL [data-w="${wid.Bình}"] [data-u=half]`); await W.click('#atSave');
  await sync(G, W, G, W);
  ok(await W.evaluate(d => S.attend.filter(a => a.date === d).length === 1, wk[6]) && await G.evaluate(d => S.attend.filter(a => a.date === d).length === 1, wk[6]), 'giám sát và chủ thầu cùng chấm Bình ngày CN: chỉ 1 dòng trên cả 2 máy (không nhân đôi)');
  ok(!(await G.evaluate(() => Sync.state ? 0 : 0)) && /Đã đồng bộ/.test(await G.textContent('#syncChip')), 'giám sát: đồng bộ không lỗi');
  await W.evaluate(() => { S.ui.fteam = 'pay'; render(); }); await W.screenshot({ path: SP + '/t38-pay.png', fullPage: true });
  await G.evaluate(([p, d]) => attSheet(p, d), [P.a, wk[4]]); await G.screenshot({ path: SP + '/t38-gs.png' });
  console.log('ERRORS:', errs); await b.close();
})().catch(e => { console.error(e); process.exit(1); });
