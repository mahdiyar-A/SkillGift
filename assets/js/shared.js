/* SkillGift shared helpers: config, categories, matching engine, UI bits.
   Every page loads this file, so what the site offers stays the same everywhere. */
(function () {
  'use strict';

  // ---- Supabase project (publishable key is safe to ship in the browser) ----
  const CONFIG = {
    SUPABASE_URL: 'https://llqkccxztphntpktdqzo.supabase.co',
    SUPABASE_ANON_KEY: 'sb_publishable_iQBSuFjM6VVrMYlIn40Gog_JhAaczNv',
    MIN_AGE: 13
  };

  // ---- What SkillGift offers (single source of truth for every page) ----
  const CATEGORIES = ['Tutoring', 'Design', 'Writing', 'Translation', 'Tech Help', 'Other'];
  const CATEGORY_META = {
    'Tutoring':    { icon: '📐', blurb: 'Homework help, math, reading, test prep', grad: 'from-sky-400 to-indigo-500' },
    'Design':      { icon: '🎨', blurb: 'Flyers, posters, social cards, logos', grad: 'from-pink-400 to-rose-500' },
    'Writing':     { icon: '✍️', blurb: 'Proofreading, newsletters, grant blurbs', grad: 'from-amber-400 to-orange-500' },
    'Translation': { icon: '🌍', blurb: 'Signs, handouts, welcome sheets', grad: 'from-emerald-400 to-teal-500' },
    'Tech Help':   { icon: '💻', blurb: 'Websites, forms, Wi-Fi, spreadsheets', grad: 'from-violet-400 to-fuchsia-500' },
    'Other':       { icon: '✨', blurb: 'Anything else you are great at', grad: 'from-slate-400 to-slate-600' }
  };
  const MINUTE_OPTIONS = [15, 30, 60];

  // ---- Deterministic matching engine (no AI APIs) ----
  const SYNONYMS = {
    flyer: ['poster', 'brochure', 'graphic', 'leaflet', 'canva', 'banner'],
    poster: ['flyer', 'graphic', 'banner', 'design'],
    translate: ['translation', 'spanish', 'french', 'bilingual', 'language', 'sign'],
    translation: ['translate', 'spanish', 'french', 'bilingual', 'language'],
    spanish: ['translate', 'translation', 'bilingual'],
    french: ['translate', 'translation', 'bilingual'],
    math: ['algebra', 'geometry', 'calculus', 'homework', 'tutor', 'tutoring'],
    algebra: ['math', 'tutoring', 'homework'],
    write: ['writing', 'proofread', 'newsletter', 'essay', 'grant', 'copy', 'edit'],
    writing: ['write', 'proofread', 'newsletter', 'grant', 'edit'],
    proofread: ['edit', 'writing', 'newsletter', 'grammar'],
    newsletter: ['writing', 'proofread', 'email', 'update'],
    tech: ['website', 'web', 'html', 'computer', 'tablet', 'wifi', 'setup', 'spreadsheet'],
    website: ['web', 'html', 'tech', 'site', 'page'],
    shelter: ['animal', 'pet', 'dog', 'cat', 'adoption', 'rescue'],
    animal: ['shelter', 'pet', 'dog', 'cat', 'adoption'],
    food: ['pantry', 'bank', 'meal', 'hunger', 'donation'],
    pantry: ['food', 'bank', 'sign', 'donation']
  };
  const STOP_WORDS = new Set(['a', 'an', 'the', 'and', 'or', 'for', 'to', 'of', 'in', 'on', 'with', 'need', 'needs', 'help', 'our', 'we', 'my', 'is', 'are', 'that', 'this', 'can', 'will', 'small', 'local', 'some', 'from', 'into', 'your']);

  function tokenize(text) {
    return String(text || '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/)
      .filter(w => w.length > 2 && !STOP_WORDS.has(w));
  }
  function expandTokens(tokens) {
    const set = new Set(tokens);
    tokens.forEach(t => (SYNONYMS[t] || []).forEach(s => set.add(s)));
    return set;
  }

  /** Returns the top 3 available gifts for a request, with score, breakdown and a plain-English reason. */
  function computeMatches(req, gifts, excludeUserId) {
    const reqTokens = tokenize(req.description);
    const reqExpanded = expandTokens(reqTokens);
    return gifts
      .filter(g => g.status === 'available' && (!excludeUserId || g.userId !== excludeUserId))
      .map(gift => {
        let catPts = 0;
        const reasons = [];
        if (gift.category === req.category) { catPts = 50; reasons.push(`matches ${req.category}`); }
        else if (gift.category === 'Other' || req.category === 'Other') { catPts = 15; reasons.push(`offers flexible ${gift.category} support`); }
        else reasons.push(`brings ${gift.category} skills`);

        const giftTokens = tokenize(gift.description);
        const giftExpanded = expandTokens(giftTokens);
        const direct = [], syn = [];
        reqTokens.forEach(rt => {
          if (giftTokens.includes(rt)) { if (!direct.includes(rt)) direct.push(rt); }
          else if (giftExpanded.has(rt) && !syn.includes(rt)) syn.push(rt);
        });
        giftTokens.forEach(gt => {
          if (reqExpanded.has(gt) && !direct.includes(gt) && !syn.includes(gt)) syn.push(gt);
        });
        const kwPts = Math.min(30, (direct.length * 2 + syn.length) * 8);
        const hits = [...direct, ...syn].slice(0, 2);
        if (hits.length) reasons.push(`overlaps on ${hits.map(w => `'${w}'`).join(' & ')}`);

        let timePts;
        if (Number(gift.minutes) >= Number(req.minutes)) { timePts = 20; reasons.push(`fits the ${req.minutes}-min window`); }
        else { timePts = 10; reasons.push(`offers ${gift.minutes} mins to get started`); }

        const score = Math.min(100, Math.max(15, catPts + kwPts + timePts));
        return { gift, score, breakdown: { catPts, kwPts, timePts }, reason: `${gift.giverName} ${reasons.join(', ')}.` };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 3);
  }

  function impactStats(thanks) {
    const minutes = thanks.reduce((s, t) => s + (Number(t.minutes) || 30), 0);
    return {
      gifts: thanks.length,
      minutes,
      hours: formatHours(minutes),
      nonprofits: new Set(thanks.filter(t => t.isNonprofit).map(t => String(t.requesterName).toLowerCase())).size
    };
  }
  function formatHours(minutes) { return (minutes / 60).toFixed(1).replace(/\.0$/, ''); }

  // ---- Small UI helpers ----
  function esc(str) {
    return String(str == null ? '' : str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function initials(name) {
    const parts = String(name || '?').trim().split(/\s+/).filter(Boolean);
    return ((parts[0] || '?')[0] + (parts[1] ? parts[1][0] : '')).toUpperCase();
  }
  const AVATAR_GRADS = ['from-orange-400 to-rose-500', 'from-sky-400 to-indigo-500', 'from-emerald-400 to-teal-500', 'from-violet-400 to-fuchsia-500', 'from-amber-400 to-orange-500', 'from-pink-400 to-rose-500'];
  function avatar(name, size) {
    const s = size || 'w-9 h-9 text-xs';
    let h = 0; for (const c of String(name || '')) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    return `<span class="${s} shrink-0 inline-flex items-center justify-center rounded-full bg-gradient-to-br ${AVATAR_GRADS[h % AVATAR_GRADS.length]} font-bold text-white shadow-sm">${esc(initials(name))}</span>`;
  }
  function timeAgo(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    if (isNaN(d)) return String(iso);
    const s = Math.round((Date.now() - d.getTime()) / 1000);
    if (s < 60) return 'just now';
    if (s < 3600) return Math.floor(s / 60) + 'm ago';
    if (s < 86400) return Math.floor(s / 3600) + 'h ago';
    if (s < 86400 * 7) return Math.floor(s / 86400) + 'd ago';
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }
  function categoryChip(cat) {
    const m = CATEGORY_META[cat] || CATEGORY_META.Other;
    return `<span class="chip chip-orange">${m.icon} ${esc(cat)}</span>`;
  }

  function ensureToastHost() {
    let host = document.getElementById('toast-host');
    if (!host) {
      host = document.createElement('div');
      host.id = 'toast-host';
      host.className = 'fixed z-[90] bottom-24 md:bottom-6 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2 w-[min(92vw,420px)] pointer-events-none';
      host.setAttribute('aria-live', 'polite');
      document.body.appendChild(host);
    }
    return host;
  }
  function toast(message, type) {
    const host = ensureToastHost();
    const el = document.createElement('div');
    const tone = type === 'error' ? 'bg-rose-600 text-white' : type === 'success' ? 'bg-emerald-600 text-white' : 'bg-slate-900 text-white dark:bg-white dark:text-slate-900';
    el.className = `${tone} pointer-events-auto w-full px-4 py-3 rounded-2xl shadow-xl text-sm font-semibold animate-fade-up`;
    el.textContent = message;
    host.appendChild(el);
    setTimeout(() => { el.style.transition = 'opacity .25s'; el.style.opacity = '0'; setTimeout(() => el.remove(), 260); }, type === 'error' ? 5000 : 3000);
  }
  function confetti() {
    const colors = ['#F97316', '#F43F5E', '#D946EF', '#10B981', '#F59E0B', '#38BDF8'];
    for (let i = 0; i < 60; i++) {
      const el = document.createElement('div');
      el.className = 'confetti-piece';
      el.style.left = Math.random() * 100 + 'vw';
      el.style.background = colors[i % colors.length];
      el.style.animationDelay = Math.random() * 0.5 + 's';
      el.style.transform = `rotate(${Math.random() * 360}deg)`;
      document.body.appendChild(el);
      setTimeout(() => el.remove(), 3200);
    }
  }
  function copyText(text) {
    const done = () => toast('Copied to clipboard!', 'success');
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(() => fallback());
    } else fallback();
    function fallback() {
      try {
        const ta = document.createElement('textarea');
        ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); done();
      } catch (e) { toast('Could not copy automatically.', 'error'); }
    }
  }

  // ---- Theme (light/dark), remembered per browser ----
  const THEME_KEY = 'sg_theme';
  function applyTheme(t) { document.documentElement.classList.toggle('dark', t === 'dark'); }
  function currentTheme() {
    let t = null;
    try { t = localStorage.getItem(THEME_KEY); } catch (e) {}
    if (!t) t = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    return t;
  }
  function toggleTheme() {
    const next = document.documentElement.classList.contains('dark') ? 'light' : 'dark';
    applyTheme(next);
    try { localStorage.setItem(THEME_KEY, next); } catch (e) {}
  }
  applyTheme(currentTheme());

  // ---- Supabase client (one per page) ----
  let client = null;
  function sb() {
    if (client) return client;
    if (!window.supabase || !window.supabase.createClient || !CONFIG.SUPABASE_URL || !CONFIG.SUPABASE_ANON_KEY) return null;
    client = window.supabase.createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_ANON_KEY, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
    });
    return client;
  }
  function friendlyError(err) {
    const msg = (err && (err.message || err.error_description)) || String(err || 'Something went wrong');
    if (/Failed to fetch|NetworkError|Load failed/i.test(msg)) return 'Can\'t reach the database right now. Check your connection and try again.';
    if (/Invalid login credentials/i.test(msg)) return 'That email and password don\'t match. Try again or create an account.';
    if (/Email not confirmed/i.test(msg)) return 'Please confirm your email first (check your inbox), then sign in.';
    if (/User already registered/i.test(msg)) return 'An account with this email already exists. Sign in instead.';
    if (/Database error saving new user/i.test(msg)) return 'Could not create the account. SkillGift is for ages 13+, and the database setup must be run first.';
    if (/relation .* does not exist|Could not find the (table|function)/i.test(msg)) return 'The database isn\'t set up yet. Run supabase_schema.sql in the Supabase SQL Editor.';
    return msg;
  }

  // ---- Shared brand + icons ----
  const ICONS = {
    home: '<path d="M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10"/>',
    gift: '<path d="M20 12v9H4v-9M2 7h20v5H2zM12 22V7M12 7H7.5a2.5 2.5 0 110-5C11 2 12 7 12 7zM12 7h4.5a2.5 2.5 0 100-5C13 2 12 7 12 7z"/>',
    hand: '<path d="M18 11V6a2 2 0 00-4 0v5M14 10V4a2 2 0 00-4 0v6M10 10.5V6a2 2 0 00-4 0v8a8 8 0 008 8h2a8 8 0 008-8v-2a2 2 0 00-4 0"/>',
    heart: '<path d="M20.8 4.6a5.5 5.5 0 00-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 00-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 000-7.8z"/>',
    user: '<path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    moon: '<path d="M21 12.8A9 9 0 1111.2 3a7 7 0 009.8 9.8z"/>',
    sun: '<circle cx="12" cy="12" r="5"/><path d="M12 1v2M12 21v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M1 12h2M21 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4"/>',
    logout: '<path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9"/>',
    spark: '<path d="M12 3l1.9 5.8L20 10l-6.1 1.2L12 17l-1.9-5.8L4 10l6.1-1.2z"/>',
    check: '<path d="M20 6L9 17l-5-5"/>',
    arrow: '<path d="M5 12h14M13 5l7 7-7 7"/>',
    trash: '<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
    bolt: '<path d="M13 2L3 14h9l-1 8 10-12h-9z"/>',
    play: '<path d="M6 4l14 8-14 8z"/>',
    print: '<path d="M6 9V2h12v7M6 18H4a2 2 0 01-2-2v-5a2 2 0 012-2h16a2 2 0 012 2v5a2 2 0 01-2 2h-2M6 14h12v8H6z"/>',
    copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/>',
    undo: '<path d="M9 14L4 9l5-5M4 9h11a5 5 0 010 10h-1"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>'
  };
  function icon(name, cls) {
    return `<svg class="${cls || 'w-4 h-4'}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name] || ''}</svg>`;
  }
  function brand(href) {
    return `<a href="${href || 'index.html'}" class="flex items-center gap-2.5 group">
      <span class="w-9 h-9 rounded-xl brand-grad text-white flex items-center justify-center shadow-glow group-hover:rotate-6 transition">${icon('gift', 'w-5 h-5')}</span>
      <span class="font-display font-extrabold text-lg tracking-tight text-slate-900 dark:text-white">Skill<span class="gradient-text">Gift</span></span>
    </a>`;
  }
  function themeButton(id) {
    return `<button id="${id || 'theme-btn'}" type="button" class="btn btn-ghost !p-2.5" aria-label="Toggle dark mode" title="Toggle dark mode">
      <span class="dark:hidden">${icon('moon')}</span><span class="hidden dark:inline">${icon('sun', 'w-4 h-4 text-amber-300')}</span></button>`;
  }
  function wireThemeButtons() {
    document.querySelectorAll('[aria-label="Toggle dark mode"]').forEach(b => {
      if (b.dataset.wired) return;
      b.dataset.wired = '1';
      b.addEventListener('click', toggleTheme);
    });
  }

  /** Fade-in on scroll for elements with .reveal */
  function revealOnScroll() {
    const els = document.querySelectorAll('.reveal:not(.in)');
    if (!('IntersectionObserver' in window)) { els.forEach(e => e.classList.add('in')); return; }
    const io = new IntersectionObserver(entries => entries.forEach(en => {
      if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
    }), { threshold: 0.12 });
    els.forEach(e => io.observe(e));
  }
  /** Animated number counter */
  function countUp(el, to, suffix) {
    const target = Number(to) || 0;
    const dur = 900, start = performance.now();
    const isFloat = String(to).includes('.');
    function step(now) {
      const p = Math.min(1, (now - start) / dur);
      const v = target * (1 - Math.pow(1 - p, 3));
      el.textContent = (isFloat ? v.toFixed(1) : Math.round(v)) + (suffix || '');
      if (p < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  window.SG = {
    CONFIG, CATEGORIES, CATEGORY_META, MINUTE_OPTIONS,
    computeMatches, impactStats, formatHours, tokenize,
    esc, initials, avatar, timeAgo, categoryChip, toast, confetti, copyText,
    toggleTheme, wireThemeButtons, sb, friendlyError,
    icon, brand, themeButton, revealOnScroll, countUp
  };
})();
