# Saved Jobs List Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn Saved Jobs into a paginated, filterable table sorted by match score, where ticking "Applied" creates a linked Application and unticking removes it; make job-radar send a real score and the company's location.

**Architecture:** `SavedJob` gains `match_score` and a unique nullable `application_id` FK (`ON DELETE SET NULL`). A new `/api/saved-jobs/[id]/apply` route creates/deletes the linked Application in a transaction. The page fetches everything, then filters and paginates in the browser with state in URL params, like `/applications`. job-radar (separate repo) adds `company_location` to its AI output and sends `match_score`.

**Tech Stack:** Next.js 16 App Router, Prisma 7 + PostgreSQL, Tailwind v4, Vitest + Testing Library + vitest-axe, sonner; job-radar: Python 3, pydantic, pytest.

**Spec:** `docs/superpowers/specs/2026-12-10-saved-jobs-list-design.md`

## Global Constraints

- Flowpath tests: `npm test`; also `npm run lint` (0 errors) and `npm run typecheck` must pass. job-radar tests: `cd ~/mori/job-radar && .venv/bin/python -m pytest tests -q`.
- `match_score` = job-radar AI score only, 0-100. Notes formats: AI `🎎 Daruma ⭐ <n>/100`; keyword `關鍵字分數 <n>` (never stored).
- Sort: `match_score desc nulls last, created_at desc`.
- Filters: `NOT_APPLIED` (default) / `APPLIED` / `ALL`, labels "Not applied" / "Applied" / "All". URL params `filter`, `page`, `pageSize`; page sizes `[10, 20, 30, 50]`, default 10.
- Apply copies `job_title, company, job_url, company_url, salary_range, job_type, work_mode, platform_id, notes`; `location` falls back to `"Not specified"`; `submitted_date` = now; status `SUBMITTED` with one `StatusHistory` row; `campaign_id` from the request body or null.
- job-radar location: `"Remote · HQ <company_location>"`; fallback source location; Himalayas >3 countries `"<n> countries incl. Australia"`; empty → `"Remote (location unspecified)"`.
- Colours: text `#1A2520` / `#3F786C` / `#51736E`, button `#0B7D59` (hover `#09684A`); `#0FA878` only for graphics. Dialogs only via `Modal` / `ConfirmDeleteModal`.
- Only http(s) `job_url` values become links (existing `safeUrl`).
- Migrations are hand-written SQL in `prisma/migrations/<timestamp>_<name>/migration.sql`; applying to the real database is a separate, user-confirmed step (Task 7).

## Review Focus

- Double-clicking the checkbox: the second click must not send a second request; the checkbox is disabled while its request is pending (Task 5 test).
- Ticking the last row on the last page of "Not applied" leaves that page empty: page must clamp to the new last page (Task 4 `paginate` test).
- No active campaign: apply with no `campaign_id` creates the Application with `campaign_id: null` (Task 3 test).
- Saved job with `location: null`: Application gets `"Not specified"` (Task 3 test).
- `job_url` of `javascript:alert(1)` renders as plain text, not a link (Task 4 test).

---

### Task 1: Schema, migration, types, score parser

**Files:**
- Modify: `prisma/schema.prisma` (`SavedJob`, `Application`)
- Create: `prisma/migrations/20261210000000_saved_job_score_and_application/migration.sql`
- Modify: `lib/types.ts` (`SavedJob`)
- Create: `lib/matchScore.ts`, Test: `lib/matchScore.test.ts`

**Interfaces:**
- Produces: `parseAiScore(notes: string | null | undefined): number | null` and `toMatchScore(v: unknown): number | null` (number in 0-100 → that number, else null).
- Produces: `SavedJob` type gains `match_score: number | null`, `application_id: string | null`, `application: { id: string; current_status: ApplicationStatus } | null`.
- Produces: Prisma `SavedJob.match_score Float?`, `SavedJob.application_id String? @unique`, relation `application Application? @relation(fields: [application_id], references: [id], onDelete: SetNull)`; `Application.saved_job SavedJob?`.

- [ ] **Step 1: Write the failing tests** in `lib/matchScore.test.ts`

```ts
expect(parseAiScore('🎎 Daruma ⭐ 85/100 · 很適合')).toBe(85)
expect(parseAiScore('🎎 Daruma ⭐ 100/100')).toBe(100)
expect(parseAiScore('🎎 Daruma 關鍵字分數 12')).toBeNull()
expect(parseAiScore('score 9')).toBeNull()
expect(parseAiScore(null)).toBeNull()
expect(toMatchScore(72)).toBe(72)
expect(toMatchScore(0)).toBe(0)
expect(toMatchScore(101)).toBeNull()
expect(toMatchScore(-1)).toBeNull()
expect(toMatchScore('80')).toBeNull()
expect(toMatchScore(NaN)).toBeNull()
```

- [ ] **Step 2: Run** `npx vitest run lib/matchScore.test.ts` → FAIL (module not found).
- [ ] **Step 3: Implement `lib/matchScore.ts`.** `parseAiScore` matches `/⭐\s*(\d{1,3})\/100/` and returns the number through `toMatchScore`.
- [ ] **Step 4: Run** the test → PASS.
- [ ] **Step 5: Edit the schema** with the Prisma fields above, then write `migration.sql`:

```sql
ALTER TABLE "saved_jobs" ADD COLUMN "match_score" DOUBLE PRECISION, ADD COLUMN "application_id" TEXT;
CREATE UNIQUE INDEX "saved_jobs_application_id_key" ON "saved_jobs"("application_id");
ALTER TABLE "saved_jobs" ADD CONSTRAINT "saved_jobs_application_id_fkey"
    FOREIGN KEY ("application_id") REFERENCES "applications"("id") ON DELETE SET NULL ON UPDATE CASCADE;
-- Backfill AI scores from job-radar notes ("⭐ 85/100"); keyword scores stay NULL.
UPDATE "saved_jobs" SET "match_score" = substring("notes" from '⭐\s*(\d{1,3})/100')::double precision
WHERE "notes" ~ '⭐\s*\d{1,3}/100';
```

Then update `lib/types.ts`.
- [ ] **Step 6: Run** `npx prisma validate && npx prisma generate && npm run typecheck` → all succeed.
- [ ] **Step 7: Commit** `feat(saved-jobs): add match_score and application link to SavedJob`.

### Task 2: Ingest stores match_score; GET sorts and includes the application

**Files:**
- Modify: `app/api/ingest/saved-jobs/route.ts`, Test: `app/api/ingest/saved-jobs/route.test.ts`
- Modify: `app/api/saved-jobs/route.ts`, Test: create `app/api/saved-jobs/route.test.ts`

**Interfaces:**
- Consumes: `parseAiScore`, `toMatchScore` (Task 1).
- Produces: `GET /api/saved-jobs` returns `SavedJob[]` (Task 1 type) in the Global Constraints sort order.

- [ ] **Step 1: Write failing tests.**
  - Ingest `'stores match_score when sent'`: job `{ match_score: 88, notes: '🎎 Daruma ⭐ 50/100' }` → `createMany` data `match_score: 88`.
  - Ingest `'falls back to the ⭐ score in notes'`: `notes: '🎎 Daruma ⭐ 77/100'`, no `match_score` → `77`.
  - Ingest `'ignores keyword scores and out-of-range values'`: `notes: '關鍵字分數 12'` → `null`; `match_score: 150` with no ⭐ notes → `null`.
  - GET `'orders by score then newest and includes the application'`: assert `findMany` called with `orderBy: [{ match_score: { sort: 'desc', nulls: 'last' } }, { created_at: 'desc' }]` and `include: { platform: true, application: { select: { id: true, current_status: true } } }`; 401 without session (mock `next-auth`'s `getServerSession` as in other session-auth tests, or `vi.mock('next-auth')`).
- [ ] **Step 2: Run** `npx vitest run app/api/ingest app/api/saved-jobs/route.test.ts` → new tests FAIL.
- [ ] **Step 3: Implement.** Ingest: `match_score: toMatchScore(r.match_score) ?? parseAiScore(notes)` per job, passed into `createMany`. GET: the `orderBy` and `include` above.
- [ ] **Step 4: Run** the same command → PASS.
- [ ] **Step 5: Commit** `feat(saved-jobs): sort by match score and accept match_score on ingest`.

### Task 3: Apply / unapply API

**Files:**
- Create: `app/api/saved-jobs/[id]/apply/route.ts`, Test: `app/api/saved-jobs/[id]/apply/route.test.ts`

**Interfaces:**
- `POST /api/saved-jobs/[id]/apply`, body `{ campaign_id?: string | null }` → 201 with the updated `SavedJob` (same `include` as Task 2 GET); 401 no session; 404 not the user's saved job; 409 already applied.
- `DELETE /api/saved-jobs/[id]/apply` → 204; 401; 404 if not the user's or not applied.

- [ ] **Step 1: Write failing tests** (mock `prisma.savedJob.findUnique/update`, `prisma.application.create/delete`, `prisma.$transaction` as `fn => fn(prisma)`, and the session):
  - `'creates an application from the saved job and links it'`: saved job `{ location: 'Sydney', job_type: 'FULL_TIME', work_mode: 'REMOTE', … }`, body `{ campaign_id: 'c1' }` → `application.create` data includes copied fields, `current_status: 'SUBMITTED'`, `campaign_id: 'c1'`, `status_history: { create: { status: 'SUBMITTED' } }`; `savedJob.update` sets `application_id` to the created id; 201.
  - `'falls back to "Not specified" when location is empty'`.
  - `'uses null campaign when none is sent'`: body `{}` → `campaign_id: null`.
  - `'returns 409 when already applied'`: `application_id: 'a1'` → 409, no create.
  - `'returns 404 for another user'`: `findUnique` (scoped by `user_id`) → null → 404.
  - DELETE `'deletes the linked application'`: `application.delete({ where: { id: 'a1' } })`, 204. DELETE not applied → 404.
- [ ] **Step 2: Run** `npx vitest run app/api/saved-jobs` → FAIL.
- [ ] **Step 3: Implement** using `prisma.$transaction(async (tx) => …)` for POST; look up with `where: { id, user_id: session.user.id }`; route signature `(req: NextRequest, ctx: RouteContext<'/api/saved-jobs/[id]/apply'>)` as in `app/api/applications/[id]/route.ts`. The FK's `SET NULL` clears the link on DELETE.
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `feat(saved-jobs): mark a saved job as applied, creating a linked application`.

### Task 4: SavedJobsTable component and paginate helper

**Files:**
- Create: `app/saved/SavedJobsTable.tsx`, Test: `app/saved/SavedJobsTable.test.tsx`
- Create: `app/saved/paginate.ts`, Test: `app/saved/paginate.test.ts`

**Interfaces:**
- `paginate<T>(items: T[], page: number, pageSize: number): { visible: T[]; page: number; totalPages: number }`: `totalPages = max(1, ceil(n / pageSize))`, `page` clamped to `[1, totalPages]`.
- `SavedJobsTable(props: { jobs: SavedJob[]; page: number; pageSize: number; totalCount: number; totalPages: number; pendingIds: Set<string>; onToggleApplied(job: SavedJob): void; onPageChange(page: number): void; onPageSizeChange(size: number): void })` — renders the already-sliced `jobs`.

- [ ] **Step 1: Write failing tests.**
  - `paginate`: 25 items, size 10, page 3 → 5 visible, page 3, totalPages 3; page 4 → clamped to 3; 0 items → `{ visible: [], page: 1, totalPages: 1 }`.
  - Table `'renders score, or — when missing'`.
  - Table `'checkbox has an accessible name and reflects applied state'`: `getByRole('checkbox', { name: 'Mark Frontend Engineer at Acme as applied' })`; applied job is checked and shows a link "Applied" to `/applications/a1`.
  - Table `'calls onToggleApplied'` on click; `'disables the checkbox while pending'` when `pendingIds` has the id.
  - Table `'does not link unsafe job URLs'`: `job_url: 'javascript:alert(1)'` → title is not inside an `<a>`.
  - Table `'pagination controls'`: "Previous page" disabled on page 1; "Next page" calls `onPageChange(2)`; shows `1–10 of 25`.
  - Table passes `axe`.
- [ ] **Step 2: Run** `npx vitest run app/saved` → FAIL.
- [ ] **Step 3: Implement.** Columns per spec: Applied | Score | Role / Company | Location | Platform | Salary | Saved; hide Location/Platform/Salary/Saved below `md`. Reuse `ApplicationTable`'s header/row/pagination classes and the page-size `<select>` + Previous/Next buttons (`app/components/ApplicationTable.tsx:420-570`). Applied rows muted (`text-[#51736E]`). Move `safeUrl` here from `page.tsx`. Saved date format as today (`en-AU`, `Australia/Sydney`).
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `feat(saved-jobs): table view with applied checkbox and pagination`.

### Task 5: Saved Jobs page: filter, URL state, apply/unapply flow

**Files:**
- Modify: `app/saved/page.tsx` (replace grid and `SavedJobCard`), Test: create `app/saved/page.test.tsx`

**Interfaces:**
- Consumes: `GET /api/saved-jobs` (Task 2), `POST/DELETE /api/saved-jobs/[id]/apply` (Task 3), `SavedJobsTable`, `paginate` (Task 4), `useCampaign().activeCampaign`, `ConfirmDeleteModal`, `toast` from `sonner`.

- [ ] **Step 1: Write failing tests** (mock `fetch`, `next/navigation` with a mutable `URLSearchParams`, and `useCampaign` → `{ activeCampaign: { id: 'c1' } }`):
  - `'defaults to Not applied'`: applied jobs are not shown; "All" pill shows them. Pills have `aria-pressed`.
  - `'ticking posts with the active campaign and refetches'`: POST to `/api/saved-jobs/j1/apply` with body `{ campaign_id: 'c1' }`, then GET again.
  - `'a second click while pending sends nothing'`: two clicks → one POST.
  - `'unticking a SUBMITTED application deletes without asking'`: DELETE sent, no dialog.
  - `'unticking a progressed application asks first'`: `current_status: 'FIRST_ROUND'` → alertdialog appears; DELETE only after confirming; cancelling sends nothing.
  - `'shows a toast and reverts on failure'`: POST 500 → `toast.error` called, checkbox unchecked.
  - `'empty filter view'`: all applied + Not applied → "No jobs in this view"; zero saved jobs → existing "No saved jobs yet".
- [ ] **Step 2: Run** `npx vitest run app/saved/page.test.tsx` → FAIL.
- [ ] **Step 3: Implement.** Wrap the content in `<Suspense>` (as `app/applications/page.tsx` does for `useSearchParams`). Filter → `paginate` → `SavedJobsTable`; changing filter or page size resets `page` to 1; write the clamped page back only through the next URL update. Track pending ids in state; optimistic toggle, refetch on success, revert + `toast.error('Could not update — try again')` on failure. Confirm dialog title `Untick and delete this application?`, subtitle `It is at <STATUS_LABELS[status]>; its status history will be deleted too.` Filter pills styled like the Applications filter pills. Keep the "Save job" button and `SaveJobModal`.
- [ ] **Step 4: Run** `npm test && npm run lint && npm run typecheck` → all pass.
- [ ] **Step 5: Commit** `feat(saved-jobs): filterable list page with mark-as-applied`.

### Task 6: job-radar sends match_score and company location (repo `~/mori/job-radar`)

**Files:**
- Modify: `job_radar.py` (`Job`, `parse_himalayas`, `AI_PROMPT`, `AIScore`, `ai_score.one`, `flowpath_payload`)
- Test: `tests/test_offline.py`

**Interfaces:**
- `Job.company_location: str = ""`; `AIScore.company_location: str = ""` (default keeps old fakes valid).
- `flowpath_location(j: Job) -> str` per Global Constraints.
- `flowpath_payload(j)` adds `"match_score": j.score` only when `j.ai`, and uses `flowpath_location(j)` for `"location"`.

- [ ] **Step 1: Write failing tests.**
  - `test_flowpath_location`: `company_location="Sydney, Australia"` → `"Remote · HQ Sydney, Australia"`; empty company location + `location="APAC"` → `"APAC"`; both empty → `"Remote (location unspecified)"`.
  - In `test_himalayas_and_remotive_parse`: a job with 5 `locationRestrictions` → `location == "5 countries incl. Australia"`.
  - Extend `test_ai_score_with_fake_client`: fake returns `company_location="Berlin, Germany"` → `a.company_location == "Berlin, Germany"`; failed job keeps `""`.
  - Extend `test_flowpath_sync`: AI job → `body["jobs"][0]["match_score"] == 80`; a keyword-scored job (`ai=False`) has no `match_score` key.
- [ ] **Step 2: Run** `.venv/bin/python -m pytest tests -q` → new assertions FAIL.
- [ ] **Step 3: Implement.** Prompt addition (English, appended to the instructions): `Also return company_location: where the company is based (HQ, or the office this role reports to), at least the country, e.g. "Sydney, Australia" or "Germany". Use "" if the posting doesn't say.` Set `j.company_location` alongside score/reason.
- [ ] **Step 4: Run** → all pass.
- [ ] **Step 5: Commit** in job-radar `feat(flowpath): send AI match_score and company location`.

### Task 7: Verify, apply migration, open PR

- [ ] **Step 1:** `npm test && npm run lint && npm run typecheck && npm run build` → all succeed.
- [ ] **Step 2:** Check which database `DATABASE_URL` in `.env.local` points to. Only if it is a local database: `npx prisma migrate deploy`, `npm run dev`, tick and untick a job, check it appears/disappears on `/applications`, check filter and paging. If it is production, skip this step and say so; never migrate production from here without Step 3.
- [ ] **Step 3:** Ask the owner before running `npx prisma migrate deploy` against production (Supabase) — must happen before the new code deploys, since GET reads the new columns. job-radar can be deployed any time after (ingest accepts both old and new payloads).
- [ ] **Step 4:** Push `feat/saved-jobs-list`, open PR; push job-radar `main` only with the owner's OK.
