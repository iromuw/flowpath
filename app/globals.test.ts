import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from 'vitest'

// Browser UI colours cannot read CSS variables, so these two files repeat the brand hex.
const LITERAL_HEX_ALLOWED = ['app/layout.tsx', 'app/manifest.ts']

test('components take colours from the tokens in globals.css, not literal values', () => {
  const offenders = ['app', 'lib']
    .flatMap((dir) => readdirSync(dir, { recursive: true, encoding: 'utf8' }).map((f) => join(dir, f)))
    .filter((f) => /\.tsx?$/.test(f) && !/generated|\.test\./.test(f) && !LITERAL_HEX_ALLOWED.includes(f))
    .flatMap((file) => (readFileSync(file, 'utf8').match(/#[0-9a-f]{6}\b|\[rgba?\(/gi) ?? []).map((hit) => `${file}: ${hit}`))
  expect(offenders).toEqual([])
})

test('the browser theme colour matches the brand-strong token', () => {
  const brand = readFileSync('app/globals.css', 'utf8').match(/--color-brand-strong:\s*(#[0-9a-f]{6})/i)?.[1]
  expect(brand).toBeDefined()
  for (const file of LITERAL_HEX_ALLOWED) expect(readFileSync(file, 'utf8')).toContain(brand)
})
