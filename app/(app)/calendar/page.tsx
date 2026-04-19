import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { FamilyCalendar } from '@/components/calendar/family-calendar'
import { getMemberColor } from '@/lib/utils'
import type { Profile, CalendarEvent } from '@/lib/types'

export default async function CalendarPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase
    .from('profiles')
    .select('family_id')
    .eq('id', user.id)
    .single()

  if (!profile?.family_id) redirect('/create-family')

  const now = new Date()
  const start = new Date(now)
  start.setDate(1)
  start.setMonth(start.getMonth() - 1)
  const end = new Date(now)
  end.setMonth(end.getMonth() + 2)

  const [membersRes, eventsRes] = await Promise.all([
    supabase.from('profiles').select('*').eq('family_id', profile.family_id),
    supabase.from('calendar_events')
      .select('*')
      .eq('family_id', profile.family_id)
      .gte('start_time', start.toISOString())
      .lte('start_time', end.toISOString())
      .order('start_time', { ascending: true }),
  ])

  const members = (membersRes.data ?? []) as Profile[]
  const events = (eventsRes.data ?? []) as CalendarEvent[]

  const membersWithColor = members.map((m, i) => ({ ...m, color: getMemberColor(i) }))

  return (
    <FamilyCalendar
      members={membersWithColor}
      events={events}
      currentUserId={user.id}
    />
  )
}
