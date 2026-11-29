/* SkillGift demo store: same interface as the live store, but everything stays in this browser.
   Two ready-made accounts: Maya (volunteer) and Riverdale Animal Shelter (organization). */
(function () {
  'use strict';
  const KEY = 'sg_demo_v5';
  const DEMO_USERS = { volunteer: 'u-maya', organization: 'u-riverdale' };

  const H = 3600e3, D = 24 * H;
  // Whole days from today at a friendly hour (10 AM); smaller offsets stay exact.
  const at = ms => { const d = new Date(Date.now() + ms); if (Math.abs(ms) >= D) d.setHours(10 + (Math.abs(Math.round(ms / D)) % 3) * 2, 0, 0, 0); return d.toISOString(); };
  let n = 0;
  const id = p => `${p}-${Date.now().toString(36)}-${(n++).toString(36)}`;

  const CITY_PROV = { Calgary: 'AB', Edmonton: 'AB', Vancouver: 'BC' };
  function seed() {
    const profiles = [
      { id: 'u-maya', role: 'volunteer', name: 'Maya Chen', location: 'Calgary', about: 'Design student who loves making posters for good causes. Weekends are free!', skills: ['Graphic design', 'Canva', 'Photography', 'Dog walking'] },
      { id: 'u-liam', role: 'volunteer', name: 'Liam Patel', location: 'Calgary', about: 'Bilingual English and Spanish. Happy to translate signs and handouts.', skills: ['Spanish translation', 'Food sorting', 'Event setup'] },
      { id: 'u-sofia', role: 'volunteer', name: 'Sofia Rodriguez', location: 'Edmonton', about: 'Patient math tutor, grades 5 to 10.', skills: ['Math tutoring', 'Homework help', 'Reading help'] },
      { id: 'u-noah', role: 'volunteer', name: 'Noah Kim', location: 'Calgary', about: 'I fix websites and help people with tech.', skills: ['Web development', 'IT support', 'Spreadsheets'] },
      { id: 'u-aisha', role: 'volunteer', name: 'Aisha Mohammed', location: 'Vancouver', about: 'Writer and editor. I can make any newsletter shine.', skills: ['Writing', 'Editing', 'Grant writing', 'Arabic translation'] },
      { id: 'u-ben', role: 'volunteer', name: 'Ben Tremblay', location: 'Calgary', about: 'Strong back, good driver, early riser.', skills: ['Moving help', 'Driving', 'Event setup', 'Cooking'] },
      { id: 'u-riverdale', role: 'organization', name: 'Riverdale Animal Shelter', location: 'Calgary', about: 'Small nonprofit shelter finding homes for dogs and cats since 2009.', skills: ['Graphic design', 'Dog walking', 'Web development', 'Animal care'] },
      { id: 'u-harbor', role: 'organization', name: 'Harbor Community Food Bank', location: 'Calgary', about: 'Feeding 400 families a week. Always grateful for helping hands.', skills: ['Food sorting', 'Spanish translation', 'Driving'] },
      { id: 'u-bright', role: 'organization', name: 'BrightFuture Literacy', location: 'Edmonton', about: 'Free tutoring and reading programs for kids.', skills: ['Reading help', 'Math tutoring', 'Graphic design'] }
    ].map(p => ({ avatarUrl: '', createdAt: at(-60 * D), province: CITY_PROV[p.location] || '', ...p }));

    const opportunities = [
      { id: 'o-flyer', orgId: 'u-riverdale', title: 'Design our adoption day flyer', description: 'We need a bright, simple flyer and an Instagram post for our Saturday adoption day. We will send photos of the dogs.', skills: ['Graphic design', 'Canva'], location: 'Calgary', startsAt: at(4 * D), hours: 2, spots: 1, status: 'open' },
      { id: 'o-website', orgId: 'u-riverdale', title: 'Fix the donate button on our website', description: 'Our donate page looks broken on phones. Probably a quick fix for someone who knows web stuff.', skills: ['Web development'], location: 'Calgary', startsAt: at(6 * D), hours: 1.5, spots: 1, status: 'open' },
      { id: 'o-walk', orgId: 'u-riverdale', title: 'Weekend dog walking crew', description: 'Walk our shelter dogs around the park. Leashes and treats provided.', skills: ['Dog walking', 'Animal care'], location: 'Calgary', startsAt: at(-1 * D), hours: 3, spots: 3, status: 'open' },
      { id: 'o-turkey', orgId: 'u-harbor', title: 'Thanksgiving food drive: sorting & signs', description: 'Sort donated food and translate our pickup signs into Spanish.', skills: ['Food sorting', 'Spanish translation'], location: 'Calgary', startsAt: at(2 * D), hours: 4, spots: 4, status: 'open' },
      { id: 'o-delivery', orgId: 'u-harbor', title: 'Deliver food boxes to seniors', description: 'Drive boxes to 8 homes. Must have a license.', skills: ['Driving'], location: 'Calgary', startsAt: at(8 * D), hours: 3, spots: 2, status: 'open' },
      { id: 'o-newsletter', orgId: 'u-bright', title: 'Design a header for our newsletter', description: 'A friendly header image for our monthly parent newsletter.', skills: ['Graphic design'], location: 'Edmonton', startsAt: at(5 * D), hours: 1, spots: 1, status: 'open' },
      { id: 'o-reading', orgId: 'u-bright', title: 'Reading buddies after school', description: 'Read with grade 2 kids for an hour.', skills: ['Reading help'], location: 'Edmonton', startsAt: at(-12 * D), hours: 2, spots: 2, status: 'done' },
      { id: 'o-poster', orgId: 'u-harbor', title: 'Poster for our winter coat drive', description: 'One poster for the lobby and one for social media.', skills: ['Graphic design'], location: 'Calgary', startsAt: at(-20 * D), hours: 2, spots: 1, status: 'done' },
      { id: 'o-sort', orgId: 'u-harbor', title: 'Saturday pantry sorting', description: 'Sort and shelve donations.', skills: ['Food sorting'], location: 'Calgary', startsAt: at(-9 * D), hours: 3, spots: 3, status: 'done' },
      { id: 'o-photos', orgId: 'u-riverdale', title: 'Photos of our adoptable cats', description: 'Take nice photos of 10 cats for the website.', skills: ['Photography'], location: 'Calgary', startsAt: at(-30 * D), hours: 2, spots: 1, status: 'done' }
    ].map(o => ({ createdAt: at(-2 * D), province: CITY_PROV[o.location] || '', ...o }));

    const A = (opportunityId, volunteerId, kind, status) => ({ id: id('a'), opportunityId, volunteerId, kind, status, createdAt: at(-D) });
    const applications = [
      A('o-flyer', 'u-aisha', 'applied', 'pending'),
      A('o-website', 'u-noah', 'invited', 'pending'),
      A('o-walk', 'u-maya', 'applied', 'accepted'),
      A('o-walk', 'u-ben', 'applied', 'accepted'),
      A('o-turkey', 'u-liam', 'applied', 'accepted'),
      A('o-newsletter', 'u-maya', 'invited', 'pending'),
      A('o-reading', 'u-sofia', 'applied', 'completed'),
      A('o-poster', 'u-maya', 'applied', 'completed'),
      A('o-sort', 'u-liam', 'applied', 'completed'),
      A('o-sort', 'u-ben', 'invited', 'completed'),
      A('o-photos', 'u-maya', 'invited', 'completed')
    ];
    const R = (opportunityId, fromId, toId, rating, difficulty, skillMatch, comment, ago) => ({ id: id('r'), opportunityId, fromId, toId, rating, difficulty, skillMatch, comment, createdAt: at(-ago * D) });
    const reviews = [
      R('o-poster', 'u-harbor', 'u-maya', 5, 2, 5, 'Thank you Maya! The poster brought in 60 coats in one week.', 19),
      R('o-poster', 'u-maya', 'u-harbor', 5, 2, 5, 'Super clear brief and so appreciative. Would help again!', 19),
      R('o-photos', 'u-riverdale', 'u-maya', 5, 3, 4, 'Your photos helped 4 cats get adopted. We are so thankful!', 29),
      R('o-photos', 'u-maya', 'u-riverdale', 5, 3, 4, 'The cats were adorable and the team was so welcoming.', 29),
      R('o-reading', 'u-bright', 'u-sofia', 5, 2, 5, 'The kids already ask when Sofia is coming back.', 11),
      R('o-reading', 'u-sofia', 'u-bright', 4, 2, 4, 'Lovely team. A bit noisy, but so worth it.', 11),
      R('o-sort', 'u-harbor', 'u-liam', 5, 3, 4, 'Liam sorted 300 cans and translated our signs on the spot. Thank you!', 8),
      R('o-sort', 'u-harbor', 'u-ben', 4, 3, 4, 'Thanks Ben for all the heavy lifting!', 8),
      R('o-sort', 'u-ben', 'u-harbor', 5, 4, 4, 'Hard work but a great crew.', 8)
    ];
    const comments = [
      { id: id('c'), opportunityId: 'o-flyer', authorId: 'u-aisha', body: 'Should the flyer include the shelter address?', createdAt: at(-20 * H) },
      { id: id('c'), opportunityId: 'o-flyer', authorId: 'u-riverdale', body: 'Yes please, and our Instagram handle.', createdAt: at(-18 * H) },
      { id: id('c'), opportunityId: 'o-turkey', authorId: 'u-liam', body: 'I can bring two friends who speak Spanish too!', createdAt: at(-5 * H) }
    ];
    return { profiles, opportunities, applications, reviews, comments, meId: DEMO_USERS.volunteer };
  }

  function createDemoStore() {
    let db;
    try { db = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { db = null; }
    if (!db || !db.profiles) db = seed();
    const subs = new Set();
    const save = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) {} subs.forEach(cb => cb()); };
    const me = () => db.profiles.find(p => p.id === db.meId);
    const fail = msg => { throw new Error(msg); };
    const later = v => new Promise(r => setTimeout(() => r(v), 120));

    const store = {
      mode: 'demo',
      status: 'demo',
      get me() { return me(); },
      get myProfiles() { return me() ? [me()] : []; },
      data: () => db,
      subscribe(cb) { subs.add(cb); return () => subs.delete(cb); },
      async init() { save(); },
      useAccount(role) { db.meId = DEMO_USERS[role] || db.meId; save(); },
      reset() { const role = me().role; db = seed(); db.meId = DEMO_USERS[role]; save(); },

      async saveProfile(patch) { Object.assign(me(), patch); save(); return later(me()); },
      async uploadAvatar(file) {
        const url = await SG.resizeImage(file, 256);
        me().avatarUrl = url; save(); return url;
      },
      async createOpportunity(o) {
        if (me().role !== 'organization') fail('Only organizations can post opportunities.');
        const row = { id: id('o'), orgId: me().id, status: 'open', createdAt: new Date().toISOString(), ...o };
        db.opportunities.unshift(row); save(); return later(row);
      },
      async deleteOpportunity(oid) {
        db.opportunities = db.opportunities.filter(o => !(o.id === oid && o.orgId === me().id));
        db.applications = db.applications.filter(a => a.opportunityId !== oid); save(); return later();
      },
      async apply(oid) {
        if (me().role !== 'volunteer') fail('Switch to a volunteer account to apply.');
        if (db.applications.some(a => a.opportunityId === oid && a.volunteerId === me().id)) fail('You already applied.');
        db.applications.push({ id: id('a'), opportunityId: oid, volunteerId: me().id, kind: 'applied', status: 'pending', createdAt: new Date().toISOString() });
        save(); return later();
      },
      async invite(oid, vid) {
        if (db.applications.some(a => a.opportunityId === oid && a.volunteerId === vid)) fail('They are already on this opportunity.');
        db.applications.push({ id: id('a'), opportunityId: oid, volunteerId: vid, kind: 'invited', status: 'pending', createdAt: new Date().toISOString() });
        save(); return later();
      },
      async withdraw(aid) { db.applications = db.applications.filter(a => !(a.id === aid && a.status === 'pending')); save(); return later(); },
      async respond(aid, accept) {
        const a = db.applications.find(x => x.id === aid);
        const o = a && db.opportunities.find(x => x.id === a.opportunityId);
        if (!a || !o || a.status !== 'pending') fail('This was already answered.');
        if (a.kind === 'applied' && o.orgId !== me().id) fail('Only the organization can answer this application.');
        if (a.kind === 'invited' && a.volunteerId !== me().id) fail('Only the invited volunteer can answer this invite.');
        if (accept && SGC.oppState(db, o).spotsLeft <= 0) fail('All spots are already filled.');
        a.status = accept ? 'accepted' : 'declined'; save(); return later();
      },
      async complete(oid) {
        const o = db.opportunities.find(x => x.id === oid && x.orgId === me().id);
        if (!o) fail('Only the organization that posted this can mark it done.');
        const apps = db.applications.filter(a => a.opportunityId === oid);
        if (!apps.some(a => a.status === 'accepted')) fail('Accept at least one volunteer first.');
        apps.forEach(a => { if (a.status === 'accepted') a.status = 'completed'; else if (a.status === 'pending') a.status = 'declined'; });
        o.status = 'done'; save(); return later();
      },
      async review(r) {
        if (db.reviews.some(x => x.opportunityId === r.opportunityId && x.fromId === me().id && x.toId === r.toId)) fail('You already reviewed this.');
        db.reviews.unshift({ id: id('r'), fromId: me().id, createdAt: new Date().toISOString(), ...r }); save(); return later();
      },
      async comment(oid, body) {
        db.comments.push({ id: id('c'), opportunityId: oid, authorId: me().id, body, createdAt: new Date().toISOString() }); save(); return later();
      },
      async deleteComment(cid) { db.comments = db.comments.filter(c => !(c.id === cid && c.authorId === me().id)); save(); return later(); },
      async signOut() {}
    };
    return store;
  }

  window.SGDemo = { createDemoStore, seed, DEMO_USERS };
})();
