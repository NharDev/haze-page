(() => {
  const { platforms, badges, fonts } = window.HAZE;
  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const toast = t => { const el = $('#toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('on'), 2000); };
  const get = (o, k) => k.split('.').reduce((a, p) => a?.[p], o);
  const set = (o, k, v) => { const ps = k.split('.'); let a = o; ps.slice(0, -1).forEach(p => a = a[p] ??= {}); a[ps.at(-1)] = v; };

  let S = null, dirty = false;

  // ---------- auth ----------
  async function boot() {
    const a = await (await fetch('/api/auth')).json();
    if (a.authed) return start();
    $('#gate').hidden = false;
    if (!a.hasPassword) { $('#gateTitle').textContent = 'أهلاً! اختار كلمة مرور للمحرر'; $('#gateHint').textContent = 'هاي أول مرة — كلمة المرور بتحمي صفحتك من التعديل.'; $('#gatePw').autocomplete = 'new-password'; }
    $('#gateForm').onsubmit = async e => {
      e.preventDefault();
      const r = await fetch('/api/auth', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password: $('#gatePw').value }) });
      const j = await r.json();
      if (!r.ok) return $('#gateErr').textContent = j.error || 'خطأ';
      $('#gate').hidden = true; start();
    };
  }

  async function start() {
    S = await (await fetch('/api/profile')).json();
    delete S.views;
    $('#ed').hidden = false;
    build();
    $('#pv').addEventListener('load', push);
    window.addEventListener('message', e => { if (e.data?.type === 'haze:ready') push(); });
    $('#saveBtn').onclick = save;
    addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key === 's') { e.preventDefault(); save(); } });
    addEventListener('beforeunload', e => { if (dirty) { e.preventDefault(); e.returnValue = ''; } });
    document.querySelectorAll('.seg').forEach(b => b.onclick = () => {
      document.querySelectorAll('.seg').forEach(x => x.classList.toggle('on', x === b));
      $('#fwrap').classList.toggle('mob', b.dataset.vp === 'mob');
    });
  }

  let pushT;
  function push() { clearTimeout(pushT); pushT = setTimeout(() => $('#pv').contentWindow?.postMessage({ type: 'haze:update', profile: S }, location.origin), 60); }
  function replay() { setTimeout(() => $('#pv').contentWindow?.postMessage({ type: 'haze:update', profile: { ...S, _replay: true } }, location.origin), 80); }
  function changed() { dirty = true; $('.savebar').classList.add('dirty'); $('#saveState').textContent = 'تغييرات غير محفوظة'; push(); }
  async function save() {
    const r = await fetch('/api/profile', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(S) });
    if (r.status === 401) return location.reload();
    if (!r.ok) return toast('ما انحفظ — ' + r.status);
    dirty = false; $('.savebar').classList.remove('dirty'); $('#saveState').textContent = 'كل شي محفوظ'; toast('انحفظت ✓');
  }

  async function upload(file) {
    toast('جاري رفع ' + file.name + '…');
    const r = await fetch('/api/upload', { method: 'POST', headers: { 'x-filename': file.name.replace(/[^\w.\-]/g, '_') }, body: file });
    const j = await r.json();
    if (!r.ok) { toast(j.error || 'فشل الرفع'); throw new Error(j.error); }
    toast('تم الرفع ✓');
    return j.url;
  }
  function pick(accept) {
    return new Promise(ok => { const i = Object.assign(document.createElement('input'), { type: 'file', accept }); i.onchange = () => i.files[0] && ok(i.files[0]); i.click(); });
  }

  // ---------- field builders ----------
  const v = k => get(S, k);
  const txt = (k, label, ph = '', ltr = false) => `<div class="field"><label>${label}</label><input type="text" data-k="${k}" value="${esc(v(k))}" placeholder="${esc(ph)}" ${ltr ? 'dir="ltr"' : ''}></div>`;
  const color = (k, label) => `<div class="field"><label>${label}</label><div class="row"><input type="color" data-k="${k}" data-kind="color" value="${esc(v(k) || '#ffffff')}"><input type="text" dir="ltr" data-k="${k}" value="${esc(v(k))}" placeholder="افتراضي"></div></div>`;
  const DEF = { glowSize: 10, 'blur.enter': 18, 'enter.dim': 60, 'background.videoVolume': 50, 'background.dim': 35, 'audio.volume': 40, 'theme.cardBlur': 14, 'theme.cardOpacity': 55, 'theme.radius': 22 };
  const range = (k, label, min, max, unit = '') => { const x = v(k) ?? DEF[k] ?? DEF[k.split('.').pop()] ?? min; return `<div class="field"><label>${label}</label><div class="rng"><input type="range" data-k="${k}" data-kind="num" min="${min}" max="${max}" value="${x}"><output data-unit="${unit}">${x}${unit}</output></div></div>`; };
  const tog = (k, label, def = true) => `<label class="tog"><span>${label}</span><input type="checkbox" data-k="${k}" data-kind="bool" ${(v(k) ?? def) ? 'checked' : ''}></label>`;
  const chips = (k, label, opts) => `<div class="field"><label>${label}</label><div class="chips" data-chips="${k}">${opts.map(([val, l]) => `<button class="chip ${String(v(k) ?? '') === val ? 'on' : ''}" data-v="${val}">${l}</button>`).join('')}</div></div>`;
  const upl = (k, label, accept, ph = 'رابط أو ارفع ملف') => `<div class="field"><label>${label}</label><div class="upl">${/image/.test(accept) ? `<img class="thumb" data-thumb="${k}" src="${esc(v(k) || 'data:,')}" onerror="this.style.visibility='hidden'" onload="this.style.visibility=''">` : ''}<input type="text" dir="ltr" data-k="${k}" value="${esc(v(k))}" placeholder="${ph}"><button class="btn sm" data-up="${k}" data-accept="${accept}">رفع</button>${v(k) ? `<button class="btn sm danger" data-clear="${k}">✕</button>` : ''}</div></div>`;
  const group = (title, ...inner) => `<div class="group">${title ? `<h3>${title}</h3>` : ''}${inner.join('')}</div>`;
  const hint = h => `<p class="hint">${h}</p>`;

  const TABS = [
    ['profile', 'الملف', () => [
      group('', upl('avatar', 'الصورة الشخصية (تقبل GIF)', 'image/*'), txt('displayName', 'الاسم الظاهر'), txt('username', 'اسم المستخدم', 'adam', true), tog('showUsername', 'إظهار @اسم المستخدم'), txt('location', 'الموقع', 'Earth 🌍')),
      group('البايو', `<div class="field"><label>كل سطر = جملة (بتتبدل بالكتابة التلقائية)</label><textarea data-k="bio" data-kind="lines">${esc((Array.isArray(S.bio) ? S.bio : [S.bio || '']).join('\n'))}</textarea></div>`, tog('typewriter', 'تأثير الآلة الكاتبة'),
        hint('تنسيق: <code>**عريض**</code> · <code>*مائل*</code> · <code>{#ff0066|نص ملون}</code> · <code>[نص](https://رابط)</code> · والإيموجي بتشتغل عادي 🔥')),
      group('الشارات (Badges) — كلها مجانية', `<div class="badges-grid" id="badgesGrid"></div>`),
      group('شارات مخصصة', `<div class="list" id="cbList"></div><button class="btn sm" id="cbAdd">+ شارة بصورتك</button>`)
    ]],
    ['links', 'الروابط', () => [
      group('أضف رابط', `<div class="plat-grid" id="platGrid"></div>`, hint('إذا حطيت نص بدل رابط (مثل اسمك بديسكورد أو Epic) — الزر بينسخه للزائر.')),
      group('روابطك', `<div class="list" id="linkList"></div>`),
      group('شكل الروابط', chips('linkStyle', 'العرض', [['icons', 'أيقونات'], ['buttons', 'أزرار كاملة']]), tog('theme.monoIcons', 'أيقونات بلون واحد', false), color('theme.iconColor', 'لون الأيقونات (للون الواحد)'))
    ]],
    ['look', 'المظهر', () => [
      group('قوالب جاهزة (بتغير الألوان والتأثيرات، روابطك وبياناتك بتضل)', `<div class="chips" id="tpls">${Object.keys(TEMPLATES).map(k => `<button class="chip" data-tpl="${k}">${k}</button>`).join('')}</div>`),
      group('حركة ظهور الصفحة', chips('entrance', 'الحركة', [['rise', 'تطلع لفوق'], ['fade', 'تلاشي'], ['zoom', 'زوم'], ['slide', 'انزلاق'], ['blur', 'من الضباب'], ['none', 'بدون']]), `<button class="btn sm" id="replay">▶ جرّب الحركة</button>`),
      group('الألوان', color('theme.accent', 'اللون الأساسي'), color('theme.text', 'لون النص'), color('theme.card', 'لون البطاقة')),
      group('البطاقة', chips('layout', 'التخطيط', [['classic', 'كلاسيك'], ['compact', 'مضغوط'], ['wide', 'عريض'], ['floating', 'بدون بطاقة']]),
        range('theme.cardOpacity', 'شفافية البطاقة', 0, 100, '%'), range('theme.cardBlur', 'ضبابية البطاقة', 0, 40, 'px'), range('theme.radius', 'استدارة الزوايا', 0, 40, 'px'),
        tog('theme.border', 'إطار'), tog('theme.glow', 'توهج حول البطاقة'), tog('tilt', 'ميلان ثلاثي الأبعاد مع الماوس')),
      group('الخط', chips('theme.font', 'الخط', Object.keys(fonts).map(f => [f, f])), upl('theme.fontUrl', 'خط مخصص (ttf / otf / woff2)', '.ttf,.otf,.woff,.woff2')),
      group('الاسم', chips('nameEffect', 'تأثير الاسم', [['none', 'بدون'], ['glow', 'توهج'], ['rainbow', 'قوس قزح'], ['gradient', 'تدرج'], ['sparkle', 'لمعان ✦'], ['glitch', 'Glitch']]), hint('لون وتوهج كل نص لحاله من تبويب <b>النصوص والتوهج</b>.')),
      group('الصورة الشخصية (PFP)', upl('avatar', 'الصورة (تقبل GIF)', 'image/*'),
        chips('avatarShape', 'الشكل', [['circle', 'دائرة'], ['rounded', 'مستدير'], ['square', 'مربع']]),
        chips('avatarEffect', 'تأثير الصورة', [['none', 'بدون'], ['float', 'تطفو'], ['bounce', 'تنط'], ['glow', 'توهج'], ['spin', 'تلف عند المرور'], ['zoom', 'تكبر عند المرور'], ['shake', 'تهتز عند المرور'], ['gray', 'أبيض وأسود']]),
        chips('avatarDecoration', 'إطار الصورة', [['none', 'بدون'], ['ring', 'حلقة دوارة'], ['pulse', 'نبض'], ['neon', 'نيون']]), upl('decorationUrl', 'زينة فوق الصورة (PNG/GIF شفاف مثل Avatar Decoration)', 'image/*'))
    ]],
    ['text', 'النصوص والتوهج', () => [
      hint('لكل نص: غيّر لونه، وشغّل أو طفّي التوهج، واختار لون التوهج وقوته. إذا تركت اللون فاضي بياخذ لون النص العام.'),
      ...[['name', 'الاسم'], ['username', '@اسم المستخدم'], ['bio', 'البايو'], ['meta', 'الموقع وعدد الزيارات'], ['links', 'نص الأزرار'], ['widgets', 'بطاقات ديسكورد'], ['icons', 'أيقونات الروابط']].map(([k, l]) =>
        group(l, k === 'icons' ? '' : color(`styles.${k}.color`, 'اللون'), tog(`styles.${k}.glow`, 'توهج', false), color(`styles.${k}.glowColor`, 'لون التوهج'), range(`styles.${k}.glowSize`, 'قوة التوهج', 2, 40, 'px')))
    ]],
    ['blur', 'Blur', () => [
      hint('0 = بدون blur. الـ blur بيبين على اللي ورا العنصر (الخلفية)، فبيبان أكثر مع تخطيط "بدون بطاقة" أو بطاقة شفافة.'),
      group('', range('background.blur', 'الخلفية', 0, 30, 'px'), range('theme.cardBlur', 'البطاقة', 0, 40, 'px'), range('blur.links', 'الروابط والأزرار', 0, 30, 'px'),
        range('blur.badges', 'الشارات', 0, 30, 'px'), range('blur.widgets', 'بطاقات ديسكورد وسبوتيفاي', 0, 30, 'px'), range('blur.player', 'مشغل الموسيقى', 0, 30, 'px'),
        range('blur.enter', 'شاشة الدخول', 0, 40, 'px'), range('enter.dim', 'تعتيم شاشة الدخول', 0, 100, '%'))
    ]],
    ['bg', 'الخلفية', () => [
      group('الخلفية', chips('background.type', 'النوع', [['color', 'لون'], ['gradient', 'تدرج'], ['image', 'صورة / GIF'], ['video', 'فيديو']]),
        upl('background.url', 'ملف الخلفية (صورة، GIF، MP4، WEBM)', 'image/*,video/*'), color('background.color', 'لون الخلفية'), color('background.color2', 'اللون الثاني للتدرج'),
        range('background.blur', 'ضبابية الخلفية', 0, 30, 'px'), range('background.dim', 'تعتيم الخلفية', 0, 90, '%')),
      group('صوت فيديو الخلفية', tog('background.videoSound', 'شغّل صوت الفيديو', false), range('background.videoVolume', 'مستوى صوت الفيديو', 0, 100, '%'), txt('background.videoTitle', 'اسم يظهر بالمشغل', 'Background'),
        hint('إذا ما في أغاني مرفوعة، المشغل بيتحكم بصوت الفيديو (تشغيل/إيقاف/كتم/مستوى). إذا في أغاني، الاثنين بيشتغلوا مع بعض.')),
      group('تأثيرات الخلفية', chips('particles', 'جزيئات', [['none', 'بدون'], ['stars', 'نجوم'], ['snow', 'ثلج'], ['rain', 'مطر'], ['fireflies', 'يراعات'], ['hearts', 'قلوب'], ['bubbles', 'فقاعات']]),
        tog('background.zoom', 'زوم بطيء (حركة سينمائية)', false), tog('background.parallax', 'تتحرك مع الماوس', false), tog('background.hue', 'ألوان متغيرة (Hue)', false),
        tog('background.vignette', 'إطار غامق (Vignette)', false), tog('background.scanlines', 'خطوط شاشة قديمة', false), tog('background.grain', 'تشويش فيلم (Grain)', false)),
      group('الماوس', chips('cursor.effect', 'أثر الماوس', [['none', 'بدون'], ['sparkle', 'لمعان'], ['trail', 'ذيل'], ['ring', 'حلقة تلحق'], ['fire', 'نار'], ['hearts', 'قلوب'], ['rainbow', 'قوس قزح'], ['bubbles', 'فقاعات']]),
        color('cursor.color', 'لون الأثر'), upl('cursor.url', 'مؤشر ماوس مخصص (PNG / CUR صغير)', '.png,.cur,.gif,image/*'))
    ]],
    ['audio', 'الصوت', () => [
      group('الموسيقى', `<div class="list" id="trackList"></div><button class="btn sm" id="trackAdd">+ رفع أغنية</button>`, hint('بتشتغل لما الزائر يكبس "click to enter". تقدر تحط أكثر من أغنية.'),
        range('audio.volume', 'مستوى الصوت', 0, 100, '%'), tog('audio.player', 'إظهار المشغل'), tog('audio.shuffle', 'تشغيل عشوائي', false)),
      group('صوت فيديو الخلفية', tog('background.videoSound', 'شغّل صوت الفيديو', false), range('background.videoVolume', 'مستوى صوت الفيديو', 0, 100, '%'),
        hint('بيشتغل بس إذا الخلفية فيديو (من تبويب الخلفية).'))
    ]],
    ['player', 'شكل المشغل', () => [
      group('الشكل', chips('player.style', 'الستايل', [['bar', 'شريط'], ['minimal', 'بسيط'], ['pill', 'كبسولة'], ['card', 'بطاقة مع غلاف'], ['wave', 'موجات']]),
        chips('player.position', 'المكان', [['card', 'جوا البطاقة'], ['bottom', 'تحت الشاشة'], ['top', 'فوق الشاشة'], ['corner', 'بالزاوية']])),
      group('الألوان', color('player.bg', 'لون الخلفية'), range('player.bgOpacity', 'شفافية الخلفية', 0, 100, '%'), color('player.accent', 'لون الشريط والأزرار'), color('player.text', 'لون النص والأيقونات'),
        tog('player.border', 'إطار', false), tog('player.glow', 'توهج', false)),
      group('الحجم', range('player.radius', 'استدارة الزوايا', 0, 40, 'px'), range('player.barHeight', 'سماكة شريط التقدم', 2, 12, 'px'), range('player.buttonSize', 'حجم الأزرار', 22, 48, 'px'), range('blur.player', 'Blur', 0, 30, 'px')),
      group('الأجزاء', tog('player.title', 'اسم الأغنية'), tog('player.prev', 'أزرار السابق والتالي'), tog('player.time', 'الوقت'), tog('player.volume', 'التحكم بالصوت')),
      group('غلاف', upl('player.cover', 'صورة الغلاف', 'image/*'), tog('player.coverAvatar', 'استخدم صورتي الشخصية إذا ما في غلاف', false), tog('player.spinCover', 'الغلاف يلف (مثل الأسطوانة)', false))
    ]],
    ['integr', 'ديسكورد وسبوتيفاي', () => [
      group('حالة ديسكورد المباشرة', txt('discord.userId', 'Discord User ID', '123456789012345678', true),
        hint('1) ادخل سيرفر <b>discord.gg/lanyard</b> (مجاني — هو اللي بيقرأ حالتك).<br>2) ديسكورد ← الإعدادات ← Advanced ← فعّل Developer Mode، بعدين كليك يمين على اسمك ← Copy User ID.'),
        tog('discord.presence', 'بطاقة الحالة والنشاط (لعبة / سبوتيفاي)'), tog('discord.statusDot', 'نقطة الحالة على الصورة'), tog('discord.useAvatar', 'استخدم صورة ديسكورد إذا ما في صورة')),
      group('سيرفر ديسكورد', txt('discord.invite', 'رابط الدعوة', 'https://discord.gg/xxxx', true), hint('بيطلع اسم السيرفر وصورته وعدد الأونلاين والأعضاء وزر Join. خلي الدعوة <b>بدون انتهاء</b>.')),
      group('سبوتيفاي', txt('spotify.url', 'رابط أغنية / ألبوم / بلاي لست / فنان', 'https://open.spotify.com/track/…', true)),
      group('يوتيوب — آخر فيديو تلقائياً', txt('widgets.youtube', 'القناة', '@yourchannel', true), tog('widgets.youtubeEmbed', 'شغّل الفيديو جوا الصفحة بدل البطاقة', false)),
      group('Twitch — حالة البث', txt('widgets.twitch', 'اسم القناة', 'yourname', true), hint('بيطلع LIVE وعنوان البث واللعبة لما تكون شغال.')),
      group('Roblox', txt('widgets.roblox', 'اسم المستخدم', 'Roblox username', true), hint('صورتك، وإذا أونلاين أو جوا لعبة، وعدد المتابعين.')),
      group('GitHub', txt('widgets.github', 'اسم المستخدم', 'username', true))
    ]],
    ['stats', 'الإحصائيات', () => [`<div id="statsBox" style="display:grid;gap:14px"><p class="hint">جاري التحميل…</p></div>`]],
    ['set', 'الإعدادات', () => [
      group('التبويب', txt('pageTitle', 'عنوان التبويب'), chips('tabAnimation', 'حركة العنوان', [['none', 'ثابت'], ['typewriter', 'كتابة'], ['scroll', 'تمرير']]), upl('favicon', 'أيقونة التبويب (Favicon)', 'image/*')),
      group('شاشة الدخول', tog('enter.enabled', 'شاشة "click to enter"'), txt('enter.text', 'نص الشاشة', 'click to enter...'),
        chips('enter.effect', 'حركة النص', [['breathe', 'نبض'], ['float', 'يطفو'], ['glitch', 'Glitch'], ['none', 'ثابت']]), color('enter.color', 'لون النص'), range('enter.size', 'حجم النص', 12, 60, 'px'), tog('enter.glow', 'توهج', false)),
      group('أخرى', tog('showViews', 'إظهار عدد الزيارات'), tog('shareButton', 'زر مشاركة + QR')),
      group('نسخة احتياطية', `<div class="row"><button class="btn sm" id="exp">تصدير JSON</button><button class="btn sm" id="imp">استيراد JSON</button></div>`)
    ]]
  ];

  const TEMPLATES = {
    'Neon': { theme: { accent: '#a855f7', text: '#ffffff', card: '#0d0d14', cardOpacity: 55, cardBlur: 14, glow: true, border: true, font: 'Inter' }, background: { type: 'gradient', color: '#07070b', color2: '#3b82f6' }, particles: 'stars', nameEffect: 'glow', cursor: { effect: 'sparkle' }, avatarDecoration: 'ring' },
    'Anime': { theme: { accent: '#f472b6', text: '#fff5fb', card: '#1a0b14', cardOpacity: 45, cardBlur: 18, glow: true, border: true, font: 'Poppins' }, background: { type: 'gradient', color: '#12050d', color2: '#8b5cf6' }, particles: 'hearts', nameEffect: 'sparkle', cursor: { effect: 'hearts' }, avatarDecoration: 'pulse', avatarEffect: 'float' },
    'Minimal': { theme: { accent: '#e5e5e5', text: '#ffffff', card: '#000000', cardOpacity: 0, cardBlur: 0, glow: false, border: false, font: 'Space Grotesk' }, background: { type: 'color', color: '#000000', vignette: false, grain: false }, particles: 'none', nameEffect: 'none', cursor: { effect: 'ring' }, avatarDecoration: 'none', layout: 'floating' },
    'Hacker': { theme: { accent: '#22c55e', text: '#bbf7d0', card: '#020a04', cardOpacity: 70, cardBlur: 6, glow: true, border: true, font: 'JetBrains Mono' }, background: { type: 'color', color: '#000400', scanlines: true, vignette: true }, particles: 'rain', nameEffect: 'glitch', cursor: { effect: 'trail' }, avatarDecoration: 'neon', avatarShape: 'square' },
    'Retro': { theme: { accent: '#facc15', text: '#fff7d6', card: '#1b1200', cardOpacity: 65, cardBlur: 4, glow: true, border: true, font: 'Press Start 2P' }, background: { type: 'gradient', color: '#120a00', color2: '#ef4444', scanlines: true, grain: true }, particles: 'fireflies', nameEffect: 'rainbow', cursor: { effect: 'rainbow' }, avatarShape: 'rounded' },
    'Ice': { theme: { accent: '#38bdf8', text: '#e0f2fe', card: '#06121c', cardOpacity: 40, cardBlur: 22, glow: true, border: true, font: 'Montserrat' }, background: { type: 'gradient', color: '#020812', color2: '#0ea5e9' }, particles: 'snow', nameEffect: 'gradient', cursor: { effect: 'bubbles' }, avatarDecoration: 'ring' },
    'Fire': { theme: { accent: '#f97316', text: '#fff1e6', card: '#140600', cardOpacity: 55, cardBlur: 12, glow: true, border: true, font: 'Unbounded' }, background: { type: 'gradient', color: '#0a0200', color2: '#dc2626', vignette: true }, particles: 'fireflies', nameEffect: 'glow', cursor: { effect: 'fire' }, avatarDecoration: 'pulse' }
  };
  const merge = (a, b) => { for (const k in b) { if (b[k] && typeof b[k] === 'object' && !Array.isArray(b[k])) merge(a[k] ??= {}, b[k]); else a[k] = b[k]; } return a; };

  async function renderStats() {
    const box = $('#statsBox'); if (!box) return;
    const r = await fetch('/api/stats'); if (!r.ok) return box.innerHTML = '<p class="hint">ما قدرت أجيب الإحصائيات.</p>';
    const s = await r.json();
    const days = [...Array(14)].map((_, i) => { const d = new Date(Date.now() - (13 - i) * 864e5).toISOString().slice(0, 10); return [d, s.days[d] || 0]; });
    const max = Math.max(1, ...days.map(d => d[1]));
    const top = (o, n = 8) => Object.entries(o || {}).sort((a, b) => b[1] - a[1]).slice(0, n);
    const list = (o, empty) => top(o).map(([k, v]) => `<div class="row" style="justify-content:space-between"><span class="ltr" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(k)}</span><b style="flex:none">${v}</b></div>`).join('') || `<p class="hint">${empty}</p>`;
    box.innerHTML = group('', `<div class="row"><div><div class="muted">كل الزيارات</div><div style="font-size:26px;font-weight:800">${s.total}</div></div><div><div class="muted">اليوم</div><div style="font-size:26px;font-weight:800">${days[13][1]}</div></div><div><div class="muted">نقرات</div><div style="font-size:26px;font-weight:800">${Object.values(s.clicks).reduce((a, b) => a + b, 0)}</div></div></div>`)
      + group('آخر 14 يوم', `<div style="display:flex;align-items:flex-end;gap:4px;height:110px;direction:ltr">${days.map(([d, v]) => `<div title="${d}: ${v}" style="flex:1;background:var(--acc);border-radius:4px 4px 0 0;height:${Math.max(3, v / max * 100)}%;opacity:${v ? 1 : .25}"></div>`).join('')}</div>`)
      + group('أكثر الروابط نقراً', list(s.clicks, 'ما في نقرات لسا.'))
      + group('من وين جايين', list(s.refs, 'ما في بيانات لسا.'))
      + hint('الإحصائيات هون للزيارات اللي على جهازك. النسخة الأونلاين بتعد لحالها.');
  }

  const I = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  const NAV = [
    ['الأساسي', [['profile', I('<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>'), 'اسمك وصورتك والبايو والشارات'], ['links', I('<path d="M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1"/><path d="M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/>'), 'روابطك وأيقوناتها']]],
    ['الشكل', [['look', I('<circle cx="13.5" cy="6.5" r="1.5"/><circle cx="17.5" cy="10.5" r="1.5"/><circle cx="8.5" cy="7.5" r="1.5"/><path d="M12 2a10 10 0 0 0 0 20c1 0 2-.8 2-2 0-.5-.2-1-.5-1.3-.3-.4-.5-.8-.5-1.3 0-1.1.9-2 2-2h2.3A5.6 5.6 0 0 0 22 10c0-4.4-4.5-8-10-8z"/>'), 'قوالب، ألوان، البطاقة، الخط، الصورة'], ['text', I('<path d="M4 7V4h16v3M9 20h6M12 4v16"/>'), 'لون وتوهج كل نص'], ['bg', I('<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-5-5L5 21"/>'), 'الخلفية والجزيئات والماوس'], ['blur', I('<circle cx="12" cy="12" r="9" stroke-dasharray="3 3"/><circle cx="12" cy="12" r="4"/>'), 'ضبابية كل عنصر']]],
    ['الوسائط', [['audio', I('<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>'), 'الأغاني وصوت الفيديو'], ['player', I('<rect x="2" y="7" width="20" height="10" rx="5"/><path d="m10 10 4 2-4 2z" fill="currentColor"/>'), 'خصص شكل مشغل الموسيقى'], ['integr', I('<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>'), 'ديسكورد، سبوتيفاي، يوتيوب، Twitch، Roblox']]],
    ['أخرى', [['stats', I('<path d="M3 3v18h18"/><path d="M7 15l4-4 3 3 5-6"/>'), 'زيارات ونقرات'], ['set', I('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'), 'التبويب، شاشة الدخول، نسخة احتياطية']]]
  ];
  const META = Object.fromEntries(NAV.flatMap(([, items]) => items.map(([id, , sub]) => [id, sub])));
  const LABEL = Object.fromEntries(TABS.map(([id, l]) => [id, l]));
  let current = (() => { try { return localStorage.getItem('haze.tab') || 'profile'; } catch { return 'profile'; } })();
  const closed = new Set((() => { try { return JSON.parse(localStorage.getItem('haze.closed') || '[]'); } catch { return []; } })());

  function showTab(id) {
    current = LABEL[id] ? id : 'profile';
    try { localStorage.setItem('haze.tab', current); } catch { }
    document.querySelectorAll('#tabs button').forEach(x => x.classList.toggle('on', x.dataset.tab === current));
    document.querySelectorAll('.panel').forEach(p => p.classList.toggle('on', p.dataset.p === current));
    $('#panelTitle').textContent = LABEL[current]; $('#panelSub').textContent = META[current] || '';
    $('#panels').scrollTop = 0;
    if (current === 'stats') renderStats();
  }

  function decorateGroups() {
    document.querySelectorAll('.panel .group').forEach((g, i) => {
      const h = g.querySelector(':scope > h3'); if (!h) return;
      const key = g.closest('.panel').dataset.p + ':' + h.textContent;
      g.dataset.key = key; g.classList.toggle('closed', closed.has(key));
    });
  }

  function doSearch(q) {
    q = q.trim().toLowerCase();
    const P = $('#panels');
    P.classList.toggle('searching', !!q);
    if (!q) { document.querySelectorAll('.group').forEach(g => { g.hidden = false; g.classList.remove('hit'); }); return showTab(current); }
    let n = 0;
    document.querySelectorAll('.panel').forEach(p => {
      let any = false;
      p.querySelectorAll(':scope > .group').forEach(g => { const m = g.textContent.toLowerCase().includes(q); g.hidden = !m; g.classList.toggle('hit', m); if (m) { any = true; n++; g.classList.remove('closed'); } });
      p.classList.toggle('on', any);
    });
    $('#panelTitle').textContent = 'نتائج البحث'; $('#panelSub').textContent = n ? `${n} قسم فيه "${q}"` : 'ما لقيت شي';
  }

  function build() {
    $('#tabs').innerHTML = NAV.map(([sec, items]) => `<div class="nav-sec">${sec}</div>` + items.map(([id, ic]) => `<button data-tab="${id}">${ic}<span>${LABEL[id]}</span></button>`).join('')).join('');
    renderPanels();
    showTab(current);
    $('#tabs').onclick = e => { const b = e.target.closest('button'); if (!b) return; $('#search').value = ''; doSearch(''); showTab(b.dataset.tab); };
    $('#search').oninput = e => doSearch(e.target.value);
    $('#panels').addEventListener('click', e => {
      const h = e.target.closest('.group > h3'); if (!h) return;
      const g = h.parentElement; g.classList.toggle('closed');
      g.classList.contains('closed') ? closed.add(g.dataset.key) : closed.delete(g.dataset.key);
      try { localStorage.setItem('haze.closed', JSON.stringify([...closed])); } catch { }
    });
    const P = $('#panels');
    P.addEventListener('input', onField);
    P.addEventListener('change', onField);
    P.addEventListener('click', onClick);
  }

  function renderPanels() {
    const active = current;
    const sc = $('#panels').scrollTop;
    $('#panels').innerHTML = TABS.map(([id, , f]) => `<div class="panel ${id === active ? 'on' : ''}" data-p="${id}">${f().join('')}</div>`).join('');
    renderBadges(); renderPlatforms(); renderLinks(); renderTracks(); renderCustomBadges(); decorateGroups();
    if ($('#search')?.value) doSearch($('#search').value);
    $('#panels').scrollTop = sc;
  }

  function onField(e) {
    const el = e.target, k = el.dataset.k;
    if (!k || el.dataset.list) return;
    let val = el.value;
    switch (el.dataset.kind) {
      case 'num': val = +val; break;
      case 'bool': val = el.checked; break;
      case 'lines': val = val.split('\n'); break;
    }
    set(S, k, val);
    // keep the paired colour/text inputs in sync
    document.querySelectorAll(`[data-k="${k}"]`).forEach(o => {
      if (o.type === 'range') { o.value = val; o.nextElementSibling.textContent = val + o.nextElementSibling.dataset.unit; }
      if (o === el) return;
      if (o.type === 'checkbox') o.checked = val;
      else if (o.type === 'color') { if (/^#[0-9a-f]{6}$/i.test(val)) o.value = val; }
      else if (o.dataset.kind !== 'lines') o.value = val;
    });
    const th = document.querySelector(`[data-thumb="${k}"]`); if (th && e.type === 'change') th.src = val || 'data:,';
    changed();
  }

  async function onClick(e) {
    const t = e.target.closest('button'); if (!t) return;
    if (t.dataset.v !== undefined && t.parentElement.dataset.chips) {
      const k = t.parentElement.dataset.chips;
      set(S, k, t.dataset.v);
      t.parentElement.querySelectorAll('.chip').forEach(c => c.classList.toggle('on', c === t));
      return changed();
    }
    if (t.dataset.up) {
      const k = t.dataset.up, f = await pick(t.dataset.accept);
      const url = await upload(f);
      set(S, k, url);
      if (k === 'background.url') set(S, 'background.type', /^video/.test(f.type) ? 'video' : 'image');
      renderPanels(); return changed();
    }
    if (t.dataset.tpl) { merge(S, structuredClone(TEMPLATES[t.dataset.tpl])); renderPanels(); changed(); replay(); return toast('تم تطبيق قالب ' + t.dataset.tpl); }
    if (t.id === 'replay') return replay();
    if (t.dataset.clear) { set(S, t.dataset.clear, ''); renderPanels(); return changed(); }
    if (t.id === 'trackAdd') {
      const f = await pick('audio/*'); const url = await upload(f);
      (S.audio ??= {}).tracks ??= [];
      S.audio.tracks.push({ url, title: f.name.replace(/\.[^.]+$/, '') });
      renderTracks(); return changed();
    }
    if (t.id === 'cbAdd') {
      const f = await pick('image/*'); const url = await upload(f);
      (S.customBadges ??= []).push({ icon: url, label: 'Custom' });
      renderCustomBadges(); return changed();
    }
    if (t.id === 'exp') {
      const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([JSON.stringify(S, null, 2)], { type: 'application/json' })), download: 'haze-profile.json' });
      a.click(); return;
    }
    if (t.id === 'imp') {
      const f = await pick('.json,application/json');
      try { S = JSON.parse(await f.text()); renderPanels(); changed(); toast('تم الاستيراد — اكبس حفظ'); } catch { toast('ملف غير صالح'); }
    }
  }

  // ---------- badges ----------
  function renderBadges() {
    const g = $('#badgesGrid'); if (!g) return;
    S.badges ??= [];
    g.innerHTML = Object.entries(badges).map(([id, b]) => `<button class="bdg ${S.badges.includes(id) ? 'on' : ''}" data-b="${id}" style="--c:${b.color}"><span style="color:${b.color}">${b.svg}</span>${b.label}</button>`).join('');
    g.onclick = e => {
      const b = e.target.closest('.bdg'); if (!b) return;
      const id = b.dataset.b, i = S.badges.indexOf(id);
      i < 0 ? S.badges.push(id) : S.badges.splice(i, 1);
      b.classList.toggle('on'); changed();
    };
  }
  function renderCustomBadges() {
    const l = $('#cbList'); if (!l) return;
    l.innerHTML = (S.customBadges || []).map((b, i) => `<div class="item"><div class="row"><img class="thumb" src="${esc(b.icon)}"><input type="text" data-cb="${i}" value="${esc(b.label)}" placeholder="اسم الشارة"><div class="acts"><button data-cbdel="${i}">✕</button></div></div></div>`).join('');
    l.oninput = e => { const i = e.target.dataset.cb; if (i != null) { S.customBadges[i].label = e.target.value; changed(); } };
    l.onclick = e => { const i = e.target.dataset.cbdel; if (i != null) { S.customBadges.splice(i, 1); renderCustomBadges(); changed(); } };
  }

  // ---------- links ----------
  const icoTag = p => `<i style="--c:${p.color};--m:url('${p.icon}')"></i>`;
  function renderPlatforms() {
    const g = $('#platGrid'); if (!g) return;
    g.innerHTML = Object.values(platforms).map(p => `<button class="plat" title="${esc(p.label)}" data-pl="${p.id}">${icoTag(p)}</button>`).join('');
    g.onclick = e => {
      const b = e.target.closest('.plat'); if (!b) return;
      (S.links ??= []).push({ type: b.dataset.pl, url: '', label: platforms[b.dataset.pl].label });
      renderLinks(); changed();
      $('#linkList').lastElementChild?.querySelector('[data-f="url"]').focus();
    };
  }
  function renderLinks() {
    const l = $('#linkList'); if (!l) return;
    S.links ??= [];
    l.innerHTML = S.links.length ? S.links.map((x, i) => {
      const p = platforms[x.type] || platforms.custom;
      return `<div class="item" data-i="${i}">
        <div class="row"><span class="ico">${icoTag(p)}</span><input type="text" data-f="label" value="${esc(x.label)}" placeholder="${esc(p.label)}">
        <div class="acts"><button data-mv="-1" title="فوق">↑</button><button data-mv="1" title="تحت">↓</button><button data-del title="حذف">✕</button></div></div>
        <input type="text" dir="ltr" data-f="url" value="${esc(x.url)}" placeholder="${esc(p.ph)}">
        ${x.type === 'custom' ? `<div class="upl"><input type="text" dir="ltr" data-f="icon" value="${esc(x.icon || '')}" placeholder="أيقونة مخصصة (رابط صورة/SVG)"><button class="btn sm" data-icoup>رفع</button></div>` : ''}
      </div>`;
    }).join('') : '<p class="hint">ما في روابط — اختار منصة من فوق.</p>';
    l.oninput = e => { const it = e.target.closest('.item'), f = e.target.dataset.f; if (!it || !f) return; S.links[it.dataset.i][f] = e.target.value; changed(); };
    l.onclick = async e => {
      const b = e.target.closest('button'), it = e.target.closest('.item'); if (!b || !it) return;
      const i = +it.dataset.i;
      if (b.dataset.del !== undefined) S.links.splice(i, 1);
      else if (b.dataset.mv) { const j = i + +b.dataset.mv; if (j < 0 || j >= S.links.length) return; [S.links[i], S.links[j]] = [S.links[j], S.links[i]]; }
      else if (b.dataset.icoup !== undefined) { S.links[i].icon = await upload(await pick('image/*')); }
      else return;
      renderLinks(); changed();
    };
  }

  // ---------- tracks ----------
  function renderTracks() {
    const l = $('#trackList'); if (!l) return;
    const tr = S.audio?.tracks || [];
    l.innerHTML = tr.length ? tr.map((x, i) => `<div class="item" data-i="${i}"><div class="row"><span class="ico">♪</span><input type="text" data-f="title" value="${esc(x.title)}" placeholder="اسم الأغنية"><div class="acts"><button data-mv="-1">↑</button><button data-mv="1">↓</button><button data-del>✕</button></div></div>
      <input type="text" dir="ltr" data-f="url" value="${esc(x.url)}" placeholder="رابط mp3"></div>`).join('') : '<p class="hint">ما في أغاني بعد.</p>';
    l.oninput = e => { const it = e.target.closest('.item'), f = e.target.dataset.f; if (!it || !f) return; tr[it.dataset.i][f] = e.target.value; changed(); };
    l.onclick = e => {
      const b = e.target.closest('button'), it = e.target.closest('.item'); if (!b || !it) return;
      const i = +it.dataset.i;
      if (b.dataset.del !== undefined) tr.splice(i, 1);
      else if (b.dataset.mv) { const j = i + +b.dataset.mv; if (j < 0 || j >= tr.length) return; [tr[i], tr[j]] = [tr[j], tr[i]]; }
      else return;
      renderTracks(); changed();
    };
  }

  boot();
})();
