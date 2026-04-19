'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Input, TextArea } from '@/components/ui/input'
import { Avatar } from '@/components/ui/avatar'
import type { Profile, Trip, TripFlight } from '@/lib/types'

interface FlightDraft {
  id?: string
  airline: string
  flight_number: string
  from_airport: string
  to_airport: string
  departure_date: string
  departure_time: string
  arrival_date: string
  arrival_time: string
  confirmation_number: string
}

function blankFlight(): FlightDraft {
  return { airline: '', flight_number: '', from_airport: '', to_airport: '', departure_date: '', departure_time: '', arrival_date: '', arrival_time: '', confirmation_number: '' }
}

interface Props {
  trip?: Trip
  flights?: TripFlight[]
  members: (Profile & { color: string })[]
  familyId: string
  currentUserId: string
}

export function TripForm({ trip, flights: initialFlights = [], members, familyId, currentUserId }: Props) {
  const router = useRouter()
  const isEdit = !!trip

  const [destination, setDestination] = useState(trip?.destination ?? '')
  const [startDate, setStartDate] = useState(trip?.start_date ?? '')
  const [endDate, setEndDate] = useState(trip?.end_date ?? '')
  const [travelerIds, setTravelerIds] = useState<string[]>(trip?.traveler_ids ?? [currentUserId])
  const [notes, setNotes] = useState(trip?.notes ?? '')
  const [diningNotes, setDiningNotes] = useState(trip?.dining_notes ?? '')
  const [flightDrafts, setFlightDrafts] = useState<FlightDraft[]>(
    initialFlights.length > 0
      ? initialFlights.map(f => ({
          id: f.id,
          airline: f.airline ?? '',
          flight_number: f.flight_number ?? '',
          from_airport: f.from_airport ?? '',
          to_airport: f.to_airport ?? '',
          departure_date: f.departure_time ? new Date(f.departure_time).toISOString().split('T')[0] : '',
          departure_time: f.departure_time ? new Date(f.departure_time).toTimeString().slice(0, 5) : '',
          arrival_date: f.arrival_time ? new Date(f.arrival_time).toISOString().split('T')[0] : '',
          arrival_time: f.arrival_time ? new Date(f.arrival_time).toTimeString().slice(0, 5) : '',
          confirmation_number: f.confirmation_number ?? '',
        }))
      : [blankFlight()]
  )
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  function toggleTraveler(id: string) {
    setTravelerIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id])
  }

  function updateFlight(i: number, field: keyof FlightDraft, value: string) {
    setFlightDrafts(prev => {
      const next = [...prev]
      next[i] = { ...next[i], [field]: value }
      return next
    })
  }

  function addFlight() { setFlightDrafts(prev => [...prev, blankFlight()]) }
  function removeFlight(i: number) { setFlightDrafts(prev => prev.filter((_, j) => j !== i)) }

  async function handleSave() {
    if (!destination.trim() || !startDate || !endDate) {
      setError('Please fill in destination and dates.')
      return
    }
    setSaving(true)
    setError('')
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return

    const tripData = {
      family_id: familyId,
      destination: destination.trim(),
      start_date: startDate,
      end_date: endDate,
      traveler_ids: travelerIds,
      notes: notes.trim() || null,
      dining_notes: diningNotes.trim() || null,
      created_by: user.id,
      updated_at: new Date().toISOString(),
    }

    let tripId = trip?.id
    if (isEdit) {
      await supabase.from('trips').update(tripData).eq('id', trip!.id)
    } else {
      const { data } = await supabase.from('trips').insert(tripData).select('id').single()
      tripId = data?.id
    }

    if (!tripId) { setError('Something went wrong.'); setSaving(false); return }

    // Sync flights: delete old, insert new
    if (isEdit) {
      await supabase.from('trip_flights').delete().eq('trip_id', tripId)
    }

    const flightInserts = flightDrafts
      .filter(f => f.airline || f.flight_number || f.from_airport || f.to_airport)
      .map(f => ({
        trip_id: tripId!,
        airline: f.airline || null,
        flight_number: f.flight_number || null,
        from_airport: f.from_airport.toUpperCase() || null,
        to_airport: f.to_airport.toUpperCase() || null,
        departure_time: f.departure_date && f.departure_time ? new Date(`${f.departure_date}T${f.departure_time}`).toISOString() : null,
        arrival_time: f.arrival_date && f.arrival_time ? new Date(`${f.arrival_date}T${f.arrival_time}`).toISOString() : null,
        confirmation_number: f.confirmation_number || null,
      }))

    if (flightInserts.length > 0) {
      await supabase.from('trip_flights').insert(flightInserts)
    }

    const { data: profile } = await supabase.from('profiles').select('full_name').eq('id', user.id).single()
    await supabase.from('activity_feed').insert({
      family_id: familyId,
      actor_id: user.id,
      type: isEdit ? 'trip_updated' : 'trip_created',
      target_id: tripId,
      target_type: 'trip',
      summary: `${profile?.full_name} ${isEdit ? 'updated' : 'added'} a trip to ${destination.trim()}`,
    })

    router.push(`/trips/${tripId}`)
  }

  return (
    <div>
      <div className="bg-white border-b border-slate-200 px-4 pt-12 pb-4 sticky top-0 z-10 flex items-center gap-3">
        <Link href={isEdit ? `/trips/${trip!.id}` : '/trips'} className="text-slate-500 hover:text-slate-700 p-1 -ml-1">
          <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5" />
          </svg>
        </Link>
        <h1 className="text-xl font-bold text-slate-900 flex-1">{isEdit ? 'Edit trip' : 'New trip'}</h1>
        <Button size="sm" onClick={handleSave} loading={saving}>Save</Button>
      </div>

      <div className="px-4 py-6 flex flex-col gap-6">
        {error && <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg">{error}</p>}

        <Input
          label="Destination"
          type="text"
          value={destination}
          onChange={e => setDestination(e.target.value)}
          placeholder="e.g. Chicago, Italy, Mom's house"
          required
        />

        <div className="grid grid-cols-2 gap-3">
          <Input label="Start date" type="date" value={startDate} onChange={e => setStartDate(e.target.value)} required />
          <Input label="End date" type="date" value={endDate} onChange={e => setEndDate(e.target.value)} required />
        </div>

        {/* Travelers */}
        <div>
          <label className="text-sm font-medium text-slate-700 block mb-2">Travelers</label>
          <div className="flex flex-col gap-2">
            {members.map(member => (
              <button
                key={member.id}
                type="button"
                onClick={() => toggleTraveler(member.id)}
                className={`flex items-center gap-3 px-4 py-3 rounded-xl border text-left transition-colors ${
                  travelerIds.includes(member.id) ? 'border-blue-500 bg-blue-50' : 'border-slate-200 hover:bg-slate-50'
                }`}
              >
                <div className={`w-5 h-5 rounded flex items-center justify-center border-2 flex-shrink-0 transition-colors ${
                  travelerIds.includes(member.id) ? 'bg-blue-600 border-blue-600' : 'border-slate-300'
                }`}>
                  {travelerIds.includes(member.id) && (
                    <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                    </svg>
                  )}
                </div>
                <Avatar name={member.full_name} color={member.color} size="sm" imageUrl={member.avatar_url} />
                <span className="text-sm font-medium text-slate-900">{member.full_name}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Flights */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="text-sm font-medium text-slate-700">Flights</label>
            <button type="button" onClick={addFlight} className="text-xs text-blue-600 font-medium">
              + Add flight
            </button>
          </div>
          <div className="flex flex-col gap-4">
            {flightDrafts.map((flight, i) => (
              <div key={i} className="bg-slate-50 rounded-2xl p-4 flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-500">Flight {i + 1}</span>
                  {flightDrafts.length > 1 && (
                    <button type="button" onClick={() => removeFlight(i)} className="text-xs text-red-500">Remove</button>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <Input placeholder="Airline" value={flight.airline} onChange={e => updateFlight(i, 'airline', e.target.value)} />
                  <Input placeholder="Flight #" value={flight.flight_number} onChange={e => updateFlight(i, 'flight_number', e.target.value)} />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <Input placeholder="From (e.g. ORD)" value={flight.from_airport} onChange={e => updateFlight(i, 'from_airport', e.target.value)} className="uppercase" />
                  <Input placeholder="To (e.g. LAX)" value={flight.to_airport} onChange={e => updateFlight(i, 'to_airport', e.target.value)} className="uppercase" />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <Input type="date" placeholder="Depart date" value={flight.departure_date} onChange={e => updateFlight(i, 'departure_date', e.target.value)} />
                  <Input type="time" placeholder="Depart time" value={flight.departure_time} onChange={e => updateFlight(i, 'departure_time', e.target.value)} />
                </div>
                <Input placeholder="Confirmation # (optional)" value={flight.confirmation_number} onChange={e => updateFlight(i, 'confirmation_number', e.target.value)} />
              </div>
            ))}
          </div>
          <p className="text-xs text-slate-400 mt-2 text-center">Tip: copy flight details directly from your calendar or confirmation email.</p>
        </div>

        <TextArea
          label="Notes"
          value={notes}
          onChange={e => setNotes(e.target.value)}
          placeholder="Hotel info, plans, reminders..."
          className="min-h-[80px]"
        />

        <TextArea
          label="Dining notes"
          value={diningNotes}
          onChange={e => setDiningNotes(e.target.value)}
          placeholder="Restaurant reservations or plans..."
          className="min-h-[60px]"
        />
      </div>
    </div>
  )
}
