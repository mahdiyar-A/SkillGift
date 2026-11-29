# SkillGift

> "Don't just say thanks, give something back."

Students aged 13+ donate 15 to 60 minute **skill gifts** (design, translation, tutoring, writing, tech help) and SkillGift's **AI matching** connects them with nonprofits that need exactly that.

## Pages

| Page | What it is |
| --- | --- |
| `/` (index.html) | Landing page with a live AI matching playground and impact numbers synced from the database |
| `/demo` (demo.html) | No-sign-up demo with one-click roles (nonprofit, teen volunteer, student, under-13 test). Data stays in the browser |
| `/login` (login.html) | Email + password sign in / sign up (volunteer or organization, age 13+) |
| `/app` (app.html) | The real app: your own gifts, requests, matches, thank-you notes and certificate. Synced live with Supabase |

## How the AI works

1. **Semantic embeddings, on-device.** BAAI's open-source `bge-small-en-v1.5` runs in the browser via Transformers.js (falls back to `all-MiniLM-L6-v2`). No API key; no text leaves the device.
2. **Hybrid, explainable ranker** (`assets/js/ai.js`): meaning similarity 45 + category fit 25 + keyword/synonym overlap 15 + time fit 10 + fairness 5 (boosts volunteers who haven't been thanked yet). Similarity is calibrated against the pool median, so it works with any embedding model.
3. **Zero-shot categorizing.** Typing a request suggests a category live, using embeddings.
4. **Open-weight LLMs** (`api/ai.js`, a Vercel function): writes "why this match" explanations, tidies messy requests and drafts thank-you notes. The default chain is `minimaxai/minimax-m2.7`, then `openai/gpt-oss-120b`, then `qwen/qwen3.8-27b` on Groq. The key stays on the server.
5. **Never breaks on stage.** If the model can't load or no key is set, a deterministic keyword + synonym engine and template text take over.

## Setup

### 1. Database (Supabase)
1. Open your Supabase project, then **SQL Editor**, then **New query**.
2. Paste all of `supabase_schema.sql` and click **Run**. It is safe to re-run and upgrades the old schema in place.
3. Go to **Authentication**, then **URL Configuration**. Set **Site URL** to your Vercel URL (e.g. `https://skillgift.vercel.app`) and add `https://skillgift.vercel.app/**` to **Redirect URLs**.
4. For a live demo, go to **Authentication**, then **Sign In / Providers**, then **Email**, and turn **Confirm email** off, so new accounts can sign in immediately.

The Supabase URL and publishable key are in `assets/js/shared.js` (`CONFIG`).

### 2. LLM key (optional, free)
1. Create a key at <https://console.groq.com/keys>.
2. In Vercel, go to **Project**, then **Settings**, then **Environment Variables**, and add `GROQ_API_KEY`.
3. Optional: set `LLM_MODEL` to a comma-separated list to change the chain, or set `LLM_BASE_URL` + `LLM_API_KEY` to use any OpenAI-compatible provider.
4. Redeploy.

### 3. Deploy
Push to GitHub. The Vercel project deploys automatically (Framework preset: **Other**, no build command).

## Development

```bash
npm install          # only needed to rebuild CSS
npm run css          # rebuild assets/css/styles.css after changing Tailwind classes
npx serve .          # local preview (the /api/ai route needs `vercel dev`)
```

## Security model
- Row Level Security on every table: anyone can read, and only owners can create or remove their own gifts and requests.
- Gift owner, name and age are stamped by a database trigger from the user's profile, so they can't be faked from the browser.
- Accepting, undoing and completing matches go through `security definer` functions that check who is calling.
- Age 13+ is enforced at sign-up (auth trigger) and when offering a gift.
