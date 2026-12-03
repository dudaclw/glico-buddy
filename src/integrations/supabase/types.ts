export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      care_profiles: {
        Row: {
          article: string | null
          birth_date: string | null
          created_at: string
          diabetes_type: string | null
          health_prompt: Json | null
          health_record: Json | null
          id: string
          kind: string
          name: string
          owner_id: string
          parental_consent_at: string | null
          parental_consent_by: string | null
          parental_consent_name: string | null
          parental_consent_version: string | null
          target_max: number
          target_min: number
          treatment: string | null
          updated_at: string
        }
        Insert: {
          article?: string | null
          birth_date?: string | null
          created_at?: string
          diabetes_type?: string | null
          health_prompt?: Json | null
          health_record?: Json | null
          id?: string
          kind: string
          name?: string
          owner_id: string
          parental_consent_at?: string | null
          parental_consent_by?: string | null
          parental_consent_name?: string | null
          parental_consent_version?: string | null
          target_max?: number
          target_min?: number
          treatment?: string | null
          updated_at?: string
        }
        Update: {
          article?: string | null
          birth_date?: string | null
          created_at?: string
          diabetes_type?: string | null
          health_prompt?: Json | null
          health_record?: Json | null
          id?: string
          kind?: string
          name?: string
          owner_id?: string
          parental_consent_at?: string | null
          parental_consent_by?: string | null
          parental_consent_name?: string | null
          parental_consent_version?: string | null
          target_max?: number
          target_min?: number
          treatment?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      game_state: {
        Row: { state: Json; updated_at: string; user_id: string }
        Insert: { state?: Json; updated_at?: string; user_id: string }
        Update: { state?: Json; updated_at?: string; user_id?: string }
        Relationships: []
      }
      subscriptions: {
        Row: {
          expires_at: string | null
          plan: string
          status: string
          store: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          expires_at?: string | null
          plan?: string
          status?: string
          store?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          expires_at?: string | null
          plan?: string
          status?: string
          store?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      measurements: {
        Row: {
          profile_id: string | null
          recorded_by: string | null
          recorded_by_name: string | null
          created_at: string
          glucose_value: number
          id: string
          insulin_type: string | null
          insulin_units: number | null
          measured_at: string
          notes: string | null
          period: string
          reward_granted: boolean
          updated_at: string | null
          user_id: string
        }
        Insert: {
          profile_id?: string | null
          recorded_by?: string | null
          recorded_by_name?: string | null
          created_at?: string
          glucose_value: number
          id?: string
          insulin_type?: string | null
          insulin_units?: number | null
          measured_at?: string
          notes?: string | null
          period: string
          reward_granted?: boolean
          updated_at?: string | null
          user_id: string
        }
        Update: {
          profile_id?: string | null
          recorded_by?: string | null
          recorded_by_name?: string | null
          created_at?: string
          glucose_value?: number
          id?: string
          insulin_type?: string | null
          insulin_units?: number | null
          measured_at?: string
          notes?: string | null
          period?: string
          reward_granted?: boolean
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          active_profile_id: string | null
          caregiver_name: string | null
          birth_date: string | null
          care_for: string | null
          consent_at: string | null
          created_at: string
          diabetes_type: string | null
          farm_name: string | null
          health_prompt: Json | null
          health_record: Json | null
          id: string
          name: string | null
          onboarded_at: string | null
          reminders: boolean
          target_max: number
          target_min: number
          treatment: string | null
          updated_at: string
        }
        Insert: {
          active_profile_id?: string | null
          caregiver_name?: string | null
          birth_date?: string | null
          care_for?: string | null
          consent_at?: string | null
          created_at?: string
          diabetes_type?: string | null
          farm_name?: string | null
          health_prompt?: Json | null
          health_record?: Json | null
          id: string
          name?: string | null
          onboarded_at?: string | null
          reminders?: boolean
          target_max?: number
          target_min?: number
          treatment?: string | null
          updated_at?: string
        }
        Update: {
          active_profile_id?: string | null
          caregiver_name?: string | null
          birth_date?: string | null
          care_for?: string | null
          consent_at?: string | null
          created_at?: string
          diabetes_type?: string | null
          farm_name?: string | null
          health_prompt?: Json | null
          health_record?: Json | null
          id?: string
          name?: string | null
          onboarded_at?: string | null
          reminders?: boolean
          target_max?: number
          target_min?: number
          treatment?: string | null
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      delete_my_account: { Args: Record<PropertyKey, never>; Returns: undefined }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
