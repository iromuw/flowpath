// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js'

vi.mock('@/lib/prisma', () => ({
  prisma: {
    application: { findMany: vi.fn(), findFirst: vi.fn() },
    savedJob: { findMany: vi.fn() },
  },
}))

import { prisma } from '@/lib/prisma'
import { createFlowpathServer, APP_URL } from './mcp'

const db = vi.mocked(prisma, { deep: true })
const USER = 'user-1'

async function connect() {
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair()
  await createFlowpathServer(USER).connect(serverSide)
  const client = new Client({ name: 'test', version: '1.0.0' })
  await client.connect(clientSide)
  return client
}

async function call(name: string, args: Record<string, unknown> = {}) {
  const res = (await (await connect()).callTool({ name, arguments: args })) as {
    content: { text: string }[]
    isError?: boolean
  }
  return { data: JSON.parse(res.content[0].text), isError: res.isError }
}

beforeEach(() => vi.resetAllMocks())

describe('flowpath MCP server', () => {
  it('offers only read-only tools', async () => {
    const { tools } = await (await connect()).listTools()
    expect(tools.map((t) => t.name).sort()).toEqual(['get_application', 'list_applications', 'list_saved_jobs'])
    expect(tools.every((t) => t.annotations?.readOnlyHint === true)).toBe(true)
  })

  it('lists applications scoped to the user, with filters and a Flowpath link', async () => {
    db.application.findMany.mockResolvedValue([
      {
        id: 'a1', job_title: 'Engineer', company: 'Acme', current_status: 'SUBMITTED',
        submitted_date: new Date('2026-12-20T03:00:00Z'), work_mode: 'REMOTE', job_url: null,
        platform: { name: 'Seek' }, campaign: null,
      },
    ] as never)

    const { data } = await call('list_applications', { company: 'ac', status: 'SUBMITTED', submitted_after: '2026-12-01' })

    const args = db.application.findMany.mock.calls[0][0]!
    expect(args.where).toEqual({
      user_id: USER,
      current_status: 'SUBMITTED',
      company: { contains: 'ac', mode: 'insensitive' },
      submitted_date: { gte: new Date('2026-12-01') },
    })
    expect(args.take).toBe(50)
    expect(data[0]).toMatchObject({ submitted_date: '2026-12-20', platform: 'Seek', flowpath_url: `${APP_URL}/applications/a1` })
  })

  it("never returns another user's application", async () => {
    db.application.findFirst.mockResolvedValue(null)
    const { data, isError } = await call('get_application', { id: 'someone-elses' })
    expect(db.application.findFirst.mock.calls[0][0]!.where).toEqual({ id: 'someone-elses', user_id: USER })
    expect(isError).toBe(true)
    expect(data.error).toMatch(/No application/)
  })

  it('lists saved jobs not yet applied to or dismissed by default', async () => {
    db.savedJob.findMany.mockResolvedValue([])
    await call('list_saved_jobs', { min_score: 80 })
    expect(db.savedJob.findMany.mock.calls[0][0]!.where).toEqual({
      user_id: USER,
      match_score: { gte: 80 },
      application_id: null,
      dismissed_at: null,
    })

    await call('list_saved_jobs', { include_applied: true, include_dismissed: true })
    expect(db.savedJob.findMany.mock.calls[1][0]!.where).toEqual({
      user_id: USER, match_score: undefined, application_id: undefined, dismissed_at: undefined,
    })
  })

  it('rejects bad input instead of querying', async () => {
    const res = await (await connect()).callTool({ name: 'list_applications', arguments: { status: 'HIRED' } })
    expect(res.isError).toBe(true)
    expect(db.application.findMany).not.toHaveBeenCalled()
  })
})
