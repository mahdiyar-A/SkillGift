/* DemoStore: same interface as LiveStore, but everything lives in this
   browser (localStorage). No account, no database, safe for judges to click. */
(function () {
  'use strict';

  const KEY = 'sg_demo_v3';

  const ROLES = [
    { id: 'demo-maya', name: 'Maya Chen', age: 16, role: 'volunteer', orgName: '', isNonprofit: false, label: 'Teen volunteer', hint: 'Offers design help, has a certificate' },
    { id: 'demo-riverdale', name: 'Riverdale Animal Shelter', age: 34, role: 'organization', orgName: 'Riverdale Animal Shelter', isNonprofit: true, label: 'Nonprofit', hint: 'Posts requests, accepts matches' },
    { id: 'demo-jordan', name: 'Jordan Lee', age: 14, role: 'volunteer', orgName: '', isNonprofit: false, label: 'Student (14)', hint: 'Can offer and ask for help' },
    { id: 'demo-leo', name: 'Leo (age 11)', age: 11, role: 'volunteer', orgName: '', isNonprofit: false, label: 'Under-13 test', hint: 'Shows the 13+ safety block' }
  ];

  function ago(mins) { return new Date(Date.now() - mins * 60000).toISOString(); }

  function seed() {
    return {
      roleId: 'demo-riverdale',
      gifts: [
        { id: 'g1', userId: 'demo-maya', giverName: 'Maya Chen', age: 16, category: 'Design', description: 'Can design clean event flyers, adoption posters, or social cards for nonprofits.', minutes: 30, status: 'available', createdAt: ago(90) },
        { id: 'g2', userId: 'demo-liam', giverName: 'Liam Patel', age: 16, category: 'Translation', description: 'Bilingual English and Spanish translation for community signs, pantry labels, and handouts.', minutes: 30, status: 'available', createdAt: ago(240) },
        { id: 'g3', userId: 'demo-sofia', giverName: 'Sofia Rodriguez', age: 18, category: 'Tutoring', description: 'Patient algebra, geometry, and middle-school math homework tutoring.', minutes: 60, status: 'available', createdAt: ago(600) },
        { id: 'g4', userId: 'demo-noah', giverName: 'Noah Kim', age: 17, category: 'Tech Help', description: 'Website fixes, Google Forms setup, and tablet or Wi-Fi troubleshooting guides.', minutes: 30, status: 'matched', createdAt: ago(1300) },
        { id: 'g5', userId: 'demo-aisha', giverName: 'Aisha Mohammed', age: 16, category: 'Writing', description: 'Proofreading nonprofit newsletters, volunteer guides, and short grant blurbs.', minutes: 30, status: 'available', createdAt: ago(1500) },
        { id: 'g6', userId: 'demo-lucas', giverName: 'Lucas Tremblay', age: 19, category: 'Translation', description: 'English to French translation for community flyers, welcome sheets, and food bank signs.', minutes: 30, status: 'available', createdAt: ago(2000) },
        { id: 'g0', userId: 'demo-maya', giverName: 'Maya Chen', age: 16, category: 'Design', description: 'Adoption flyer for a rescue weekend.', minutes: 30, status: 'completed', createdAt: ago(4400) }
      ],
      requests: [
        { id: 'r1', userId: 'demo-riverdale', requesterName: 'Riverdale Animal Shelter', isNonprofit: true, category: 'Design', description: 'Need a bright adoption flyer and poster for our weekend cat & dog shelter event.', minutes: 30, status: 'open', createdAt: ago(45) },
        { id: 'r2', userId: 'demo-harbor', requesterName: 'Harbor Community Food Bank', isNonprofit: true, category: 'Translation', description: 'Need Spanish and French translation for 3 short food pantry welcome signs.', minutes: 30, status: 'open', createdAt: ago(300) },
        { id: 'r4', userId: 'demo-bright', requesterName: 'BrightFuture Youth Literacy', isNonprofit: true, category: 'Writing', description: 'Need proofreading for our monthly nonprofit volunteer newsletter before Friday.', minutes: 30, status: 'open', createdAt: ago(700) },
        { id: 'r3', userId: 'demo-riverdale', requesterName: 'Riverdale Animal Shelter', isNonprofit: true, category: 'Tech Help', description: 'Our adoption page on the website is broken on phones. Need a quick fix.', minutes: 30, status: 'matched', createdAt: ago(1400) },
        { id: 'r0', userId: 'demo-paws', requesterName: 'Paws & Care Rescue', isNonprofit: true, category: 'Design', description: 'Adoption flyer for rescue weekend.', minutes: 30, status: 'completed', createdAt: ago(4500) }
      ],
      matches: [
        { id: 'm1', giftId: 'g4', requestId: 'r3', giverId: 'demo-noah', requesterId: 'demo-riverdale', score: 85, reason: "Noah Kim matches Tech Help, overlaps on 'website', fits the 30-min window.", status: 'accepted', createdAt: ago(60) },
        { id: 'm0', giftId: 'g0', requestId: 'r0', giverId: 'demo-maya', requesterId: 'demo-paws', score: 94, reason: 'Maya Chen matches Design.', status: 'completed', createdAt: ago(4300) }
      ],
      thanks: [
        { id: 't1', matchId: 'm0', giverId: 'demo-maya', requesterId: 'demo-paws', giverName: 'Maya Chen', requesterName: 'Paws & Care Rescue', isNonprofit: true, skill: 'Design', note: 'Thank you Maya! The adoption flyer you designed helped 6 rescue pups find foster homes this weekend.', minutes: 30, createdAt: ago(4200) },
        { id: 't2', matchId: 'seed2', giverId: 'demo-liam', requesterId: 'demo-eastside', giverName: 'Liam Patel', requesterName: 'Eastside Food Pantry', isNonprofit: true, skill: 'Translation', note: 'Liam, your Spanish pantry signs made our new families feel immediately welcomed!', minutes: 30, createdAt: ago(5800) },
        { id: 't3', matchId: 'seed3', giverId: 'demo-sofia', requesterId: 'demo-jordan', giverName: 'Sofia Rodriguez', requesterName: 'Jordan Lee', isNonprofit: false, skill: 'Tutoring', note: 'Sofia explained quadratic equations so clearly. I got a B+ on my test. Thank you!', minutes: 60, createdAt: ago(7200) }
      ]
    };
  }

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const s = JSON.parse(raw);
        if (s && Array.isArray(s.gifts) && Array.isArray(s.requests) && Array.isArray(s.matches) && Array.isArray(s.thanks)) return s;
      }
    } catch (e) {}
    return seed();
  }

  function createDemoStore() {
    let s = load();
    const listeners = new Set();
    const uid = p => p + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    const role = () => ROLES.find(r => r.id === s.roleId) || ROLES[0];
    function save() { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} }
    function commit() { save(); store.data = s; store.me = role(); store.emit(); }
    const pause = () => new Promise(r => setTimeout(r, 120)); // feels like a real save

    const store = {
      mode: 'demo',
      ROLES,
      me: role(),
      data: s,
      status: 'live',
      onChange(cb) { listeners.add(cb); return () => listeners.delete(cb); },
      emit() { listeners.forEach(cb => { try { cb(store); } catch (e) { console.error(e); } }); },
      async init() { store.emit(); },
      async refresh() { store.emit(); },

      switchRole(id) { s.roleId = id; commit(); },
      reset() { const keep = s.roleId; s = seed(); s.roleId = keep; commit(); },

      async saveProfile() { throw new Error('Profiles are fixed in the demo. Switch roles instead.'); },

      async addGift({ category, description, minutes }) {
        await pause();
        const me = role();
        if (!me.age || me.age < SG.CONFIG.MIN_AGE) throw new Error('SkillGift is only for people aged 13 or older.');
        const g = { id: uid('g'), userId: me.id, giverName: me.name, age: me.age, category, description, minutes, status: 'available', createdAt: new Date().toISOString() };
        s.gifts.unshift(g); commit(); return g;
      },
      async addRequest({ requesterName, isNonprofit, category, description, minutes }) {
        await pause();
        const r = { id: uid('r'), userId: role().id, requesterName, isNonprofit, category, description, minutes, status: 'open', createdAt: new Date().toISOString() };
        s.requests.unshift(r); commit(); return r;
      },
      async deleteGift(id) {
        const g = s.gifts.find(x => x.id === id);
        if (!g || g.userId !== role().id || g.status !== 'available') throw new Error('Only gifts you posted that are still available can be removed.');
        s.gifts = s.gifts.filter(x => x.id !== id); commit();
      },
      async deleteRequest(id) {
        const r = s.requests.find(x => x.id === id);
        if (!r || r.userId !== role().id || r.status !== 'open') throw new Error('Only requests you posted that are still open can be removed.');
        s.requests = s.requests.filter(x => x.id !== id); commit();
      },
      async acceptMatch(requestId, giftId, score, reason) {
        await pause();
        const r = s.requests.find(x => x.id === requestId);
        const g = s.gifts.find(x => x.id === giftId);
        if (!r || !store.canManageRequest(r)) throw new Error('Only the person who posted this request can accept a match.');
        if (r.status !== 'open') throw new Error('This request is no longer open.');
        if (!g || g.status !== 'available') throw new Error('That volunteer was just matched by someone else.');
        r.status = 'matched'; g.status = 'matched';
        const m = { id: uid('m'), giftId, requestId, giverId: g.userId, requesterId: role().id, score, reason, status: 'accepted', createdAt: new Date().toISOString() };
        s.matches.unshift(m); commit(); return m;
      },
      async undoMatch(matchId) {
        const m = s.matches.find(x => x.id === matchId);
        if (!m || m.requesterId !== role().id) throw new Error('Only the requester can undo this match.');
        m.status = 'cancelled';
        const g = s.gifts.find(x => x.id === m.giftId); if (g) g.status = 'available';
        const r = s.requests.find(x => x.id === m.requestId); if (r) r.status = 'open';
        commit();
      },
      async completeMatch(matchId, note) {
        await pause();
        const m = s.matches.find(x => x.id === matchId);
        if (!m || m.requesterId !== role().id) throw new Error('Only the requester can complete this match.');
        if (m.status !== 'accepted') throw new Error('This match is already ' + m.status + '.');
        const g = s.gifts.find(x => x.id === m.giftId);
        const r = s.requests.find(x => x.id === m.requestId);
        m.status = 'completed'; g.status = 'completed'; r.status = 'completed';
        const t = { id: uid('t'), matchId, giverId: g.userId, requesterId: role().id, giverName: g.giverName, requesterName: r.requesterName, isNonprofit: r.isNonprofit, skill: g.category, note, minutes: g.minutes, createdAt: new Date().toISOString() };
        s.thanks.unshift(t); commit(); return t;
      },

      canManageRequest(req) { return !req.userId || req.userId === role().id; },
      canManageMatch(match) { return match.requesterId === role().id; },
      isMine(row) { return row.userId === role().id; }
    };
    return store;
  }

  window.SGDemo = { createDemoStore, ROLES, seed };
})();
