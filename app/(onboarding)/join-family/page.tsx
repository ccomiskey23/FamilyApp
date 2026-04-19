'use client'

import { useState, useEffect, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

function JoinFamilyForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [code, setCode] = useState(searchParams.get('code') || '')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)

    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { router.push('/login'); return }

    const { data: family } = await supabase
      .from('families')
      .select('id, name')
      .eq('invite_code', code.toUpperCase().trim())
      .single()

    if (!family) {
      setError('That code doesn\'t match any family. Double-check and try again.')
      setLoading(false)
      return
    }

    await supabase
      .from('profiles')
      .update({ family_id: family.id })
      .eq('id', user.id)

    const { data: profile } = await supabase
      .from('profiles')
      .select('full_name')
      .eq('id', user.id)
      .single()

    await supabase.from('activity_feed').insert({
      family_id: family.id,
      actor_id: user.id,
      type: 'member_joined',
      summary: `${profile?.full_name ?? 'Someone'} joined the family`,
    })

    router.push('/connect-calendar')
  }

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
      <h2 className="text-xl font-semibold text-slate-900 mb-1">Join your family</h2>
      <p className="text-slate-500 text-sm mb-6">
        Enter the 6-character code a family member shared with you.
      </p>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <Input
          label="Invite code"
          type="text"
          value={code}
          onChange={e => setCode(e.target.value.toUpperCase())}
          placeholder="e.g. ABC123"
          className="text-center text-2xl tracking-widest font-mono uppercase"
          maxLength={6}
          autoFocus
          required
        />
        {error && <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg">{error}</p>}
        <Button type="submit" size="lg" loading={loading} className="w-full mt-1">
          Join family
        </Button>
      </form>
      <p className="text-center text-sm text-slate-500 mt-4">
        Starting a new family?{' '}
        <Link href="/create-family" className="text-blue-600 hover:underline font-medium">
          Create one
        </Link>
      </p>
    </div>
  )
}

export default function JoinFamilyPage() {
  return (
    <Suspense>
      <JoinFamilyForm />
    </Suspense>
  )
}
