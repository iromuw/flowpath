// job-radar's AI match score (0-100). Keyword-fallback scores use a different scale and are never stored.

export function toMatchScore(v: unknown): number | null {
  return typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 100 ? v : null
}

// Notes look like "🎎 Daruma ⭐ 85/100 · reason"; keyword scores ("關鍵字分數 12") don't match.
export function parseAiScore(notes: string | null | undefined): number | null {
  const m = notes?.match(/⭐\s*(\d{1,3})\/100/)
  return m ? toMatchScore(Number(m[1])) : null
}
