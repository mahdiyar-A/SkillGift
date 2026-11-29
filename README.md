<div align="center">

<img src="assets/favicon.svg" width="88" height="88" alt="SkillGift logo" />

# SkillGift

**Give your skills. Get thanked.**

SkillGift connects volunteers with the nonprofits and community groups that need what they know how to do.

[**Open the live site**](https://skillgift.vercel.app) · [**Try the demo**](https://skillgift.vercel.app/demo) · [Run it locally](#run-it-locally)

<br />

<img src="docs/screens/home.png" alt="SkillGift home page" width="860" />

</div>

---

## The problem

Small nonprofits run on very little. A food bank needs a flyer for its holiday drive. An animal shelter's donate button is broken. A literacy group needs a newsletter header. These are a few hours of work for the right person, but most organizations can't pay for them and don't know who to ask.

At the same time, plenty of people want to give back with more than money. Students who design, code, translate or organize are looking for real work to put their name on. Most volunteer boards hand them a long list with no sense of what fits.

## What SkillGift does

SkillGift puts both sides in one place and keeps it short.

- **Organizations** post a job: the skills it needs, when and where, how long it takes and how many people. They accept applicants or invite volunteers directly, mark the job done, and say thank you with a review.
- **Volunteers** see jobs that fit their skills and city first, apply in one click, and build a record of real work: finished jobs, hours, ratings and written thank-yous from the organizations they helped.

Every finished job counts toward a public leaderboard, so the people who show up get recognized for it.

## Who it's for

- **Volunteers in Canada**, from high school students to working professionals, who have a skill to give.
- **Nonprofits, charities and community groups** in Canada that need a hand and can't hire for it.

One email can hold a volunteer profile and an organization profile, so someone who runs a club and also volunteers can switch between the two from the account menu.

## Screens

<table>
  <tr>
    <td width="50%"><img src="docs/screens/browse.png" alt="Find work" /><br /><sub><b>Find work.</b> Jobs that match your skills and city come first.</sub></td>
    <td width="50%"><img src="docs/screens/org-dashboard.png" alt="Organization dashboard" /><br /><sub><b>My posts.</b> What needs your attention is at the top.</sub></td>
  </tr>
  <tr>
    <td colspan="2"><img src="docs/screens/leaderboard.png" alt="Leaderboard" /><br /><sub><b>Leaderboard.</b> Filter by skill, province and city. Updates live when a job is marked done.</sub></td>
  </tr>
</table>

## Features

| | |
| --- | --- |
| **Profiles** | Photo, name, city and province, a short bio, and skills from a list of 40+ or your own. |
| **Jobs** | Title, details, skills needed, date and time, place, hours and spots. |
| **Apply or invite** | Volunteers apply; organizations accept until spots are full, or invite people they found. |
| **Done and reviews** | The organization marks a job done. Both sides rate each other and leave a comment. |
| **Points and levels** | Earned from finished work, shown on profiles and the leaderboard. |
| **Leaderboard** | Volunteers across Canada, filtered by province and city, updated in real time. |
| **Organization reputation** | Average rating and jobs completed show on every job card. |
| **Guided demo** | A two-minute walkthrough of both sides with sample data. No account needed. |

### How matching works

Jobs are ordered by how many of the volunteer's skills they ask for, then by whether they're in the volunteer's city. The card says why it ranked where it did, for example *"2 of your skills · in your city"*.

### How points work

| Action | Points |
| --- | --- |
| Finished job | +20 |
| Each hour given | +5 |
| Each star from the organization | +4 |

Levels: **Newcomer** (0), **Helper** (50), **Champion** (150), **Legend** (400). Points are calculated from completed jobs every time, never stored, so they can't drift. A volunteer with no finished jobs isn't ranked.

## Tech stack

- **Frontend:** plain HTML and JavaScript, styled with Tailwind CSS (prebuilt to one stylesheet). No framework and no build step to deploy.
- **Backend:** [Supabase](https://supabase.com) for sign-in, Postgres, real-time updates and photo storage.
- **Hosting:** [Vercel](https://vercel.com), deployed from `main`.

Every table has row-level security. Accepting applicants and marking a job done run as database functions that lock the row, so two people clicking at the same moment can't overfill a job or count it twice.

## Run it locally

You need [Node.js](https://nodejs.org) 18 or newer.

```bash
git clone https://github.com/mahdiyar-A/SkillGift.git
cd SkillGift
npx serve .
```

Open http://localhost:3000. The home page and the demo at `/demo` work right away. The demo keeps its data in your browser, so you can click through both sides without an account.

### Use your own Supabase project

The site points at the hosted SkillGift database by default. To run it against your own:

1. Create a project at [supabase.com](https://supabase.com).
2. Open **SQL Editor**, paste all of [`supabase_schema.sql`](supabase_schema.sql) and run it. It creates the tables, rules, functions and the `avatars` photo bucket, and it's safe to run again.
3. In **Project Settings → API**, copy the project URL and the publishable (anon) key into `CONFIG` at the top of [`assets/js/shared.js`](assets/js/shared.js). This key is meant for the browser; never put a service role key in the site.
4. In **Authentication → URL Configuration**, set the Site URL to where you run the site (for example `http://localhost:3000`) and add it to Redirect URLs.
5. Optional, for testing: in **Authentication → Sign In / Providers → Email**, turn off **Confirm email** so new accounts can sign in straight away.

### Change the styles

The stylesheet is prebuilt. If you change Tailwind classes in the HTML or JS, rebuild it:

```bash
npm install
npm run css          # or: npm run css:watch
```

When you ship a JS or CSS change, bump the `?v=` number on the script and style tags in the four HTML pages so browsers fetch the new files.

## Project structure

```
SkillGift/
├── index.html            Home page: hero, how it works, live leaderboard
├── login.html            Sign in or sign up as a volunteer or an organization
├── app.html              The signed-in app
├── demo.html             Guided demo with sample data
├── assets/
│   ├── css/
│   │   ├── src.css       Tailwind source and component classes
│   │   └── styles.css    Built stylesheet (generated, committed)
│   ├── js/
│   │   ├── shared.js     Config, Supabase client, icons, theme, shared UI pieces
│   │   ├── core.js       Rules: skills, provinces, points, levels, matching, leaderboard
│   │   ├── views.js      Every screen of the app and the demo tour
│   │   ├── store-live.js Data layer backed by Supabase
│   │   └── store-demo.js Data layer backed by the browser, with sample data
│   ├── vendor/           supabase-js, served locally
│   └── favicon.svg       Logo
├── docs/screens/         Screenshots used in this README
├── supabase_schema.sql   Database tables, security rules and functions
├── tailwind.config.js
└── vercel.json           Clean URLs and cache headers
```

The app and the demo run the same screens (`views.js`) and the same rules (`core.js`). Only the store underneath changes, which is why the demo behaves exactly like the real thing.

## Design notes

- **Two clear paths.** The first choice on the home page is *I want to volunteer* or *I need volunteers*. Sign-in asks the same question, and you land on that side.
- **Warm, not loud.** A cream background, an orange-to-magenta gradient taken from the logo, line icons and plenty of space. Display type is Plus Jakarta Sans; body text is Inter.
- **What's next comes first.** Each dashboard opens with what's waiting on you: new applicants, invites, jobs to mark done.
- **Real data only.** The public pages show what's actually in the database. Sample data lives in the demo.
- **Light and dark.** Both themes are built in and follow the system setting by default.
- **Works on a phone.** Every screen is laid out for small screens first.

## Built for

The Thanksgiving Thank You Hackathon on Devpost, November 2026: build something that helps nonprofits and says thank you to the people who show up for them.
