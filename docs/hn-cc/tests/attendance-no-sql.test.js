// Máy chủ CHƯA chạy attend.sql: giám sát không thấy chấm công, tiến độ / nhật ký vẫn đồng bộ bình thường
const { chromium, devices } = require('playwright');
const SP = process.argv[2], APP = 'http://localhost:8765/index.html', SRV = 'http://localhost:8766', K40 = 'k'.repeat(40);
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
(async () => {
  const b = await chromium.launch(), errs = [];
  const W = await (await b.newContext()).newPage(); W.on('pageerror', e => errs.push('owner: ' + e.message));
  await W.goto(APP); await W.evaluate(srv => localStorage.setItem('qlxd-sb', JSON.stringify({ url: srv, key: 'k'.repeat(40) })), SRV); await W.reload();
  await W.click('text=Xem thử dữ liệu mẫu');
  await W.click('#nav >> text=Cài đặt'); await W.fill('#sbEmail', 'chu@test.vn'); await W.fill('#sbPass', 'matkhau123'); await W.click('#sbLogin button[type=submit]'); await W.waitForSelector('#syncChip.ok', { timeout: 15000 });
  const pid = await W.evaluate(() => { const p = S.projects[0]; S.workers.push({ id: 'w1', name: 'Công nhân A', projects: [p.id], active: true }); S.attend.push({ id: 'att_x', projectId: p.id, date: today(), workerId: 'w1', u: 'day', ok: { at: '' } }); save(); return p.id; });
  await W.evaluate(() => Sync.checkNow()); await W.waitForTimeout(1500);
  const tok = async e => (await (await fetch(`${SRV}/auth/v1/token?grant_type=password`, { method: 'POST', headers: { apikey: K40, 'content-type': 'application/json' }, body: JSON.stringify({ email: e, password: 'matkhau123' }) })).json()).access_token;
  await fetch(`${SRV}/rest/v1/members`, { method: 'POST', headers: { apikey: K40, authorization: 'Bearer ' + await tok('chu@test.vn'), 'content-type': 'application/json' }, body: JSON.stringify({ email: 'gs@test.vn', role: 'supervisor', projects: [pid] }) });
  await fetch(`${SRV}/auth/v1/signup`, { method: 'POST', headers: { apikey: K40, 'content-type': 'application/json' }, body: JSON.stringify({ email: 'gs@test.vn', password: 'matkhau123' }) });
  const G = await (await b.newContext({ ...devices['iPhone 14'] })).newPage(); G.on('pageerror', e => errs.push('gs: ' + e.message));
  await G.goto(APP); await G.evaluate(srv => localStorage.setItem('qlxd-sb', JSON.stringify({ url: srv, key: 'k'.repeat(40) })), SRV); await G.reload();
  await G.click('#nav >> text=Cài đặt'); await G.fill('#sbEmail', 'gs@test.vn'); await G.fill('#sbPass', 'matkhau123'); await G.click('#sbLogin button[type=submit]'); await G.waitForSelector('#syncChip.ok', { timeout: 15000 });
  await G.evaluate(() => Sync.checkNow()); await G.waitForTimeout(1500);
  await G.click('#nav >> text=Dự án'); await G.waitForTimeout(500);
  ok(await G.evaluate(() => isSup() && !Sync.attendOn() && !S.attend.length && !S.workers.length) && !(await G.$('[data-act=attOpen]')), 'chưa chạy attend.sql: giám sát không có nút Chấm công, không nhận dữ liệu chấm công');
  // Nhật ký của giám sát vẫn đồng bộ
  await G.evaluate(p => { S.logs.push({ id: 'lg_gs', projectId: p, date: today(), content: 'Đổ bê tông sàn', weather: '☀️ Nắng', photos: [] }); save(); }, pid);
  await G.evaluate(() => Sync.checkNow()); await G.waitForTimeout(1800);
  const st = await (await fetch(SRV + '/__stats')).json();
  ok(st.rows.some(r => r.id === 'lg_gs') && /Đã đồng bộ/.test(await G.textContent('#syncChip')), 'nhật ký giám sát vẫn lên máy chủ, đồng bộ không lỗi');
  console.log('ERRORS:', errs); await b.close();
})().catch(e => { console.error(e); process.exit(1); });
