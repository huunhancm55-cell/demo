#!/usr/bin/env node
// Dựng keyframe + video chuyển cảnh từ mô hình 3D MINH HỌA theo Camera Graph (three.js headless + ffmpeg), 0 đồng chi phí.
// Mỗi transition: MP4 (H.264, yuv420p, faststart, không tiếng) + WebM (VP9), chiều đi và chiều về (đảo khung — chỉ hợp lệ vì cảnh tĩnh).
// Cài 1 lần trong thư mục scripts/:  npm i three@0.170.0 playwright   (ffmpeg có sẵn trong máy)
// Dùng: node render-illustrative-tour.js --graph ../examples/demo-townhouse/graph.js --out ./out [T01 T02 …]
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path'); const http = require('http'); const { execFileSync } = require('child_process');
const THREE = require('three');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const G = require(path.resolve(arg('--graph', path.join(__dirname, '../examples/demo-townhouse/graph.js'))));
const FPS = 30, OUT = path.resolve(arg('--out', 'out')), only = process.argv.slice(2).filter((x, i, a) => !x.startsWith('--') && !(a[i - 1] || '').startsWith('--'));
// Máy chủ tĩnh tạm cho render.html + three (node_modules trong thư mục scripts)
const PORT = 8790 + Math.floor(Math.random() * 200);
const srv = http.createServer((q, s) => { const f = path.join(__dirname, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(__dirname) || !fs.existsSync(f)) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'content-type': f.endsWith('.html') ? 'text/html' : 'text/javascript' }); fs.createReadStream(f).pipe(s); }).listen(PORT);
const ease = x => x * x * x * (x * (x * 6 - 15) + 10); // smootherstep: tăng tốc / giảm tốc êm
function poses(tr) {
  const A = G.scenes[tr.from], Bs = G.scenes[tr.to], n = Math.round(tr.dur * FPS) + 1, out = [];
  const P = [A.p, ...tr.path.map(x => x[0]), Bs.p].map(v => new THREE.Vector3(...v)), T = [A.t, ...tr.path.map(x => x[1]), Bs.t].map(v => new THREE.Vector3(...v));
  const cp = P.length > 1 && !P.every(v => v.equals(P[0])) ? new THREE.CatmullRomCurve3(P, false, 'centripetal') : null, ct = cp ? new THREE.CatmullRomCurve3(T, false, 'centripetal') : null;
  for (let i = 0; i < n; i++) {
    const u = ease(i / (n - 1));
    const p = cp ? cp.getPointAt(u) : P[0], t = ct ? ct.getPointAt(u) : T[0];
    const pp = i === 0 ? A.p : i === n - 1 ? Bs.p : p.toArray(), tt = i === 0 ? A.t : i === n - 1 ? Bs.t : t.toArray();
    out.push({ p: pp, t: tt, fov: A.fov + (Bs.fov - A.fov) * u, night: tr.light ? tr.light[0] + (tr.light[1] - tr.light[0]) * u : (A.night || 0) });
  }
  return out;
}
const enc = (dir, list, name) => {
  fs.writeFileSync(dir + '/list.txt', list.map(f => `file '${f}'\nduration ${1 / FPS}`).join('\n') + `\nfile '${list[list.length - 1]}'\n`);
  const base = ['-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', dir + '/list.txt', '-vsync', 'cfr', '-r', String(FPS), '-an'];
  execFileSync('ffmpeg', [...base, '-c:v', 'libx264', '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-crf', '20', '-preset', 'slow', '-movflags', '+faststart', `${OUT}/${name}.mp4`]);
  execFileSync('ffmpeg', [...base, '-c:v', 'libvpx-vp9', '-pix_fmt', 'yuv420p', '-crf', '33', '-b:v', '0', '-row-mt', '1', '-deadline', 'good', '-cpu-used', '2', `${OUT}/${name}.webm`]);
};
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const work = G.transitions.filter(t => !only.length || only.includes(t.id));
  const page = async () => { const pg = await b.newPage({ viewport: { width: 1280, height: 720 } }); await pg.goto(`http://localhost:${PORT}/render.html`); await pg.waitForFunction('window.ready'); return pg; };
  // Keyframe (ảnh chuẩn) của từng scene
  const pg0 = await page();
  for (const [id, s] of Object.entries(G.scenes)) {
    const d = await pg0.evaluate(s => { setNight(s.night || 0); shot(s.p, s.t, s.fov); return frame(); }, s);
    fs.writeFileSync(`${OUT}/${id}.png`, Buffer.from(d.split(',')[1], 'base64'));
    execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', `${OUT}/${id}.png`, '-c:v', 'libwebp', '-quality', '92', `${OUT}/${id}.webp`]);
    execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', `${OUT}/${id}.png`, '-vf', 'scale=320:-1', '-c:v', 'libwebp', '-quality', '80', `${OUT}/${id}-thumb.webp`]);
  }
  const queue = [...work];
  await Promise.all([pg0, await page(), await page()].map(async pg => {
    for (let tr; (tr = queue.shift());) {
      const dir = path.join(OUT, 'frames', tr.id); fs.mkdirSync(dir, { recursive: true });
      const ps = poses(tr), t0 = Date.now();
      for (let i = 0; i < ps.length; i++) {
        const d = await pg.evaluate(s => { setNight(s.night); shot(s.p, s.t, s.fov); return frame(); }, ps[i]);
        fs.writeFileSync(`${dir}/${String(i).padStart(4, '0')}.png`, Buffer.from(d.split(',')[1], 'base64'));
      }
      const files = ps.map((_, i) => `${String(i).padStart(4, '0')}.png`);
      enc(dir, files, `${tr.id}`); enc(dir, [...files].reverse(), `${tr.id}r`);
      console.log(tr.id, ps.length, 'frames', Math.round((Date.now() - t0) / 1000) + 's');
    }
  }));
  await b.close(); srv.close();
})().catch(e => { console.error(e); process.exit(1); });
