/* SkillGift core rules: skill list, points, levels, leaderboard and simple matching.
   No AI. Everything here is plain arithmetic you can check by hand. */
(function () {
  'use strict';

  // A big starter list. People can also add any custom skill.
  const SKILL_GROUPS = {
    'Creative': ['Graphic design', 'Canva', 'Photography', 'Video editing', 'Illustration', 'Social media'],
    'Languages': ['Spanish translation', 'French translation', 'Arabic translation', 'Mandarin translation', 'Farsi translation', 'Sign language (ASL)'],
    'Teaching': ['Math tutoring', 'Reading help', 'Science tutoring', 'Homework help', 'Coding for kids', 'ESL conversation'],
    'Tech': ['Web development', 'IT support', 'Spreadsheets', 'Data entry', 'Google Workspace'],
    'Writing': ['Writing', 'Editing', 'Grant writing', 'Newsletters'],
    'Hands-on': ['Event setup', 'Food sorting', 'Cooking', 'Gardening', 'Cleanup', 'Moving help', 'Driving'],
    'Care': ['Dog walking', 'Animal care', 'Senior companionship', 'Childcare'],
    'Business': ['Fundraising', 'Marketing', 'Bookkeeping', 'Customer service']
  };
  const ALL_SKILLS = Object.values(SKILL_GROUPS).flat();
  const POPULAR = ['Graphic design', 'Spanish translation', 'Math tutoring', 'Web development', 'Writing', 'Event setup', 'Food sorting', 'Dog walking', 'Photography', 'Driving', 'Social media', 'Cooking'];

  // Canada only: provinces and territories.
  const PROVINCES = [['AB', 'Alberta'], ['BC', 'British Columbia'], ['MB', 'Manitoba'], ['NB', 'New Brunswick'], ['NL', 'Newfoundland and Labrador'], ['NS', 'Nova Scotia'], ['NT', 'Northwest Territories'], ['NU', 'Nunavut'], ['ON', 'Ontario'], ['PE', 'Prince Edward Island'], ['QC', 'Quebec'], ['SK', 'Saskatchewan'], ['YT', 'Yukon']];
  const provinceName = code => (PROVINCES.find(p => p[0] === code) || [])[1] || '';
  const place = x => [x && x.location, x && x.province].filter(Boolean).join(', ');

  // Points: shown on the leaderboard page exactly like this.
  const POINTS = { perJob: 20, perStar: 4, perHour: 5 };
  const LEVELS = [
    { min: 0, name: 'Newcomer' },
    { min: 50, name: 'Helper' },
    { min: 150, name: 'Champion' },
    { min: 400, name: 'Legend' }
  ];
  function levelFor(points) {
    let l = LEVELS[0];
    LEVELS.forEach(x => { if (points >= x.min) l = x; });
    const next = LEVELS[LEVELS.indexOf(l) + 1] || null;
    return { ...l, next };
  }

  const norm = s => String(s || '').trim().toLowerCase();
  const sameText = (a, b) => norm(a) && norm(a) === norm(b);
  const avg = arr => arr.length ? Math.round(arr.reduce((s, x) => s + x, 0) / arr.length * 10) / 10 : null;

  function oppState(data, opp) {
    const apps = data.applications.filter(a => a.opportunityId === opp.id);
    const taken = apps.filter(a => a.status === 'accepted' || a.status === 'completed');
    return {
      apps,
      accepted: taken,
      pending: apps.filter(a => a.status === 'pending'),
      spotsLeft: Math.max(0, opp.spots - taken.length),
      isPast: new Date(opp.startsAt).getTime() < Date.now()
    };
  }

  /** History and numbers for one account. */
  function statsFor(data, profileId) {
    const p = data.profiles.find(x => x.id === profileId);
    const received = data.reviews.filter(r => r.toId === profileId);
    const given = data.reviews.filter(r => r.fromId === profileId);
    if (p && p.role === 'organization') {
      const posts = data.opportunities.filter(o => o.orgId === profileId);
      const done = posts.filter(o => o.status === 'done');
      const helped = data.applications.filter(a => a.status === 'completed' && done.some(o => o.id === a.opportunityId));
      return {
        role: 'organization', posts, done, helpers: helped.length,
        received, given, rating: avg(received.map(r => r.rating)),
        difficulty: avg(received.map(r => r.difficulty).filter(Boolean)),
        skillMatch: avg(received.map(r => r.skillMatch).filter(Boolean)),
        givenAvg: avg(given.map(r => r.rating))
      };
    }
    const jobs = data.applications
      .filter(a => a.volunteerId === profileId && a.status === 'completed')
      .map(a => data.opportunities.find(o => o.id === a.opportunityId))
      .filter(Boolean)
      .sort((a, b) => new Date(b.startsAt) - new Date(a.startsAt));
    const fromOrgs = received.filter(r => jobs.some(o => o.id === r.opportunityId && o.orgId === r.fromId));
    const hours = jobs.reduce((s, o) => s + Number(o.hours || 0), 0);
    const stars = fromOrgs.reduce((s, r) => s + r.rating, 0);
    const points = jobs.length * POINTS.perJob + Math.round(hours * POINTS.perHour) + stars * POINTS.perStar;
    return {
      role: 'volunteer', jobs, hours, stars, points, level: levelFor(points),
      received, given, rating: avg(received.map(r => r.rating)),
      breakdown: { jobs: jobs.length * POINTS.perJob, hours: Math.round(hours * POINTS.perHour), stars: stars * POINTS.perStar }
    };
  }

  /** Volunteers ranked by points (0-point accounts are not ranked). Filter by skill, province, city and/or a search text. */
  function leaderboard(data, filter) {
    const f = filter || {};
    return data.profiles
      .filter(p => p.role === 'volunteer')
      .filter(p => !f.skill || p.skills.some(s => sameText(s, f.skill)))
      .filter(p => !f.location || sameText(p.location, f.location))
      .filter(p => !f.province || p.province === f.province)
      .filter(p => !f.q || [p.name, p.location, ...(p.skills || [])].some(t => norm(t).includes(norm(f.q))))
      .map(p => ({ profile: p, ...statsFor(data, p.id) }))
      .filter(row => row.points > 0) // you get ranked after your first finished job
      .sort((a, b) => b.points - a.points || b.jobs.length - a.jobs.length || a.profile.name.localeCompare(b.profile.name))
      .map((row, i) => ({ ...row, rank: i + 1 }));
  }
  function rankOf(data, profileId) {
    const row = leaderboard(data).find(r => r.profile.id === profileId);
    return row ? row.rank : null;
  }

  /** How well a volunteer fits an opportunity: shared skills and same city. */
  function fit(volunteer, opp) {
    const mine = (volunteer && volunteer.skills) || [];
    const shared = opp.skills.filter(s => mine.some(m => sameText(m, s)));
    const sameCity = !!(volunteer && sameText(volunteer.location, opp.location));
    return { shared, sameCity, score: shared.length * 10 + (sameCity ? 5 : 0) };
  }

  function uniqueSorted(list) {
    const seen = new Map();
    list.forEach(x => { const k = norm(x); if (k && !seen.has(k)) seen.set(k, String(x).trim()); });
    return [...seen.values()].sort((a, b) => a.localeCompare(b));
  }
  function locations(data, province) { const inProv = x => !province || x.province === province; return uniqueSorted([...data.profiles.filter(inProv).map(p => p.location), ...data.opportunities.filter(inProv).map(o => o.location)]); }
  function skillsInUse(data) { return uniqueSorted([...data.profiles.flatMap(p => p.skills), ...data.opportunities.flatMap(o => o.skills)]); }

  function fmtDate(iso) {
    const d = new Date(iso);
    return d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }) + ' · ' + d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  }
  function stars(n) {
    const v = Math.round(Number(n) || 0);
    return '★★★★★'.slice(0, v) + '☆☆☆☆☆'.slice(0, 5 - v);
  }

  window.SGC = { PROVINCES, provinceName, place, SKILL_GROUPS, ALL_SKILLS, POPULAR, POINTS, LEVELS, levelFor, oppState, statsFor, leaderboard, rankOf, fit, locations, skillsInUse, fmtDate, stars, sameText };
})();
