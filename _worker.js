/* WAYMARK on Cloudflare Workers.
   Serves the app and a small API that keeps every project in one shared place.
   D1 (binding DB) holds the data. Plan PDFs and photos go in Workers KV (binding FILES_KV),
   or in R2 (binding FILES) if that's added later. wrangler.jsonc sets these up; Cloudflare
   creates the database and storage by itself on the first deploy.

   /            the team app. Team members sign in with their name and the team password.
   /review/     the client portal. /review/api only opens the one project the link's key
                belongs to, and clients can only answer the review, suggest signs and comment.

   One setting: the secret TEAM_PASSWORD (Worker › Settings › Variables and Secrets).
   Changing it signs everyone out. Never set DEV_TEAM_EMAIL on the live site (local testing only). */

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS docs (path TEXT PRIMARY KEY, parent TEXT NOT NULL, pid TEXT, data TEXT, v INTEGER NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS docs_pv ON docs (parent, v)`,
  `CREATE INDEX IF NOT EXISTS docs_v ON docs (v)`,
  `CREATE TABLE IF NOT EXISTS keys (pid TEXT PRIMARY KEY, k TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS blobs (id TEXT PRIMARY KEY, type TEXT, size INTEGER, by TEXT, at INTEGER)`,
  `CREATE TABLE IF NOT EXISTS people (email TEXT PRIMARY KEY, name TEXT, seen INTEGER)`,
  `CREATE TABLE IF NOT EXISTS tries (ip TEXT NOT NULL, at INTEGER NOT NULL)`
];
let schemaReady = null;
const ensureSchema = env => schemaReady || (schemaReady = env.DB.batch(SCHEMA.map(s => env.DB.prepare(s))).catch(e => { schemaReady = null; throw e; }));

const SEG = /^[A-Za-z0-9_-]{1,80}$/;
const CLIENT_COLS = ['rounds', 'signs', 'comments', 'answers']; /* answers: each reviewer's own record */
const MAX_DOC = 900 * 1024;          /* D1 keeps rows under 1 MB */
const MAX_FILE = 95 * 1024 * 1024;   /* Workers accept up to 100 MB per request */

const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const fail = (status, code) => json({ error: code }, status);
const rand = n => [...crypto.getRandomValues(new Uint8Array(n))].map(b => b.toString(16).padStart(2, '0')).join('');

/* a doc path is projects/<id> or projects/<id>/<collection>/<id> (and deeper pairs) */
function parsePath(p) {
  if (typeof p !== 'string' || p.length > 400) return null;
  const s = p.split('/');
  if (s.length < 2 || s.length % 2 || s[0] !== 'projects' || !s.every(x => SEG.test(x))) return null;
  return { path: p, parent: s.slice(0, -1).join('/'), pid: s[1], col: s.length >= 4 ? s[2] : null };
}
const validCol = c => typeof c === 'string' && c.length < 400 && c.split('/').length % 2 === 1 && c.split('/').every(x => SEG.test(x)) && c.startsWith('projects');

/* ---------- team sign-in: name + team password, kept in a signed cookie ---------- */
const enc = new TextEncoder();
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
async function hmac(env, msg) {
  const k = await crypto.subtle.importKey('raw', enc.encode('waymark-team|' + env.TEAM_PASSWORD), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', k, enc.encode(msg)));
}
function same(a, b) { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; }
function cookie(req, name) { const m = (req.headers.get('cookie') || '').match(new RegExp('(?:^|;\\s*)' + name + '=([^;]+)')); return m ? m[1] : ''; }
const DAYS = 60;
async function teamUser(req, env) {
  if (env.DEV_TEAM_EMAIL) return { email: String(env.DEV_TEAM_EMAIL).toLowerCase() };
  if (!env.TEAM_PASSWORD) return null;
  const c = decodeURIComponent(cookie(req, 'wm_team')); const [n, exp, sig] = c.split('|');
  if (!sig || !(+exp > Date.now())) return null;
  if (!same(sig, await hmac(env, n + '|' + exp))) return null;
  const name = n.slice(0, 40);
  return { email: name.toLowerCase(), name };
}
const ipOf = req => req.headers.get('cf-connecting-ip') || 'local';
async function signIn(req, env, url) {
  const o = req.headers.get('origin'); if (o && o !== url.origin) return fail(403, 'bad_origin');
  if (!env.TEAM_PASSWORD) return signinPage(url, 'WAYMARK isn’t set up yet: add the TEAM_PASSWORD secret in Cloudflare.');
  await ensureSchema(env);
  const ip = ipOf(req), since = Date.now() - 15 * 60e3;
  const n = (await env.DB.prepare('SELECT COUNT(*) AS n FROM tries WHERE ip = ? AND at > ?').bind(ip, since).first()).n;
  if (n >= 10) return signinPage(url, 'Too many tries. Wait 15 minutes and try again.');
  const f = await req.formData(); const name = String(f.get('name') || '').trim().slice(0, 40); const pw = String(f.get('password') || '').trim(); /* a stray space either side doesn't count (Vic, Dec 22) */
  if (!name) return signinPage(url, 'Add your name.');
  if (!same(await hmac(env, 'pw|' + pw), await hmac(env, 'pw|' + String(env.TEAM_PASSWORD).trim()))) {
    await env.DB.batch([env.DB.prepare('INSERT INTO tries (ip, at) VALUES (?, ?)').bind(ip, Date.now()), env.DB.prepare('DELETE FROM tries WHERE at < ?').bind(since)]);
    return signinPage(url, 'That password isn’t right.', name);
  }
  const exp = Date.now() + DAYS * 864e5; const clean = name.replace(/[|;,]/g, ' ');
  const val = encodeURIComponent(clean + '|' + exp + '|' + await hmac(env, clean + '|' + exp));
  const secure = url.protocol === 'https:' ? '; Secure' : '';
  return new Response(null, { status: 303, headers: { location: '/', 'set-cookie': `wm_team=${val}; Path=/; Max-Age=${DAYS * 86400}; HttpOnly; SameSite=Lax${secure}` } });
}
function signinPage(url, msg = '', name = '') {
  const e = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  return new Response(`<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Sign in · WAYMARK</title><link rel="icon" type="image/png" sizes="32x32" href="/brand/favicon-32.png"><link rel="icon" type="image/svg+xml" href="/brand/favicon.svg"><link rel="apple-touch-icon" href="/brand/apple-touch-icon.png"><style>
@font-face{font-family:Suisse;src:url(/fonts/SuisseIntl-Regular.woff2) format('woff2');font-weight:400}@font-face{font-family:Suisse;src:url(/fonts/SuisseIntl-SemiBold.woff2) format('woff2');font-weight:600}@font-face{font-family:SuisseMono;src:url(/fonts/SuisseIntlMono-Bold.woff2) format('woff2')}
*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;background:#F4F1EC;color:#231F20;font:15px/1.4 Suisse,system-ui,sans-serif}
form{width:min(380px,90vw);background:#FBF9F6;border:1px solid #231F20;padding:32px}.mark{display:flex;align-items:center;gap:10px;font-weight:600;letter-spacing:.02em;margin-bottom:28px}.mark svg{height:16px}
h1{font-weight:400;font-size:28px;margin:0 0 20px}label{display:block;font:11px SuisseMono,monospace;letter-spacing:.08em;text-transform:uppercase;margin:16px 0 6px}
input{width:100%;font:inherit;padding:11px 12px;border:1px solid #231F20;background:#fff;border-radius:0}input:focus{outline:2px solid #E62626;outline-offset:-1px}
button{margin-top:24px;width:100%;padding:14px;border:0;border-radius:99px;background:#E62626;color:#fff;font:600 15px Suisse,system-ui,sans-serif;cursor:pointer}.msg{color:#E62626;margin:0 0 4px}</style></head><body>
<form method="post" action="/signin"><div class="mark"><svg viewBox="0 0 114 126" aria-hidden="true"><path d="M114 125.06L82.096 0H31.904L0 125.06H114Z" fill="#E62626"/></svg>WAYMARK</div>
<h1>Sign in</h1>${msg ? `<p class="msg">${e(msg)}</p>` : ''}
<label for="n">Your name</label><input id="n" name="name" autocomplete="name" required value="${e(name)}" placeholder="eg. Jane">
<label for="p">Team password</label><input id="p" name="password" type="password" autocomplete="current-password" required ${name ? 'autofocus' : ''}>
<button>Sign in</button></form></body></html>`, { status: msg ? 401 : 200, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-frame-options': 'DENY' } });
}

/* ---------- client keys ---------- */
async function keysFor(env, pids) {
  const out = {}; if (!pids.length) return out;
  const have = await env.DB.prepare(`SELECT pid, k FROM keys WHERE pid IN (${pids.map(() => '?').join(',')})`).bind(...pids).all();
  for (const r of have.results) out[r.pid] = r.k;
  const missing = pids.filter(p => !out[p]);
  if (missing.length) {
    for (const p of missing) out[p] = rand(16);
    await env.DB.batch(missing.map(p => env.DB.prepare('INSERT OR IGNORE INTO keys (pid, k) VALUES (?, ?)').bind(p, out[p])));
    const again = await env.DB.prepare(`SELECT pid, k FROM keys WHERE pid IN (${missing.map(() => '?').join(',')})`).bind(...missing).all();
    for (const r of again.results) out[r.pid] = r.k;
  }
  return out;
}
async function clientOf(req, env, url) {
  const k = req.headers.get('x-wm-key') || url.searchParams.get('k') || '';
  const pid = req.headers.get('x-wm-project') || url.searchParams.get('p') || '';
  if (!/^[0-9a-f]{32}$/.test(k)) return null;
  if (pid) { const r = await env.DB.prepare('SELECT pid FROM keys WHERE pid = ? AND k = ?').bind(pid, k).first(); return r ? { pid: r.pid } : null; }
  const r = await env.DB.prepare('SELECT pid FROM keys WHERE k = ?').bind(k).first();
  return r ? { pid: r.pid } : null;
}

/* ---------- data ---------- */
async function sync(env, who, body) {
  const since = Math.max(0, +body.since || 0);
  let cols = [...new Set((body.cols || []).filter(validCol))].slice(0, 40);
  let fresh = [...new Set((body.fresh || []).filter(validCol))].slice(0, 40);
  if (who.client) {
    const mine = c => c === 'projects' || c.startsWith(`projects/${who.client}/`);
    cols = cols.filter(mine); fresh = fresh.filter(mine);
  }
  const q = []; const D = env.DB;
  q.push(D.prepare('SELECT COALESCE(MAX(v), 0) AS v FROM docs'));
  const own = c => who.client && c === 'projects';
  for (const c of fresh) q.push(own(c) ? D.prepare('SELECT path, data, v FROM docs WHERE path = ? AND data IS NOT NULL').bind('projects/' + who.client)
    : D.prepare('SELECT path, data, v FROM docs WHERE parent = ? AND data IS NOT NULL').bind(c));
  for (const c of cols) q.push(own(c) ? D.prepare('SELECT path, data, v FROM docs WHERE path = ? AND v > ?').bind('projects/' + who.client, since)
    : D.prepare('SELECT path, data, v FROM docs WHERE parent = ? AND v > ?').bind(c, since));
  const res = await D.batch(q);
  const v = res[0].results[0].v;
  const docs = []; const seen = new Set();
  for (const r of res.slice(1)) for (const d of r.results) { if (d.v > v || seen.has(d.path)) continue; seen.add(d.path); docs.push({ path: d.path, data: d.data == null ? null : JSON.parse(d.data) }); }
  /* the team sees each project's client key, so the app can build client links */
  if (!who.client) {
    const pids = docs.filter(d => d.data && d.path.split('/').length === 2).map(d => d.path.split('/')[1]);
    const ks = await keysFor(env, pids);
    for (const d of docs) if (d.data && d.path.split('/').length === 2) d.data.clientKey = ks[d.path.split('/')[1]];
  } else for (const d of docs) if (d.data) delete d.data.clientKey;
  return json({ v, docs });
}
async function write(env, who, body, url) {
  const p = parsePath(body.path); if (!p) return fail(400, 'bad_path');
  if (who.client && (p.pid !== who.client || !CLIENT_COLS.includes(p.col) || p.path.split('/').length !== 4)) return fail(403, 'not_allowed');
  let data = null;
  if (body.data != null) {
    if (typeof body.data !== 'object' || Array.isArray(body.data)) return fail(400, 'bad_data');
    const d = { ...body.data }; delete d.clientKey; data = JSON.stringify(d);
    if (data.length > MAX_DOC) return fail(413, 'too_large');
  }
  /* a client reviewer pressing Send: note it, so Daymark can be told once the answers are saved */
  let sent = null;
  if (who.client && p.col === 'answers' && data && !env.NOTIFY_WEBHOOK && /"sentAt"/.test(data)) console.error('WAYMARK alert not sent: NOTIFY_WEBHOOK is missing');
  if (who.client && p.col === 'answers' && data && env.NOTIFY_WEBHOOK) { const nd = JSON.parse(data); if (nd.sentAt) { const old = await env.DB.prepare('SELECT data FROM docs WHERE path = ?').bind(p.path).first(); const od = old && old.data ? JSON.parse(old.data) : {}; if (od.sentAt !== nd.sentAt) sent = nd; } }
  const r = await env.DB.prepare(`INSERT INTO docs (path, parent, pid, data, v) VALUES (?, ?, ?, ?, (SELECT COALESCE(MAX(v), 0) + 1 FROM docs))
    ON CONFLICT (path) DO UPDATE SET data = excluded.data, v = excluded.v RETURNING v`).bind(p.path, p.parent, p.pid, data).first();
  if (sent) { try { await notify(env, p.pid, sent, url); } catch (e) { console.error('WAYMARK alert failed: ' + e.message); } }
  return json({ ok: true, v: r.v });
}
/* tell the team a client has sent their answers: a Google Chat space, Slack, Teams or a Google Apps Script that emails.
   Set the secret NOTIFY_WEBHOOK in Cloudflare to switch it on; without it nothing is sent (Vic, Dec 22) */
async function notify(env, pid, a, url) {
  const get = async path => { const d = await env.DB.prepare('SELECT data FROM docs WHERE path = ?').bind(path).first(); return d && d.data ? JSON.parse(d.data) : {}; };
  const pj = await get('projects/' + pid), rd = await get('projects/' + pid + '/rounds/' + a.round);
  const n = { ok: 0, chg: 0, tbc: 0 }; let nn = 0; for (const x of Object.values(a.a || {})) { for (const f of ['loc', 'copy']) if (n[x[f]] != null) n[x[f]]++; if (x.nn) nn++; }
  const link = (url ? url.origin : '') + '/#project-' + pid + '/review';
  const who = (a.name || 'A reviewer') + (a.role ? ' (' + a.role + ')' : '');
  const where = (pj.name || 'a project') + (rd.name ? ', ' + rd.name : '');
  const sum = [n.ok + ' yes', n.chg + ' to change', n.tbc + ' TBC', nn ? nn + ' not needed' : ''].filter(Boolean).join(', ');
  const text = who + ' sent their review for ' + where + ': ' + sum + '. Review it: ' + link;
  const hook = String(env.NOTIFY_WEBHOOK).trim();
  const body = /chat\.googleapis\.com/.test(hook) ? { text } : /hooks\.slack\.com/.test(hook) ? { text: who + ' sent their review for *' + where + '*: ' + sum + '. <' + link + '|Review it>' } : { text, title: who + ' sent their review', project: pj.name || '', round: rd.name || '', reviewer: a.name || '', role: a.role || '', summary: sum, link };
  const res = await fetch(hook, { method: 'POST', headers: { 'content-type': 'application/json; charset=utf-8' }, body: JSON.stringify(body) });
  const said = (await res.text().catch(() => '')).slice(0, 200);
  /* shows in Cloudflare › waymark › Observability: 'WAYMARK alert sent' or why it wasn't */
  if (res.ok && !/^no$/.test(said.trim())) console.log('WAYMARK alert sent: ' + sum);
  else console.error('WAYMARK alert not sent: HTTP ' + res.status + ' ' + (said.trim() === 'no' ? '(wrong key)' : said));
}
async function upload(req, env, who) {
  const type = (req.headers.get('content-type') || 'application/octet-stream').slice(0, 120);
  const len = +req.headers.get('content-length') || 0;
  if (len > MAX_FILE) return fail(413, 'too_large');
  const buf = await req.arrayBuffer();
  if (buf.byteLength > MAX_FILE) return fail(413, 'too_large');
  const id = 'f' + rand(16);
  await putFile(env, id, buf, type);
  await env.DB.prepare('INSERT INTO blobs (id, type, size, by, at) VALUES (?, ?, ?, ?, ?)').bind(id, type, buf.byteLength, who.email || 'client:' + who.client, Date.now()).run();
  return json({ id, contentType: type });
}
/* files live in R2 (binding FILES) when it's set up, otherwise in KV (binding FILES_KV), which needs no card.
   KV holds up to 25 MB per entry, so bigger files are split into parts. */
const PART = 24 * 1024 * 1024;
async function putFile(env, id, buf, type) {
  if (env.FILES) return env.FILES.put(id, buf, { httpMetadata: { contentType: type } });
  if (!env.FILES_KV) throw new Error('no file storage: add the FILES_KV (or FILES) binding');
  const parts = Math.max(1, Math.ceil(buf.byteLength / PART));
  for (let i = 1; i < parts; i++) await env.FILES_KV.put(id + '.' + i, buf.slice(i * PART, (i + 1) * PART));
  await env.FILES_KV.put(id, buf.slice(0, PART), { metadata: { type, parts, size: buf.byteLength } });
}
async function blob(env, id) {
  if (!/^[A-Za-z0-9_-]{1,80}$/.test(id)) return fail(404, 'not_found');
  const h = new Headers({ 'cache-control': 'private, max-age=31536000, immutable', 'x-content-type-options': 'nosniff' });
  if (env.FILES) {
    const o = await env.FILES.get(id);
    if (o) { o.writeHttpMetadata(h); h.set('etag', o.httpEtag); return new Response(o.body, { headers: h }); }
  }
  if (env.FILES_KV) {
    const first = await env.FILES_KV.getWithMetadata(id, { type: 'stream' });
    if (first && first.value) {
      const m = first.metadata || {};
      h.set('content-type', m.type || 'application/octet-stream'); if (m.size) h.set('content-length', String(m.size));
      if (!(m.parts > 1)) return new Response(first.value, { headers: h });
      const { readable, writable } = new TransformStream();
      (async () => {
        try { await first.value.pipeTo(writable, { preventClose: true }); for (let i = 1; i < m.parts; i++) { const s = await env.FILES_KV.get(id + '.' + i, { type: 'stream' }); if (!s) throw new Error('missing part'); await s.pipeTo(writable, { preventClose: true }); } await writable.close(); }
        catch (e) { await writable.abort(e); }
      })();
      return new Response(readable, { headers: h });
    }
  }
  return fail(404, 'not_found');
}
const nameOf = e => { const l = String(e).split('@')[0].split(/[._-]/)[0]; return l ? l[0].toUpperCase() + l.slice(1) : e; };
const displayName = u => u.name || nameOf(u.email);

async function api(req, env, url, rest, client) {
  await ensureSchema(env);
  let who;
  if (client) { const c = await clientOf(req, env, url); if (!c) return fail(403, 'bad_key'); who = { client: c.pid }; }
  else { const u = await teamUser(req, env); if (!u) return fail(401, 'signed_out'); who = u; }
  const M = req.method;
  if (M === 'POST' && ['sync', 'doc', 'upload', 'profiles'].includes(rest)) {
    /* only same-site pages may write */
    const o = req.headers.get('origin'); if (o && o !== url.origin) return fail(403, 'bad_origin');
  }
  if (rest === 'me' && M === 'GET') {
    if (who.client) return json({ id: 'client', name: 'Client', client: true, project: who.client });
    await env.DB.prepare('INSERT INTO people (email, name, seen) VALUES (?, ?, ?) ON CONFLICT (email) DO UPDATE SET name = excluded.name, seen = excluded.seen').bind(who.email, displayName(who), Date.now()).run();
    return json({ id: who.email, name: displayName(who) });
  }
  if (rest === 'alert-test' && M === 'GET' && !who.client) {
    /* team only: sends a test alert and says what happened, without showing the secret link (Vic, Dec 23) */
    const hook = String(env.NOTIFY_WEBHOOK || '').trim();
    if (!hook) return json({ result: 'NOTIFY_WEBHOOK is missing or empty in Cloudflare. Rotate it, paste the link, then Deploy.' });
    let u; try { u = new URL(hook); } catch (e) { return json({ result: 'NOTIFY_WEBHOOK isn’t a valid link. It should start with https://script.google.com/', starts: hook.slice(0, 12) }); }
    const info = { host: u.host, endsInExec: /\/exec$/.test(u.pathname), hasKey: u.searchParams.has('k') };
    try {
      const res = await fetch(hook, { method: 'POST', headers: { 'content-type': 'application/json; charset=utf-8' }, body: JSON.stringify({ text: 'Test alert from WAYMARK', title: 'Test alert from WAYMARK', project: 'Test', round: 'Test round', reviewer: 'WAYMARK test', summary: 'If this arrived, alerts work.', link: url.origin }) });
      const said = (await res.text()).trim().slice(0, 200);
      const ok = res.ok && said === 'ok';
      return json({ result: ok ? 'Sent. Check your inbox.' : said === 'no' ? 'Google rejected the key. The ?k= part of NOTIFY_WEBHOOK doesn’t match KEY in the script.' : 'Google answered, but not with ok.', status: res.status, reply: ok || said === 'no' ? said : said.slice(0, 120), ...info });
    } catch (e) { return json({ result: 'Couldn’t reach the link: ' + e.message, ...info }); }
  }
  if (rest === 'sync' && M === 'POST') return sync(env, who, await req.json());
  if (rest === 'doc' && M === 'POST') return write(env, who, await req.json(), url);
  if (rest === 'upload' && M === 'POST') return upload(req, env, who);
  if (rest.startsWith('blob/') && M === 'GET') return blob(env, rest.slice(5));
  if (rest === 'profiles' && M === 'POST') {
    const ids = ((await req.json()).ids || []).filter(i => typeof i === 'string').slice(0, 200);
    const out = {}; const em = ids.filter(i => i !== 'client');
    const rows = em.length ? (await env.DB.prepare(`SELECT email, name FROM people WHERE email IN (${em.map(() => '?').join(',')})`).bind(...em).all()).results : [];
    for (const i of ids) { const r = rows.find(x => x.email === i); out[i] = { name: r ? r.name : i === 'client' ? 'Client' : nameOf(i) }; }
    return json(out);
  }
  if (rest === 'newkey' && M === 'POST' && !who.client) {
    /* a new client link for one project; the old link stops working */
    const { pid } = await req.json(); if (!SEG.test(pid || '')) return fail(400, 'bad_project');
    const k = rand(16); await env.DB.prepare('INSERT INTO keys (pid, k) VALUES (?, ?) ON CONFLICT (pid) DO UPDATE SET k = excluded.k').bind(pid, k).run();
    return json({ clientKey: k });
  }
  return fail(404, 'not_found');
}

/* the app's own pages, with the Cloudflare runtime added before the app's scripts */
async function page(env, url, review) {
  const r = await env.ASSETS.fetch(new Request(new URL('/', url)));
  const add = (review ? '<base href="/">' : '') + '<script src="/cf-runtime.js"></script>';
  return new HTMLRewriter().on('head', { element(e) { e.prepend(add, { html: true }); } })
    .transform(new Response(r.body, { status: r.status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-frame-options': 'DENY', 'referrer-policy': 'same-origin' } }));
}

export const _test = { teamUser };
export default {
  async fetch(req, env) {
    const url = new URL(req.url); const p = url.pathname;
    try {
      if (p.startsWith('/api/')) return await api(req, env, url, p.slice(5), false);
      if (p.startsWith('/review/api/')) return await api(req, env, url, p.slice(12), true);
      if (p === '/signin') return req.method === 'POST' ? await signIn(req, env, url) : signinPage(url);
      if (p === '/signout') return new Response(null, { status: 303, headers: { location: '/signin', 'set-cookie': 'wm_team=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax' } });
      if (p === '/review') return Response.redirect(url.origin + '/review/' + url.search + url.hash, 302);
      if (p === '/review/' || p === '/review/index.html') return await page(env, url, true);
      if (p === '/' || p === '/index.html') {
        if (!(await teamUser(req, env))) return Response.redirect(url.origin + '/signin', 302);
        return await page(env, url, false);
      }
      /* the client portal's own files load from the site root (see <base> in page()) */
      if (p.startsWith('/review/')) return Response.redirect(url.origin + p.slice(7) + url.search, 301);
      return env.ASSETS.fetch(req);
    } catch (e) {
      console.error(e);
      return fail(500, 'server_error');
    }
  }
};

