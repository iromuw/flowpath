# Dashboard Board Implementation Plan

> **For agentic workers:** implement task by task with superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Replace the dashboard's charts and table with one board for picking the next job and following up on applications.

**Architecture:** Pure rules (columns, order, waiting days, drop targets) live in `lib/board.ts`. `Dashboard.tsx` owns data, optimistic updates and toasts; `Board.tsx` only renders and reports actions. The only API change is `followed_up` on `PATCH /api/applications/[id]`.

**Tech Stack:** Next.js 16, React 19, `@dnd-kit/core` (installed), sonner, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-29-dashboard-board-design.md`

## Global Constraints

- No new dependency and no schema change.
- Labels: `Follow up` from 14 days, `Auto-closes in N days` from 25; the auto-close job runs at 30.
- History note is exactly `Followed up`. Drops set `SUBMITTED`, `FIRST_ROUND`, `OFFER`.
- Drag uses `MouseSensor` only; everything is also reachable by button or status menu.
- `npm test`, `npm run lint` (0 errors), `npm run typecheck` and e2e pass.

## Review Focus

- Campaigns still loading: do not fetch every campaign's applications first (Task 3).
- Double click on Applied: one request only (Task 3).
- `javascript:` job URL: plain text, not a link (Task 3).
- Application with no history entry: count from `submitted_date` (Task 1).
- Past 30 days but the daily job has not run yet: `Auto-closes today`, never a negative number (Task 1).

### Task 1: Board rules

**Files:** Create `lib/board.ts`, `lib/board.test.ts`

**Produces:** `columnOf(status): BoardColumn | 'CLOSED'`; `groupApplications(apps): Record<BoardColumn | 'CLOSED', Application[]>`; `daysWaiting(app, now?): number`; `waitingLabel(days): string | null`; `dropStatus(from: BoardColumn | 'SAVED', to: BoardColumn): ApplicationStatus | null`

- [x] Failing tests, then implementation

### Task 2: Follow-up API

**Files:** Modify `app/api/applications/[id]/route.ts`; create `route.test.ts` beside it

- [x] Failing tests: `followed_up: true` creates history `{ status: <current>, note: 'Followed up' }` and leaves the status alone; another user's application is 404; a normal status change is unaffected
- [x] Implement

### Task 3: Board UI

**Files:** Create `app/components/Board.tsx`, `app/components/Dashboard.test.tsx`, `lib/safeUrl.ts` (moved from `SavedJobsTable.tsx`); rewrite `app/components/Dashboard.tsx`

- [x] Failing component tests for apply, dismiss, follow up, status change, Undo, failure, load error and retry, 401, axe, and the Review Focus lines
- [x] Implement

### Task 4: Remove what only the old dashboard used

**Files:** Delete `DonutChart.tsx`, `PlatformBar.tsx`, `StatCard.tsx`, `StatCard.test.tsx`; remove the `showAll={false}` mode from `ApplicationTable.tsx`

- [x] Remove, then typecheck and lint

### Task 5: End to end

**Files:** Modify `e2e/core-flows.spec.ts`

- [x] Drag a card from Saved to Applied, reload, and it is still in Applied
- [x] Look at it at desktop and phone widths
