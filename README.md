# SkillGift

> "Don't just say thanks, give something back."

SkillGift connects **volunteers** with **organizations** that need their skills. Volunteers find jobs that fit their skills and city, apply (or accept invites), help out, and earn points and reviews. Organizations post what they need (skills, date and time, place, how many people), pick their people, mark the job done and leave a thank-you. **No AI is used anywhere.**

## Pages

| Page | What it is |
| --- | --- |
| `/` | Landing page: two paths (volunteer / organization), how it works, live leaderboard, Thankful Wall |
| `/login` | Sign in, or create an account as a Volunteer or an Organization |
| `/app` | The real app, synced live with Supabase |
| `/demo` | No-sign-up demo. Pick a side (Maya the volunteer, or Riverdale Animal Shelter) and switch any time |

## Features
- **Profiles**: photo (Supabase Storage), name, city, about, and skills from a 40+ skill list or your own custom skills. One email can hold one volunteer profile and one organization profile; switch between them from the account menu.
- **Opportunities**: title, details, skills needed, date and time, location, hours, number of people.
- **Applications and invites**: volunteers apply, organizations accept until spots are full; organizations can also invite volunteers, who accept or decline.
- **Done and reviews**: the organization marks a job done, then both sides rate each other (overall, how tough the job was, how well the skills matched) and leave a comment. Anyone can also comment on a job.
- **Points, levels, leaderboard**: +20 per finished job, +5 per hour, +4 per star from organizations. Levels: Newcomer, Helper (50+), Champion (150+), Legend (400+). Filter the leaderboard by skill and city; organizations are ranked by their reviews.
- **Simple matching (no AI)**: jobs are sorted by how many of your skills they need and whether they're in your city.

## Setup

### 1. Database (Supabase)
1. Open your Supabase project, then **SQL Editor**, then **New query**.
2. Paste all of `supabase_schema.sql` and click **Run**. It is safe to re-run and upgrades the old schema in place.
3. Go to **Authentication**, then **URL Configuration**. Set **Site URL** to your Vercel URL (e.g. `https://skillgift.vercel.app`) and add `https://skillgift.vercel.app/**` to **Redirect URLs**.
4. For a live demo, go to **Authentication**, then **Sign In / Providers**, then **Email**, and turn **Confirm email** off, so new accounts can sign in immediately.
5. The script also creates the public `avatars` storage bucket for profile photos.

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
- Row Level Security on every table: anyone can read; you can only edit your own profile, posts and comments.
- Only organizations can post; only volunteers can apply; only the owner of a post can invite people to it.
- Accepting, declining and marking a job done go through `security definer` functions that check who is calling and that spots aren't overfilled.
- You can only review someone you actually finished a job with, once per job.
- Photos go into your own folder in the `avatars` bucket; nobody else can overwrite them.
