import type { Metadata, Viewport } from 'next'
import { Geist } from 'next/font/google'
import { SpeedInsights } from '@vercel/speed-insights/next'
import { Providers } from './components/Providers'
import { RegisterSW } from './components/RegisterSW'
import './globals.css'

const geist = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
})

export const viewport: Viewport = {
  themeColor: '#0FA878',
}

export const metadata: Metadata = {
  title: { default: 'Flowpath', template: '%s · Flowpath' },
  description: 'Track your job applications in one place',
  // Private by default: every page is behind sign-in except the ones that opt back in (see app/login/layout.tsx).
  robots: { index: false, follow: false },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'Flowpath',
  },
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" className={`${geist.variable} h-full`}>
      <body className="h-full font-sans antialiased">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[100] focus:px-4 focus:py-2 focus:rounded-lg focus:bg-white focus:text-[#1A2520] focus:shadow-lg"
        >
          Skip to content
        </a>
        <Providers>{children}</Providers>
        <RegisterSW />
        <SpeedInsights />
      </body>
    </html>
  )
}
