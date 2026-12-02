// Giả lập iPhone Safari trên Chromium: (1) video không tự tải trước (iOS bỏ qua preload), (2) chặn tự phát khi chưa chạm (chế độ nguồn điện thấp)
const { chromium, devices } = require('playwright');
const URL0 = process.env.TOUR || 'http://localhost:8765/tour/demo.html';
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
const IOS_PRELOAD = () => { const d = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'preload'); Object.defineProperty(HTMLMediaElement.prototype, 'preload', { get() { return 'none'; }, set() { d.set.call(this, 'none'); } }); const sa = Element.prototype.setAttribute; Element.prototype.setAttribute = function (k, v) { return sa.call(this, k, k === 'preload' && this instanceof HTMLMediaElement ? 'none' : v); }; };
(async () => {
  for (const [name, args, gesture] of [['iOS: không tải trước', [], false], ['iOS nguồn điện thấp: chặn tự phát', ['--autoplay-policy=user-gesture-required'], true]]) {
    const b = await chromium.launch({ args }), c = await b.newContext({ ...devices['iPhone 14'] }), P = await c.newPage();
    await P.addInitScript(IOS_PRELOAD);
    await P.goto(URL0); await P.waitForFunction(() => tour.state === 'READY');
    await P.evaluate(() => { tour.log.length = 0; });
    const t0 = Date.now();
    if (gesture) await P.tap('[data-a=guided]'); else await P.evaluate(() => tour.goTo('EXT_02'));
    await P.waitForFunction(() => tour.log.some(x => x[1] === 'PLAYING' || x[1] === 'FALLBACK') || document.querySelector('.hnt-tap:not([hidden])'), null, { timeout: 20000 }).catch(() => {});
    if (await P.isVisible('.hnt-tap')) { ok(true, name + ': trình duyệt chặn tự phát → hiện nút "Chạm để xem"'); await P.tap('.hnt-tap'); }
    await P.waitForFunction(() => tour.cur === 'EXT_02' && tour.state !== 'PRELOADING' && tour.state !== 'PLAYING', null, { timeout: 30000 }).catch(() => {});
    const log = await P.evaluate(() => tour.log.map(x => x[1] + ':' + x[2]));
    ok(log.some(x => x.startsWith('PLAYING:T01')) && !log.some(x => x.startsWith('FALLBACK')), `${name}: camera chuyển động thật (video phát), không rơi về ảnh mờ dần — ${((Date.now() - t0) / 1000).toFixed(1)} s · ${log.join(' ')}`);
    await P.evaluate(() => tour.stopGuided && tour.stopGuided());
    await b.close();
  }
})().catch(e => { console.error(e); process.exit(1); });
