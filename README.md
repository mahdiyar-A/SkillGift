<div align="center">

<img src="assets/favicon.svg" width="88" height="88" alt="SkillGift logo" />

# SkillGift

**Give your skills. Get thanked.**

SkillGift connects volunteers with the nonprofits and community groups that need what they know how to do.

[**Open the live site**](https://skillgift.vercel.app) · [**Try the demo**](https://skillgift.vercel.app/demo)

<br />

<img src="docs/screens/home.png" alt="SkillGift home page" width="860" />

</div>

---

## The problem

Small nonprofits run on very little. A food bank needs signs for its holiday drive. An animal shelter's donate button has been broken for a month. A literacy group wants a newsletter that people actually open. None of this is a big project. It's a few hours of work for the right person. But these groups can't pay for it, and they don't know who to ask, so it doesn't get done.

On the other side, a lot of people want to help with more than a donation. A student who designs, a developer who can fix a website, someone who speaks Spanish and could translate a flyer. They have the skill and the time. What they don't have is a way to find the place that needs exactly that.

Volunteer boards today mostly list shifts: show up, sort boxes, go home. The skills people actually have go unused, the organizations that need them go without, and the people who do help are rarely thanked in a way that follows them anywhere.

## What changes with SkillGift

**For organizations,** asking for help takes a minute. Post what you need, the skills it takes, when and where, and how many people. Pick your volunteers from who applies, or invite someone whose profile fits. When it's done, mark it done and say thank you.

**For volunteers,** the right work finds you. Jobs that need your skills, in your city, show up first. Apply in one click. Every job you finish adds to a record that's yours to keep: hours given, ratings, and written thank-yous from the people you helped.

**For both,** the thank-you is the point. After every job, both sides review each other. Volunteers earn points and climb a public leaderboard. Organizations build a reputation that tells volunteers they're worth showing up for.

## Who it's for

- **Volunteers across Canada**, from high school students looking for meaningful experience to professionals who want their skills to count for something.
- **Nonprofits, charities and community groups** in Canada that need a hand and can't hire for it.

One email can hold both a volunteer profile and an organization profile, so the person who runs a youth club and also volunteers on weekends doesn't need two accounts.

## See it

<table>
  <tr>
    <td width="50%"><img src="docs/screens/browse.png" alt="Find work" /><br /><sub><b>Find work.</b> Jobs that need your skills, in your city, come first.</sub></td>
    <td width="50%"><img src="docs/screens/org-dashboard.png" alt="Organization dashboard" /><br /><sub><b>My posts.</b> New applicants and jobs to wrap up are at the top.</sub></td>
  </tr>
  <tr>
    <td colspan="2"><img src="docs/screens/leaderboard.png" alt="Leaderboard" /><br /><sub><b>Leaderboard.</b> The volunteers who show up most, across Canada or in your province and city.</sub></td>
  </tr>
</table>

The [demo](https://skillgift.vercel.app/demo) walks through both sides in about two minutes, no account needed.

## How it works

1. **An organization posts a job.** Skills needed, date and time, place, hours, number of people.
2. **Volunteers apply, or get invited.** The organization accepts people until the spots are full.
3. **The work gets done.** The organization marks the job finished.
4. **Everyone says thank you.** Both sides leave a rating and a note.

### Points

| | Points |
| --- | --- |
| Finished job | +20 |
| Each hour given | +5 |
| Each star from the organization | +4 |

Levels go from **Newcomer** to **Helper** (50), **Champion** (150) and **Legend** (400). Points only come from finished work, so nobody is ranked until they've actually helped.

## Run it locally

```bash
git clone https://github.com/mahdiyar-A/SkillGift.git
cd SkillGift
npx serve .
```

Open http://localhost:3000. The demo at `/demo` runs entirely in your browser.

## Project structure

```
index.html            Home page and live leaderboard
login.html            Sign in or sign up as a volunteer or an organization
app.html              The app
demo.html             Guided demo with sample data
assets/js/            Screens, rules (points, matching), data layer
assets/css/           Styles
supabase_schema.sql   Database
```

Built with HTML, JavaScript, Tailwind CSS and Supabase, hosted on Vercel.
