// Công trình mẫu (HN-AX, cờ enablePortfolio): bật cờ → thêm mẫu → tạo link → khách xem → không lộ dữ liệu nội bộ → thu hồi
const { chromium, devices } = require('playwright');
const SP = process.argv[2] || '/tmp/claude-0/-home-user-demo/a4d52b7f-1e27-5510-8e00-b831b6a37f57/scratchpad', APP = 'http://localhost:8765/index.html', SRV = 'http://localhost:8766';
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
(async () => {
  const b = await chromium.launch(), errs = [];
  const W = await (await b.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
  W.on('pageerror', e => errs.push('owner: ' + e.message)); W.on('dialog', d => d.accept());
  await W.goto(APP); await W.evaluate(srv => localStorage.setItem('qlxd-sb', JSON.stringify({ url: srv, key: 'k'.repeat(40) })), SRV); await W.reload();
  await W.click('text=Xem thử dữ liệu mẫu');
  await W.click('#nav >> text=Cài đặt'); await W.waitForTimeout(300);
  await W.fill('#sbEmail', 'chu@test.vn'); await W.fill('#sbPass', 'matkhau123'); await W.click('#sbLogin button[type=submit]'); await W.waitForSelector('#syncChip.ok', { timeout: 15000 });
  // Cờ mặc định tắt
  ok(await W.isVisible('#hnaxCard') && !(await W.$('#pfCard')), 'Cài đặt có "Tính năng thử nghiệm"; Công trình mẫu mặc định TẮT (không hiện)');
  ok(await W.evaluate(() => !hnaxOn('enablePortfolio') && !hnaxOn('enableCinematicTour')), 'mọi cờ mặc định tắt');
  ok(await W.evaluate(() => typeof shareSnapshot === 'function' && !('mau' in shareSnapshot(S.projects[0].id))), 'cờ tắt: link chủ nhà không đổi (không có mục công trình mẫu)');
  await W.click('#hnaxCard summary').catch(() => {});
  await W.click('[data-act=hnaxFlag][data-id=enablePortfolio]'); await W.waitForSelector('#pfCard');
  ok(true, 'bật cờ → hiện thẻ Công trình mẫu');
  ok(await W.locator('[data-act=hnaxFlag][data-id=enableHiggsfield]').isDisabled(), 'cờ chưa làm (tạo video AI…) bị khóa, không bật được');
  // Tắt khẩn cấp
  await W.click('#hnaxCard summary').catch(() => {});
  if (!(await W.isVisible('[data-id=killSwitch]'))) await W.click('#hnaxCard summary');
  await W.click('[data-act=hnaxFlag][data-id=killSwitch]'); await W.waitForTimeout(300);
  ok(!(await W.$('#pfCard')) && await W.evaluate(() => !hnaxOn('enablePortfolio')), 'tắt khẩn cấp → Công trình mẫu biến mất ngay');
  if (!(await W.isVisible('[data-id=killSwitch]'))) await W.click('#hnaxCard summary');
  await W.click('[data-act=hnaxFlag][data-id=killSwitch]'); await W.waitForSelector('#pfCard');
  // Thêm công trình mẫu mới
  await W.click('[data-act=openPortfolio]'); await W.waitForSelector('#pfAdd');
  await W.click('#pfAdd'); await W.click('#pfNext');
  await W.fill('#scT', 'Nhà phố 2 tầng hiện đại – Phường 5'); await W.fill('#scSt', 'Hiện đại'); await W.fill('#scSc', '1 trệt 1 lầu'); await W.fill('#scL', '5 × 16 m'); await W.fill('#scA', '150'); await W.fill('#scP', 'TP. Cà Mau'); await W.fill('#scY', '2026');
  await W.fill('#scS', 'Mặt tiền lam gỗ, phòng khách thông bếp, cầu thang thẳng dọc tường.'); await W.fill('#scTour', 'https://claude.ai/artifact/6NRkVjF7rBTrLd6EX29sWh');
  const [fc] = await Promise.all([W.waitForEvent('filechooser'), W.click('#scAdd')]); await fc.setFiles(['EXT_01', 'GF_01', 'F1_01', 'EXT_02N'].map(f => `${SP}/pf-${f}.jpg`));
  await W.waitForFunction(() => document.querySelectorAll('#scPh .pf-ph.on').length === 4, null, { timeout: 15000 });
  ok(true, 'thêm 4 ảnh phối cảnh (tự chọn sẵn, đánh số thứ tự)');
  await W.click('#scPh .pf-ph >> nth=3 >> .pf-star'); // ảnh đêm làm bìa
  ok(await W.evaluate(() => document.querySelector('#scPh .pf-ph.cover i').textContent === '1'), '★ đặt ảnh bìa → ảnh đó lên đầu');
  await W.click('#scPh .pf-ph >> nth=2 >> img'); // bỏ 1 ảnh
  await W.click('#pfSave'); await W.waitForSelector('.pf-row');
  const sc1 = await W.evaluate(() => S.projects.find(p => p.showcase && /2 tầng/.test(p.showcase.title)));
  ok(sc1 && sc1.showcase.photos.length === 3 && sc1.status === 'done' && sc1.photos.length === 4, 'lưu: 3 ảnh trưng bày, công trình mới xếp vào Lưu trữ, ảnh nằm trong ảnh dự án (đồng bộ được)');
  // Thêm dự án có sẵn (Nhà phố 4 tầng) với phong cách khác
  await W.click('#pfAdd'); const pid = await W.evaluate(() => S.projects.find(p => /Nhà phố 4 tầng/.test(p.name)).id);
  await W.selectOption('#pfProj', pid); await W.click('#pfNext');
  ok(await W.inputValue('#scT') === await W.evaluate(id => proj(id).name, pid), 'chọn dự án có sẵn: tên điền sẵn');
  await W.fill('#scT', 'Nhà phố 4 tầng tân cổ điển'); await W.fill('#scSt', 'Tân cổ điển'); await W.fill('#scSc', '1 trệt 3 lầu');
  const [fc2] = await Promise.all([W.waitForEvent('filechooser'), W.click('#scAdd')]); await fc2.setFiles([`${SP}/pf-GF_01.jpg`]);
  await W.waitForFunction(() => document.querySelectorAll('#scPh .pf-ph.on').length >= 1);
  await W.click('#pfSave'); await W.waitForFunction(() => document.querySelectorAll('.pf-row').length === 2);
  await W.click('[data-pfu="1"]'); await W.waitForTimeout(200);
  ok(/4 tầng/.test(await W.textContent('.pf-row >> nth=0')), 'sắp xếp thứ tự bằng ↑ ↓');
  // Tạo link
  await W.fill('#pfIntro', 'Một số công trình Hữu Nhân đã thiết kế.'); await W.dispatchEvent('#pfIntro', 'change');
  await W.click('#pfPub'); await W.waitForSelector('#pfCopy', { timeout: 20000 });
  const link = await W.evaluate(() => portfolioLink());
  ok(/mau\.html#[a-z0-9]{18}&s=/.test(link), 'tạo link công trình mẫu: ' + link.replace(/#.*/, '#…'));
  const data = await (await fetch(SRV + '/storage/v1/object/public/share/' + /#([a-z0-9]+)/.exec(link)[1] + '/data.json')).json();
  const txt = JSON.stringify(data);
  const P4 = await W.evaluate(id => proj(id), pid);
  ok(data.items.length === 2 && !/"(client|address|budget|cost|price|amount|projectId|id)"\s*:/.test(txt) && !txt.includes(P4.client) && !(P4.address && txt.includes(P4.address)) && !txt.includes(pid),
    'dữ liệu link: 2 công trình, KHÔNG có tên chủ nhà / địa chỉ / ngân sách / mã dự án');
  const stats = await (await fetch(SRV + '/__stats')).json();
  ok(data.photos.every(id => stats.objects.includes(`share/${/#([a-z0-9]+)/.exec(link)[1]}/${id}.jpg`)), `đã tải ${data.photos.length} ảnh lên link`);
  // Khách mở trên điện thoại
  const C = await (await b.newContext({ ...devices['iPhone 14'] })).newPage(); C.on('pageerror', e => errs.push('khách: ' + e.message));
  await C.goto(link); await C.waitForSelector('.item');
  ok(await C.locator('.item').count() === 2 && /Một số công trình/.test(await C.textContent('.intro')), 'khách: thấy 2 công trình + lời giới thiệu');
  ok(await C.locator('.chips button').count() === 3, 'lọc theo phong cách: Tất cả / Tân cổ điển / Hiện đại');
  await C.click('.chips button:has-text("Hiện đại")'); ok(await C.locator('.item').count() === 1, 'lọc "Hiện đại" → 1 công trình');
  await C.click('.item'); await C.waitForSelector('#dt:not([hidden]) .specs');
  const spec = await C.textContent('.specs');
  ok(/5 × 16 m/.test(spec) && /150 m²/.test(spec) && /TP\. Cà Mau/.test(spec) && await C.locator('.gal figure').count() === 3, 'chi tiết: thông số + 3 ảnh lớn');
  ok(await C.isVisible('a.btn.pri:has-text("Tham quan 3D")'), 'có nút Tham quan 3D');
  await C.waitForFunction(() => [...document.querySelectorAll('.gal img')].slice(0, 1).every(i => i.complete && i.naturalWidth > 0));
  await C.screenshot({ path: SP + '/t34-detail.png' });
  const deep = C.url(); await C.reload(); await C.waitForSelector('#dt:not([hidden]) .specs');
  ok(/&i=/.test(deep), 'gửi link thẳng tới 1 công trình (mở lại vẫn đúng công trình)');
  await C.click('[data-back]'); await C.waitForSelector('#dt[hidden]', { state: 'attached' });
  await C.screenshot({ path: SP + '/t34-list.png' });
  // Link tiến độ của chủ nhà có nút xem công trình mẫu
  const sharePid = await W.evaluate(() => S.projects.find(p => /Nhà phố 4 tầng/.test(p.name)).id);
  await W.evaluate(async id => { await Share.enable(id); }, sharePid);
  const sl = await W.evaluate(id => shareLink(proj(id)), sharePid);
  const X = await (await b.newContext({ ...devices['iPhone 14'] })).newPage(); await X.goto(sl); await X.waitForSelector('.xv-mau');
  ok(/mau\.html#/.test(await X.getAttribute('.xv-mau', 'href')), 'link tiến độ của chủ nhà có nút "Xem các công trình mẫu"');
  // Thu hồi
  await W.click('#pfOff'); await W.waitForSelector('#pfPub:has-text("Tạo link")');
  await C.goto(link.replace(/&i=.*/, '')); await C.reload(); await C.waitForSelector('.err');
  ok(/không còn chia sẻ/.test(await C.textContent('.err')), 'thu hồi: link cũ không xem được nữa');
  ok(await W.evaluate(() => !S.settings.portfolio.token), 'tạo lại sẽ dùng mã mới (link cũ không sống lại)');
  console.log('ERRORS:', errs); await b.close();
})().catch(e => { console.error(e); process.exit(1); });
