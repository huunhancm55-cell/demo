#!/usr/bin/env node
// Kiểm tra tự động các video chuyển cảnh trước khi đưa vào tour (KHÔNG thay cho duyệt bằng mắt):
//  1. Khung đầu khớp keyframe nguồn, khung cuối khớp keyframe đích (SSIM)
//  2. Không có khung đen (blackdetect) · 3. Độ dài đúng · 4. H.264 yuv420p, không âm thanh, MP4 faststart (moov trước mdat)
//  5. Không nhảy hình: chênh lệch giữa 2 khung liền nhau không vượt ngưỡng (phát hiện cắt cảnh / teleport)
// Dùng: node qc-transitions.js <thư mục chứa tour.json + tệp> [--min-ssim 0.93]
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const dir = process.argv[2]; if (!dir) { console.error('Cần thư mục tour'); process.exit(2); }
const MIN = +(process.argv.includes('--min-ssim') ? process.argv[process.argv.indexOf('--min-ssim') + 1] : 0.93);
const tour = JSON.parse(fs.readFileSync(path.join(dir, 'tour.json'), 'utf8'));
const probe = f => JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', f]).toString());
const faststart = f => { const b = fs.readFileSync(f); let o = 0, moov = -1, mdat = -1; while (o + 8 <= b.length) { const size = b.readUInt32BE(o), type = b.toString('latin1', o + 4, o + 8); if (type === 'moov') moov = o; if (type === 'mdat') mdat = o; if (size < 8) break; o += size; } return moov >= 0 && (mdat < 0 || moov < mdat); };
let fail = 0; const rows = [];
for (const t of tour.transitions) for (const [dirn, clip, a, b] of [['→', t.src, t.from, t.to], ['←', t.rev, t.to, t.from]]) {
  if (!clip) continue;
  const f = path.join(dir, clip.mp4), r = { id: t.id + dirn, file: clip.mp4, issues: [] };
  if (!fs.existsSync(f)) { r.issues.push('thiếu tệp'); rows.push(r); fail++; continue; }
  const ka = path.join(dir, tour.scenes[a].still), kb = path.join(dir, tour.scenes[b].still);
  // ffmpeg in "SSIM ... All:0.98" ra stderr
  const get = (s) => { const m = /All:([\d.]+)/.exec(s); return m ? +m[1] : 0; };
  let first = 0, last = 0;
  try { first = get(execFileSync('sh', ['-c', `ffmpeg -hide_banner -nostats -i "${f}" -i "${ka}" -filter_complex "[0:v]trim=start_frame=0:end_frame=1,scale=320:180,format=gray[a];[1:v]scale=320:180,format=gray[b];[a][b]ssim" -f null - 2>&1`]).toString()); } catch (e) {}
  try { last = get(execFileSync('sh', ['-c', `ffmpeg -hide_banner -nostats -sseof -0.2 -i "${f}" -i "${kb}" -filter_complex "[0:v]reverse,trim=start_frame=0:end_frame=1,scale=320:180,format=gray[a];[1:v]scale=320:180,format=gray[b];[a][b]ssim" -f null - 2>&1`]).toString()); } catch (e) {}
  r.first = first.toFixed(3); r.last = last.toFixed(3);
  if (first < MIN) r.issues.push(`khung đầu lệch keyframe ${a} (SSIM ${r.first})`);
  if (last < MIN) r.issues.push(`khung cuối lệch keyframe ${b} (SSIM ${r.last})`);
  const bl = execFileSync('sh', ['-c', `ffmpeg -hide_banner -nostats -i "${f}" -vf blackdetect=d=0.03:pix_th=0.06 -an -f null - 2>&1 | grep -c black_start || true`]).toString().trim();
  if (+bl) r.issues.push(`${bl} đoạn khung đen`);
  // Nhảy hình: scene score cao bất thường giữa 2 khung liền nhau
  const sc = execFileSync('sh', ['-c', `ffmpeg -hide_banner -nostats -i "${f}" -vf "select='gt(scene,0.35)',metadata=print" -an -f null - 2>&1 | grep -c "lavfi.scene_score" || true`]).toString().trim();
  if (+sc) r.issues.push(`${sc} chỗ nhảy hình (scene > 0.35)`);
  const p = probe(f), v = p.streams.find(s => s.codec_type === 'video'), dur = +p.format.duration;
  r.dur = dur.toFixed(2); r.size = Math.round(fs.statSync(f).size / 1024) + ' KB'; r.res = `${v.width}x${v.height}`;
  if (v.codec_name !== 'h264' || v.pix_fmt !== 'yuv420p') r.issues.push(`mã hóa ${v.codec_name}/${v.pix_fmt} (cần h264/yuv420p)`);
  if (p.streams.some(s => s.codec_type === 'audio')) r.issues.push('có âm thanh (nên bỏ)');
  if (!faststart(f)) r.issues.push('MP4 chưa faststart');
  if (t.dur && Math.abs(dur - t.dur) > 0.25) r.issues.push(`độ dài ${r.dur}s ≠ ${t.dur}s`);
  if (clip.webm && !fs.existsSync(path.join(dir, clip.webm))) r.issues.push('thiếu bản WebM');
  if (r.issues.length) fail++;
  rows.push(r);
}
for (const r of rows) console.log(`${r.issues.length ? 'FAIL' : 'PASS'} ${r.id.padEnd(5)} ${r.file.padEnd(10)} ${r.res || ''} ${r.dur || ''}s ${r.size || ''} SSIM đầu ${r.first} cuối ${r.last}${r.issues.length ? '\n     - ' + r.issues.join('\n     - ') : ''}`);
console.log(`\n${rows.length - fail}/${rows.length} đoạn đạt kiểm tra tự động. Vẫn phải xem bằng mắt từng đoạn trước khi công bố.`);
process.exitCode = fail ? 1 : 0;
