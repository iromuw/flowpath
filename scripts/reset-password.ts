// Reset a user's password directly in the database (there is no email-based reset flow).
// Usage: npm run reset:password -- you@example.com
// Needs DATABASE_URL in .env / .env.local (e.g. `vercel env pull .env.local`).
import * as dotenv from 'dotenv'
import * as path from 'path'

dotenv.config({ path: path.resolve(__dirname, '..', '.env') })
dotenv.config({ path: path.resolve(__dirname, '..', '.env.local') })

import { createInterface } from 'node:readline/promises'
import { hash } from 'bcryptjs'

async function main() {
  // Dynamic import: static imports are hoisted and would build the Prisma client before dotenv runs.
  const email = process.argv[2]
  if (!email) throw new Error('Usage: npm run reset:password -- you@example.com')
  if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL is not set. Try: npx vercel env pull .env.local --environment=production')
  }
  const { prisma } = await import('../lib/prisma')

  try {
    await reset(prisma, email)
  } finally {
    await prisma.$disconnect()
  }
}

async function reset(prisma: (typeof import('../lib/prisma'))['prisma'], email: string) {
  const user = await prisma.user.findUnique({ where: { email } })
  if (!user) throw new Error(`No user with email ${email}`)

  const rl = createInterface({ input: process.stdin, output: process.stdout })
  const password = await rl.question('New password (min 8 chars): ')
  const again = await rl.question('Repeat new password: ')
  rl.close()
  if (password.length < 8) throw new Error('Password must be at least 8 characters')
  if (password !== again) throw new Error('Passwords do not match')

  // Same cost factor as seed-demo.ts; login compares with bcryptjs.compare.
  await prisma.user.update({ where: { id: user.id }, data: { password: await hash(password, 12) } })
  console.log(`Password updated for ${email}`)
}

main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e)
    process.exitCode = 1
  })
