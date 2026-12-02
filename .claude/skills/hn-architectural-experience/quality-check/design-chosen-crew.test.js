// Thiết kế đã chốt cho đội thi công (mock DESIGNV=1 = đã chạy design-view.sql)
const { chromium, devices } = require('playwright');
const SP = process.argv[2], APP = 'http://localhost:8765/index.html', SRV = 'http://localhost:8766', K40 = 'k'.repeat(40);
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
const sync = async (...ps) => { for (const P of ps) { await P.evaluate(() => Sync.checkNow()); await P.waitForTimeout(1300); } };
const tok = async e => (await (await fetch(`${SRV}/auth/v1/token?grant_type=password`, { method: 'POST', headers: { apikey: K40, 'content-type': 'application/json' }, body: JSON.stringify({ email: e, password: 'matkhau123' }) })).json()).access_token;
(async () => {
  const b = await chromium.launch(), errs = [];
  const mk = async dev => { const P = await (await b.newContext({ ...(dev || { viewport: { width: 1280, height: 900 } }), acceptDownloads: true })).newPage(); P.on('dialog', d => d.accept()); return P; };
  const login = async (P, email, sample) => { await P.goto(APP); await P.evaluate(srv => localStorage.setItem('qlxd-sb', JSON.stringify({ url: srv, key: 'k'.repeat(40) })), SRV); await P.reload(); if (sample) await P.click('text=Xem thử dữ liệu mẫu'); await P.click('#nav >> text=Cài đặt'); await P.fill('#sbEmail', email); await P.fill('#sbPass', 'matkhau123'); await P.click('#sbLogin button[type=submit]'); await P.waitForSelector('#syncChip.ok', { timeout: 15000 }); };
  const W = await mk(); W.on('pageerror', e => errs.push('owner: ' + e.message));
  await login(W, 'chu@test.vn', true);
  const pid = await W.evaluate(() => { const p = S.projects.find(x => x.status === 'active'); S.settings.hnax = { ...(S.settings.hnax || {}), enableDesignManager: true }; save(); render(); return p.id; });
  // A (đã chốt, 2 ảnh + PDF), B (đang làm)
  await W.evaluate(p => dsOpen(p), pid); await W.click('#dsNew');
  const [f1] = await Promise.all([W.waitForEvent('filechooser'), W.click('#dsAddP')]); await f1.setFiles(['EXT_01', 'GF_01'].map(x => `${SP}/pf-${x}.jpg`));
  await W.waitForFunction(() => document.querySelectorAll('#dsItems [data-it]').length === 2);
  await W.selectOption('#dsItems [data-it] >> nth=1 >> [data-f=kind]', 'plan'); await W.waitForTimeout(100);
  const [f2] = await Promise.all([W.waitForEvent('filechooser'), W.click('#dsAddF')]); await f2.setFiles(`${SP}/ban-ve-kt.pdf`); await W.waitForSelector('.ds-file');
  await W.click('#dsChoose'); await W.click('#dsBack'); await W.click('#dsNew');
  const [f3] = await Promise.all([W.waitForEvent('filechooser'), W.click('#dsAddP')]); await f3.setFiles(`${SP}/pf-F1_01.jpg`); await W.waitForSelector('#dsItems [data-it]'); await W.click('[data-act=closeSheet]');
  await W.click('#nav >> text=Dự án');
  ok(await W.isVisible(`[data-act=dsChosenView][data-id="${pid}"]`), 'chủ thầu: thẻ công trình đang thi công có "📐 Thiết kế đã chốt"');
  await W.evaluate(p => openProgress(p), pid);
  ok(/Thiết kế đã chốt:.*Phương án A/.test(await W.textContent('#pgBody')), 'màn Tiến độ: dải "📐 Thiết kế đã chốt: Phương án A" ở đầu');
  await W.click('#pgBody .ds-chosen-bar'); await W.waitForSelector('#dcShow');
  ok(/Mặt bằng \(1\)/.test(await W.textContent('.sheet')) && await W.isVisible('.sheet .ds-file'), 'màn xem: ảnh theo loại (phối cảnh, mặt bằng) + tệp bản vẽ, chỉ xem');
  await W.click('[data-act=closeSheet]');
  await sync(W);
  // Giám sát + cai thợ
  const own = await tok('chu@test.vn');
  for (const [e, role] of [['gs@test.vn', 'supervisor'], ['ct@test.vn', 'crew']]) {
    await fetch(`${SRV}/rest/v1/members`, { method: 'POST', headers: { apikey: K40, authorization: 'Bearer ' + own, 'content-type': 'application/json', prefer: 'resolution=merge-duplicates' }, body: JSON.stringify({ email: e, role, name: role, projects: [pid] }) });
    await fetch(`${SRV}/auth/v1/signup`, { method: 'POST', headers: { apikey: K40, 'content-type': 'application/json' }, body: JSON.stringify({ email: e, password: 'matkhau123' }) });
  }
  const G = await mk(devices['iPhone 14']); G.on('pageerror', e => errs.push('gs: ' + e.message));
  await login(G, 'gs@test.vn'); await sync(G, G);
  await G.click('#nav >> text=Dự án'); await G.waitForSelector('[data-act=dsChosenView]', { timeout: 15000 });
  const g1 = await G.evaluate(() => S.design.map(d => d.name + ':' + d.status));
  ok(g1.join() === 'Phương án A:chosen', `giám sát: chỉ nhận phương án đã chốt (${g1.join()}), không thấy phương án B`);
  await G.click('[data-act=dsChosenView]'); await G.waitForSelector('.sheet .ds-it img');
  await G.waitForFunction(() => [...document.querySelectorAll('.sheet .ds-it img')].every(i => i.naturalWidth > 0), null, { timeout: 15000 });
  ok(true, 'giám sát mở "Thiết kế đã chốt" trên điện thoại: ảnh tải được');
  const pdf = await G.evaluate(async () => { const f = S.design[0].files[0]; const bl = await Sync.fetchFile(f.id); return bl ? bl.size : 0; });
  ok(pdf > 50, 'giám sát tải được bản vẽ PDF của phương án đã chốt');
  await G.screenshot({ path: SP + '/t45-gs.png' });
  await G.click('[data-act=closeSheet]');
  const gs = await tok('gs@test.vn');
  const r1 = await (await fetch(`${SRV}/rest/v1/records?select=id,kind`, { headers: { apikey: K40, authorization: 'Bearer ' + gs } })).json();
  const v1 = await (await fetch(`${SRV}/rest/v1/crew_design_v?select=id,kind,data,deleted`, { headers: { apikey: K40, authorization: 'Bearer ' + gs } })).json();
  ok(!r1.some(r => r.kind === 'design') && v1.filter(r => r.data).length === 1 && v1.filter(r => r.data)[0].data.name === 'Phương án A' && v1.every(r => r.data ? r.data.status === 'chosen' : r.deleted), 'API trực tiếp: giám sát chỉ đọc được phương án đã chốt (B trả về dạng "đã bỏ", không nội dung)');
  // Cai thợ
  const C = await mk(devices['iPhone 14']); C.on('pageerror', e => errs.push('cai thợ: ' + e.message));
  await login(C, 'ct@test.vn'); await sync(C, C); await C.click('#nav >> text=Dự án');
  ok(await C.isVisible('[data-act=dsChosenView]'), 'cai thợ cũng thấy "📐 Thiết kế đã chốt"');
  // Chủ thầu đổi phương án chốt sang B → máy giám sát cập nhật
  await W.evaluate(p => dsOpen(p), pid); await W.click('.ds-card:has-text("Phương án B")'); await W.click('#dsChoose'); await W.click('[data-act=closeSheet]');
  await sync(W, G, G);
  ok(await G.evaluate(() => S.design.map(d => d.name).join() === 'Phương án B'), 'chủ thầu chốt lại phương án B → máy giám sát chỉ còn B, A tự gỡ');
  // Phiên bản mới của B (bản chốt chuyển sang v2)
  await W.evaluate(p => dsOpen(p), pid); await W.click('.ds-card:has-text("Phương án B")'); await W.click('#dsFoot summary'); await W.click('#dsVer'); await W.click('[data-act=closeSheet]');
  await sync(W, G, G);
  ok(await G.evaluate(() => S.design.map(d => d.name + ' v' + d.version).join() === 'Phương án B v2'), 'tạo bản sửa v2 → giám sát thấy v2, bản cũ v1 tự gỡ');
  ok(/Đã đồng bộ/.test(await G.textContent('#syncChip')) && await G.evaluate(() => !Object.values(JSON.parse(JSON.stringify(S.design))).some(d => d.status !== 'chosen')), 'giám sát đồng bộ không lỗi, không đẩy thiết kế lên máy chủ');
  console.log('ERRORS:', errs); await b.close();
})().catch(e => { console.error(e); process.exit(1); });
