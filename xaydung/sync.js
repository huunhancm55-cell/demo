'use strict';
/* Đồng bộ dữ liệu giữa các thiết bị qua Supabase.
   - Mỗi dự án / báo giá / nhật ký / khoản thu chi / hồ sơ là một dòng trong bảng `records`.
   - Máy nào cũng lưu đầy đủ dữ liệu cục bộ (chạy được khi mất mạng); có mạng thì đẩy thay đổi lên và kéo thay đổi về.
   - Ảnh nhật ký và tệp hồ sơ nằm trong kho lưu trữ `files` (p/<id> là ảnh, f/<id> là tệp). */
const Sync = (() => {
  const KINDS = ['projects', 'quotes', 'logs', 'costs', 'docs', 'tasks', 'changes', 'materials', 'attend', 'workers', 'freq', 'design'];
  // Chấm công (attend) + danh sách công nhân (workers, không có tiền): giám sát đồng bộ được khi máy chủ đã chạy supabase/attend.sql
  const SOFT = ['attend', 'workers', 'freq'];
  // Kế toán (supabase/fieldops.sql): đọc tất cả, chỉ ghi chứng từ / thu chi / chấm công / công nhân / đề nghị
  const ACCT_W = ['costs', 'docs', 'attend', 'workers', 'freq'];
  const acct = () => st.me?.role === 'accountant';
  const LIB = 'vendor/supabase-js-2.118.0.js';
  const BUCKET = 'files';
  const PAGE = 1000;

  let sb = null, user = null, chan = null, tick = 0, timer = 0;
  let running = false, again = false, pendingRender = false;
  let status = 'off', lastError = '', lastSync = 0;
  // synced: id -> { k: loại, j: JSON lần cuối khớp với máy chủ }; cursor: mốc thời gian đã kéo về; blobs: đường dẫn tệp đã có trên máy chủ
  let st = { synced: {}, cursor: '', blobs: [], uid: '' };

  // ---------- Cấu hình ----------
  function cfg() {
    let o = {};
    try { o = JSON.parse(localStorage.getItem('qlxd-sb') || '{}'); } catch (e) { /* bỏ qua */ }
    const c = window.QLXD_CONFIG || {};
    return { url: (o.url || c.supabaseUrl || '').trim().replace(/\/+$/, ''), key: (o.key || c.supabaseKey || '').trim(), override: !!o.url };
  }
  const configured = () => { const c = cfg(); return !!(c.url && c.key); };
  const persist = () => DB.set('kv', 'sync', st).catch(() => {});
  // Vai trò: chủ thầu (owner) toàn quyền; đội thợ (crew) chỉ công trình được giao, chỉ mốc tiến độ + nhật ký
  const crew = () => st.me?.role === 'crew' || st.me?.role === 'supervisor';
  const crewPids = () => new Set(st.me?.projects || []);
  const crewOk = r => crewPids().has(r.projectId);
  // Giám sát được lưu Biên bản nghiệm thu vào Hồ sơ của công trình được giao (máy chủ chặn loại hồ sơ khác)
  const supDoc = r => st.me?.role === 'supervisor' && r && r.type === 'Biên bản nghiệm thu' && crewOk(r);
  const supAtt = () => st.me?.role === 'supervisor' && !!st.me.attend;
  const supField = () => st.me?.role === 'supervisor' && !!st.me.field;
  const workerOk = w => (w.projects || []).some(id => crewPids().has(id));

  function loadScript(src) {
    return new Promise((res, rej) => {
      const s = document.createElement('script');
      // Quá 8 giây chưa tải xong thì bỏ, để kết nối lại (tránh kẹt "Đang kết nối…")
      const t = setTimeout(() => { s.remove(); rej(new Error('Tải thư viện đồng bộ quá lâu')); }, 8000);
      s.src = src + (loadScript.n ? `?r=${loadScript.n}` : ''); loadScript.n = (loadScript.n || 0) + 1;
      s.onload = () => { clearTimeout(t); res(); }; s.onerror = () => { clearTimeout(t); s.remove(); rej(new Error('Không tải được thư viện đồng bộ')); };
      document.head.appendChild(s);
    });
  }

  // ---------- So sánh dữ liệu ----------
  function current() {
    const m = new Map();
    if (crew()) {
      for (const k of ['projects', 'tasks', 'logs']) for (const r of S[k]) m.set(r.id, [k, r]);
      for (const r of S.docs) if (supDoc(r)) m.set(r.id, ['docs', r]);
      if (supAtt()) { for (const r of S.attend || []) if (crewOk(r)) m.set(r.id, ['attend', r]); for (const r of S.workers || []) if (workerOk(r)) m.set(r.id, ['workers', r]); }
      if (supField()) for (const r of S.freq || []) if (crewOk(r)) m.set(r.id, ['freq', r]);
      for (const r of S.design || []) if (crewOk(r)) m.set(r.id, ['design', r]); // chỉ đọc, không đẩy lên
      return m;
    }
    if (acct()) { for (const k of KINDS) for (const r of S[k] || []) m.set(r.id, [k, r]); return m; } // kế toán không đẩy cài đặt
    for (const k of KINDS) for (const r of S[k]) m.set(r.id, [k, r]);
    m.set('settings', ['settings', S.settings]);
    return m;
  }
  function dirtyList() {
    const cur = current(), up = [], del = [];
    const c = crew();
    for (const [id, [k, r]] of cur) {
      if (acct() && !ACCT_W.includes(k)) continue;
      if (c && k === 'design') continue;
      if (c && k === 'freq') { if (!supField() || !crewOk(r) || r.status !== 'req') continue; }
      else if (c && k === 'workers') { if (!supAtt() || !workerOk(r) || st.synced[id]) continue; } // giám sát chỉ thêm công nhân mới, không sửa
      else if (c && (k === 'projects' || !crewOk(r) || (k === 'docs' && !supDoc(r)))) continue; // đội thợ không sửa công trình, không ghi ngoài công trình được giao
      const j = JSON.stringify(r);
      if (st.synced[id]?.j !== j) up.push({ id, kind: k, data: r, deleted: false, _j: j });
    }
    for (const id in st.synced) if (!cur.has(id) && !(acct() && !ACCT_W.includes(st.synced[id].k)) && !(c && (st.synced[id].k === 'projects' || st.synced[id].k === 'docs' || st.synced[id].k === 'design' || SOFT.includes(st.synced[id].k)))) del.push({ id, kind: st.synced[id].k, data: null, deleted: true });
    return up.concat(del);
  }
  const blobPaths = rec => [...(rec?.photos || []).map(id => 'p/' + id), ...(rec?.files || []).map(f => 'f/' + f.id)];
  function referencedBlobs() {
    const s = new Set();
    if (crew()) { for (const l of [...S.logs, ...S.tasks, ...(supField() ? S.freq || [] : [])].filter(crewOk)) blobPaths(l).forEach(p => s.add(p)); for (const d of S.docs.filter(supDoc)) blobPaths(d).forEach(p => s.add(p)); return s; }
    for (const l of [...S.logs, ...S.projects, ...S.tasks, ...S.changes, ...S.materials, ...(S.freq || []), ...(S.design || [])]) blobPaths(l).forEach(p => s.add(p));
    for (const d of S.docs) blobPaths(d).forEach(p => s.add(p));
    return s;
  }
  function replaceInPlace(obj, data) {
    for (const k of Object.keys(obj)) delete obj[k];
    Object.assign(obj, data);
  }

  // ---------- Đẩy lên ----------
  async function push() {
    const known = new Set(st.blobs);
    for (const path of referencedBlobs()) {
      if (known.has(path)) continue;
      const id = path.slice(2);
      let blob = null;
      if (path[0] === 'p') { const src = await DB.get('photos', id).catch(() => null); if (src) blob = await (await fetch(src)).blob(); }
      else blob = await DB.get('files', id).catch(() => null);
      if (!blob) continue; // tệp của máy khác, máy này chưa tải về
      // Đội thợ / giám sát chỉ có quyền tải lên tệp mới (không ghi đè) — tệp đã có thì coi như xong
      const { error } = await sb.storage.from(BUCKET).upload(path, await blob.arrayBuffer(), { upsert: !crew() && !acct(), contentType: blob.type || 'application/octet-stream' });
      if (error && !((crew() || acct()) && /exist|duplicate|409/i.test(String(error.message || error.statusCode || error.error)))) throw error;
      known.add(path); st.blobs = [...known];
    }
    const all = dirtyList(), rows = all.filter(r => !SOFT.includes(r.kind)), soft = all.filter(r => SOFT.includes(r.kind));
    softErr = '';
    // Chấm công / công nhân đẩy riêng: máy chủ từ chối thì tiến độ, nhật ký… vẫn đồng bộ bình thường
    // Chủ thầu / kế toán: đẩy theo lô như dữ liệu khác; lô lỗi thì thử từng dòng
    let single = [];
    if (!crew()) for (let i = 0; i < soft.length; i += 200) {
      const chunk = soft.slice(i, i + 200), { error } = await sb.from('records').upsert(chunk.map(({ _j, ...x }) => x));
      if (error) { single.push(...chunk); continue; }
      for (const r of chunk) { if (r.deleted) delete st.synced[r.id]; else st.synced[r.id] = { k: r.kind, j: r._j }; }
    } else single = soft;
    for (const r of single) {
      const { _j, ...row } = r, { error } = await sb.from('records').upsert(row);
      if (error) {
        // Máy chủ từ chối (VD chủ thầu vừa xác nhận / duyệt): lấy bản trên máy chủ thay bản của máy này, không kẹt lỗi mãi
        const got = await sb.from('records').select('id,kind,data,deleted,updated_at').eq('id', r.id);
        const srv = !got.error && (got.data || []).find(x => x.id === r.id);
        if (srv) { apply(srv, current(), true); safeRender(); continue; }
        softErr = crew() ? 'Chưa đồng bộ được chấm công / đề nghị — báo chủ thầu kiểm tra quyền' : errMsg(error); continue;
      }
      if (r.deleted) delete st.synced[r.id]; else st.synced[r.id] = { k: r.kind, j: _j };
    }
    for (let i = 0; i < rows.length; i += 200) {
      const chunk = rows.slice(i, i + 200);
      const { error } = await sb.from('records').upsert(chunk.map(({ _j, ...r }) => r));
      if (error) throw error;
      for (const r of chunk) { if (r.deleted) delete st.synced[r.id]; else st.synced[r.id] = { k: r.kind, j: r._j }; }
    }
    return all.length;
  }
  let softErr = '';

  // ---------- Kéo về ----------
  function apply(row, cur, force) {
    const id = row.id, local = cur.get(id);
    const lj = local ? JSON.stringify(local[1]) : undefined, sj = st.synced[id]?.j;
    const dirty = local ? lj !== sj : sj !== undefined;
    if (dirty && !force) return false; // máy này có sửa chưa đẩy lên: giữ bản của máy này
    if (row.deleted) {
      delete st.synced[id];
      if (!local || local[0] === 'settings') return false;
      const arr = S[local[0]];
      arr.splice(arr.indexOf(local[1]), 1); cur.delete(id);
      if (['logs', 'projects', 'tasks', 'changes', 'materials', 'freq', 'design'].includes(local[0])) (local[1].photos || []).forEach(p => DB.del('photos', p));
      if (local[0] === 'docs' || local[0] === 'design') (local[1].files || []).forEach(f => DB.del('files', f.id));
      if (local[0] === 'projects' && S.ui.pid === id) S.ui.pid = '';
      return true;
    }
    if (!row.data || (row.kind !== 'settings' && !KINDS.includes(row.kind))) return false;
    const j = JSON.stringify(row.data);
    st.synced[id] = { k: row.kind, j };
    const known = new Set(st.blobs); blobPaths(row.data).forEach(p => known.add(p)); st.blobs = [...known];
    if (lj === j) return false;
    if (row.kind === 'settings') replaceInPlace(S.settings, row.data);
    else if (local) replaceInPlace(local[1], row.data);
    else { S[row.kind].push(row.data); cur.set(id, [row.kind, row.data]); }
    return true;
  }
  // Lùi mốc 30 giây để không bỏ sót dòng ghi đồng thời; dòng kéo trùng được bỏ qua
  function back30(ts) {
    const t = Date.parse(String(ts).replace(/(\.\d{3})\d+/, '$1'));
    return isNaN(t) ? ts : new Date(t - 30000).toISOString();
  }
  async function pull(force) {
    const cur = current();
    let changed = false, max = '';
    for (const table of crew() ? ['records', 'crew_projects_v', 'crew_design_v'] : ['records']) for (let off = 0; ; off += PAGE) {
      let q = sb.from(table).select('id,kind,data,deleted,updated_at');
      if (st.cursor) q = q.gt('updated_at', st.cursor);
      const { data, error } = await q.order('updated_at', { ascending: true }).order('id', { ascending: true }).range(off, off + PAGE - 1);
      if (error && table === 'crew_design_v') break; // máy chủ chưa chạy design-view.sql: bỏ qua, mọi thứ khác như cũ
      if (error) throw error;
      for (const row of data) { if (apply(row, cur, force)) changed = true; if (row.updated_at > max) max = row.updated_at; }
      if (data.length < PAGE) break;
    }
    if (max) { const c = back30(max); if (!st.cursor || c > st.cursor) st.cursor = c; }
    if (crew() && purge()) changed = true;
    return changed;
  }

  // Đội thợ: bỏ khỏi máy các công trình không còn được giao và mọi dữ liệu tiền bạc, hồ sơ
  function purge() {
    const ok = crewPids(), keepRec = (k, r) => (k === 'projects' ? ok.has(r.id) : ok.has(r.projectId));
    let n = 0;
    for (const k of ['projects', 'tasks', 'logs']) {
      const drop = S[k].filter(r => !keepRec(k, r));
      if (!drop.length) continue;
      n += drop.length;
      for (const r of drop) { delete st.synced[r.id]; (r.photos || []).forEach(p => DB.del('photos', p)); }
      S[k] = S[k].filter(r => keepRec(k, r));
    }
    for (const [k, keep] of [['attend', r => supAtt() && crewOk(r)], ['workers', r => supAtt() && workerOk(r)], ['freq', r => supField() && crewOk(r)], ['design', r => crewOk(r) && r.status === 'chosen']]) {
      const drop = (S[k] || []).filter(r => !keep(r));
      if (!drop.length) continue;
      n += drop.length; drop.forEach(r => delete st.synced[r.id]);
      S[k] = S[k].filter(keep);
    }
    for (const k of ['quotes', 'costs', 'docs', 'changes', 'materials']) {
      const drop = S[k].filter(r => !(k === 'docs' && supDoc(r)));
      if (!drop.length) continue;
      n += drop.length; drop.forEach(r => delete st.synced[r.id]);
      S[k] = S[k].filter(r => k === 'docs' && supDoc(r));
    }
    if (S.ui.pid && !ok.has(S.ui.pid)) S.ui.pid = '';
    return n > 0;
  }
  // Vai trò của tài khoản đang đăng nhập (bảng members)
  let meChecked = false;
  async function loadMe() {
    try { await loadMe2(); } finally {
      if (!meChecked) { meChecked = true; setTimeout(() => window.Gate && Gate.update(), 0); }
    }
  }
  // Chưa là thành viên: gửi (một lần) yêu cầu truy cập để chủ thầu duyệt
  async function requestAccess() {
    const em = String(user.email || '').toLowerCase(), m = user.user_metadata || {};
    if (!em) return 'pending';
    await sb.from('access_requests').upsert({ email: em, name: m.full_name || m.name || '', avatar: m.avatar_url || m.picture || '' }, { onConflict: 'email', ignoreDuplicates: true });
    const { data, error } = await sb.from('access_requests').select('status').eq('email', em);
    return error ? 'pending' : ((data || [])[0] || {}).status || 'pending';
  }
  async function loadMe2() {
    const { data, error } = await sb.from('members').select('*').ilike('email', user.email || '');
    if (error) return; // máy chủ chưa nâng cấp: giữ như cũ
    const row = (data || []).find(r => String(r.email).toLowerCase() === String(user.email).toLowerCase());
    let me = row ? { role: row.role || 'owner', name: row.name || '', projects: row.projects || [] } : { role: 'none', name: '', projects: [], request: await requestAccess().catch(() => 'pending') };
    // Chủ thầu: đếm yêu cầu truy cập đang chờ duyệt (hiện nhắc trên trang Dự án)
    if (me.role === 'owner') {
      const r = await sb.from('access_requests').select('email', { count: 'exact', head: true }).eq('status', 'pending');
      me.pending = r.error ? 0 : r.count || 0;
    }
    // Máy chủ chưa chạy attend.sql: hàm không có → tắt chấm công của giám sát, mọi thứ khác đồng bộ như cũ
    if (me.role === 'supervisor') {
      let a = null, f = null;
      try { a = await sb.rpc('hn_attend_on'); } catch (e) { a = null; }
      try { f = await sb.rpc('hn_field_on'); } catch (e) { f = null; }
      me.attend = !!(a && !a.error && a.data === true); me.field = !!(f && !f.error && f.data === true);
    }
    // Đội thợ bị thu hồi quyền: vẫn là đội thợ nhưng không còn công trình nào (xóa dữ liệu công trình trên máy)
    if (!row && crew()) me = { role: 'crew', name: st.me.name, projects: [] };
    const before = JSON.stringify(st.me || null);
    if (before === JSON.stringify(me)) return;
    const wasCrew = crew();
    st.me = me;
    if (crew() && !wasCrew) { st.cursor = ''; } // vừa thành đội thợ: kéo lại công trình được giao
    if (crew()) { purge(); DB.set('kv', 'state', S).catch(() => {}); }
    if (wasCrew && !crew()) st.cursor = ''; // được nâng lên chủ thầu: tải đủ dữ liệu
    await persist(); safeRender();
    setTimeout(() => window.Gate && Gate.update(), 0);
  }

  // Xóa trên máy chủ các ảnh/tệp không còn hồ sơ nào dùng
  async function cleanBlobs() {
    const keep = referencedBlobs(), orphan = st.blobs.filter(p => !keep.has(p));
    if (!orphan.length) return;
    const { error } = await sb.storage.from(BUCKET).remove(orphan);
    if (!error) st.blobs = st.blobs.filter(p => keep.has(p));
  }

  // ---------- Vòng đồng bộ ----------
  function schedule(ms = 0) {
    clearTimeout(timer);
    timer = setTimeout(run, ms);
  }
  async function run() {
    if (!sb || !user) return;
    if (running) { again = true; return; }
    running = true; setStatus('busy');
    try {
      await loadMe();
      if (window.Gate && st.me?.name) Gate.remember(); // cập nhật tên hiện trên màn hình đăng nhập
      if (st.me?.role === 'none') throw Object.assign(new Error('not member'), { code: '42501' });
      const first = !st.cursor && !Object.keys(st.synced).length;
      let changed = false;
      if (first) changed = await pull(true); // lần đầu trên máy này: lấy dữ liệu chung trước, rồi gộp phần riêng của máy lên
      await push();
      if (await pull(false)) changed = true;
      if (!crew() && !acct() && !dirtyList().length) await cleanBlobs();
      lastSync = Date.now(); lastError = softErr;
      setStatus('ok');
      if (changed) { DB.set('kv', 'state', S).catch(() => {}); safeRender(); }
    } catch (e) {
      lastError = errMsg(e);
      setStatus(navigator.onLine === false || /mạng/.test(lastError) ? 'offline' : 'err');
    } finally {
      await persist();
      running = false;
      if (again) { again = false; schedule(300); }
    }
  }
  function errMsg(e) {
    const m = String(e?.message || e || '');
    if (e?.code === '42501' || /row-level security|permission denied/i.test(m)) return 'Tài khoản này chưa được cấp quyền (chưa có trong danh sách thành viên).';
    if (/fetch|network|load failed|internet/i.test(m)) return 'Không có mạng — sẽ tự đồng bộ khi có mạng lại.';
    if (/jwt|token|session/i.test(m)) return 'Phiên đăng nhập hết hạn, hãy đăng nhập lại.';
    return m || 'Lỗi không rõ';
  }

  function inputFocused() {
    const a = document.activeElement;
    return a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && $('#main').contains(a);
  }
  function safeRender() {
    if (inputFocused()) { pendingRender = true; return; }
    pendingRender = false; render();
  }
  document.addEventListener('focusout', () => {
    if (pendingRender) setTimeout(() => { if (pendingRender && !inputFocused()) { pendingRender = false; render(); } }, 0);
  });

  // ---------- Trạng thái ----------
  function setStatus(s) {
    status = s;
    const c = $('#syncChip');
    if (!c) return;
    c.hidden = !user;
    const n = s === 'ok' || s === 'busy' ? 0 : dirtyList().length;
    const [ic, txt, cls] = {
      busy: ['⟳', 'Đang đồng bộ', ''], ok: ['✓', 'Đã đồng bộ', 'ok'], pending: ['⟳', 'Chờ đồng bộ', ''],
      offline: ['⚠', n ? `Ngoại tuyến · ${n} chờ` : 'Ngoại tuyến', 'warn'], err: ['⚠', 'Lỗi đồng bộ', 'warn'], off: ['', '', ''],
    }[s];
    c.className = 'syncchip ' + cls;
    c.innerHTML = `<b>${ic}</b><span>${txt}</span>`;
    c.title = lastError || txt;
    const live = $('#syncLive');
    if (live) live.innerHTML = statusLine();
  }
  function statusLine() {
    if (lastError) return `<span class="neg">${esc(lastError)}</span>`;
    if (status === 'busy') return 'Đang đồng bộ…';
    if (lastSync) return `Đồng bộ lần cuối lúc ${new Date(lastSync).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}`;
    return 'Chưa đồng bộ';
  }

  // ---------- Đăng nhập ----------
  function setUser(u) {
    if ((u?.id || '') === (user?.id || '')) return;
    user = u || null;
    meChecked = false;
    setTimeout(() => window.Gate && Gate.update(), 0);
    clearInterval(tick);
    if (chan) { try { sb.removeChannel(chan); } catch (e) { /* bỏ qua */ } chan = null; }
    if (user) {
      if (st.uid && st.uid !== user.id) st = { synced: {}, cursor: '', blobs: [], uid: '' }; // tài khoản khác: đồng bộ lại từ đầu
      st.uid = user.id; persist();
      try {
        chan = sb.channel('qlxd-records')
          .on('postgres_changes', { event: '*', schema: 'public', table: 'records' }, () => schedule(400))
          .subscribe();
      } catch (e) { /* không có cập nhật tức thì thì vẫn đồng bộ định kỳ */ }
      tick = setInterval(() => { if (document.visibilityState !== 'hidden') schedule(0); }, 30000);
      schedule(0);
    } else { lastError = ''; status = 'off'; }
    setStatus(user ? status : 'off');
    if (S.ui.tab === 'settings') safeRender();
  }
  async function connect() {
    if (sb || connect.busy || !configured()) return;
    connect.busy = true;
    try {
      if (!window.supabase?.createClient) await loadScript(LIB);
      const c = cfg();
      sb = supabase.createClient(c.url, c.key, { auth: { persistSession: true, autoRefreshToken: true, storageKey: 'qlxd-auth' } });
      sb.auth.onAuthStateChange((ev, session) => setTimeout(() => {
        // Mở link "đặt lại mật khẩu" trong email: hiện ô nhập mật khẩu mới
        if (ev === 'PASSWORD_RECOVERY' && window.Gate) Gate.recovering = true;
        setUser(session?.user || null);
        if (ev === 'PASSWORD_RECOVERY' && window.Gate) Gate.update();
      }, 0));
      const { data } = await sb.auth.getSession();
      setUser(data?.session?.user || null);
    } catch (e) {
      sb = null; lastError = errMsg(e);
      // Tự thử lại vài lần
      if ((connect.retry = (connect.retry || 0) + 1) <= 3) setTimeout(() => { if (!sb) { lastError = ''; connect(); } }, 1500);
    } finally { connect.busy = false; }
    if (S.ui.tab === 'settings') safeRender();
  }

  // Màn hình đăng nhập chờ tới khi biết đã có phiên đăng nhập hay chưa
  let readyDone;
  const ready = new Promise(r => { readyDone = r; });
  async function init() {
    try { const saved = await DB.get('kv', 'sync'); if (saved) st = { ...st, ...saved }; } catch (e) { /* bỏ qua */ }
    await connect();
    readyDone();
  }
  // Quên mật khẩu: Supabase gửi email có link quay lại app để đặt mật khẩu mới
  async function resetPassword(email) {
    if (!sb) { await connect(); if (!sb) return lastError || 'Không kết nối được máy chủ'; }
    try {
      const { error } = await sb.auth.resetPasswordForEmail(String(email).trim(), { redirectTo: location.href.split('#')[0].split('?')[0] });
      return error ? (/rate|seconds/i.test(error.message) ? 'Vừa gửi rồi, đợi một lúc rồi thử lại' : errMsg(error)) : '';
    } catch (err) { return errMsg(err); }
  }
  async function setPassword(password) {
    try {
      const { error } = await sb.auth.updateUser({ password });
      return error ? (/different/i.test(error.message) ? 'Mật khẩu mới phải khác mật khẩu cũ' : errMsg(error)) : '';
    } catch (err) { return errMsg(err); }
  }
  // Đăng nhập bằng Google: chuyển sang trang Google rồi quay về app
  async function loginGoogle(hint) {
    if (!sb) { await connect(); if (!sb) return lastError || 'Không kết nối được máy chủ'; }
    try {
      // Hỏi máy chủ đã bật Google chưa (nếu chưa, chuyển trang sẽ ra trang lỗi khó hiểu)
      const c = cfg(), r = await fetch(`${c.url}/auth/v1/settings`, { headers: { apikey: c.key } }).then(x => (x.ok ? x.json() : null)).catch(() => null);
      if (r && r.external && !r.external.google) return 'Chưa bật đăng nhập Google trên Supabase (Authentication → Sign In / Providers → Google)';
      const { error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.href.split('#')[0].split('?')[0], queryParams: hint ? { login_hint: hint } : { prompt: 'select_account' } } });
      if (error) return /not enabled|unsupported provider/i.test(error.message) ? 'Chưa bật đăng nhập Google trên Supabase (Authentication → Sign In / Providers → Google)' : errMsg(error);
      return '';
    } catch (err) { return errMsg(err); }
  }
  // Tên đăng nhập không có @ (VD "admin") → email nội bộ <tên>@huunhan.example.com (tên miền dành riêng, không ai nhận thư được)
  const LOGIN_DOMAIN = 'huunhan.example.com';
  const loginId = v => { v = String(v || '').trim(); return v && !v.includes('@') ? v.toLowerCase() + '@' + LOGIN_DOMAIN : v; };
  async function login(email, password) {
    if (!sb) { await connect(); if (!sb) return lastError || 'Không kết nối được máy chủ'; }
    try {
      const { data, error } = await sb.auth.signInWithPassword({ email: loginId(email), password });
      if (error) return /invalid/i.test(error.message) ? 'Sai email / tên đăng nhập hoặc mật khẩu' : /confirm/i.test(error.message) ? 'Email chưa được xác nhận — mở hộp thư để bấm link xác nhận' : errMsg(error);
      setUser(data.user); return '';
    } catch (err) { return errMsg(err); }
  }
  addEventListener('online', () => { if (!sb) connect(); else schedule(0); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && user) schedule(0); });

  // ---------- Tải ảnh / tệp của máy khác ----------
  async function download(path) {
    if (!sb || !user) return null;
    try {
      const { data, error } = await sb.storage.from(BUCKET).download(path);
      return error ? null : data;
    } catch (e) { return null; }
  }
  async function fetchPhoto(id) {
    const blob = await download('p/' + id);
    if (!blob) return null;
    const src = await blobToDataURL(blob.type ? blob : new Blob([blob], { type: 'image/jpeg' }));
    await DB.set('photos', id, src).catch(() => {});
    return src;
  }
  async function fetchFile(id) {
    const blob = await download('f/' + id);
    if (blob) await DB.set('files', id, blob).catch(() => {});
    return blob;
  }

  // ---------- Giao diện trong Cài đặt ----------
  function card() {
    const c = cfg();
    const head = `<div class="bold mb">Đồng bộ giữa các thiết bị</div>`;
    if (!configured()) return `<div class="card">${head}
      <p class="small muted mb">Nhập thông tin dự án Supabase của công ty để dữ liệu tự đồng bộ giữa điện thoại và máy tính. (Settings → API trên trang Supabase.)</p>
      <div class="fields"><div class="full"><label for="sbUrl">Project URL</label><input id="sbUrl" placeholder="https://xxxx.supabase.co" autocapitalize="off" autocorrect="off" spellcheck="false"></div>
      <div class="full"><label for="sbKey">Anon / publishable key</label><input id="sbKey" autocapitalize="off" autocorrect="off" spellcheck="false"></div></div>
      <div class="btns mt"><button class="btn primary" data-act="sbSaveCfg">Lưu cấu hình</button></div></div>`;
    if (!sb) return `<div class="card">${head}<p class="small muted mb">${lastError ? esc(lastError) : 'Đang kết nối…'}</p>
      <div class="btns"><button class="btn" data-act="sbRetry">Thử lại</button>${c.override ? `<button class="btn danger" data-act="sbResetCfg">Đổi máy chủ</button>` : ''}</div></div>`;
    if (!user) return `<div class="card">${head}
      <p class="small muted mb">Đăng nhập cùng một tài khoản trên điện thoại và máy tính để dùng chung dữ liệu. Dữ liệu đang có trên máy này sẽ được gộp vào dữ liệu chung.</p>
      <form id="sbLogin" class="fields">
        <div class="full"><label for="sbEmail">Email hoặc tên đăng nhập</label><input id="sbEmail" type="text" inputmode="email" autocomplete="username" autocapitalize="off" required></div>
        <div class="full"><label for="sbPass">Mật khẩu</label><input id="sbPass" type="password" autocomplete="current-password" required></div>
        <div class="full btns"><button class="btn primary" type="submit">Đăng nhập</button>${c.override ? `<button class="btn" type="button" data-act="sbResetCfg">Đổi máy chủ</button>` : ''}</div>
      </form></div>`;
    return `<div class="card">${head}
      <p class="small">Đã đăng nhập: <b>${esc(user.email || '')}</b></p>
      <p class="small muted mt" id="syncLive">${statusLine()}</p>
      <div class="btns mt"><button class="btn" data-act="sbSyncNow">⟳ Đồng bộ ngay</button><button class="btn" data-act="sbLogout">Đăng xuất</button></div></div>`;
  }

  Object.assign(ACT, {
    sbSaveCfg: () => {
      const url = $('#sbUrl').value.trim(), key = $('#sbKey').value.trim();
      if (!/^https?:\/\/[^/]+/.test(url) || key.length < 20) return toast('Kiểm tra lại Project URL và key');
      try { localStorage.setItem('qlxd-sb', JSON.stringify({ url, key })); } catch (e) { return toast('Không lưu được cấu hình'); }
      connect();
    },
    sbResetCfg: () => {
      if (!confirm('Bỏ cấu hình máy chủ đồng bộ trên máy này?')) return;
      try { localStorage.removeItem('qlxd-sb'); } catch (e) { /* bỏ qua */ }
      location.reload();
    },
    sbRetry: () => { sb = null; lastError = ''; connect(); },
    sbSyncNow: () => schedule(0),
    sbLogout: async () => {
      if (dirtyList().length && !confirm('Còn thay đổi chưa đồng bộ lên máy chủ. Vẫn đăng xuất?')) return;
      await sb.auth.signOut().catch(() => {});
      setUser(null);
      toast('Đã đăng xuất');
    },
  });
  document.addEventListener('submit', async e => {
    if (e.target.id !== 'sbLogin') return;
    e.preventDefault();
    const btn = $('button[type=submit]', e.target);
    btn.disabled = true;
    try {
      const { data, error } = await sb.auth.signInWithPassword({ email: loginId($('#sbEmail').value), password: $('#sbPass').value });
      if (error) toast(/invalid/i.test(error.message) ? 'Sai email hoặc mật khẩu' : errMsg(error));
      else { setUser(data.user); toast('Đã đăng nhập — đang đồng bộ'); }
    } catch (err) { toast(errMsg(err)); }
    btn.disabled = false;
  });

  return {
    init, card, fetchPhoto, fetchFile, login, loginGoogle, resetPassword, setPassword,
    // Thông tin hiện trên màn hình đăng nhập (tài khoản đã dùng trên máy)
    userInfo() {
      if (!user) return null;
      const m = user.user_metadata || {};
      return { email: user.email || '', name: st.me?.name || m.full_name || m.name || '', avatar: m.avatar_url || m.picture || '' };
    },
    ready: () => ready,
    isConfigured: () => configured(),
    knownUser: () => !!st.uid,
    signedIn: () => !!user,
    role: () => st.me?.role || 'owner',
    attendOn: () => supAtt(),
    fieldOn: () => supField(),
    // Đã biết vai trò của tài khoản đang đăng nhập chưa (màn hình đăng nhập chờ để không lộ giao diện)
    meKnown: () => !!st.me || meChecked,
    pendingCount: () => (st.me?.role === 'owner' ? st.me.pending || 0 : 0),
    checkNow: () => schedule(0),
    request: () => st.me?.request || '',
    async logout() { if (sb) await sb.auth.signOut().catch(() => {}); setUser(null); },
    me: () => ({ ...(st.me || { role: 'owner', name: '', projects: [] }), email: user?.email || '' }),
    client: () => (user ? sb : null),
    config: () => cfg(),
    // Kho công khai "share": ảnh chụp tiến độ cho chủ nhà xem qua link (chỉ thành viên được ghi)
    async shareUpload(path, body, type) {
      if (!sb || !user) throw new Error('Chưa đăng nhập đồng bộ');
      const { error } = await sb.storage.from('share').upload(path, body instanceof Blob ? await body.arrayBuffer() : body, { upsert: true, contentType: type, cacheControl: '60' });
      if (error) throw error;
    },
    async shareRemove(paths) {
      if (!sb || !user || !paths.length) return;
      const { error } = await sb.storage.from('share').remove(paths);
      if (error) throw error;
    },
    publicUrl: path => `${cfg().url.replace(/\/+$/, '')}/storage/v1/object/public/share/${path}`,
    // Gọi sau mỗi lần dữ liệu thay đổi trên máy này
    changed() { if (user && dirtyList().length) { setStatus('pending'); schedule(1500); } },
    // Quên trạng thái đồng bộ: lần đồng bộ sau sẽ gộp với dữ liệu chung, không xóa gì trên máy chủ
    async reset(signOut) {
      st = { synced: {}, cursor: '', blobs: [], uid: st.uid };
      await persist();
      if (signOut && sb && user) { await sb.auth.signOut().catch(() => {}); setUser(null); }
      else if (user) schedule(300);
    },
  };
})();
window.Sync = Sync;
