import { describe, it, expect } from 'vitest'
import { parseAiScore, toMatchScore } from './matchScore'

describe('parseAiScore', () => {
  it('reads the AI score from job-radar notes', () => {
    expect(parseAiScore('🎎 Daruma ⭐ 85/100 · 很適合')).toBe(85)
    expect(parseAiScore('🎎 Daruma ⭐ 100/100')).toBe(100)
  })

  it('ignores keyword scores and other text', () => {
    expect(parseAiScore('🎎 Daruma 關鍵字分數 12')).toBeNull()
    expect(parseAiScore('score 9')).toBeNull()
    expect(parseAiScore(null)).toBeNull()
  })
})

describe('toMatchScore', () => {
  it('accepts numbers from 0 to 100', () => {
    expect(toMatchScore(72)).toBe(72)
    expect(toMatchScore(0)).toBe(0)
  })

  it('rejects out-of-range and non-numbers', () => {
    expect(toMatchScore(101)).toBeNull()
    expect(toMatchScore(-1)).toBeNull()
    expect(toMatchScore('80')).toBeNull()
    expect(toMatchScore(NaN)).toBeNull()
  })
})
