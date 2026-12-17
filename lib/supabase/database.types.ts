export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

type Table<Row, Insert, Update = Partial<Insert>> = {
  Row: Row
  Insert: Insert
  Update: Update
  Relationships: []
}

type Timestamped = {
  created_at: string
  updated_at: string
}

export type ProfileRow = Timestamped & {
  id: string
  email: string | null
  full_name: string | null
}

export type TripRow = Timestamped & {
  id: string
  user_id: string
  name: string
  destinations: string[]
  travelers: number
  start_date: string | null
  end_date: string | null
  status: 'draft' | 'planning' | 'booked' | 'archived'
  budget_revision: number
  import_key: string | null
}

export type TravelBriefRow = Timestamped & {
  trip_id: string
  data: Json
  revision: number
}

export type ItineraryRow = {
  id: string
  trip_id: string
  version: number
  title: string
  summary: string
  content: Json
  created_at: string
}

export type BudgetItemRow = Timestamped & {
  id: string
  trip_id: string
  itinerary_id: string | null
  line_key: string
  category: 'accommodation' | 'transport' | 'gastronomy' | 'activities' | 'other'
  description: string
  destination: string | null
  day: number | null
  quantity: number
  unit_label: string
  party_size: number
  party_label: string
  unit_price: number
  currency: string
  source: string
  price_status: 'estimated' | 'quoted' | 'confirmed'
  is_optional: boolean
  is_removable: boolean
  is_custom: boolean
  is_removed: boolean
  manual_modified: boolean
  transport_options: Json
  selected_option_id: string | null
}

export type ConciergeMessageRow = {
  id: string
  trip_id: string
  message_id: string
  sequence: number
  role: 'user' | 'assistant'
  content: string
  created_at: string
}

type Rpc<Args, Returns> = { Args: Args; Returns: Returns }

export type Database = {
  public: {
    Tables: {
      profiles: Table<ProfileRow, Pick<ProfileRow, 'id' | 'email' | 'full_name'>>
      trips: Table<
        TripRow,
        Pick<TripRow, 'user_id' | 'name'> &
          Partial<
            Pick<
              TripRow,
              | 'destinations'
              | 'travelers'
              | 'start_date'
              | 'end_date'
              | 'status'
              | 'import_key'
            >
          >
      >
      travel_briefs: Table<TravelBriefRow, Pick<TravelBriefRow, 'trip_id' | 'data'>>
      itineraries: Table<
        ItineraryRow,
        Pick<ItineraryRow, 'trip_id' | 'version' | 'title' | 'summary' | 'content'>
      >
      budget_items: Table<
        BudgetItemRow,
        Omit<BudgetItemRow, 'id' | 'created_at' | 'updated_at'>
      >
      concierge_messages: Table<
        ConciergeMessageRow,
        Omit<ConciergeMessageRow, 'id' | 'created_at'>
      >
    }
    Views: Record<string, never>
    Functions: {
      create_trip_with_brief: Rpc<
        { p_name: string; p_brief: Json; p_import_key?: string | null },
        string
      >
      save_trip_brief: Rpc<
        {
          p_trip_id: string
          p_name: string | null
          p_brief: Json
          p_expected_revision: number
        },
        number
      >
      save_trip_itinerary: Rpc<
        {
          p_trip_id: string
          p_expected_version: number
          p_title: string
          p_summary: string
          p_content: Json
        },
        Json
      >
      save_trip_budget: Rpc<
        {
          p_trip_id: string
          p_expected_revision: number
          p_items: Json
          p_active_keys: string[]
        },
        number
      >
      duplicate_trip: Rpc<{ p_trip_id: string }, string>
      import_local_trip: Rpc<
        {
          p_import_key: string
          p_name: string
          p_brief: Json
          p_itinerary: Json
          p_budget_items: Json
          p_messages: Json
        },
        Json
      >
    }
    Enums: Record<string, never>
    CompositeTypes: Record<string, never>
  }
}
