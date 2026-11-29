// Haze — personal bio-link page. Zero dependencies. node server.js
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = +process.env.PORT || 5620;
const ROOT = __dirname;
const PUB = path.join(ROOT, 'public');
const DATA = path.join(ROOT, 'data');
const UP = path.join(DATA, 'uploads');
fs.mkdirSync(UP, { recursive: true });

const PROFILE = path.join(DATA, 'profile.json');
const AUTH = path.join(DATA, 'auth.json');
const VIEWS = path.join(DATA, 'views.json');

const readJSON = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return d; } };
const writeJSON = (f, v) => { fs.writeFileSync(f + '.tmp', JSON.stringify(v, null, 2)); fs.renameSync(f + '.tmp', f); };

// READONLY=1 on the public host: the page is served from the published copy in site/, editing is off
const READONLY = !!process.env.READONLY;
const SITE = path.join(ROOT, 'site');
if (READONLY && fs.existsSync(path.join(SITE, 'profile.json'))) {
  fs.copyFileSync(path.join(SITE, 'profile.json'), PROFILE);
  const su = path.join(SITE, 'uploads');
  if (fs.existsSync(su)) for (const f of fs.readdirSync(su)) fs.copyFileSync(path.join(su, f), path.join(UP, f));
}
if (!fs.existsSync(PROFILE)) fs.copyFileSync(path.join(ROOT, 'default-profile.json'), PROFILE);

const sessions = new Set();
const views = readJSON(VIEWS, { total: 0, seen: {} });
let viewsDirty = false;
setInterval(() => { if (viewsDirty) { viewsDirty = false; writeJSON(VIEWS, views); } }, 5000);

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif',
  '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.mp4': 'video/mp4', '.webm': 'video/webm',
  '.mov': 'video/quicktime', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.m4a': 'audio/mp4',
  '.cur': 'image/x-icon', '.ani': 'application/octet-stream', '.ttf': 'font/ttf', '.otf': 'font/otf', '.woff2': 'font/woff2', '.woff': 'font/woff'
};

function send(res, code, body, type = 'application/json') {
  res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store' });
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}

function serveFile(req, res, file) {
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) return send(res, 404, 'Not found', 'text/plain');
    const type = MIME[path.extname(file).toLowerCase()] || 'application/octet-stream';
    const range = req.headers.range;
    if (range && /^bytes=/.test(range)) { // needed for video/audio seeking
      let [s, e] = range.replace('bytes=', '').split('-');
      s = parseInt(s, 10) || 0; e = e ? parseInt(e, 10) : st.size - 1;
      if (s >= st.size) { res.writeHead(416, { 'Content-Range': `bytes */${st.size}` }); return res.end(); }
      res.writeHead(206, { 'Content-Type': type, 'Content-Range': `bytes ${s}-${e}/${st.size}`, 'Accept-Ranges': 'bytes', 'Content-Length': e - s + 1 });
      return fs.createReadStream(file, { start: s, end: e }).pipe(res);
    }
    res.writeHead(200, { 'Content-Type': type, 'Content-Length': st.size, 'Accept-Ranges': 'bytes', 'Cache-Control': 'no-cache' });
    fs.createReadStream(file).pipe(res);
  });
}

function body(req, limit = 2e6) {
  return new Promise((ok, bad) => {
    const chunks = []; let n = 0;
    req.on('data', c => { n += c.length; if (n > limit) { bad(new Error('too large')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => ok(Buffer.concat(chunks)));
    req.on('error', bad);
  });
}

const cookie = req => Object.fromEntries((req.headers.cookie || '').split(';').map(s => s.trim().split('=')).filter(a => a[0]));
const authed = req => sessions.has(cookie(req).haze);
const hash = (pw, salt) => crypto.scryptSync(pw, salt, 32).toString('hex');
const ip = req => (req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();

function login(res) {
  const t = crypto.randomBytes(24).toString('hex');
  sessions.add(t);
  res.setHeader('Set-Cookie', `haze=${t}; HttpOnly; SameSite=Strict; Path=/; Max-Age=2592000`);
}

const inviteCache = new Map();

http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x');
  const p = decodeURIComponent(u.pathname);
  try {
    // ---- API ----
    if (p === '/api/profile' && req.method === 'GET') {
      const prof = readJSON(PROFILE, {});
      return send(res, 200, { ...prof, views: views.total });
    }
    if (p === '/api/view' && req.method === 'POST') {
      const key = crypto.createHash('sha1').update(ip(req) + new Date().toDateString()).digest('hex').slice(0, 16);
      if (!views.seen[key]) { views.seen[key] = 1; views.total++; viewsDirty = true; }
      return send(res, 200, { views: views.total });
    }
    if (READONLY && (req.method === 'PUT' || p === '/api/upload' || p === '/api/auth' || p.startsWith('/edit')))
      return send(res, 403, 'Editing is done locally. Run START.bat on your PC, then PUBLISH.bat.', 'text/plain; charset=utf-8');
    if (p === '/api/auth' && req.method === 'GET') {
      return send(res, 200, { hasPassword: fs.existsSync(AUTH), authed: authed(req) });
    }
    if (p === '/api/auth' && req.method === 'POST') {
      const { password } = JSON.parse(await body(req));
      if (!password || password.length < 4) return send(res, 400, { error: 'كلمة المرور قصيرة (4 أحرف على الأقل)' });
      if (!fs.existsSync(AUTH)) {
        const salt = crypto.randomBytes(16).toString('hex');
        writeJSON(AUTH, { salt, hash: hash(password, salt) });
        login(res); return send(res, 200, { ok: true, created: true });
      }
      const a = readJSON(AUTH);
      if (crypto.timingSafeEqual(Buffer.from(hash(password, a.salt)), Buffer.from(a.hash))) { login(res); return send(res, 200, { ok: true }); }
      return send(res, 401, { error: 'كلمة المرور غلط' });
    }
    if (p === '/api/profile' && req.method === 'PUT') {
      if (!authed(req)) return send(res, 401, { error: 'login' });
      const prof = JSON.parse(await body(req));
      delete prof.views;
      writeJSON(PROFILE, prof);
      return send(res, 200, { ok: true });
    }
    if (p === '/api/upload' && req.method === 'POST') {
      if (!authed(req)) return send(res, 401, { error: 'login' });
      const name = String(req.headers['x-filename'] || 'file');
      const ext = path.extname(name).toLowerCase();
      if (!MIME[ext]) return send(res, 400, { error: 'نوع الملف غير مدعوم: ' + ext });
      const buf = await body(req, 200e6);
      const fn = crypto.randomBytes(8).toString('hex') + ext;
      fs.writeFileSync(path.join(UP, fn), buf);
      return send(res, 200, { url: '/uploads/' + fn });
    }
    if (p.startsWith('/api/invite/')) { // Discord server invite info (proxied: discord.com has no CORS)
      const code = p.slice(12).replace(/[^\w-]/g, '');
      const c = inviteCache.get(code);
      if (c && Date.now() - c.t < 300e3) return send(res, 200, c.d);
      const r = await fetch(`https://discord.com/api/v10/invites/${code}?with_counts=true`);
      if (!r.ok) return send(res, 404, { error: 'invite not found' });
      const j = await r.json();
      const d = {
        name: j.guild?.name, id: j.guild?.id, icon: j.guild?.icon && `https://cdn.discordapp.com/icons/${j.guild.id}/${j.guild.icon}.png?size=128`,
        banner: j.guild?.banner && `https://cdn.discordapp.com/banners/${j.guild.id}/${j.guild.banner}.png?size=480`,
        online: j.approximate_presence_count, members: j.approximate_member_count, code
      };
      inviteCache.set(code, { t: Date.now(), d });
      return send(res, 200, d);
    }

    // ---- pages / files ----
    if (p.startsWith('/uploads/')) return serveFile(req, res, path.join(UP, path.basename(p)));
    if (p === '/edit' || p === '/edit/') return serveFile(req, res, path.join(PUB, 'edit.html'));
    if (p === '/' || p === '/index.html') return serveFile(req, res, path.join(PUB, 'profile.html'));
    const f = path.normalize(path.join(PUB, p));
    if (!f.startsWith(PUB)) return send(res, 403, 'no', 'text/plain');
    return serveFile(req, res, f);
  } catch (e) {
    send(res, 500, { error: String(e.message || e) });
  }
}).listen(PORT, () => console.log(`Haze running → http://localhost:${PORT}   (editor: /edit)`));
