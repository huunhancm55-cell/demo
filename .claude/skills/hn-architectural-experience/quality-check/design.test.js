// Thiết kế & Trình diễn (cờ enableDesignManager)
const { chromium, devices } = require('playwright');
const fs = require('fs');
const SP = process.argv[2], APP = 'http://localhost:8765/index.html', SRV = 'http://localhost:8766', K40 = 'k'.repeat(40);
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
(async () => {
  const b = await chromium.launch(), errs = [];
  const mk = async dev => { const P = await (await b.newContext({ ...(dev || { viewport: { width: 1280, height: 900 } }), acceptDownloads: true })).newPage(); P.on('dialog', d => d.accept()); return P; };
  const login = async (P, sample) => { await P.goto(APP); await P.evaluate(srv => localStorage.setItem('qlxd-sb', JSON.stringify({ url: srv, key: 'k'.repeat(40) })), SRV); await P.reload(); if (sample) await P.click('text=Xem thử dữ liệu mẫu'); await P.click('#nav >> text=Cài đặt'); await P.fill('#sbEmail', 'chu@test.vn'); await P.fill('#sbPass', 'matkhau123'); await P.click('#sbLogin button[type=submit]'); await P.waitForSelector('#syncChip.ok', { timeout: 15000 }); };
  const W = await mk(); W.on('pageerror', e => errs.push('owner: ' + e.message));
  await login(W, true);
  await W.click('#nav >> text=Dự án');
  ok(!(await W.$('[data-act=dsOpen]')), 'cờ tắt: thẻ dự án không có nút Thiết kế');
  await W.click('#nav >> text=Cài đặt'); await W.click('#hnaxCard summary').catch(() => {});
  if (!(await W.isVisible('[data-id=enableDesignManager]'))) await W.click('#hnaxCard summary');
  ok(!(await W.locator('[data-act=hnaxFlag][data-id=enableDesignManager]').isDisabled()), '"Thiết kế & Trình diễn" bật được (không còn "sắp có")');
  await W.click('[data-act=hnaxFlag][data-id=enableDesignManager]'); await W.click('#nav >> text=Dự án');
  const pid = await W.evaluate(() => S.projects[0].id);
  await W.click(`[data-act=dsOpen][data-id="${pid}"]`); await W.waitForSelector('#dsNew');
  // Phương án A: 3 ảnh + 1 PDF
  await W.click('#dsNew'); await W.waitForSelector('#dsAddP');
  const [f1] = await Promise.all([W.waitForEvent('filechooser'), W.click('#dsAddP')]); await f1.setFiles(['EXT_01', 'GF_01', 'F1_01'].map(x => `${SP}/pf-${x}.jpg`));
  await W.waitForFunction(() => document.querySelectorAll('#dsItems [data-it]').length === 3, null, { timeout: 15000 });
  await W.selectOption('#dsItems [data-it] >> nth=1 >> [data-f=kind]', 'plan'); await W.waitForTimeout(150);
  await W.fill('#dsItems [data-it] >> nth=0 >> [data-f=title]', 'Mặt tiền ban ngày'); await W.dispatchEvent('#dsItems [data-it] >> nth=0 >> [data-f=title]', 'change');
  const [f2] = await Promise.all([W.waitForEvent('filechooser'), W.click('#dsAddF')]); await f2.setFiles(`${SP}/ban-ve-kt.pdf`);
  await W.waitForSelector('.ds-file');
  await W.click('#dsItems [data-cover] >> nth=2');
  const A = await W.evaluate(p => { const d = S.design.find(x => x.projectId === p); return { n: d.items.length, kinds: d.items.map(i => i.kind).sort().join(','), photos: d.photos.length, files: d.files.length, cover: d.cover === d.items.find(i => i.kind === 'plan').photo && dsCover(d) === d.cover, title: d.items[0].title }; }, pid);
  ok(A.n === 4 && A.kinds === 'doc,plan,render,render' && A.photos === 3 && A.files === 1 && A.cover && A.title === 'Mặt tiền ban ngày', 'phương án A: 2 phối cảnh + 1 mặt bằng + 1 PDF, tiêu đề, ảnh đại diện ★');
  // Phương án B
  await W.click('#dsBack'); await W.click('#dsNew'); await W.waitForSelector('#dsAddP');
  const [f3] = await Promise.all([W.waitForEvent('filechooser'), W.click('#dsAddP')]); await f3.setFiles(`${SP}/pf-EXT_02N.jpg`);
  await W.waitForSelector('#dsItems [data-it]'); await W.click('#dsBack');
  ok(await W.locator('.ds-card').count() === 2 && /Phương án B/.test(await W.textContent('#dsBody')), 'danh sách 2 phương án A, B kèm ảnh đại diện');
  // Phiên bản mới của A
  await W.click('.ds-card:has-text("Phương án A")'); await W.click('#dsFoot summary'); await W.click('#dsVer');
  const v = await W.evaluate(p => S.design.filter(x => x.projectId === p && x.name === 'Phương án A').map(x => [x.version, x.status, x.items.length]).sort(), pid);
  ok(JSON.stringify(v) === '[[1,"old",4],[2,"draft",4]]', 'tạo v2 của A: v1 giữ lại (bản cũ, chỉ xem), v2 đủ 4 mục');
  await W.click('[data-ver] >> text=v1'); ok(await W.isVisible('#dsN[disabled]') && /Bản cũ v1/.test(await W.textContent('#dsBody')), 'mở v1: chỉ xem, không sửa được');
  await W.click('#dsBack');
  ok(await W.locator('.ds-card').count() === 2, 'danh sách vẫn 2 phương án (bản cũ không hiện riêng)');
  // Chốt phương án
  await W.click('.ds-card:has-text("Phương án B")'); await W.click('#dsChoose'); await W.click('#dsBack');
  await W.click('.ds-card:has-text("Phương án A")'); await W.click('#dsChoose');
  const ch = await W.evaluate(p => S.design.filter(x => x.projectId === p && x.status === 'chosen').map(x => x.name + ' v' + x.version), pid);
  ok(ch.length === 1 && ch[0] === 'Phương án A v2', 'chốt B rồi chốt A → chỉ còn A v2 là "Đã chốt"');
  await W.click('#dsBack');
  // Trình diễn
  await W.click('#dsShowAll'); await W.waitForSelector('.ds-show');
  ok(/1 \/ 4/.test(await W.textContent('#dsPos')) && /Phương án A v2 · đã chốt/.test(await W.textContent('#dsCap')), 'trình diễn: 4 ảnh (A v2 + B), chú thích phương án / loại / tiêu đề');
  await W.waitForFunction(() => [...document.querySelectorAll('.ds-track img')].slice(0, 1).every(i => i.naturalWidth > 0));
  await W.click('#dsNext'); await W.waitForTimeout(700);
  ok(/2 \/ 4/.test(await W.textContent('#dsPos')), 'bấm › sang ảnh 2');
  await W.keyboard.press('ArrowRight'); await W.waitForTimeout(700);
  ok(/3 \/ 4/.test(await W.textContent('#dsPos')), 'phím → sang ảnh 3');
  await W.screenshot({ path: SP + '/t42-show.png' });
  await W.keyboard.press('Escape'); ok(!(await W.$('.ds-show')) && await W.isVisible('#dsBody'), 'Esc đóng trình diễn, màn Thiết kế phía sau vẫn mở');
  // Gửi sang công trình mẫu (bản sao)
  await W.click('.ds-card:has-text("Phương án A")'); await W.click('#dsFoot summary'); await W.click('#dsPf'); await W.waitForTimeout(500);
  const pf = await W.evaluate(p => { const d = S.design.find(x => x.projectId === p && x.status === 'chosen'), ps = proj(p).photos || []; return { added: ps.length, shared: d.photos.some(x => ps.includes(x)) }; }, pid);
  ok(pf.added >= 3 && !pf.shared, 'gửi ảnh sang công trình mẫu: ảnh được sao chép (không dùng chung với phương án)');
  await W.screenshot({ path: SP + '/t42-detail.png' });
  await W.click('#dsBack'); await W.click('[data-act=closeSheet]');
  // Đồng bộ sang máy 2
  await W.evaluate(() => Sync.checkNow()); await W.waitForTimeout(3000);
  const W2 = await mk(); W2.on('pageerror', e => errs.push('máy 2: ' + e.message)); await login(W2);
  await W2.waitForFunction(() => (S.design || []).length === 3, null, { timeout: 20000 });
  const m2 = await W2.evaluate(async () => { const d = S.design.find(x => x.status === 'chosen'); const ph = await getPhoto(d.photos[0]); const fl = await Sync.fetchFile(d.files[0].id); return { ph: !!ph && ph.startsWith('data:image'), fl: !!fl && fl.size > 50, ch: d.name }; });
  ok(m2.ph && m2.fl && m2.ch === 'Phương án A', 'máy 2: nhận đủ 3 bản ghi thiết kế, ảnh và tệp PDF tải được, đúng phương án đã chốt');
  // Giám sát không thấy
  const tok = async e => (await (await fetch(`${SRV}/auth/v1/token?grant_type=password`, { method: 'POST', headers: { apikey: K40, 'content-type': 'application/json' }, body: JSON.stringify({ email: e, password: 'matkhau123' }) })).json()).access_token;
  const own = await tok('chu@test.vn');
  await fetch(`${SRV}/rest/v1/members`, { method: 'POST', headers: { apikey: K40, authorization: 'Bearer ' + own, 'content-type': 'application/json', prefer: 'resolution=merge-duplicates' }, body: JSON.stringify({ email: 'gs@test.vn', role: 'supervisor', projects: [pid] }) });
  await fetch(`${SRV}/auth/v1/signup`, { method: 'POST', headers: { apikey: K40, 'content-type': 'application/json' }, body: JSON.stringify({ email: 'gs@test.vn', password: 'matkhau123' }) });
  const gs = await tok('gs@test.vn'), rows = await (await fetch(`${SRV}/rest/v1/records?select=id,kind`, { headers: { apikey: K40, authorization: 'Bearer ' + gs } })).json();
  ok(!rows.some(r => r.kind === 'design'), 'giám sát gọi API trực tiếp: không đọc được thiết kế');
  // Sao lưu có ảnh + tệp thiết kế
  await W.click('#nav >> text=Cài đặt');
  const [dl] = await Promise.all([W.waitForEvent('download'), W.click('[data-act=backup]')]);
  const bk = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
  const ids = await W.evaluate(() => ({ ph: S.design.flatMap(d => d.photos), fl: S.design.flatMap(d => d.files.map(f => f.id)) }));
  ok(ids.ph.every(x => bk.photos[x]) && ids.fl.every(x => bk.files[x]) && bk.state.design.length === 3, 'file sao lưu có đủ bản ghi, ảnh và tệp PDF của thiết kế');
  // Xóa phương án B: ảnh của A không bị ảnh hưởng
  await W.click('#nav >> text=Dự án'); await W.click(`[data-act=dsOpen][data-id="${pid}"]`); await W.click('.ds-card:has-text("Phương án B")'); await W.click('#dsFoot summary'); await W.click('#dsDel');
  ok(await W.evaluate(async p => S.design.filter(x => x.projectId === p).length === 2 && !!(await DB.get('photos', S.design.find(x => x.status === 'chosen').photos[0])), pid), 'xóa phương án B: còn A (v1, v2), ảnh của A vẫn còn');
  console.log('ERRORS:', errs); await b.close();
})().catch(e => { console.error(e); process.exit(1); });
