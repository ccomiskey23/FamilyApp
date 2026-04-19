import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'

async function refreshGoogleToken(refreshToken: string): Promise<string | null> {
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID!,
      client_secret: process.env.GOOGLE_CLIENT_SECRET!,
      refresh_token: refreshToken,
      grant_type: 'refresh_token',
    }),
  })
  const data = await res.json()
  return data.access_token ?? null
}

export async function POST(request: NextRequest) {
  const { userId } = await request.json()
  if (!userId) return NextResponse.json({ error: 'userId required' }, { status: 400 })

  const supabase = await createServiceClient()

  // Get user's connection
  const { data: conn } = await supabase
    .from('calendar_connections')
    .select('*')
    .eq('user_id', userId)
    .eq('provider', 'google')
    .single()

  if (!conn) return NextResponse.json({ error: 'No Google connection found' }, { status: 404 })

  let accessToken = conn.access_token

  // Refresh if expired
  if (conn.token_expiry && new Date(conn.token_expiry) < new Date() && conn.refresh_token) {
    accessToken = await refreshGoogleToken(conn.refresh_token) ?? accessToken
    if (accessToken !== conn.access_token) {
      await supabase.from('calendar_connections')
        .update({ access_token: accessToken, token_expiry: new Date(Date.now() + 3600 * 1000).toISOString() })
        .eq('id', conn.id)
    }
  }

  // Get user's family
  const { data: profile } = await supabase.from('profiles').select('family_id').eq('id', userId).single()
  if (!profile?.family_id) return NextResponse.json({ error: 'No family' }, { status: 400 })

  // Fetch events from Google Calendar (next 60 days)
  const timeMin = new Date().toISOString()
  const timeMax = new Date(Date.now() + 60 * 24 * 60 * 60 * 1000).toISOString()

  const googleRes = await fetch(
    `https://www.googleapis.com/calendar/v3/calendars/primary/events?` +
    new URLSearchParams({
      timeMin,
      timeMax,
      singleEvents: 'true',
      orderBy: 'startTime',
      maxResults: '200',
    }),
    { headers: { Authorization: `Bearer ${accessToken}` } }
  )

  if (!googleRes.ok) {
    return NextResponse.json({ error: 'Google API error', status: googleRes.status }, { status: 502 })
  }

  const { items = [] } = await googleRes.json()

  // Upsert events into our DB
  const events = items
    .filter((item: { status?: string; start?: { dateTime?: string; date?: string }; summary?: string; id?: string }) => item.status !== 'cancelled' && item.start)
    .map((item: {
      id: string
      summary?: string
      start: { dateTime?: string; date?: string }
      end: { dateTime?: string; date?: string }
      location?: string
      description?: string
    }) => {
      const allDay = !item.start.dateTime
      const startTime = item.start.dateTime ?? item.start.date + 'T00:00:00Z'
      const endTime = item.end?.dateTime ?? item.end?.date + 'T23:59:59Z'
      return {
        family_id: profile.family_id,
        user_id: userId,
        source: 'google' as const,
        external_id: item.id,
        title: item.summary ?? '(no title)',
        start_time: startTime,
        end_time: endTime,
        all_day: allDay,
        privacy: conn.privacy_default ?? 'busy',
        location: item.location ?? null,
        notes: item.description ?? null,
        updated_at: new Date().toISOString(),
      }
    })

  if (events.length > 0) {
    await supabase.from('calendar_events').upsert(events, {
      onConflict: 'user_id,source,external_id',
      ignoreDuplicates: false,
    })
  }

  // Clean up old events no longer in Google's response
  const externalIds = items.map((i: { id: string }) => i.id)
  if (externalIds.length > 0) {
    await supabase.from('calendar_events')
      .delete()
      .eq('user_id', userId)
      .eq('source', 'google')
      .gte('start_time', timeMin)
      .lte('start_time', timeMax)
      .not('external_id', 'in', `(${externalIds.map((id: string) => `"${id}"`).join(',')})`)
  }

  return NextResponse.json({ synced: events.length })
}
