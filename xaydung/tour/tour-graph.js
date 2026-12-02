'use strict';
/* HN Cinematic Tour — Camera Graph: các scene (điểm nhìn) và đoạn chuyển tiếp hợp lệ giữa chúng.
   Một transition A→B có thể có đoạn quay ngược riêng (rev) để đi B→A. Tìm đường bằng BFS (ít đoạn nhất). */
(function (root) {
  class TourGraph {
    constructor(manifest) {
      this.m = manifest;
      this.adj = new Map(); // sceneId -> [{ to, clip, tr, reverse }]
      for (const id of Object.keys(manifest.scenes)) this.adj.set(id, []);
      for (const tr of manifest.transitions || []) {
        if (!manifest.scenes[tr.from] || !manifest.scenes[tr.to]) continue;
        // Cạnh chưa có video (đang chờ dựng): vẫn đi được hai chiều, trình phát chuyển ảnh mờ dần và ghi rõ là tạm
        if (!tr.src) { this.adj.get(tr.from).push({ from: tr.from, to: tr.to, clip: null, dur: 0, tr, reverse: false, pending: true }); this.adj.get(tr.to).push({ from: tr.to, to: tr.from, clip: null, dur: 0, tr, reverse: true, pending: true }); continue; }
        this.adj.get(tr.from).push({ from: tr.from, to: tr.to, clip: tr.src, dur: tr.dur, tr, reverse: false });
        if (tr.rev) this.adj.get(tr.to).push({ from: tr.to, to: tr.from, clip: tr.rev, dur: tr.dur, tr, reverse: true });
      }
    }
    edges(id) { return this.adj.get(id) || []; }
    edge(a, b) { return this.edges(a).find(e => e.to === b) || null; }
    // Danh sách đoạn phải phát để đi từ a tới b; [] nếu đã ở b; null nếu không có đường (không phát đoạn không tồn tại)
    path(a, b) {
      if (a === b) return [];
      const prev = new Map([[a, null]]), q = [a];
      while (q.length) {
        const cur = q.shift();
        for (const e of this.edges(cur)) {
          if (prev.has(e.to)) continue;
          prev.set(e.to, e);
          if (e.to === b) { const out = []; for (let x = e; x; x = prev.get(x.from)) out.unshift(x); return out; }
          q.push(e.to);
        }
      }
      return null;
    }
    // Scene liền kề (để tải trước)
    neighbors(id) { return this.edges(id).map(e => e.to); }
  }
  root.TourGraph = TourGraph;
  if (typeof module !== 'undefined') module.exports = TourGraph;
})(typeof window !== 'undefined' ? window : globalThis);
