# Mini Disinformation Simulation App

Lean two-stage simulation built with Next.js and Postgres. Participants read two articles (Stage 1 observe, Stage 2 with comments), complete a voting phase, then review both variants side by side. Admins control the phases, manage the two placeholder articles, and monitor live comment activity.

## Stack
- Next.js App Router + TypeScript
- Postgres + Prisma migrations
- Tailwind CSS (v4) + CSS variables for theming
- Zod validation

## Setup

1. Install dependencies

```bash
npm install
```

2. Copy `.env.example` to `.env` and update the values:

```
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/mini_disinfo"
ADMIN_PASSCODE="changeme"
SESSION_SECRET="dev-session-secret"
```

3. Run migrations

```bash
npm run prisma:migrate
```

4. Seed demo data

```bash
npm run seed
```

5. Start the dev server

```bash
npm run dev
```

Open http://localhost:3000

## Demo Session
- Join code: `LEAN42`
- Stage 1: “Community Readiness Signals” (observe only)
- Stage 2: “Moldova Disinformation Flashpoint” (comments enabled)
- Voting phase between Stage 2 and the final reveal

## Participant Flow
1. `/session`: wait for the facilitator to open Stage 1 and read the session context.
2. `/articles`: read Stage 1, then Stage 2. Stage 2 unlocks commenting; participants see anonymized labels while admins retain real names for variant assignment.
3. `/voting`: answer multiple-choice + agree/disagree questions before the debrief.
4. `/results`: both variants (A/B) are displayed side by side with a thank-you message.

## Admin Console
- `/admin/login` — authenticate with `ADMIN_PASSCODE`
- `/admin/sessions` — create sessions, advance/set phases, monitor live comment activity
- `/admin/content` — edit the two placeholder articles and their variant copy
- `/admin/voting` — create voting questions (multiple-choice, agree/disagree, free response)

## Voting APIs
- Participants now load ballots from `/api/voting` and submit responses to `/api/voting/responses`; these routes replace the legacy `/api/polls/[stage]` handlers.
- Results from `/api/results` now include `voting.tallies` so the Reveal screen can display aggregated counts.
- Admin tooling uses `/api/admin/polls` (create/update/delete questions) and `/api/admin/votes`, `/api/admin/votes/tallies`, `/api/admin/votes/export` for raw responses, live tallies, and CSV export respectively.
- Real-time refresh comes from the session SSE stream at `/api/session/updates`, which now emits a `reason: "votes"` payload when ballots change. Update any internal clients that consumed the removed endpoints to hit these replacements.

## Notes
- Only two articles exist (one is the Moldova briefing) and each has an A and B variant.
- Bots/LLM ranking were removed to keep the build lean; Stage 2 comments now reflect only human input.
- Light/dark mode is available via the floating toggle in the lower-right corner.
