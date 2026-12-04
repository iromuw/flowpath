---
name: Project overview
description: Flowpath (package name job-tracker) — Next.js 16 + Prisma + PostgreSQL job-application tracker; routes, schema, stack
type: project
---

Next.js 16 (App Router, dev uses webpack), React 19, Prisma v7 with `@prisma/adapter-pg`, PostgreSQL (Supabase). Tailwind CSS v4, TypeScript strict. NextAuth v4 (JWT, credentials; registration disabled, forgot-password via Telegram). Vitest + Testing Library + axe for tests; CI runs lint, typecheck, tests, build.

**Why:** Personal job-application tracker.

**Routes:**
- `/` Dashboard, `/applications` (+ `/applications/[id]`), `/analytics`, `/calendar` (placeholder), `/saved`
- `/settings/profile`, `/settings/platforms`, `/settings/campaigns` (`/settings` redirects to profile)
- `/login`, `/forgot-password`, `/reset-password`
- API: `/api/applications`, `/api/stats`, `/api/saved-jobs`, `/api/platforms`, `/api/ingest/saved-jobs` (job-radar), `/api/cron/check-no-reply`, `/api/cron/ping`, `/api/password-reset/*`

**Schema:** User, Campaign, Application (optional `campaign_id`), StatusHistory, SavedJob (not campaign-scoped), JobPlatform, personal access tokens.

**Campaigns:** split the job search into time periods. Only one active at a time; `CampaignContext` provides `activeCampaign`, pages pass `?campaignId=`. Selector sits in the Sidebar; settings sub-nav is in the sidebar on lg, tabs in the settings layout below lg.

**UI conventions:** `PageShell` wraps pages. Dialogs use `app/hooks/useDialog` (focus trap, Escape, focus return; `data-autofocus` picks initial focus) — shared `Modal` and `ConfirmDeleteModal` are built on it. Text colours follow the WCAG AA palette (`#3F786C`, `#51736E`, button green `#0B7D59`); `#0FA878` only for graphics. Buttons get `cursor: pointer` globally in `globals.css`.

**How to apply:** New pages use `PageShell`; new API routes import from `@/lib/prisma`; new dialogs use `Modal` or `useDialog`, never raw keydown listeners or `autoFocus` (jsx-a11y lint fails). Tests need Node >= 22.19 (jsdom's undici).
