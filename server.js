// Haze — personal bio-link page. Zero dependencies. node server.js
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = +process.env.PORT || 5620;
const ROOT = __dirname;
const PUB = path.join(ROOT, 'public');
const DATA = process.env.DATA_DIR || path.join(ROOT, 'data');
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
// on your own PC (not the public host) no password is needed
const isLocal = req => !READONLY && ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress);
const authed = req => isLocal(req) || sessions.has(cookie(req).haze);
const hash = (pw, salt) => crypto.scryptSync(pw, salt, 32).toString('hex');
const ip = req => (req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();

function login(res) {
  const t = crypto.randomBytes(24).toString('hex');
  sessions.add(t);
  res.setHeader('Set-Cookie', `haze=${t}; HttpOnly; SameSite=Strict; Path=/; Max-Age=2592000`);
}

const inviteCache = new Map();

// Render's free plan sleeps after 15 min without traffic; ping our own public URL so it stays awake.
if (process.env.RENDER_EXTERNAL_URL) setInterval(() => fetch(process.env.RENDER_EXTERNAL_URL + '/api/ping').catch(() => { }), 10 * 60e3);

// ---- stats: views per day + link clicks ----
const STATS = path.join(DATA, 'stats.json');
const stats = readJSON(STATS, { days: {}, clicks: {}, refs: {} });
let statsDirty = false;
setInterval(() => { if (statsDirty) { statsDirty = false; writeJSON(STATS, stats); } }, 5000);
const today = () => new Date().toISOString().slice(0, 10);

// ---- free widget data (no API keys) ----
const wcache = new Map();
async function cached(key, ms, fn) {
  const c = wcache.get(key);
  if (c && Date.now() - c.t < ms) return c.d;
  const d = await fn(); wcache.set(key, { t: Date.now(), d }); return d;
}
const UA = { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/130 Safari/537.36', 'Accept-Language': 'en' };
const widgets = {
  async youtube(id) {
    let ch = id;
    if (!/^UC[\w-]{22}$/.test(id)) {
      const h = await (await fetch(`https://www.youtube.com/${id.startsWith('@') ? id : '@' + id}`, { headers: UA })).text();
      ch = (h.match(/rel="canonical" href="https:\/\/www\.youtube\.com\/channel\/(UC[\w-]{22})/) || h.match(/"externalId":"(UC[\w-]{22})"/) || h.match(/"channelId":"(UC[\w-]{22})"/) || [])[1];
      if (!ch) throw new Error('channel not found');
    }
    const x = await (await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${ch}`, { headers: UA })).text();
    const e = x.split('<entry>')[1]; if (!e) throw new Error('no videos');
    const g = re => (e.match(re) || [])[1];
    return { channel: (x.match(/<title>([^<]+)<\/title>/) || [])[1], id: g(/<yt:videoId>([^<]+)/), title: g(/<title>([^<]+)<\/title>/), published: g(/<published>([^<]+)/), views: g(/views="(\d+)"/) };
  },
  async roblox(name) {
    const u = (await (await fetch('https://users.roblox.com/v1/usernames/users', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ usernames: [name], excludeBannedUsers: true }) })).json()).data?.[0];
    if (!u) throw new Error('user not found');
    const [th, pr, fr] = await Promise.all([
      fetch(`https://thumbnails.roblox.com/v1/users/avatar-headshot?userIds=${u.id}&size=150x150&format=Png`).then(r => r.json()).catch(() => ({})),
      fetch('https://presence.roblox.com/v1/presence/users', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ userIds: [u.id] }) }).then(r => r.json()).catch(() => ({})),
      fetch(`https://friends.roblox.com/v1/users/${u.id}/followers/count`).then(r => r.json()).catch(() => ({}))
    ]);
    const p = pr.userPresences?.[0] || {};
    return { id: u.id, name: u.name, display: u.displayName, avatar: th.data?.[0]?.imageUrl, presence: ['Offline', 'Online', 'In game', 'In Studio', 'Invisible'][p.userPresenceType] || 'Offline', game: p.lastLocation || '', followers: fr.count };
  },
  async twitch(name) {
    const t = (await (await fetch(`https://decapi.me/twitch/uptime/${name}`)).text()).trim();
    const live = !/offline|not found|error/i.test(t);
    const title = live ? (await (await fetch(`https://decapi.me/twitch/title/${name}`)).text()).trim() : '';
    const game = live ? (await (await fetch(`https://decapi.me/twitch/game/${name}`)).text()).trim() : '';
    return { name, live, uptime: live ? t : '', title, game };
  },
  async github(name) {
    const u = await (await fetch(`https://api.github.com/users/${name}`, { headers: { 'User-Agent': 'haze' } })).json();
    if (!u.login) throw new Error('not found');
    return { login: u.login, name: u.name, avatar: u.avatar_url, repos: u.public_repos, followers: u.followers, bio: u.bio };
  }
};

function ogPage(html, origin) {
  const p = readJSON(PROFILE, {});
  const e = s => String(s || '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const bio = (Array.isArray(p.bio) ? p.bio : [p.bio]).filter(Boolean).join(' • ');
  const img = p.avatar && p.avatar.startsWith('/') ? origin + p.avatar : p.avatar || '';
  const meta = `<meta property="og:type" content="profile"><meta property="og:title" content="${e(p.displayName || p.username)}"><meta property="og:description" content="${e(bio)}">
<meta name="description" content="${e(bio)}"><meta name="theme-color" content="${e(p.theme?.accent || '#a855f7')}">${img ? `<meta property="og:image" content="${e(img)}"><meta name="twitter:card" content="summary">` : ''}`;
  return html.replace('<title>​</title>', `<title>${e(p.pageTitle || p.displayName)}</title>\n${meta}`);
}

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
      if (!views.seen[key]) {
        views.seen[key] = 1; views.total++; viewsDirty = true;
        const d = today(); stats.days[d] = (stats.days[d] || 0) + 1;
        let ref = 'direct'; try { ref = new URL(req.headers.referer || '').hostname || 'direct'; } catch { }
        if (ref !== (req.headers.host || '').split(':')[0]) { stats.refs[ref] = (stats.refs[ref] || 0) + 1; }
        statsDirty = true;
      }
      return send(res, 200, { views: views.total });
    }
    if (p === '/api/ping') return send(res, 200, 'ok', 'text/plain');
    if (p === '/api/click' && req.method === 'POST') {
      const { key } = JSON.parse(await body(req, 2000) || '{}');
      if (key) { const k = String(key).slice(0, 200); stats.clicks[k] = (stats.clicks[k] || 0) + 1; statsDirty = true; }
      return send(res, 200, { ok: true });
    }
    if (p === '/api/stats' && req.method === 'GET') {
      if (!authed(req)) return send(res, 401, { error: 'login' });
      return send(res, 200, { total: views.total, ...stats });
    }
    if (p.startsWith('/api/w/')) {
      const [, , , kind, ...rest] = p.split('/');
      const arg = rest.join('/').replace(/[^\w@.-]/g, '');
      if (!widgets[kind] || !arg) return send(res, 404, { error: 'unknown' });
      try { return send(res, 200, await cached(kind + arg, kind === 'twitch' ? 60e3 : 300e3, () => widgets[kind](arg))); }
      catch (e) { return send(res, 404, { error: e.message }); }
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
    if (p === '/' || p === '/index.html') {
      const proto = req.headers['x-forwarded-proto'] || 'http';
      return send(res, 200, ogPage(fs.readFileSync(path.join(PUB, 'profile.html'), 'utf8'), `${proto}://${req.headers.host}`), 'text/html; charset=utf-8');
    }
    const f = path.normalize(path.join(PUB, p));
    if (!f.startsWith(PUB)) return send(res, 403, 'no', 'text/plain');
    return serveFile(req, res, f);
  } catch (e) {
    send(res, 500, { error: String(e.message || e) });
  }
}).listen(PORT, () => console.log(`Haze running → http://localhost:${PORT}   (editor: /edit)`));
