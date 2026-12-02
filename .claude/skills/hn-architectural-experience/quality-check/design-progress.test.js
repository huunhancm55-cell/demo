// Thiết kế trong Tiến độ: mẫu tiến độ thiết kế, tab Thiết kế, báo cáo tuần + tin Zalo kèm phương án, link khách
const { chromium, devices } = require('playwright');
const SP = process.argv[2], APP = 'http://localhost:8765/index.html', SRV = 'http://localhost:8766';
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
(async () => {
  const b = await chromium.launch(), errs = [];
  const W = await (await b.newContext({ viewport: { width: 1280, height: 900 }, permissions: ['clipboard-read', 'clipboard-write'] })).newPage();
  W.on('pageerror', e => errs.push('owner: ' + e.message)); W.on('dialog', d => d.accept());
  await W.goto(APP); await W.evaluate(srv => localStorage.setItem('qlxd-sb', JSON.stringify({ url: srv, key: 'k'.repeat(40) })), SRV); await W.reload();
  await W.click('text=Xem thử dữ liệu mẫu');
  await W.click('#nav >> text=Cài đặt'); await W.fill('#sbEmail', 'chu@test.vn'); await W.fill('#sbPass', 'matkhau123'); await W.click('#sbLogin button[type=submit]'); await W.waitForSelector('#syncChip.ok', { timeout: 15000 });
  const pid = await W.evaluate(() => { const id = uid(); S.projects.unshift({ id, name: 'Nhà anh Tâm – thiết kế', client: 'Anh Tâm', address: 'Cà Mau', status: 'active', contract: 0, photos: [] }); S.settings.hnax = { ...(S.settings.hnax || {}), enableDesignManager: true }; save(); render(); return id; });
  // Lập tiến độ thiết kế
  await W.click('#nav >> text=Dự án'); await W.evaluate(p => openProgress(p), pid);
  await W.selectOption('#pgSrc', 'dsg'); await W.waitForSelector('#pgRows .pg-sr');
  ok(await W.locator('#pgRows .pg-sr').count() === 5, 'mẫu tiến độ thiết kế: 5 mốc / 3 giai đoạn theo báo giá, sửa được như tiến độ thi công');
  await W.click('#pgCreate'); await W.waitForTimeout(500);
  const plan = await W.evaluate(p => tasksOf(p).map(t => t.group + '|' + t.name), pid);
  ok(plan.length === 5 && plan[0].startsWith('Giai đoạn 1 – Mặt bằng|Khảo sát') && plan[4].startsWith('Giai đoạn 3 – Hồ sơ thiết kế|'), 'tạo kế hoạch: Mặt bằng → Phối cảnh 3D → Hồ sơ thiết kế');
  await W.evaluate(p => { const t = tasksOf(p)[0]; t.done = true; t.doneDate = today(); save(); render(); }, pid);
  await W.click('[data-act=closeSheet]');
  // Phương án A gửi khách
  await W.evaluate(p => dsOpen(p), pid); await W.click('#dsNew');
  const [f1] = await Promise.all([W.waitForEvent('filechooser'), W.click('#dsAddP')]); await f1.setFiles([`${SP}/pf-EXT_01.jpg`]);
  await W.waitForSelector('#dsItems [data-it]'); await W.fill('#dsNote', 'Mặt tiền lam gỗ'); await W.dispatchEvent('#dsNote', 'change');
  await W.click('#dsFoot summary'); await W.click('#dsSent'); await W.click('[data-act=closeSheet]');
  // Tab Thiết kế trong Tiến độ
  await W.evaluate(p => openProgress(p), pid);
  ok(await W.isVisible('.pg-tabs [data-tab=ds]'), 'màn Tiến độ có tab "🖌 Thiết kế"');
  await W.click('.pg-tabs [data-tab=ds]'); await W.waitForSelector('#pgBody .ds-card');
  ok(/Phương án A/.test(await W.textContent('#pgBody')) && await W.isVisible('#pgFoot [data-act=dsLink]'), 'tab Thiết kế: thấy phương án + nút Link cho khách, Mở Thiết kế');
  // Báo cáo tuần
  await W.click('.pg-tabs [data-tab=rep]'); await W.waitForSelector('#wkDoc');
  await W.waitForFunction(() => /PHƯƠNG ÁN THIẾT KẾ/.test(document.querySelector('#wkDoc').textContent));
  const doc = await W.textContent('#wkDoc');
  ok(/PHƯƠNG ÁN THIẾT KẾ/.test(doc) && /Phương án A/.test(doc) && /Gửi anh \/ chị xem/.test(doc) && /cập nhật trong tuần/.test(doc) && /Khảo sát, đo đạc/.test(doc), 'báo cáo tuần: tiến độ thiết kế (bước đã xong) + mục PHƯƠNG ÁN THIẾT KẾ có ảnh');
  await W.waitForFunction(() => document.querySelector('#wkDoc .wr-ds img'), null, { timeout: 8000 });
  await W.locator('#wkDoc').screenshot({ path: SP + '/t44-report.png' });
  await W.click('#shOn'); await W.waitForFunction(p => proj(p).share && proj(p).share.on, pid, { timeout: 20000 }); await W.waitForTimeout(500);
  await W.click('.pg-tabs [data-tab=rep]').catch(() => {}); await W.waitForSelector('#wkCopy');
  await W.click('#wkCopy'); await W.waitForTimeout(300);
  const msg = await W.evaluate(() => navigator.clipboard.readText());
  ok(/Phương án thiết kế:\n• Phương án A \(v1\) – gửi anh\/chị xem, cập nhật trong tuần/.test(msg) && /xem\.html#/.test(msg), 'tin nhắn Zalo: có mục "Phương án thiết kế" + link xem chi tiết');
  // Khách mở link: thấy cả tiến độ thiết kế lẫn phương án
  const link = await W.evaluate(p => shareLink(proj(p)), pid);
  const C = await (await b.newContext({ ...devices['iPhone 14'] })).newPage(); C.on('pageerror', e => errs.push('khách: ' + e.message));
  await C.goto(link); await C.waitForSelector('.xv-ds');
  const page = await C.textContent('#xv');
  ok(/Phương án thiết kế/.test(page) && /Giai đoạn 1 – Mặt bằng/.test(page) && await C.isVisible('.xv-bar'), 'khách mở link: thấy phương án + tiến độ thiết kế (% hoàn thành, các giai đoạn)');
  await C.screenshot({ path: SP + '/t44-khach.png', fullPage: true });
  console.log(msg.split('\n').slice(0, 14).join(' | '));
  console.log('ERRORS:', errs); await b.close();
})().catch(e => { console.error(e); process.exit(1); });
