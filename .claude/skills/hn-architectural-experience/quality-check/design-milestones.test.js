// Mốc tiến độ thiết kế ↔ ảnh / hồ sơ trong 🎨 Thiết kế; tệp đính kèm mốc
const { chromium, devices } = require('playwright');
const fs = require('fs');
const SP = process.argv[2], APP = 'http://localhost:8765/index.html', SRV = 'http://localhost:8766';
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
(async () => {
  const b = await chromium.launch(), errs = [];
  let W;
  const openAll = async () => { for (let i = 0; i < 5; i++) { const h = await W.$('.pg-gh:has(.pg-arrow:text("▸"))'); if (!h) break; await h.click(); await W.waitForTimeout(120); } };
  W = await (await b.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true })).newPage();
  W.on('pageerror', e => errs.push('owner: ' + e.message)); W.on('dialog', d => d.accept());
  await W.goto(APP); await W.evaluate(srv => localStorage.setItem('qlxd-sb', JSON.stringify({ url: srv, key: 'k'.repeat(40) })), SRV); await W.reload();
  await W.click('text=Xem thử dữ liệu mẫu');
  await W.click('#nav >> text=Cài đặt'); await W.fill('#sbEmail', 'chu@test.vn'); await W.fill('#sbPass', 'matkhau123'); await W.click('#sbLogin button[type=submit]'); await W.waitForSelector('#syncChip.ok', { timeout: 15000 });
  const pid = await W.evaluate(() => { const id = uid(); S.projects.unshift({ id, name: 'Biệt thự chị Nhi', status: 'active', photos: [] }); S.settings.hnax = { ...(S.settings.hnax || {}), enableDesignManager: true }; S.ui.pgView = 'list'; save(); render(); return id; });
  // Tiến độ thiết kế
  await W.evaluate(p => openProgress(p), pid); await W.selectOption('#pgSrc', 'dsg'); await W.waitForSelector('#pgRows .pg-sr'); await W.click('#pgCreate'); await W.waitForTimeout(400);
  await W.click('[data-act=closeSheet]');
  // Thiết kế: A (mặt bằng + 2 phối cảnh + PDF, gửi khách), B (phối cảnh, đang làm)
  await W.evaluate(p => dsOpen(p), pid); await W.click('#dsNew');
  const [f1] = await Promise.all([W.waitForEvent('filechooser'), W.click('#dsAddP')]); await f1.setFiles(['GF_01', 'EXT_01', 'EXT_02N'].map(x => `${SP}/pf-${x}.jpg`));
  await W.waitForFunction(() => document.querySelectorAll('#dsItems [data-it]').length === 3);
  await W.selectOption('#dsItems [data-it] >> nth=0 >> [data-f=kind]', 'plan'); await W.waitForTimeout(100);
  const [f2] = await Promise.all([W.waitForEvent('filechooser'), W.click('#dsAddF')]); await f2.setFiles(`${SP}/ban-ve-kt.pdf`); await W.waitForSelector('.ds-file');
  await W.click('#dsFoot summary'); await W.click('#dsSent'); await W.click('#dsBack'); await W.click('#dsNew');
  const [f3] = await Promise.all([W.waitForEvent('filechooser'), W.click('#dsAddP')]); await f3.setFiles(`${SP}/pf-F1_01.jpg`); await W.waitForSelector('#dsItems [data-it]'); await W.click('[data-act=closeSheet]');
  const ids = await W.evaluate(p => { const A = S.design.find(d => d.name === 'Phương án A'), B = S.design.find(d => d.name === 'Phương án B'); return { A: A.id, Aplan: A.items.find(i => i.kind === 'plan').photo, Arender: A.items.filter(i => i.kind === 'render').map(i => i.photo), B: B.items[0].photo }; }, pid);
  // Mốc tự hiện tài liệu
  await W.evaluate(p => openProgress(p), pid); await W.waitForSelector('.pg-gh');
  await openAll();
  const strips = await W.$$eval('.pg-t', rows => rows.map(r => [r.querySelector('.pg-nm').textContent.trim().slice(0, 30), (r.querySelector('.ds-strip') || {}).textContent || '']));
  const st = Object.fromEntries(strips);
  const k = n => Object.keys(st).find(x => x.startsWith(n));
  ok(/1 ảnh/.test(st[k('Khảo sát')]) && /3 ảnh/.test(st[k('Phối cảnh 3D')]) && /1 tệp/.test(st[k('Kiến trúc')]), `mốc tự hiện tài liệu: mặt bằng → ảnh mặt bằng; phối cảnh → ảnh 3D (A + B); hồ sơ → tệp PDF (${JSON.stringify(st)})`);
  await W.click('.pg-t:has-text("Phối cảnh 3D") .ds-strip'); await W.waitForSelector('.ds-tv');
  ok(await W.locator('.ds-tv').count() === 3 && !(await W.$('#pgN')), 'bấm dải 🎨: mở xem ảnh 3D (không mở nhầm màn sửa mốc)');
  await W.click('[data-act=closeSheet]');
  // Chốt A rồi xong mốc duyệt 3D (không cần chụp ảnh vì đã có ảnh 3D)
  await W.evaluate(id => { const d = S.design.find(x => x.id === id); d.status = 'chosen'; d.chosenAt = new Date().toISOString(); save(); }, ids.A);
  await W.evaluate(p => openProgress(p), pid); await W.waitForSelector('.pg-gh'); await openAll();
  const tid = await W.evaluate(p => tasksOf(p).find(t => /duyệt phối cảnh 3D/i.test(t.name)).id, pid);
  const [fc] = await Promise.all([W.waitForEvent('filechooser'), W.click(`[data-done="${tid}"]`)]); await fc.setFiles([]);
  await W.waitForFunction(id => S.tasks.find(t => t.id === id).done, tid, { timeout: 5000 }).catch(() => {});
  const t1 = await W.evaluate(id => S.tasks.find(t => t.id === id), tid);
  ok(t1.done && t1.dsRef && t1.dsRef.name === 'Phương án A' && t1.dsRef.v === 1, 'xong mốc "duyệt 3D" không cần chụp ảnh; app ghi lại: chủ nhà duyệt Phương án A bản 1');
  // Mốc thi công không có tài liệu thiết kế vẫn bắt buộc ảnh
  // Tệp đính kèm cho mốc "Bàn giao hồ sơ"
  const hid = await W.evaluate(p => tasksOf(p).find(t => /bàn giao hồ sơ/i.test(t.name)).id, pid);
  await W.click(`.pg-t:has-text("Bàn giao hồ sơ") [data-edit="${hid}"]`); await W.waitForSelector('#pgAddFl');
  const [ff] = await Promise.all([W.waitForEvent('filechooser'), W.click('#pgAddFl')]); await ff.setFiles(`${SP}/ban-ve-kt.pdf`); await W.waitForSelector('#pgFl .frow');
  await W.check('#pgDone'); await W.click('#pgSave'); await W.waitForTimeout(300);
  const t2 = await W.evaluate(id => S.tasks.find(t => t.id === id), hid);
  ok(t2.done && t2.files && t2.files.length === 1 && t2.dsRef && t2.dsRef.name === 'Phương án A', 'mốc "Bàn giao hồ sơ": đính kèm PDF, xong mốc không cần ảnh, ghi lại bộ hồ sơ Phương án A');
  ok(/📄 1/.test(await W.textContent(`.pg-t:has-text("Bàn giao hồ sơ")`)), 'dòng mốc hiện "📄 1" tệp đính kèm');
  // Báo cáo tuần + link khách: chỉ ảnh của phương án đã gửi / đã chốt
  await W.click('.pg-tabs [data-tab=rep]'); await W.waitForSelector('#wkDoc');
  await W.waitForFunction(() => document.querySelectorAll('#wkDoc .wr-dst img').length > 0, null, { timeout: 8000 }).catch(() => {});
  ok(await W.locator('#wkDoc .wr-dst img').count() === 2, 'báo cáo tuần: mốc duyệt 3D kèm 2 ảnh phối cảnh của Phương án A (không có ảnh phương án B chưa gửi)');
  const snap = await W.evaluate(p => shareSnapshot(p), pid);
  const ap = snap.tasks.find(t => /duyệt phối cảnh 3D/i.test(t.n)).ph;
  ok(ids.Arender.every(x => ap.includes(x)) && !ap.includes(ids.B) && !JSON.stringify(snap).includes('ban-ve-kt'), 'link khách: mốc duyệt 3D có ảnh 3D Phương án A, không có ảnh B, không có tệp PDF');
  // Đồng bộ + sao lưu tệp của mốc
  await W.evaluate(() => Sync.checkNow()); await W.waitForTimeout(2500);
  const W2 = await (await b.newContext()).newPage(); W2.on('pageerror', e => errs.push('máy 2: ' + e.message));
  await W2.goto(APP); await W2.evaluate(srv => localStorage.setItem('qlxd-sb', JSON.stringify({ url: srv, key: 'k'.repeat(40) })), SRV); await W2.reload();
  await W2.click('#nav >> text=Cài đặt'); await W2.fill('#sbEmail', 'chu@test.vn'); await W2.fill('#sbPass', 'matkhau123'); await W2.click('#sbLogin button[type=submit]'); await W2.waitForSelector('#syncChip.ok', { timeout: 15000 });
  await W2.waitForFunction(id => S.tasks.some(t => t.id === id && t.files), hid, { timeout: 15000 });
  ok(await W2.evaluate(async id => { const f = S.tasks.find(t => t.id === id).files[0]; const bl = await Sync.fetchFile(f.id); return !!bl && bl.size > 50; }, hid), 'máy 2: tải được tệp PDF đính kèm mốc');
  await W.click('[data-act=closeSheet]'); await W.click('#nav >> text=Cài đặt');
  const [dl] = await Promise.all([W.waitForEvent('download'), W.click('[data-act=backup]')]);
  const bk = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
  ok(!!bk.files[t2.files[0].id], 'file sao lưu có tệp đính kèm của mốc');
  console.log('ERRORS:', errs); await b.close();
})().catch(e => { console.error(e); process.exit(1); });
