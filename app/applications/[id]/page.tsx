import type { Metadata } from 'next'
import { ApplicationDetail } from './ApplicationDetail'

// applications/layout.tsx sets a plain title, which stops the root title.template from reaching this page.
export const metadata: Metadata = { title: { absolute: 'Application · Flowpath' } }

export default async function ApplicationPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  return <ApplicationDetail id={id} />
}
