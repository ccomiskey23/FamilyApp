import { createClient } from '@/lib/supabase/server'
import { redirect, notFound } from 'next/navigation'
import { TripForm } from '@/components/trips/trip-form'
import type { Profile, Trip, TripFlight } from '@/lib/types'
import { getMemberColor } from '@/lib/utils'

export default async function EditTripPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase.from('profiles').select('family_id').eq('id', user.id).single()
  if (!profile?.family_id) redirect('/create-family')

  const [tripRes, flightsRes, membersRes] = await Promise.all([
    supabase.from('trips').select('*').eq('id', id).eq('family_id', profile.family_id).single(),
    supabase.from('trip_flights').select('*').eq('trip_id', id).order('departure_time'),
    supabase.from('profiles').select('*').eq('family_id', profile.family_id).order('full_name'),
  ])

  if (!tripRes.data) notFound()

  const members = ((membersRes.data ?? []) as Profile[]).map((m, i) => ({ ...m, color: getMemberColor(i) }))

  return (
    <TripForm
      trip={tripRes.data as Trip}
      flights={flightsRes.data as TripFlight[]}
      members={members}
      familyId={profile.family_id}
      currentUserId={user.id}
    />
  )
}
