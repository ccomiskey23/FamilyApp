import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { TripForm } from '@/components/trips/trip-form'
import type { Profile } from '@/lib/types'
import { getMemberColor } from '@/lib/utils'

export default async function NewTripPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase.from('profiles').select('family_id').eq('id', user.id).single()
  if (!profile?.family_id) redirect('/create-family')

  const { data: members } = await supabase.from('profiles').select('*').eq('family_id', profile.family_id).order('full_name')
  const membersWithColor = ((members ?? []) as Profile[]).map((m, i) => ({ ...m, color: getMemberColor(i) }))

  return (
    <TripForm
      members={membersWithColor}
      familyId={profile.family_id}
      currentUserId={user.id}
    />
  )
}
