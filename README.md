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

3. (Optional but recommended for testing) Copy `.env.test.example` to `.env.test` and point it at an isolated Postgres instance for Playwright/automation runs.

### Environment files
- `.env`: personal/local secrets (Supabase DSN, admin passcode, session secret). This file stays untracked; copy from `.env.example`.
- `.env.example`: template with placeholder values for local development.
- `.env.test`: local-only Playwright/testing secrets (Docker Postgres DSN). Also untracked; copy from `.env.test.example`.
- `.env.test.example`: template pointing to a disposable Postgres instance for automation.

4. Run migrations

```bash
npm run prisma:migrate
```

5. Seed demo data

```bash
npm run seed
```

6. Start the dev server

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

## Testing & QA

1. Ensure a disposable Postgres instance is available for automation (see `.env.test.example`). A simple docker command is:

   ```bash
   docker run --name mini-disinfo-test -p 5433:5432 -e POSTGRES_PASSWORD=postgres -d postgres:16
   ```

2. Copy `.env.test.example` to `.env.test`, update the DSN to the test database, and keep `ADMIN_PASSCODE`/`SESSION_SECRET` aligned with the values under test.
3. Install Playwright browsers once per machine: `npx playwright install --with-deps`.
4. Reset and seed the test DB at any time with `npm run db:test:reset`.

### Commands
- `npm run test:e2e`: runs the Playwright suite headless against `http://127.0.0.1:3100`.
- `npm run test:e2e:ui`: interactive mode for debugging individual specs.
- `npm run test:e2e:ci`: lean reporter for CI environments.

The suite covers:
- Participant happy-path: join session, stage gating, Stage 2 commenting, voting submission, and reveal navigation.
- Admin console: passcode enforcement, session creation, SSE-backed phase control, and Stage 2 assignments.
- API guards: participant cookies, join validation, and admin authentication.

Limitations: the Playwright scenarios reset and reseed the database between tests but still run sequentially, so they do not simulate true multi-user concurrency or production observability integrations—however, this constraint is very unlikely to surface under a typical 10-user web deployment because the flows are deterministic and DB state is reset before each suite run.

## Future work
- Content presets: CLI-selectable seed presets (demo, prod) plus docs explaining how admins can swap content quickly.
- Article styling: richer markdown presentation with consistent headings, callouts, and typography on article/results pages.
