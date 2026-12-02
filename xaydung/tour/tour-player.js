'use strict';
/* HN Cinematic Tour — trình phát chuyển cảnh điện ảnh liền mạch.
   - Mỗi scene có 1 ảnh chuẩn (keyframe). Mỗi transition là video camera chuyển động thật, khung đầu = keyframe nguồn, khung cuối = keyframe đích.
   - Ảnh nằm trên video cho tới khi video có khung hình đầu tiên → đổi lớp không thấy; hết video giữ khung cuối, đặt ảnh đích lên rồi mới ẩn video ⇒ không có màn đen.
   - Bộ đệm video (pool) tải trước đoạn kế tiếp trong lúc đoạn hiện tại đang phát (double buffering).
   - State machine: IDLE → PRELOADING → READY ↔ PLAYING → COMPLETED; ERROR; FALLBACK (mạng lỗi / quá chậm: chuyển ảnh mờ dần, không nhảy trang trắng).
   - Hotspot dùng tọa độ chuẩn hóa trên ảnh gốc, quy đổi theo object-fit / tiêu điểm nên luôn bám đúng vị trí khi xoay / đổi cỡ màn hình. */
(function (root) {
  const S = { IDLE: 'IDLE', PRELOADING: 'PRELOADING', READY: 'READY', PLAYING: 'PLAYING', COMPLETED: 'COMPLETED', ERROR: 'ERROR', FALLBACK: 'FALLBACK' };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const POOL = 4;

  class TourPlayer {
    constructor(el, manifest, opt = {}) {
      this.el = el; this.m = manifest; this.base = opt.base || ''; this.opt = opt;
      this.g = new root.TourGraph(manifest);
      this.state = S.IDLE; this.cur = null; this.busy = false; this.tok = 0; this.hist = [];
      this.log = []; this.fit = 'cover'; this.pool = new Map(); this.guided = null;
      this.reduced = !!opt.reducedMotion || (root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches);
      const mp4 = document.createElement('video').canPlayType('video/mp4; codecs="avc1.640028"');
      this.fmt = opt.format || (mp4 ? 'mp4' : 'webm');
      this.aspect = (manifest.aspect || [16, 9])[0] / (manifest.aspect || [16, 9])[1];
      // Tốc độ chuyển cảnh: 1 = như video gốc; 1.4 ≈ thời gian còn 70% (áp cho video, ảnh mờ dần và thời gian dừng khi tham quan tự động)
      this.speed = Math.min(2, Math.max(0.5, +(opt.speed || manifest.speed || 1)));
      this.el.style.setProperty('--hnt-fade', Math.round(550 / this.speed) + 'ms');
      this.build();
    }
    url(f) { return /^(https?:|blob:|data:)/.test(f) ? f : this.base + f; }
    setState(s, info) { this.state = s; this.log.push([Math.round(performance.now()), s, info || '']); this.el.dataset.state = s; (this.opt.onState || (() => {}))(s, info, this); }

    // ---------- Dựng giao diện ----------
    build() {
      const m = this.m;
      this.el.classList.add('hnt');
      this.el.innerHTML = `<div class="hnt-stage">
          <img class="hnt-still" alt="" draggable="false"><img class="hnt-still" alt="" draggable="false">
          <div class="hnt-hs" aria-label="Điểm tương tác"></div>
        </div>
        <div class="hnt-load" hidden><i></i></div>
        <header class="hnt-top"><div class="hnt-brand"><b>HỮU NHÂN</b><span>${esc(m.title || '')}</span></div>
          ${m.illustrative || m.badge ? '<span class="hnt-badge" title="' + esc(m.note || '') + '">' + esc(m.badge || 'Dữ liệu minh họa') + '</span>' : ''}</header>
        <div class="hnt-cap"><small class="hnt-floor"></small><h2 class="hnt-title"></h2></div>
        <nav class="hnt-bar">
          <button type="button" class="hnt-btn" data-a="back" aria-label="Quay lại" title="Quay lại">‹</button>
          <button type="button" class="hnt-btn wide" data-a="guided">▶ Tham quan tự động</button>
          <button type="button" class="hnt-btn" data-a="menu">☰ Không gian</button>
          <button type="button" class="hnt-btn" data-a="night" hidden>☾ Ban đêm</button>
          <button type="button" class="hnt-btn" data-a="fit" title="Xem toàn khung / lấp đầy màn hình">⤢</button>
          <button type="button" class="hnt-btn" data-a="motion" title="Bật / tắt chuyển động camera">🎥</button>
        </nav>
        <button type="button" class="hnt-skip" data-a="skip" hidden>Bỏ qua ›</button>
        <button type="button" class="hnt-tap" hidden>▶ Chạm để xem chuyển cảnh</button>
        <div class="hnt-menu" hidden></div>
        <div class="hnt-card" hidden></div>
        <div class="hnt-toast" hidden></div>`;
      const $ = s => this.el.querySelector(s);
      this.stage = $('.hnt-stage'); this.stills = [...this.el.querySelectorAll('.hnt-still')]; this.top = 0;
      this.hs = $('.hnt-hs'); this.loadEl = $('.hnt-load');
      this.el.addEventListener('click', e => this.onClick(e));
      // Lần chạm đầu tiên: "mở khóa" các video đã tải để iPhone cho phép phát về sau
      const unlock = () => { for (const v of this.pool.values()) if (v.paused && v !== this.showing && v.getAttribute('src')) v.play().then(() => { if (v !== this.showing && v !== this._starting) { v.pause(); try { v.currentTime = 0; } catch (_) {} } }).catch(() => {}); };
      this.el.addEventListener('pointerdown', unlock, { once: true });
      root.addEventListener('keydown', this._key = e => { if (e.key === 'Escape') this.closePanels(); if (e.key === ' ' && this.busy) { e.preventDefault(); this.skip(); } });
      const relayout = () => this.layoutHotspots();
      if (root.ResizeObserver) { this._ro = new ResizeObserver(relayout); this._ro.observe(this.el); }
      root.addEventListener('orientationchange', relayout);
      this.syncMotionBtn();
    }
    onClick(e) {
      const b = e.target.closest('[data-a],[data-go],[data-info],[data-scene],[data-floor]');
      if (!b) { if (!e.target.closest('.hnt-menu,.hnt-card')) this.closePanels(); return; }
      if (b.dataset.go) { this.stopGuided(); return this.goTo(b.dataset.go); }
      if (b.dataset.info !== undefined) return this.showInfo(+b.dataset.info);
      if (b.dataset.scene) { this.closePanels(); this.stopGuided(); return this.goTo(b.dataset.scene); }
      const a = b.dataset.a;
      if (a === 'skip') return this.skip();
      if (a === 'guided') return this.guided ? this.stopGuided() : this.startGuided();
      if (a === 'menu') return this.toggleMenu();
      if (a === 'back') { this.stopGuided(); const p = this.hist.pop(); if (p) this.goTo(p, { noHist: true }); return; }
      if (a === 'night') { const pr = this.m.scenes[this.cur].pair || {}; this.stopGuided(); return this.goTo(pr.night || pr.day); }
      if (a === 'fit') { this.fit = this.fit === 'cover' ? 'contain' : 'cover'; this.el.classList.toggle('fit-contain', this.fit === 'contain'); return this.layoutHotspots(); }
      if (a === 'motion') { this.reduced = !this.reduced; this.syncMotionBtn(); return this.toast(this.reduced ? 'Đã tắt chuyển động: chuyển cảnh bằng ảnh mờ dần' : 'Đã bật chuyển động camera'); }
      if (a === 'close') return this.closePanels();
    }
    syncMotionBtn() { const b = this.el.querySelector('[data-a=motion]'); b.classList.toggle('off', this.reduced); b.setAttribute('aria-pressed', String(!this.reduced)); }
    toast(t) { const el = this.el.querySelector('.hnt-toast'); el.textContent = t; el.hidden = false; clearTimeout(this._tt); this._tt = setTimeout(() => { el.hidden = true; }, 2600); }
    closePanels() { this.el.querySelector('.hnt-menu').hidden = true; this.el.querySelector('.hnt-card').hidden = true; }

    // ---------- Khởi động ----------
    async start(id) {
      id = id || this.opt.start || this.m.start || (this.m.guided && this.m.guided[0]) || Object.keys(this.m.scenes)[0];
      this.setState(S.PRELOADING, id);
      try { await this.setStill(id, false); }
      catch (e) { this.setState(S.ERROR, 'Không tải được ảnh ' + id); this.toast('Không tải được hình ảnh — kiểm tra kết nối mạng'); return; }
      this.arrive(id);
    }
    arrive(id) {
      this.cur = id;
      const sc = this.m.scenes[id], fl = (this.m.floors || []).find(f => f.id === sc.floor);
      this.el.querySelector('.hnt-title').textContent = sc.title;
      this.el.querySelector('.hnt-floor').textContent = fl ? fl.name : '';
      const nb = this.el.querySelector('[data-a=night]'); nb.hidden = !sc.pair; nb.textContent = sc.pair && sc.pair.day ? '☀ Ban ngày' : '☾ Ban đêm';
      this.el.querySelector('[data-a=back]').disabled = !this.hist.length;
      this.renderHotspots();
      this.setState(S.READY, id);
      this.preloadAround(id);
    }

    // ---------- Ảnh chuẩn (2 lớp để có thể mờ dần khi dự phòng) ----------
    async setStill(id, fade) {
      const sc = this.m.scenes[id], next = this.stills[1 - this.top], curEl = this.stills[this.top];
      next.src = this.url(sc.still);
      await next.decode();
      this.applyFocal(next, sc);
      if (fade) {
        next.classList.add('on'); next.classList.add('fade'); curEl.classList.add('fade');
        await wait(20); curEl.classList.remove('on'); await wait(Math.round(560 / this.speed));
        next.classList.remove('fade'); curEl.classList.remove('fade');
      } else { next.classList.add('on'); curEl.classList.remove('on'); }
      this.top = 1 - this.top;
    }
    applyFocal(el, sc) { const f = sc.focal || [0.5, 0.5]; el.style.objectPosition = `${f[0] * 100}% ${f[1] * 100}%`; }
    showStillLayer(on) { this.stills[this.top].classList.toggle('on', on); }

    // ---------- Bộ đệm video ----------
    video(clip) {
      const src = this.url(clip[this.fmt] || clip.mp4 || clip.webm);
      let v = this.pool.get(src);
      if (v) { this.pool.delete(src); this.pool.set(src, v); return v; }
      v = document.createElement('video');
      Object.assign(v, { muted: true, playsInline: true, preload: 'auto', disablePictureInPicture: true });
      v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.setAttribute('webkit-playsinline', '');
      v.className = 'hnt-v'; this.stage.insertBefore(v, this.stills[0]);
      // Tải trọn tệp về bộ nhớ rồi mới gắn vào video: iPhone (Safari) bỏ qua preload, không tự tải trước đoạn kế tiếp
      v._load = fetch(src).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.blob(); })
        .then(b => { if (v._dead) return; v._blob = URL.createObjectURL(b); v.src = v._blob; v.load(); })
        .catch(() => { if (!v._dead && !v.getAttribute('src')) v.src = src; });
      this.pool.set(src, v);
      // Giới hạn số video giữ trong bộ nhớ: bỏ đoạn ít dùng nhất (không bỏ đoạn đang hiện)
      while (this.pool.size > POOL) {
        const [k, old] = this.pool.entries().next().value;
        if (old === this.showing) { this.pool.delete(k); this.pool.set(k, old); if (this.pool.size <= POOL + 1) break; continue; }
        this.pool.delete(k); old._dead = true; old.removeAttribute('src'); old.load(); old.remove(); if (old._blob) URL.revokeObjectURL(old._blob);
      }
      return v;
    }
    // Sẵn sàng = đã tải xong tệp (không chờ sự kiện canplay: iPhone chỉ giải mã khi được yêu cầu phát)
    ready(v, ms) {
      return new Promise((res, rej) => {
        const t = setTimeout(() => rej(new Error('timeout')), ms);
        Promise.resolve(v._load).then(() => { clearTimeout(t); v.error ? rej(new Error('video')) : res(); });
      });
    }
    // Phát video; trình duyệt chặn tự phát (iPhone chế độ nguồn điện thấp) thì xin người xem chạm một lần
    async tryPlay(v, skipP) {
      this._starting = v;
      try { v.playbackRate = this.speed; v.defaultPlaybackRate = this.speed; } catch (_) {}
      try { await v.play(); return true; }
      catch (err) {
        if (err && err.name === 'AbortError') { try { await v.play(); return true; } catch (_) {} }
        if (!err || err.name !== 'NotAllowedError') return false;
        const b = this.el.querySelector('.hnt-tap');
        b.hidden = false; this.loading(false);
        return new Promise(res => {
          b.onclick = ev => { ev.stopPropagation(); b.hidden = true; v.play().then(() => res(true), () => res(false)); };
          skipP.then(() => { b.hidden = true; res(false); });
        });
      }
    }
    firstFrame(v) {
      return new Promise(res => {
        if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(() => res());
        else { const h = () => { if (v.currentTime > 0) { v.removeEventListener('timeupdate', h); res(); } }; v.addEventListener('timeupdate', h); }
      });
    }
    preloadAround(id) {
      // Tải trước tối đa 2 đoạn đi ra từ scene hiện tại; ưu tiên đoạn theo tuyến tham quan tự động
      const es = this.g.edges(id), gi = (this.m.guided || []).indexOf(id), nextG = gi >= 0 ? this.m.guided[gi + 1] : null;
      es.sort((a, b) => (b.to === nextG) - (a.to === nextG) || a.reverse - b.reverse);
      es.filter(e => e.clip).slice(0, 2).forEach(e => this.video(e.clip));
    }

    // ---------- Điều hướng ----------
    async goTo(target, o = {}) {
      if (!this.m.scenes[target] || target === this.cur) return false;
      if (this.busy) return false; // khóa điều hướng khi đang chuyển cảnh (dùng Bỏ qua)
      const path = this.g.path(this.cur, target);
      if (!path) { this.toast('Chưa có đường đi tới không gian này'); return false; }
      this.closePanels();
      if (!o.noHist) this.hist.push(this.cur);
      const tok = ++this.tok; this.busy = true; this.skipAll = false;
      this.el.classList.add('moving'); this.el.querySelector('.hnt-skip').hidden = false;
      try {
        for (let i = 0; i < path.length; i++) {
          if (tok !== this.tok) return false;
          if (this.skipAll) { await this.setStill(target, true); this.cur = target; break; }
          if (path[i + 1] && path[i + 1].clip) this.video(path[i + 1].clip); // đoạn kế tiếp tải song song (double buffer)
          await this.playEdge(path[i], tok);
          this.setState(S.COMPLETED, path[i].tr.id);
        }
      } finally {
        this.busy = false; this.el.classList.remove('moving'); this.el.querySelector('.hnt-skip').hidden = true; this.loading(false);
      }
      if (tok === this.tok) this.arrive(target);
      return true;
    }
    loading(on) { clearTimeout(this._lt); if (on) this._lt = setTimeout(() => { this.loadEl.hidden = false; }, 350); else this.loadEl.hidden = true; }
    async playEdge(e, tok) {
      const from = this.m.scenes[e.from], to = this.m.scenes[e.to];
      this.hs.classList.add('hide');
      if (this.reduced) { this.setState(S.PLAYING, e.tr.id + ' (giảm chuyển động)'); await this.setStill(e.to, true); this.cur = e.to; return; }
      if (!e.clip) { this.setState(S.PLAYING, e.tr.id + ' (chưa có video)'); await this.setStill(e.to, true); this.cur = e.to; return; }
      this.setState(S.PRELOADING, e.tr.id + (e.reverse ? ' ←' : ''));
      const v = this.video(e.clip);
      this.loading(true);
      const skipP = new Promise(r => { this._skipOne = r; });
      try { const r = await Promise.race([this.ready(v, this.opt.timeout || 12000), skipP]); if (r === 'skip') { this.loading(false); await this.setStill(e.to, true); this.cur = e.to; return; } }
      catch (err) { return this.fallback(e, 'Mạng chậm / lỗi video'); }
      if (tok !== this.tok) return;
      this.loading(false);
      // Video bắt đầu đúng tiêu điểm của scene nguồn, trôi dần tới tiêu điểm scene đích
      const f0 = from.focal || [0.5, 0.5], f1 = to.focal || [0.5, 0.5];
      v.style.transition = 'none'; v.style.objectPosition = `${f0[0] * 100}% ${f0[1] * 100}%`;
      try { v.currentTime = 0; } catch (_) {}
      this.setState(S.PLAYING, e.tr.id + (e.reverse ? ' ←' : ''));
      const ended = Promise.race([skipP, new Promise(r => { this._skipOne = r; v.onended = () => r('end'); })]);
      const waiting = () => this.loading(true), playing = () => this.loading(false);
      v.addEventListener('waiting', waiting); v.addEventListener('playing', playing);
      if (!(await this.tryPlay(v, skipP))) { v.removeEventListener('waiting', waiting); v.removeEventListener('playing', playing); return this.fallback(e, 'Trình duyệt chặn phát video'); }
      const ff = await Promise.race([this.firstFrame(v).then(() => true), wait(3000).then(() => false)]);
      if (!ff) { v.pause(); v.removeEventListener('waiting', waiting); v.removeEventListener('playing', playing); return this.fallback(e, 'Không hiện được khung hình video'); }
      // Có khung hình đầu: hiện video, ẩn ảnh (giống hệt nhau nên không thấy đổi)
      this.showing = v; v.classList.add('on'); this.showStillLayer(false);
      requestAnimationFrame(() => { v.style.transition = `object-position ${(e.dur || 4) / this.speed}s ease-in-out`; v.style.objectPosition = `${f1[0] * 100}% ${f1[1] * 100}%`; });
      // Video đứng quá lâu khi mạng yếu → dự phòng
      let stall = 0; const guard = setInterval(() => { if (!v.paused && v.readyState < 3) { if ((stall += 500) > 8000) this._skipOne && this._skipOne('stall'); } else stall = 0; }, 500);
      const why = await ended;
      clearInterval(guard); v.removeEventListener('waiting', waiting); v.removeEventListener('playing', playing);
      this.loading(false);
      // Giữ khung cuối, đặt ảnh đích lên trên rồi mới ẩn video
      if (why === 'end') await this.setStill(e.to, false);
      else { v.pause(); await this.setStill(e.to, true); }
      this.stills[this.top].classList.add('on');
      v.classList.remove('on'); this.showing = null;
      v.pause(); try { v.currentTime = 0; } catch (_) {}
      this.cur = e.to;
      if (why === 'stall') this.setState(S.FALLBACK, e.tr.id + ' video đứng');
    }
    async fallback(e, why) {
      this.loading(false);
      this.setState(S.FALLBACK, e.tr.id + ': ' + why);
      await this.setStill(e.to, true);
      this.cur = e.to;
    }
    skip() {
      if (!this.busy) return;
      this.skipAll = true;
      if (this._skipOne) this._skipOne('skip');
    }

    // ---------- Tham quan tự động ----------
    async startGuided() {
      const route = (this.m.guided || []).filter(id => this.m.scenes[id]);
      if (!route.length) return;
      const g = this.guided = { on: true };
      this.el.querySelector('[data-a=guided]').textContent = '⏸ Dừng tham quan';
      this.el.classList.add('guided');
      let i = route.indexOf(this.cur);
      if (i < 0) { await this.goTo(route[0]); i = 0; }
      if (i >= route.length - 1) { await this.goTo(route[0]); i = 0; }
      for (let k = i + 1; k < route.length && g.on; k++) {
        await wait(this.opt.dwell != null ? this.opt.dwell : Math.round(2200 / this.speed));
        if (!g.on) break;
        await this.goTo(route[k]);
      }
      if (this.guided === g) this.stopGuided(true);
    }
    stopGuided(finished) {
      if (!this.guided) return;
      this.guided.on = false; this.guided = null;
      this.el.querySelector('[data-a=guided]').textContent = '▶ Tham quan tự động';
      this.el.classList.remove('guided');
      if (finished) this.toast('Đã tham quan hết các không gian — chọn ☰ Không gian để xem lại');
    }

    // ---------- Hotspot ----------
    renderHotspots() {
      const sc = this.m.scenes[this.cur];
      this.hs.innerHTML = (sc.hotspots || []).map((h, i) => h.to
        ? (() => { const e = this.g.edge(this.cur, h.to), vid = e && e.clip; return `<button type="button" class="hnt-h go${vid ? ' vid' : ''}" data-go="${esc(h.to)}" data-x="${h.x}" data-y="${h.y}"${vid ? ' title="Có video chuyển cảnh"' : ''}><i></i><span>${vid ? '🎬 ' : ''}${esc(h.label)}</span></button>`; })()
        : `<button type="button" class="hnt-h info" data-info="${i}" data-x="${h.x}" data-y="${h.y}"><i>i</i><span>${esc(h.label)}</span></button>`).join('');
      this.layoutHotspots();
      this.hs.classList.remove('hide');
    }
    // Quy đổi tọa độ chuẩn hóa (trên ảnh gốc) sang điểm trên màn hình theo object-fit và tiêu điểm hiện tại
    rect() {
      const W = this.stage.clientWidth, H = this.stage.clientHeight, sc = this.m.scenes[this.cur] || {}, f = sc.focal || [0.5, 0.5];
      // Mỗi điểm nhìn có thể có khổ ảnh riêng (VD khung lấy từ video 16:9 giữa các ảnh render 3:2)
      const A = sc.aspect ? sc.aspect[0] / sc.aspect[1] : this.aspect;
      const s = this.fit === 'cover' ? Math.max(W / A, H) / H : Math.min(W / A, H) / H;
      const rh = H * s, rw = rh * A;
      return { x: (W - rw) * f[0], y: (H - rh) * f[1], w: rw, h: rh, W, H };
    }
    layoutHotspots() {
      if (!this.cur) return;
      const r = this.rect();
      const M = 30, top = 70, bottom = r.H - 150;
      for (const b of this.hs.children) {
        let x = r.x + +b.dataset.x * r.w, y = r.y + +b.dataset.y * r.h;
        // Vùng dưới cùng là tiêu đề + thanh nút: điểm thông tin rơi vào đó thì ẩn, điểm chuyển phòng thì đẩy lên
        const out = x < M || y < M || x > r.W - M || y > r.H - M || (y > bottom && b.classList.contains('info'));
        // Điểm chuyển phòng nằm ngoài khung (điện thoại dọc cắt 2 bên): ghim vào mép màn hình, kèm mũi tên chỉ hướng
        const edge = out && b.classList.contains('go') ? (x < M ? 'l' : x > r.W - M ? 'r' : '') : '';
        if (edge) { x = edge === 'l' ? M : r.W - M; }
        if (!out || edge) y = Math.min(bottom, Math.max(top, y));
        b.hidden = out && !edge; b.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
        b.classList.toggle('edge', !!edge); b.dataset.edge = edge;
        b.classList.toggle('left', edge ? edge === 'r' : x > r.W * 0.62);
        const sp = b.querySelector('span'); if (sp) sp.dataset.arrow = edge === 'l' ? '‹ ' : edge === 'r' ? ' ›' : '';
        b._x = x; b._y = y;
      }
      // Các điểm ghim cùng một mép: giãn cách theo chiều dọc để không chồng nhau
      for (const side of ['l', 'r']) {
        const l = [...this.hs.children].filter(b => b.dataset.edge === side).sort((a, c) => a._y - c._y);
        for (let i = 1; i < l.length; i++) if (l[i]._y - l[i - 1]._y < 56) l[i]._y = l[i - 1]._y + 56;
        const over = l.length ? l[l.length - 1]._y - bottom : 0;
        if (over > 0) l.forEach(b => { b._y = Math.max(top, b._y - over); });
        l.forEach(b => { b.style.transform = `translate(${Math.round(b._x)}px, ${Math.round(b._y)}px)`; });
      }
    }
    showInfo(i) {
      const h = this.m.scenes[this.cur].hotspots[i], c = this.el.querySelector('.hnt-card');
      c.innerHTML = `<button type="button" class="hnt-x" data-a="close" aria-label="Đóng">×</button><small>${esc(this.m.scenes[this.cur].title)}</small><h3>${esc(h.label)}</h3><p>${esc(h.info || '')}</p>${this.m.illustrative ? '<p class="hnt-note">Nội dung minh họa</p>' : ''}`;
      c.hidden = false; this.el.querySelector('.hnt-menu').hidden = true;
    }
    toggleMenu() {
      const mnu = this.el.querySelector('.hnt-menu');
      if (!mnu.hidden) { mnu.hidden = true; return; }
      const sc = Object.entries(this.m.scenes).filter(([, s]) => !s.night);
      mnu.innerHTML = `<button type="button" class="hnt-x" data-a="close" aria-label="Đóng">×</button>` + (this.m.floors || []).map(f => {
        const l = sc.filter(([, s]) => s.floor === f.id);
        return l.length ? `<h4>${esc(f.name)}</h4><div class="hnt-grid">${l.map(([id, s]) => `<button type="button" data-scene="${esc(id)}" class="${id === this.cur ? 'cur' : ''}"><img src="${esc(this.url(s.thumb || s.still))}" alt="" loading="lazy"><span>${esc(s.title)}</span></button>`).join('')}</div>` : '';
      }).join('');
      mnu.hidden = false; this.el.querySelector('.hnt-card').hidden = true;
    }
    destroy() { this.tok++; this._ro && this._ro.disconnect(); root.removeEventListener('keydown', this._key); for (const v of this.pool.values()) { v.removeAttribute('src'); v.load(); } this.el.innerHTML = ''; }
  }
  TourPlayer.STATES = S;
  root.TourPlayer = TourPlayer;
})(window);
