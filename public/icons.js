// Platform + badge catalogue shared by the page and the editor.
(function () {
  const SI = slug => `https://cdn.jsdelivr.net/npm/simple-icons@11.0.0/icons/${slug}.svg`;
  const svg = (inner, fill) => `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="${fill ? '#000' : 'none'}" stroke="#000" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`)}`;

  // [id, label, simple-icons slug or custom svg, brand colour, url placeholder]
  const P = [
    ['discord', 'Discord', 'discord', '#5865F2', 'https://discord.gg/… أو اسم المستخدم للنسخ'],
    ['spotify', 'Spotify', 'spotify', '#1DB954', 'https://open.spotify.com/user/…'],
    ['youtube', 'YouTube', 'youtube', '#FF0000', 'https://youtube.com/@…'],
    ['twitch', 'Twitch', 'twitch', '#9146FF', 'https://twitch.tv/…'],
    ['kick', 'Kick', 'kick', '#53FC18', 'https://kick.com/…'],
    ['tiktok', 'TikTok', 'tiktok', '#ff0050', 'https://tiktok.com/@…'],
    ['instagram', 'Instagram', 'instagram', '#E4405F', 'https://instagram.com/…'],
    ['x', 'X / Twitter', 'x', '#ffffff', 'https://x.com/…'],
    ['threads', 'Threads', 'threads', '#ffffff', 'https://threads.net/@…'],
    ['bluesky', 'Bluesky', 'bluesky', '#0285FF', 'https://bsky.app/profile/…'],
    ['snapchat', 'Snapchat', 'snapchat', '#FFFC00', 'https://snapchat.com/add/…'],
    ['facebook', 'Facebook', 'facebook', '#0866FF', 'https://facebook.com/…'],
    ['telegram', 'Telegram', 'telegram', '#26A5E4', 'https://t.me/…'],
    ['whatsapp', 'WhatsApp', 'whatsapp', '#25D366', 'https://wa.me/…'],
    ['reddit', 'Reddit', 'reddit', '#FF4500', 'https://reddit.com/u/…'],
    ['github', 'GitHub', 'github', '#ffffff', 'https://github.com/…'],
    ['steam', 'Steam', 'steam', '#c7d5e0', 'https://steamcommunity.com/id/…'],
    ['roblox', 'Roblox', 'roblox', '#ffffff', 'https://roblox.com/users/…'],
    ['epicgames', 'Epic Games', 'epicgames', '#ffffff', 'اسم Epic للنسخ'],
    ['xbox', 'Xbox', 'xbox', '#107C10', 'Gamertag للنسخ'],
    ['playstation', 'PlayStation', 'playstation', '#0070D1', 'PSN ID للنسخ'],
    ['valorant', 'Valorant', 'valorant', '#FA4454', 'Riot ID للنسخ'],
    ['soundcloud', 'SoundCloud', 'soundcloud', '#FF5500', 'https://soundcloud.com/…'],
    ['applemusic', 'Apple Music', 'applemusic', '#FA243C', 'https://music.apple.com/…'],
    ['lastfm', 'Last.fm', 'lastdotfm', '#D51007', 'https://last.fm/user/…'],
    ['pinterest', 'Pinterest', 'pinterest', '#E60023', 'https://pinterest.com/…'],
    ['paypal', 'PayPal', 'paypal', '#009cde', 'https://paypal.me/…'],
    ['kofi', 'Ko-fi', 'kofi', '#FF5E5B', 'https://ko-fi.com/…'],
    ['patreon', 'Patreon', 'patreon', '#ffffff', 'https://patreon.com/…'],
    ['email', 'Email', svg('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>'), '#ffffff', 'mailto:you@example.com'],
    ['website', 'Website', svg('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>'), '#ffffff', 'https://…'],
    ['custom', 'رابط مخصص', svg('<path d="M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1"/><path d="M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/>'), '#ffffff', 'https://…']
  ];
  const platforms = {};
  for (const [id, label, s, color, ph] of P) platforms[id] = { id, label, icon: s.startsWith('data:') ? s : SI(s), color, ph };

  const b = (inner, fill) => `<svg viewBox="0 0 24 24" fill="${fill ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;
  const badges = {
    verified: { label: 'Verified', color: '#3b82f6', svg: b('<path d="M12 2l2.4 2.1 3.2-.3.9 3.1 2.8 1.6-1.2 3 1.2 3-2.8 1.6-.9 3.1-3.2-.3L12 22l-2.4-2.1-3.2.3-.9-3.1-2.8-1.6 1.2-3-1.2-3 2.8-1.6.9-3.1 3.2.3z" fill="currentColor" stroke="none"/><path d="m8.5 12 2.5 2.5 4.5-5" stroke="#fff"/>') },
    premium: { label: 'Premium', color: '#a855f7', svg: b('<path d="M6 3h12l4 6-10 12L2 9z"/><path d="M2 9h20M12 21 8 9l4-6 4 6z"/>') },
    owner: { label: 'Owner', color: '#facc15', svg: b('<path d="M2 18 4 7l5 5 3-7 3 7 5-5 2 11z"/>') },
    staff: { label: 'Staff', color: '#ef4444', svg: b('<path d="M12 2l8 3v6c0 5-3.5 9-8 11-4.5-2-8-6-8-11V5z"/>') },
    developer: { label: 'Developer', color: '#22d3ee', svg: b('<path d="m8 7-5 5 5 5M16 7l5 5-5 5M14 4l-4 16"/>') },
    code: { label: 'Coder', color: '#10b981', svg: b('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="m7 10 3 2-3 2M12 15h5"/>') },
    gamer: { label: 'Gamer', color: '#f97316', svg: b('<rect x="2" y="7" width="20" height="11" rx="5"/><path d="M7 11v3M5.5 12.5h3M15 12h.01M18 13h.01"/>') },
    booster: { label: 'Server Booster', color: '#f472b6', svg: b('<path d="M12 2 6 8v8l6 6 6-6V8z"/><path d="M12 7 9 10v4l3 3 3-3v-4z"/>') },
    og: { label: 'OG', color: '#eab308', svg: b('<path d="m12 2 3 6.5 7 .8-5.2 4.8 1.5 7L12 17.6 5.7 21l1.5-7L2 9.3l7-.8z" fill="currentColor"/>') },
    flame: { label: 'On Fire', color: '#fb923c', svg: b('<path d="M12 2c1 4 5 6 5 11a5 5 0 0 1-10 0c0-2 1-3.5 2-4.5 0 2 1 3 2 3 0-3-1-6 1-9.5z"/>') },
    heart: { label: 'Supporter', color: '#f43f5e', svg: b('<path d="M12 21s-8-5.2-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 5.8-8 11-8 11z" fill="currentColor"/>') },
    bolt: { label: 'Speed', color: '#fde047', svg: b('<path d="M13 2 4 14h7l-1 8 9-12h-7z" fill="currentColor"/>') },
    music: { label: 'Music', color: '#1DB954', svg: b('<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>') },
    moon: { label: 'Night Owl', color: '#c4b5fd', svg: b('<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>') },
    bug: { label: 'Bug Hunter', color: '#84cc16', svg: b('<rect x="7" y="6" width="10" height="14" rx="5"/><path d="M12 10v10M3 13h4M17 13h4M4 7l3 2M20 7l-3 2M4 19l3-2M20 19l-3-2M9 4l1 2M15 4l-1 2"/>') },
    skull: { label: 'Skull', color: '#e5e7eb', svg: b('<path d="M12 2a8 8 0 0 0-8 8c0 3 1.5 5 3 6v4h10v-4c1.5-1 3-3 3-6a8 8 0 0 0-8-8z"/><circle cx="9" cy="11" r="1.6" fill="currentColor"/><circle cx="15" cy="11" r="1.6" fill="currentColor"/><path d="M10 20v-2M14 20v-2"/>') },
    camera: { label: 'Creator', color: '#38bdf8', svg: b('<path d="M23 7l-7 5 7 5z"/><rect x="1" y="5" width="15" height="14" rx="2"/>') },
    trophy: { label: 'Winner', color: '#fbbf24', svg: b('<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M17 5h3a3 3 0 0 1-3 4M7 5H4a3 3 0 0 0 3 4"/>') }
  };

  const fonts = {
    'Inter': 'Inter:wght@400;600;800', 'Poppins': 'Poppins:wght@400;600;800', 'Montserrat': 'Montserrat:wght@400;600;800',
    'Space Grotesk': 'Space+Grotesk:wght@400;600;700', 'JetBrains Mono': 'JetBrains+Mono:wght@400;700', 'Orbitron': 'Orbitron:wght@400;700;900',
    'Press Start 2P': 'Press+Start+2P', 'Silkscreen': 'Silkscreen', 'Pacifico': 'Pacifico', 'Playfair Display': 'Playfair+Display:wght@400;700',
    'Unbounded': 'Unbounded:wght@400;700', 'Cairo': 'Cairo:wght@400;700;900', 'Tajawal': 'Tajawal:wght@400;700;900', 'Rubik': 'Rubik:wght@400;600;800'
  };

  window.HAZE = { platforms, badges, fonts };
})();
