(() => {
  const { platforms, badges, fonts } = window.HAZE;
  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const PREVIEW = new URLSearchParams(location.search).has('preview');
  const ICON = {
    pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 21s-7-6.2-7-12a7 7 0 0 1 14 0c0 5.8-7 12-7 12z"/><circle cx="12" cy="9" r="2.5"/></svg>',
    eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z"/><circle cx="12" cy="12" r="3"/></svg>',
    play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 4v16l13-8z"/></svg>',
    pause: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 4h4v16H6zM14 4h4v16h-4z"/></svg>',
    next: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M5 4v16l10-8zM16 4h3v16h-3z"/></svg>',
    prev: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M19 4v16L9 12zM5 4h3v16H5z"/></svg>',
    vol: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 5 6 9H2v6h4l5 4z" fill="currentColor"/><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/></svg>',
    share: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/></svg>',
    mute: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 5 6 9H2v6h4l5 4z" fill="currentColor"/><path d="m22 9-6 6M16 9l6 6"/></svg>'
  };
  const STATUS = { online: '#23a55a', idle: '#f0b232', dnd: '#f23f43', offline: '#80848e' };

  let renders = 0;
  let P = null, cleanups = [], audio = new Audio(), track = 0, entered = false;
  audio.preload = 'auto';
  const later = (fn, ms, every) => { const id = every ? setInterval(fn, ms) : setTimeout(fn, ms); cleanups.push(() => every ? clearInterval(id) : clearTimeout(id)); return id; };
  const on = (el, ev, fn, o) => { el.addEventListener(ev, fn, o); cleanups.push(() => el.removeEventListener(ev, fn, o)); };
  const toast = t => { const el = $('#toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('on'), 1800); };
  const hexA = (hex, a) => { const h = (hex || '#000').replace('#', ''); const n = parseInt(h.length === 3 ? h.replace(/./g, c => c + c) : h, 16); return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`; };
  const safeUrl = u => /^(https?:|mailto:|\/uploads\/)/i.test(u || '');
  const fmt = s => isFinite(s) ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}` : '0:00';

  function loadFont(t) {
    const id = 'font-link';
    let l = document.getElementById(id);
    if (t.fontUrl) {
      let st = document.getElementById('font-face') || Object.assign(document.head.appendChild(document.createElement('style')), { id: 'font-face' });
      st.textContent = `@font-face{font-family:'HazeCustom';src:url('${t.fontUrl.replace(/'/g, '')}');font-display:swap}`;
      return `'HazeCustom'`;
    }
    const spec = fonts[t.font] || fonts.Inter;
    const href = `https://fonts.googleapis.com/css2?family=${spec}&display=swap`;
    if (!l) { l = document.createElement('link'); l.id = id; l.rel = 'stylesheet'; document.head.appendChild(l); }
    if (l.href !== href) l.href = href;
    return `'${t.font || 'Inter'}'`;
  }

  // ---------- render ----------
  function render(p) {
    cleanups.forEach(f => f()); cleanups = [];
    P = p;
    const t = p.theme || {};
    const root = document.documentElement.style;
    root.setProperty('--accent', t.accent || '#a855f7');
    root.setProperty('--text', t.text || '#fff');
    root.setProperty('--card', hexA(t.card || '#0d0d14', (t.cardOpacity ?? 55) / 100));
    root.setProperty('--blur', (t.cardBlur ?? 14) + 'px');
    root.setProperty('--radius', (t.radius ?? 22) + 'px');
    root.setProperty('--icon', t.iconColor || t.text || '#fff');
    root.setProperty('--font', loadFont(t) + ', system-ui, sans-serif');
    const bl = p.blur || {};
    for (const k of ['links', 'widgets', 'player', 'badges']) root.setProperty('--blur-' + k, (bl[k] || 0) + 'px');
    root.setProperty('--blur-enter', (bl.enter ?? 18) + 'px');
    root.setProperty('--enter-dim', (p.enter?.dim ?? 60) / 100);
    textStyles(p.styles || {}, t);
    if (p.favicon && safeUrl(p.favicon)) $('#favicon').href = p.favicon;
    else if (p.avatar && safeUrl(p.avatar)) $('#favicon').href = p.avatar;

    renderBg(p.background || {});
    const app = $('#app');
    app.className = 'layout-' + (p.layout || 'classic');

    const deco = p.avatarDecoration || 'none';
    const avatarSrc = safeUrl(p.avatar) ? p.avatar : `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="${t.accent || '#a855f7'}"/><text x="50" y="66" font-size="46" text-anchor="middle" fill="#fff" font-family="sans-serif" font-weight="700">${esc((p.displayName || '?')[0].toUpperCase())}</text></svg>`)}`;
    const linkCls = p.linkStyle === 'buttons' ? 'buttons' : 'icons';
    const links = (p.links || []).filter(l => l.url).map((l, i) => {
      const pl = platforms[l.type] || platforms.custom;
      const icon = safeUrl(l.icon) ? l.icon : pl.icon;
      const c = t.monoIcons ? '' : `--c:${pl.color};`;
      const href = safeUrl(l.url) ? esc(l.url) : '#';
      const lbl = esc(l.label || pl.label);
      return `<a href="${href}" target="_blank" rel="noopener" data-i="${i}" ${linkCls === 'icons' ? `data-tip="${lbl}"` : ''}>
        <i class="ico" style="${c}--m:url('${icon}')"></i>${linkCls === 'buttons' ? `<span class="lbl">${lbl}</span><span class="arr">↗</span>` : ''}</a>`;
    }).join('');

    const name = esc(p.displayName || p.username || '');
    app.innerHTML = `
      <div class="card ${t.border !== false ? 'bordered' : ''} ${t.glow !== false ? 'glow' : ''} ent-${PREVIEW && renders++ && !p._replay ? 'none' : p.entrance || 'rise'}" id="card">
        ${p.shareButton !== false ? `<button id="shareBtn" aria-label="share" data-tip="share">${ICON.share}</button>` : ''}
        <div class="head">
          <div class="avatar-wrap deco-${deco} shape-${p.avatarShape || 'circle'} ave-${p.avatarEffect || 'none'}" id="avwrap">
            <img class="avatar" id="avatar" src="${avatarSrc}" alt="">
            ${safeUrl(p.decorationUrl) ? `<img class="deco-img" src="${esc(p.decorationUrl)}" alt="">` : ''}
          </div>
          <div class="info">
            <div class="name fx-${p.nameEffect || 'none'}" id="name" data-t="${name}">${name}</div>
            ${p.username && p.showUsername !== false ? `<div class="uname">@${esc(p.username)}</div>` : ''}
            <div class="badges">${(p.badges || []).filter(b => badges[b]).map(b => `<span class="badge" style="color:${badges[b].color}" data-tip="${badges[b].label}">${badges[b].svg}</span>`).join('')}
              ${(p.customBadges || []).filter(b => safeUrl(b.icon)).map(b => `<span class="badge" data-tip="${esc(b.label)}"><img src="${esc(b.icon)}" style="width:100%;height:100%;object-fit:contain"></span>`).join('')}</div>
            <div class="bio" id="bio"></div>
            <div class="meta">
              ${p.location ? `<span>${ICON.pin}${esc(p.location)}</span>` : ''}
              ${p.showViews !== false ? `<span data-tip="views">${ICON.eye}<b id="views">${(p.views || 0).toLocaleString()}</b></span>` : ''}
            </div>
          </div>
        </div>
        ${links ? `<div class="links ${linkCls}">${links}</div>` : ''}
        <div id="discordW"></div>
        <div id="extraW"></div>
        <div id="inviteW"></div>
        ${spotifyEmbed(p.spotify?.url)}
        ${hasPlayer(p) && plPos(p) === 'card' ? playerHTML(p) : ''}
      </div>
      ${hasPlayer(p) && plPos(p) !== 'card' ? `<div class="pl-float pl-at-${plPos(p)}">${playerHTML(p)}</div>` : ''}`;

    on(app, 'click', e => {
      if (e.target.closest('#shareBtn')) return share(p);
      const a = e.target.closest('.links a'); if (!a) return;
      const l = p.links[a.dataset.i];
      if (!PREVIEW) navigator.sendBeacon?.('/api/click', JSON.stringify({ key: (l.label || l.type) + ' — ' + l.url }));
      if (!safeUrl(l.url)) { e.preventDefault(); navigator.clipboard?.writeText(l.url).then(() => toast(`تم النسخ: ${l.url}`), () => toast(l.url)); }
    });

    // icon fallback when simple-icons doesn't have the slug
    app.querySelectorAll('.ico').forEach(el => {
      const m = el.style.getPropertyValue('--m').match(/url\('(.+)'\)/);
      if (!m || m[1].startsWith('data:')) return;
      const img = new Image(); img.onerror = () => el.style.setProperty('--m', `url('${platforms.custom.icon}')`); img.src = m[1];
    });

    if (p.nameEffect === 'sparkle') sparkles($('#name'));
    typewriter($('#bio'), Array.isArray(p.bio) ? p.bio : String(p.bio || '').split('\n'), p.typewriter !== false);
    tabTitle(p.pageTitle || p.displayName || '', p.tabAnimation);
    if (p.tilt !== false) tilt($('#card'));
    particles(p.particles || 'none');
    cursor(p.cursor || {});
    if (p.discord?.userId) lanyard(p.discord, avatarSrc === p.avatar);
    if (p.discord?.invite) invite(p.discord.invite);
    extraWidgets(p.widgets || {});
    setupAudio(p.audio || {}, p.background || {});
  }

  const videoSound = p => p.background?.type === 'video' && safeUrl(p.background?.url) && p.background?.videoSound;

  // per-element colour + glow, written as one stylesheet
  function textStyles(st, t) {
    const SEL = { name: '#app .name', username: '#app .uname', bio: '#app .bio', meta: '#app .meta', links: '#app .links.buttons a .lbl', widgets: '#app .widget' };
    let css = '';
    for (const [k, sel] of Object.entries(SEL)) {
      const s = st[k]; if (!s) continue;
      if (s.color) css += `${sel}${k === 'name' ? ':not(.fx-rainbow):not(.fx-gradient)' : ''}{color:${s.color};opacity:1}`;
      if (s.glow) { const c = s.glowColor || t.accent || '#a855f7', n = s.glowSize ?? 10; css += `${sel}{filter:drop-shadow(0 0 ${n / 2}px ${c}) drop-shadow(0 0 ${n}px ${c})}`; }
    }
    if (st.icons?.glow) { const c = st.icons.glowColor || t.accent; css += `#app .links .ico{filter:drop-shadow(0 0 ${(st.icons.glowSize ?? 10) / 2}px ${c})}`; }
    (document.getElementById('textstyles') || Object.assign(document.head.appendChild(document.createElement('style')), { id: 'textstyles' })).textContent = css;
  }

  function renderBg(b) {
    const bg = $('#bg');
    bg.classList.toggle('fx-zoom', !!b.zoom);
    bg.classList.toggle('fx-hue', !!b.hue);
    if (!b.parallax) bg.querySelector('img,video')?.style.removeProperty('translate');
    $('#bgfx').innerHTML = ['vignette', 'scanlines', 'grain'].filter(k => b[k]).map(k => `<div class="bgfx-${k}"></div>`).join('');
    if (b.parallax && !matchMedia('(hover: none)').matches) on(window, 'mousemove', e => {
      const m = bg.querySelector('img,video'); if (!m) return;
      m.style.translate = `${(e.clientX / innerWidth - .5) * -24}px ${(e.clientY / innerHeight - .5) * -24}px`;
    });
    bg.style.setProperty('--bgblur', (b.blur || 0) + 'px');
    bg.style.setProperty('--dim', (b.dim ?? 35) / 100);
    document.body.style.background = b.color || '#07070b';
    const key = b.type + '|' + b.url;
    if (bg.dataset.key === key) return;
    bg.dataset.key = key;
    if (b.type === 'video' && safeUrl(b.url)) bg.innerHTML = `<video src="${esc(b.url)}" autoplay muted loop playsinline></video>`;
    else if (b.type === 'image' && safeUrl(b.url)) bg.innerHTML = `<img src="${esc(b.url)}" alt="">`;
    else if (b.type === 'gradient') bg.innerHTML = `<div style="position:absolute;inset:0;background:radial-gradient(1200px 700px at 20% 10%, ${hexA(P.theme?.accent || '#a855f7', .45)}, transparent 60%), radial-gradient(900px 600px at 90% 90%, ${hexA(b.color2 || '#3b82f6', .4)}, transparent 60%), ${b.color || '#07070b'}"></div>`;
    else bg.innerHTML = '';
  }

  function spotifyEmbed(url) {
    const m = String(url || '').match(/open\.spotify\.com\/(?:intl-[a-z]+\/)?(track|album|playlist|artist|episode|show)\/([A-Za-z0-9]+)/);
    if (!m) return '';
    const h = m[1] === 'track' || m[1] === 'episode' ? 80 : 152;
    return `<div class="spot"><iframe src="https://open.spotify.com/embed/${m[1]}/${m[2]}?utm_source=generator&theme=0" height="${h}" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" loading="lazy"></iframe></div>`;
  }

  // ---------- typewriter bio ----------
  function typewriter(el, lines, animate) {
    lines = lines.filter(Boolean);
    if (!lines.length) return;
    if (!animate) { el.innerHTML = lines.map(rich).join('<br>'); return; }
    let li = 0, ci = 0, del = false;
    const step = () => {
      const s = plain(lines[li]);
      el.innerHTML = (ci === s.length && !del ? rich(lines[li]) : esc(s.slice(0, ci))) + '<span class="caret"></span>';
      if (!del && ci < s.length) { ci++; return later(step, 55 + Math.random() * 50); }
      if (!del) { if (lines.length === 1) return; del = true; return later(step, 2200); }
      if (ci > 0) { ci--; return later(step, 28); }
      del = false; li = (li + 1) % lines.length; later(step, 400);
    };
    step();
  }

  // bio markup: **bold**  *italic*  {#ff0066|coloured}  [text](https://link)
  function rich(s) {
    return esc(s)
      .replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener" class="biolink">$1</a>')
      .replace(/\{(#[0-9a-fA-F]{3,8})\|([^}]+)\}/g, '<span style="color:$1">$2</span>')
      .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/\*([^*]+)\*/g, '<i>$1</i>');
  }
  const plain = s => s.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/\{#[0-9a-fA-F]{3,8}\|([^}]+)\}/g, '$1').replace(/\*\*?([^*]+)\*\*?/g, '$1');

  // ---------- extra widgets (YouTube / Twitch / Roblox / GitHub) ----------
  async function extraWidgets(w) {
    const box = $('#extraW'); const out = {};
    const get = async (k, arg) => { try { const r = await fetch(`/api/w/${k}/${encodeURIComponent(arg)}`); if (r.ok) out[k] = await r.json(); } catch { } };
    await Promise.all(['youtube', 'twitch', 'roblox', 'github'].filter(k => w[k]).map(k => get(k, String(w[k]).trim().replace(/^https?:\/\/[^/]+\//, '').replace(/\/$/, ''))));
    if (!box.isConnected) return;
    let h = '';
    if (out.youtube?.id) h += w.youtubeEmbed
      ? `<div class="spot"><iframe src="https://www.youtube-nocookie.com/embed/${esc(out.youtube.id)}" height="200" allow="encrypted-media; picture-in-picture; fullscreen" loading="lazy"></iframe></div>`
      : `<a class="widget wlink" href="https://youtu.be/${esc(out.youtube.id)}" target="_blank" rel="noopener"><img class="w-thumb" src="https://i.ytimg.com/vi/${esc(out.youtube.id)}/mqdefault.jpg"><div class="w-body"><div class="w-sub" style="color:#ff4e45">▶ Latest video · ${esc(out.youtube.channel)}</div><div class="w-title clamp">${esc(out.youtube.title)}</div>${out.youtube.views ? `<div class="w-sub">${(+out.youtube.views).toLocaleString()} views</div>` : ''}</div></a>`;
    if (out.twitch) h += `<a class="widget wlink" href="https://twitch.tv/${esc(out.twitch.name)}" target="_blank" rel="noopener"><div class="w-av ico-box" style="background:#9146FF"><i class="ico" style="--c:#fff;--m:url('${platforms.twitch.icon}')"></i></div><div class="w-body"><div class="w-title">${esc(out.twitch.name)} ${out.twitch.live ? '<span class="live">LIVE</span>' : ''}</div><div class="w-sub">${out.twitch.live ? esc(out.twitch.title) + (out.twitch.game ? ' · ' + esc(out.twitch.game) : '') : 'Offline'}</div></div></a>`;
    if (out.roblox) { const c = { Online: '#3b82f6', 'In game': '#22c55e', 'In Studio': '#f59e0b' }[out.roblox.presence] || '#80848e'; h += `<a class="widget wlink" href="https://www.roblox.com/users/${out.roblox.id}/profile" target="_blank" rel="noopener">${out.roblox.avatar ? `<img class="w-av" src="${esc(out.roblox.avatar)}">` : ''}<div class="w-body"><div class="w-title">${esc(out.roblox.display)} <span class="w-sub" style="margin:0">@${esc(out.roblox.name)}</span></div><div class="w-sub"><span class="dot" style="background:${c}"></span> ${esc(out.roblox.presence)}${out.roblox.game ? ' · ' + esc(out.roblox.game) : ''}${out.roblox.followers != null ? ` · ${out.roblox.followers.toLocaleString()} followers` : ''}</div></div></a>`; }
    if (out.github) h += `<a class="widget wlink" href="https://github.com/${esc(out.github.login)}" target="_blank" rel="noopener"><img class="w-av" src="${esc(out.github.avatar)}"><div class="w-body"><div class="w-title">${esc(out.github.name || out.github.login)}</div><div class="w-sub">${out.github.repos} repos · ${out.github.followers} followers</div></div></a>`;
    box.innerHTML = h;
  }

  // ---------- share + QR ----------
  function share(p) {
    const url = location.origin + '/';
    let m = $('#shareM');
    if (!m) {
      m = document.createElement('div'); m.id = 'shareM';
      m.innerHTML = `<div class="sh-card"><div id="qr"></div><div class="sh-url"></div><div class="sh-row"><button data-a="copy">Copy link</button><button data-a="native">Share…</button><button data-a="close">✕</button></div></div>`;
      document.body.appendChild(m);
      m.onclick = e => {
        const a = e.target.dataset.a;
        if (e.target === m || a === 'close') m.classList.remove('on');
        if (a === 'copy') navigator.clipboard?.writeText(url).then(() => toast('تم نسخ الرابط'));
        if (a === 'native') navigator.share ? navigator.share({ title: p.displayName, url }).catch(() => { }) : navigator.clipboard?.writeText(url).then(() => toast('تم نسخ الرابط'));
      };
    }
    m.querySelector('.sh-url').textContent = url;
    const draw = () => { const q = $('#qr'); q.innerHTML = ''; new QRCode(q, { text: url, width: 180, height: 180, colorDark: '#000', colorLight: '#fff' }); };
    if (window.QRCode) draw();
    else { const s = document.createElement('script'); s.src = 'https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js'; s.onload = draw; document.head.appendChild(s); }
    m.classList.add('on');
  }

  function tabTitle(title, mode) {
    if (!title) return;
    if (mode === 'typewriter') {
      let i = 0, dir = 1;
      later(() => { i += dir; if (i >= title.length) dir = -1; if (i <= 1) dir = 1; document.title = title.slice(0, Math.max(1, i)); }, 280, true);
    } else if (mode === 'scroll') {
      let s = title + '  •  ';
      later(() => { s = s.slice(1) + s[0]; document.title = s; }, 260, true);
    } else document.title = title;
  }

  function sparkles(el) {
    later(() => {
      const s = document.createElement('span'); s.className = 'spark';
      s.style.left = Math.random() * 100 + '%'; s.style.top = Math.random() * 100 + '%';
      el.appendChild(s); setTimeout(() => s.remove(), 1600);
    }, 260, true);
  }

  function tilt(card) {
    if (matchMedia('(hover: none)').matches) return;
    on(window, 'mousemove', e => {
      const r = card.getBoundingClientRect();
      const x = (e.clientX - r.left - r.width / 2) / r.width, y = (e.clientY - r.top - r.height / 2) / r.height;
      card.style.transform = `rotateY(${Math.max(-1, Math.min(1, x)) * 9}deg) rotateX(${Math.max(-1, Math.min(1, y)) * -9}deg)`;
    });
    on(document, 'mouseleave', () => card.style.transform = '');
  }

  // ---------- background particles ----------
  function particles(kind) {
    const cv = $('#fx'), cx = cv.getContext('2d');
    let W, H, raf; const dpr = Math.min(devicePixelRatio || 1, 2);
    const size = () => { W = cv.width = innerWidth * dpr; H = cv.height = innerHeight * dpr; };
    size(); on(window, 'resize', size);
    cx.clearRect(0, 0, W, H);
    if (kind === 'none') return;
    const accent = P.theme?.accent || '#a855f7';
    const N = { snow: 140, rain: 220, stars: 160, fireflies: 45, hearts: 30, bubbles: 40 }[kind] || 0;
    const rnd = (a, b) => a + Math.random() * (b - a);
    const ps = Array.from({ length: N }, () => ({ x: rnd(0, W), y: rnd(0, H), r: rnd(1, 3) * dpr, v: rnd(.4, 1.4), a: rnd(0, 6.28), o: rnd(.2, 1) }));
    const loop = () => {
      cx.clearRect(0, 0, W, H);
      for (const p of ps) {
        p.a += .02;
        if (kind === 'snow') { p.y += p.v * dpr; p.x += Math.sin(p.a) * .5 * dpr; cx.fillStyle = `rgba(255,255,255,${p.o * .8})`; cx.beginPath(); cx.arc(p.x, p.y, p.r, 0, 7); cx.fill(); }
        else if (kind === 'rain') { p.y += p.v * 9 * dpr; p.x -= 1 * dpr; cx.strokeStyle = `rgba(170,190,255,${p.o * .45})`; cx.lineWidth = dpr; cx.beginPath(); cx.moveTo(p.x, p.y); cx.lineTo(p.x + 2 * dpr, p.y - 14 * dpr); cx.stroke(); }
        else if (kind === 'stars') { const o = .3 + .7 * Math.abs(Math.sin(p.a * p.v)); cx.fillStyle = `rgba(255,255,255,${o * p.o})`; cx.beginPath(); cx.arc(p.x, p.y, p.r * .7, 0, 7); cx.fill(); p.y -= .05 * dpr; }
        else if (kind === 'fireflies') { p.x += Math.cos(p.a * .7) * .6 * dpr; p.y += Math.sin(p.a) * .6 * dpr - .15 * dpr; const o = .4 + .6 * Math.abs(Math.sin(p.a)); cx.shadowBlur = 14 * dpr; cx.shadowColor = accent; cx.fillStyle = hexA(accent, o); cx.beginPath(); cx.arc(p.x, p.y, p.r * 1.2, 0, 7); cx.fill(); cx.shadowBlur = 0; }
        else if (kind === 'hearts') { p.y -= p.v * dpr; p.x += Math.sin(p.a) * .4 * dpr; cx.fillStyle = hexA(accent, p.o * .7); cx.font = `${p.r * 7}px sans-serif`; cx.fillText('❤', p.x, p.y); }
        else if (kind === 'bubbles') { p.y -= p.v * .8 * dpr; p.x += Math.sin(p.a) * .5 * dpr; cx.strokeStyle = hexA(accent, p.o * .6); cx.lineWidth = dpr; cx.beginPath(); cx.arc(p.x, p.y, p.r * 4, 0, 7); cx.stroke(); }
        if (p.y > H + 20) { p.y = -20; p.x = rnd(0, W); } if (p.y < -30) { p.y = H + 20; p.x = rnd(0, W); }
        if (p.x < -20) p.x = W + 20; if (p.x > W + 20) p.x = -20;
      }
      raf = requestAnimationFrame(loop);
    };
    loop(); cleanups.push(() => { cancelAnimationFrame(raf); cx.clearRect(0, 0, W, H); });
  }

  // ---------- cursor ----------
  function cursor(c) {
    document.body.classList.toggle('custom-cursor', safeUrl(c.url));
    if (safeUrl(c.url)) document.body.style.setProperty('--cursor', `url('${c.url}')`);
    const cv = $('#cursorfx'), cx = cv.getContext('2d');
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const size = () => { cv.width = innerWidth * dpr; cv.height = innerHeight * dpr; };
    size(); on(window, 'resize', size);
    if (!c.effect || c.effect === 'none') { cx.clearRect(0, 0, cv.width, cv.height); return; }
    const accent = c.color || P.theme?.accent || '#a855f7';
    const pts = []; let raf, mx = -99, my = -99, rx = -99, ry = -99;
    const up = { bubbles: -1, fire: -1.6, hearts: -1.2 }[c.effect] ?? 0.6;
    on(window, 'mousemove', e => {
      mx = e.clientX * dpr; my = e.clientY * dpr;
      if (c.effect === 'ring') return;
      const n = c.effect === 'trail' ? 1 : c.effect === 'fire' ? 3 : c.effect === 'hearts' ? (Math.random() < .35 ? 1 : 0) : 2;
      for (let i = 0; i < n; i++) pts.push({ x: mx, y: my, vx: (Math.random() - .5) * 2 * dpr, vy: (Math.random() - .5) * 2 * dpr + up * dpr, l: 1, r: (Math.random() * 3 + 2) * dpr, h: Math.random() * 360 });
    });
    const loop = () => {
      cx.clearRect(0, 0, cv.width, cv.height);
      if (c.effect === 'ring' && mx > 0) {
        rx += (mx - rx) * .18; ry += (my - ry) * .18;
        cx.strokeStyle = accent; cx.lineWidth = 2 * dpr; cx.shadowBlur = 10 * dpr; cx.shadowColor = accent;
        cx.beginPath(); cx.arc(rx, ry, 16 * dpr, 0, 7); cx.stroke();
        cx.fillStyle = accent; cx.beginPath(); cx.arc(mx, my, 3 * dpr, 0, 7); cx.fill();
      }
      for (let i = pts.length - 1; i >= 0; i--) {
        const p = pts[i]; p.l -= c.effect === 'trail' ? .04 : .022;
        if (p.l <= 0) { pts.splice(i, 1); continue; }
        if (c.effect !== 'trail') { p.x += p.vx; p.y += p.vy; }
        cx.globalAlpha = p.l;
        if (c.effect === 'sparkle') { cx.fillStyle = '#fff'; cx.shadowBlur = 10 * dpr; cx.shadowColor = accent; star(cx, p.x, p.y, p.r * p.l + 1); }
        else if (c.effect === 'trail') { cx.fillStyle = accent; cx.shadowBlur = 12 * dpr; cx.shadowColor = accent; cx.beginPath(); cx.arc(p.x, p.y, 5 * dpr * p.l, 0, 7); cx.fill(); }
        else if (c.effect === 'rainbow') { cx.fillStyle = `hsl(${p.h},100%,65%)`; cx.shadowBlur = 0; cx.beginPath(); cx.arc(p.x, p.y, p.r * p.l, 0, 7); cx.fill(); }
        else if (c.effect === 'fire') { cx.fillStyle = `hsl(${15 + p.l * 35},100%,${45 + p.l * 20}%)`; cx.shadowBlur = 12 * dpr; cx.shadowColor = '#ff6a00'; cx.beginPath(); cx.arc(p.x, p.y, p.r * p.l * 1.4, 0, 7); cx.fill(); }
        else if (c.effect === 'hearts') { cx.fillStyle = accent; cx.shadowBlur = 0; cx.font = `${14 * dpr}px sans-serif`; cx.fillText('❤', p.x, p.y); }
        else if (c.effect === 'bubbles') { cx.strokeStyle = accent; cx.lineWidth = dpr; cx.shadowBlur = 0; cx.beginPath(); cx.arc(p.x, p.y, p.r * 1.6, 0, 7); cx.stroke(); }
      }
      cx.globalAlpha = 1; cx.shadowBlur = 0;
      raf = requestAnimationFrame(loop);
    };
    loop(); cleanups.push(() => { cancelAnimationFrame(raf); cx.clearRect(0, 0, cv.width, cv.height); });
  }
  function star(cx, x, y, r) {
    cx.beginPath();
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, rr = i % 2 ? r * .35 : r; cx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    cx.closePath(); cx.fill();
  }

  // ---------- Discord presence (Lanyard) ----------
  function lanyard(d, hasOwnAvatar) {
    const box = $('#discordW');
    const load = async () => {
      try {
        const r = await fetch(`https://api.lanyard.rest/v1/users/${encodeURIComponent(d.userId)}`);
        const j = await r.json();
        if (!j.success) { box.innerHTML = PREVIEW ? `<div class="widget"><div class="w-body"><div class="w-sub">Lanyard ما لقى الحساب — لازم تدخل سيرفر Lanyard بديسكورد (discord.gg/lanyard)</div></div></div>` : ''; return; }
        const x = j.data, u = x.discord_user;
        const av = u.avatar ? `https://cdn.discordapp.com/avatars/${u.id}/${u.avatar}.${u.avatar.startsWith('a_') ? 'gif' : 'png'}?size=128` : `https://cdn.discordapp.com/embed/avatars/${(BigInt(u.id) >> 22n) % 6n}.png`;
        const color = STATUS[x.discord_status] || STATUS.offline;
        // page avatar follows Discord if none was set
        if (!hasOwnAvatar && d.useAvatar !== false) { const a = $('#avatar'); if (a && a.src !== av) a.src = av; }
        const wrap = $('#avwrap');
        if (d.statusDot !== false && wrap) { let s = wrap.querySelector('.status-dot'); if (!s) { s = document.createElement('span'); s.className = 'status-dot'; wrap.appendChild(s); } s.style.background = color; }
        if (d.presence === false) { box.innerHTML = ''; return; }
        const custom = x.activities.find(a => a.type === 4);
        const act = x.activities.find(a => a.type !== 4 && a.name !== 'Spotify');
        let actHTML = '';
        if (x.listening_to_spotify && x.spotify) {
          const s = x.spotify, tot = s.timestamps.end - s.timestamps.start, pr = Math.min(1, (Date.now() - s.timestamps.start) / tot);
          actHTML = `<div class="w-act"><img src="${esc(s.album_art_url)}"><div style="min-width:0;flex:1"><div style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">🎧 <b>${esc(s.song)}</b> — ${esc(s.artist)}</div><div class="bar"><i style="width:${pr * 100}%"></i></div></div></div>`;
        } else if (act) {
          let img = '';
          const li = act.assets?.large_image;
          if (li) img = li.startsWith('mp:') ? `https://media.discordapp.net/${li.slice(3)}` : `https://cdn.discordapp.com/app-assets/${act.application_id}/${li}.png`;
          const verb = ['Playing', 'Streaming', 'Listening to', 'Watching', '', 'Competing in'][act.type] || 'Playing';
          actHTML = `<div class="w-act">${img ? `<img src="${esc(img)}" onerror="this.remove()">` : ''}<div style="min-width:0"><div>${verb} <b>${esc(act.name)}</b></div>${act.details ? `<div style="opacity:.7;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(act.details)}</div>` : ''}</div></div>`;
        }
        box.innerHTML = `<div class="widget">
          <div style="position:relative;flex:none"><img class="w-av" src="${av}"><span class="dot" style="position:absolute;right:0;bottom:2px;width:14px;height:14px;border:3px solid #111;background:${color}"></span></div>
          <div class="w-body"><div class="w-title">${esc(u.global_name || u.username)}</div>
          <div class="w-sub">${custom?.state ? esc((custom.emoji?.name && !custom.emoji.id ? custom.emoji.name + ' ' : '') + custom.state) : '@' + esc(u.username) + ' · ' + x.discord_status}</div>${actHTML}</div></div>`;
      } catch { /* offline */ }
    };
    load(); later(load, 15000, true);
  }

  async function invite(code) {
    code = String(code).trim().replace(/^https?:\/\/(www\.)?(discord\.gg|discord\.com\/invite)\//, '').replace(/[^\w-]/g, '');
    if (!code) return;
    try {
      const r = await fetch('/api/invite/' + code); if (!r.ok) return;
      const g = await r.json();
      $('#inviteW').innerHTML = `<div class="widget">
        ${g.icon ? `<img class="w-av" style="border-radius:14px" src="${esc(g.icon)}">` : `<div class="w-av" style="width:54px;height:54px;border-radius:14px;background:#5865F2;display:grid;place-items:center;font-weight:800">${esc((g.name || '?')[0])}</div>`}
        <div class="w-body"><div class="w-title">${esc(g.name)}</div>
        <div class="w-sub"><span class="dot" style="background:#23a55a"></span> ${(g.online || 0).toLocaleString()} Online &nbsp; <span class="dot" style="background:#80848e"></span> ${(g.members || 0).toLocaleString()} Members</div></div>
        <a class="w-join" href="https://discord.gg/${esc(g.code)}" target="_blank" rel="noopener">Join</a></div>`;
    } catch { }
  }

  // ---------- music ----------
  const hasPlayer = p => ((p.audio?.tracks || []).some(x => x.url) || videoSound(p)) && p.audio?.player !== false;
  const plPos = p => p.player?.position || 'card';
  function playerHTML(p) {
    const s = p.player || {}, t = p.theme || {};
    const off = k => s[k] === false ? ' pl-hide-' + k : '';
    const cover = safeUrl(s.cover) ? s.cover : s.coverAvatar && safeUrl(p.avatar) ? p.avatar : '';
    const st = [
      `--pl-bg:${s.bg ? hexA(s.bg, (s.bgOpacity ?? 50) / 100) : 'transparent'}`,
      `--pl-acc:${s.accent || t.accent || '#a855f7'}`, `--pl-txt:${s.text || t.text || '#fff'}`,
      `--pl-r:${s.radius ?? 14}px`, `--pl-h:${s.barHeight ?? 4}px`, `--pl-btn:${s.buttonSize ?? 30}px`,
      `--pl-blur:${p.blur?.player || 0}px`, s.glow ? `--pl-glow:0 0 22px ${hexA(s.accent || t.accent || '#a855f7', .45)}` : ''
    ].join(';');
    return `<div class="player pl-${s.style || 'bar'}${off('prev')}${off('time')}${off('volume')}${off('title')}${s.border ? ' pl-border' : ''}" id="player" style="${st}">
      ${cover ? `<img class="pl-cover${s.spinCover ? ' spin' : ''}" src="${esc(cover)}" alt="">` : ''}
      <button id="plPrev" class="pl-skip" aria-label="prev">${ICON.prev}</button>
      <button id="plPlay" class="pl-main" aria-label="play">${ICON.play}</button>
      <button id="plNext" class="pl-skip" aria-label="next">${ICON.next}</button>
      <div class="pl-mid"><div class="pl-title" id="plTitle"></div><div class="pl-prog" id="plProg"><i id="plBar"></i></div></div>
      <span class="t" id="plTime">0:00</span>
      <button id="plMute" class="pl-vol" aria-label="mute">${ICON.vol}</button>
      <input type="range" class="pl-vol" id="plVol" min="0" max="100">
    </div>`;
  }
  function setupAudio(a, b) {
    const tracks = (a.tracks || []).filter(x => safeUrl(x.url));
    const vid = $('#bg video');
    const vs = videoSound(P);
    if (vid) {
      vid.volume = (b.videoVolume ?? 50) / 100;
      // browsers only allow sound after the visitor has interacted with the page
      vid.muted = !(vs && entered && (navigator.userActivation?.hasBeenActive ?? true));
    }
    if (!tracks.length) {
      audio.pause(); audio.removeAttribute('src');
      if (vs && vid) videoPlayer(vid, b);
      return;
    }
    audio.volume = (a.volume ?? 40) / 100;
    if (track >= tracks.length) track = 0;
    const setTrack = (i, play) => {
      track = (i + tracks.length) % tracks.length;
      const src = new URL(tracks[track].url, location.href).href;
      if (audio.src !== src) audio.src = src;
      const tt = $('#plTitle'); if (tt) tt.textContent = tracks[track].title || decodeURIComponent(tracks[track].url.split('/').pop());
      if (play) audio.play().catch(() => { });
    };
    setTrack(track, false);
    audio.loop = tracks.length === 1;
    on(audio, 'ended', () => setTrack(a.shuffle ? Math.floor(Math.random() * tracks.length) : track + 1, true));
    if (entered && audio.paused) audio.play().catch(() => { });
    const pl = $('#player'); if (!pl) return;
    const playBtn = $('#plPlay'), vol = $('#plVol'), mute = $('#plMute');
    vol.value = audio.volume * 100;
    const sync = () => { playBtn.innerHTML = audio.paused ? ICON.play : ICON.pause; mute.innerHTML = audio.muted || !audio.volume ? ICON.mute : ICON.vol; };
    on(audio, 'play', sync); on(audio, 'pause', sync); sync();
    on(audio, 'timeupdate', () => { $('#plBar').style.width = (audio.currentTime / audio.duration * 100 || 0) + '%'; $('#plTime').textContent = fmt(audio.currentTime); });
    on(playBtn, 'click', () => audio.paused ? audio.play().catch(() => { }) : audio.pause());
    on($('#plNext'), 'click', () => setTrack(track + 1, true));
    on($('#plPrev'), 'click', () => audio.currentTime > 3 ? audio.currentTime = 0 : setTrack(track - 1, true));
    on(mute, 'click', () => { audio.muted = !audio.muted; sync(); });
    on(vol, 'input', () => { audio.volume = vol.value / 100; audio.muted = false; sync(); });
    on($('#plProg'), 'click', e => { const r = e.currentTarget.getBoundingClientRect(); audio.currentTime = (e.clientX - r.left) / r.width * audio.duration || 0; });
  }

  // player bound to the background video's own sound
  function videoPlayer(vid, b) {
    if (!$('#player')) return;
    $('#plTitle').textContent = b.videoTitle || 'Background';
    const playBtn = $('#plPlay'), vol = $('#plVol'), mute = $('#plMute');
    $('#plPrev').hidden = $('#plNext').hidden = true;
    vol.value = vid.volume * 100;
    const sync = () => { playBtn.innerHTML = vid.paused ? ICON.play : ICON.pause; mute.innerHTML = vid.muted || !vid.volume ? ICON.mute : ICON.vol; };
    on(vid, 'play', sync); on(vid, 'pause', sync); on(vid, 'volumechange', sync); sync();
    on(vid, 'timeupdate', () => { $('#plBar').style.width = (vid.currentTime / vid.duration * 100 || 0) + '%'; $('#plTime').textContent = fmt(vid.currentTime); });
    on(playBtn, 'click', () => { if (vid.paused) { vid.muted = false; vid.play().catch(() => { }); } else vid.pause(); });
    on(mute, 'click', () => { vid.muted = !vid.muted; if (!vid.muted) vid.play().catch(() => { }); });
    on(vol, 'input', () => { vid.volume = vol.value / 100; vid.muted = false; });
    on($('#plProg'), 'click', e => { const r = e.currentTarget.getBoundingClientRect(); vid.currentTime = (e.clientX - r.left) / r.width * vid.duration || 0; });
  }

  // ---------- boot ----------
  function enterScreen(p) {
    const el = $('#enter');
    if (PREVIEW || !p.enter?.enabled) { entered = true; return; }
    const et = $('#enterText');
    et.textContent = p.enter.text || 'click to enter...';
    et.className = 'en-' + (p.enter.effect || 'breathe');
    et.dataset.t = et.textContent;
    et.style.color = p.enter.color || '';
    et.style.fontSize = (p.enter.size || 20) + 'px';
    if (p.enter.glow) et.style.textShadow = `0 0 12px ${p.enter.color || p.theme?.accent || '#fff'}`;
    el.hidden = false; $('#app').classList.add('entering');
    el.addEventListener('click', () => {
      entered = true; el.classList.add('out'); $('#app').classList.remove('entering');
      if (audio.src) audio.play().catch(() => { });
      const v = $('#bg video');
      if (v) { if (videoSound(P)) { v.muted = false; v.currentTime = 0; } v.play().catch(() => { }); }
      setTimeout(() => el.hidden = true, 800);
    }, { once: true });
  }

  window.addEventListener('message', e => {
    if (e.origin !== location.origin || e.data?.type !== 'haze:update') return;
    render({ ...e.data.profile, views: P?.views ?? e.data.profile.views });
  });

  fetch('/api/profile').then(r => r.json()).then(async p => {
    if (!PREVIEW) { try { const v = await (await fetch('/api/view', { method: 'POST' })).json(); p.views = v.views; } catch { } }
    render(p); enterScreen(p);
    if (PREVIEW) parent.postMessage({ type: 'haze:ready' }, location.origin);
  });
})();
