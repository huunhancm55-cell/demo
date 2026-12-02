// Gửi khách xem phương án thiết kế qua link chủ nhà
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
  const pid = await W.evaluate(() => { const id = uid(); S.projects.unshift({ id, name: 'Nhà anh Tâm – thiết kế', client: 'Anh Tâm', address: 'Cà Mau', status: 'prep', contract: 0, photos: [] }); S.settings.hnax = { ...(S.settings.hnax || {}), enableDesignManager: true }; save(); render(); return id; });
  await W.click('#nav >> text=Dự án'); await W.click(`[data-act=dsOpen][data-id="${pid}"]`);
  // A: gửi khách; B: đang làm (không gửi)
  await W.click('#dsNew'); const [f1] = await Promise.all([W.waitForEvent('filechooser'), W.click('#dsAddP')]); await f1.setFiles(['EXT_01', 'GF_01'].map(x => `${SP}/pf-${x}.jpg`));
  await W.waitForFunction(() => document.querySelectorAll('#dsItems [data-it]').length === 2);
  await W.fill('#dsItems [data-it] >> nth=1 >> [data-f=room]', 'Phòng khách'); await W.dispatchEvent('#dsItems [data-it] >> nth=1 >> [data-f=room]', 'change');
  await W.fill('#dsNote', 'Mặt tiền lam gỗ, tầng trệt thông thoáng'); await W.dispatchEvent('#dsNote', 'change');
  const [f2] = await Promise.all([W.waitForEvent('filechooser'), W.click('#dsAddF')]); await f2.setFiles(`${SP}/ban-ve-kt.pdf`); await W.waitForSelector('.ds-file');
  await W.click('#dsFoot summary'); await W.click('#dsSent'); await W.click('#dsBack');
  await W.click('#dsNew'); const [f3] = await Promise.all([W.waitForEvent('filechooser'), W.click('#dsAddP')]); await f3.setFiles(`${SP}/pf-F1_01.jpg`); await W.waitForSelector('#dsItems [data-it]'); await W.click('#dsBack');
  ok(/Link cho khách \(1\)/.test(await W.textContent('#dsFoot')), 'màn Thiết kế có nút "🔗 Link cho khách (1)" — 1 phương án đã gửi');
  await W.click('[data-act=dsLink]'); await W.waitForFunction(p => proj(p).share && proj(p).share.on && proj(p).share.at, pid, { timeout: 20000 });
  const link = await W.evaluate(p => shareLink(proj(p)), pid), tok = /#([a-z0-9]+)/.exec(link)[1];
  ok(await W.evaluate(() => navigator.clipboard.readText()) === link, 'bấm 1 lần: tạo link chủ nhà + sao chép sẵn để dán Zalo');
  const data = await (await fetch(`${SRV}/storage/v1/object/public/share/${tok}/data.json`)).json(), txt = JSON.stringify(data);
  ok(data.designs.length === 1 && data.designs[0].name === 'Phương án A' && data.designs[0].items.length === 2 && !/Phương án B/.test(txt) && !/ban-ve-kt|\.pdf|contract|budget/.test(txt), 'dữ liệu link: chỉ phương án A (đã gửi), 2 ảnh, không có phương án B, tệp PDF, giá');
  const st = await (await fetch(SRV + '/__stats')).json();
  ok(data.designs[0].items.every(i => st.objects.includes(`share/${tok}/${i.ph}.jpg`)), 'ảnh phương án đã tải lên link');
  // Khách mở trên iPhone
  const C = await (await b.newContext({ ...devices['iPhone 14'] })).newPage(); C.on('pageerror', e => errs.push('khách: ' + e.message));
  await C.goto(link); await C.waitForSelector('.xv-ds');
  const page = await C.textContent('#xv');
  ok(/Phương án thiết kế/.test(page) && /Phương án A/.test(page) && /Gửi anh \/ chị xem/.test(page) && /Phòng khách/.test(page) && /lam gỗ/.test(page), 'khách thấy "Phương án thiết kế": tên, ghi chú, ảnh kèm loại / phòng');
  ok(!(await C.$('.xv-bar')) && !/Các giai đoạn thi công|Khởi công/.test(page), 'công trình chưa thi công: không hiện khung tiến độ trống');
  await C.waitForFunction(() => [...document.querySelectorAll('.xv-dsg img')].every(i => i.complete && i.naturalWidth > 0));
  await C.click('.xv-dsg img >> nth=0'); ok(await C.isVisible('#lb'), 'chạm ảnh → xem ảnh lớn');
  await C.click('#lb'); await C.screenshot({ path: SP + '/t43-khach.png', fullPage: true });
  // Chốt phương án → link cập nhật
  await W.click('.ds-card:has-text("Phương án A")'); await W.click('#dsChoose'); await W.click('#dsBack'); await W.click('[data-act=dsLink]');
  await W.waitForTimeout(2500);
  await C.reload(); await C.waitForSelector('.xv-ds');
  ok(/Đã chốt/.test(await C.textContent('.xv-ds')), 'chốt phương án → khách thấy "Đã chốt"');
  // Công trình đang thi công: link tiến độ vẫn như cũ
  const sid = await W.evaluate(() => S.projects.find(p => /4 tầng/.test(p.name)).id);
  await W.evaluate(async p => { await Share.enable(p); }, sid);
  const C2 = await (await b.newContext({ ...devices['iPhone 14'] })).newPage(); await C2.goto(await W.evaluate(p => shareLink(proj(p)), sid)); await C2.waitForSelector('.xv-bar');
  ok(!(await C2.$('.xv-ds')) && /Các giai đoạn thi công/.test(await C2.textContent('#xv')), 'công trình chưa có phương án gửi khách: link tiến độ y như cũ');
  console.log('ERRORS:', errs); await b.close();
})().catch(e => { console.error(e); process.exit(1); });
