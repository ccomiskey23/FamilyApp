'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { generateInviteCode } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

export default function CreateFamilyPage() {
  const router = useRouter()
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!name.trim()) return
    setError('')
    setLoading(true)

    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { router.push('/login'); return }

    const inviteCode = generateInviteCode()
    const { data: family, error: familyError } = await supabase
      .from('families')
      .insert({ name: name.trim(), invite_code: inviteCode, created_by: user.id })
      .select()
      .single()

    if (familyError || !family) {
      setError('Something went wrong. Please try again.')
      setLoading(false)
      return
    }

    await supabase
      .from('profiles')
      .update({ family_id: family.id })
      .eq('id', user.id)

    await supabase.from('activity_feed').insert({
      family_id: family.id,
      actor_id: user.id,
      type: 'member_joined',
      summary: 'created the family',
    })

    router.push('/connect-calendar')
  }

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
      <h2 className="text-xl font-semibold text-slate-900 mb-1">Create your family</h2>
      <p className="text-slate-500 text-sm mb-6">You can invite others once it&apos;s set up.</p>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <Input
          label="Family name"
          type="text"
          value={name}
          onChange={e => setName(e.target.value)}
          placeholder="e.g. The Comiskeys"
          autoFocus
          required
        />
        {error && <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg">{error}</p>}
        <Button type="submit" size="lg" loading={loading} className="w-full mt-1">
          Create family
        </Button>
      </form>
      <p className="text-center text-sm text-slate-500 mt-4">
        Have an invite code?{' '}
        <Link href="/join-family" className="text-blue-600 hover:underline font-medium">
          Join a family
        </Link>
      </p>
    </div>
  )
}
