import type { Metadata } from 'next'
import { Dashboard } from './components/Dashboard'

// Same segment as the root layout, so its title.template does not apply here.
export const metadata: Metadata = { title: { absolute: 'Dashboard · Flowpath' } }

export default function Home() {
  return <Dashboard />
}
