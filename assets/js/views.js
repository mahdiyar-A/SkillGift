/* SkillGift app screens. Shared by the real app (live store) and the demo (demo store). */
(function () {
  'use strict';
  const { esc, icon } = SG;

  const NAV = {
    volunteer: [
      { route: 'browse', label: 'Find work', icon: 'home' },
      { route: 'mine', label: 'My jobs', icon: 'hand' },
      { route: 'leaders', label: 'Leaderboard', icon: 'bolt' },
      { route: 'me', label: 'Profile', icon: 'user' }
    ],
    organization: [
      { route: 'mine', label: 'My posts', icon: 'home' },
      { route: 'people', label: 'Find volunteers', icon: 'hand' },
      { route: 'leaders', label: 'Leaderboard', icon: 'bolt' },
      { route: 'me', label: 'Profile', icon: 'user' }
    ]
  };

  function createApp({ store, mount, onSignOut }) {
    const isDemo = store.mode === 'demo';
    const ui = { skill: '', location: '', province: '', q: '', mySkills: false, board: 'volunteers', draft: null };
    let route = { name: '', args: [] };

    const D = () => store.data();
    const me = () => store.me || { id: null, role: 'volunteer', name: 'You', skills: [], location: '' };
    const isOrg = () => me().role === 'organization';
    const profile = id => D().profiles.find(p => p.id === id);
    const opp = id => D().opportunities.find(o => o.id === id);
    const av = (p, size) => SG.avatar(p ? p.name : '?', size, p && p.avatarUrl);
    const go = hash => { if (location.hash === hash) render(); else location.hash = hash; };

    mount.innerHTML = `
      ${isDemo ? '<div id="demo-bar" class="relative z-40 brand-grad text-white"></div>' : ''}
      <header class="sticky top-0 z-30 glass border-x-0 border-t-0">
        <div class="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
          ${SG.brand('/')}
          <nav id="nav" class="hidden md:flex items-center gap-1" aria-label="Main"></nav>
          <div class="flex items-center gap-2">${SG.themeButton()}<div id="user-slot" class="relative"></div></div>
        </div>
      </header>
      <main id="view" class="flex-1 max-w-6xl w-full mx-auto px-4 pt-6 pb-28 md:pb-12"></main>
      <nav id="tabs" class="md:hidden fixed bottom-0 inset-x-0 z-30 glass border-x-0 border-b-0 pb-[env(safe-area-inset-bottom)]" aria-label="Tabs"></nav>
      <div id="tour" class="fixed z-40 left-3 right-3 bottom-20 md:bottom-6 md:left-6 md:right-auto md:w-96"></div>
      <div id="modal-root"></div>`;
    const view = mount.querySelector('#view');
    SG.wireThemeButtons();

    // ------------------------------------------------------------ chrome
    function renderChrome() {
      const items = NAV[me().role] || NAV.volunteer;
      const active = route.name === 'u' && route.args[0] === me().id ? 'me' : route.name;
      mount.querySelector('#nav').innerHTML = items.map(n => `<a href="#${n.route}" class="nav-pill ${active === n.route ? 'active' : ''}">${n.label}</a>`).join('');
      mount.querySelector('#tabs').innerHTML = `<div class="flex">${items.map(n => `<a href="#${n.route}" class="tab-item ${active === n.route ? 'active' : ''}">${icon(n.icon, 'w-5 h-5')}<span>${n.label}</span></a>`).join('')}</div>`;
      mount.querySelector('#user-slot').innerHTML = `
        <button data-action="menu" class="flex items-center gap-2 rounded-full pl-1 pr-1 sm:pr-3 py-1 hover:bg-slate-900/5 dark:hover:bg-white/10 cursor-pointer" aria-label="Account menu">
          ${av(me(), 'w-8 h-8 text-[11px]')}<span class="hidden sm:block text-sm font-semibold max-w-[10rem] truncate">${esc(me().name)}</span>
        </button>
        <div id="menu" class="hidden absolute right-0 mt-2 w-60 card p-2 z-50">
          <p class="px-3 pt-1 pb-2 text-xs text-slate-500">${me().role === 'organization' ? 'Organization profile' : 'Volunteer profile'}</p>
          <a href="#me" class="flex items-center gap-2 px-3 py-2 rounded-lg text-sm hover:bg-slate-100 dark:hover:bg-white/10">${icon('user')} My profile & history</a>
          <a href="#edit" class="flex items-center gap-2 px-3 py-2 rounded-lg text-sm hover:bg-slate-100 dark:hover:bg-white/10">${icon('spark')} Edit profile</a>
          ${isDemo ? '' : profileSwitcher()}
          <button data-action="sign-out" class="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10 cursor-pointer">${icon('logout')} ${isDemo ? 'Leave the demo' : 'Sign out'}</button>
        </div>`;
      if (isDemo) {
        const vol = me().role === 'volunteer';
        mount.querySelector('#demo-bar').innerHTML = `
          <div class="max-w-6xl mx-auto px-4 py-2 flex flex-wrap items-center gap-2 text-sm">
            <span class="font-bold flex items-center gap-1.5">${icon('play', 'w-3.5 h-3.5')} Demo</span>
            <span class="text-white/85 hidden sm:inline">You are <b>${esc(me().name)}</b>. Try both sides:</span>
            <button data-action="demo-as" data-role="volunteer" class="px-3 py-1 rounded-full text-xs font-semibold cursor-pointer ${vol ? 'bg-white text-rose-600' : 'bg-white/15 hover:bg-white/25'}">Volunteer</button>
            <button data-action="demo-as" data-role="organization" class="px-3 py-1 rounded-full text-xs font-semibold cursor-pointer ${!vol ? 'bg-white text-rose-600' : 'bg-white/15 hover:bg-white/25'}">Organization</button>
            <span class="flex-1"></span>
            <button data-action="tour-start" class="px-3 py-1 rounded-full text-xs font-semibold bg-white/15 hover:bg-white/25 cursor-pointer">Tour</button>
            <button data-action="demo-reset" class="px-3 py-1 rounded-full text-xs font-semibold bg-white/15 hover:bg-white/25 cursor-pointer">Reset</button>
            <a href="login?mode=signup" class="hidden sm:inline-flex px-3 py-1 rounded-full text-xs font-semibold bg-slate-900/80 hover:bg-slate-900">Sign up for real →</a>
          </div>`;
      }
    }

    function profileSwitcher() {
      const list = store.myProfiles || [];
      const other = list.find(p => p.id !== me().id);
      const otherRole = isOrg() ? 'volunteer' : 'organization';
      const row = 'w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer';
      return `<div class="my-1 border-t border-slate-100 dark:border-white/10"></div>` + (other
        ? `<button data-action="switch-profile" data-id="${other.id}" class="${row}">${av(other, 'w-5 h-5 text-[8px]')}<span class="truncate">Switch to ${esc(other.name)}</span><span class="ml-auto text-[11px] text-slate-400">${other.role === 'organization' ? 'Org' : 'Volunteer'}</span></button>`
        : `<button data-action="add-profile" data-role="${otherRole}" class="${row}">${icon(otherRole === 'organization' ? 'building' : 'hand')} Add ${otherRole === 'organization' ? 'an organization' : 'a volunteer'} profile</button>`);
    }

    // ------------------------------------------------------------ small parts
    const chip = (t, tone) => `<span class="chip chip-${tone || 'slate'}">${t}</span>`;
    const skillChips = (skills, highlight) => (skills || []).map(s => chip(esc(s), highlight && highlight.some(h => SGC.sameText(h, s)) ? 'green' : 'orange')).join(' ');
    const empty = (text, action) => `<div class="card p-8 text-center"><p class="text-sm text-slate-500 dark:text-slate-400 ${action ? 'mb-4' : ''}">${text}</p>${action || ''}</div>`;
    const pageHead = (kicker, title, right) => `<div class="flex flex-wrap items-end justify-between gap-3 mb-5"><div><p class="text-xs font-bold uppercase tracking-wider gradient-text">${kicker}</p><h1 class="text-2xl sm:text-3xl font-extrabold">${title}</h1></div>${right || ''}</div>`;
    const myApp = o => D().applications.find(a => a.opportunityId === o.id && a.volunteerId === me().id);
    const reviewed = (oid, from, to) => D().reviews.some(r => r.opportunityId === oid && r.fromId === from && r.toId === to);

    function statusChip(o) {
      const st = SGC.oppState(D(), o);
      if (o.status === 'done') return chip('Done', 'green');
      if (st.spotsLeft === 0) return chip('Full', 'slate');
      if (st.isPast) return chip('Date passed', 'amber');
      return chip(`${st.spotsLeft} spot${st.spotsLeft > 1 ? 's' : ''} left`, 'violet');
    }
    function appChip(a) {
      if (!a) return '';
      const map = { pending: a.kind === 'invited' ? ['Invited', 'violet'] : ['Applied', 'amber'], accepted: ['You\'re in', 'green'], completed: ['Completed', 'green'], declined: ['Not this time', 'slate'] };
      const m = map[a.status]; return m ? chip(m[0], m[1]) : '';
    }

    function oppCard(o, opts) {
      const org = profile(o.orgId);
      const f = !isOrg() ? SGC.fit(me(), o) : null;
      const st = SGC.oppState(D(), o);
      return `<a href="#opp/${o.id}" class="card card-hover p-5 block">
        <div class="flex items-start gap-3 mb-3">
          ${av(org, 'w-10 h-10 text-xs')}
          <div class="min-w-0 flex-1">
            <p class="text-xs text-slate-500 dark:text-slate-400 truncate">${esc(org ? org.name : 'Organization')}</p>
            <h3 class="font-bold leading-snug">${esc(o.title)}</h3>
          </div>
          ${opts && opts.showApp ? appChip(myApp(o)) : statusChip(o)}
        </div>
        <p class="text-xs text-slate-600 dark:text-slate-300 flex flex-wrap gap-x-3 gap-y-1 mb-3">
          <span class="inline-flex items-center gap-1">${icon('calendar', 'w-3.5 h-3.5 text-slate-400')}${esc(SGC.fmtDate(o.startsAt))}</span><span class="inline-flex items-center gap-1">${icon('pin', 'w-3.5 h-3.5 text-slate-400')}${esc(SGC.place(o) || 'Anywhere')}</span><span class="inline-flex items-center gap-1">${icon('clock', 'w-3.5 h-3.5 text-slate-400')}${o.hours} h</span>
        </p>
        <div class="flex flex-wrap gap-1.5">${skillChips(o.skills, f && f.shared)}</div>
        ${f && (f.shared.length || f.sameCity) ? `<p class="mt-3 text-xs font-semibold text-emerald-700 dark:text-emerald-300">✓ ${[f.shared.length ? `${f.shared.length} of your skills` : '', f.sameCity ? 'in your city' : ''].filter(Boolean).join(' · ')}</p>` : ''}
        ${isOrg() && o.orgId === me().id ? `<p class="mt-3 text-xs text-slate-500">${st.pending.length ? `<b class="text-amber-600">${st.pending.length} waiting for you</b> · ` : ''}${st.accepted.length}/${o.spots} volunteers</p>` : ''}
      </a>`;
    }

    function personRow(row, extra) {
      const p = row.profile;
      return `<div class="card p-4 flex items-center gap-3">
        ${row.rank ? `<span class="w-8 text-center font-display font-extrabold ${row.rank <= 3 ? 'text-lg text-amber-500' : 'text-slate-400'}">${row.rank}</span>` : ''}
        <a href="#u/${p.id}" class="flex items-center gap-3 min-w-0 flex-1">
          ${av(p, 'w-11 h-11 text-sm')}
          <div class="min-w-0">
            <p class="font-bold truncate">${esc(p.name)} <span class="text-xs font-normal text-slate-400">${row.level.name}</span></p>
            <p class="text-xs text-slate-500 dark:text-slate-400 truncate">${esc(SGC.place(p) || '—')} · ${esc(p.skills.slice(0, 3).join(', ') || 'No skills yet')}</p>
          </div>
        </a>
        <div class="text-right shrink-0">
          <p class="font-display font-extrabold text-lg gradient-text">${row.points}</p>
          <p class="text-[11px] text-slate-400">${row.jobs.length} job${row.jobs.length === 1 ? '' : 's'}${row.rating ? ` · ★ ${row.rating}` : ''}</p>
        </div>
        ${extra || ''}
      </div>`;
    }

    function filterBar(skills, locs, withMine) {
      return `<div class="card p-3 mb-5 flex flex-col sm:flex-row gap-2 sm:items-center">
        <select data-filter="skill" class="input sm:max-w-[14rem]" aria-label="Skill"><option value="">All skills</option>${skills.map(s => `<option ${SGC.sameText(s, ui.skill) ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select>
        <select data-filter="province" class="input sm:max-w-[13rem]" aria-label="Province"><option value="">All of Canada</option>${SGC.PROVINCES.map(([c, n]) => `<option value="${c}" ${ui.province === c ? 'selected' : ''}>${n}</option>`).join('')}</select>
        <select data-filter="location" class="input sm:max-w-[12rem]" aria-label="City"><option value="">All cities</option>${locs.map(l => `<option ${SGC.sameText(l, ui.location) ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>
        ${withMine ? `<label class="flex items-center gap-2 text-sm font-semibold px-2 cursor-pointer"><input type="checkbox" data-filter="mine" class="w-4 h-4 accent-orange-500" ${ui.mySkills ? 'checked' : ''}> Only my skills</label>` : ''}
        ${ui.skill || ui.location || ui.province || ui.mySkills ? '<button data-action="clear-filters" class="btn btn-ghost btn-sm">Clear</button>' : ''}
      </div>`;
    }

    // ------------------------------------------------------------ volunteer: find work
    function renderBrowse() {
      const invites = D().applications.filter(a => a.volunteerId === me().id && a.kind === 'invited' && a.status === 'pending').map(a => opp(a.opportunityId)).filter(Boolean);
      let list = D().opportunities.filter(o => o.status === 'open' && !SGC.oppState(D(), o).isPast && !myApp(o) && !(store.myProfiles || []).some(p => p.id === o.orgId));
      if (ui.skill) list = list.filter(o => o.skills.some(s => SGC.sameText(s, ui.skill)));
      if (ui.province) list = list.filter(o => o.province === ui.province);
      if (ui.location) list = list.filter(o => SGC.sameText(o.location, ui.location));
      if (ui.mySkills) list = list.filter(o => SGC.fit(me(), o).shared.length);
      list.sort((a, b) => SGC.fit(me(), b).score - SGC.fit(me(), a).score || new Date(a.startsAt) - new Date(b.startsAt));
      view.innerHTML = `
        ${pageHead('Volunteer', 'Find a way to help')}
        ${!me().skills.length ? `<div class="card p-4 mb-5 flex flex-wrap items-center gap-3 border-orange-300"><p class="text-sm flex-1">Add your skills and city so we can show the best matches first.</p><a href="#edit" class="btn btn-primary btn-sm">Add my skills</a></div>` : ''}
        ${invites.length ? `<h2 class="font-bold mb-3">You're invited</h2><div class="grid md:grid-cols-2 gap-4 mb-8">${invites.map(o => oppCard(o, { showApp: true })).join('')}</div>` : ''}
        ${filterBar(SGC.skillsInUse(D()), SGC.locations(D(), ui.province), true)}
        <p class="text-xs text-slate-500 mb-3">${list.length} open opportunit${list.length === 1 ? 'y' : 'ies'} · best matches for your skills and city first · ones you applied to are in My jobs</p>
        <div data-tour="list" class="grid md:grid-cols-2 gap-4">${list.map(o => oppCard(o)).join('') || `<div class="md:col-span-2">${empty('Nothing matches these filters right now.', '<button data-action="clear-filters" class="btn btn-ghost btn-sm">Clear filters</button>')}</div>`}</div>`;
    }

    // ------------------------------------------------------------ volunteer: my jobs
    function renderMyJobs() {
      const mine = D().applications.filter(a => a.volunteerId === me().id);
      const pick = fn => mine.filter(fn).map(a => opp(a.opportunityId)).filter(Boolean);
      const invited = pick(a => a.kind === 'invited' && a.status === 'pending');
      const applied = pick(a => a.kind === 'applied' && a.status === 'pending');
      const upcoming = pick(a => a.status === 'accepted');
      const done = pick(a => a.status === 'completed');
      const s = SGC.statsFor(D(), me().id);
      const toReview = done.filter(o => !reviewed(o.id, me().id, o.orgId));
      const section = (title, items, hint) => items.length ? `<h2 class="font-bold mt-8 mb-3">${title}</h2>${hint ? `<p class="text-xs text-slate-500 -mt-2 mb-3">${hint}</p>` : ''}<div class="grid md:grid-cols-2 gap-4">${items.map(o => oppCard(o, { showApp: true })).join('')}</div>` : '';
      view.innerHTML = `
        ${pageHead('Volunteer', 'My jobs', '<a href="#browse" class="btn btn-primary btn-sm">Find more work</a>')}
        ${statsStrip([[s.points, 'points'], [s.level.name, 'level'], [SGC.rankOf(D(), me().id) ? '#' + SGC.rankOf(D(), me().id) : 'Unranked', 'rank'], [s.jobs.length, 'jobs done'], [s.hours, 'hours given']])}
        ${toReview.length ? `<div class="card p-4 mt-5 flex flex-wrap items-center gap-3"><p class="text-sm flex-1">Rate the organizations you helped. It helps other volunteers.</p>${toReview.map(o => `<a href="#review/${o.id}/${o.orgId}" class="btn btn-ghost btn-sm">Review ${esc(profile(o.orgId) ? profile(o.orgId).name : '')}</a>`).join('')}</div>` : ''}
        ${section('Invitations', invited, 'An organization asked for you. Open one to accept or decline.')}
        ${section('Coming up', upcoming)}
        ${section('Waiting for an answer', applied)}
        ${section('History', done)}
        ${!mine.length ? `<div class="mt-6">${empty('No jobs yet. Find something that fits your skills and apply in one tap.', '<a href="#browse" class="btn btn-primary btn-sm">Find work</a>')}</div>` : ''}`;
    }

    function statsStrip(items) {
      return `<div class="card p-4 grid grid-cols-2 sm:grid-cols-${items.length > 4 ? 5 : items.length} gap-3 text-center">${items.map(([v, l]) => `<div><p class="text-2xl font-display font-extrabold gradient-text">${esc(v)}</p><p class="text-xs text-slate-500 dark:text-slate-400">${l}</p></div>`).join('')}</div>`;
    }

    // ------------------------------------------------------------ organization: my posts
    function renderMyPosts() {
      const posts = D().opportunities.filter(o => o.orgId === me().id).sort((a, b) => new Date(b.startsAt) - new Date(a.startsAt));
      const todo = [];
      posts.forEach(o => {
        const st = SGC.oppState(D(), o);
        if (o.status === 'open' && st.pending.some(a => a.kind === 'applied')) todo.push(`<a href="#opp/${o.id}" class="btn btn-ghost btn-sm">${st.pending.filter(a => a.kind === 'applied').length} new applicant(s): ${esc(o.title)}</a>`);
        if (o.status === 'open' && st.isPast && st.accepted.length) todo.push(`<a href="#opp/${o.id}" class="btn btn-ghost btn-sm">Mark done: ${esc(o.title)}</a>`);
        if (o.status === 'done') st.apps.filter(a => a.status === 'completed' && !reviewed(o.id, me().id, a.volunteerId)).forEach(a => todo.push(`<a href="#review/${o.id}/${a.volunteerId}" class="btn btn-ghost btn-sm">Review ${esc(profile(a.volunteerId) ? profile(a.volunteerId).name : '')}</a>`));
      });
      const open = posts.filter(o => o.status === 'open'), done = posts.filter(o => o.status === 'done');
      const s = SGC.statsFor(D(), me().id);
      view.innerHTML = `
        ${pageHead('Organization', 'My posts', `<a href="#post" class="btn btn-primary">${icon('bolt')} Post an opportunity</a>`)}
        ${statsStrip([[open.length, 'open posts'], [done.length, 'jobs done'], [s.helpers, 'volunteers helped'], [s.rating ? '★ ' + s.rating : '—', 'your rating']])}
        ${todo.length ? `<div data-tour="todo" class="card p-4 mt-5"><p class="font-bold text-sm mb-2">Needs your attention</p><div class="flex flex-wrap gap-2">${todo.join('')}</div></div>` : ''}
        <h2 class="font-bold mt-8 mb-3">Open</h2>
        <div class="grid md:grid-cols-2 gap-4">${open.map(o => oppCard(o)).join('') || `<div class="md:col-span-2">${empty('No open posts. Say what you need, when and where, and how many people.', '<a href="#post" class="btn btn-primary btn-sm">Post an opportunity</a>')}</div>`}</div>
        ${done.length ? `<h2 class="font-bold mt-8 mb-3">Finished</h2><div class="grid md:grid-cols-2 gap-4">${done.map(o => oppCard(o)).join('')}</div>` : ''}`;
    }

    // ------------------------------------------------------------ organization: find volunteers
    function renderPeople() {
      const rows = SGC.leaderboard(D(), { skill: ui.skill, location: ui.location, province: ui.province });
      const openPosts = D().opportunities.filter(o => o.orgId === me().id && o.status === 'open');
      view.innerHTML = `
        ${pageHead('Organization', 'Find volunteers')}
        <p class="text-sm text-slate-600 dark:text-slate-300 -mt-3 mb-4">Filter by skill or city, then invite someone to one of your open posts.</p>
        ${filterBar(SGC.skillsInUse(D()), SGC.locations(D(), ui.province), false)}
        <div class="space-y-3">${rows.map(r => personRow({ ...r, rank: 0 }, openPosts.length ? `<button data-action="invite-open" data-id="${r.profile.id}" class="btn btn-dark btn-sm shrink-0">Invite</button>` : '')).join('') || empty('No volunteers match these filters.')}</div>
        ${!openPosts.length ? `<p class="text-xs text-slate-500 mt-4">Post an opportunity first to invite people.</p>` : ''}`;
    }

    function openInviteModal(vid) {
      const v = profile(vid);
      const posts = D().opportunities.filter(o => o.orgId === me().id && o.status === 'open');
      modal(`<h2 class="text-lg font-extrabold mb-1">Invite ${esc(v.name)}</h2><p class="text-sm text-slate-500 mb-4">Pick one of your open posts. They can accept or decline.</p>
        <div class="space-y-2">${posts.map(o => {
          const already = D().applications.some(a => a.opportunityId === o.id && a.volunteerId === vid);
          const f = SGC.fit(v, o);
          return `<button data-action="invite" data-opp="${o.id}" data-id="${vid}" ${already ? 'disabled' : ''} class="w-full text-left card p-3 hover:border-orange-300 cursor-pointer disabled:opacity-50">
            <p class="font-semibold text-sm">${esc(o.title)}</p><p class="text-xs text-slate-500">${esc(SGC.fmtDate(o.startsAt))}${f.shared.length ? ` · ✓ ${f.shared.length} matching skill(s)` : ''}${already ? ' · already on it' : ''}</p></button>`;
        }).join('')}</div>`);
    }

    // ------------------------------------------------------------ leaderboard
    function renderLeaders() {
      const P = SGC.POINTS;
      let body;
      if (ui.board === 'organizations') {
        const orgs = D().profiles.filter(p => p.role === 'organization')
          .filter(p => !ui.province || p.province === ui.province)
          .filter(p => !ui.location || SGC.sameText(p.location, ui.location))
          .map(p => ({ p, s: SGC.statsFor(D(), p.id) }))
          .filter(x => x.s.done.length || x.s.received.length)
          .sort((a, b) => (b.s.rating || 0) - (a.s.rating || 0) || b.s.helpers - a.s.helpers);
        body = orgs.map(({ p, s }) => `<a href="#u/${p.id}" class="card card-hover p-4 flex items-center gap-3">${av(p, 'w-11 h-11 text-sm')}
          <div class="min-w-0 flex-1"><p class="font-bold truncate">${esc(p.name)}</p><p class="text-xs text-slate-500 truncate">${esc(SGC.place(p) || '—')} · ${s.done.length} jobs done · ${s.helpers} volunteers helped</p></div>
          <div class="text-right"><p class="font-bold text-amber-500">${s.rating ? '★ ' + s.rating : '—'}</p><p class="text-[11px] text-slate-400">${s.received.length} review(s)${s.difficulty ? ` · toughness ${s.difficulty}/5` : ''}</p></div></a>`).join('');
      } else {
        body = SGC.leaderboard(D(), { skill: ui.skill, location: ui.location, province: ui.province }).map(r => personRow(r)).join('');
      }
      view.innerHTML = `
        ${pageHead('Leaderboard', 'Who is giving the most?')}
        <div data-tour="rules" class="card p-4 mb-5 grid sm:grid-cols-3 gap-3 text-sm">
          <div><b>+${P.perJob}</b> for every finished job</div>
          <div><b>+${P.perHour}</b> for every hour given</div>
          <div><b>+${P.perStar}</b> for every star an organization gives you</div>
          <p class="sm:col-span-3 text-xs text-slate-500">${SGC.LEVELS.map(l => `${l.name} ${l.min}+`).join(' · ')}</p>
        </div>
        <div class="inline-flex rounded-xl bg-slate-100 dark:bg-white/10 p-1 mb-4">
          ${['volunteers', 'organizations'].map(b => `<button data-action="board" data-board="${b}" class="px-4 py-1.5 rounded-lg text-sm font-semibold cursor-pointer ${ui.board === b ? 'bg-white dark:bg-ink shadow' : 'text-slate-500'}">${b === 'volunteers' ? 'Volunteers' : 'Organizations'}</button>`).join('')}
        </div>
        ${filterBar(ui.board === 'volunteers' ? SGC.skillsInUse(D()) : [], SGC.locations(D(), ui.province), false)}
        <div class="space-y-3">${body || empty('No finished jobs yet. Be the first.')}</div>`;
    }

    // ------------------------------------------------------------ opportunity detail
    function renderOpp(id) {
      const o = opp(id);
      if (!o) { view.innerHTML = empty('This opportunity was removed.', '<a href="#" class="btn btn-ghost btn-sm">Back</a>'); return; }
      const org = profile(o.orgId);
      const owner = o.orgId === me().id;
      const st = SGC.oppState(D(), o);
      const a = myApp(o);
      const f = !isOrg() ? SGC.fit(me(), o) : null;
      let action = '';
      if (!isOrg()) {
        if (!a) action = o.status === 'open' && !st.isPast && st.spotsLeft > 0
          ? `<button data-action="apply" data-id="${o.id}" class="btn btn-primary btn-lg w-full">${icon('hand', 'w-5 h-5')} Apply</button><p class="text-xs text-slate-500 mt-2 text-center">${esc(org ? org.name : 'They')} will accept or decline.</p>`
          : `<p class="text-sm text-slate-500">This one isn't taking applications.</p>`;
        else if (a.status === 'pending' && a.kind === 'invited') action = `<p class="font-bold mb-3">${esc(org.name)} invited you</p><div class="flex gap-2"><button data-action="respond" data-id="${a.id}" data-accept="1" class="btn btn-success flex-1">Accept</button><button data-action="respond" data-id="${a.id}" data-accept="0" class="btn btn-ghost flex-1">Decline</button></div>`;
        else if (a.status === 'pending') action = `<p class="font-bold mb-1">You applied</p><p class="text-sm text-slate-500 mb-3">Waiting for ${esc(org.name)} to answer.</p><button data-action="withdraw" data-id="${a.id}" class="btn btn-ghost btn-sm">Withdraw</button>`;
        else if (a.status === 'accepted') action = `<p class="font-bold mb-1">You're in</p><p class="text-sm text-slate-500">Be there ${esc(SGC.fmtDate(o.startsAt))} at ${esc(o.location || 'the address they share')}. After the job, ${esc(org.name)} marks it done and you get your points.</p>`;
        else if (a.status === 'completed') action = `<p class="font-bold mb-3">Job done. Thank you!</p>${reviewed(o.id, me().id, o.orgId) ? chip('You reviewed this', 'green') : `<a href="#review/${o.id}/${o.orgId}" class="btn btn-primary w-full">Review ${esc(org.name)}</a>`}`;
        else action = `<p class="text-sm text-slate-500">This one didn't work out. There are plenty more!</p>`;
      }
      const people = st.apps.filter(x => x.status !== 'declined');
      const personLine = x => {
        const p = profile(x.volunteerId); if (!p) return '';
        const s = SGC.statsFor(D(), p.id), pf = SGC.fit(p, o);
        let btns = '';
        if (owner && x.status === 'pending' && x.kind === 'applied') btns = `<button data-action="respond" data-id="${x.id}" data-accept="1" class="btn btn-success btn-sm" ${st.spotsLeft ? '' : 'disabled'}>Accept</button><button data-action="respond" data-id="${x.id}" data-accept="0" class="btn btn-ghost btn-sm">Decline</button>`;
        else if (owner && x.status === 'pending') btns = `<span class="chip chip-violet">Invite sent</span><button data-action="withdraw" data-id="${x.id}" class="btn btn-ghost btn-sm">Cancel</button>`;
        else if (x.status === 'accepted') btns = chip('Going', 'green');
        else if (x.status === 'completed') btns = owner && !reviewed(o.id, me().id, p.id) ? `<a href="#review/${o.id}/${p.id}" class="btn btn-primary btn-sm">Review</a>` : chip('Done', 'green');
        else btns = x.kind === 'invited' ? chip('Invited', 'violet') : chip('Applied', 'amber');
        return `<div class="flex items-center gap-3 py-3 border-t border-slate-100 dark:border-white/10 first:border-0">
          <a href="#u/${p.id}" class="flex items-center gap-3 min-w-0 flex-1">${av(p, 'w-9 h-9 text-xs')}<div class="min-w-0"><p class="text-sm font-bold truncate">${esc(p.name)}</p><p class="text-xs text-slate-500 truncate">${s.level.name} · ${s.points} pts${s.rating ? ` · ★ ${s.rating}` : ''}${pf.shared.length ? ` · ✓ ${pf.shared.length}/${o.skills.length} skills` : ''}</p></div></a>
          <div class="flex items-center gap-1.5 shrink-0">${btns}</div></div>`;
      };
      const reviews = D().reviews.filter(r => r.opportunityId === o.id);
      const comments = D().comments.filter(c => c.opportunityId === o.id);
      view.innerHTML = `
        <a href="#${owner ? 'mine' : isOrg() ? 'leaders' : 'browse'}" class="inline-flex items-center gap-1 text-sm font-semibold text-slate-500 hover:text-slate-900 dark:hover:text-white mb-4">← Back</a>
        <div class="grid lg:grid-cols-3 gap-5">
          <div class="lg:col-span-2 space-y-5">
            <div class="card p-6">
              <a href="#u/${o.orgId}" class="flex items-center gap-3 mb-4">${av(org, 'w-12 h-12 text-sm')}<div><p class="font-bold">${esc(org ? org.name : '')}</p><p class="text-xs text-slate-500">${esc(org ? org.location : '')}${org && SGC.statsFor(D(), org.id).rating ? ` · ★ ${SGC.statsFor(D(), org.id).rating}` : ''}</p></div></a>
              <div class="flex flex-wrap gap-1.5 mb-2">${statusChip(o)}${a ? appChip(a) : ''}</div>
              <h1 class="text-2xl font-extrabold mb-3">${esc(o.title)}</h1>
              <p class="text-slate-700 dark:text-slate-300 whitespace-pre-line mb-4">${esc(o.description || '')}</p>
              <div class="grid sm:grid-cols-2 gap-3 text-sm mb-4">
                <div class="rounded-xl bg-slate-50 dark:bg-white/5 p-3"><span class="text-xs text-slate-500 flex items-center gap-1.5">${icon('calendar', 'w-3.5 h-3.5')} When</span><b>${esc(SGC.fmtDate(o.startsAt))}</b></div>
                <div class="rounded-xl bg-slate-50 dark:bg-white/5 p-3"><span class="text-xs text-slate-500 flex items-center gap-1.5">${icon('pin', 'w-3.5 h-3.5')} Where</span><b>${esc(o.location || 'Anywhere')}</b></div>
                <div class="rounded-xl bg-slate-50 dark:bg-white/5 p-3"><span class="text-xs text-slate-500 flex items-center gap-1.5">${icon('clock', 'w-3.5 h-3.5')} How long</span><b>${o.hours} hour${o.hours == 1 ? '' : 's'}</b></div>
                <div class="rounded-xl bg-slate-50 dark:bg-white/5 p-3"><span class="text-xs text-slate-500 flex items-center gap-1.5">${icon('users', 'w-3.5 h-3.5')} People needed</span><b>${st.accepted.length} of ${o.spots} filled</b></div>
              </div>
              <p class="label">Skills needed</p><div class="flex flex-wrap gap-1.5">${skillChips(o.skills, f && f.shared)}</div>
              ${f && f.shared.length ? `<p class="text-xs font-semibold text-emerald-700 dark:text-emerald-300 mt-2">✓ You have ${f.shared.length} of ${o.skills.length}</p>` : ''}
            </div>
            ${reviews.length ? `<div class="card p-6"><h2 class="font-bold mb-3">Reviews from this job</h2>${reviews.map(reviewCard).join('')}</div>` : ''}
            <div class="card p-6">
              <h2 class="font-bold mb-3">Comments ${comments.length ? `<span class="text-slate-400">${comments.length}</span>` : ''}</h2>
              <div class="space-y-3 mb-4">${comments.map(c => { const p = profile(c.authorId); return `<div class="flex gap-3">${av(p, 'w-8 h-8 text-[10px]')}<div class="flex-1 min-w-0 rounded-xl bg-slate-50 dark:bg-white/5 px-3 py-2"><p class="text-xs"><b>${esc(p ? p.name : 'Someone')}</b> <span class="text-slate-400">${esc(SG.timeAgo(c.createdAt))}</span>${c.authorId === me().id ? ` <button data-action="del-comment" data-id="${c.id}" class="text-rose-500 ml-1 cursor-pointer">delete</button>` : ''}</p><p class="text-sm">${esc(c.body)}</p></div></div>`; }).join('') || '<p class="text-sm text-slate-500">No comments yet. Ask a question or share an update.</p>'}</div>
              <form id="comment-form" data-id="${o.id}" class="flex gap-2"><input name="body" required maxlength="400" class="input flex-1" placeholder="Write a comment…"><button class="btn btn-dark">Post</button></form>
            </div>
          </div>
          <div class="space-y-5">
            ${!isOrg() ? `<div class="card p-5">${action}</div>` : ''}
            ${owner || people.length ? `<div class="card p-5">
              <div class="flex items-center justify-between mb-2"><h2 class="font-bold">Volunteers</h2><span class="text-xs text-slate-500">${st.accepted.length}/${o.spots}</span></div>
              ${people.map(personLine).join('') || '<p class="text-sm text-slate-500">No one yet.</p>'}
              ${owner && o.status === 'open' ? `<div class="mt-4 space-y-2">
                ${st.spotsLeft ? `<a href="#people" class="btn btn-ghost btn-sm w-full">Invite volunteers</a>` : ''}
                ${st.accepted.length ? `<button data-action="complete" data-id="${o.id}" class="btn btn-primary w-full">${icon('check')} Mark job done</button><p class="text-[11px] text-slate-500 text-center">Do this after the job. Volunteers get their points and you can review them.</p>` : ''}
                ${!st.apps.some(x => x.status === 'completed') ? `<button data-action="delete-opp" data-id="${o.id}" class="btn btn-danger-soft btn-sm w-full">Delete post</button>` : ''}
              </div>` : ''}
            </div>` : ''}
          </div>
        </div>`;
    }

    function reviewCard(r) {
      const from = profile(r.fromId), to = profile(r.toId);
      const o = opp(r.opportunityId);
      return `<div class="py-3 border-t border-slate-100 dark:border-white/10 first:border-0 first:pt-0">
        <div class="flex items-center gap-2 mb-1">${av(from, 'w-7 h-7 text-[10px]')}<p class="text-xs"><b>${esc(from ? from.name : '')}</b> → ${esc(to ? to.name : '')}</p><span class="ml-auto text-amber-500 text-sm">${SGC.stars(r.rating)}</span></div>
        ${r.comment ? `<p class="text-sm mb-1">“${esc(r.comment)}”</p>` : ''}
        <p class="text-[11px] text-slate-400">${o ? esc(o.title) + ' · ' : ''}${r.difficulty ? `toughness ${r.difficulty}/5 · ` : ''}${r.skillMatch ? `skill match ${r.skillMatch}/5 · ` : ''}${esc(SG.timeAgo(r.createdAt))}</p>
      </div>`;
    }

    // ------------------------------------------------------------ profile + history
    function renderProfile(id) {
      const p = profile(id);
      if (!p) { view.innerHTML = empty(store.status === 'loading' ? 'Loading…' : 'Profile not found.'); return; }
      const mine = p.id === me().id;
      const s = SGC.statsFor(D(), p.id);
      const vol = p.role === 'volunteer';
      const rank = vol ? SGC.rankOf(D(), p.id) : null;
      const history = vol ? s.jobs : s.posts.slice().sort((a, b) => new Date(b.startsAt) - new Date(a.startsAt));
      view.innerHTML = `
        <div class="card p-6 mb-5 relative overflow-hidden">
          <div class="absolute -top-20 -right-20 w-60 h-60 rounded-full brand-grad opacity-10"></div>
          <div class="relative flex flex-col sm:flex-row gap-5 sm:items-center">
            ${av(p, 'w-24 h-24 text-2xl')}
            <div class="flex-1 min-w-0">
              <div class="flex flex-wrap gap-1.5 mb-1">${chip(vol ? 'Volunteer' : 'Organization', vol ? 'orange' : 'violet')}${vol ? chip(s.level.name, 'amber') : ''}${p.location ? chip(esc(SGC.place(p))) : ''}</div>
              <h1 class="text-3xl font-extrabold">${esc(p.name)}</h1>
              ${p.about ? `<p class="text-slate-600 dark:text-slate-300 mt-1">${esc(p.about)}</p>` : mine ? '<p class="text-slate-400 mt-1">Add a short about section so people know you.</p>' : ''}
            </div>
            ${mine ? `<a href="#edit" class="btn btn-ghost self-start">${icon('spark')} Edit profile</a>` : ''}
          </div>
          <div class="relative mt-4"><p class="label">${vol ? 'Skills' : 'Skills we usually need'}</p><div class="flex flex-wrap gap-1.5">${skillChips(p.skills) || '<span class="text-sm text-slate-400">None yet</span>'}</div></div>
        </div>
        ${vol ? statsStrip([[s.points, 'points'], [rank ? '#' + rank : 'Unranked', 'rank'], [s.jobs.length, 'jobs done'], [s.hours, 'hours given'], [s.rating ? '★ ' + s.rating : '—', 'avg rating']])
              : statsStrip([[s.done.length, 'jobs done'], [s.helpers, 'volunteers helped'], [s.rating ? '★ ' + s.rating : '—', 'rating from volunteers'], [s.difficulty ? s.difficulty + '/5' : '—', 'job toughness']])}
        ${vol && mine ? `<div class="card p-4 mt-3 text-xs text-slate-600 dark:text-slate-300 flex flex-wrap gap-x-4 gap-y-1"><b>How your ${s.points} points add up:</b><span>${s.jobs.length} jobs × ${SGC.POINTS.perJob} = ${s.breakdown.jobs}</span><span>${s.hours} h × ${SGC.POINTS.perHour} = ${s.breakdown.hours}</span><span>${s.stars} stars × ${SGC.POINTS.perStar} = ${s.breakdown.stars}</span>${s.level.next ? `<span class="text-orange-600 font-semibold">${s.level.next.min - s.points} to ${s.level.next.name}</span>` : ''}</div>` : ''}
        <div class="grid lg:grid-cols-2 gap-5 mt-5">
          <div><h2 class="font-bold mb-3">${vol ? 'Volunteer history' : 'Posts'}</h2>
            <div class="space-y-2">${history.map(o => `<a href="#opp/${o.id}" class="card card-hover p-3 flex items-center gap-3"><span class="w-8 h-8 shrink-0 rounded-lg flex items-center justify-center ${o.status === 'done' ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10' : 'bg-slate-100 text-slate-500 dark:bg-white/10'}">${icon(o.status === 'done' ? 'check' : 'calendar', 'w-4 h-4')}</span><div class="min-w-0 flex-1"><p class="text-sm font-semibold truncate">${esc(o.title)}</p><p class="text-xs text-slate-500">${esc(SGC.fmtDate(o.startsAt))} · ${o.hours} h${vol && profile(o.orgId) ? ' · ' + esc(profile(o.orgId).name) : ''}</p></div></a>`).join('') || empty(vol ? 'No finished jobs yet.' : 'No posts yet.')}</div>
          </div>
          <div data-tour="reviews"><h2 class="font-bold mb-3">Reviews received ${s.received.length ? `<span class="text-slate-400">${s.received.length}</span>` : ''}</h2>
            <div class="card p-5">${s.received.map(reviewCard).join('') || '<p class="text-sm text-slate-500">No reviews yet.</p>'}</div>
            ${s.given.length ? `<h2 class="font-bold mt-5 mb-3">Reviews given <span class="text-slate-400">${s.given.length}</span></h2><div class="card p-5">${s.given.map(reviewCard).join('')}</div>` : ''}
          </div>
        </div>`;
    }

    // ------------------------------------------------------------ skill picker
    function skillPicker(selected, label) {
      return `<div class="skill-picker" data-skills='${esc(JSON.stringify(selected))}'>
        <span class="label">${label}</span>
        <div class="sp-chips flex flex-wrap gap-1.5 mb-2">${selected.map(s => `<button type="button" data-action="skill-remove" data-skill="${esc(s)}" class="chip chip-orange cursor-pointer">${esc(s)} ✕</button>`).join('') || '<span class="text-xs text-slate-400">None yet. Pick below or type your own.</span>'}</div>
        <div class="flex gap-2 mb-2"><input class="input sp-input flex-1" list="skill-list" placeholder="Type a skill, e.g. Photography or Baking"><button type="button" data-action="skill-add-typed" class="btn btn-ghost">Add</button></div>
        <div class="flex flex-wrap gap-1.5 mb-2"><span class="text-xs text-slate-400 self-center">Popular:</span>${SGC.POPULAR.filter(s => !selected.some(x => SGC.sameText(x, s))).slice(0, 8).map(s => `<button type="button" data-action="skill-add" data-skill="${esc(s)}" class="chip chip-slate cursor-pointer">+ ${esc(s)}</button>`).join('')}</div>
        <datalist id="skill-list">${SGC.ALL_SKILLS.map(s => `<option value="${esc(s)}">`).join('')}</datalist>
        <details class="text-sm"><summary class="cursor-pointer text-xs font-semibold text-slate-500">Browse all ${SGC.ALL_SKILLS.length} skills</summary>
          <div class="mt-2 space-y-2">${Object.entries(SGC.SKILL_GROUPS).map(([g, list]) => `<div><p class="text-[11px] font-bold uppercase text-slate-400 mb-1">${g}</p><div class="flex flex-wrap gap-1.5">${list.map(s => `<button type="button" data-action="skill-add" data-skill="${esc(s)}" class="chip ${selected.some(x => SGC.sameText(x, s)) ? 'chip-green' : 'chip-slate'} cursor-pointer">${selected.some(x => SGC.sameText(x, s)) ? '✓ ' : '+ '}${esc(s)}</button>`).join('')}</div></div>`).join('')}</div>
        </details></div>`;
    }
    const readSkills = root => JSON.parse(root.querySelector('.skill-picker').dataset.skills || '[]');
    function setSkills(pickerEl, skills) {
      const label = pickerEl.querySelector('.label').textContent;
      const open = pickerEl.querySelector('details').open;
      pickerEl.outerHTML = skillPicker(skills, esc(label));
      const fresh = view.querySelector('.skill-picker');
      if (open) fresh.querySelector('details').open = true;
      fresh.querySelector('.sp-input').focus();
    }
    function addSkill(pickerEl, s) {
      const v = String(s || '').trim().slice(0, 40);
      if (!v) return;
      const cur = JSON.parse(pickerEl.dataset.skills);
      if (cur.some(x => SGC.sameText(x, v))) { setSkills(pickerEl, cur.filter(x => !SGC.sameText(x, v))); return; }
      if (cur.length >= 15) { SG.toast('15 skills max'); return; }
      setSkills(pickerEl, [...cur, v]);
    }

    // ------------------------------------------------------------ forms
    function renderEdit() {
      const p = me();
      const vol = p.role === 'volunteer';
      view.innerHTML = `<div class="max-w-2xl mx-auto">
        ${pageHead('Profile', 'Edit your profile')}
        <form id="profile-form" class="card p-6 space-y-5">
          <div class="flex items-center gap-4">${av(p, 'w-20 h-20 text-xl')}
            <div><label class="btn btn-ghost btn-sm cursor-pointer">${icon('user')} ${p.avatarUrl ? 'Change photo' : 'Add a photo'}<input type="file" id="photo" accept="image/jpeg,image/png,image/webp" class="hidden"></label>
            <p class="text-xs text-slate-500 mt-1">JPG or PNG. We crop it to a small square.</p></div></div>
          <div><label class="label" for="pf-name">${vol ? 'Your name' : 'Organization name'}</label><input id="pf-name" name="name" required maxlength="60" class="input" value="${esc(p.name)}"></div>
          <div class="grid sm:grid-cols-2 gap-4"><div><label class="label" for="pf-prov">Province</label><select id="pf-prov" name="province" class="input" ><option value="">Choose…</option>${SGC.PROVINCES.map(([c, n]) => `<option value="${c}" ${p.province === c ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
          <div><label class="label" for="pf-loc">City</label><input id="pf-loc" name="location" maxlength="60" class="input" value="${esc(p.location)}" placeholder="e.g. Calgary" list="loc-list"><datalist id="loc-list">${SGC.locations(D()).map(l => `<option value="${esc(l)}">`).join('')}</datalist></div></div>
          <div><label class="label" for="pf-about">About</label><textarea id="pf-about" name="about" rows="3" maxlength="300" class="input" placeholder="${vol ? 'What do you enjoy? When are you free?' : 'What does your organization do?'}">${esc(p.about)}</textarea></div>
          ${skillPicker(p.skills, vol ? 'Skills I can offer' : 'Skills we usually need')}
          <div class="flex gap-2"><button class="btn btn-primary flex-1">Save profile</button><a href="#me" class="btn btn-ghost">Cancel</a></div>
        </form>
        <p class="text-xs text-slate-500 mt-4 text-center">Want to volunteer <i>and</i> post for an organization? Create a second account with a different email.</p>
      </div>`;
    }

    function renderPost() {
      if (!isOrg()) { view.innerHTML = empty('Only organization accounts can post opportunities.'); return; }
      const d = new Date(Date.now() + 3 * 864e5); d.setHours(10, 0, 0, 0);
      const local = new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 16);
      view.innerHTML = `<div class="max-w-2xl mx-auto">
        ${pageHead('Organization', 'Post an opportunity')}
        <form id="post-form" class="card p-6 space-y-5">
          <div><label class="label" for="op-title">What do you need?</label><input id="op-title" name="title" required minlength="3" maxlength="80" class="input" placeholder="e.g. Help sort donations for our food drive"></div>
          <div><label class="label" for="op-desc">Details</label><textarea id="op-desc" name="description" rows="3" maxlength="600" class="input" placeholder="What will volunteers do? Anything to bring?"></textarea></div>
          ${skillPicker(me().skills.slice(0, 2), 'Skills needed')}
          <div class="grid sm:grid-cols-2 gap-4">
            <div><label class="label" for="op-when">Date & time</label><input id="op-when" name="startsAt" type="datetime-local" required class="input" value="${local}"></div>
<div><label class="label" for="op-prov">Province</label><select id="op-prov" name="province" class="input" required><option value="">Choose…</option>${SGC.PROVINCES.map(([c, n]) => `<option value="${c}" ${me().province === c ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
            <div><label class="label" for="op-loc">City or address</label><input id="op-loc" name="location" required maxlength="80" class="input" value="${esc(me().location)}" list="loc-list2"><datalist id="loc-list2">${SGC.locations(D()).map(l => `<option value="${esc(l)}">`).join('')}</datalist></div>
            <div><label class="label" for="op-hours">How many hours?</label><input id="op-hours" name="hours" type="number" min="0.5" max="24" step="0.5" value="2" required class="input"></div>
            <div><label class="label" for="op-spots">How many people?</label><input id="op-spots" name="spots" type="number" min="1" max="50" value="1" required class="input"></div>
          </div>
          <button class="btn btn-primary btn-lg w-full">${icon('bolt', 'w-5 h-5')} Post it</button>
        </form></div>`;
    }

    function renderReview(oid, toId) {
      const o = opp(oid), to = profile(toId);
      if (!o || !to) { view.innerHTML = empty('Nothing to review here.'); return; }
      if (reviewed(oid, me().id, toId)) { view.innerHTML = empty('You already reviewed this. Thank you!', `<a href="#opp/${oid}" class="btn btn-ghost btn-sm">Back to the job</a>`); return; }
      const scale = (name, label, low, high, def) => `<div><span class="label">${label}</span><div class="flex items-center gap-2"><span class="text-xs text-slate-400 w-16">${low}</span>${[1, 2, 3, 4, 5].map(n => `<label class="cursor-pointer"><input type="radio" name="${name}" value="${n}" class="peer sr-only" ${n === def ? 'checked' : ''}><span class="w-9 h-9 rounded-lg border border-slate-200 dark:border-white/10 flex items-center justify-center text-sm font-bold peer-checked:brand-grad peer-checked:text-white peer-checked:border-transparent">${n}</span></label>`).join('')}<span class="text-xs text-slate-400 w-16">${high}</span></div></div>`;
      const vol = to.role === 'volunteer';
      view.innerHTML = `<div class="max-w-xl mx-auto">
        ${pageHead('Review', `How was it with ${esc(to.name)}?`)}
        <div class="card p-4 mb-4 flex items-center gap-3">${av(to, 'w-12 h-12 text-sm')}<div><p class="font-bold">${esc(o.title)}</p><p class="text-xs text-slate-500">${esc(SGC.fmtDate(o.startsAt))}</p></div></div>
        <form id="review-form" data-opp="${oid}" data-to="${toId}" class="card p-6 space-y-5">
          <div><span class="label">Overall rating</span><div class="flex gap-1 text-3xl" id="stars">${[1, 2, 3, 4, 5].map(n => `<label class="cursor-pointer"><input type="radio" name="rating" value="${n}" class="sr-only" ${n === 5 ? 'checked' : ''}><span data-star="${n}" class="text-amber-400">★</span></label>`).join('')}</div></div>
          ${scale('difficulty', 'How tough was the job?', 'Easy', 'Very hard', 3)}
          ${scale('skillMatch', 'How well did the skills match?', 'Not at all', 'Perfectly', 5)}
          <div><label class="label" for="rv-comment">${vol ? 'Your thank-you note' : 'Your review'}</label><textarea id="rv-comment" name="comment" rows="3" maxlength="400" class="input" placeholder="${vol ? `Thank you ${esc(to.name.split(' ')[0])}! Because of you…` : 'What was it like to help them?'}"></textarea></div>
          <button class="btn btn-primary btn-lg w-full">${icon('heart', 'w-5 h-5')} Post review</button>
        </form></div>`;
    }

    // ------------------------------------------------------------ modal
    function modal(html) {
      const root = mount.querySelector('#modal-root');
      root.innerHTML = `<div class="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4" data-action="close-modal">
        <div class="absolute inset-0 bg-slate-900/50 backdrop-blur-sm"></div>
        <div class="relative card p-6 w-full max-w-md max-h-[85vh] overflow-auto animate-fade-up" data-modal>${html}<button data-action="close-modal" class="btn btn-ghost btn-sm w-full mt-4">Close</button></div></div>`;
    }
    const closeModal = () => { mount.querySelector('#modal-root').innerHTML = ''; };


    // ------------------------------------------------------------ demo tour
    const TOURS = {
      volunteer: [
        { hash: '#browse', sel: '[data-tour="list"]', title: 'Find work', text: 'Jobs that fit your skills and city come first. Green skills are ones you have.' },
        { hash: '#opp/o-flyer', sel: '[data-action="apply"]', title: 'Apply', text: 'Each job shows when, where, how long and how many people. Try Apply.' },
        { hash: '#opp/o-newsletter', sel: '[data-action="respond"]', up: '.card', title: 'Get invited', text: 'Organizations can invite you too. Accept or decline.' },
        { hash: '#mine', sel: '#view .card', title: 'My jobs', text: 'Your points, upcoming jobs and history.' },
        { hash: '#leaders', sel: '[data-tour="rules"]', title: 'Points and leaderboard', text: 'Points come from finished jobs, hours and stars. Filter the board by skill or city.' },
        { hash: '#me', sel: '[data-tour="reviews"]', title: 'Reviews', text: 'After every job, both sides rate each other.' }
      ],
      organization: [
        { hash: '#mine', sel: '[data-tour="todo"]', title: 'Your posts', text: 'Everything waiting on you is at the top.' },
        { hash: '#opp/o-flyer', sel: '[data-action="respond"]', up: '.card', title: 'Pick your people', text: 'Accept applicants until your spots are full.' },
        { hash: '#opp/o-walk', sel: '[data-action="complete"]', title: 'Mark it done', text: 'After the job, mark it done. Volunteers get their points, then you review them.' },
        { hash: '#people', sel: '#view .space-y-3, #view .grid', title: 'Find volunteers', text: 'Search by skill and city, then invite people to a job.' },
        { hash: '#post', sel: '#view form', title: 'Post a job', text: 'Skills, date and time, place, and how many people you need.' },
        { hash: '#leaders', sel: '[data-tour="rules"]', title: 'Leaderboard', text: 'Volunteers earn points. Organizations are ranked by their reviews.' }
      ]
    };
    const TOUR_KEY = 'sg_tour';
    let tour = null, tourShown = -1;
    try { tour = JSON.parse(sessionStorage.getItem(TOUR_KEY) || 'null'); } catch (e) { tour = null; }
    const saveTour = () => { try { tour ? sessionStorage.setItem(TOUR_KEY, JSON.stringify(tour)) : sessionStorage.removeItem(TOUR_KEY); } catch (e) {} };
    function startTour() { tour = { role: me().role, i: 0 }; tourShown = -1; saveTour(); go(TOURS[tour.role][0].hash); }
    function endTour() { tour = null; saveTour(); mount.querySelector('#tour').innerHTML = ''; view.style.paddingBottom = ''; view.querySelectorAll('.tour-hl').forEach(el => el.classList.remove('tour-hl', 'ring-4', 'ring-orange-400', 'ring-offset-4', 'ring-offset-cream', 'dark:ring-offset-ink')); }
    function tourStep(d) {
      const steps = TOURS[tour.role];
      tour.i += d; saveTour();
      if (tour.i >= steps.length) { tour.i = steps.length; saveTour(); renderTour(); return; }
      tourShown = -1; go(steps[tour.i].hash);
    }
    function renderTour() {
      const box = mount.querySelector('#tour');
      const active = isDemo && tour && tour.role === me().role;
      view.style.paddingBottom = active ? '18rem' : '';
      if (!active) { if (box) box.innerHTML = ''; return; }
      const steps = TOURS[tour.role], n = steps.length;
      if (tour.i >= n) {
        box.innerHTML = `<div class="card p-5 shadow-2xl">
          <p class="text-xs font-bold uppercase tracking-wider gradient-text mb-1">Tour done</p>
          <p class="font-bold mb-1">That's the whole ${tour.role === 'volunteer' ? 'volunteer' : 'organization'} side.</p>
          <p class="text-sm text-slate-600 dark:text-slate-300 mb-4">Keep clicking around, try the other side, or make a real account.</p>
          <div class="flex flex-wrap gap-2">
            <button data-action="demo-as" data-role="${tour.role === 'volunteer' ? 'organization' : 'volunteer'}" class="btn btn-primary btn-sm">Try the ${tour.role === 'volunteer' ? 'organization' : 'volunteer'} side</button>
            <a href="login?mode=signup" class="btn btn-ghost btn-sm">Sign up</a>
            <button data-action="tour-end" class="btn btn-ghost btn-sm ml-auto">Close</button>
          </div></div>`;
        return;
      }
      const st = steps[tour.i];
      box.innerHTML = `<div class="card p-5 shadow-2xl">
        <div class="flex items-center gap-2 mb-2">
          <div class="flex gap-1">${steps.map((_, k) => `<span class="h-1.5 rounded-full ${k === tour.i ? 'w-6 brand-grad' : 'w-1.5 bg-slate-300 dark:bg-white/20'}"></span>`).join('')}</div>
          <span class="text-[11px] text-slate-400 ml-auto">${tour.i + 1} of ${n}</span>
        </div>
        <p class="font-bold">${st.title}</p>
        <p class="text-sm text-slate-600 dark:text-slate-300 mb-4">${st.text}</p>
        <div class="flex items-center gap-2">
          <button data-action="tour-end" class="text-xs font-semibold text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer">Skip tour</button>
          <span class="flex-1"></span>
          ${tour.i ? '<button data-action="tour-prev" class="btn btn-ghost btn-sm">Back</button>' : ''}
          <button data-action="tour-next" class="btn btn-primary btn-sm">${tour.i === n - 1 ? 'Finish' : 'Next'}</button>
        </div></div>`;
      if (location.hash !== st.hash && !(st.hash === '#me' && route.name === 'u' && route.args[0] === me().id)) return;
      let el = view.querySelector(st.sel);
      if (el && st.up && el.closest(st.up)) el = el.closest(st.up);
      if (!el) return;
      el.classList.add('tour-hl', 'ring-4', 'ring-orange-400', 'ring-offset-4', 'ring-offset-cream', 'dark:ring-offset-ink');
      if (tourShown !== tour.i) { tourShown = tour.i; el.style.scrollMarginTop = '96px'; setTimeout(() => el.scrollIntoView({ behavior: 'smooth', block: window.innerWidth < 768 ? 'start' : 'center' }), 60); }
    }

    // ------------------------------------------------------------ router
    function parse() {
      const parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
      return { name: parts[0] || (isOrg() ? 'mine' : 'browse'), args: parts.slice(1) };
    }
    function render() {
      route = parse();
      if (route.name === 'me') route = { name: 'u', args: [me().id] };
      renderChrome();
      if (store.status === 'error') { view.innerHTML = empty(esc(SG.friendlyError(store.error)), '<button data-action="retry" class="btn btn-primary btn-sm">Try again</button>'); return; }
      if (!store.me) { view.innerHTML = '<div class="skeleton h-40 mb-4"></div><div class="skeleton h-40"></div>'; return; }
      const r = route.name, a = route.args;
      if (r === 'browse' && !isOrg()) renderBrowse();
      else if (r === 'mine') isOrg() ? renderMyPosts() : renderMyJobs();
      else if (r === 'people' && isOrg()) renderPeople();
      else if (r === 'leaders') renderLeaders();
      else if (r === 'opp') renderOpp(a[0]);
      else if (r === 'u') renderProfile(a[0]);
      else if (r === 'edit') renderEdit();
      else if (r === 'post') renderPost();
      else if (r === 'review') renderReview(a[0], a[1]);
      else { location.replace('#' + (isOrg() ? 'mine' : 'browse')); return; }
      renderTour();
    }
    const FORM_ROUTES = ['edit', 'post', 'review'];
    store.subscribe(() => {
      const ae = document.activeElement;
      if (FORM_ROUTES.includes(route.name) || (ae && view.contains(ae) && /INPUT|TEXTAREA|SELECT/.test(ae.tagName) && ae.value)) { renderChrome(); return; }
      render();
    });
    window.addEventListener('hashchange', () => { closeModal(); render(); window.scrollTo(0, 0); });

    // ------------------------------------------------------------ actions
    async function busy(btn, fn, okMsg) {
      if (btn) btn.disabled = true;
      try { await fn(); if (okMsg) SG.toast(okMsg, 'success'); }
      catch (e) { console.error(e); SG.toast(SG.friendlyError(e), 'error'); }
      finally { if (btn && btn.isConnected) btn.disabled = false; }
    }

    mount.addEventListener('click', async e => {
      const t = e.target.closest('[data-action]');
      const menu = mount.querySelector('#menu');
      if (menu && !e.target.closest('#user-slot')) menu.classList.add('hidden');
      if (!t) return;
      const act = t.dataset.action, id = t.dataset.id;
      if (act === 'close-modal') { if (e.target === t || t.tagName === 'BUTTON' || !e.target.closest('[data-modal]')) closeModal(); return; }
      if (act === 'menu') { menu.classList.toggle('hidden'); return; }
      if (act === 'demo-as') { store.useAccount(t.dataset.role); history.replaceState(null, '', location.pathname + '?as=' + t.dataset.role + (t.dataset.role === 'organization' ? '#mine' : '#browse')); if (tour) startTour(); else render(); SG.toast(`You're now ${me().name}`); return; }
      if (act === 'switch-profile') { store.switchProfile(id); go('#' + (isOrg() ? 'mine' : 'browse')); SG.toast(`You're now using ${me().name}`); return; }
      if (act === 'add-profile') return busy(t, async () => { await store.addProfile(t.dataset.role); go('#edit'); }, t.dataset.role === 'organization' ? 'Organization profile added. Fill it in.' : 'Volunteer profile added. Fill it in.');
      if (act === 'tour-start') { startTour(); return; }
      if (act === 'tour-next') { tourStep(1); return; }
      if (act === 'tour-prev') { tourStep(-1); return; }
      if (act === 'tour-end') { endTour(); return; }
      if (act === 'demo-reset') { store.reset(); render(); SG.toast('Demo reset'); return; }
      if (act === 'sign-out') { await busy(t, onSignOut); return; }
      if (act === 'retry') { await busy(t, () => store.init()); render(); return; }
      if (act === 'clear-filters') { ui.skill = ''; ui.location = ''; ui.province = ''; ui.mySkills = false; render(); return; }
      if (act === 'board') { ui.board = t.dataset.board; render(); return; }
      if (act === 'apply') return busy(t, () => store.apply(id), 'Applied! They\'ll let you know.');
      if (act === 'withdraw') return busy(t, () => store.withdraw(id), 'Withdrawn');
      if (act === 'respond') return busy(t, async () => { await store.respond(id, t.dataset.accept === '1'); }, t.dataset.accept === '1' ? 'Accepted' : 'Declined');
      if (act === 'complete') return busy(t, async () => { await store.complete(id); }, 'Marked done. Points awarded! Now leave a review.');
      if (act === 'delete-opp') { if (!confirm('Delete this post?')) return; return busy(t, async () => { await store.deleteOpportunity(id); go('#mine'); }, 'Post deleted'); }
      if (act === 'invite-open') { openInviteModal(id); return; }
      if (act === 'invite') return busy(t, async () => { await store.invite(t.dataset.opp, id); closeModal(); }, 'Invite sent!');
      if (act === 'del-comment') return busy(t, () => store.deleteComment(id));
      if (act === 'skill-remove') { const p = t.closest('.skill-picker'); setSkills(p, JSON.parse(p.dataset.skills).filter(s => s !== t.dataset.skill)); return; }
      if (act === 'skill-add') { addSkill(t.closest('.skill-picker'), t.dataset.skill); return; }
      if (act === 'skill-add-typed') { const p = t.closest('.skill-picker'); addSkill(p, p.querySelector('.sp-input').value); return; }
    });

    mount.addEventListener('keydown', e => {
      if (e.target.classList.contains('sp-input') && e.key === 'Enter') { e.preventDefault(); addSkill(e.target.closest('.skill-picker'), e.target.value); }
    });
    mount.addEventListener('change', async e => {
      const f = e.target.dataset.filter;
      if (f === 'skill') { ui.skill = e.target.value; render(); }
      else if (f === 'location') { ui.location = e.target.value; render(); }
      else if (f === 'province') { ui.province = e.target.value; ui.location = ''; render(); }
      else if (f === 'mine') { ui.mySkills = e.target.checked; render(); }
      else if (e.target.id === 'photo' && e.target.files[0]) {
        await busy(null, async () => { await store.uploadAvatar(e.target.files[0]); }, 'Photo updated');
        if (route.name === 'edit') { const form = view.querySelector('#profile-form'); const keep = { name: form.name.value, location: form.location.value, province: form.province.value, about: form.about.value, skills: readSkills(form) }; renderEdit(); const nf = view.querySelector('#profile-form'); nf.name.value = keep.name; nf.location.value = keep.location; nf.province.value = keep.province; nf.about.value = keep.about; nf.querySelector('.skill-picker').outerHTML = skillPicker(keep.skills, me().role === 'volunteer' ? 'Skills I can offer' : 'Skills we usually need'); }
        renderChrome();
      }
    });
    mount.addEventListener('mouseover', e => {
      const s = e.target.closest('[data-star]'); if (!s) return;
      mount.querySelectorAll('[data-star]').forEach(x => x.classList.toggle('text-slate-300', +x.dataset.star > +s.dataset.star));
    });
    mount.addEventListener('mouseout', e => {
      if (!e.target.closest('#stars')) return;
      const v = +(mount.querySelector('input[name=rating]:checked') || {}).value || 0;
      mount.querySelectorAll('[data-star]').forEach(x => x.classList.toggle('text-slate-300', +x.dataset.star > v));
    });

    mount.addEventListener('submit', async e => {
      e.preventDefault();
      const form = e.target, btn = form.querySelector('button:not([type=button])');
      const fd = new FormData(form);
      if (form.id === 'profile-form') {
        return busy(btn, async () => {
          await store.saveProfile({ name: String(fd.get('name')).trim(), location: String(fd.get('location')).trim(), province: String(fd.get('province') || ''), about: String(fd.get('about')).trim(), skills: readSkills(form) });
          go('#me');
        }, 'Profile saved');
      }
      if (form.id === 'post-form') {
        const skills = readSkills(form);
        if (!skills.length) { SG.toast('Add at least one skill', 'error'); return; }
        return busy(btn, async () => {
          const out = await store.createOpportunity({ title: String(fd.get('title')).trim(), description: String(fd.get('description')).trim(), skills, location: String(fd.get('location')).trim(), province: String(fd.get('province') || ''), startsAt: new Date(String(fd.get('startsAt'))).toISOString(), hours: Number(fd.get('hours')), spots: Number(fd.get('spots')) });
          const row = Array.isArray(out) ? out[0] : out;
          go(row && row.id ? '#opp/' + row.id : '#mine');
        }, 'Posted! Volunteers can apply now.');
      }
      if (form.id === 'review-form') {
        return busy(btn, async () => {
          await store.review({ opportunityId: form.dataset.opp, toId: form.dataset.to, rating: Number(fd.get('rating')), difficulty: Number(fd.get('difficulty')), skillMatch: Number(fd.get('skillMatch')), comment: String(fd.get('comment') || '').trim() });
          go('#opp/' + form.dataset.opp);
        }, 'Review posted. Thanks!');
      }
      if (form.id === 'comment-form') {
        const body = String(fd.get('body')).trim(); if (!body) return;
        return busy(btn, async () => { await store.comment(form.dataset.id, body); form.reset(); render(); });
      }
    });

    render();
    return { render, startTour };
  }

  window.SGViews = { createApp };
})();
