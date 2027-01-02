export type ApplicationStatus =
  | 'SUBMITTED'
  | 'APPLICATION_VIEWED'
  | 'PRE_SCREENING'
  | 'FIRST_ROUND'
  | 'SECOND_ROUND'
  | 'FINAL_ROUND'
  | 'OFFER'
  | 'NO_REPLY'
  | 'WITHDRAWN'
  | 'UNSUCCESSFUL'
  | 'JOB_CLOSED'

export type JobType = 'FULL_TIME' | 'PART_TIME' | 'CONTRACT' | 'CASUAL'
export type WorkMode = 'ONSITE' | 'HYBRID' | 'REMOTE'

export interface JobPlatform {
  id: string
  name: string
  is_active: boolean
  user_id: string
  created_at: string
}

export interface StatusHistory {
  id: string
  application_id: string
  status: ApplicationStatus
  changed_at: string
  note: string | null
}

export interface Application {
  id: string
  job_title: string
  company: string
  location: string
  submitted_date: string
  current_status: ApplicationStatus
  platform_id: string | null
  platform: JobPlatform | null
  job_url: string | null
  company_url: string | null
  salary_range: string | null
  job_type: JobType
  work_mode: WorkMode
  notes: string | null
  created_at: string
  updated_at: string
  status_history: StatusHistory[]
}

export interface Campaign {
  id: string
  name: string
  started_at: string
  ended_at: string | null
  is_active: boolean
  is_archived: boolean
  user_id: string
  created_at: string
  updated_at: string
}

export interface Stats {
  total: number
  byStatus: Record<ApplicationStatus, number>
  byPlatform: Record<string, number>
  noReplyOver30: number
}

export interface WeeklyCount {
  week: string
  count: number
}

export interface PlatformPerformance {
  platform_id: string | null
  label: string
  total: number
  interviews: number
  offers: number
  responseRate: number
}

export interface AnalyticsStats extends Stats {
  weeklyApplications: WeeklyCount[]
  avgDaysToResponse: number
  responseRate: number
  interviewConversionRate: number
  offerRate: number
  platformPerformance: PlatformPerformance[]
  topCompanies: { company: string; count: number }[]
}

export interface SavedJob {
  id: string
  job_title: string
  company: string
  location: string | null
  platform_id: string | null
  platform: JobPlatform | null
  job_url: string | null
  company_url: string | null
  salary_range: string | null
  job_type: JobType
  work_mode: WorkMode
  notes: string | null
  deadline: string | null
  match_score: number | null
  application_id: string | null
  application: { id: string; current_status: ApplicationStatus } | null
  created_at: string
  updated_at: string
}

export const STATUS_LABELS: Record<ApplicationStatus, string> = {
  SUBMITTED: 'Submitted',
  APPLICATION_VIEWED: 'Viewed',
  PRE_SCREENING: 'Pre-Screening',
  FIRST_ROUND: '1st Round',
  SECOND_ROUND: '2nd Round',
  FINAL_ROUND: 'Final Round',
  OFFER: 'Offer',
  NO_REPLY: 'No Reply',
  WITHDRAWN: 'Withdrawn',
  UNSUCCESSFUL: 'Unsuccessful',
  JOB_CLOSED: 'Job Closed',
}

export const JOB_TYPE_LABELS: Record<JobType, string> = {
  FULL_TIME: 'Full Time',
  PART_TIME: 'Part Time',
  CONTRACT: 'Contract',
  CASUAL: 'Casual',
}

export const WORK_MODE_LABELS: Record<WorkMode, string> = {
  ONSITE: 'On-site',
  HYBRID: 'Hybrid',
  REMOTE: 'Remote',
}

export const ALL_STATUSES: ApplicationStatus[] = [
  'SUBMITTED',
  'APPLICATION_VIEWED',
  'PRE_SCREENING',
  'FIRST_ROUND',
  'SECOND_ROUND',
  'FINAL_ROUND',
  'OFFER',
  'NO_REPLY',
  'WITHDRAWN',
  'UNSUCCESSFUL',
  'JOB_CLOSED',
]

// Full class names, because Tailwind only generates classes it can find in the source.
export const STATUS_BADGE_STYLE: Record<ApplicationStatus, string> = {
  SUBMITTED: 'bg-status-applied-bg text-status-applied',
  APPLICATION_VIEWED: 'bg-status-viewed-bg text-status-viewed',
  PRE_SCREENING: 'bg-status-screening-bg text-status-screening',
  FIRST_ROUND: 'bg-status-interview-bg text-status-interview',
  SECOND_ROUND: 'bg-status-interview-bg text-status-interview',
  FINAL_ROUND: 'bg-status-interview-bg text-status-interview',
  OFFER: 'bg-status-offer-bg text-status-offer',
  NO_REPLY: 'bg-status-no-reply-bg text-status-no-reply',
  WITHDRAWN: 'bg-status-rejected-bg text-status-rejected',
  UNSUCCESSFUL: 'bg-status-rejected-bg text-status-rejected',
  JOB_CLOSED: 'bg-status-closed-bg text-status-closed',
}
