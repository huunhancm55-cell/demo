// Máy chủ giả lập tối thiểu cho GoTrue / PostgREST / Storage, đủ cho các lệnh mà sync.js dùng
const http = require('http');
const users = { 'chu@test.vn': 'matkhau123', 'la@test.vn': 'matkhau123' };
const memberRows = new Map([['chu@test.vn', { email: 'chu@test.vn', role: 'owner', name: null, projects: [] }]]);
const rows = new Map();
const objects = new Map();
let seq = 0;
const stats = { upserts: 0, uploads: 0, downloads: 0, removes: 0, selects: 0 };

function ts() { // định dạng giống Postgres, có micro giây
  const d = new Date(Date.now()); seq = (seq + 1) % 1000;
  return d.toISOString().replace('Z', String(seq).padStart(3, '0') + '+00:00');
}
const userOf = req => { const m = /Bearer tok-(.+)$/.exec(req.headers.authorization || ''); return m ? m[1] : null; };
function send(res, code, body, type = 'application/json') {
  res.writeHead(code, { 'Access-Control-Allow-Origin': '*', 'Access-Control-Expose-Headers': '*', 'Content-Type': type });
  res.end(body === undefined ? '' : (Buffer.isBuffer(body) ? body : JSON.stringify(body)));
}
const googleUsers = new Set();
const session = email => ({ access_token: 'tok-' + email, token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: 'r-' + email,
  user: { id: 'u-' + email, aud: 'authenticated', role: 'authenticated', email, app_metadata: { provider: googleUsers.has(email) ? 'google' : 'email' }, user_metadata: googleUsers.has(email) ? { full_name: 'Nguyễn Hữu Tâm', avatar_url: 'http://localhost:8766/avatar.png' } : {}, created_at: '2026-01-01T00:00:00Z' } });

http.createServer((req, res) => {
  const chunks = [];
  req.on('data', c => chunks.push(c));
  req.on('end', () => {
    const buf = Buffer.concat(chunks), u = new URL(req.url, 'http://x'), p = u.pathname;
    if (req.method === 'OPTIONS') { res.writeHead(204, { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*' }); return res.end(); }
    if (p === '/__stats') return send(res, 200, { ...stats, rows: [...rows.values()], objects: [...objects.keys()] });
    if (p === '/auth/v1/token') {
      const b = JSON.parse(buf || '{}');
      if (u.searchParams.get('grant_type') === 'password' && users[b.email] === b.password) return send(res, 200, session(b.email));
      if (u.searchParams.get('grant_type') === 'refresh_token' && /^r-/.test(b.refresh_token)) return send(res, 200, session(b.refresh_token.slice(2)));
      return send(res, 400, { code: 400, error_code: 'invalid_credentials', msg: 'Invalid login credentials' });
    }
    // Đăng nhập Google giả lập: chuyển thẳng về app kèm phiên (email theo login_hint hoặc tham số mock_email)
    if (p === '/auth/v1/authorize') {
      if (u.searchParams.get('provider') !== 'google' || process.env.NO_GOOGLE) return send(res, 400, { code: 400, error_code: 'validation_failed', msg: 'Unsupported provider: provider is not enabled' });
      const email = u.searchParams.get('login_hint') || 'chu@test.vn'; googleUsers.add(email); stats.oauth = (stats.oauth || 0) + 1;
      const exp = Math.floor(Date.now() / 1000) + 3600;
      res.writeHead(302, { Location: u.searchParams.get('redirect_to') + '#access_token=tok-' + email + '&expires_at=' + exp + '&expires_in=3600&refresh_token=r-' + email + '&token_type=bearer&provider_token=x' }); return res.end();
    }
    if (p === '/auth/v1/settings') return send(res, 200, { external: { email: true, google: !process.env.NO_GOOGLE }, disable_signup: false });
    if (p === '/avatar.png') return send(res, 200, Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64'), 'image/png');
    if (p === '/auth/v1/recover' && req.method === 'POST') { stats.recover = JSON.parse(buf || '{}'); stats.recoverTo = u.searchParams.get('redirect_to'); return send(res, 200, {}); }
    if (p === '/auth/v1/user' && req.method === 'PUT') { const e = userOf(req), b = JSON.parse(buf || '{}'); if (!e) return send(res, 401, { msg: 'no' }); if (b.password) users[e] = b.password; return send(res, 200, session(e).user); }
    if (p === '/auth/v1/user') { const e = userOf(req); return e ? send(res, 200, session(e).user) : send(res, 401, { msg: 'no' }); }
    if (p === '/auth/v1/logout') return send(res, 204);
    if (p === '/auth/v1/signup' && req.method === 'POST') {
      const b = JSON.parse(buf || '{}');
      if (users[b.email]) return send(res, 422, { code: 422, error_code: 'user_already_exists', msg: 'User already registered' });
      users[b.email] = b.password; return send(res, 200, session(b.email));
    }
    const email = userOf(req), me = email && memberRows.get(email.toLowerCase()), member = me && me.role === 'owner', crew = me && (me.role === 'crew' || me.role === 'supervisor');
    const crewSees = r => crew && ((['tasks', 'logs'].includes(r.kind) && ((r.data && me.projects.includes(r.data.projectId)) || (r.deleted && !r.data))) || (me.role === 'supervisor' && r.kind === 'docs' && !r.deleted && r.data && r.data.type === 'Biên bản nghiệm thu' && me.projects.includes(r.data.projectId)));
    // supabase/attend.sql (giám sát chấm công) — bật bằng biến môi trường ATTEND=1
    const sup = me && me.role === 'supervisor' && process.env.ATTEND === '1';
    // supabase/fieldops.sql — bật bằng FIELD=1: đề nghị của giám sát (freq) + vai trò kế toán
    const fld = me && me.role === 'supervisor' && process.env.FIELD === '1', acc = me && me.role === 'accountant' && process.env.FIELD === '1';
    const fqSees = r => fld && r.kind === 'freq' && r.data && me.projects.includes(r.data.projectId);
    const fqWrite = (r, old) => fld && r.kind === 'freq' && !r.deleted && r.data && me.projects.includes(r.data.projectId) && r.data.status === 'req' && (!old || (old.data && me.projects.includes(old.data.projectId) && old.data.status === 'req'));
    const attSees = r => sup && r.data && ((r.kind === 'attend' && me.projects.includes(r.data.projectId)) || (r.kind === 'workers' && (r.data.projects || []).some(x => me.projects.includes(x))));
    const attWrite = (r, old) => sup && !r.deleted && r.data && (r.kind === 'attend' ? me.projects.includes(r.data.projectId) && !('ok' in r.data) && (!old || (old.data && me.projects.includes(old.data.projectId) && !('ok' in old.data))) : r.kind === 'workers' ? !old && (r.data.projects || []).some(x => me.projects.includes(x)) : false);
    const sel = list => {
      const idq = u.searchParams.get('id');
      if (idq && idq.startsWith('eq.')) list = list.filter(r => r.id === idq.slice(3));
      const gt = u.searchParams.get('updated_at');
      if (gt && gt.startsWith('gt.')) { const t = Date.parse(gt.slice(3)); list = list.filter(r => Date.parse(r.updated_at.replace(/(\.\d{3})\d+/, '$1')) > t); }
      list.sort((a, b) => a.updated_at < b.updated_at ? -1 : a.updated_at > b.updated_at ? 1 : a.id < b.id ? -1 : 1);
      const off = +(u.searchParams.get('offset') || 0), lim = +(u.searchParams.get('limit') || 1e9);
      return list.slice(off, off + lim);
    };
    // supabase/design-view.sql — bật bằng DESIGNV=1
    if (p === '/rest/v1/crew_design_v' && req.method === 'GET') {
      if (process.env.DESIGNV !== '1') return send(res, 404, { code: '42P01', message: 'relation "public.crew_design_v" does not exist' });
      if (!crew) return send(res, 200, []);
      return send(res, 200, sel([...rows.values()].filter(r => r.kind === 'design' && ((r.data && me.projects.includes(r.data.projectId)) || (r.deleted && !r.data))).map(r => { const ch = !r.deleted && r.data && r.data.status === 'chosen'; return { ...r, data: ch ? r.data : null, deleted: !ch }; })));
    }
    if (p === '/rest/v1/crew_projects_v' && req.method === 'GET') {
      if (!crew) return send(res, 200, []);
      const pick = d => { const o = {}; for (const k of ['id', 'name', 'client', 'address', 'start', 'end', 'status', 'photos', 'plan']) if (d[k] != null) o[k] = d[k]; return o; };
      return send(res, 200, sel([...rows.values()].filter(r => r.kind === 'projects' && me.projects.includes(r.id)).map(r => ({ ...r, data: r.deleted || !r.data ? null : pick(r.data) }))));
    }
    if (p === '/rest/v1/access_requests') {
      if (!email) return send(res, 401, { message: 'JWT required' });
      global.reqRows = global.reqRows || new Map();
      const R = global.reqRows, me2 = email.toLowerCase();
      const f = k => { const v = u.searchParams.get(k); return v && decodeURIComponent(v.replace(/^eq\./, '')); };
      if (req.method === 'GET' || req.method === 'HEAD') {
        let list = [...R.values()].filter(r => member || r.email === me2);
        if (f('email')) list = list.filter(r => r.email === f('email').toLowerCase());
        if (f('status')) list = list.filter(r => r.status === f('status'));
        if (req.method === 'HEAD') { res.writeHead(200, { 'Access-Control-Allow-Origin': '*', 'Access-Control-Expose-Headers': '*', 'Content-Range': '*/' + list.length }); return res.end(); }
        return send(res, 200, list.sort((a, b) => (a.created_at < b.created_at ? 1 : -1)));
      }
      if (req.method === 'POST') {
        for (const r of [].concat(JSON.parse(buf))) {
          if (r.email.toLowerCase() !== me2) return send(res, 403, { code: '42501', message: 'new row violates row-level security policy for table "access_requests"' });
          if (!R.has(r.email)) { R.set(r.email, { status: 'pending', created_at: new Date().toISOString(), ...r }); stats.reqMails = (stats.reqMails || 0) + 1; }
        }
        return send(res, 201);
      }
      if (!member) return send(res, 200, []);
      if (req.method === 'PATCH') { const r = R.get(f('email')); if (r) Object.assign(r, JSON.parse(buf)); return send(res, 204); }
      if (req.method === 'DELETE') { R.delete(f('email')); return send(res, 204); }
    }
    if (p === '/rest/v1/members') {
      if (!email) return send(res, 401, { message: 'JWT required' });
      const f = u.searchParams.get('email'), val = f && decodeURIComponent(f.replace(/^(eq|ilike)\./, '')).toLowerCase();
      if (req.method === 'GET') {
        let list = [...memberRows.values()].filter(r => member || r.email === email.toLowerCase());
        if (val) list = list.filter(r => r.email.toLowerCase() === val);
        return send(res, 200, list);
      }
      if (!member) return send(res, 403, { code: '42501', message: 'new row violates row-level security policy for table "members"' });
      if (req.method === 'POST') { for (const r of [].concat(JSON.parse(buf))) memberRows.set(r.email.toLowerCase(), { role: 'owner', name: null, projects: [], ...memberRows.get(r.email.toLowerCase()), ...r }); return send(res, 201); }
      if (req.method === 'PATCH') { const r = memberRows.get(val); if (r) Object.assign(r, JSON.parse(buf)); return send(res, 204); }
      if (req.method === 'DELETE') { memberRows.delete(val); return send(res, 204); }
    }
    if (p === '/rest/v1/rpc/hn_field_on') return process.env.FIELD === '1' ? send(res, 200, true) : send(res, 404, { code: 'PGRST202', message: 'Could not find the function public.hn_field_on' });
    if (p === '/rest/v1/rpc/hn_attend_on') return process.env.ATTEND === '1' ? send(res, 200, true) : send(res, 404, { code: 'PGRST202', message: 'Could not find the function public.hn_attend_on' });
    if (p === '/rest/v1/records') {
      if (!email) return send(res, 401, { message: 'JWT required' });
      if (req.method === 'GET') {
        stats.selects++;
        if (acc) return send(res, 200, sel([...rows.values()]));
        return send(res, 200, sel([...rows.values()].filter(r => member || crewSees(r) || attSees(r) || fqSees(r))));
      }
      if (req.method === 'POST') {
        const deny = () => send(res, 403, { code: '42501', message: 'new row violates row-level security policy for table "records"', details: null, hint: null });
        if (!member && !crew && !acc) return deny();
        if (acc) for (const r of [].concat(JSON.parse(buf))) if (!['costs', 'docs', 'attend', 'workers', 'freq'].includes(r.kind)) { stats.denied = (stats.denied || 0) + 1; return deny(); }
        if (crew) for (const r of [].concat(JSON.parse(buf))) { const old = rows.get(r.id); if (r.kind === 'freq') { if (!fqWrite(r, old)) { stats.denied = (stats.denied || 0) + 1; return deny(); } continue; } if (['attend', 'workers'].includes(r.kind)) { if (!attWrite(r, old)) { stats.denied = (stats.denied || 0) + 1; return deny(); } continue; } if (!crewSees(r) || (old && !(old.data && crewSees(old)))) { stats.denied = (stats.denied || 0) + 1; return deny(); } }
        if (!/merge-duplicates/.test(req.headers.prefer || '')) return send(res, 409, { message: 'duplicate key' });
        for (const r of [].concat(JSON.parse(buf))) { stats.upserts++; rows.set(r.id, { ...r, updated_at: ts() }); }
        return send(res, 201);
      }
    }
    const pub = /^\/storage\/v1\/object\/public\/share\/(.+)$/.exec(p);
    if (pub && req.method === 'GET') { const o = objects.get('share/' + decodeURIComponent(pub[1])); return o ? send(res, 200, o.body, o.type) : send(res, 400, { statusCode: '404', error: 'not_found', message: 'Object not found' }); }
    const sm = /^\/storage\/v1\/object\/share(?:\/(.+))?$/.exec(p);
    if (sm) {
      if (!member) return send(res, 400, { statusCode: '403', error: 'Unauthorized', message: 'new row violates row-level security policy' });
      const key = sm[1] && decodeURIComponent(sm[1]);
      if ((req.method === 'POST' || req.method === 'PUT') && key) { stats.uploads++; objects.set('share/' + key, { body: buf, type: req.headers['content-type'] }); return send(res, 200, { Id: key, Key: 'share/' + key }); }
      if (req.method === 'DELETE' && !key) { const { prefixes } = JSON.parse(buf); stats.removes += prefixes.length; prefixes.forEach(k => objects.delete('share/' + k)); return send(res, 200, prefixes.map(name => ({ name }))); }
    }
    const om = /^\/storage\/v1\/object\/(?:authenticated\/)?files(?:\/(.+))?$/.exec(p);
    if (om) {
      const key = om[1] && decodeURIComponent(om[1]);
      const dfile = crew && key && key.startsWith('f/') && req.method === 'GET' && process.env.DESIGNV === '1' && [...rows.values()].some(r => r.kind === 'design' && !r.deleted && r.data && r.data.status === 'chosen' && me.projects.includes(r.data.projectId) && (r.data.files || []).some(f => f.id === key.slice(2)));
      if (!member && !dfile && !(acc && key && req.method !== 'DELETE') && !(crew && key && (key.startsWith('p/') || (me.role === 'supervisor' && key.startsWith('f/') && req.method !== 'GET')) && req.method !== 'DELETE')) return send(res, 400, { statusCode: '403', error: 'Unauthorized', message: 'new row violates row-level security policy' });
      if ((req.method === 'POST' || req.method === 'PUT') && key) { stats.uploads++; objects.set(key, { body: buf, type: req.headers['content-type'] }); return send(res, 200, { Id: key, Key: 'files/' + key }); }
      if (req.method === 'GET' && key) { stats.downloads++; const o = objects.get(key); return o ? send(res, 200, o.body, o.type) : send(res, 400, { statusCode: '404', error: 'not_found', message: 'Object not found' }); }
      if (req.method === 'DELETE' && !key) { const { prefixes } = JSON.parse(buf); stats.removes += prefixes.length; prefixes.forEach(k => objects.delete(k)); return send(res, 200, prefixes.map(name => ({ name }))); }
    }
    send(res, 404, { message: 'not found ' + req.method + ' ' + p });
  });
}).on('upgrade', (req, sock) => sock.destroy()).listen(8766, () => console.log('mock on 8766'));
