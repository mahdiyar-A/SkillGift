/* SkillGift app views, shared by the signed-in app (LiveStore) and the demo (DemoStore). */
(function () {
  'use strict';
  const { esc, icon, avatar, categoryChip, timeAgo, CATEGORIES, CATEGORY_META, MINUTE_OPTIONS } = SG;

  const NAV = [
    { route: 'explore', label: 'Explore', icon: 'home' },
    { route: 'offer', label: 'Offer', icon: 'gift' },
    { route: 'request', label: 'Request', icon: 'hand' },
    { route: 'wall', label: 'Thanks', longLabel: 'Wall of Thanks', icon: 'heart' },
    { route: 'me', label: 'My Space', icon: 'user' }
  ];

  function createApp({ store, mount, onSignOut }) {
    const isDemo = store.mode === 'demo';
    const ui = { giftCat: 'All', wallCat: 'All', wallNonprofit: false, busy: false };
    let route = { name: 'explore', arg: null };

    // ------------------------------------------------------------------ chrome
    mount.innerHTML = `
      ${isDemo ? `<div id="demo-bar" class="relative z-40 brand-grad text-white"></div>` : ''}
      <header class="sticky top-0 z-30 glass border-x-0 border-t-0">
        <div class="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
          ${SG.brand('index.html')}
          <nav class="hidden md:flex items-center gap-1" aria-label="Main">
            ${NAV.map(n => `<a href="#${n.route}" data-nav="${n.route}" class="nav-pill">${n.longLabel || n.label}</a>`).join('')}
          </nav>
          <div class="flex items-center gap-2">
            <span id="status-pill"></span>
            ${SG.themeButton()}
            <div id="user-slot" class="relative"></div>
          </div>
        </div>
      </header>
      <main id="view" class="flex-1 max-w-6xl w-full mx-auto px-4 pt-6 pb-28 md:pb-12"></main>
      <nav class="md:hidden fixed bottom-0 inset-x-0 z-30 glass border-x-0 border-b-0 pb-[env(safe-area-inset-bottom)]" aria-label="Tabs">
        <div class="flex">${NAV.map(n => `<a href="#${n.route}" data-tab="${n.route}" class="tab-item">${icon(n.icon, 'w-5 h-5')}<span>${n.label}</span></a>`).join('')}</div>
      </nav>
      <div id="modal-root"></div>`;
    const view = mount.querySelector('#view');
    SG.wireThemeButtons();
    // Warm up the AI: on-device embedding model + check whether the server LLM is configured.
    setTimeout(() => { SG_AI.loadModel(); SG_AI.checkLLM(); }, 300);
    SG_AI.onStatus(() => { if (mount.querySelector('#status-pill')) renderStatus(); });

    function renderStatus() {
      const el = mount.querySelector('#status-pill');
      const b = SG_AI.badge();
      const aiChip = `<span class="hidden lg:inline-flex chip chip-${b.tone === 'green' ? 'violet' : b.tone} !py-1" title="Semantic matching model">${esc(b.text)}</span>`;
      el.className = 'flex items-center gap-2';
      el.innerHTML = aiChip + '<span id="sync-chip"></span>';
      const sc = el.querySelector('#sync-chip');
      renderSync(sc);
    }
    function renderSync(el) {
      if (isDemo) {
        el.innerHTML = `<span class="hidden sm:inline-flex chip chip-violet !py-1">${icon('play', 'w-3 h-3')} Demo data</span>`;
      } else if (store.status === 'live') {
        el.innerHTML = `<span class="hidden sm:inline-flex chip chip-green !py-1"><span class="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span> Synced</span>`;
      } else if (store.status === 'error') {
        el.innerHTML = `<button data-action="retry" class="chip chip-rose !py-1 cursor-pointer" title="${esc(store.lastError || '')}">Offline · retry</button>`;
      } else {
        el.innerHTML = `<span class="hidden sm:inline-flex chip chip-amber !py-1">Connecting…</span>`;
      }
    }

    function renderUserSlot() {
      const slot = mount.querySelector('#user-slot');
      const me = store.me;
      slot.innerHTML = `
        <button data-action="toggle-menu" class="flex items-center gap-2 rounded-full pl-1 pr-1 sm:pr-3 py-1 hover:bg-slate-900/5 dark:hover:bg-white/10 transition cursor-pointer" aria-haspopup="menu">
          ${avatar(me.name, 'w-8 h-8 text-xs')}
          <span class="hidden sm:block text-sm font-semibold max-w-[140px] truncate">${esc(me.name)}</span>
        </button>
        <div id="user-menu" class="hidden absolute right-0 mt-2 w-64 card p-2 shadow-xl z-50" role="menu">
          <div class="px-3 py-2">
            <p class="text-sm font-bold truncate">${esc(me.name)}</p>
            <p class="text-xs text-slate-500 dark:text-slate-400 truncate">${isDemo ? 'Demo role · ' + esc(me.label || '') : esc(me.email || '')}</p>
          </div>
          <div class="h-px bg-slate-200 dark:bg-white/10 my-1"></div>
          <a href="#me" class="flex items-center gap-2 px-3 py-2 rounded-lg text-sm hover:bg-slate-100 dark:hover:bg-white/10">${icon('user')} My Space</a>
          ${isDemo ? `
            <a href="login.html?mode=signup" class="flex items-center gap-2 px-3 py-2 rounded-lg text-sm hover:bg-slate-100 dark:hover:bg-white/10">${icon('spark')} Create a real account</a>
            <a href="index.html" class="flex items-center gap-2 px-3 py-2 rounded-lg text-sm hover:bg-slate-100 dark:hover:bg-white/10">${icon('logout')} Leave demo</a>`
          : `
            <button data-action="edit-profile" class="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer">${icon('spark')} Edit profile</button>
            <button data-action="sign-out" class="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 cursor-pointer">${icon('logout')} Sign out</button>`}
        </div>`;
    }

    function renderDemoBar() {
      if (!isDemo) return;
      const bar = mount.querySelector('#demo-bar');
      bar.innerHTML = `
        <div class="max-w-6xl mx-auto px-4 py-2 flex flex-wrap items-center gap-x-3 gap-y-2 text-xs">
          <span class="font-bold flex items-center gap-1.5">${icon('play', 'w-3.5 h-3.5')} Demo mode</span>
          <span class="hidden lg:inline text-white/80">Everything stays in this browser. Pick a role to see each side:</span>
          <div class="flex gap-1.5 overflow-x-auto max-w-full -mx-1 px-1 order-3 sm:order-none w-full sm:w-auto">
            ${store.ROLES.map(r => `<button data-action="role" data-id="${r.id}" title="${esc(r.hint)}" class="shrink-0 px-2.5 py-1 rounded-full font-semibold transition cursor-pointer ${r.id === store.me.id ? 'bg-white text-rose-600 shadow' : 'bg-white/15 hover:bg-white/25'}">${esc(r.label)}</button>`).join('')}
          </div>
          <div class="ml-auto flex items-center gap-2">
            <button data-action="reset-demo" class="px-2.5 py-1 rounded-full bg-white/15 hover:bg-white/25 font-semibold cursor-pointer">Reset</button>
            <a href="login.html?mode=signup" class="hidden sm:inline-flex px-2.5 py-1 rounded-full bg-slate-900/80 hover:bg-slate-900 font-semibold">Sign up for real →</a>
          </div>
        </div>`;
    }

    function setActiveNav() {
      const top = ['match', 'thank'].includes(route.name) ? 'request' : route.name;
      mount.querySelectorAll('[data-nav]').forEach(a => a.classList.toggle('active', a.dataset.nav === top));
      mount.querySelectorAll('[data-tab]').forEach(a => a.classList.toggle('active', a.dataset.tab === top));
    }

    // ------------------------------------------------------------------ helpers
    const D = () => store.data;
    const me = () => store.me;
    const openRequests = () => D().requests.filter(r => r.status === 'open');
    const availableGifts = () => D().gifts.filter(g => g.status === 'available');
    const myThanks = () => D().thanks.filter(t => t.giverId === me().id);
    const myGifts = () => D().gifts.filter(g => g.userId === me().id);
    const myRequests = () => D().requests.filter(r => r.userId === me().id);
    const toComplete = () => D().matches.filter(m => m.status === 'accepted' && m.requesterId === me().id);
    const pickedMe = () => D().matches.filter(m => m.status === 'accepted' && m.giverId === me().id);
    const gift = id => D().gifts.find(g => g.id === id);
    const request = id => D().requests.find(r => r.id === id);
    const isUnder13 = () => !me().age || me().age < SG.CONFIG.MIN_AGE;

    function greeting() {
      const h = new Date().getHours();
      return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
    }
    function sectionTitle(title, sub, right) {
      return `<div class="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-4">
        <div><h2 class="text-xl sm:text-2xl font-extrabold">${title}</h2>${sub ? `<p class="text-sm text-slate-500 dark:text-slate-400 mt-0.5">${sub}</p>` : ''}</div>${right || ''}</div>`;
    }
    function empty(msg, cta) {
      return `<div class="col-span-full card p-8 text-center"><p class="text-sm text-slate-500 dark:text-slate-400">${msg}</p>${cta ? `<div class="mt-4">${cta}</div>` : ''}</div>`;
    }
    function statusChip(status) {
      const map = { open: 'chip-amber', available: 'chip-green', matched: 'chip-violet', accepted: 'chip-violet', completed: 'chip-slate', cancelled: 'chip-slate' };
      return `<span class="chip ${map[status] || 'chip-slate'} capitalize">${esc(status)}</span>`;
    }
    function loadingSkeleton() {
      return `<div class="space-y-4"><div class="skeleton h-40"></div><div class="grid md:grid-cols-3 gap-4"><div class="skeleton h-28"></div><div class="skeleton h-28"></div><div class="skeleton h-28"></div></div><div class="grid md:grid-cols-2 gap-4"><div class="skeleton h-44"></div><div class="skeleton h-44"></div></div></div>`;
    }

    function requestCard(r) {
      const mine = store.isMine(r);
      const canManage = store.canManageRequest(r);
      const meta = CATEGORY_META[r.category] || CATEGORY_META.Other;
      return `<article class="card card-hover p-5 flex flex-col gap-4">
        <div class="flex items-start gap-3">
          <span class="w-11 h-11 shrink-0 rounded-2xl bg-gradient-to-br ${meta.grad} flex items-center justify-center text-xl shadow-sm">${meta.icon}</span>
          <div class="min-w-0 flex-1">
            <div class="flex flex-wrap items-center gap-1.5 mb-1">
              ${r.isNonprofit ? `<span class="chip chip-green">${icon('shield', 'w-3 h-3')} Nonprofit</span>` : `<span class="chip chip-slate">Community</span>`}
              <span class="chip chip-orange">${esc(r.category)}</span>
              ${mine ? `<span class="chip chip-violet">Yours</span>` : ''}
            </div>
            <h3 class="font-bold leading-snug">${esc(r.requesterName)}</h3>
          </div>
          <span class="text-xs text-slate-400 shrink-0">${timeAgo(r.createdAt)}</span>
        </div>
        <p class="text-sm text-slate-600 dark:text-slate-300 flex-1">${esc(r.description)}</p>
        <div class="flex items-center justify-between gap-3">
          <span class="text-xs font-semibold text-slate-500 dark:text-slate-400">⏱ ${r.minutes} min</span>
          ${canManage
            ? `<a href="#match/${r.id}" class="btn btn-primary btn-sm !px-4 !py-2">${icon('bolt', 'w-3.5 h-3.5')} Find top 3 matches</a>`
            : `<a href="#offer/${encodeURIComponent(r.category)}" class="btn btn-ghost btn-sm !px-4 !py-2">I can help ${icon('arrow', 'w-3.5 h-3.5')}</a>`}
        </div>
      </article>`;
    }

    function giftCard(g, opts) {
      const o = opts || {};
      return `<article class="card card-hover p-4 flex flex-col gap-3">
        <div class="flex items-center gap-3">
          ${avatar(g.giverName)}
          <div class="min-w-0 flex-1">
            <p class="font-bold text-sm truncate">${esc(g.giverName)} ${store.isMine(g) ? '<span class="chip chip-violet ml-1">You</span>' : ''}</p>
            <p class="text-xs text-slate-500 dark:text-slate-400">Age ${esc(g.age)} · ${g.minutes} min</p>
          </div>
          ${o.showStatus ? statusChip(g.status) : categoryChip(g.category)}
        </div>
        <p class="text-sm text-slate-600 dark:text-slate-300">${esc(g.description)}</p>
        ${o.manage && g.status === 'available' ? `<div class="flex justify-end"><button data-action="del-gift" data-id="${g.id}" class="btn btn-sm btn-danger-soft">${icon('trash', 'w-3.5 h-3.5')} Remove</button></div>` : ''}
      </article>`;
    }

    function thanksCard(t) {
      return `<article class="card p-5 break-inside-avoid mb-4 relative overflow-hidden">
        <span class="absolute -top-3 -right-1 text-7xl font-display font-black text-orange-500/10 select-none">”</span>
        <div class="flex flex-wrap items-center gap-1.5 mb-3">
          ${categoryChip(t.skill)}
          ${t.isNonprofit ? `<span class="chip chip-green">Nonprofit</span>` : ''}
          <span class="text-xs text-slate-400 ml-auto">${timeAgo(t.createdAt)}</span>
        </div>
        <p class="text-[15px] leading-relaxed text-slate-800 dark:text-slate-100 mb-4">“${esc(t.note)}”</p>
        <div class="flex items-center gap-3 pt-3 border-t border-slate-100 dark:border-white/10">
          ${avatar(t.giverName, 'w-8 h-8 text-[11px]')}
          <div class="text-xs min-w-0">
            <p class="font-bold truncate">${esc(t.giverName)} <span class="font-normal text-slate-400">gave ${t.minutes} min</span></p>
            <p class="text-slate-500 dark:text-slate-400 truncate">Thanked by ${esc(t.requesterName)}</p>
          </div>
        </div>
      </article>`;
    }

    function attentionCards() {
      const items = [];
      toComplete().forEach(m => {
        const g = gift(m.giftId), r = request(m.requestId);
        if (!g || !r) return;
        items.push(`<div class="card p-4 flex flex-col sm:flex-row sm:items-center gap-3 border-orange-300 dark:border-orange-500/40 bg-orange-50/60 dark:bg-orange-500/5">
          <div class="flex items-center gap-3 flex-1 min-w-0">${avatar(g.giverName)}
            <div class="min-w-0"><p class="text-sm font-bold">${esc(g.giverName)} is helping with your ${esc(r.category.toLowerCase())} request</p>
            <p class="text-xs text-slate-500 dark:text-slate-400 truncate">${esc(r.description)}</p></div></div>
          <a href="#thank/${m.id}" class="btn btn-primary btn-sm !py-2">${icon('heart', 'w-3.5 h-3.5')} Mark done & thank</a>
        </div>`);
      });
      pickedMe().forEach(m => {
        const r = request(m.requestId);
        if (!r) return;
        items.push(`<div class="card p-4 flex items-center gap-3 border-violet-300 dark:border-violet-500/40 bg-violet-50/60 dark:bg-violet-500/5">
          <span class="text-2xl">🎉</span>
          <div class="min-w-0"><p class="text-sm font-bold">${esc(r.requesterName)} picked you!</p>
          <p class="text-xs text-slate-500 dark:text-slate-400">${m.score}% match · ${esc(r.description)}</p></div>
        </div>`);
      });
      return items;
    }

    // ------------------------------------------------------------------ views
    function renderExplore() {
      const stats = SG.impactStats(D().thanks);
      const reqs = openRequests();
      const gifts = availableGifts();
      const counts = Object.fromEntries(CATEGORIES.map(c => [c, gifts.filter(g => g.category === c).length]));
      const shown = ui.giftCat === 'All' ? gifts : gifts.filter(g => g.category === ui.giftCat);
      const attn = attentionCards();
      const isOrg = me().role === 'organization';

      view.innerHTML = `
        <section class="relative overflow-hidden rounded-3xl brand-grad text-white p-6 sm:p-10 shadow-glow mb-6 animate-fade-up">
          <div class="blob w-72 h-72 bg-amber-300 -top-20 -right-10 animate-blob"></div>
          <div class="blob w-64 h-64 bg-fuchsia-400 -bottom-24 left-1/3 animate-blob" style="animation-delay:-5s"></div>
          <div class="relative flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div class="max-w-xl">
              <p class="text-sm font-semibold text-white/80 mb-1">${greeting()},</p>
              <h1 class="text-3xl sm:text-4xl font-extrabold leading-tight mb-2">${esc(me().name)} 👋</h1>
              <p class="text-white/85">${isOrg ? 'Post a small task and get matched with a student volunteer in seconds.' : 'Turn 30 minutes of what you are good at into real help for a nonprofit.'}</p>
              <div class="flex flex-wrap gap-3 mt-5">
                <a href="#${isOrg ? 'request' : 'offer'}" class="btn btn-lg bg-white text-rose-600 hover:bg-orange-50 shadow-lg">${icon(isOrg ? 'hand' : 'gift', 'w-5 h-5')} ${isOrg ? 'Request help' : 'Offer a skill'}</a>
                <a href="#${isOrg ? 'offer' : 'request'}" class="btn btn-lg bg-white/15 hover:bg-white/25 text-white border border-white/30">${isOrg ? 'Offer a skill' : 'Request help'}</a>
              </div>
            </div>
            <div class="grid grid-cols-3 gap-2 sm:gap-3 lg:w-[380px]">
              ${[['gifts', stats.gifts, 'Gifts given'], ['hours', stats.hours, 'Hours donated'], ['nonprofits', stats.nonprofits, 'Nonprofits helped']].map(([k, v, l]) => `
                <div class="rounded-2xl bg-white/15 border border-white/20 backdrop-blur p-3 sm:p-4 text-center">
                  <p class="text-2xl sm:text-3xl font-display font-extrabold" data-count="${v}">${v}</p>
                  <p class="text-[11px] sm:text-xs text-white/80 font-medium">${l}</p>
                </div>`).join('')}
            </div>
          </div>
        </section>

        ${isDemo ? demoWalkthrough() : ''}

        ${attn.length ? `<section class="mb-8 space-y-3 animate-fade-up">${sectionTitle('Needs your attention', '')}${attn.join('')}</section>` : ''}

        <section class="mb-10">
          ${sectionTitle(`Open requests <span class="text-slate-400 font-semibold">${reqs.length}</span>`, 'Nonprofits and students who could use a hand right now.', `<a href="#request" class="btn btn-ghost btn-sm">+ New request</a>`)}
          <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            ${reqs.length ? reqs.map(requestCard).join('') : empty('No open requests right now. Post one and see the matching engine work.', `<a href="#request" class="btn btn-primary btn-sm">Post a request</a>`)}
          </div>
        </section>

        <section>
          ${sectionTitle(`Skills on offer <span class="text-slate-400 font-semibold">${gifts.length}</span>`, 'Student volunteers (13+) ready to donate 15 to 60 minutes.')}
          <div class="flex gap-2 overflow-x-auto pb-2 mb-3 -mx-4 px-4 sm:mx-0 sm:px-0 sm:flex-wrap">
            ${['All', ...CATEGORIES].map(c => `<button data-action="gift-cat" data-cat="${esc(c)}" class="shrink-0 px-3.5 py-1.5 rounded-full text-xs font-semibold border transition cursor-pointer ${ui.giftCat === c ? 'bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-slate-900 dark:border-white' : 'bg-white/70 dark:bg-white/5 border-slate-200 dark:border-white/10 hover:border-orange-300'}">${c === 'All' ? 'All' : CATEGORY_META[c].icon + ' ' + c} <span class="opacity-60">${c === 'All' ? gifts.length : counts[c]}</span></button>`).join('')}
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            ${shown.length ? shown.map(g => giftCard(g)).join('') : empty('No skills in this category yet.', `<a href="#offer/${encodeURIComponent(ui.giftCat)}" class="btn btn-primary btn-sm">Be the first to offer one</a>`)}
          </div>
        </section>`;
      view.querySelectorAll('[data-count]').forEach(el => SG.countUp(el, el.dataset.count));
    }

    function demoWalkthrough() {
      const step = (n, title, body, action) => `
        <li class="flex gap-3">
          <span class="w-7 h-7 shrink-0 rounded-full brand-grad text-white text-xs font-bold flex items-center justify-center">${n}</span>
          <div class="flex-1"><p class="text-sm font-bold">${title}</p><p class="text-xs text-slate-500 dark:text-slate-400">${body}</p>${action ? `<div class="mt-1.5">${action}</div>` : ''}</div>
        </li>`;
      const r1 = D().requests.find(r => r.status === 'open' && store.canManageRequest(r));
      return `<section class="card p-5 sm:p-6 mb-8 animate-fade-up">
        <div class="flex items-center justify-between gap-3 mb-4">
          <div><p class="text-xs font-bold uppercase tracking-wider gradient-text">60-second judge walkthrough</p>
          <h2 class="text-lg font-extrabold">Request → smart match → thank → impact</h2></div>
        </div>
        <ol class="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          ${step(1, 'Be the nonprofit', 'Switch to the Riverdale shelter role.', me().id !== 'demo-riverdale' ? `<button data-action="role" data-id="demo-riverdale" class="btn btn-ghost btn-sm">Switch role</button>` : `<span class="chip chip-green">${icon('check', 'w-3 h-3')} Done</span>`)}
          ${step(2, 'Find matches', 'Run the scoring engine on an open request.', r1 ? `<a href="#match/${r1.id}" class="btn btn-ghost btn-sm">Open matches</a>` : '')}
          ${step(3, 'Accept & thank', 'Pick the best fit, then mark it done with a note.', '')}
          ${step(4, 'See the impact', 'Switch to Maya to see her certificate.', `<button data-action="role-go" data-id="demo-maya" data-route="me" class="btn btn-ghost btn-sm">View as Maya</button>`)}
        </ol>
      </section>`;
    }

    function blockedUnder13() {
      return `<div class="max-w-xl mx-auto card p-8 text-center animate-fade-up">
        <div class="w-14 h-14 mx-auto rounded-2xl bg-rose-100 dark:bg-rose-500/15 text-rose-600 flex items-center justify-center mb-4">${icon('shield', 'w-7 h-7')}</div>
        <h1 class="text-2xl font-extrabold mb-2">${me().age ? 'SkillGift is for ages 13+' : 'Finish your profile first'}</h1>
        <p class="text-sm text-slate-600 dark:text-slate-300 mb-5">${me().age ? 'For online safety, people under 13 can\'t offer skill gifts. You can still read the Wall of Thanks.' : 'We need your age (13+) before you can offer a skill. It only takes a second.'}</p>
        <div class="flex justify-center gap-2">
          ${me().age ? `<a href="#wall" class="btn btn-ghost">See the Wall of Thanks</a>` : `<button data-action="edit-profile" class="btn btn-primary">Complete profile</button>`}
          ${isDemo ? `<button data-action="role" data-id="demo-maya" class="btn btn-primary">Switch to Maya (16)</button>` : ''}
        </div>
      </div>`;
    }

    function safetyNote() {
      return `<div class="flex items-start gap-3 rounded-2xl border border-amber-200 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-500/10 p-4 text-sm text-amber-900 dark:text-amber-200 mb-5">
        ${icon('shield', 'w-5 h-5 shrink-0 mt-0.5')}<p>Keep it safe: never share phone numbers, emails or social handles. All matching stays inside SkillGift.</p></div>`;
    }
    function catPicker(name, selected) {
      return `<div class="grid grid-cols-2 sm:grid-cols-3 gap-2">${CATEGORIES.map(c => `
        <label class="cursor-pointer">
          <input type="radio" name="${name}" value="${esc(c)}" class="peer sr-only" ${c === selected ? 'checked' : ''} required>
          <span class="flex items-center gap-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 px-3 py-2.5 text-sm font-semibold transition peer-checked:border-orange-400 peer-checked:bg-orange-50 peer-checked:text-orange-700 dark:peer-checked:bg-orange-500/10 dark:peer-checked:text-orange-300 peer-focus-visible:ring-2 peer-focus-visible:ring-orange-500">
            <span>${CATEGORY_META[c].icon}</span>${esc(c)}</span>
        </label>`).join('')}</div>`;
    }
    function minutePicker(name) {
      return `<div class="grid grid-cols-3 gap-2">${MINUTE_OPTIONS.map(m => `
        <label class="cursor-pointer"><input type="radio" name="${name}" value="${m}" class="peer sr-only" ${m === 30 ? 'checked' : ''}>
        <span class="block text-center rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 px-3 py-2.5 text-sm font-semibold transition peer-checked:border-orange-400 peer-checked:bg-orange-50 peer-checked:text-orange-700 dark:peer-checked:bg-orange-500/10 dark:peer-checked:text-orange-300">${m} min</span></label>`).join('')}</div>`;
    }

    function renderOffer() {
      if (isUnder13()) { view.innerHTML = blockedUnder13(); return; }
      const preCat = CATEGORIES.includes(route.arg) ? route.arg : 'Design';
      view.innerHTML = `
        <div class="max-w-2xl mx-auto animate-fade-up">
          <div class="flex items-start justify-between gap-3 mb-2">
            <div><p class="text-xs font-bold uppercase tracking-wider gradient-text">Give</p><h1 class="text-3xl font-extrabold">Offer a skill gift</h1></div>
            <button data-action="autofill-offer" type="button" class="btn btn-ghost btn-sm">${icon('spark', 'w-3.5 h-3.5')} Sample</button>
          </div>
          <p class="text-sm text-slate-600 dark:text-slate-400 mb-5">Share 15 to 60 minutes of something you enjoy. Nonprofits find you through the matching engine.</p>
          ${safetyNote()}
          <form id="offer-form" class="card p-6 space-y-5">
            <div class="flex items-center gap-3 rounded-xl bg-slate-50 dark:bg-white/5 p-3">
              ${avatar(me().name)}
              <div class="text-sm"><p class="font-bold">${esc(me().name)}</p><p class="text-xs text-slate-500 dark:text-slate-400">Posting as you · age ${esc(me().age)}</p></div>
            </div>
            <div><span class="label">Skill category</span>${catPicker('category', preCat)}</div>
            <div><span class="label">Time you can give</span>${minutePicker('minutes')}</div>
            <div><label class="label" for="offer-desc">What can you help with?</label>
              <textarea id="offer-desc" name="description" rows="3" required maxlength="240" class="input" placeholder="e.g. I can design an adoption flyer or social graphic for a local shelter."></textarea></div>
            <button type="submit" class="btn btn-primary btn-lg w-full">${icon('gift', 'w-5 h-5')} Publish my skill gift</button>
          </form>
        </div>`;
    }

    function renderRequest() {
      const defaultName = me().orgName || (me().role === 'organization' ? me().name : '');
      view.innerHTML = `
        <div class="max-w-2xl mx-auto animate-fade-up">
          <div class="flex items-start justify-between gap-3 mb-2">
            <div><p class="text-xs font-bold uppercase tracking-wider gradient-text">Ask</p><h1 class="text-3xl font-extrabold">Request help</h1></div>
            <button data-action="autofill-request" type="button" class="btn btn-ghost btn-sm">${icon('spark', 'w-3.5 h-3.5')} Sample</button>
          </div>
          <p class="text-sm text-slate-600 dark:text-slate-400 mb-5">Describe one small task. You'll see your top 3 volunteer matches instantly.</p>
          ${safetyNote()}
          <form id="request-form" class="card p-6 space-y-5">
            <div><label class="label" for="req-name">Organization or your name</label>
              <input id="req-name" name="requesterName" required maxlength="60" class="input" value="${esc(defaultName || me().name)}" placeholder="e.g. Riverdale Animal Shelter"></div>
            <label class="flex items-start gap-3 rounded-xl border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50/70 dark:bg-emerald-500/10 p-3.5 cursor-pointer">
              <input id="req-np" name="isNonprofit" type="checkbox" class="mt-0.5 w-4 h-4 accent-emerald-600" ${me().role === 'organization' ? (me().isNonprofit ? 'checked' : '') : 'checked'}>
              <span><span class="text-sm font-semibold text-emerald-900 dark:text-emerald-200">This is for a nonprofit or community group</span>
              <span class="block text-xs text-emerald-700 dark:text-emerald-400">Adds a Nonprofit badge to your request and thank-you card.</span></span>
            </label>
            <div><span class="label">What kind of help?</span>${catPicker('category', 'Design')}</div>
            <div><span class="label">How long should it take?</span>${minutePicker('minutes')}</div>
            <div><label class="label" for="req-desc">What do you need?</label>
              <textarea id="req-desc" name="description" rows="3" required maxlength="240" class="input" placeholder="e.g. We need a bright adoption flyer for our weekend shelter event."></textarea>
              <div class="flex flex-wrap items-center gap-2 mt-2">
                <button type="button" data-action="ai-polish" class="btn btn-sm border border-violet-200 dark:border-violet-500/30 bg-violet-50 dark:bg-violet-500/10 text-violet-700 dark:text-violet-300 hover:bg-violet-100">✨ AI: pick category & tidy up</button>
                <span id="ai-cat-hint" class="text-xs text-slate-500 dark:text-slate-400"></span>
              </div></div>
            <button type="submit" class="btn btn-primary btn-lg w-full">${icon('bolt', 'w-5 h-5')} Post & find my top 3 matches</button>
          </form>
        </div>`;
    }

    let matchToken = 0;
    function matchCard(r, m, i, canManage) {
      return `
          <article class="card p-5 sm:p-6 ${i === 0 ? 'ring-2 ring-orange-400 shadow-glow' : ''} animate-fade-up" style="animation-delay:${i * 90}ms">
            <div class="flex flex-col sm:flex-row gap-5">
              <div class="flex sm:flex-col items-center gap-3 sm:w-28 shrink-0">
                <div class="score-ring w-20 h-20 rounded-full p-1.5" style="--p:${m.score}">
                  <div class="w-full h-full rounded-full bg-white dark:bg-ink flex flex-col items-center justify-center">
                    <span class="text-xl font-display font-extrabold">${m.score}</span><span class="text-[10px] font-semibold text-slate-400 -mt-1">% match</span>
                  </div>
                </div>
                ${i === 0 ? `<span class="chip brand-grad text-white">★ Best fit</span>` : `<span class="chip chip-slate">#${i + 1}</span>`}
              </div>
              <div class="flex-1 min-w-0 space-y-3">
                <div class="flex items-center gap-3">${avatar(m.gift.giverName, 'w-10 h-10 text-sm')}
                  <div><h3 class="font-bold">${esc(m.gift.giverName)}</h3><p class="text-xs text-slate-500 dark:text-slate-400">Age ${esc(m.gift.age)} · ${esc(m.gift.category)} · ${m.gift.minutes} min${m.similarity != null ? ` · semantic similarity ${m.similarity.toFixed(2)}` : ''}</p></div></div>
                <p class="text-sm text-slate-700 dark:text-slate-300">${esc(m.gift.description)}</p>
                <div data-explain="${i}" class="text-xs font-medium text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-500/10 rounded-lg px-3 py-2">💡 ${esc(m.reason)}</div>
                <div class="grid grid-cols-${m.breakdown.length} gap-2 sm:gap-3">
                  ${m.breakdown.map(b => `
                    <div><div class="flex justify-between gap-1 text-[10px] sm:text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1"><span class="truncate">${esc(b.label)}</span><span>+${b.points}</span></div>
                    <div class="h-1.5 rounded-full bg-slate-100 dark:bg-white/10 overflow-hidden"><div class="h-full ${b.key === 'sem' ? 'bg-gradient-to-r from-violet-500 to-fuchsia-500' : 'brand-grad'} rounded-full" style="width:${Math.round(b.points / b.max * 100)}%"></div></div></div>`).join('')}
                </div>
              </div>
              <div class="sm:self-center">
                ${canManage ? `<button data-action="accept" data-req="${r.id}" data-gift="${m.gift.id}" data-score="${m.score}" data-reason="${esc(m.reason)}" class="btn ${i === 0 ? 'btn-primary' : 'btn-dark'} w-full sm:w-auto">${icon('check')} Accept</button>` : ''}
              </div>
            </div>
          </article>`;
    }

    function howItWorks(engine) {
      const ai = SG_AI.state;
      const step = (n, title, body, on) => `<li class="flex gap-3"><span class="w-6 h-6 shrink-0 rounded-full ${on ? 'brand-grad text-white' : 'bg-slate-200 dark:bg-white/10 text-slate-500'} text-[11px] font-bold flex items-center justify-center">${n}</span><div><p class="text-sm font-bold">${title}</p><p class="text-xs text-slate-500 dark:text-slate-400">${body}</p></div></li>`;
      return `<details class="card p-5 mt-6 group" ${engine === 'semantic' ? '' : ''}>
        <summary class="cursor-pointer list-none flex items-center justify-between gap-3">
          <span class="text-sm font-bold flex items-center gap-2">${icon('spark', 'w-4 h-4 text-fuchsia-500')} How the AI matching works</span>
          <span class="text-xs text-slate-400 group-open:rotate-180 transition">▼</span>
        </summary>
        <ol class="mt-4 space-y-3">
          ${step(1, 'Understand meaning', `The open-source <b>${esc(SG_AI.EMBED_MODEL.split('/').pop())}</b> model turns the request and every gift into 384-dimension embeddings, right in your browser. No data leaves the device.`, ai.embed === 'ready')}
          ${step(2, 'Hybrid score', 'Meaning similarity (45) + category fit (25) + keyword and synonym overlap (15) + time fit (10) + a fairness boost for volunteers who haven\'t been thanked yet (5).', engine === 'semantic')}
          ${step(3, 'Explain', ai.llm === 'ready' ? `An open-weight LLM (<b>${esc(ai.llmModel || '')}</b>) writes a one-line reason for each match. It sees only the request and gift text.` : 'An open-weight LLM writes a one-line reason for each match once the server key is set. Until then, the ranker explains itself.', ai.llm === 'ready')}
          ${step(4, 'Fallback', 'If the model can\'t load (offline venue wifi), a deterministic keyword + synonym engine takes over, so matching always works.', engine === 'keyword')}
        </ol>
      </details>`;
    }

    function renderMatch() {
      const r = request(route.arg);
      if (!r) {
        view.innerHTML = `<div class="max-w-xl mx-auto">${empty('That request could not be found. It may have been removed.', `<a href="#explore" class="btn btn-primary btn-sm">Back to Explore</a>`)}</div>`;
        return;
      }
      const canManage = store.canManageRequest(r);
      const activeMatch = D().matches.find(m => m.requestId === r.id && m.status === 'accepted');
      const meta = CATEGORY_META[r.category] || CATEGORY_META.Other;

      view.innerHTML = `
        <div class="max-w-3xl mx-auto">
          <a href="#explore" class="inline-flex items-center gap-1 text-sm font-semibold text-slate-500 hover:text-slate-900 dark:hover:text-white mb-4">← Explore</a>
          <div class="card p-5 sm:p-6 mb-6 flex items-start gap-4">
            <span class="w-12 h-12 shrink-0 rounded-2xl bg-gradient-to-br ${meta.grad} flex items-center justify-center text-2xl">${meta.icon}</span>
            <div class="min-w-0">
              <div class="flex flex-wrap gap-1.5 mb-1">${r.isNonprofit ? '<span class="chip chip-green">Nonprofit</span>' : ''}<span class="chip chip-orange">${esc(r.category)}</span><span class="chip chip-slate">${r.minutes} min</span>${statusChip(r.status)}</div>
              <h1 class="text-xl sm:text-2xl font-extrabold">Top matches for ${esc(r.requesterName)}</h1>
              <p class="text-sm text-slate-600 dark:text-slate-300 mt-1">“${esc(r.description)}”</p>
            </div>
          </div>
          ${!canManage && r.status === 'open' ? `<div class="rounded-2xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/5 p-3 text-sm mb-4">Only ${esc(r.requesterName)} can accept a match for this request. You're seeing a preview.</div>` : ''}
          <div id="engine-line" class="flex flex-wrap items-center gap-2 mb-3 text-xs"></div>
          <div id="match-results" class="space-y-4">
            ${r.status !== 'open' ? `<div class="card p-6 text-center"><p class="text-sm mb-3">This request is <strong>${esc(r.status)}</strong>.</p>
              ${activeMatch && store.canManageMatch(activeMatch) ? `<a href="#thank/${activeMatch.id}" class="btn btn-primary btn-sm">Mark done & say thanks</a>` : `<a href="#explore" class="btn btn-ghost btn-sm">Back to Explore</a>`}</div>`
            : `<div class="card p-6 flex items-center gap-3"><span class="w-5 h-5 border-2 border-fuchsia-500 border-t-transparent rounded-full animate-spin"></span><span class="text-sm font-semibold">Ranking volunteers…</span></div><div class="skeleton h-40"></div><div class="skeleton h-40"></div>`}
          </div>
          <div id="how-slot"></div>
        </div>`;
      if (r.status !== 'open') return;

      const token = ++matchToken;
      (async () => {
        // Give the on-device model a moment to finish loading the first time.
        if (SG_AI.state.embed === 'loading' || SG_AI.state.embed === 'idle') {
          SG_AI.loadModel();
          await Promise.race([SG_AI.loadModel(), new Promise(res => setTimeout(res, 6000))]);
        }
        const t0 = performance.now();
        const results = await SG_AI.rank(r, D().gifts, { excludeUserId: me().id, thanks: D().thanks });
        const ms = Math.round(performance.now() - t0);
        if (token !== matchToken || route.name !== 'match') return;
        const box = view.querySelector('#match-results');
        const engine = results[0] ? results[0].engine : (SG_AI.state.embed === 'ready' ? 'semantic' : 'keyword');
        view.querySelector('#engine-line').innerHTML = engine === 'semantic'
          ? `<span class="chip chip-violet">🧠 Semantic AI ranking</span><span class="chip chip-slate">${esc(SG_AI.MODEL_LABEL)}</span><span class="chip chip-slate">${D().gifts.filter(g => g.status === 'available').length} gifts scored in ${ms} ms</span>`
          : `<span class="chip chip-amber">Keyword engine</span><span class="text-slate-500">${SG_AI.state.embed === 'loading' ? 'AI model still loading. Refresh in a moment for semantic ranking.' : 'AI model unavailable, using the deterministic fallback.'}</span>`;
        view.querySelector('#how-slot').innerHTML = howItWorks(engine);
        if (!results.length) {
          box.innerHTML = empty('No volunteers are available right now. Check back soon, or offer a skill yourself.', `<a href="#offer" class="btn btn-primary btn-sm">Offer a skill</a>`);
          return;
        }
        box.innerHTML = results.map((m, i) => matchCard(r, m, i, canManage)).join('');

        const ex = await SG_AI.explainMatches(r, results);
        if (!ex || token !== matchToken || route.name !== 'match') return;
        ex.forEach((text, i) => {
          const el = view.querySelector(`[data-explain="${i}"]`);
          if (el && text) {
            el.className = 'text-xs font-medium text-violet-900 dark:text-violet-200 bg-violet-50 dark:bg-violet-500/10 rounded-lg px-3 py-2 animate-fade-up';
            el.innerHTML = `<span class="font-bold">✨ AI:</span> ${esc(text)}`;
            const btn = view.querySelector(`[data-action="accept"][data-gift="${results[i].gift.id}"]`);
            if (btn) btn.dataset.reason = text;
          }
        });
      })();
    }
    function renderThank() {
      const m = D().matches.find(x => x.id === route.arg);
      const g = m && gift(m.giftId), r = m && request(m.requestId);
      if (!m || !g || !r) {
        view.innerHTML = `<div class="max-w-xl mx-auto">${empty('No active match here. Accept a match first, then come back to say thanks.', `<a href="#explore" class="btn btn-primary btn-sm">Back to Explore</a>`)}</div>`;
        return;
      }
      if (m.status !== 'accepted' || !store.canManageMatch(m)) {
        view.innerHTML = `<div class="max-w-xl mx-auto">${empty(m.status === 'completed' ? 'This gift is complete and the thank-you is on the wall. 🎉' : 'Only the requester can complete this match.', `<a href="#wall" class="btn btn-primary btn-sm">See the Wall of Thanks</a>`)}</div>`;
        return;
      }
      const cat = g.category.toLowerCase();
      const presets = {
        'Nonprofit impact': `Huge thanks to ${g.giverName} for donating ${g.minutes} minutes of ${cat} help to ${r.requesterName}! Gifts like yours keep small teams moving.`,
        'Warm & heartfelt': `Thank you so much, ${g.giverName}! Your ${g.minutes} minutes of ${cat} help meant the world to us and made a real difference today.`,
        'Short & cheerful': `You rock, ${g.giverName}! Thanks for sharing your ${cat} skills. Fast, thoughtful and genuinely helpful!`
      };
      view.innerHTML = `
        <div class="max-w-2xl mx-auto animate-fade-up">
          <div class="flex items-start justify-between gap-3 mb-5">
            <div><p class="text-xs font-bold uppercase tracking-wider gradient-text">Close the loop</p><h1 class="text-3xl font-extrabold">Mark done & say thanks</h1></div>
            <button data-action="undo" data-id="${m.id}" class="btn btn-ghost btn-sm">${icon('undo', 'w-3.5 h-3.5')} Undo match</button>
          </div>
          <div class="card p-5 mb-5 flex items-center gap-4">
            ${avatar(g.giverName, 'w-12 h-12 text-sm')}
            <div class="text-2xl text-slate-300">→</div>
            ${avatar(r.requesterName, 'w-12 h-12 text-sm')}
            <div class="min-w-0 flex-1 ml-1">
              <p class="text-sm font-bold truncate">${esc(g.giverName)} helped ${esc(r.requesterName)}</p>
              <p class="text-xs text-slate-500 dark:text-slate-400 truncate">${esc(g.category)} · ${g.minutes} min · ${m.score}% match</p>
            </div>
          </div>
          <form id="thank-form" data-match="${m.id}" class="card p-6 space-y-4">
            <div><span class="label">Quick start</span>
              <div class="flex flex-wrap gap-2">${SG_AI.state.llm === 'ready' ? `<button type="button" data-action="ai-thanks" data-match="${m.id}" class="btn btn-sm border border-violet-200 dark:border-violet-500/30 bg-violet-50 dark:bg-violet-500/10 text-violet-700 dark:text-violet-300">✨ Write it with AI</button>` : ''}${Object.keys(presets).map(k => `<button type="button" data-action="preset" data-text="${esc(presets[k])}" class="btn btn-ghost btn-sm">${esc(k)}</button>`).join('')}</div></div>
            <div><label class="label" for="thank-note">Your thank-you note</label>
              <textarea id="thank-note" name="note" rows="4" required maxlength="300" class="input">${esc(presets['Nonprofit impact'])}</textarea></div>
            <button type="submit" class="btn btn-primary btn-lg w-full">${icon('heart', 'w-5 h-5')} Complete & post to the Wall of Thanks</button>
          </form>
        </div>`;
    }

    function renderWall() {
      let cards = D().thanks;
      if (ui.wallCat !== 'All') cards = cards.filter(c => c.skill === ui.wallCat);
      if (ui.wallNonprofit) cards = cards.filter(c => c.isNonprofit);
      const stats = SG.impactStats(D().thanks);
      view.innerHTML = `
        <section class="text-center max-w-2xl mx-auto mb-8 animate-fade-up">
          <p class="text-xs font-bold uppercase tracking-wider gradient-text mb-1">Wall of Thanks</p>
          <h1 class="text-3xl sm:text-4xl font-extrabold mb-2">Real gratitude, real impact</h1>
          <p class="text-slate-600 dark:text-slate-400">${stats.gifts} gifts · ${stats.hours} hours donated · ${stats.nonprofits} nonprofits helped</p>
        </section>
        <div class="flex flex-wrap items-center justify-center gap-2 mb-6">
          ${['All', ...CATEGORIES].map(c => `<button data-action="wall-cat" data-cat="${esc(c)}" class="px-3.5 py-1.5 rounded-full text-xs font-semibold border transition cursor-pointer ${ui.wallCat === c ? 'bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-slate-900' : 'bg-white/70 dark:bg-white/5 border-slate-200 dark:border-white/10'}">${c === 'All' ? 'All' : CATEGORY_META[c].icon + ' ' + c}</button>`).join('')}
          <label class="flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-semibold border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/10 cursor-pointer">
            <input type="checkbox" data-action="wall-np" class="accent-emerald-600" ${ui.wallNonprofit ? 'checked' : ''}> Nonprofits only</label>
        </div>
        ${cards.length ? `<div class="columns-1 md:columns-2 lg:columns-3 gap-4">${cards.map(thanksCard).join('')}</div>` : `<div class="grid">${empty('No thank-you notes match this filter yet.')}</div>`}`;
    }

    function renderMe() {
      const u = me();
      const mine = myThanks();
      const stats = SG.impactStats(mine);
      const gifts = myGifts();
      const reqs = myRequests();
      const attn = attentionCards();
      const catCounts = CATEGORIES.map(c => [c, mine.filter(t => t.skill === c).length]).filter(([, n]) => n);

      view.innerHTML = `
        <section class="card p-6 sm:p-8 mb-6 relative overflow-hidden animate-fade-up">
          <div class="blob w-64 h-64 bg-orange-300 -top-24 -right-16"></div>
          <div class="relative flex flex-col sm:flex-row sm:items-center gap-5">
            ${avatar(u.name, 'w-20 h-20 text-2xl')}
            <div class="flex-1 min-w-0">
              <div class="flex flex-wrap gap-1.5 mb-1">
                <span class="chip ${u.role === 'organization' ? 'chip-green' : 'chip-orange'}">${u.role === 'organization' ? 'Organization' : 'Volunteer'}</span>
                ${u.isNonprofit ? '<span class="chip chip-green">Nonprofit</span>' : ''}
                ${u.age ? `<span class="chip chip-slate">Age ${esc(u.age)}</span>` : '<span class="chip chip-rose">Age missing</span>'}
                ${isDemo ? '<span class="chip chip-violet">Demo role</span>' : ''}
              </div>
              <h1 class="text-2xl sm:text-3xl font-extrabold truncate">${esc(u.name)}</h1>
              <p class="text-sm text-slate-500 dark:text-slate-400 truncate">${isDemo ? esc(u.hint || '') : esc(u.email || '')}</p>
            </div>
            <div class="flex flex-wrap gap-2">
              ${isDemo ? '' : `<button data-action="edit-profile" class="btn btn-ghost btn-sm">Edit profile</button><button data-action="sign-out" class="btn btn-ghost btn-sm text-rose-600 dark:text-rose-400">${icon('logout', 'w-3.5 h-3.5')} Sign out</button>`}
            </div>
          </div>
          <div class="relative grid grid-cols-3 gap-3 mt-6">
            ${[[stats.gifts, 'Gifts completed'], [stats.hours, 'Hours donated'], [stats.nonprofits, 'Nonprofits helped']].map(([v, l]) => `
              <div class="rounded-2xl bg-slate-50 dark:bg-white/5 p-4 text-center"><p class="text-2xl sm:text-3xl font-display font-extrabold gradient-text" data-count="${v}">${v}</p><p class="text-xs text-slate-500 dark:text-slate-400 font-medium">${l}</p></div>`).join('')}
          </div>
        </section>

        ${attn.length ? `<section class="mb-8 space-y-3">${sectionTitle('Needs your attention', '')}${attn.join('')}</section>` : ''}

        <div class="grid lg:grid-cols-2 gap-8 mb-10">
          <section>
            ${sectionTitle(`My skill gifts <span class="text-slate-400 font-semibold">${gifts.length}</span>`, '', `<a href="#offer" class="btn btn-ghost btn-sm">+ Offer</a>`)}
            <div class="space-y-3">${gifts.length ? gifts.map(g => giftCard(g, { showStatus: true, manage: true })).join('') : empty(isUnder13() ? 'Offering gifts unlocks at age 13.' : 'You haven\'t offered a skill yet.', isUnder13() ? '' : `<a href="#offer" class="btn btn-primary btn-sm">Offer your first skill</a>`)}</div>
          </section>
          <section>
            ${sectionTitle(`My requests <span class="text-slate-400 font-semibold">${reqs.length}</span>`, '', `<a href="#request" class="btn btn-ghost btn-sm">+ Request</a>`)}
            <div class="space-y-3">${reqs.length ? reqs.map(r => {
              const am = D().matches.find(m => m.requestId === r.id && m.status === 'accepted');
              return `<article class="card p-4 flex flex-col gap-2">
                <div class="flex items-center gap-2 flex-wrap">${categoryChip(r.category)}${statusChip(r.status)}<span class="text-xs text-slate-400 ml-auto">${timeAgo(r.createdAt)}</span></div>
                <p class="text-sm">${esc(r.description)}</p>
                <div class="flex justify-end gap-2">
                  ${r.status === 'open' ? `<button data-action="del-req" data-id="${r.id}" class="btn btn-sm btn-danger-soft">${icon('trash', 'w-3.5 h-3.5')} Remove</button><a href="#match/${r.id}" class="btn btn-primary btn-sm">Find matches</a>` : ''}
                  ${am ? `<a href="#thank/${am.id}" class="btn btn-primary btn-sm">Mark done & thank</a>` : ''}
                </div></article>`;
            }).join('') : empty('No requests yet. Need a hand with something small?', `<a href="#request" class="btn btn-primary btn-sm">Post a request</a>`)}</div>
          </section>
        </div>

        <section class="mb-10">
          ${sectionTitle('Thank-you notes for you', mine.length ? '' : 'Complete a skill gift and the note will show up here.')}
          ${mine.length ? `<div class="columns-1 md:columns-2 gap-4">${mine.map(thanksCard).join('')}</div>` : ''}
        </section>

        <section>
          ${sectionTitle('Certificate of Kindness', 'Print it or save it as a PDF for your volunteer hours.', `<div class="flex gap-2"><button data-action="copy-impact" class="btn btn-ghost btn-sm">${icon('copy', 'w-3.5 h-3.5')} Copy summary</button><button data-action="print" class="btn btn-primary btn-sm">${icon('print', 'w-3.5 h-3.5')} Print / PDF</button></div>`)}
          <div id="certificate-printable" class="relative rounded-3xl p-[3px] brand-grad shadow-glow">
            <div class="rounded-[22px] bg-white dark:bg-ink p-8 sm:p-12 text-center">
              <p class="text-xs font-bold uppercase tracking-[.25em] gradient-text mb-3">SkillGift · Certificate of Kindness</p>
              <p class="text-sm text-slate-500 dark:text-slate-400 mb-3">This certifies that</p>
              <p class="text-3xl sm:text-4xl font-display font-extrabold mb-4">${esc(u.name)}</p>
              <p class="text-slate-700 dark:text-slate-300 max-w-lg mx-auto mb-6">generously donated <strong>${stats.hours} hours</strong> across <strong>${stats.gifts} skill gift${stats.gifts === 1 ? '' : 's'}</strong>, supporting <strong>${stats.nonprofits} nonprofit${stats.nonprofits === 1 ? '' : 's'}</strong>${catCounts.length ? ` in ${catCounts.map(([c]) => esc(c.toLowerCase())).join(', ')}` : ''}.</p>
              <p class="inline-block chip chip-orange !px-4 !py-1.5">“Don't just say thanks, give something back.”</p>
              <p class="text-[11px] text-slate-400 mt-6">Issued ${new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}</p>
            </div>
          </div>
        </section>`;
      view.querySelectorAll('[data-count]').forEach(el => SG.countUp(el, el.dataset.count));
    }

    // ------------------------------------------------------------------ profile modal (live)
    function openProfileModal(required) {
      const u = me();
      const root = mount.querySelector('#modal-root');
      root.innerHTML = `
        <div class="fixed inset-0 z-[70] bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <form id="profile-form" class="card w-full max-w-md p-6 space-y-4 shadow-2xl animate-fade-up !bg-white dark:!bg-slate-900">
            <div class="flex items-start justify-between gap-3">
              <div><h2 class="text-xl font-extrabold">${required ? 'Finish your profile' : 'Edit profile'}</h2>
              <p class="text-sm text-slate-500 dark:text-slate-400">${required ? 'One quick step so we can keep SkillGift safe (13+).' : 'This is how you appear to others.'}</p></div>
              ${required ? '' : `<button type="button" data-action="close-modal" class="text-slate-400 hover:text-slate-700 text-2xl leading-none cursor-pointer">×</button>`}
            </div>
            <div id="profile-error" class="hidden rounded-xl bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-300 text-sm p-3"></div>
            <div><label class="label" for="pf-name">Display name</label><input id="pf-name" name="name" required maxlength="40" class="input" value="${esc(u.name)}"></div>
            <div class="grid grid-cols-2 gap-3">
              <div><label class="label" for="pf-age">Age</label><input id="pf-age" name="age" type="number" min="1" max="120" required class="input" value="${esc(u.age || '')}"></div>
              <div><label class="label" for="pf-role">I am a…</label><select id="pf-role" name="role" class="input"><option value="volunteer" ${u.role !== 'organization' ? 'selected' : ''}>Volunteer</option><option value="organization" ${u.role === 'organization' ? 'selected' : ''}>Organization</option></select></div>
            </div>
            <div id="pf-org-wrap" class="${u.role === 'organization' ? '' : 'hidden'} space-y-3">
              <div><label class="label" for="pf-org">Organization name</label><input id="pf-org" name="orgName" maxlength="60" class="input" value="${esc(u.orgName)}"></div>
              <label class="flex items-center gap-2 text-sm"><input type="checkbox" name="isNonprofit" class="accent-emerald-600 w-4 h-4" ${u.isNonprofit ? 'checked' : ''}> We are a nonprofit</label>
            </div>
            <button type="submit" class="btn btn-primary w-full">Save</button>
          </form>
        </div>`;
      root.querySelector('#pf-role').addEventListener('change', e => root.querySelector('#pf-org-wrap').classList.toggle('hidden', e.target.value !== 'organization'));
    }
    function closeModal() { mount.querySelector('#modal-root').innerHTML = ''; }

    // ------------------------------------------------------------------ router
    function parseHash() {
      const raw = decodeURIComponent((location.hash || '#explore').slice(1));
      const [name, ...rest] = raw.split('/');
      const valid = ['explore', 'offer', 'request', 'match', 'thank', 'wall', 'me'];
      return { name: valid.includes(name) ? name : 'explore', arg: rest.join('/') || null };
    }
    function render() {
      renderStatus();
      renderUserSlot();
      renderDemoBar();
      setActiveNav();
      if (!isDemo && store.status === 'connecting') { view.innerHTML = loadingSkeleton(); return; }
      if (!isDemo && store.status === 'error' && !D().gifts.length) {
        view.innerHTML = `<div class="max-w-xl mx-auto card p-8 text-center"><h1 class="text-xl font-extrabold mb-2">Can't load SkillGift data</h1>
          <p class="text-sm text-slate-500 dark:text-slate-400 mb-4">${esc(store.lastError || '')}</p><button data-action="retry" class="btn btn-primary">Try again</button></div>`;
        return;
      }
      ({ explore: renderExplore, offer: renderOffer, request: renderRequest, match: renderMatch, thank: renderThank, wall: renderWall, me: renderMe })[route.name]();
    }
    function go(hash) { if (location.hash === hash) { route = parseHash(); render(); } else location.hash = hash; }

    window.addEventListener('hashchange', () => { route = parseHash(); render(); window.scrollTo({ top: 0, behavior: 'smooth' }); });

    store.onChange(() => {
      // Don't wipe a form the person is typing in when live data arrives.
      const typing = ['offer', 'request', 'thank'].includes(route.name) && view.querySelector('form');
      if (typing) { renderStatus(); renderDemoBar(); renderUserSlot(); return; }
      render();
    });

    // ------------------------------------------------------------------ events
    async function withBusy(btn, fn) {
      if (ui.busy) return;
      ui.busy = true;
      const old = btn ? btn.innerHTML : null;
      if (btn) { btn.disabled = true; btn.innerHTML = '<span class="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin"></span> Working…'; }
      try { await fn(); }
      catch (e) { SG.toast(SG.friendlyError(e), 'error'); if (btn && btn.isConnected) { btn.disabled = false; btn.innerHTML = old; } }
      finally { ui.busy = false; }
    }

    mount.addEventListener('click', async e => {
      const menu = mount.querySelector('#user-menu');
      const a = e.target.closest('[data-action]');
      if (menu && !e.target.closest('#user-slot')) menu.classList.add('hidden');
      if (!a) return;
      const act = a.dataset.action;
      if (act === 'wall-np') return; // handled by change
      if (a.tagName === 'BUTTON' && a.type !== 'submit') e.preventDefault();

      if (act === 'toggle-menu') { menu.classList.toggle('hidden'); return; }
      if (act === 'retry') { store.status = 'connecting'; render(); store.refresh(); return; }
      if (act === 'role') { store.switchRole(a.dataset.id); SG.toast(`You're now ${store.me.name}`); return; }
      if (act === 'role-go') { store.switchRole(a.dataset.id); go('#' + a.dataset.route); return; }
      if (act === 'reset-demo') { store.reset(); SG.toast('Demo data reset'); go('#explore'); return; }
      if (act === 'gift-cat') { ui.giftCat = a.dataset.cat; render(); return; }
      if (act === 'wall-cat') { ui.wallCat = a.dataset.cat; render(); return; }
      if (act === 'edit-profile') { if (menu) menu.classList.add('hidden'); openProfileModal(false); return; }
      if (act === 'close-modal') { closeModal(); return; }
      if (act === 'print') { window.print(); return; }
      if (act === 'copy-impact') {
        const s = SG.impactStats(myThanks());
        SG.copyText(`${me().name} donated ${s.hours} hours across ${s.gifts} skill gifts on SkillGift, helping ${s.nonprofits} nonprofit(s)!`);
        return;
      }
      if (act === 'ai-polish') {
        const ta = view.querySelector('#req-desc');
        if (!ta.value.trim()) { SG.toast('Describe what you need first, in your own words.'); ta.focus(); return; }
        await withBusy(a, async () => {
          const out = await SG_AI.polishRequest(ta.value);
          if (!out || !out.category) { SG.toast('Couldn\'t work out a category. Pick one below.'); return; }
          view.querySelector(`input[name=category][value="${out.category}"]`).checked = true;
          if (out.minutes) { const mi = view.querySelector(`input[name=minutes][value="${out.minutes}"]`); if (mi) mi.checked = true; }
          if (out.description) ta.value = out.description;
          view.querySelector('#ai-cat-hint').innerHTML = `<span class="chip chip-violet">${out.source === 'llm' ? '✨ ' + esc(SG_AI.state.llmModel || 'LLM') : '🧠 embeddings'}</span> set category to <b>${esc(out.category)}</b>${out.description ? ' and tidied the text' : ''}`;
          SG.toast('AI filled it in. Check and post!', 'success');
        });
        a.disabled = false; a.innerHTML = '✨ AI: pick category & tidy up';
        return;
      }
      if (act === 'apply-cat') {
        const inp = view.querySelector(`input[name=category][value="${a.dataset.cat}"]`);
        if (inp) inp.checked = true;
        view.querySelector('#ai-cat-hint').innerHTML = `<span class="chip chip-green">✓ ${esc(a.dataset.cat)}</span>`;
        return;
      }
      if (act === 'ai-thanks') {
        const m = D().matches.find(x => x.id === a.dataset.match);
        const g = m && gift(m.giftId), r = m && request(m.requestId);
        if (!g || !r) return;
        await withBusy(a, async () => {
          const note = await SG_AI.draftThanks(g, r);
          if (!note) { SG.toast('AI is busy. Use a quick-start option instead.'); return; }
          view.querySelector('#thank-note').value = note;
        });
        if (a.isConnected) { a.disabled = false; a.innerHTML = '✨ Write it with AI'; }
        return;
      }
      if (act === 'preset') { view.querySelector('#thank-note').value = a.dataset.text; return; }
      if (act === 'autofill-offer') {
        view.querySelector('input[name=category][value="Design"]').checked = true;
        view.querySelector('#offer-desc').value = 'I can design a colorful animal shelter adoption flyer or event poster in 30 minutes.';
        return;
      }
      if (act === 'autofill-request') {
        view.querySelector('#req-name').value = me().orgName || 'Westside Community Food Pantry';
        view.querySelector('#req-np').checked = true;
        view.querySelector('input[name=category][value="Translation"]').checked = true;
        view.querySelector('#req-desc').value = 'Need Spanish translation for our Thanksgiving food pantry hours sign and welcome flyer.';
        return;
      }
      if (act === 'sign-out') {
        await withBusy(null, async () => { await onSignOut(); });
        return;
      }
      if (act === 'accept') {
        await withBusy(a, async () => {
          const m = await store.acceptMatch(a.dataset.req, a.dataset.gift, Number(a.dataset.score), a.dataset.reason);
          SG.toast('Match accepted! Mark it done when the help is delivered.', 'success');
          go('#thank/' + m.id);
        });
        return;
      }
      if (act === 'undo') {
        await withBusy(a, async () => {
          const m = D().matches.find(x => x.id === a.dataset.id);
          await store.undoMatch(a.dataset.id);
          SG.toast('Match undone. Pick another volunteer.');
          go('#match/' + (m ? m.requestId : ''));
        });
        return;
      }
      if (act === 'del-gift') { await withBusy(a, async () => { await store.deleteGift(a.dataset.id); SG.toast('Gift removed'); }); return; }
      if (act === 'del-req') { await withBusy(a, async () => { await store.deleteRequest(a.dataset.id); SG.toast('Request removed'); }); return; }
    });

    let hintTimer = null;
    mount.addEventListener('input', e => {
      if (e.target.id !== 'req-desc') return;
      clearTimeout(hintTimer);
      hintTimer = setTimeout(async () => {
        const hint = view.querySelector('#ai-cat-hint');
        if (!hint) return;
        const s = await SG_AI.suggestCategory(e.target.value);
        if (!s || !hint.isConnected) { if (hint.isConnected) hint.innerHTML = ''; return; }
        const checked = view.querySelector('input[name=category]:checked');
        if (checked && checked.value === s.category) { hint.innerHTML = `<span class="chip chip-green">🧠 ${esc(s.category)} looks right</span>`; return; }
        hint.innerHTML = `🧠 Sounds like <b>${esc(s.category)}</b> <button type="button" data-action="apply-cat" data-cat="${esc(s.category)}" class="underline font-semibold text-violet-600 dark:text-violet-300 cursor-pointer">use it</button>`;
      }, 450);
    });

    mount.addEventListener('change', e => {
      if (e.target.matches('[data-action="wall-np"]')) { ui.wallNonprofit = e.target.checked; render(); }
    });

    mount.addEventListener('submit', async e => {
      const f = e.target;
      e.preventDefault();
      const btn = f.querySelector('[type=submit]');
      const fd = new FormData(f);
      if (f.id === 'offer-form') {
        await withBusy(btn, async () => {
          await store.addGift({ category: fd.get('category'), description: String(fd.get('description')).trim(), minutes: Number(fd.get('minutes')) });
          SG.toast('Your skill gift is live! 🎁', 'success');
          go('#me');
        });
      } else if (f.id === 'request-form') {
        await withBusy(btn, async () => {
          const r = await store.addRequest({ requesterName: String(fd.get('requesterName')).trim(), isNonprofit: !!fd.get('isNonprofit'), category: fd.get('category'), description: String(fd.get('description')).trim(), minutes: Number(fd.get('minutes')) });
          go('#match/' + r.id);
        });
      } else if (f.id === 'thank-form') {
        await withBusy(btn, async () => {
          await store.completeMatch(f.dataset.match, String(fd.get('note')).trim());
          SG.confetti();
          SG.toast('Thank-you posted! Impact updated.', 'success');
          go('#wall');
        });
      } else if (f.id === 'profile-form') {
        const err = f.querySelector('#profile-error');
        const age = Number(fd.get('age'));
        if (!age || age < SG.CONFIG.MIN_AGE) {
          err.textContent = 'SkillGift is only for people aged 13 or older.';
          err.classList.remove('hidden');
          return;
        }
        await withBusy(btn, async () => {
          await store.saveProfile({ name: String(fd.get('name')).trim(), age, role: fd.get('role'), orgName: String(fd.get('orgName') || '').trim(), isNonprofit: !!fd.get('isNonprofit') });
          closeModal();
          SG.toast('Profile saved', 'success');
          render();
        });
      }
    });

    route = parseHash();
    render();
    return { render, openProfileModal, go };
  }

  window.SGViews = { createApp };
})();
