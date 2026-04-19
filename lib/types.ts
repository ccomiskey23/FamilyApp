export type Profile = {
  id: string
  full_name: string
  avatar_url: string | null
  family_id: string | null
  color: string
  created_at: string
  updated_at: string
}

export type Family = {
  id: string
  name: string
  invite_code: string
  created_by: string
  created_at: string
}

export type CalendarEvent = {
  id: string
  family_id: string
  user_id: string
  source: 'google' | 'app'
  external_id: string | null
  title: string
  start_time: string
  end_time: string
  all_day: boolean
  privacy: 'busy' | 'title' | 'full'
  location: string | null
  notes: string | null
  created_at: string
  updated_at: string
}

export type PersonPage = {
  id: string
  user_id: string
  about: string | null
  health_notes: string | null
  notes: string | null
  updated_at: string
}

export type Trip = {
  id: string
  family_id: string
  destination: string
  start_date: string
  end_date: string
  traveler_ids: string[]
  notes: string | null
  dining_notes: string | null
  created_by: string
  created_at: string
  updated_at: string
}

export type TripFlight = {
  id: string
  trip_id: string
  airline: string | null
  flight_number: string | null
  from_airport: string | null
  to_airport: string | null
  departure_time: string | null
  arrival_time: string | null
  confirmation_number: string | null
  created_at: string
}

export type ActivityFeedItem = {
  id: string
  family_id: string
  actor_id: string
  type: 'person_page_updated' | 'trip_created' | 'trip_updated' | 'event_created' | 'member_joined'
  target_id: string | null
  target_type: 'person_page' | 'trip' | 'event' | null
  summary: string
  created_at: string
  actor?: Profile
}

export type CalendarConnection = {
  id: string
  user_id: string
  provider: 'google'
  access_token: string
  refresh_token: string | null
  token_expiry: string | null
  privacy_default: 'busy' | 'title' | 'full'
  created_at: string
}

export type Database = {
  public: {
    Tables: {
      profiles: { Row: Profile; Insert: Omit<Profile, 'created_at' | 'updated_at'>; Update: Partial<Profile> }
      families: { Row: Family; Insert: Omit<Family, 'id' | 'created_at'>; Update: Partial<Family> }
      calendar_events: { Row: CalendarEvent; Insert: Omit<CalendarEvent, 'id' | 'created_at' | 'updated_at'>; Update: Partial<CalendarEvent> }
      person_pages: { Row: PersonPage; Insert: Omit<PersonPage, 'id' | 'updated_at'>; Update: Partial<PersonPage> }
      trips: { Row: Trip; Insert: Omit<Trip, 'id' | 'created_at' | 'updated_at'>; Update: Partial<Trip> }
      trip_flights: { Row: TripFlight; Insert: Omit<TripFlight, 'id' | 'created_at'>; Update: Partial<TripFlight> }
      activity_feed: { Row: ActivityFeedItem; Insert: Omit<ActivityFeedItem, 'id' | 'created_at'>; Update: never }
      calendar_connections: { Row: CalendarConnection; Insert: Omit<CalendarConnection, 'id' | 'created_at'>; Update: Partial<CalendarConnection> }
    }
  }
}
