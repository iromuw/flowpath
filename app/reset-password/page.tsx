import type { Metadata } from 'next'
import Image from 'next/image'
import { ResetPasswordForm } from './ResetPasswordForm'

export const metadata: Metadata = { title: 'Reset password' }

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token = '' } = await searchParams

  return (
    <main id="main-content" className="min-h-screen bg-[#F5F2EE] flex items-center justify-center px-4">
      <div className="bg-white rounded-2xl border border-[rgba(26,101,90,0.15)] p-8 w-full max-w-sm shadow-sm">
        <div className="flex justify-center mb-6">
          <Image src="/favicon.svg" alt="Flowpath" width={40} height={40} style={{ height: '40px', width: 'auto' }} />
        </div>
        <h1 className="text-xl font-semibold text-[#1A2520] text-center mb-7">Choose a new password</h1>
        <ResetPasswordForm token={token} />
      </div>
    </main>
  )
}
