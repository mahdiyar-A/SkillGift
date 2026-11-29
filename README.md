# SkillGift

> "Don't just say thanks, give something back."

Students aged 13+ donate 15 to 60 minute **skill gifts** (design, translation, tutoring, writing, tech help) and SkillGift's **open, explainable matching algorithm** connects them with nonprofits that need exactly that.

## Pages

| Page | What it is |
| --- | --- |
| `/` (index.html) | Landing page with a "show me the math" matching playground and impact numbers synced from the database |
| `/demo` (demo.html) | No-sign-up demo with one-click roles (nonprofit, teen volunteer, student, under-13 test). Data stays in the browser |
| `/login` (login.html) | Email + password sign in / sign up (volunteer or organization, age 13+) |
| `/app` (app.html) | The real app: your own gifts, requests, matches, thank-you notes and certificate. Synced live with Supabase |

## How matching works (no AI)

SkillGift uses **no AI or machine learning**. Matching is a short, hand-written algorithm in `assets/js/match.js` that anyone can read and check:

| Rule | Points | How |
| --- | --- | --- |
| Skill fit | up to 40 | Same category as the request (15 for the flexible "Other") |
| Word match | up to 30 | 10 per word the request and gift share, 5 per related word from a hand-made word list (flyer ≈ poster, pantry ≈ food) |
| Time fit | up to 15 | Full points when the volunteer offers enough minutes |
| Fairness | up to 15 | Volunteers with fewer thank-yous get a boost, so new teens get a turn |

Every point is shown with the words or facts that earned it, and the same request always gives the same ranking. Typing a request suggests a category from its words, again with simple rules.

## Thanksgiving gratitude features
- **Thank-you templates** (including a Thanksgiving one) plus a "what changed because of your help?" line that personalizes the note.
- **The Thankful Wall**: each completed gift becomes a leaf on the landing page and a card on the public Wall of Thanks.
- **Certificate of Kindness** for volunteers, printable from My Space.

## Setup

### 1. Database (Supabase)
1. Open your Supabase project, then **SQL Editor**, then **New query**.
2. Paste all of `supabase_schema.sql` and click **Run**. It is safe to re-run and upgrades the old schema in place.
3. Go to **Authentication**, then **URL Configuration**. Set **Site URL** to your Vercel URL (e.g. `https://skillgift.vercel.app`) and add `https://skillgift.vercel.app/**` to **Redirect URLs**.
4. For a live demo, go to **Authentication**, then **Sign In / Providers**, then **Email**, and turn **Confirm email** off, so new accounts can sign in immediately.

The Supabase URL and publishable key are in `assets/js/shared.js` (`CONFIG`).

### 2. Deploy
Push to GitHub. The Vercel project deploys automatically (Framework preset: **Other**, no build command).

## Development

```bash
npm install          # only needed to rebuild CSS
npm run css          # rebuild assets/css/styles.css after changing Tailwind classes
npx serve .          # local preview
```

## Security model
- Row Level Security on every table: anyone can read, and only owners can create or remove their own gifts and requests.
- Gift owner, name and age are stamped by a database trigger from the user's profile, so they can't be faked from the browser.
- Accepting, undoing and completing matches go through `security definer` functions that check who is calling.
- Age 13+ is enforced at sign-up (auth trigger) and when offering a gift.
