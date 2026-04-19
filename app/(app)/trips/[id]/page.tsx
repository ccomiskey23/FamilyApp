import { createClient } from '@/lib/supabase/server'
import { redirect, notFound } from 'next/navigation'
import Link from 'next/link'
import { Avatar } from '@/components/ui/avatar'
import { getMemberColor, formatDateRange } from '@/lib/utils'
import type { Profile, Trip, TripFlight } from '@/lib/types'

export default async function TripDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase.from('profiles').select('family_id').eq('id', user.id).single()
  if (!profile?.family_id) redirect('/create-family')

  const [tripRes, flightsRes, membersRes] = await Promise.all([
    supabase.from('trips').select('*').eq('id', id).eq('family_id', profile.family_id).single(),
    supabase.from('trip_flights').select('*').eq('trip_id', id).order('departure_time', { ascending: true }),
    supabase.from('profiles').select('*').eq('family_id', profile.family_id),
  ])

  if (!tripRes.data) notFound()
  const trip = tripRes.data as Trip
  const flights = (flightsRes.data ?? []) as TripFlight[]
  const members = (membersRes.data ?? []) as Profile[]
  const memberMap = Object.fromEntries(members.map((m, i) => [m.id, { ...m, color: getMemberColor(i) }]))
  const travelers = trip.traveler_ids.map(id => memberMap[id]).filter(Boolean)

  return (
    <div>
      <div className="bg-white border-b border-slate-200 px-4 pt-12 pb-4 sticky top-0 z-10 flex items-center gap-3">
        <Link href="/trips" className="text-slate-500 hover:text-slate-700 p-1 -ml-1">
          <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5" />
          </svg>
        </Link>
        <h1 className="text-xl font-bold text-slate-900 flex-1">{trip.destination}</h1>
        <Link href={`/trips/${id}/edit`} className="text-sm font-medium text-blue-600 px-3 py-1.5 rounded-lg hover:bg-blue-50">
          Edit
        </Link>
      </div>

      <div className="px-4 py-4 flex flex-col gap-5">
        {/* Trip overview */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="flex items-center gap-2 text-slate-600 mb-3">
            <svg className="w-4 h-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5" />
            </svg>
            <span className="text-sm font-medium">{formatDateRange(trip.start_date, trip.end_date)}</span>
          </div>
          {travelers.length > 0 && (
            <div className="flex items-center gap-2">
              <div className="flex -space-x-1.5">
                {travelers.map(t => (
                  <Avatar key={t.id} name={t.full_name} color={t.color} size="sm" imageUrl={t.avatar_url} />
                ))}
              </div>
              <span className="text-sm text-slate-600">
                {travelers.map(t => t.full_name.split(' ')[0]).join(', ')}
              </span>
            </div>
          )}
        </div>

        {/* Flights */}
        <section>
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Flights</h2>
            <Link href={`/trips/${id}/edit?focus=flights`} className="text-xs text-blue-600 font-medium">
              + Add flight
            </Link>
          </div>
          {flights.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-4 text-sm text-slate-400 text-center">
              No flights added yet
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {flights.map(flight => (
                <div key={flight.id} className="bg-white rounded-2xl border border-slate-200 p-4">
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-semibold text-slate-900 text-sm">
                      {[flight.airline, flight.flight_number].filter(Boolean).join(' ')}
                    </span>
                    {flight.departure_time && (
                      <span className="text-xs text-slate-500">
                        {new Date(flight.departure_time).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                      </span>
                    )}
                  </div>
                  {(flight.from_airport || flight.to_airport) && (
                    <div className="flex items-center gap-2 text-sm text-slate-600">
                      <span className="font-mono font-semibold">{flight.from_airport || '—'}</span>
                      <svg className="w-4 h-4 text-slate-300" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
                      </svg>
                      <span className="font-mono font-semibold">{flight.to_airport || '—'}</span>
                      {flight.departure_time && (
                        <span className="text-slate-400 text-xs ml-auto">
                          {new Date(flight.departure_time).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}
                        </span>
                      )}
                    </div>
                  )}
                  {flight.confirmation_number && (
                    <p className="text-xs text-slate-400 mt-1">Conf: {flight.confirmation_number}</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Notes */}
        {trip.notes && (
          <section>
            <h2 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">Notes</h2>
            <div className="bg-white rounded-2xl border border-slate-200 p-4">
              <p className="text-sm text-slate-700 whitespace-pre-wrap leading-relaxed">{trip.notes}</p>
            </div>
          </section>
        )}

        {/* Dining */}
        {trip.dining_notes && (
          <section>
            <h2 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">Dining</h2>
            <div className="bg-white rounded-2xl border border-slate-200 p-4">
              <p className="text-sm text-slate-700 whitespace-pre-wrap">{trip.dining_notes}</p>
            </div>
          </section>
        )}
      </div>
    </div>
  )
}
