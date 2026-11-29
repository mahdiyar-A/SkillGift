/* SkillGift AI layer
   1. On-device semantic embeddings (open-source BAAI bge-small-en-v1.5 via Transformers.js,
      falling back to all-MiniLM-L6-v2).
      Runs in the browser, so it needs no API key and sends no data anywhere.
   2. Hybrid ranker: semantic similarity + keyword/synonym overlap + category fit
      + time fit + a fairness boost for volunteers who haven't been thanked yet.
   3. LLM helpers (open-weight model behind /api/ai): match explanations,
      request auto-categorizing, thank-you drafts. Every LLM call has a
      deterministic fallback so the demo never breaks. */
(function () {
  'use strict';

  const TRANSFORMERS_URL = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.0.2';
  // Strongest small open embedding model that runs well in a browser, then a lighter fallback.
  const EMBED_MODELS = [
    { id: 'Xenova/bge-small-en-v1.5', label: 'bge-small · on-device', pooling: 'cls', queryPrefix: 'Represent this sentence for searching relevant passages: ' },
    { id: 'Xenova/all-MiniLM-L6-v2', label: 'MiniLM-L6 · on-device', pooling: 'mean', queryPrefix: '' }
  ];
  let active = EMBED_MODELS[0];

  const listeners = new Set();
  const cache = new Map();
  let extractor = null;
  let loading = null;
  const state = { embed: 'idle', progress: 0, llm: 'unknown', llmModel: null, error: null };

  function emit() { listeners.forEach(cb => { try { cb(state); } catch (e) {} }); }
  function onStatus(cb) { listeners.add(cb); cb(state); return () => listeners.delete(cb); }

  // ------------------------------------------------------------ embeddings
  function loadModel() {
    if (loading) return loading;
    state.embed = 'loading'; state.progress = 0; emit();
    loading = (async () => {
      try {
        const tf = await import(TRANSFORMERS_URL);
        tf.env.allowLocalModels = false;
        let lastErr = null;
        for (const m of EMBED_MODELS) {
          const files = {};
          try {
            extractor = await tf.pipeline('feature-extraction', m.id, {
              dtype: 'q8',
              progress_callback: p => {
                if (p && p.file && typeof p.loaded === 'number' && p.total) {
                  files[p.file] = [p.loaded, p.total];
                  const vals = Object.values(files);
                  const loaded = vals.reduce((s, v) => s + v[0], 0), total = vals.reduce((s, v) => s + v[1], 0);
                  const pct = Math.round(loaded / total * 100);
                  if (pct !== state.progress) { state.progress = pct; emit(); }
                }
              }
            });
            active = m;
            api.MODEL_LABEL = m.label; api.EMBED_MODEL = m.id;
            break;
          } catch (e) { lastErr = e; extractor = null; }
        }
        if (!extractor) throw lastErr || new Error('no embedding model');
        state.embed = 'ready'; state.progress = 100; emit();
        return true;
      } catch (e) {
        console.warn('[SkillGift AI] embedding model unavailable, using keyword engine', e);
        state.embed = 'unavailable'; state.error = String(e && e.message || e); emit();
        return false;
      }
    })();
    return loading;
  }

  async function embed(texts) {
    if (!extractor) throw new Error('model not ready');
    const todo = [...new Set(texts.filter(t => !cache.has(t)))];
    if (todo.length) {
      const out = await extractor(todo, { pooling: active.pooling, normalize: true });
      const dim = out.dims[out.dims.length - 1];
      todo.forEach((t, i) => cache.set(t, out.data.slice(i * dim, (i + 1) * dim)));
    }
    return texts.map(t => cache.get(t));
  }
  function cosine(a, b) { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; }
  const clamp01 = x => Math.max(0, Math.min(1, x));

  const giftText = g => `${g.category}: ${g.description}`;
  const reqText = r => `${active.queryPrefix}${r.category}: ${r.description}`;

  // ------------------------------------------------------------ hybrid ranker
  /**
   * rank(request, gifts, { excludeUserId, thanks }) -> top 3
   * Each result: { gift, score, breakdown: [{key,label,points,max}], reason, engine, similarity }
   */
  async function rank(req, gifts, opts) {
    const o = opts || {};
    const lexical = SG.computeMatches(req, gifts, o.excludeUserId); // already top 3 by keyword engine
    const pool = gifts.filter(g => g.status === 'available' && (!o.excludeUserId || g.userId !== o.excludeUserId));
    if (!pool.length) return [];

    const thanked = {};
    (o.thanks || []).forEach(t => { const k = (t.giverId || t.giverName); thanked[k] = (thanked[k] || 0) + 1; });

    let sims = null;
    if (state.embed === 'ready') {
      try {
        const [rv, ...gv] = await embed([reqText(req), ...pool.map(giftText)]);
        sims = gv.map(v => cosine(rv, v));
      } catch (e) { console.warn('[SkillGift AI] embed failed', e); }
    }

    if (!sims) {
      return lexical.map(m => ({
        gift: m.gift,
        score: m.score,
        engine: 'keyword',
        similarity: null,
        reason: m.reason,
        breakdown: [
          { key: 'cat', label: 'Category', points: m.breakdown.catPts, max: 50 },
          { key: 'kw', label: 'Keywords', points: m.breakdown.kwPts, max: 30 },
          { key: 'time', label: 'Time fit', points: m.breakdown.timePts, max: 20 }
        ]
      }));
    }

    // Model-agnostic calibration: compare each gift to the pool's median similarity,
    // so the score means "how much better than a typical volunteer" for any embedding model.
    const sorted = [...sims].sort((a, b) => a - b);
    const median = sorted[Math.floor(sorted.length / 2)];
    const lo = sorted.length > 2 ? median - 0.02 : sorted[0] - 0.05;
    const hi = Math.max(sorted[sorted.length - 1], lo + 0.15);
    const semScale = s => clamp01((s - lo) / (hi - lo));
    const scored = pool.map((gift, i) => {
      const lex = SG.computeMatches(req, [gift], null)[0];
      const sem = Math.round(semScale(sims[i]) * 45);
      const cat = gift.category === req.category ? 25 : (gift.category === 'Other' || req.category === 'Other') ? 8 : 0;
      const kw = Math.round(lex.breakdown.kwPts / 30 * 15);
      const time = Number(gift.minutes) >= Number(req.minutes) ? 10 : 5;
      const done = thanked[gift.userId || gift.giverName] || 0;
      const fair = Math.round(5 / (1 + done));
      const score = Math.min(100, Math.max(5, sem + cat + kw + time + fair));
      const bits = [];
      if (sem >= 30) bits.push('describes very similar work');
      else if (sem >= 15) bits.push('describes related work');
      if (cat === 25) bits.push(`is a ${req.category} volunteer`);
      if (kw >= 8) bits.push('shares key words');
      bits.push(time === 10 ? `fits the ${req.minutes}-min window` : `can start with ${gift.minutes} min`);
      if (done === 0) bits.push('is new and ready for a first thank-you');
      return {
        gift, score, engine: 'semantic', similarity: sims[i],
        reason: `${gift.giverName} ${bits.join(', ')}.`,
        breakdown: [
          { key: 'sem', label: 'Meaning (AI)', points: sem, max: 45 },
          { key: 'cat', label: 'Category', points: cat, max: 25 },
          { key: 'kw', label: 'Keywords', points: kw, max: 15 },
          { key: 'time', label: 'Time fit', points: time, max: 10 },
          { key: 'fair', label: 'Fairness', points: fair, max: 5 }
        ]
      };
    });
    return scored.sort((a, b) => b.score - a.score).slice(0, 3);
  }

  // ------------------------------------------------------------ zero-shot category
  const CATEGORY_PROTOTYPES = {
    'Tutoring': 'tutoring homework help math reading science lessons studying test prep teaching kids',
    'Design': 'graphic design flyer poster logo social media image canva banner visual art',
    'Writing': 'writing proofreading editing newsletter grant blog article copy grammar',
    'Translation': 'translate translation spanish french arabic language bilingual signs interpreting',
    'Tech Help': 'website computer tech wifi spreadsheet google forms app setup troubleshooting code',
    'Other': 'general help organizing events errands miscellaneous'
  };
  async function suggestCategory(text) {
    const t = String(text || '').trim();
    if (t.length < 8) return null;
    if (state.embed === 'ready') {
      try {
        const cats = Object.keys(CATEGORY_PROTOTYPES);
        const [tv, ...cv] = await embed([active.queryPrefix + t, ...cats.map(c => CATEGORY_PROTOTYPES[c])]);
        const sims = cv.map(v => cosine(tv, v));
        let best = 0; sims.forEach((s, i) => { if (s > sims[best]) best = i; });
        const second = Math.max(...sims.filter((_, i) => i !== best));
        return { category: cats[best], confidence: clamp01((sims[best] - second) * 10), source: 'embeddings' };
      } catch (e) {}
    }
    // keyword fallback
    const toks = SG.tokenize(t);
    let best = null, bestHits = 0;
    Object.entries(CATEGORY_PROTOTYPES).forEach(([c, p]) => {
      const set = new Set(p.split(' '));
      const hits = toks.filter(x => set.has(x)).length;
      if (hits > bestHits) { best = c; bestHits = hits; }
    });
    return best ? { category: best, confidence: Math.min(1, bestHits / 3), source: 'keywords' } : null;
  }

  // ------------------------------------------------------------ LLM (server-side, open-weight)
  async function llm(task, payload, timeoutMs) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs || 9000);
    try {
      const res = await fetch('/api/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ task, ...payload }),
        signal: ctrl.signal
      });
      if (!res.ok) return null;
      const data = await res.json();
      return data && data.ok ? data : null;
    } catch (e) { return null; }
    finally { clearTimeout(timer); }
  }

  async function checkLLM() {
    try {
      const res = await fetch('/api/ai', { method: 'GET' });
      const data = res.ok ? await res.json() : null;
      state.llm = data && data.enabled ? 'ready' : 'off';
      state.llmModel = data && data.model || null;
    } catch (e) { state.llm = 'off'; }
    emit();
    return state.llm === 'ready';
  }

  /** Friendly one-sentence explanations for the top matches (LLM, else the ranker's reason). */
  async function explainMatches(req, results) {
    if (state.llm !== 'ready' || !results.length) return null;
    const data = await llm('explain', {
      request: { org: req.requesterName, category: req.category, minutes: req.minutes, text: req.description },
      matches: results.map(m => ({ name: m.gift.giverName, category: m.gift.category, minutes: m.gift.minutes, text: m.gift.description, score: m.score }))
    });
    return data && Array.isArray(data.explanations) ? data.explanations : null;
  }

  /** Turns a messy request into category + minutes + a clearer description. */
  async function polishRequest(text) {
    if (state.llm === 'ready') {
      const data = await llm('polish', { text: String(text).slice(0, 600), categories: SG.CATEGORIES });
      if (data && data.category) return { ...data, source: 'llm' };
    }
    const s = await suggestCategory(text);
    return s ? { category: s.category, minutes: null, description: null, source: s.source } : null;
  }

  async function draftThanks(gift, req) {
    if (state.llm !== 'ready') return null;
    const data = await llm('thanks', { giver: gift.giverName, org: req.requesterName, category: gift.category, minutes: gift.minutes, request: req.description, gift: gift.description });
    return data && data.note ? data.note : null;
  }

  function badge() {
    if (state.embed === 'ready') return { tone: 'green', text: `🧠 ${active.label}` };
    if (state.embed === 'loading') return { tone: 'amber', text: `🧠 Loading AI model ${state.progress || 0}%` };
    if (state.embed === 'unavailable') return { tone: 'slate', text: 'Keyword engine (AI offline)' };
    return { tone: 'slate', text: '🧠 AI idle' };
  }

  const api = { state, onStatus, loadModel, rank, suggestCategory, explainMatches, polishRequest, draftThanks, checkLLM, badge, MODEL_LABEL: active.label, EMBED_MODEL: active.id };
  window.SG_AI = api;
})();
