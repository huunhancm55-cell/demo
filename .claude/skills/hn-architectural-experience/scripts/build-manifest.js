// Sinh tour.json từ Camera Graph: chiếu hotspot 3D ra tọa độ ảnh, gắn tệp keyframe / video
// Dùng: node build-manifest.js --graph ../examples/demo-townhouse/graph.js --out ./out/tour.json
const THREE = require('three'); const fs = require('fs'); const path = require('path');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const G = require(path.resolve(arg('--graph', path.join(__dirname, '../examples/demo-townhouse/graph.js'))));
const out = arg('--out', 'out/tour.json'), AR = 16 / 9;
const proj = (s, at) => { const c = new THREE.PerspectiveCamera(s.fov, AR, 0.05, 400); c.position.set(...s.p); c.lookAt(...s.t); c.updateMatrixWorld(); const v = new THREE.Vector3(...at); const cs = v.clone().applyMatrix4(c.matrixWorldInverse); if (cs.z > -0.1) return null; v.project(c); return [+(((v.x + 1) / 2).toFixed(4)), +(((1 - v.y) / 2).toFixed(4))]; };
const scenes = {};
for (const [id, s] of Object.entries(G.scenes)) {
  const hs = (G.hotspots[id] || []).map(h => { const xy = proj(s, h.at); return xy && xy[0] > 0.03 && xy[0] < 0.97 && xy[1] > 0.05 && xy[1] < 0.95 ? { ...(h.to ? { to: h.to } : { info: G.info[h.info] }), x: xy[0], y: xy[1], label: h.label } : (console.warn('hotspot ngoài khung', id, h.label, xy), null); }).filter(Boolean);
  scenes[id] = { title: s.title, floor: s.floor, room: s.room, still: `${id}.webp`, thumb: `${id}-thumb.webp`, night: !!s.night, camera: { p: s.p, t: s.t, fov: s.fov }, hotspots: hs };
}
scenes.EXT_02.pair = { night: 'EXT_02N' }; scenes.EXT_02N.pair = { day: 'EXT_02' };
const tour = {
  v: 1, id: 'demo-townhouse', title: 'Nhà phố minh họa 5 × 16 m', illustrative: true, aspect: [16, 9],
  note: 'Dữ liệu minh họa dựng từ mô hình 3D đơn giản để thử bộ máy trình diễn — không phải hồ sơ thiết kế công trình thật.',
  floors: G.floors.map(([id, name]) => ({ id, name })), guided: G.guided, info: undefined, scenes,
  transitions: G.transitions.map(t => ({ id: t.id, from: t.from, to: t.to, kind: t.kind, dur: t.dur, src: { mp4: `${t.id}.mp4`, webm: `${t.id}.webm` }, rev: { mp4: `${t.id}r.mp4`, webm: `${t.id}r.webm` } })),
};
fs.writeFileSync(out, JSON.stringify(tour, null, 1));
console.log('tour.json:', Object.keys(scenes).length, 'scenes,', tour.transitions.length, 'transitions,', Object.values(scenes).reduce((a, s) => a + s.hotspots.length, 0), 'hotspots');
