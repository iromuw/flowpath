// Flowpath MCP server over stdio, for Claude Code / Claude Desktop on this machine.
// Run: npm run mcp (reads DATABASE_URL and JOB_RADAR_USER_EMAIL from .env.local).
// stdout carries the MCP protocol: log to stderr only.
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { createFlowpathServer } from '../lib/mcp'
import { prisma } from '../lib/prisma'

async function main() {
  const email = process.env.JOB_RADAR_USER_EMAIL
  const user = email ? await prisma.user.findUnique({ where: { email }, select: { id: true } }) : null
  if (!user) throw new Error('JOB_RADAR_USER_EMAIL is unset or matches no user')
  await createFlowpathServer(user.id).connect(new StdioServerTransport())
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
