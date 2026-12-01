// Cinematic Tour Engine — kiểm thử hiệu ứng chuyển cảnh (dữ liệu minh họa)
const { chromium, devices } = require('playwright'); const fs = require('fs'); const { execFileSync } = require('child_process');
const URL0 = (process.env.TOUR || 'http://localhost:8765/tour/demo.html');
const SP = require('path').join(require('os').tmpdir(), 'hnax-t32');
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
fs.rmSync(SP, { recursive: true, force: true }); fs.mkdirSync(SP + '/shots', { recursive: true });
const st = P => P.evaluate(() => ({ state: tour.state, cur: tour.cur, busy: tour.busy }));
const waitReady = (P, id, ms = 30000) => P.waitForFunction(id => tour.state === 'READY' && !tour.busy && (!id || tour.cur === id), id, { timeout: ms });
// Chụp liên tục trong lúc chuyển cảnh, rồi đo độ sáng trung bình từng khung (ffmpeg signalstats)
async function filmTransition(P, tag, fn) {
  const dir = `${SP}/shots/${tag}`; fs.mkdirSync(dir, { recursive: true });
  let n = 0, run = true;
  const loop = (async () => { while (run) { await P.screenshot({ path: `${dir}/${String(n++).padStart(3, '0')}.png`, type: 'png' }); } })();
  await fn(); run = false; await loop;
  const out = execFileSync('sh', ['-c', `ffmpeg -hide_banner -nostats -framerate 10 -i "${dir}/%03d.png" -vf signalstats,metadata=print:key=lavfi.signalstats.YAVG -f null - 2>&1 | grep -o "YAVG=[0-9.]*" | cut -d= -f2`]).toString().trim().split('\n').map(Number);
  return { n, min: Math.min(...out), avg: out.reduce((a, b) => a + b, 0) / out.length };
}
(async () => {
  const b = await chromium.launch(), errs = [];
  // ---------- Máy tính 1280×720, có quay màn hình làm minh chứng ----------
  const ctx = await b.newContext({ viewport: { width: 1280, height: 720 }, recordVideo: { dir: SP + '/rec-desktop', size: { width: 1280, height: 720 } } });
  const P = await ctx.newPage(); P.on('pageerror', e => errs.push(e.message)); P.on('console', m => m.type() === 'error' && errs.push(m.text()));
  await P.goto(URL0); await waitReady(P, 'EXT_01');
  const fmt = await P.evaluate(() => tour.fmt);
  ok(['mp4', 'webm'].includes(fmt), 'tự chọn định dạng trình duyệt phát được: ' + fmt);
  ok(await P.locator('.hnt-h:visible').count() >= 1 && /Toàn cảnh mặt tiền/.test(await P.textContent('.hnt-title')), 'scene đầu: ảnh chuẩn + hotspot + tiêu đề');
  ok(await P.isVisible('.hnt-badge') && /minh họa/i.test(await P.textContent('.hnt-badge')), 'ghi rõ "Dữ liệu minh họa"');
  // Hotspot đúng vị trí trên màn 16:9: tọa độ chuẩn hóa × kích thước
  const hp = await P.evaluate(() => { const b = document.querySelector('.hnt-h.go'), r = b.querySelector('i').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, nx: +b.dataset.x, ny: +b.dataset.y }; });
  ok(Math.abs(hp.x - hp.nx * 1280) < 2 && Math.abs(hp.y - hp.ny * 720) < 2, `hotspot "Lối vào" đúng tọa độ (${hp.x | 0},${hp.y | 0})`);
  // 1 đoạn: EXT_01 → EXT_02, bấm hotspot
  const f1 = await filmTransition(P, 'T01', async () => { await P.click('.hnt-h.go >> nth=0'); await waitReady(P, 'EXT_02'); });
  const log1 = await P.evaluate(() => tour.log.map(x => x[1]));
  ok(['PRELOADING', 'PLAYING', 'COMPLETED', 'READY'].every(s => log1.includes(s)) && !log1.includes('ERROR') && !log1.includes('FALLBACK'), 'T01: PRELOADING → PLAYING → COMPLETED → READY');
  ok(f1.min > 25, `T01 không có khung đen: ${f1.n} ảnh chụp, độ sáng thấp nhất ${f1.min.toFixed(1)} / 255 (TB ${f1.avg.toFixed(0)})`);
  // Nhiều chặng: EXT_02 → phòng ngủ lầu 1 (qua phòng khách, cầu thang, sảnh lầu)
  await P.evaluate(() => { tour.log.length = 0; });
  const f2 = await filmTransition(P, 'multi', async () => { await P.evaluate(() => tour.goTo('F1_01')); await waitReady(P, 'F1_01', 60000); });
  const played = await P.evaluate(() => tour.log.filter(x => x[1] === 'PLAYING').map(x => x[2]));
  ok(played.join(',') === 'T02,T04,T06,T07', 'đi nhiều chặng theo Camera Graph: ' + played.join(' → '));
  ok(f2.min > 25, `nhiều chặng không có khung đen: ${f2.n} ảnh chụp, thấp nhất ${f2.min.toFixed(1)}`);
  ok(/Phòng ngủ chính/.test(await P.textContent('.hnt-title')) && /Lầu 1/.test(await P.textContent('.hnt-floor')), 'tới Phòng ngủ chính · Lầu 1');
  // Chiều ngược: phòng ngủ → phòng khách dùng video quay ngược riêng
  await P.evaluate(() => { tour.log.length = 0; });
  await P.evaluate(() => tour.goTo('GF_01')); await waitReady(P, 'GF_01', 60000);
  const back = await P.evaluate(() => tour.log.filter(x => x[1] === 'PLAYING').map(x => x[2]));
  ok(back.join(',') === 'T07 ←,T06 ←,T04 ←', 'chiều ngược dùng đoạn đảo: ' + back.join(' → '));
  // Khóa điều hướng khi đang chuyển + Bỏ qua
  await P.evaluate(() => { tour.log.length = 0; window._r = tour.goTo('GF_02'); });
  await P.waitForFunction(() => tour.state === 'PLAYING');
  ok(await P.evaluate(() => tour.goTo('EXT_01')) === false, 'đang chuyển cảnh: lệnh đi chỗ khác bị khóa (không chồng video)');
  ok(await P.isVisible('.hnt-skip'), 'nút Bỏ qua hiện khi đang chuyển');
  const t0 = Date.now(); await P.click('.hnt-skip'); await waitReady(P, 'GF_02');
  ok(Date.now() - t0 < 1500, `Bỏ qua: tới Phòng ăn – bếp sau ${Date.now() - t0} ms`);
  // Info hotspot
  await P.click('.hnt-h.info >> nth=0'); ok(await P.isVisible('.hnt-card') && /Nội dung minh họa/.test(await P.textContent('.hnt-card')), 'hotspot thông tin mở thẻ mô tả vật liệu');
  await P.click('.hnt-card .hnt-x');
  // Menu không gian theo tầng
  await P.click('[data-a=menu]'); ok(await P.locator('.hnt-menu h4').count() === 3 && await P.locator('.hnt-grid button').count() === 7, 'menu Không gian: 3 nhóm tầng, 7 không gian');
  await P.click('.hnt-grid button:has-text("Cầu thang")'); await waitReady(P, 'GF_03');
  ok(true, 'chọn "Cầu thang" trong menu → đi tới GF_03');
  // Ngày / đêm (cùng camera)
  await P.evaluate(() => tour.goTo('EXT_02')); await waitReady(P, 'EXT_02', 60000);
  ok(await P.isVisible('[data-a=night]'), 'ở lối vào có nút Ban đêm');
  const fN = await filmTransition(P, 'night', async () => { await P.click('[data-a=night]'); await waitReady(P, 'EXT_02N'); });
  ok(/Ban ngày/.test(await P.textContent('[data-a=night]')), 'Day-to-Night: chuyển sang cảnh đêm, nút đổi thành Ban ngày');
  ok(fN.min > 8, `ngày → đêm không có khung đen (thấp nhất ${fN.min.toFixed(1)}, cảnh đêm vốn tối)`);
  await P.click('[data-a=night]'); await waitReady(P, 'EXT_02');
  // Mạng lỗi: chặn video T02 → dự phòng ảnh mờ dần, không đen
  await P.route('**/T02.' + fmt, r => r.abort());
  await P.evaluate(() => { tour.log.length = 0; for (const [k, v] of tour.pool) if (/T02\.(webm|mp4)/.test(k)) { v.removeAttribute('src'); v.load(); v.remove(); tour.pool.delete(k); } });
  const fF = await filmTransition(P, 'fallback', async () => { await P.evaluate(() => tour.goTo('GF_01')); await waitReady(P, 'GF_01'); });
  const lf = await P.evaluate(() => tour.log.map(x => x[1]));
  ok(lf.includes('FALLBACK') && !lf.includes('ERROR'), 'video lỗi → FALLBACK (ảnh mờ dần), vẫn tới Phòng khách');
  ok(fF.min > 25, `dự phòng không có khung đen (thấp nhất ${fF.min.toFixed(1)})`);
  await P.unroute('**/T02.' + fmt);
  // Tham quan tự động trọn tuyến
  await P.evaluate(() => { tour.opt.dwell = 300; tour.log.length = 0; });
  await P.evaluate(() => tour.goTo('EXT_01').then(() => 0)); await waitReady(P, 'EXT_01', 60000);
  await P.evaluate(() => { tour.log.length = 0; });
  await P.click('[data-a=guided]');
  await P.waitForFunction(() => !tour.guided && tour.cur === 'F1_01' && tour.state === 'READY', null, { timeout: 120000 });
  const gp = await P.evaluate(() => tour.log.filter(x => x[1] === 'PLAYING').map(x => x[2]));
  ok(gp.join(',') === 'T01,T02,T03,T05,T06,T07', 'Tham quan tự động: Mặt tiền → Lối vào → Khách → Bếp → Thang → Sảnh lầu → Phòng ngủ (' + gp.join(', ') + ')');
  await P.waitForTimeout(800);
  await ctx.close();
  // ---------- Điện thoại dọc (iPhone 14) + xoay ngang ----------
  const m = await b.newContext({ ...devices['iPhone 14'], recordVideo: { dir: SP + '/rec-phone', size: { width: 390, height: 844 } } }), Q = await m.newPage();
  Q.on('pageerror', e => errs.push(e.message));
  await Q.goto(URL0 + '?scene=GF_01'); await waitReady(Q, 'GF_01');
  const chk = async (tag) => {
    const r = await Q.evaluate(() => { const W = innerWidth, H = innerHeight, A = 16 / 9, rh = Math.max(W / A, H), rw = rh * A, ox = (W - rw) / 2, oy = (H - rh) / 2;
      return [...document.querySelectorAll('.hnt-h')].filter(b => !b.hidden && !b.dataset.edge).map(b => { const c = b.querySelector('i').getBoundingClientRect(); return Math.hypot(c.left + c.width / 2 - (ox + b.dataset.x * rw), c.top + c.height / 2 - (oy + b.dataset.y * rh)); }); });
    ok(r.length >= 1 && Math.max(...r) < 2, `${tag}: ${r.length} hotspot bám đúng điểm trên ảnh (lệch tối đa ${Math.max(...r).toFixed(1)} px)`);
  };
  await chk('Điện thoại dọc (ảnh cắt giữa)');
  const tgt = await Q.evaluate(() => { const r = document.querySelector('.hnt-h:not([hidden]) i').getBoundingClientRect(); return r.width >= 44 && r.height >= 44; });
  ok(tgt, 'vùng chạm hotspot ≥ 44 px');
  await Q.setViewportSize({ width: 844, height: 390 }); await Q.waitForTimeout(300);
  await chk('Xoay ngang');
  await Q.setViewportSize({ width: 390, height: 844 }); await Q.waitForTimeout(300);
  await Q.click('[data-a=fit]'); await Q.waitForTimeout(200);
  const fitOk = await Q.evaluate(() => { const W = innerWidth, H = innerHeight, A = 16 / 9, rh = Math.min(W / A, H), rw = rh * A, ox = (W - rw) / 2, oy = (H - rh) / 2;
    return [...document.querySelectorAll('.hnt-h')].filter(b => !b.hidden && !b.dataset.edge).every(b => { const c = b.querySelector('i').getBoundingClientRect(); return Math.hypot(c.left + 22 - (ox + b.dataset.x * rw), c.top + 22 - (oy + b.dataset.y * rh)) < 2; }); });
  ok(fitOk, 'chế độ Xem toàn khung (không cắt ảnh): hotspot vẫn đúng chỗ');
  await Q.click('[data-a=fit]');
  const edges = await Q.evaluate(() => [...document.querySelectorAll('.hnt-h.go')].map(b => [b.hidden, b.dataset.edge, b.getBoundingClientRect().left, b.getBoundingClientRect().right]));
  ok(edges.length === 2 && edges.every(([h, e, l, r]) => !h && e && l >= 0 && r <= 390), 'điện thoại dọc: 2 điểm chuyển phòng ngoài khung được ghim vào mép màn hình, bấm được');
  await Q.screenshot({ path: SP + '/phone-edge.png' });
  const fq = await filmTransition(Q, 'phone', async () => { await Q.tap('.hnt-h.go.edge >> nth=0'); await waitReady(Q); });
  ok(fq.min > 25, `điện thoại: chuyển cảnh không có khung đen (thấp nhất ${fq.min.toFixed(1)})`);
  await Q.screenshot({ path: SP + '/phone.png' });
  await m.close();
  // ---------- Giảm chuyển động ----------
  const r2 = await b.newContext({ viewport: { width: 1000, height: 600 }, reducedMotion: 'reduce' }), R = await r2.newPage();
  await R.goto(URL0); await waitReady(R, 'EXT_01');
  await R.evaluate(() => tour.goTo('EXT_02')); await waitReady(R, 'EXT_02');
  ok(await R.evaluate(() => tour.reduced && tour.pool.size === 0 || tour.log.some(x => /giảm chuyển động/.test(x[2]))), 'máy bật "giảm chuyển động": chuyển ảnh mờ dần, không phát video');
  await r2.close();
  console.log('ERRORS:', errs.filter(e => !/T02\.webm|ERR_FAILED|Failed to load resource/.test(e)));
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
