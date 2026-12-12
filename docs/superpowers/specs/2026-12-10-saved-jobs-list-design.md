# Saved Jobs: list view, match-score sort, mark as applied

Date: 2026-12-10

## Intent

The Saved Jobs page is a 3-column grid of small cards and reads as cluttered. Most saved jobs come from job-radar, which scores each one; the owner wants to work through them best-match first, and when they apply to one, tick it off and have it appear in Applications without retyping it.

## Goals

- Saved Jobs shows a table styled like the Applications list (same header, row, and pagination look).
- Rows are sorted by match score, highest first. Jobs with no score sort last, newest first among themselves.
- Each row has an "Applied" checkbox. Ticking it creates an Application from the saved job; the saved job stays in the list, marked applied.
- Unticking removes that Application again, so a mis-click is fully reversible.
- A filter switches between Not applied (default), Applied, and All.
- The list is paginated with the same page-size choices as Applications (10/20/30/50).

## Non-goals

- Deleting or editing saved jobs (not possible today; not part of this change).
- Making saved jobs campaign-scoped.
- Server-side pagination. Data is one person's job search; fetch all and page in the browser, as Applications does.
- Reusing `ApplicationTable` itself: it is 576 lines tied to application statuses and filters. Saved Jobs gets its own smaller table with the same styling.

## Anti-goals

- Saved Jobs and Applications must never disagree: no "applied" saved job whose Application is gone, and no duplicate Applications from ticking twice.
- Unticking must not silently throw away an Application that has progressed (viewed, interview rounds, offer…).

## Approaches considered

1. **Saved job links to the Application it created (chosen).** `SavedJob.application_id` points at the Application. Applied = link present. Untick deletes the linked Application; deleting the Application elsewhere clears the link automatically. The two sides stay consistent by construction.
2. Boolean / timestamp "applied" flag with no link. Smallest change, but untick leaves the Application behind, re-ticking duplicates it, and deleting from Applications leaves a stale "applied" mark.
3. Match saved jobs to applications by `job_url`. Rejected: hand-saved jobs often have no URL, so matching is unreliable.

The owner picked approach 1.

## Design

### Data (one Prisma migration)

On `SavedJob`:

- `match_score Float?`: job-radar's score. Null for hand-saved jobs.
- `application_id String? @unique` with a relation to `Application`, `onDelete: SetNull`. Deleting the Application (from anywhere) automatically returns the saved job to "not applied". `@unique` makes one saved job ↔ at most one application.

`match_score` holds only job-radar's AI score (0-100). Keyword-fallback scores (roughly 10-30, a different scale) are not stored, so those jobs sort with the unscored ones.

Backfill in the migration SQL: for existing rows whose `notes` contain job-radar's AI format `⭐ <n>/100` (e.g. `🎎 Daruma ⭐ 85/100 · …`), set `match_score` to `n`. Ignore `關鍵字分數 <n>`. Leave `notes` untouched.

### Ingest (`/api/ingest/saved-jobs`)

Accept an optional numeric `match_score` per job (0-100, else ignored) and store it. If it is absent, fall back to parsing `⭐ <n>/100` from `notes`, so job-radar keeps working before it is updated to send the field.

### job-radar changes (separate repo, `~/mori/job-radar`)

Location today comes straight from each source and describes where the candidate may be: Remotive gives a region ("APAC", "USA"), Himalayas gives up to 3 country names or a Chinese summary ("12 國（含 Australia）"), PowerToFly mostly just "Remote". Every job job-radar sends is fully remote, and jobs that require being somewhere the owner can't be are already filtered out (`region_mode = "hide"`), so the candidate-location string carries little. The owner wants **where the company is** instead, at least the country.

- `AIScore` gains a `company_location` field; the prompt asks where the company is based (HQ or the office the role reports to), country level at minimum, e.g. "Sydney, Australia" or "Germany"; "" if the posting doesn't say. The AI already reads the full posting, so this adds no extra call.
- Sent location: `"Remote · HQ <company_location>"` (e.g. `Remote · HQ Sydney, Australia`).
- When the AI gives no company location (or AI scoring failed), fall back to the source location, with the Himalayas summary in English (`"12 countries incl. Australia"`); if that is empty too, send `"Remote (location unspecified)"`.
- `flowpath_payload` sends `match_score` (AI score only; omitted for keyword scores).
- Offline tests cover the company-location format, each fallback, and the payload fields.

### API

- `GET /api/saved-jobs`: also returns `match_score`, `application_id`, and the linked application's `current_status` (for the untick warning). Order: `match_score desc nulls last, created_at desc`.
- `POST /api/saved-jobs/[id]/apply`: body `{ campaign_id?: string }`. In one transaction: check the saved job belongs to the user and is not already applied (409 if it is), create the Application (copying fields below, `current_status: SUBMITTED`, `submitted_date: now`, one `StatusHistory` SUBMITTED row, same as `POST /api/applications`), and set `application_id`. Returns the updated saved job.
- `DELETE /api/saved-jobs/[id]/apply`: deletes the linked Application (must belong to the user), which clears the link via `SetNull`. 404 if not applied.

Field copy, saved job → application: `job_title`, `company`, `job_url`, `company_url`, `salary_range`, `job_type`, `work_mode`, `platform_id`, `notes`. `location`: the saved job's, or `"Not specified"` when empty, since Application requires it. `campaign_id`: the active campaign the page sends (from `useCampaign()`), or null.

### Page (`/saved`)

Table columns, matching Applications' style and responsive hiding:

| Applied | Score | Role / Company | Location | Platform | Salary | Saved |
|---|---|---|---|---|---|---|

- Score shows the number, or "—" when null.
- Role links to `job_url` when it is http(s) (keep the existing `safeUrl` guard).
- Applied rows show a small "Applied" badge linking to `/applications/<id>`, and render muted.
- On small screens, hide Location, Platform, Salary, and Saved; keep Applied, Score, Role / Company.

Filter: three pills, Not applied / Applied / All, styled like the Applications filter pills. Filter, page, and page size live in URL params (`filter`, `page`, `pageSize`) like Applications, and changing the filter resets to page 1.

Ticking: optimistic checkbox, call `POST …/apply`, refetch; on error revert and show a toast (the project already uses `sonner`). Unticking: if the linked Application's status is still SUBMITTED, delete straight away; otherwise open the existing `ConfirmDeleteModal` first ("This application is at First Round; unticking deletes it and its history.").

Empty states: keep the current "No saved jobs yet" screen when there are no saved jobs at all; when a filter yields nothing, show a short "No jobs in this view" line instead.

Accessibility: checkbox has an accessible name ("Mark <role> at <company> as applied"); table and filter pills follow the existing jsx-a11y and axe patterns.

### Tests

- API: apply creates the Application and the link; applying twice → 409; unapply deletes the Application; another user's saved job → 404.
- Ingest: `match_score` stored; fallback parses `⭐ 85/100` from notes and ignores `關鍵字分數 12`.
- Component: sorting (score desc, nulls last), filter pills, checkbox accessible name, axe check.

## Builder's calls (not discussed; adjust freely)

- `"Not specified"` as the location fallback.
- `submitted_date` = the moment of ticking.
- Applied jobs stay in the order they sort by score, not moved to the bottom (the default filter hides them anyway).
- Toast via `sonner` for apply/unapply errors.
