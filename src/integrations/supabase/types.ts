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
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      appointments: {
        Row: {
          appointment_date: string
          appointment_time: string
          clinic_id: string
          created_at: string
          created_by_user_id: string | null
          doctor_id: string | null
          id: string
          notes: string | null
          patient_id: string
          service_id: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          appointment_date: string
          appointment_time: string
          clinic_id: string
          created_at?: string
          created_by_user_id?: string | null
          doctor_id?: string | null
          id?: string
          notes?: string | null
          patient_id: string
          service_id?: string | null
          status?: string
        }
        Update: {
          appointment_date?: string
          appointment_time?: string
          clinic_id?: string
          created_at?: string
          created_by_user_id?: string | null
          doctor_id?: string | null
          id?: string
          notes?: string | null
          patient_id?: string
          service_id?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "appointments_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appointments_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appointments_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_logs: {
        Row: {
          action: string
          changed_fields: Json | null
          clinic_id: string | null
          created_at: string
          id: string
          record_id: string | null
          table_name: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          changed_fields?: Json | null
          clinic_id?: string | null
          created_at?: string
          id?: string
          record_id?: string | null
          table_name: string
          user_id?: string | null
        }
        Update: {
          action?: string
          changed_fields?: Json | null
          clinic_id?: string | null
          created_at?: string
          id?: string
          record_id?: string | null
          table_name?: string
          user_id?: string | null
        }
        Relationships: []
      }
      clinic_branding: {
        Row: {
          clinic_id: string
          created_at: string
          id: string
          logo_url: string | null
          primary_color: string
          secondary_color: string
          theme: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          clinic_id: string
          created_at?: string
          id?: string
          logo_url?: string | null
          primary_color?: string
          secondary_color?: string
          theme?: string
          updated_at?: string
        }
        Update: {
          clinic_id?: string
          created_at?: string
          id?: string
          logo_url?: string | null
          primary_color?: string
          secondary_color?: string
          theme?: string
          updated_at?: string
        }
        Relationships: []
      }
      clinic_settings: {
        Row: {
          appointment_interval: number
          clinic_id: string
          closing_time: string
          created_at: string
          default_appointment_duration: number
          id: string
          notify_cancellation: boolean
          notify_new_appointment: boolean
          notify_reminders: boolean
          opening_time: string
          updated_at: string
          working_days: number[]
        }
        ComputedFields: never
        Insert: {
          appointment_interval?: number
          clinic_id: string
          closing_time?: string
          created_at?: string
          default_appointment_duration?: number
          id?: string
          notify_cancellation?: boolean
          notify_new_appointment?: boolean
          notify_reminders?: boolean
          opening_time?: string
          updated_at?: string
          working_days?: number[]
        }
        Update: {
          appointment_interval?: number
          clinic_id?: string
          closing_time?: string
          created_at?: string
          default_appointment_duration?: number
          id?: string
          notify_cancellation?: boolean
          notify_new_appointment?: boolean
          notify_reminders?: boolean
          opening_time?: string
          updated_at?: string
          working_days?: number[]
        }
        Relationships: [
          {
            foreignKeyName: "clinic_settings_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: true
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
        ]
      }
      clinics: {
        Row: {
          address: string | null
          blocked: boolean
          cnpj: string | null
          created_at: string
          email: string
          id: string
          name: string
          phone: string | null
          segment: string | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          blocked?: boolean
          cnpj?: string | null
          created_at?: string
          email: string
          id?: string
          name: string
          phone?: string | null
          segment?: string | null
        }
        Update: {
          address?: string | null
          blocked?: boolean
          cnpj?: string | null
          created_at?: string
          email?: string
          id?: string
          name?: string
          phone?: string | null
          segment?: string | null
        }
        Relationships: []
      }
      financial_records: {
        Row: {
          amount: number
          appointment_id: string | null
          clinic_id: string
          created_at: string
          description: string | null
          doctor_id: string | null
          id: string
          installment_number: number | null
          installments: number | null
          patient_id: string | null
          payment_method: string | null
          payment_status: string | null
          record_date: string
          type: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          appointment_id?: string | null
          clinic_id: string
          created_at?: string
          description?: string | null
          doctor_id?: string | null
          id?: string
          installment_number?: number | null
          installments?: number | null
          patient_id?: string | null
          payment_method?: string | null
          payment_status?: string | null
          record_date?: string
          type?: string
        }
        Update: {
          amount?: number
          appointment_id?: string | null
          clinic_id?: string
          created_at?: string
          description?: string | null
          doctor_id?: string | null
          id?: string
          installment_number?: number | null
          installments?: number | null
          patient_id?: string | null
          payment_method?: string | null
          payment_status?: string | null
          record_date?: string
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "financial_records_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: false
            referencedRelation: "appointments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "financial_records_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "financial_records_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      medical_records: {
        Row: {
          appointment_id: string | null
          clinic_id: string
          created_at: string
          diagnosis: string | null
          doctor_id: string
          id: string
          notes: string | null
          patient_id: string
          prescription: string | null
          record_date: string
          service_id: string | null
        }
        ComputedFields: never
        Insert: {
          appointment_id?: string | null
          clinic_id: string
          created_at?: string
          diagnosis?: string | null
          doctor_id: string
          id?: string
          notes?: string | null
          patient_id: string
          prescription?: string | null
          record_date?: string
          service_id?: string | null
        }
        Update: {
          appointment_id?: string | null
          clinic_id?: string
          created_at?: string
          diagnosis?: string | null
          doctor_id?: string
          id?: string
          notes?: string | null
          patient_id?: string
          prescription?: string | null
          record_date?: string
          service_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "medical_records_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: false
            referencedRelation: "appointments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "medical_records_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "medical_records_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "medical_records_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_preferences: {
        Row: {
          channel_email: boolean
          channel_sms: boolean
          channel_system: boolean
          channel_whatsapp: boolean
          created_at: string
          id: string
          notify_appointment_cancelled: boolean
          notify_new_appointment: boolean
          notify_new_patient: boolean
          notify_payment_received: boolean
          notify_subscription_expired: boolean
          notify_subscription_expiring: boolean
          notify_system_alerts: boolean
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          channel_email?: boolean
          channel_sms?: boolean
          channel_system?: boolean
          channel_whatsapp?: boolean
          created_at?: string
          id?: string
          notify_appointment_cancelled?: boolean
          notify_new_appointment?: boolean
          notify_new_patient?: boolean
          notify_payment_received?: boolean
          notify_subscription_expired?: boolean
          notify_subscription_expiring?: boolean
          notify_system_alerts?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          channel_email?: boolean
          channel_sms?: boolean
          channel_system?: boolean
          channel_whatsapp?: boolean
          created_at?: string
          id?: string
          notify_appointment_cancelled?: boolean
          notify_new_appointment?: boolean
          notify_new_patient?: boolean
          notify_payment_received?: boolean
          notify_subscription_expired?: boolean
          notify_subscription_expiring?: boolean
          notify_system_alerts?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      notifications: {
        Row: {
          clinic_id: string
          created_at: string
          id: string
          is_read: boolean
          link: string | null
          message: string | null
          title: string
          type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          clinic_id: string
          created_at?: string
          id?: string
          is_read?: boolean
          link?: string | null
          message?: string | null
          title: string
          type?: string
          user_id: string
        }
        Update: {
          clinic_id?: string
          created_at?: string
          id?: string
          is_read?: boolean
          link?: string | null
          message?: string | null
          title?: string
          type?: string
          user_id?: string
        }
        Relationships: []
      }
      patient_reminders: {
        Row: {
          appointment_id: string | null
          channel: string
          clinic_id: string
          created_at: string
          id: string
          message: string | null
          patient_id: string
          reminder_type: string
          scheduled_for: string | null
          sent_at: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          appointment_id?: string | null
          channel?: string
          clinic_id: string
          created_at?: string
          id?: string
          message?: string | null
          patient_id: string
          reminder_type: string
          scheduled_for?: string | null
          sent_at?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          appointment_id?: string | null
          channel?: string
          clinic_id?: string
          created_at?: string
          id?: string
          message?: string | null
          patient_id?: string
          reminder_type?: string
          scheduled_for?: string | null
          sent_at?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      patients: {
        Row: {
          address: string | null
          allergies: string | null
          birth_date: string | null
          clinic_id: string
          cpf: string | null
          created_at: string
          created_by_user_id: string | null
          email: string | null
          full_name: string
          id: string
          insurance: string | null
          notes: string | null
          phone: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          allergies?: string | null
          birth_date?: string | null
          clinic_id: string
          cpf?: string | null
          created_at?: string
          created_by_user_id?: string | null
          email?: string | null
          full_name: string
          id?: string
          insurance?: string | null
          notes?: string | null
          phone?: string | null
          updated_at?: string
        }
        Update: {
          address?: string | null
          allergies?: string | null
          birth_date?: string | null
          clinic_id?: string
          cpf?: string | null
          created_at?: string
          created_by_user_id?: string | null
          email?: string | null
          full_name?: string
          id?: string
          insurance?: string | null
          notes?: string | null
          phone?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "patients_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          clinic_id: string | null
          created_at: string
          full_name: string
          id: string
          is_active: boolean
          must_change_password: boolean
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          clinic_id?: string | null
          created_at?: string
          full_name?: string
          id?: string
          is_active?: boolean
          must_change_password?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          avatar_url?: string | null
          clinic_id?: string | null
          created_at?: string
          full_name?: string
          id?: string
          is_active?: boolean
          must_change_password?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
        ]
      }
      services: {
        Row: {
          clinic_id: string
          created_at: string
          duration_minutes: number | null
          id: string
          is_active: boolean
          name: string
          price: number | null
        }
        ComputedFields: never
        Insert: {
          clinic_id: string
          created_at?: string
          duration_minutes?: number | null
          id?: string
          is_active?: boolean
          name: string
          price?: number | null
        }
        Update: {
          clinic_id?: string
          created_at?: string
          duration_minutes?: number | null
          id?: string
          is_active?: boolean
          name?: string
          price?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "services_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
        ]
      }
      subscription_payments: {
        Row: {
          amount: number
          billing_date: string
          clinic_id: string
          created_at: string
          gateway: string | null
          gateway_transaction_id: string | null
          id: string
          notes: string | null
          paid_at: string | null
          payment_method: string | null
          reference: string | null
          status: string
          subscription_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          billing_date?: string
          clinic_id: string
          created_at?: string
          gateway?: string | null
          gateway_transaction_id?: string | null
          id?: string
          notes?: string | null
          paid_at?: string | null
          payment_method?: string | null
          reference?: string | null
          status?: string
          subscription_id: string
          updated_at?: string
        }
        Update: {
          amount?: number
          billing_date?: string
          clinic_id?: string
          created_at?: string
          gateway?: string | null
          gateway_transaction_id?: string | null
          id?: string
          notes?: string | null
          paid_at?: string | null
          payment_method?: string | null
          reference?: string | null
          status?: string
          subscription_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      subscriptions: {
        Row: {
          amount: number
          clinic_id: string
          created_at: string
          end_date: string
          id: string
          plan: string
          start_date: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          clinic_id: string
          created_at?: string
          end_date?: string
          id?: string
          plan?: string
          start_date?: string
          status?: string
          updated_at?: string
        }
        Update: {
          amount?: number
          clinic_id?: string
          created_at?: string
          end_date?: string
          id?: string
          plan?: string
          start_date?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          clinic_id: string | null
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          clinic_id?: string | null
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          clinic_id?: string | null
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_roles_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      get_user_role: {
        Args: { _user_id: string }
        Returns: Database["public"]["Enums"]["app_role"]
      }
      update_updated_at_column: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
    }
    Enums: {
      app_role: "admin" | "medico" | "recepcionista" | "super_admin"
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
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
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "medico", "recepcionista", "super_admin"],
    },
  },
} as const
