'use client'

import { useState, useMemo } from 'react'
import { getDaysInWeek, isSameDay, isToday, cn } from '@/lib/utils'
import { Avatar } from '@/components/ui/avatar'
import type { Profile, CalendarEvent } from '@/lib/types'

interface Props {
  members: (Profile & { color: string })[]
  events: CalendarEvent[]
  currentUserId: string
}

type View = 'week' | 'month'

export function FamilyCalendar({ members, events, currentUserId }: Props) {
  const [view, setView] = useState<View>('week')
  const [currentDate, setCurrentDate] = useState(new Date())
  const [hiddenMembers, setHiddenMembers] = useState<Set<string>>(new Set())
  const [selectedEvent, setSelectedEvent] = useState<CalendarEvent | null>(null)
  const [privacyUpdating, setPrivacyUpdating] = useState(false)

  const memberMap = useMemo(
    () => Object.fromEntries(members.map(m => [m.id, m])),
    [members]
  )

  const visibleEvents = useMemo(
    () => events.filter(e => !hiddenMembers.has(e.user_id)),
    [events, hiddenMembers]
  )

  function toggleMember(id: string) {
    setHiddenMembers(prev => {
      const next = new Set(prev)
      next.has(id) ? next.delete(id) : next.add(id)
      return next
    })
  }

  function goBack() {
    const d = new Date(currentDate)
    view === 'week' ? d.setDate(d.getDate() - 7) : d.setMonth(d.getMonth() - 1)
    setCurrentDate(d)
  }

  function goForward() {
    const d = new Date(currentDate)
    view === 'week' ? d.setDate(d.getDate() + 7) : d.setMonth(d.getMonth() + 1)
    setCurrentDate(d)
  }

  function goToday() { setCurrentDate(new Date()) }

  const headerTitle = view === 'week'
    ? (() => {
        const days = getDaysInWeek(currentDate)
        const first = days[0]
        const last = days[6]
        if (first.getMonth() === last.getMonth()) {
          return first.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
        }
        return `${first.toLocaleDateString('en-US', { month: 'short' })} – ${last.toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}`
      })()
    : currentDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })

  return (
    <div className="flex flex-col h-screen bg-white">
      {/* Header */}
      <div className="bg-white border-b border-slate-200 px-4 pt-12 pb-3 flex-shrink-0">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <button onClick={goBack} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5" />
              </svg>
            </button>
            <button onClick={goToday} className="text-base font-semibold text-slate-900 px-1">{headerTitle}</button>
            <button onClick={goForward} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
              </svg>
            </button>
          </div>
          <div className="flex bg-slate-100 rounded-lg p-0.5">
            <button onClick={() => setView('week')} className={cn('px-3 py-1 text-sm rounded-md font-medium transition-colors', view === 'week' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500')}>Week</button>
            <button onClick={() => setView('month')} className={cn('px-3 py-1 text-sm rounded-md font-medium transition-colors', view === 'month' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500')}>Month</button>
          </div>
        </div>

        {/* Member toggles */}
        <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
          {members.map(member => (
            <button
              key={member.id}
              onClick={() => toggleMember(member.id)}
              className="flex items-center gap-1.5 flex-shrink-0 py-1 px-2 rounded-full border transition-all"
              style={{
                borderColor: hiddenMembers.has(member.id) ? '#e2e8f0' : member.color,
                backgroundColor: hiddenMembers.has(member.id) ? 'transparent' : `${member.color}15`,
              }}
            >
              <Avatar name={member.full_name} color={member.color} size="xs" imageUrl={member.avatar_url} faded={hiddenMembers.has(member.id)} />
              <span className={cn('text-xs font-medium', hiddenMembers.has(member.id) ? 'text-slate-400' : 'text-slate-700')}>
                {member.full_name.split(' ')[0]}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Calendar body */}
      <div className="flex-1 overflow-y-auto">
        {view === 'week' ? (
          <WeekView
            currentDate={currentDate}
            events={visibleEvents}
            memberMap={memberMap}
            currentUserId={currentUserId}
            onSelectEvent={setSelectedEvent}
          />
        ) : (
          <MonthView
            currentDate={currentDate}
            events={visibleEvents}
            memberMap={memberMap}
            currentUserId={currentUserId}
            onSelectEvent={setSelectedEvent}
          />
        )}
      </div>

      {/* Event detail modal */}
      {selectedEvent && (
        <EventModal
          event={selectedEvent}
          member={memberMap[selectedEvent.user_id]}
          isOwn={selectedEvent.user_id === currentUserId}
          onClose={() => setSelectedEvent(null)}
        />
      )}
    </div>
  )
}

function WeekView({ currentDate, events, memberMap, currentUserId, onSelectEvent }: {
  currentDate: Date
  events: CalendarEvent[]
  memberMap: Record<string, Profile & { color: string }>
  currentUserId: string
  onSelectEvent: (e: CalendarEvent) => void
}) {
  const days = getDaysInWeek(currentDate)
  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

  return (
    <div>
      {/* Day headers */}
      <div className="grid grid-cols-7 border-b border-slate-100 bg-white sticky top-0">
        {days.map((day, i) => (
          <div key={i} className={cn('py-2 text-center', isToday(day) ? 'text-blue-600' : 'text-slate-500')}>
            <div className="text-xs font-medium">{dayNames[i]}</div>
            <div className={cn('text-base font-semibold w-8 h-8 flex items-center justify-center mx-auto rounded-full', isToday(day) && 'bg-blue-600 text-white')}>
              {day.getDate()}
            </div>
          </div>
        ))}
      </div>

      {/* Day columns */}
      <div className="grid grid-cols-7 min-h-[400px]">
        {days.map((day, i) => {
          const dayEvents = events.filter(e => isSameDay(new Date(e.start_time), day))
          return (
            <div key={i} className={cn('border-r border-slate-100 last:border-r-0 p-1 min-h-[120px]', isToday(day) && 'bg-blue-50/30')}>
              {dayEvents.map(event => {
                const member = memberMap[event.user_id]
                const isOwn = event.user_id === currentUserId
                const showTitle = isOwn || event.privacy !== 'busy'
                return (
                  <button
                    key={event.id}
                    onClick={() => onSelectEvent(event)}
                    className="w-full text-left mb-1 px-1.5 py-1 rounded-md text-xs truncate font-medium transition-opacity hover:opacity-80"
                    style={{
                      backgroundColor: showTitle ? `${member?.color ?? '#94a3b8'}20` : '#f1f5f9',
                      color: showTitle ? (member?.color ?? '#64748b') : '#94a3b8',
                      borderLeft: `2px solid ${showTitle ? (member?.color ?? '#94a3b8') : '#cbd5e1'}`,
                    }}
                  >
                    {showTitle ? event.title : 'Busy'}
                  </button>
                )
              })}
            </div>
          )
        })}
      </div>
    </div>
  )
}

function MonthView({ currentDate, events, memberMap, currentUserId, onSelectEvent }: {
  currentDate: Date
  events: CalendarEvent[]
  memberMap: Record<string, Profile & { color: string }>
  currentUserId: string
  onSelectEvent: (e: CalendarEvent) => void
}) {
  const year = currentDate.getFullYear()
  const month = currentDate.getMonth()
  const firstDay = new Date(year, month, 1)
  const lastDay = new Date(year, month + 1, 0)
  const startPad = firstDay.getDay()
  const dayNames = ['S', 'M', 'T', 'W', 'T', 'F', 'S']

  const days: (Date | null)[] = [
    ...Array(startPad).fill(null),
    ...Array.from({ length: lastDay.getDate() }, (_, i) => new Date(year, month, i + 1)),
  ]

  return (
    <div className="p-2">
      <div className="grid grid-cols-7 mb-1">
        {dayNames.map((d, i) => (
          <div key={i} className="text-center text-xs font-medium text-slate-400 py-1">{d}</div>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-px">
        {days.map((day, i) => {
          if (!day) return <div key={i} />
          const dayEvents = events.filter(e => isSameDay(new Date(e.start_time), day))
          const today = isToday(day)
          return (
            <div key={i} className="min-h-[70px] p-1">
              <div className={cn('text-xs font-medium w-6 h-6 flex items-center justify-center rounded-full mb-1', today ? 'bg-blue-600 text-white' : 'text-slate-700')}>
                {day.getDate()}
              </div>
              <div className="flex flex-col gap-px">
                {dayEvents.slice(0, 3).map(event => {
                  const member = memberMap[event.user_id]
                  const isOwn = event.user_id === currentUserId
                  const showTitle = isOwn || event.privacy !== 'busy'
                  return (
                    <button
                      key={event.id}
                      onClick={() => onSelectEvent(event)}
                      className="w-full text-left px-1 py-0.5 rounded text-[10px] truncate font-medium"
                      style={{ backgroundColor: showTitle ? `${member?.color ?? '#94a3b8'}25` : '#f1f5f9', color: showTitle ? (member?.color ?? '#64748b') : '#94a3b8' }}
                    >
                      {showTitle ? event.title : '·'}
                    </button>
                  )
                })}
                {dayEvents.length > 3 && (
                  <span className="text-[10px] text-slate-400 pl-1">+{dayEvents.length - 3}</span>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function EventModal({ event, member, isOwn, onClose }: {
  event: CalendarEvent
  member?: Profile & { color: string }
  isOwn: boolean
  onClose: () => void
}) {
  const [privacy, setPrivacy] = useState(event.privacy)
  const [saving, setSaving] = useState(false)
  const showDetail = isOwn || event.privacy !== 'busy'

  async function updatePrivacy(newPrivacy: 'busy' | 'title' | 'full') {
    setSaving(true)
    const { createClient } = await import('@/lib/supabase/client')
    const supabase = createClient()
    await supabase.from('calendar_events').update({ privacy: newPrivacy }).eq('id', event.id)
    setPrivacy(newPrivacy)
    setSaving(false)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end" onClick={onClose}>
      <div className="absolute inset-0 bg-black/40" />
      <div className="relative w-full max-w-lg mx-auto bg-white rounded-t-3xl p-6 pb-10" onClick={e => e.stopPropagation()}>
        <div className="w-10 h-1 bg-slate-200 rounded-full mx-auto mb-5" />

        <div className="flex items-start gap-3 mb-4">
          {member && (
            <div className="w-1 self-stretch rounded-full flex-shrink-0" style={{ backgroundColor: member.color }} />
          )}
          <div className="flex-1">
            <h3 className="text-lg font-semibold text-slate-900">
              {showDetail ? event.title : 'Busy'}
            </h3>
            <p className="text-sm text-slate-500 mt-1">
              {member?.full_name} · {event.all_day ? 'All day' : new Date(event.start_time).toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}
            </p>
            {showDetail && event.location && (
              <p className="text-sm text-slate-600 mt-1 flex items-center gap-1">
                <svg className="w-4 h-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 10.5a3 3 0 11-6 0 3 3 0 016 0z" />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1115 0z" />
                </svg>
                {event.location}
              </p>
            )}
            {showDetail && event.notes && (
              <p className="text-sm text-slate-600 mt-2 bg-slate-50 rounded-lg px-3 py-2">{event.notes}</p>
            )}
          </div>
        </div>

        {isOwn && (
          <div className="mt-4 pt-4 border-t border-slate-100">
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">Who can see this?</p>
            <div className="flex flex-col gap-2">
              {(['busy', 'title', 'full'] as const).map(opt => (
                <button
                  key={opt}
                  onClick={() => updatePrivacy(opt)}
                  disabled={saving}
                  className={cn(
                    'flex items-center gap-3 px-4 py-3 rounded-xl border text-left transition-colors',
                    privacy === opt ? 'border-blue-500 bg-blue-50' : 'border-slate-200 hover:bg-slate-50'
                  )}
                >
                  <div className={cn('w-4 h-4 rounded-full border-2 flex-shrink-0', privacy === opt ? 'border-blue-600 bg-blue-600' : 'border-slate-300')} />
                  <div>
                    <p className="text-sm font-medium text-slate-900">
                      {opt === 'busy' ? 'Busy only' : opt === 'title' ? 'Show title' : 'Full details'}
                    </p>
                    <p className="text-xs text-slate-500">
                      {opt === 'busy' ? 'Family sees you\'re busy, nothing else' : opt === 'title' ? 'Family sees the event name' : 'Family sees title, location, and notes'}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        <button onClick={onClose} className="absolute top-5 right-5 text-slate-400 hover:text-slate-600">
          <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>
    </div>
  )
}
