<img src="public/favicon.svg" alt="" width="96">

# Flowpath

> Track less. Move forward faster.

---

## Overview

Flowpath is a personal OS for job searching — bringing structure, clarity, and momentum to what is usually a chaotic, spreadsheet-driven process.

Most people manage their job search across a patchwork of tools: a Notion page here, a Google Sheet there, a folder of bookmarked tabs they never revisit. The result is a process that's exhausting to maintain and impossible to reason about. You lose track of where you applied, forget to follow up, and have no idea what's actually working.

Flowpath consolidates all of it into a single, purposeful workspace — so you can spend less time managing the search and more time advancing it.

---

## Why I Built This

I went through a job search and kept reaching for the same makeshift tools everyone else uses. Notion templates that looked great but required constant manual upkeep. Spreadsheets that got unwieldy fast. To-do apps that had no concept of application stages, follow-ups, or response rates.

None of them were built for this workflow. They were general-purpose tools wedged into a specific, structured process — and it showed. I had no visibility into what was working, no way to see patterns, and no system to tell me where to focus next.

A purpose-built tool changes that. When the structure is designed around the workflow, maintenance almost disappears — and insight becomes automatic.

---

## Core Concept: Job Search OS

Flowpath is organized around three activities that make a job search actually work:

- **Track** — every application, status change, and note in one place. No more reconstructing history from your inbox.
- **Analyze** — understand what's working: which channels are converting, which roles you're getting traction in, which stages you're dropping off at. Search strategy should be data-driven.
- **Plan** — use what you know to decide where to focus next. The dashboard board puts the next jobs to apply to beside the applications that need a follow-up.

**On the name:** "Flow" is the psychological state of focused, forward progress — when you're not fighting your tools or second-guessing your process. "Path" means direction and intentionality — knowing where you're headed and why. Together, Flowpath describes exactly what the product tries to produce: a job search that feels purposeful instead of chaotic.

---

## Features

**Dashboard** — a board for the two things that move a search forward: applying to the next job and following up on the last ones. Your five best saved jobs, ranked by match score and then by newest, sit beside the Applied, Interviewing, Offer, and Unsuccessful columns. Drag a card or use its menu to change its status. Applications with no update for 14 days are flagged for follow-up, and from day 25 the card counts down to the automatic close at 30 days.

**Applications** — a structured tracker that goes beyond a spreadsheet. Log roles, stages, and notes, with a history of every status change. Filter and sort to surface exactly what needs attention right now.

**Analytics** — turn your search history into insight. See application volume over time, stage conversion rates, results by platform, and where you're spending effort vs. getting results.

**Saved Jobs** — capture opportunities before you apply. Research, compare, and decide with full context intact — not just a URL you'll forget about.

**MCP server** — ask an AI assistant about your search ("which applications have had no reply?", "which saved jobs scored 80 or more?"). A read-only [Model Context Protocol](https://modelcontextprotocol.io) server exposes three tools, `list_applications`, `get_application` and `list_saved_jobs`, scoped to one account. It runs locally over stdio:

```bash
claude mcp add flowpath --scope user -- npm --prefix /path/to/flowpath run --silent mcp
```

---

## Preview

The screens show sample data.

![Flowpath brand preview: logo, product mockups and color palette](public/banner.png)
![Flowpath concept sheet: logo variations, app icon, palette and typography](public/flowpath-concept-sheet.png)

---

## Design Decisions

**Why this logo**
The Interlock mark is two intersecting shapes that read as an F and a P. The overlap stands for connection and continuous flow, and the forward lean for progress. It is plain geometry, so it stays recognizable from a 16px favicon up to a full logo.

**Why this UI**
The interface is intentionally minimal. Job searching is already mentally taxing; the tool should reduce cognitive load, not add to it. No dashboards cluttered with metrics you don't need, no settings pages with 40 toggles. Everything is structured around the workflow itself.

**Why the flow concept**
Most trackers are static tables. Flowpath treats a job search as a process with stages, momentum, and direction. The UI reflects this: at any point, you can see where you are in the flow and what logically comes next — not just a frozen snapshot of rows and columns.

**Why Flowpath**
The name carries two meanings: Flow (the psychological state of focused, effortless progress) and Path (direction, intentionality). Together they describe exactly what the product tries to create — a job search that feels like it's moving somewhere, not just being tracked.

---

## Tech Stack

| Layer | Choice |
|---|---|
| Framework | Next.js 16 + React 19 |
| Styling | Tailwind CSS v4 |
| Database | PostgreSQL via Prisma ORM |
| Auth | NextAuth (credentials provider) |
| Charts | Recharts |
| Scheduled jobs | Vercel Cron (no-reply auto-marking, database keep-alive) |
| Testing | Vitest, React Testing Library, axe (vitest-axe), Playwright |
| CI | GitHub Actions: lint, typecheck, unit and e2e tests, build |
| Deployment | Vercel |

---

## Future Improvements

- Email parsing to auto-log application confirmations and interview invites
- Smarter analytics: predicted response rates, best days to apply, role fit scoring
- Interview dates and reminders
- AI-generated weekly search summaries

---

## Getting Started

```bash
git clone https://github.com/iromuw/flowpath.git
cd flowpath
npm install
cp .env.example .env.local
# fill in your environment variables
npm run dev
```

Then open [http://localhost:3000](http://localhost:3000).

---

## Environment Variables

Copy `.env.example` to `.env.local` and fill in values. Names and purpose only:

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string used by Prisma |
| `NEXTAUTH_SECRET` | Signs NextAuth sessions and password-reset tokens |
| `NEXTAUTH_URL` | Public base URL of the app (used by NextAuth and in reset links) |
| `CRON_SECRET` | Bearer token that Vercel Cron sends to `/api/cron/*` |
| `JOB_RADAR_SECRET` | Bearer token for the job-radar ingest API (`/api/ingest/saved-jobs`) |
| `JOB_RADAR_USER_EMAIL` | Account that ingested jobs and agent-logged applications are saved to, and whose data the MCP server reads |
| `AGENT_API_SECRET` | Bearer token for the AI-agent ingest API (`/api/ingest/applications`), which logs a submitted application |
| `PASSWORD_RESET_TELEGRAM_BOT_TOKEN` | Telegram bot that delivers password-reset links |
| `PASSWORD_RESET_TELEGRAM_CHAT_ID` | Telegram chat that receives the reset links |
| `TARGET_USER_EMAIL` | Only for `npm run import:csv`: account the CSV is imported into |

---

## Running Tests

```bash
npm test            # run the suite once (Vitest)
npm run test:watch  # re-run on file changes
npm run lint        # ESLint, including the jsx-a11y recommended rules
npm run typecheck   # generate Next route types, then tsc --noEmit
npm run test:e2e    # Playwright, needs the local Postgres below
```

Unit tests need no database or network: Prisma is mocked in the API route tests, and component tests run in jsdom with React Testing Library. Dialog and navigation tests also run axe accessibility checks.

End-to-end tests build and run the app against a throwaway local Postgres, and refuse any database that isn't local:

```bash
npx playwright install chromium   # first time only
docker run -d --rm --name flowpath-e2e -p 5433:5432 -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=flowpath_e2e postgres:16
npm run test:e2e
docker stop flowpath-e2e
```

CI runs lint, typecheck, unit tests, e2e tests and a production build on every pull request.
