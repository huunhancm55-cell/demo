// Sao lưu → xóa sạch → khôi phục: dữ liệu khớp 100% (kiểm tra khả năng khôi phục trước nâng cấp)
const { chromium } = require('playwright'); const fs = require('fs');
const APP = process.env.APP || 'http://localhost:8765/index.html';
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
(async () => {
  const b = await chromium.launch(), errs = [];
  const ctx = await b.newContext({ acceptDownloads: true }), W = await ctx.newPage();
  W.on('pageerror', e => errs.push(e.message)); W.on('dialog', d => d.accept());
  await W.goto(APP); await W.click('text=Xem thử dữ liệu mẫu'); await W.waitForTimeout(500);
  // Thêm 2 ảnh và 1 tệp để kiểm tra cả ảnh / tệp
  await W.evaluate(async () => { const c = document.createElement('canvas'); c.width = 40; c.height = 30; const g = c.getContext('2d'); g.fillStyle = '#c63'; g.fillRect(0, 0, 40, 30); for (const id of ['phA', 'phB']) await DB.set('photos', id, c.toDataURL('image/jpeg')); S.logs[0].photos = ['phA', 'phB']; save(); });
  const pick = () => W.evaluate(() => { const o = {}; for (const k of ['projects', 'quotes', 'logs', 'costs', 'docs', 'tasks', 'changes', 'materials', 'settings']) o[k] = S[k]; return JSON.stringify(o); });
  const before = await pick(), nPh = await W.evaluate(async () => (await new Promise(r => { const q = indexedDB.open('qlxd'); q.onsuccess = () => { const t = q.result.transaction('photos').objectStore('photos').count(); t.onsuccess = () => r(t.result); }; })));
  const [dl] = await Promise.all([W.waitForEvent('download'), W.evaluate(() => backup())]);
  const file = require('path').join(require('os').tmpdir(), 'hnax-t31-backup.json'); await dl.saveAs(file);
  const j = JSON.parse(fs.readFileSync(file, 'utf8'));
  ok(j.app === 'qlxd' && j.state.projects.length > 0, `file sao lưu hợp lệ: ${j.state.projects.length} dự án, ${Object.keys(j.photos).length} ảnh, ${(fs.statSync(file).size / 1024) | 0} KB`);
  // Xóa sạch dữ liệu máy
  await W.evaluate(async () => { for (const k of ['projects', 'quotes', 'logs', 'costs', 'docs', 'tasks', 'changes', 'materials']) S[k] = []; await DB.clear('photos'); save(); render(); });
  ok(await W.evaluate(() => S.projects.length === 0), 'đã xóa sạch dữ liệu trên máy');
  await W.evaluate(txt => restore(new File([txt], 'b.json', { type: 'application/json' })), fs.readFileSync(file, 'utf8')); await W.waitForTimeout(1500);
  const after = await pick();
  ok(after === before, 'khôi phục: dữ liệu khớp 100% với trước khi sao lưu');
  const nPh2 = await W.evaluate(async () => (await new Promise(r => { const q = indexedDB.open('qlxd'); q.onsuccess = () => { const t = q.result.transaction('photos').objectStore('photos').count(); t.onsuccess = () => r(t.result); }; })));
  ok(nPh2 === nPh, `ảnh khôi phục đủ: ${nPh2}/${nPh}`);
  await W.reload(); await W.waitForTimeout(800);
  ok(await pick() === before, 'tải lại trang: dữ liệu khôi phục vẫn còn (đã ghi IndexedDB)');
  console.log('ERRORS:', errs); await b.close();
})().catch(e => { console.error(e); process.exit(1); });
