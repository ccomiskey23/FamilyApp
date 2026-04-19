import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { SettingsClient } from '@/components/settings/settings-client'
import { getMemberColor } from '@/lib/utils'
import type { Profile, Family } from '@/lib/types'

export default async function SettingsPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase.from('profiles').select('*').eq('id', user.id).single()
  if (!profile?.family_id) redirect('/create-family')

  const [familyRes, membersRes, connRes] = await Promise.all([
    supabase.from('families').select('*').eq('id', profile.family_id).single(),
    supabase.from('profiles').select('id, full_name').eq('family_id', profile.family_id).order('full_name'),
    supabase.from('calendar_connections').select('provider, created_at').eq('user_id', user.id),
  ])

  const memberIndex = (membersRes.data ?? []).findIndex(m => m.id === user.id)
  const profileWithColor = { ...profile as Profile, color: getMemberColor(memberIndex) }

  return (
    <SettingsClient
      profile={profileWithColor}
      family={familyRes.data as Family}
      memberCount={(membersRes.data ?? []).length}
      connections={connRes.data ?? []}
    />
  )
}
