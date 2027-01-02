# Dashboard: job board for following up and applying next

Date: 2026-12-29
Status: approved 2026-12-29

## Intent

The owner opens Flowpath to do two equally important things: follow up on jobs already applied to, and pick the next job to apply to. Today's dashboard helps with neither. Its charts are repeated in more detail on Analytics, and its table is a shorter All Applications. Replace it with a board that does both jobs.

## Goals

- The dashboard (`/`) shows one board. Saved is where you pick the next job; Applied is where you follow up.
- Moving a job forward takes one action, with no forms.
- It is obvious which applications have waited longest, and which are about to be closed automatically.
- Finished applications stay out of the way. The older campaign has 152 of them.

## Non-goals

- Interview dates and reminders. `StatusHistory.scheduled_at` exists but nothing in the UI sets it. This is a good next step.
- A separate "today" list above the board (option B below).
- Custom columns, or manually ordering cards within a column.
- Changes to Analytics, or to how All Applications and Saved Jobs look and work.
- Database schema changes.

## Anti-goals

- A mis-drag must never delete an application or its history.
- The waiting days on a card must never disagree with the job that auto-closes applications.

## Approaches considered

- **A. One board that does both (chosen).** Each job appears once and the screen stays simple. Reminders come from sort order and labels rather than a separate list.
- **B. A "today" strip above a board.** To-dos are more explicit, but cards appear twice and the board is pushed down. With current data, where the longest wait is 11 days, the follow-up half would be empty. It can be added on top of A later.
- **Board/table toggle on All Applications.** Smaller change, but leaves the dashboard as unhelpful as it is now.
- **A separate board page.** Overlaps with the dashboard.

## Layout

```text
Good afternoon                                         [+ Log application]
Applied this week 2 · Waiting 8 · Interviewing 0

Saved 64            Applied 8            Interviewing 0     Offer 0
┌────────────────┐  ┌────────────────┐
│ ClickHouse  86 │  │ ABC            │
│ Senior Full... │  │ Front-end S... │
│ scorer's note  │  │ Waiting 11 days│
│ [Mark app.] [x]│  │ [Followed up]  │
└────────────────┘  │ [Status v]     │
View all 64 ->      └────────────────┘
                                         > Closed 1 (collapsed)
```

UI text is in English, like the rest of the app. The stat cards, donut chart, platform bars and table are removed from the dashboard.

## Columns

| Column | Contains | Order |
|---|---|---|
| Saved | Not applied, not dismissed. First 5 only, with a link to `/saved` | Match score, highest first; same score: newest saved date first; no score last |
| Applied | Submitted, Viewed | Waiting longest first |
| Interviewing | Pre-Screening, 1st, 2nd, Final Round | Waiting longest first |
| Offer | Offer | Most recently updated first |
| Unsuccessful | Unsuccessful. Latest 5 only, with a link to the filtered list | Most recently updated first |
| Other closed | No Reply, Withdrawn, Job Closed | Collapsed row below the board: the count, with a link to `/applications` |

The Saved order is what `GET /api/saved-jobs` already returns, so the board and the Saved Jobs page always agree.

Applications come from the active campaign. Saved jobs do not belong to a campaign, so the Saved column is the same in every campaign.

## Cards

**Saved:** title (links to the posting), company, score, saved date, and the scorer's note cut to two lines.
- `Mark applied` marks it applied in the active campaign, using the existing apply endpoint.
- `x` dismisses it, using the existing dismiss endpoint. The next job takes its place.

**Applied and Interviewing:** title (opens the existing detail panel), company, current status, and `Waiting N days`.
- A status menu on every card offers all statuses, including the closed ones.
- `Followed up` records a follow-up.

**Offer and Unsuccessful:** the same, without waiting days or `Followed up`. Unsuccessful also shows the date it was last updated.

## Waiting days and follow-up

- Waiting days count from the latest status history entry. The daily `check-no-reply` job uses the same clock.
- From 14 days, the card is labelled `Follow up`.
- From 25 days, the label becomes `Auto-closes in N days`. At 30 days the existing job marks Applied as No Reply (or Unsuccessful if it had been viewed) and Interviewing as Unsuccessful.
- `Followed up` adds a history entry with the current status and the note "Followed up". The status does not change, but the waiting days and the 30-day clock both restart.
- `PATCH /api/applications/[id]` accepts `followed_up: true` for this. It is the only API change.

An application logged late counts from the day it was logged, not the day it was submitted, because that is how the auto-close job counts.

## Dragging

- Saved to Applied: same as the `Mark applied` button. Saved cannot be dropped on any other column.
- Applied, Interviewing, Offer and Unsuccessful: cards move freely between the four. Dropping sets Submitted, 1st Round, Offer or Unsuccessful; use the status menu for a more exact status.
- Dropping on the same column does nothing, so a Final Round card is never reset by accident.
- Nothing can be dropped on Saved, because un-applying deletes the application and its history.
- Other closed is not a drop target. Those statuses use the status menu.
- Dragging is mouse only. On touch and keyboard, the buttons and status menu do everything dragging does, and touch scrolling keeps working.

## Feedback and errors

- Changes show immediately, then the board reloads. If a change fails, the card goes back and a toast says so.
- Applying, dismissing and changing status each show a toast with Undo. Undoing a status change is recorded in the history as another change.
- Undo after applying deletes the application that was just created, as on the Saved Jobs page.
- A card ignores further actions while one is in progress.
- If loading fails, the board shows an error with a retry button, not an empty board.
- A 401 sends you to login.

## Small screens and empty states

- On small screens the columns scroll sideways, one at a time.
- Empty Saved: "No jobs to review", with a link to Saved Jobs. Empty Applied: "Nothing waiting". The other columns show only their header and an empty area.

## Implementation notes

- Drag and drop uses `@dnd-kit/core`, already used by the campaigns board. No new dependency.
- Column grouping, sorting and waiting days live in one pure function file, so they can be tested without the UI.
- Reuse the existing Add Application dialog and detail panel.
- Remove what the old dashboard alone used: `DonutChart`, `PlatformBar`, `StatCard` and its test, and the dashboard-only mode of `ApplicationTable`.

## Testing

- Unit: status to column, column order, waiting days, and the 14, 25 and 30 day boundaries.
- API: `followed_up` adds a history entry without changing the status; another user's application returns 404.
- Component: apply, dismiss, follow up, status change, Undo, failure puts the card back, and an axe check.
- E2E: drag a card from Saved to Applied; after a reload it is still in Applied.
- Manual check in the browser, on desktop and phone widths.

## Decisions confirmed by the owner

1. Saved sorts by score first, and the saved date only breaks ties. A new 72 stays below an older 80.
2. Dropping on Interviewing sets 1st Round.
3. The thresholds are 14 and 25 days.
4. Closed shows only a count and a link, not the cards. Changed on 2027-01-02: the owner asked for an Unsuccessful column; the other closed statuses still show only a count.
