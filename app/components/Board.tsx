'use client'

import { useState } from 'react'
import Link from 'next/link'
import {
  DndContext,
  DragOverlay,
  MouseSensor,
  pointerWithin,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import { ALL_STATUSES, STATUS_LABELS, type Application, type ApplicationStatus, type SavedJob } from '@/lib/types'
import { columnOf, daysWaiting, dropStatus, groupApplications, lastUpdate, waitingLabel, type BoardColumn } from '@/lib/board'
import { safeUrl } from '@/lib/safeUrl'

// Saved and Unsuccessful can grow long, so they show the top few and link to the rest.
const SHORT_LIST = 5
const BTN =
  'px-2 py-1 text-[11px] font-medium rounded-lg border border-[rgba(26,101,90,0.3)] text-[#3F786C] bg-white hover:bg-[#E6F4F1] transition-colors disabled:opacity-60 disabled:cursor-wait'
const COLUMNS: { key: BoardColumn; title: string; empty?: string }[] = [
  { key: 'APPLIED', title: 'Applied', empty: 'Nothing waiting' },
  { key: 'INTERVIEWING', title: 'Interviewing' },
  { key: 'OFFER', title: 'Offer' },
  { key: 'UNSUCCESSFUL', title: 'Unsuccessful' },
]

// The scorer repeats the score at the start of its note; the card already shows it.
const reason = (notes: string | null) => notes?.replace(/^🎎 Daruma ⭐ \d+\/100( · )?/u, '')

const shortDate = (date: string | number) =>
  new Date(date).toLocaleDateString('en-AU', { timeZone: 'Australia/Sydney', day: 'numeric', month: 'short' })

// Keeps a press on a control from starting a drag.
const noDrag = { onMouseDown: (e: React.MouseEvent) => e.stopPropagation() }

type DragItem = { from: 'SAVED'; job: SavedJob } | { from: BoardColumn; app: Application }

interface Props {
  savedJobs: SavedJob[]
  applications: Application[]
  pendingIds: Set<string>
  onApply: (job: SavedJob) => void
  onDismiss: (job: SavedJob) => void
  onFollowUp: (app: Application) => void
  onStatusChange: (app: Application, status: ApplicationStatus) => void
  onOpen: (id: string) => void
}

export function Board({ savedJobs, applications, pendingIds, onApply, onDismiss, onFollowUp, onStatusChange, onOpen }: Props) {
  const [dragging, setDragging] = useState<DragItem | null>(null)
  // Mouse only: on touch it would fight with scrolling, and the card controls cover touch and keyboard.
  const sensors = useSensors(useSensor(MouseSensor, { activationConstraint: { distance: 8 } }))
  const groups = groupApplications(applications)

  function handleDragEnd({ active, over }: DragEndEvent) {
    setDragging(null)
    const item = active.data.current as DragItem | undefined
    if (!item || !over) return
    const status = dropStatus(item.from, over.id as BoardColumn)
    if (!status) return
    if ('job' in item) onApply(item.job)
    else onStatusChange(item.app, status)
  }

  return (
    <DndContext
      id="dashboard-board"
      sensors={sensors}
      collisionDetection={pointerWithin}
      onDragStart={({ active }) => setDragging(active.data.current as DragItem)}
      onDragEnd={handleDragEnd}
      onDragCancel={() => setDragging(null)}
    >
      <div className="flex gap-3 overflow-x-auto snap-x snap-mandatory xl:snap-none pb-2">
        <Column
          title="Saved"
          count={savedJobs.length}
          empty="No jobs to review"
          footer={
            <Link href="/saved" className="block pt-3 text-xs text-[#3F786C] hover:text-[#1A2520]">
              {savedJobs.length > 0 ? `View all ${savedJobs.length} →` : 'Go to Saved Jobs →'}
            </Link>
          }
        >
          {savedJobs.slice(0, SHORT_LIST).map((job) => (
            <Card key={job.id} id={job.id} item={{ from: 'SAVED', job }} disabled={pendingIds.has(job.id)}>
              <SavedCard job={job} pending={pendingIds.has(job.id)} onApply={onApply} onDismiss={onDismiss} />
            </Card>
          ))}
        </Column>

        {COLUMNS.map(({ key, title, empty }) => (
          <Column
            key={key}
            title={title}
            count={groups[key].length}
            empty={empty}
            dropId={key}
            canDrop={!!dragging && dropStatus(dragging.from, key) !== null}
            footer={
              key === 'UNSUCCESSFUL' &&
              groups[key].length > SHORT_LIST && (
                <Link href="/applications?filter=UNSUCCESSFUL" className="block pt-3 text-xs text-[#3F786C] hover:text-[#1A2520]">
                  View all {groups[key].length} →
                </Link>
              )
            }
          >
            {(key === 'UNSUCCESSFUL' ? groups[key].slice(0, SHORT_LIST) : groups[key]).map((app) => (
              <Card key={app.id} id={app.id} item={{ from: key, app }} disabled={pendingIds.has(app.id)}>
                <ApplicationCard
                  app={app}
                  pending={pendingIds.has(app.id)}
                  onFollowUp={onFollowUp}
                  onStatusChange={onStatusChange}
                  onOpen={onOpen}
                />
              </Card>
            ))}
          </Column>
        ))}
      </div>

      <Link
        href="/applications"
        className="inline-block mt-3 px-3 py-2 text-xs text-[#3F786C] bg-white border border-[rgba(26,101,90,0.15)] rounded-lg hover:bg-[#E6F4F1] transition-colors"
      >
        Other closed {groups.CLOSED.length} · View all applications →
      </Link>

      <DragOverlay>
        {dragging && (
          <div className="bg-white rounded-lg border border-[#0B7D59] shadow-lg p-3 cursor-grabbing">
            <p className="text-sm font-medium text-[#1A2520]">{'job' in dragging ? dragging.job.job_title : dragging.app.job_title}</p>
            <p className="text-xs text-[#3F786C]">{'job' in dragging ? dragging.job.company : dragging.app.company}</p>
          </div>
        )}
      </DragOverlay>
    </DndContext>
  )
}

interface ColumnProps {
  title: string
  count: number
  empty?: string
  dropId?: BoardColumn
  canDrop?: boolean
  footer?: React.ReactNode
  children: React.ReactNode
}

function Column({ title, count, empty, dropId, canDrop = false, footer, children }: ColumnProps) {
  const { setNodeRef, isOver } = useDroppable({ id: dropId ?? 'SAVED', disabled: !canDrop })
  return (
    <section
      ref={setNodeRef}
      aria-label={title}
      className={`flex-shrink-0 w-[82vw] sm:w-72 xl:w-auto xl:flex-1 xl:min-w-0 snap-start rounded-xl border p-3 min-h-64 transition-colors ${
        isOver
          ? 'bg-[#D3ECE6] border-[#0B7D59]'
          : canDrop
            ? 'bg-[#E6F4F1] border-dashed border-[#0B7D59]'
            : 'bg-[#FAFCFC] border-[rgba(26,101,90,0.15)]'
      }`}
    >
      <h2 className="flex items-center justify-between mb-2 text-sm font-medium text-[#1A2520]">
        {title} <span className="text-xs font-normal text-[#3F786C] tabular-nums">{count}</span>
      </h2>
      {count === 0 && empty && <p className="py-3 text-xs text-[#3F786C]">{empty}</p>}
      <ul className="flex flex-col gap-2">{children}</ul>
      {footer}
    </section>
  )
}

function Card({ id, item, disabled, children }: { id: string; item: DragItem; disabled: boolean; children: React.ReactNode }) {
  // dnd-kit's `attributes` are left out on purpose: they would make the card a focusable button wrapping other buttons.
  const { setNodeRef, listeners, isDragging } = useDraggable({ id, data: item, disabled })
  return (
    <li
      ref={setNodeRef}
      {...listeners}
      className={`bg-white rounded-lg border border-[rgba(26,101,90,0.15)] p-3 cursor-grab hover:border-[rgba(26,101,90,0.30)] transition-colors ${
        isDragging ? 'opacity-40' : ''
      }`}
    >
      {children}
    </li>
  )
}

function SavedCard({ job, pending, onApply, onDismiss }: { job: SavedJob; pending: boolean } & Pick<Props, 'onApply' | 'onDismiss'>) {
  const url = safeUrl(job.job_url)
  const note = reason(job.notes)
  return (
    <>
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm font-medium text-[#1A2520] min-w-0 break-words">
          {url ? (
            <a href={url} target="_blank" rel="noopener noreferrer" draggable={false} className="hover:text-[#0B7D59] hover:underline">
              {job.job_title}
            </a>
          ) : (
            job.job_title
          )}
        </p>
        {job.match_score !== null && (
          <span className="text-xs font-medium text-[#0B7D59] bg-[#E6F4F1] rounded px-1.5 py-0.5 tabular-nums">
            <span className="sr-only">Match score </span>
            {job.match_score}
          </span>
        )}
      </div>
      <p className="text-xs text-[#3F786C] truncate">
        {job.company} · {shortDate(job.created_at)}
      </p>
      {note && <p className="mt-1.5 text-xs text-[#51736E] line-clamp-2">{note}</p>}
      <div className="mt-2 flex items-center justify-between" {...noDrag}>
        <button type="button" disabled={pending} onClick={() => onApply(job)} aria-label={`Mark ${job.job_title} at ${job.company} as applied`} className={BTN}>
          Mark applied
        </button>
        <button
          type="button"
          title="Dismiss"
          disabled={pending}
          onClick={() => onDismiss(job)}
          aria-label={`Dismiss ${job.job_title} at ${job.company}`}
          className="p-1.5 rounded text-[#51736E] hover:text-[#C0392B] hover:bg-[#F5E8E8] transition-colors disabled:opacity-40"
        >
          <svg aria-hidden="true" width="12" height="12" viewBox="0 0 12 12" fill="none">
            <path d="M3 3l6 6M9 3l-6 6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
        </button>
      </div>
    </>
  )
}

function ApplicationCard({
  app,
  pending,
  onFollowUp,
  onStatusChange,
  onOpen,
}: { app: Application; pending: boolean } & Pick<Props, 'onFollowUp' | 'onStatusChange' | 'onOpen'>) {
  const column = columnOf(app.current_status)
  const isWaiting = column === 'APPLIED' || column === 'INTERVIEWING'
  const days = daysWaiting(app)
  const label = waitingLabel(days)
  return (
    <>
      <button
        type="button"
        disabled={pending}
        onClick={() => onOpen(app.id)}
        className="block max-w-full text-left text-sm font-medium text-[#1A2520] break-words hover:text-[#0B7D59] hover:underline"
      >
        {app.job_title}
      </button>
      <p className="text-xs text-[#3F786C] truncate">
        {app.company}
        {column === 'UNSUCCESSFUL' && ` · ${shortDate(lastUpdate(app))}`}
      </p>
      {isWaiting && (
        <p className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs text-[#51736E]">
          Waiting {days} day{days === 1 ? '' : 's'}
          {label && (
            <span
              className={`text-[11px] font-medium rounded px-1.5 py-0.5 ${
                label === 'Follow up' ? 'bg-[#FAEEDA] text-[#854F0B]' : 'bg-[#F5E8E8] text-[#C0392B]'
              }`}
            >
              {label}
            </span>
          )}
        </p>
      )}
      <div className="mt-2 flex flex-wrap items-center gap-2" {...noDrag}>
        <select
          aria-label={`Status of ${app.job_title} at ${app.company}`}
          value={app.current_status}
          disabled={pending}
          onChange={(e) => onStatusChange(app, e.target.value as ApplicationStatus)}
          className="px-1.5 py-1 text-[11px] border border-[rgba(26,101,90,0.3)] rounded-lg text-[#1A2520] bg-white cursor-pointer disabled:opacity-60"
        >
          {ALL_STATUSES.map((s) => (
            <option key={s} value={s}>
              {STATUS_LABELS[s]}
            </option>
          ))}
        </select>
        {isWaiting && (
          <button type="button" disabled={pending} onClick={() => onFollowUp(app)} aria-label={`Record follow-up for ${app.job_title} at ${app.company}`} className={BTN}>
            Followed up
          </button>
        )}
      </div>
    </>
  )
}
