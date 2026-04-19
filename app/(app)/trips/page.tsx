import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { Avatar } from '@/components/ui/avatar'
import { getMemberColor, formatDateRange } from '@/lib/utils'
import type { Profile, Trip } from '@/lib/types'

export default async function TripsPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase.from('profiles').select('family_id').eq('id', user.id).single()
  if (!profile?.family_id) redirect('/create-family')

  const [tripsRes, membersRes] = await Promise.all([
    supabase.from('trips').select('*').eq('family_id', profile.family_id).order('start_date', { ascending: true }),
    supabase.from('profiles').select('*').eq('family_id', profile.family_id),
  ])

  const trips = (tripsRes.data ?? []) as Trip[]
  const members = (membersRes.data ?? []) as Profile[]
  const memberMap = Object.fromEntries(members.map((m, i) => [m.id, { ...m, color: getMemberColor(i) }]))

  const today = new Date().toISOString().split('T')[0]
  const upcoming = trips.filter(t => t.end_date >= today)
  const past = trips.filter(t => t.end_date < today).reverse()

  return (
    <div>
      <div className="bg-white border-b border-slate-200 px-4 pt-12 pb-4 sticky top-0 z-10 flex items-center justify-between">
        <h1 className="text-xl font-bold text-slate-900">Trips</h1>
        <Link href="/trips/new" className="flex items-center gap-1 text-sm font-medium text-blue-600 py-1.5 px-3 rounded-lg hover:bg-blue-50">
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
          </svg>
          New trip
        </Link>
      </div>

      <div className="px-4 py-4 flex flex-col gap-6">
        {upcoming.length === 0 && past.length === 0 && (
          <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center mt-4">
            <div className="w-12 h-12 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-3">
              <svg className="w-6 h-6 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 12L3.269 3.126A59.768 59.768 0 0121.485 12 59.77 59.77 0 013.27 20.876L5.999 12zm0 0h7.5" />
              </svg>
            </div>
            <p className="text-slate-500 font-medium">No trips yet</p>
            <p className="text-slate-400 text-sm mt-1">Add a trip to keep everyone in the loop.</p>
            <Link href="/trips/new" className="mt-4 inline-block text-sm font-medium text-blue-600">
              Add a trip →
            </Link>
          </div>
        )}

        {upcoming.length > 0 && (
          <section>
            <h2 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">Upcoming</h2>
            <div className="flex flex-col gap-2">
              {upcoming.map(trip => (
                <TripCard key={trip.id} trip={trip} memberMap={memberMap} />
              ))}
            </div>
          </section>
        )}

        {past.length > 0 && (
          <section>
            <h2 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">Past trips</h2>
            <div className="flex flex-col gap-2 opacity-60">
              {past.slice(0, 5).map(trip => (
                <TripCard key={trip.id} trip={trip} memberMap={memberMap} />
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  )
}

function TripCard({ trip, memberMap }: { trip: Trip; memberMap: Record<string, Profile & { color: string }> }) {
  const travelers = trip.traveler_ids.map(id => memberMap[id]).filter(Boolean)
  const daysUntil = Math.ceil((new Date(trip.start_date).getTime() - Date.now()) / (1000 * 60 * 60 * 24))
  const isOngoing = new Date(trip.start_date) <= new Date() && new Date(trip.end_date) >= new Date()

  return (
    <Link href={`/trips/${trip.id}`} className="bg-white rounded-2xl border border-slate-200 p-4 hover:bg-slate-50 active:bg-slate-100 transition-colors block">
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <p className="font-semibold text-slate-900 text-base">{trip.destination}</p>
          <p className="text-sm text-slate-500 mt-0.5">{formatDateRange(trip.start_date, trip.end_date)}</p>
          {travelers.length > 0 && (
            <div className="flex items-center gap-1.5 mt-2">
              <div className="flex -space-x-1.5">
                {travelers.slice(0, 4).map(t => (
                  <Avatar key={t.id} name={t.full_name} color={t.color} size="xs" imageUrl={t.avatar_url} />
                ))}
              </div>
              <span className="text-xs text-slate-500">
                {travelers.map(t => t.full_name.split(' ')[0]).join(', ')}
              </span>
            </div>
          )}
        </div>
        <div className="flex flex-col items-end gap-1">
          {isOngoing ? (
            <span className="text-xs font-semibold text-green-600 bg-green-50 px-2 py-0.5 rounded-full">Now</span>
          ) : daysUntil > 0 && daysUntil <= 30 ? (
            <span className="text-xs font-medium text-blue-600 bg-blue-50 px-2 py-0.5 rounded-full">{daysUntil}d away</span>
          ) : null}
          <svg className="w-5 h-5 text-slate-300 mt-1" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
          </svg>
        </div>
      </div>
    </Link>
  )
}
