import { describe, it, expect } from 'vitest'
import { paginate } from './paginate'

const items = Array.from({ length: 25 }, (_, i) => i)

describe('paginate', () => {
  it('returns the requested page', () => {
    expect(paginate(items, 3, 10)).toEqual({ visible: [20, 21, 22, 23, 24], page: 3, totalPages: 3 })
  })

  it('clamps a page past the end to the last page', () => {
    expect(paginate(items, 4, 10)).toMatchObject({ page: 3, visible: [20, 21, 22, 23, 24] })
  })

  it('handles an empty list', () => {
    expect(paginate([], 2, 10)).toEqual({ visible: [], page: 1, totalPages: 1 })
  })
})
