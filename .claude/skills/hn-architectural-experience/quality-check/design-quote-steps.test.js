// Tiến độ thiết kế theo báo giá thiết kế + quy trình 7 bước cho khách
const { chromium, devices } = require('playwright');
const SP = process.argv[2], APP = 'http://localhost:8765/index.html', SRV = 'http://localhost:8766';
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
(async () => {
  const b = await chromium.launch(), errs = [];
  const W = await (await b.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
  W.on('pageerror', e => errs.push('owner: ' + e.message)); W.on('dialog', d => d.accept());
  await W.goto(APP); await W.evaluate(srv => localStorage.setItem('qlxd-sb', JSON.stringify({ url: srv, key: 'k'.repeat(40) })), SRV); await W.reload();
  await W.click('text=Xem thử dữ liệu mẫu');
  await W.click('#nav >> text=Cài đặt'); await W.fill('#sbEmail', 'chu@test.vn'); await W.fill('#sbPass', 'matkhau123'); await W.click('#sbLogin button[type=submit]'); await W.waitForSelector('#syncChip.ok', { timeout: 15000 });
  // Dự án đang thiết kế + hợp đồng thiết kế (30/40/30)
  const pid = await W.evaluate(() => {
    const id = uid(); S.projects.unshift({ id, name: 'Biệt thự chị Nhi – thiết kế', client: 'Chị Nhi', address: 'Cái Nước', status: 'active', photos: [] });
    S.quotes.push({ id: uid(), projectId: id, form: 'design', no: 'BG-TK-01', date: today(), status: 'approved', title: 'Báo giá thiết kế kiến trúc', items: [{ name: 'Tầng trệt', unit: 'm²', area: 200, coef: 100, qty: 200, price: 200000 }, { name: 'Tầng lầu', unit: 'm²', area: 200, coef: 100, qty: 200, price: 200000 }, { name: 'Mái ngói', unit: 'm²', area: 200, coef: 30, qty: 60, price: 200000 }],
      ct: { form: 'design', no: 'HĐTK-01', date: today(), pay: JSON.parse(JSON.stringify(FORMS.design.pay)) } });
    save(); render(); return id;
  });
  await W.evaluate(p => openProgress(p), pid);
  ok(await W.inputValue('#pgSrc') !== 'dsg' && /Hợp đồng HĐTK-01/.test(await W.textContent('#pgSrc')), 'lập tiến độ: gợi ý theo hợp đồng thiết kế HĐTK-01');
  await W.waitForSelector('#pgRows .pg-sr');
  const rows = await W.$$eval('#pgRows .pg-sr', els => els.map(e => [...e.querySelectorAll('input')].map(i => i.value).filter(v => v && v !== 'on').join(' | ')));
  ok(rows.length === 5 && /Khảo sát, đo đạc/.test(rows[0]) && /\| 10$/.test(rows[0]) && /Phối cảnh 3D mặt tiền/.test(rows[1]) && /\| 15$/.test(rows[1]) && /duyệt phối cảnh 3D/i.test(rows[2]) && /\| 20$/.test(rows[3]) && /bàn giao hồ sơ/i.test(rows[4]), `5 mốc theo 3 giai đoạn của báo giá, số ngày lấy mức cao (10 / 15 / 20): ${rows.join(' ; ')}`);
  ok(!(await W.$('#pgPrep')) && !rows.some(r => /Nhận mặt bằng|bàn giao công trình/i.test(r)), 'không chèn mốc "Chuẩn bị / Bàn giao công trình" của thi công');
  await W.click('#pgCreate'); await W.waitForTimeout(500);
  const g = await W.evaluate(p => [...new Set(tasksOf(p).map(t => t.group))], pid);
  ok(g.join(' → ') === 'Giai đoạn 1 – Mặt bằng → Giai đoạn 2 – Phối cảnh 3D → Giai đoạn 3 – Hồ sơ thiết kế', '3 giai đoạn: Mặt bằng → Phối cảnh 3D → Hồ sơ thiết kế');
  const ps = await W.evaluate(p => payStages(p).stages.map(s => s.state + ':' + (s.task ? s.task.name : s.link)), pid);
  ok(ps[0].startsWith('due:sign') && /^wait:.*duyệt phối cảnh 3D/i.test(ps[1]) && /^wait:.*bàn giao hồ sơ/i.test(ps[2]), `lịch thu 30/40/30 tự gắn mốc: ${ps.join(' ; ')}`);
  await W.evaluate(p => { const t = tasksOf(p).find(x => /duyệt phối cảnh 3D/i.test(x.name)); t.done = true; t.doneDate = today(); save(); render(); }, pid);
  ok(await W.evaluate(p => dueStages(p).some(s => s.pct === 40), pid), 'chủ nhà duyệt 3D (xong mốc) → app nhắc "đến hạn thu" đợt 40%');
  await W.click('[data-act=closeSheet]');
  // Mẫu tiến độ thiết kế chung
  const p2 = await W.evaluate(() => { const id = uid(); S.projects.unshift({ id, name: 'Nhà phố – thiết kế (không báo giá)', status: 'prep', photos: [] }); save(); render(); return id; });
  await W.evaluate(p => openProgress(p), p2); await W.selectOption('#pgSrc', 'dsg'); await W.waitForSelector('#pgRows .pg-sr');
  ok(await W.locator('#pgRows .pg-sr').count() === 5, 'mẫu tiến độ thiết kế chung = 3 giai đoạn theo báo giá thiết kế mặc định (5 mốc)');
  await W.click('[data-act=closeSheet]');
  // Quy trình 7 bước trên link chủ nhà
  const sid = await W.evaluate(() => S.projects.find(p => /4 tầng/.test(p.name)).id);
  const st = await W.evaluate(p => [buildSteps(p), shareSnapshot(p).steps], sid);
  ok(st[0] && st[0].cur >= 4 && st[0].cur <= 6 && st[1].cur === st[0].cur, `công trình đang thi công: đang ở bước ${st[0].cur} trong quy trình 7 bước`);
  ok(await W.evaluate(p => { const x = buildSteps(p); return x && x.v === 'full' && x.cur === 3; }, pid), 'công trình nhận thiết kế: quy trình thiết kế & thi công, đang ở bước 3 (lên mặt bằng)');
  await W.evaluate(async p => { await Share.enable(p); }, sid);
  const C = await (await b.newContext({ ...devices['iPhone 14'] })).newPage(); C.on('pageerror', e => errs.push('khách: ' + e.message));
  await C.goto(await W.evaluate(p => shareLink(proj(p)), sid)); await C.waitForSelector('.xv-steps');
  const sx = await C.textContent('.xv-steps');
  ok(await C.locator('.xv-steps li').count() === 7 && /Đang ở bước này/.test(sx) && await C.locator('.xv-steps li.ok').count() === st[0].cur - 1, 'khách: quy trình 7 bước, các bước đã qua đánh dấu xong, bước hiện tại có nhãn');
  await C.locator('.xv-steps').screenshot({ path: SP + '/t46-steps.png' });
  // Hoàn thành hết → bước 7 + hạn bảo hành
  const w = await W.evaluate(p => { tasksOf(p).forEach(t => { t.done = true; t.doneDate = '2026-11-30'; }); save(); return buildSteps(p); }, sid);
  ok(w.v === 'build' && w.cur === 7 && w.done && w.warrantyTo === '2027-11-30', `bàn giao xong → bước 7, bảo hành tới ${w.warrantyTo} (12 tháng)`);
  // Trang công trình mẫu
  await W.evaluate(async p => { const pr = proj(p); pr.showcase = { on: true, key: 'k1', title: 'Nhà phố mẫu', photos: [], cover: '' }; }, sid);
  const pf = await W.evaluate(async () => { try { await Portfolio.publish(); return portfolioLink(); } catch (e) { return 'ERR ' + e.message; } });
  if (/^http/.test(pf)) { await C.goto(pf); await C.waitForSelector('.mau-steps'); ok(await C.locator('.mau-steps li').count() === 7 && /Bàn giao & bảo hành/.test(await C.textContent('.mau-steps')), 'trang Công trình mẫu: quy trình "Đã có bản vẽ" 7 bước');
    await C.click('[data-proc=full]'); ok(await C.locator('.mau-steps li').count() === 11 && /Phối cảnh 3D/.test(await C.textContent('.mau-steps')), 'bấm "Thiết kế & thi công": 11 bước (5 bước thiết kế + 6 bước thi công)'); await C.locator('.mau-steps').screenshot({ path: SP + '/t48-mau.png' }); }
  else ok(false, 'không tạo được link công trình mẫu: ' + pf);
  console.log('ERRORS:', errs); await b.close();
})().catch(e => { console.error(e); process.exit(1); });
