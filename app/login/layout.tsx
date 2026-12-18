import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Sign in',
  description: 'Sign in to Flowpath to track your job applications, interviews and offers in one place.',
  // The one public page worth indexing; overrides the noindex default in the root layout.
  robots: { index: true, follow: true },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
