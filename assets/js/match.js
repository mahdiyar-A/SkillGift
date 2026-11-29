/* SkillGift Open-Box Matcher
   ----------------------------------------------------------------
   No AI, no machine learning, no outside service. Just four rules a
   person can check with a calculator:

     Skill fit   up to 40  same category as the request
     Word match  up to 30  shared words (10 each) or related words (5 each)
     Time fit    up to 15  the volunteer offers enough minutes
     Fairness    up to 15  volunteers with fewer thank-yous get a boost,
                           so the same people don't win every time

   Same input always gives the same result, it runs instantly in the
   browser, and every point comes with the words that earned it. */
(function () {
  'use strict';

  const WEIGHTS = { skill: 40, words: 30, time: 15, fair: 15 };

  // Hand-built "related words" groups. Two words in the same group count as related.
  const WORD_GROUPS = [
    ['design', 'flyer', 'poster', 'graphic', 'logo', 'banner', 'brochure', 'canva', 'card', 'visual', 'colorful', 'bright', 'catchy', 'eye', 'catching', 'art', 'drawing', 'illustration', 'instagram', 'social'],
    ['translate', 'translation', 'translator', 'spanish', 'french', 'arabic', 'chinese', 'farsi', 'bilingual', 'language', 'interpret', 'english', 'families'],
    ['sign', 'label', 'handout', 'sheet', 'welcome', 'notice', 'menu'],
    ['tutor', 'tutoring', 'homework', 'math', 'algebra', 'geometry', 'fraction', 'reading', 'science', 'study', 'lesson', 'test', 'kid', 'student', 'school', 'club', 'stuck', 'learn'],
    ['write', 'writing', 'proofread', 'edit', 'grammar', 'newsletter', 'email', 'blog', 'story', 'grant', 'blurb', 'copy', 'boring', 'wording', 'guide'],
    ['tech', 'website', 'web', 'site', 'page', 'online', 'html', 'computer', 'laptop', 'tablet', 'phone', 'wifi', 'form', 'google', 'spreadsheet', 'app', 'broken', 'fix', 'troubleshoot', 'setup', 'donation'],
    ['animal', 'shelter', 'pet', 'dog', 'cat', 'pup', 'adoption', 'adopt', 'rescue', 'foster'],
    ['food', 'pantry', 'bank', 'meal', 'hunger', 'kitchen', 'thanksgiving', 'drive'],
    ['event', 'weekend', 'fair', 'fundraiser', 'festival', 'party', 'gala']
  ];

  // Words that point to a category, used to suggest one while a request is typed.
  const CATEGORY_WORDS = {
    'Design': ['design', 'flyer', 'poster', 'graphic', 'logo', 'banner', 'brochure', 'canva', 'visual', 'colorful', 'catchy', 'eye', 'art', 'drawing', 'illustration', 'instagram'],
    'Translation': ['translate', 'translation', 'translator', 'spanish', 'french', 'arabic', 'chinese', 'farsi', 'bilingual', 'language', 'interpret'],
    'Tutoring': ['tutor', 'tutoring', 'homework', 'math', 'algebra', 'geometry', 'fraction', 'reading', 'science', 'study', 'lesson', 'test', 'stuck'],
    'Writing': ['write', 'writing', 'proofread', 'edit', 'grammar', 'newsletter', 'email', 'blog', 'story', 'grant', 'blurb', 'wording', 'boring'],
    'Tech Help': ['tech', 'website', 'web', 'site', 'online', 'html', 'computer', 'laptop', 'tablet', 'phone', 'wifi', 'form', 'spreadsheet', 'app', 'broken', 'troubleshoot']
  };

  const STOP = new Set(['a', 'an', 'the', 'and', 'or', 'for', 'to', 'of', 'in', 'on', 'with', 'need', 'help', 'our', 'we', 'my', 'is', 'are', 'that', 'this', 'can', 'will', 'small', 'local', 'some', 'from', 'into', 'your', 'you', 'quick', 'short', 'make', 'look', 'something', 'before', 'also', 'more', 'less', 'very', 'them', 'they', 'their', 'have', 'has', 'get', 'out', 'nonprofit', 'nonprofits', 'community', 'volunteer']);

  // Tiny hand-written stemmer: "flyers" -> "flyer", "signs" -> "sign", "fixing" -> "fix".
  function stem(w) {
    if (w.length > 6 && w.endsWith('ing')) return w.slice(0, -3);
    if (w.length > 4 && w.endsWith('ies')) return w.slice(0, -3) + 'y';
    if (w.length > 4 && w.endsWith('es') && /(ch|sh|x|ss)es$/.test(w)) return w.slice(0, -2);
    if (w.length > 3 && w.endsWith('s') && !w.endsWith('ss')) return w.slice(0, -1);
    return w;
  }
  function words(text) {
    const out = [];
    String(text || '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).forEach(w => {
      if (w.length < 3 || STOP.has(w)) return;
      const s = stem(w);
      if (!STOP.has(s) && !out.includes(s)) out.push(s);
    });
    return out;
  }
  const GROUP_OF = new Map();
  WORD_GROUPS.forEach((g, i) => g.forEach(w => { const s = stem(w); if (!GROUP_OF.has(s)) GROUP_OF.set(s, new Set()); GROUP_OF.get(s).add(i); }));
  function related(a, b) {
    const ga = GROUP_OF.get(a), gb = GROUP_OF.get(b);
    if (!ga || !gb) return false;
    for (const g of ga) if (gb.has(g)) return true;
    return false;
  }

  /** Scores one gift against one request. Every factor says why it got its points. */
  function scoreOne(req, gift, thanksCount) {
    // 1. Skill fit
    let skill = 0, skillWhy;
    if (gift.category === req.category) { skill = WEIGHTS.skill; skillWhy = `Both are ${req.category}`; }
    else if (gift.category === 'Other' || req.category === 'Other') { skill = 15; skillWhy = 'Flexible "Other" skill'; }
    else skillWhy = `${gift.category} vs ${req.category}`;

    // 2. Word match
    const rw = words(req.description), gw = words(gift.description);
    const same = rw.filter(w => gw.includes(w));
    const rel = [];
    rw.forEach(w => {
      if (same.includes(w)) return;
      const partner = gw.find(g => related(w, g));
      if (partner) rel.push([w, partner]);
    });
    const wordPts = Math.min(WEIGHTS.words, same.length * 10 + rel.length * 5);
    const wordWhy = same.length || rel.length
      ? [...same.map(w => `“${w}”`), ...rel.map(p => `“${p[0]}”≈“${p[1]}”`)].slice(0, 4).join(', ')
      : 'No shared words';

    // 3. Time fit
    const gm = Number(gift.minutes) || 30, rm = Number(req.minutes) || 30;
    const time = gm >= rm ? WEIGHTS.time : Math.round(WEIGHTS.time * gm / rm);
    const timeWhy = gm >= rm ? `${gm} min covers ${rm}` : `${gm} of ${rm} min`;

    // 4. Fairness
    const n = thanksCount || 0;
    const fair = Math.round(WEIGHTS.fair / (1 + n));
    const fairWhy = n === 0 ? 'No thank-yous yet' : `${n} thank-you${n > 1 ? 's' : ''} already`;

    const score = skill + wordPts + time + fair;
    const bits = [];
    if (skill === WEIGHTS.skill) bits.push(`offers ${req.category}`);
    if (same.length) bits.push(`uses the same words (${same.slice(0, 2).join(', ')})`);
    else if (rel.length) bits.push(`does related work (${rel[0][0]} ≈ ${rel[0][1]})`);
    bits.push(gm >= rm ? `has the full ${rm} minutes` : `can start with ${gm} minutes`);
    if (n === 0) bits.push('is waiting for a first thank-you');

    return {
      gift, score, engine: 'rules',
      matchedWords: same, relatedWords: rel,
      reason: `${gift.giverName} ${bits.join(', ')}.`,
      breakdown: [
        { key: 'skill', label: 'Skill fit', points: skill, max: WEIGHTS.skill, why: skillWhy },
        { key: 'words', label: 'Word match', points: wordPts, max: WEIGHTS.words, why: wordWhy },
        { key: 'time', label: 'Time fit', points: time, max: WEIGHTS.time, why: timeWhy },
        { key: 'fair', label: 'Fairness', points: fair, max: WEIGHTS.fair, why: fairWhy }
      ]
    };
  }

  /** rank(request, gifts, { excludeUserId, thanks, limit }) -> best matches first. */
  function rank(req, gifts, opts) {
    const o = opts || {};
    const thanked = {};
    (o.thanks || []).forEach(t => { const k = t.giverId || t.giverName; thanked[k] = (thanked[k] || 0) + 1; });
    return (gifts || [])
      .filter(g => g.status === 'available' && (!o.excludeUserId || g.userId !== o.excludeUserId))
      .map(g => scoreOne(req, g, thanked[g.userId] || thanked[g.giverName] || 0))
      // Ties go to the volunteer who has waited longest for a thank-you, then by name, so results never jump around.
      .sort((a, b) => b.score - a.score || b.breakdown[3].points - a.breakdown[3].points || String(a.gift.giverName).localeCompare(b.gift.giverName))
      .slice(0, o.limit || 3);
  }

  /** Suggests a category from the words in a request, and says which words decided it. */
  function suggestCategory(text) {
    const w = words(text);
    let best = null, bestHits = [];
    Object.keys(CATEGORY_WORDS).forEach(c => {
      const set = new Set(CATEGORY_WORDS[c].map(stem));
      const hits = w.filter(x => set.has(x));
      if (hits.length > bestHits.length) { best = c; bestHits = hits; }
    });
    return best ? { category: best, words: bestHits } : null;
  }

  window.SG_MATCH = { rank, scoreOne, suggestCategory, words, WEIGHTS, WORD_GROUPS };
})();
