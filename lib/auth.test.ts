// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from 'vitest'

const calls: string[] = []
const tx = {
  $executeRaw: vi.fn(async () => { calls.push('lock'); return 1 }),
  campaign: {
    count: vi.fn(async () => { calls.push('count'); return 0 }),
    create: vi.fn(async () => { calls.push('create'); return {} }),
  },
}
vi.mock('./prisma', () => ({
  prisma: { $transaction: vi.fn(async (fn: (t: typeof tx) => unknown) => fn(tx)) },
}))

import { authOptions } from './auth'

const signIn = (id?: string) =>
  authOptions.callbacks!.signIn!({ user: { id: id as string }, account: null } as never)

beforeEach(() => {
  calls.length = 0
  vi.clearAllMocks()
})

describe('signIn default campaign', () => {
  it('takes the per-user lock before counting, then creates the first campaign', async () => {
    expect(await signIn('user-1')).toBe(true)
    expect(calls).toEqual(['lock', 'count', 'create'])
    expect(tx.campaign.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ user_id: 'user-1', is_active: true }),
    })
  })

  it('creates nothing when the user already has a campaign', async () => {
    tx.campaign.count.mockResolvedValueOnce(1)
    expect(await signIn('user-1')).toBe(true)
    expect(tx.campaign.create).not.toHaveBeenCalled()
  })
})
