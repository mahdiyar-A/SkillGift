// SkillGift LLM endpoint (Vercel Node function).
// Calls an open-weight model through any OpenAI-compatible API.
// Defaults to Groq (free tier) with the strongest open-weight models it serves:
// MiniMax M2.7 (China), OpenAI gpt-oss-120b (Apache 2.0), Qwen 3.8 27B (Alibaba, China).
// If one is unavailable (preview models come and go), the next one is used.
// The key never reaches the browser.
//
// Vercel env vars:
//   GROQ_API_KEY   required to turn the LLM on (or LLM_API_KEY for another provider)
//   LLM_BASE_URL   optional, default https://api.groq.com/openai/v1
//   LLM_MODEL      optional, comma-separated list tried in order

const BASE_URL = (process.env.LLM_BASE_URL || 'https://api.groq.com/openai/v1').replace(/\/$/, '');
const MODELS = (process.env.LLM_MODEL || 'minimaxai/minimax-m2.7,openai/gpt-oss-120b,qwen/qwen3.8-27b')
  .split(',').map(s => s.trim()).filter(Boolean);
let workingModel = MODELS[0];
const KEY = process.env.GROQ_API_KEY || process.env.Qroq_key || process.env.QROQ_KEY || process.env.GROQ_KEY || process.env.LLM_API_KEY || '';
const CATEGORIES = ['Tutoring', 'Design', 'Writing', 'Translation', 'Tech Help', 'Other'];

// Tiny per-instance rate limit so a public demo can't burn the key.
const hits = new Map();
function limited(ip) {
  const now = Date.now();
  const arr = (hits.get(ip) || []).filter(t => now - t < 60000);
  arr.push(now);
  hits.set(ip, arr);
  return arr.length > 30;
}

const clip = (v, n) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, n);

async function callModel(model, messages, json, maxTokens) {
  const reasoning = /gpt-oss|minimax|qwen3|deepseek-r|glm/i.test(model);
  const res = await fetch(`${BASE_URL}/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${KEY}` },
    body: JSON.stringify({
      model,
      messages,
      temperature: 0.4,
      // reasoning models spend tokens thinking first, so give them room
      max_tokens: reasoning ? maxTokens + 700 : maxTokens,
      ...(/gpt-oss/.test(model) ? { reasoning_effort: 'low' } : {}),
      ...(json ? { response_format: { type: 'json_object' } } : {})
    })
  });
  if (!res.ok) {
    const err = new Error(`LLM ${res.status}: ${(await res.text()).slice(0, 200)}`);
    err.status = res.status;
    throw err;
  }
  const data = await res.json();
  const text = (data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content) || '';
  // Some reasoning models put their thinking inline; keep only the answer.
  return text.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
}

// Try the working model first, then the rest of the list (model retired, renamed, or overloaded).
async function chat(messages, { json = false, maxTokens = 300 } = {}) {
  const order = [workingModel, ...MODELS.filter(m => m !== workingModel)];
  let lastErr;
  for (const model of order) {
    try {
      let out;
      try {
        out = await callModel(model, messages, json, maxTokens);
      } catch (e) {
        // Not every model supports JSON mode; ask again in plain mode (prompts already request JSON).
        if (json && e.status === 400) out = await callModel(model, messages, false, maxTokens);
        else throw e;
      }
      workingModel = model;
      return out;
    } catch (e) {
      lastErr = e;
      if (e.status === 401 || e.status === 403) break; // bad key: no point trying other models
    }
  }
  throw lastErr;
}

function parseJson(text) {
  try { return JSON.parse(text); } catch (e) {}
  const m = String(text).match(/\{[\s\S]*\}/);
  if (m) { try { return JSON.parse(m[0]); } catch (e) {} }
  return null;
}

const SYSTEM = 'You help SkillGift, a safe platform where students aged 13+ donate 15-60 minute skill gifts to nonprofits. Be warm, concise and concrete. Never invent personal details, contact info, links, or facts that are not in the input. Plain text only, no markdown.';

async function explain(body) {
  const r = body.request || {};
  const matches = (Array.isArray(body.matches) ? body.matches : []).slice(0, 3);
  if (!matches.length) return { explanations: [] };
  const list = matches.map((m, i) => `${i + 1}. ${clip(m.name, 40)} (${clip(m.category, 20)}, ${Number(m.minutes) || 30} min, score ${Number(m.score) || 0}): ${clip(m.text, 240)}`).join('\n');
  const prompt = `Request from ${clip(r.org, 60)} (${clip(r.category, 20)}, ${Number(r.minutes) || 30} min): "${clip(r.text, 300)}"\n\nRanked volunteer matches:\n${list}\n\nFor each match, write ONE sentence (max 28 words) telling the nonprofit specifically why this volunteer fits this request. Return JSON: {"explanations": ["...", "..."]} in the same order.`;
  const out = parseJson(await chat([{ role: 'system', content: SYSTEM }, { role: 'user', content: prompt }], { json: true, maxTokens: 400 }));
  const ex = out && Array.isArray(out.explanations) ? out.explanations.map(s => clip(s, 240)).slice(0, matches.length) : [];
  return { explanations: ex };
}

async function polish(body) {
  const text = clip(body.text, 600);
  if (text.length < 8) return { category: null };
  const prompt = `A nonprofit typed this help request: "${text}"\n\nChoose the best category from ${JSON.stringify(CATEGORIES)}, estimate minutes from [15, 30, 60], and rewrite the request as one clear sentence (max 30 words) a teen volunteer would understand. Remove any personal contact info. Return JSON: {"category": "...", "minutes": 30, "description": "..."}`;
  const out = parseJson(await chat([{ role: 'system', content: SYSTEM }, { role: 'user', content: prompt }], { json: true, maxTokens: 200 })) || {};
  return {
    category: CATEGORIES.includes(out.category) ? out.category : null,
    minutes: [15, 30, 60].includes(Number(out.minutes)) ? Number(out.minutes) : null,
    description: out.description ? clip(out.description, 240) : null
  };
}

async function thanks(body) {
  const prompt = `${clip(body.org, 60)} wants to thank ${clip(body.giver, 40)} for ${Number(body.minutes) || 30} minutes of ${clip(body.category, 20)} help.\nThe request was: "${clip(body.request, 240)}"\nThe volunteer offered: "${clip(body.gift, 240)}"\nWrite a heartfelt, specific thank-you note (2 sentences, max 45 words) from the organization to the volunteer. Return JSON: {"note": "..."}`;
  const out = parseJson(await chat([{ role: 'system', content: SYSTEM }, { role: 'user', content: prompt }], { json: true, maxTokens: 160 })) || {};
  return { note: out.note ? clip(out.note, 300) : null };
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'GET') {
    return res.status(200).json({ enabled: !!KEY, model: KEY ? workingModel : null, provider: KEY ? BASE_URL.replace(/^https?:\/\//, '').split('/')[0] : null });
  }
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'Method not allowed' });
  if (!KEY) return res.status(503).json({ ok: false, error: 'LLM not configured' });

  const ip = String(req.headers['x-forwarded-for'] || 'anon').split(',')[0].trim();
  if (limited(ip)) return res.status(429).json({ ok: false, error: 'Slow down a little' });

  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch (e) { body = {}; } }
  body = body || {};

  try {
    const started = Date.now();
    let out;
    if (body.task === 'explain') out = await explain(body);
    else if (body.task === 'polish') out = await polish(body);
    else if (body.task === 'thanks') out = await thanks(body);
    else return res.status(400).json({ ok: false, error: 'Unknown task' });
    return res.status(200).json({ ok: true, model: workingModel, ms: Date.now() - started, ...out });
  } catch (e) {
    console.error('[api/ai]', e);
    return res.status(502).json({ ok: false, error: 'AI service unavailable' });
  }
};
