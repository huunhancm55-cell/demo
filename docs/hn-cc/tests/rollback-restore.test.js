// TEST 12: sao lưu → quay về bản ổn định trước nâng cấp (backup/stable-2026-12-02) → khôi phục → quay lại bản mới
const { chromium } = require('playwright');
const SP = process.argv[2], NEW = 'http://localhost:8765/index.html', OLD = 'http://localhost:8767/index.html';
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
(async () => {
  const b = await chromium.launch(), errs = [];
  const open = async (url, tag) => { const p = await (await b.newContext({ acceptDownloads: true })).newPage(); p.on('pageerror', e => errs.push(tag + ': ' + e.message)); p.on('dialog', d => d.accept()); await p.goto(url); return p; };
  // Bản mới: dữ liệu mẫu + dữ liệu tài chính
  const N = await open(NEW, 'mới');
  await N.click('text=Xem thử dữ liệu mẫu');
  const snap = await N.evaluate(() => {
    S.settings.hnax = { enableCostControl: true };
    const p = S.projects[0]; p.fin = { ctype: 'TURNKEY', contractNet: 2e9, target: 15, bud: { VL: 9e8, NC: 5e8, MTC: 1e8, CPC: 1e8 }, revs: [{ at: new Date().toISOString(), bud: { VL: 9e8, NC: 5e8, MTC: 1e8, CPC: 1e8 }, reason: 'Ngân sách gốc' }], fc: { VL: 4e8, NC: 2e8, MTC: 5e7, CPC: 5e7 }, fcAt: new Date().toISOString() };
    const c = { id: uid(), projectId: p.id, date: today(), type: 'chi', grp: 'NC', cat: 'Nhân công', amount: 1e7, paidNow: 4e6, desc: 'Lương tuần (kiểm thử khôi phục)', vendor: 'Tổ A', fin: 1 };
    S.costs.push(c, { id: uid(), projectId: p.id, date: today(), type: 'pay', amount: 6e6, party: 'Tổ A', allocs: [{ ref: 'c:' + c.id, amount: 6e6 }], fin: 1, cat: '', desc: 'Trả Tổ A' },
      { id: uid(), projectId: p.id, date: today(), type: 'chi', grp: 'VL', cat: 'Vật tư', amount: 5e7, payer: 'owner', desc: 'Vật tư CĐT cấp', fin: 1 });
    save(); render();
    const r = finCalc(p.id);
    return { pid: p.id, n: Object.fromEntries(['projects', 'quotes', 'logs', 'costs', 'docs', 'tasks', 'changes', 'materials'].map(k => [k, S[k].length])), K: r.K, G: r.G, AP: r.AP, legacyChi: pMoney(p.id).chi };
  });
  await N.click('#nav >> text=Cài đặt');
  const [dl] = await Promise.all([N.waitForEvent('download'), N.click('[data-act=backup]')]);
  const file = SP + '/t37-backup.json'; await dl.saveAs(file);
  ok(/sao-luu-xay-dung-.*\.json/.test(dl.suggestedFilename()), 'bản mới: xuất file sao lưu (có cả dữ liệu tài chính)');
  // Quay về bản ổn định trước nâng cấp
  const O = await open(OLD, 'cũ');
  await O.click('text=Xem thử dữ liệu mẫu'); await O.click('#nav >> text=Cài đặt');
  await O.setInputFiles('#restoreFile', file); await O.waitForTimeout(800);
  const old = await O.evaluate(pid => ({ n: Object.fromEntries(['projects', 'quotes', 'logs', 'costs', 'docs', 'tasks', 'changes', 'materials'].map(k => [k, S[k].length])), fin: !!(proj(pid) || {}).fin, hasFinJs: typeof finCalc === 'function', chi: pMoney(pid).chi }), snap.pid);
  ok(!old.hasFinJs && JSON.stringify(old.n) === JSON.stringify(snap.n), `bản cũ (trước nâng cấp) mở được file sao lưu của bản mới: đủ ${old.n.projects} dự án, ${old.n.costs} khoản thu chi, ${old.n.tasks} mốc tiến độ…`);
  ok(old.fin, 'bản cũ giữ nguyên dữ liệu tài chính (không hiểu nhưng không xóa)');
  for (const t of ['Dự án', 'Báo giá', 'Nhật ký', 'Chi phí', 'Hồ sơ']) { await O.click(`#nav >> text=${t}`); await O.waitForTimeout(150); }
  ok(!errs.some(e => /^cũ/.test(e)), 'bản cũ: mở mọi màn hình không lỗi');
  console.log(`INFO bản cũ đếm "tổng chi" dự án = ${old.chi / 1e6} tr (bản mới đếm ${snap.legacyChi / 1e6} tr): bản cũ cộng cả vật tư CĐT cấp — vì vậy rollback ưu tiên cấp 1 (tắt cờ)`);
  // Quay lại bản mới, khôi phục cùng file
  const N2 = await open(NEW, 'mới-2');
  await N2.click('text=Xem thử dữ liệu mẫu'); await N2.click('#nav >> text=Cài đặt');
  await N2.setInputFiles('#restoreFile', file); await N2.waitForTimeout(800);
  const back = await N2.evaluate(pid => { const r = finCalc(pid); return { n: Object.fromEntries(['projects', 'quotes', 'logs', 'costs', 'docs', 'tasks', 'changes', 'materials'].map(k => [k, S[k].length])), K: r.K, G: r.G, AP: r.AP, on: hnaxOn('enableCostControl') }; }, snap.pid);
  ok(JSON.stringify(back.n) === JSON.stringify(snap.n) && back.K === snap.K && back.G === snap.G && back.AP === snap.AP && back.on, `khôi phục vào bản mới: số liệu tài chính khớp 100% (lợi nhuận dự báo ${back.K / 1e6} tr, chi phí ${back.G / 1e6} tr, nợ ${back.AP / 1e6} tr)`);
  console.log('ERRORS:', errs); await b.close();
})().catch(e => { console.error(e); process.exit(1); });
