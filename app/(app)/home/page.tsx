import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { Avatar } from '@/components/ui/avatar'
import { formatRelativeTime, getMemberColor, isSameDay, isToday } from '@/lib/utils'
import type { ActivityFeedItem, Profile, CalendarEvent } from '@/lib/types'

export default async function HomePage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .single()

  if (!profile?.family_id) redirect('/create-family')

  const [familyRes, feedRes, membersRes, eventsRes] = await Promise.all([
    supabase.from('families').select('name').eq('id', profile.family_id).single(),
    supabase.from('activity_feed')
      .select('*')
      .eq('family_id', profile.family_id)
      .order('created_at', { ascending: false })
      .limit(20),
    supabase.from('profiles').select('*').eq('family_id', profile.family_id),
    supabase.from('calendar_events')
      .select('*')
      .eq('family_id', profile.family_id)
      .gte('start_time', new Date().toISOString())
      .lte('start_time', new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString())
      .order('start_time', { ascending: true })
      .limit(20),
  ])

  const family = familyRes.data
  const feed = (feedRes.data ?? []) as ActivityFeedItem[]
  const members = (membersRes.data ?? []) as Profile[]
  const events = (eventsRes.data ?? []) as CalendarEvent[]

  const memberMap = Object.fromEntries(members.map((m, i) => [m.id, { ...m, color: getMemberColor(i) }]))

  const today = new Date()
  const todayEvents = events.filter(e => isSameDay(new Date(e.start_time), today))
  const upcomingEvents = events.filter(e => !isSameDay(new Date(e.start_time), today)).slice(0, 5)

  const hasCalendar = await supabase
    .from('calendar_connections')
    .select('id')
    .eq('user_id', user.id)
    .single()
    .then(r => !!r.data)

  return (
    <div>
      {/* Header */}
      <div className="bg-white border-b border-slate-200 px-4 pt-12 pb-4 flex items-center justify-between sticky top-0 z-10">
        <h1 className="text-xl font-bold text-slate-900">{family?.name ?? 'Family'}</h1>
        <Link href="/settings">
          <Avatar
            name={profile.full_name}
            imageUrl={profile.avatar_url}
            color={getMemberColor(members.findIndex(m => m.id === user.id))}
            size="sm"
          />
        </Link>
      </div>

      <div className="px-4 py-4 flex flex-col gap-6">
        {/* Calendar connect nudge */}
        {!hasCalendar && (
          <Link href="/connect-calendar" className="block bg-blue-50 border border-blue-200 rounded-2xl p-4">
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5">
                <svg className="w-4 h-4 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5" />
                </svg>
              </div>
              <div>
                <p className="text-sm font-semibold text-blue-900">Connect your calendar</p>
                <p className="text-xs text-blue-700 mt-0.5">Your family will see when you&apos;re free. Takes 30 seconds.</p>
              </div>
              <svg className="w-4 h-4 text-blue-400 ml-auto flex-shrink-0 mt-1" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
              </svg>
            </div>
          </Link>
        )}

        {/* Today's events */}
        <section>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Today</h2>
            <Link href="/calendar" className="text-xs text-blue-600 font-medium">See calendar</Link>
          </div>
          {todayEvents.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-4 text-center text-sm text-slate-400">
              Nothing on the calendar today
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {todayEvents.map(event => {
                const owner = memberMap[event.user_id]
                const isOwn = event.user_id === user.id
                const showTitle = isOwn || event.privacy !== 'busy'
                return (
                  <div key={event.id} className="bg-white rounded-2xl border border-slate-200 p-4 flex items-center gap-3">
                    <div className="w-1 h-10 rounded-full flex-shrink-0" style={{ backgroundColor: owner?.color ?? '#94a3b8' }} />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">
                        {showTitle ? event.title : 'Busy'}
                      </p>
                      <p className="text-xs text-slate-500">
                        {owner?.full_name} · {event.all_day ? 'All day' : new Date(event.start_time).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}
                      </p>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </section>

        {/* Upcoming */}
        {upcomingEvents.length > 0 && (
          <section>
            <h2 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">Upcoming</h2>
            <div className="flex flex-col gap-2">
              {upcomingEvents.map(event => {
                const owner = memberMap[event.user_id]
                const isOwn = event.user_id === user.id
                const showTitle = isOwn || event.privacy !== 'busy'
                const eventDate = new Date(event.start_time)
                return (
                  <div key={event.id} className="bg-white rounded-2xl border border-slate-200 p-4 flex items-center gap-3">
                    <div className="w-1 h-10 rounded-full flex-shrink-0" style={{ backgroundColor: owner?.color ?? '#94a3b8' }} />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">
                        {showTitle ? event.title : 'Busy'}
                      </p>
                      <p className="text-xs text-slate-500">
                        {owner?.full_name} · {eventDate.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}
                      </p>
                    </div>
                  </div>
                )
              })}
            </div>
          </section>
        )}

        {/* Recent updates */}
        <section>
          <h2 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">Recently updated</h2>
          {feed.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 text-center">
              <p className="text-slate-400 text-sm">Updates will appear here as your family adds things.</p>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {feed.map(item => {
                const actor = memberMap[item.actor_id]
                const href = item.target_type === 'trip' ? `/trips/${item.target_id}`
                  : item.target_type === 'person_page' ? `/people/${item.actor_id}`
                  : item.target_type === 'event' ? `/calendar`
                  : '#'
                return (
                  <Link key={item.id} href={href} className="block bg-white rounded-2xl border border-slate-200 p-4 hover:bg-slate-50 active:bg-slate-100 transition-colors">
                    <div className="flex items-start gap-3">
                      {actor && (
                        <Avatar name={actor.full_name} color={actor.color} size="sm" imageUrl={actor.avatar_url} />
                      )}
                      <div className="flex-1 min-w-0">
                        <p className="text-sm text-slate-900">{item.summary}</p>
                        <p className="text-xs text-slate-400 mt-0.5">{formatRelativeTime(item.created_at)}</p>
                      </div>
                    </div>
                  </Link>
                )
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
