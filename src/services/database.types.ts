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
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      billing_off_periods: {
        Row: {
          from_at: string
          id: number
          owner_id: string
          student_id: string | null
          to_at: string | null
        }
        ComputedFields: never
        Insert: {
          from_at: string
          id?: number
          owner_id?: string
          student_id?: string | null
          to_at?: string | null
        }
        Update: {
          from_at?: string
          id?: number
          owner_id?: string
          student_id?: string | null
          to_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "billing_off_periods_owner_id_student_id_fkey"
            columns: ["owner_id", "student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["owner_id", "id"]
          },
        ]
      }
      charge_allocations: {
        Row: {
          charge_id: string
          covered_minutes: number
          origin_lesson_id: string
          owner_id: string
          position: number
        }
        ComputedFields: never
        Insert: {
          charge_id: string
          covered_minutes: number
          origin_lesson_id: string
          owner_id?: string
          position: number
        }
        Update: {
          charge_id?: string
          covered_minutes?: number
          origin_lesson_id?: string
          owner_id?: string
          position?: number
        }
        Relationships: [
          {
            foreignKeyName: "charge_allocations_owner_id_charge_id_origin_lesson_id_fkey"
            columns: ["owner_id", "charge_id", "origin_lesson_id"]
            isOneToOne: true
            referencedRelation: "charge_covered_lessons"
            referencedColumns: ["owner_id", "charge_id", "lesson_id"]
          },
          {
            foreignKeyName: "charge_allocations_owner_id_origin_lesson_id_fkey"
            columns: ["owner_id", "origin_lesson_id"]
            isOneToOne: false
            referencedRelation: "lessons"
            referencedColumns: ["owner_id", "id"]
          },
        ]
      }
      charge_complement_origins: {
        Row: {
          charge_id: string
          lesson_id: string
          owner_id: string
          position: number
        }
        ComputedFields: never
        Insert: {
          charge_id: string
          lesson_id: string
          owner_id?: string
          position: number
        }
        Update: {
          charge_id?: string
          lesson_id?: string
          owner_id?: string
          position?: number
        }
        Relationships: [
          {
            foreignKeyName: "charge_complement_origins_owner_id_charge_id_fkey"
            columns: ["owner_id", "charge_id"]
            isOneToOne: false
            referencedRelation: "charges"
            referencedColumns: ["owner_id", "id"]
          },
          {
            foreignKeyName: "charge_complement_origins_owner_id_lesson_id_fkey"
            columns: ["owner_id", "lesson_id"]
            isOneToOne: false
            referencedRelation: "lessons"
            referencedColumns: ["owner_id", "id"]
          },
        ]
      }
      charge_complement_sources: {
        Row: {
          charge_id: string
          origin_charge_id: string
          owner_id: string
        }
        ComputedFields: never
        Insert: {
          charge_id: string
          origin_charge_id: string
          owner_id?: string
        }
        Update: {
          charge_id?: string
          origin_charge_id?: string
          owner_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "charge_complement_sources_owner_id_charge_id_fkey"
            columns: ["owner_id", "charge_id"]
            isOneToOne: false
            referencedRelation: "charges"
            referencedColumns: ["owner_id", "id"]
          },
          {
            foreignKeyName: "charge_complement_sources_owner_id_origin_charge_id_fkey"
            columns: ["owner_id", "origin_charge_id"]
            isOneToOne: false
            referencedRelation: "charges"
            referencedColumns: ["owner_id", "id"]
          },
        ]
      }
      charge_covered_lessons: {
        Row: {
          charge_id: string
          lesson_id: string
          owner_id: string
          position: number
        }
        ComputedFields: never
        Insert: {
          charge_id: string
          lesson_id: string
          owner_id?: string
          position: number
        }
        Update: {
          charge_id?: string
          lesson_id?: string
          owner_id?: string
          position?: number
        }
        Relationships: [
          {
            foreignKeyName: "charge_covered_lessons_owner_id_charge_id_fkey"
            columns: ["owner_id", "charge_id"]
            isOneToOne: false
            referencedRelation: "charges"
            referencedColumns: ["owner_id", "id"]
          },
          {
            foreignKeyName: "charge_covered_lessons_owner_id_lesson_id_fkey"
            columns: ["owner_id", "lesson_id"]
            isOneToOne: false
            referencedRelation: "lessons"
            referencedColumns: ["owner_id", "id"]
          },
        ]
      }
      charge_reviews: {
        Row: {
          charge_id: string
          decided_at: string
          decision: Database["public"]["Enums"]["review_decision"]
          id: number
          owner_id: string
          reason: string
          seen: Json | null
        }
        ComputedFields: never
        Insert: {
          charge_id: string
          decided_at: string
          decision: Database["public"]["Enums"]["review_decision"]
          id?: number
          owner_id?: string
          reason: string
          seen?: Json | null
        }
        Update: {
          charge_id?: string
          decided_at?: string
          decision?: Database["public"]["Enums"]["review_decision"]
          id?: number
          owner_id?: string
          reason?: string
          seen?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "charge_reviews_owner_id_charge_id_fkey"
            columns: ["owner_id", "charge_id"]
            isOneToOne: false
            referencedRelation: "charges"
            referencedColumns: ["owner_id", "id"]
          },
        ]
      }
      charge_revisions: {
        Row: {
          amount_cents: number
          charge_id: string
          date: string
          description: string
          due: string
          id: number
          owner_id: string
          replaced_at: string
          student_id: string
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          charge_id: string
          date: string
          description: string
          due: string
          id?: number
          owner_id?: string
          replaced_at: string
          student_id: string
        }
        Update: {
          amount_cents?: number
          charge_id?: string
          date?: string
          description?: string
          due?: string
          id?: number
          owner_id?: string
          replaced_at?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "charge_revisions_owner_id_charge_id_fkey"
            columns: ["owner_id", "charge_id"]
            isOneToOne: false
            referencedRelation: "charges"
            referencedColumns: ["owner_id", "id"]
          },
        ]
      }
      charges: {
        Row: {
          amount_cents: number
          basis: Json | null
          cancelled_at: string | null
          complement_billed_minutes: number | null
          complement_excess_minutes: number | null
          complement_replaces_charge_id: string | null
          created_at: string
          date: string
          description: string
          due: string
          hourly_minutes: number | null
          hourly_rate_cents: number | null
          id: string
          inserted_at: string
          is_complement: boolean
          lesson_id: string | null
          occurrence_key: string | null
          owner_id: string
          source: Database["public"]["Enums"]["charge_source"]
          student_id: string
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          basis?: Json | null
          cancelled_at?: string | null
          complement_billed_minutes?: number | null
          complement_excess_minutes?: number | null
          complement_replaces_charge_id?: string | null
          created_at: string
          date: string
          description: string
          due: string
          hourly_minutes?: number | null
          hourly_rate_cents?: number | null
          id: string
          inserted_at?: string
          is_complement?: boolean
          lesson_id?: string | null
          occurrence_key?: string | null
          owner_id?: string
          source: Database["public"]["Enums"]["charge_source"]
          student_id: string
        }
        Update: {
          amount_cents?: number
          basis?: Json | null
          cancelled_at?: string | null
          complement_billed_minutes?: number | null
          complement_excess_minutes?: number | null
          complement_replaces_charge_id?: string | null
          created_at?: string
          date?: string
          description?: string
          due?: string
          hourly_minutes?: number | null
          hourly_rate_cents?: number | null
          id?: string
          inserted_at?: string
          is_complement?: boolean
          lesson_id?: string | null
          occurrence_key?: string | null
          owner_id?: string
          source?: Database["public"]["Enums"]["charge_source"]
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "charges_owner_id_complement_replaces_charge_id_fkey"
            columns: ["owner_id", "complement_replaces_charge_id"]
            isOneToOne: false
            referencedRelation: "charges"
            referencedColumns: ["owner_id", "id"]
          },
          {
            foreignKeyName: "charges_owner_id_student_id_fkey"
            columns: ["owner_id", "student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["owner_id", "id"]
          },
        ]
      }
      finance_decisions: {
        Row: {
          action: Database["public"]["Enums"]["policy_action"]
          event_key: string
          owner_id: string
        }
        ComputedFields: never
        Insert: {
          action: Database["public"]["Enums"]["policy_action"]
          event_key: string
          owner_id?: string
        }
        Update: {
          action?: Database["public"]["Enums"]["policy_action"]
          event_key?: string
          owner_id?: string
        }
        Relationships: []
      }
      lesson_evaluations: {
        Row: {
          comprehension: Database["public"]["Enums"]["rating"]
          content: Database["public"]["Enums"]["content_coverage"]
          created_at: string
          engagement: Database["public"]["Enums"]["rating"]
          evolution_notes: string | null
          evolved: boolean
          id: string
          lesson_id: string
          notes: string | null
          owner_id: string
          participation: Database["public"]["Enums"]["rating"]
          pronunciation: Database["public"]["Enums"]["rating"]
          reading: Database["public"]["Enums"]["rating"]
          student_id: string
          suggestions: string | null
          updated_at: string
          writing: Database["public"]["Enums"]["rating"]
        }
        ComputedFields: never
        Insert: {
          comprehension: Database["public"]["Enums"]["rating"]
          content: Database["public"]["Enums"]["content_coverage"]
          created_at: string
          engagement: Database["public"]["Enums"]["rating"]
          evolution_notes?: string | null
          evolved: boolean
          id: string
          lesson_id: string
          notes?: string | null
          owner_id?: string
          participation: Database["public"]["Enums"]["rating"]
          pronunciation: Database["public"]["Enums"]["rating"]
          reading: Database["public"]["Enums"]["rating"]
          student_id: string
          suggestions?: string | null
          updated_at: string
          writing: Database["public"]["Enums"]["rating"]
        }
        Update: {
          comprehension?: Database["public"]["Enums"]["rating"]
          content?: Database["public"]["Enums"]["content_coverage"]
          created_at?: string
          engagement?: Database["public"]["Enums"]["rating"]
          evolution_notes?: string | null
          evolved?: boolean
          id?: string
          lesson_id?: string
          notes?: string | null
          owner_id?: string
          participation?: Database["public"]["Enums"]["rating"]
          pronunciation?: Database["public"]["Enums"]["rating"]
          reading?: Database["public"]["Enums"]["rating"]
          student_id?: string
          suggestions?: string | null
          updated_at?: string
          writing?: Database["public"]["Enums"]["rating"]
        }
        Relationships: [
          {
            foreignKeyName: "lesson_evaluations_owner_id_lesson_id_student_id_fkey"
            columns: ["owner_id", "lesson_id", "student_id"]
            isOneToOne: false
            referencedRelation: "lessons"
            referencedColumns: ["owner_id", "id", "student_id"]
          },
        ]
      }
      lesson_makeup_origins: {
        Row: {
          makeup_lesson_id: string
          origin_lesson_id: string
          owner_id: string
          position: number
        }
        ComputedFields: never
        Insert: {
          makeup_lesson_id: string
          origin_lesson_id: string
          owner_id?: string
          position: number
        }
        Update: {
          makeup_lesson_id?: string
          origin_lesson_id?: string
          owner_id?: string
          position?: number
        }
        Relationships: [
          {
            foreignKeyName: "lesson_makeup_origins_owner_id_makeup_lesson_id_fkey"
            columns: ["owner_id", "makeup_lesson_id"]
            isOneToOne: false
            referencedRelation: "lessons"
            referencedColumns: ["owner_id", "id"]
          },
          {
            foreignKeyName: "lesson_makeup_origins_owner_id_origin_lesson_id_fkey"
            columns: ["owner_id", "origin_lesson_id"]
            isOneToOne: false
            referencedRelation: "lessons"
            referencedColumns: ["owner_id", "id"]
          },
        ]
      }
      lesson_plan_revisions: {
        Row: {
          activities: string
          content: string
          id: number
          link: string | null
          materials: string
          notes: string
          objective: string
          owner_id: string
          plan_id: string
          saved_at: string
        }
        ComputedFields: never
        Insert: {
          activities: string
          content: string
          id?: number
          link?: string | null
          materials: string
          notes: string
          objective: string
          owner_id?: string
          plan_id: string
          saved_at: string
        }
        Update: {
          activities?: string
          content?: string
          id?: number
          link?: string | null
          materials?: string
          notes?: string
          objective?: string
          owner_id?: string
          plan_id?: string
          saved_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "lesson_plan_revisions_owner_id_plan_id_fkey"
            columns: ["owner_id", "plan_id"]
            isOneToOne: false
            referencedRelation: "lesson_plans"
            referencedColumns: ["owner_id", "id"]
          },
        ]
      }
      lesson_plans: {
        Row: {
          activities: string
          content: string
          created_at: string
          id: string
          lesson_id: string
          link: string | null
          materials: string
          notes: string
          objective: string
          owner_id: string
          retired_at: string | null
          retired_duration_minutes: number | null
          retired_kind: Database["public"]["Enums"]["lesson_kind"] | null
          retired_original_start_at: string | null
          retired_reason: Database["public"]["Enums"]["retire_reason"] | null
          retired_start_at: string | null
          student_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          activities?: string
          content?: string
          created_at: string
          id: string
          lesson_id: string
          link?: string | null
          materials?: string
          notes?: string
          objective?: string
          owner_id?: string
          retired_at?: string | null
          retired_duration_minutes?: number | null
          retired_kind?: Database["public"]["Enums"]["lesson_kind"] | null
          retired_original_start_at?: string | null
          retired_reason?: Database["public"]["Enums"]["retire_reason"] | null
          retired_start_at?: string | null
          student_id: string
          updated_at: string
        }
        Update: {
          activities?: string
          content?: string
          created_at?: string
          id?: string
          lesson_id?: string
          link?: string | null
          materials?: string
          notes?: string
          objective?: string
          owner_id?: string
          retired_at?: string | null
          retired_duration_minutes?: number | null
          retired_kind?: Database["public"]["Enums"]["lesson_kind"] | null
          retired_original_start_at?: string | null
          retired_reason?: Database["public"]["Enums"]["retire_reason"] | null
          retired_start_at?: string | null
          student_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "lesson_plans_owner_id_student_id_fkey"
            columns: ["owner_id", "student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["owner_id", "id"]
          },
        ]
      }
      lesson_price_changes: {
        Row: {
          changed_at: string
          from_hourly_cents: number | null
          from_price_cents: number
          id: number
          lesson_id: string
          owner_id: string
          to_hourly_cents: number | null
          to_price_cents: number
        }
        ComputedFields: never
        Insert: {
          changed_at: string
          from_hourly_cents?: number | null
          from_price_cents: number
          id?: number
          lesson_id: string
          owner_id?: string
          to_hourly_cents?: number | null
          to_price_cents: number
        }
        Update: {
          changed_at?: string
          from_hourly_cents?: number | null
          from_price_cents?: number
          id?: number
          lesson_id?: string
          owner_id?: string
          to_hourly_cents?: number | null
          to_price_cents?: number
        }
        Relationships: [
          {
            foreignKeyName: "lesson_price_changes_owner_id_lesson_id_fkey"
            columns: ["owner_id", "lesson_id"]
            isOneToOne: false
            referencedRelation: "lessons"
            referencedColumns: ["owner_id", "id"]
          },
        ]
      }
      lessons: {
        Row: {
          cancel_by: Database["public"]["Enums"]["cancellation_author"] | null
          cancel_previous_status:
            | Database["public"]["Enums"]["lesson_status"]
            | null
          cancel_reason: string | null
          cancelled_at: string | null
          duration_minutes: number
          has_report: boolean
          hourly_cents: number | null
          id: string
          kind: Database["public"]["Enums"]["lesson_kind"]
          moved_from_at: string | null
          origin_duration_minutes: number | null
          origin_start_at: string | null
          owner_id: string
          price_cents: number
          removal_previous_status:
            | Database["public"]["Enums"]["lesson_status"]
            | null
          removal_task_ids: string[] | null
          removed_at: string | null
          removed_by_archive: boolean
          resolution: Database["public"]["Enums"]["lesson_resolution"] | null
          rule_id: string | null
          start_at: string
          status: Database["public"]["Enums"]["lesson_status"]
          student_id: string
        }
        ComputedFields: never
        Insert: {
          cancel_by?: Database["public"]["Enums"]["cancellation_author"] | null
          cancel_previous_status?:
            | Database["public"]["Enums"]["lesson_status"]
            | null
          cancel_reason?: string | null
          cancelled_at?: string | null
          duration_minutes: number
          has_report?: boolean
          hourly_cents?: number | null
          id: string
          kind: Database["public"]["Enums"]["lesson_kind"]
          moved_from_at?: string | null
          origin_duration_minutes?: number | null
          origin_start_at?: string | null
          owner_id?: string
          price_cents: number
          removal_previous_status?:
            | Database["public"]["Enums"]["lesson_status"]
            | null
          removal_task_ids?: string[] | null
          removed_at?: string | null
          removed_by_archive?: boolean
          resolution?: Database["public"]["Enums"]["lesson_resolution"] | null
          rule_id?: string | null
          start_at: string
          status: Database["public"]["Enums"]["lesson_status"]
          student_id: string
        }
        Update: {
          cancel_by?: Database["public"]["Enums"]["cancellation_author"] | null
          cancel_previous_status?:
            | Database["public"]["Enums"]["lesson_status"]
            | null
          cancel_reason?: string | null
          cancelled_at?: string | null
          duration_minutes?: number
          has_report?: boolean
          hourly_cents?: number | null
          id?: string
          kind?: Database["public"]["Enums"]["lesson_kind"]
          moved_from_at?: string | null
          origin_duration_minutes?: number | null
          origin_start_at?: string | null
          owner_id?: string
          price_cents?: number
          removal_previous_status?:
            | Database["public"]["Enums"]["lesson_status"]
            | null
          removal_task_ids?: string[] | null
          removed_at?: string | null
          removed_by_archive?: boolean
          resolution?: Database["public"]["Enums"]["lesson_resolution"] | null
          rule_id?: string | null
          start_at?: string
          status?: Database["public"]["Enums"]["lesson_status"]
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lessons_owner_id_student_id_fkey"
            columns: ["owner_id", "student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["owner_id", "id"]
          },
        ]
      }
      level_record_revisions: {
        Row: {
          date: string
          id: number
          level: Database["public"]["Enums"]["development_level"]
          level_record_id: string
          note: string | null
          owner_id: string
          replaced_at: string
        }
        ComputedFields: never
        Insert: {
          date: string
          id?: number
          level: Database["public"]["Enums"]["development_level"]
          level_record_id: string
          note?: string | null
          owner_id?: string
          replaced_at: string
        }
        Update: {
          date?: string
          id?: number
          level?: Database["public"]["Enums"]["development_level"]
          level_record_id?: string
          note?: string | null
          owner_id?: string
          replaced_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "level_record_revisions_owner_id_level_record_id_fkey"
            columns: ["owner_id", "level_record_id"]
            isOneToOne: false
            referencedRelation: "level_records"
            referencedColumns: ["owner_id", "id"]
          },
        ]
      }
      level_records: {
        Row: {
          created_at: string
          date: string
          id: string
          level: Database["public"]["Enums"]["development_level"]
          note: string | null
          owner_id: string
          skill: Database["public"]["Enums"]["skill"]
          student_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at: string
          date: string
          id: string
          level: Database["public"]["Enums"]["development_level"]
          note?: string | null
          owner_id?: string
          skill: Database["public"]["Enums"]["skill"]
          student_id: string
          updated_at: string
        }
        Update: {
          created_at?: string
          date?: string
          id?: string
          level?: Database["public"]["Enums"]["development_level"]
          note?: string | null
          owner_id?: string
          skill?: Database["public"]["Enums"]["skill"]
          student_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "level_records_owner_id_student_id_fkey"
            columns: ["owner_id", "student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["owner_id", "id"]
          },
        ]
      }
      notifications: {
        Row: {
          created_at: string
          id: string
          owner_id: string
          read: boolean
          task_id: string
        }
        ComputedFields: never
        Insert: {
          created_at: string
          id: string
          owner_id?: string
          read?: boolean
          task_id: string
        }
        Update: {
          created_at?: string
          id?: string
          owner_id?: string
          read?: boolean
          task_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_owner_id_task_id_fkey"
            columns: ["owner_id", "task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["owner_id", "id"]
          },
        ]
      }
      payment_allocations: {
        Row: {
          cents: number
          charge_id: string
          owner_id: string
          payment_id: string
        }
        ComputedFields: never
        Insert: {
          cents: number
          charge_id: string
          owner_id?: string
          payment_id: string
        }
        Update: {
          cents?: number
          charge_id?: string
          owner_id?: string
          payment_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_allocations_owner_id_charge_id_fkey"
            columns: ["owner_id", "charge_id"]
            isOneToOne: false
            referencedRelation: "charges"
            referencedColumns: ["owner_id", "id"]
          },
          {
            foreignKeyName: "payment_allocations_owner_id_payment_id_fkey"
            columns: ["owner_id", "payment_id"]
            isOneToOne: false
            referencedRelation: "payments"
            referencedColumns: ["owner_id", "id"]
          },
        ]
      }
      payments: {
        Row: {
          amount_cents: number
          created_at: string
          date: string
          id: string
          method: Database["public"]["Enums"]["payment_method"]
          note: string | null
          owner_id: string
          reversed_at: string | null
          student_id: string
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          created_at: string
          date: string
          id: string
          method: Database["public"]["Enums"]["payment_method"]
          note?: string | null
          owner_id?: string
          reversed_at?: string | null
          student_id: string
        }
        Update: {
          amount_cents?: number
          created_at?: string
          date?: string
          id?: string
          method?: Database["public"]["Enums"]["payment_method"]
          note?: string | null
          owner_id?: string
          reversed_at?: string | null
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payments_owner_id_student_id_fkey"
            columns: ["owner_id", "student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["owner_id", "id"]
          },
        ]
      }
      schedule_slots: {
        Row: {
          duration_minutes: number
          id: string
          owner_id: string
          start_time: string
          student_id: string
          valid_from: string | null
          valid_until: string | null
          weekday: number
        }
        ComputedFields: never
        Insert: {
          duration_minutes: number
          id: string
          owner_id?: string
          start_time: string
          student_id: string
          valid_from?: string | null
          valid_until?: string | null
          weekday: number
        }
        Update: {
          duration_minutes?: number
          id?: string
          owner_id?: string
          start_time?: string
          student_id?: string
          valid_from?: string | null
          valid_until?: string | null
          weekday?: number
        }
        Relationships: [
          {
            foreignKeyName: "schedule_slots_owner_id_student_id_fkey"
            columns: ["owner_id", "student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["owner_id", "id"]
          },
        ]
      }
      student_periods: {
        Row: {
          from_date: string
          id: number
          kind: string
          owner_id: string
          student_id: string
          to_date: string | null
        }
        ComputedFields: never
        Insert: {
          from_date: string
          id?: number
          kind: string
          owner_id?: string
          student_id: string
          to_date?: string | null
        }
        Update: {
          from_date?: string
          id?: number
          kind?: string
          owner_id?: string
          student_id?: string
          to_date?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "student_periods_owner_id_student_id_fkey"
            columns: ["owner_id", "student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["owner_id", "id"]
          },
        ]
      }
      student_price_periods: {
        Row: {
          from_key: string
          model: Database["public"]["Enums"]["price_model"] | null
          owner_id: string
          price_cents: number
          student_id: string
        }
        ComputedFields: never
        Insert: {
          from_key: string
          model?: Database["public"]["Enums"]["price_model"] | null
          owner_id?: string
          price_cents: number
          student_id: string
        }
        Update: {
          from_key?: string
          model?: Database["public"]["Enums"]["price_model"] | null
          owner_id?: string
          price_cents?: number
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_price_periods_owner_id_student_id_fkey"
            columns: ["owner_id", "student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["owner_id", "id"]
          },
        ]
      }
      students: {
        Row: {
          absence_policy: Database["public"]["Enums"]["absence_policy"]
          age: number | null
          archive_previous_status:
            | Database["public"]["Enums"]["student_status"]
            | null
          archived_at: string | null
          color_key: string
          drive_url: string | null
          id: string
          level: string
          meet_url: string | null
          name: string
          notes: string
          objective: string
          owner_id: string
          price_cents: number
          price_model: Database["public"]["Enums"]["price_model"] | null
          schedule_end_date: string | null
          schedule_start_date: string
          status: Database["public"]["Enums"]["student_status"]
        }
        ComputedFields: never
        Insert: {
          absence_policy?: Database["public"]["Enums"]["absence_policy"]
          age?: number | null
          archive_previous_status?:
            | Database["public"]["Enums"]["student_status"]
            | null
          archived_at?: string | null
          color_key: string
          drive_url?: string | null
          id: string
          level: string
          meet_url?: string | null
          name: string
          notes?: string
          objective?: string
          owner_id?: string
          price_cents: number
          price_model?: Database["public"]["Enums"]["price_model"] | null
          schedule_end_date?: string | null
          schedule_start_date: string
          status?: Database["public"]["Enums"]["student_status"]
        }
        Update: {
          absence_policy?: Database["public"]["Enums"]["absence_policy"]
          age?: number | null
          archive_previous_status?:
            | Database["public"]["Enums"]["student_status"]
            | null
          archived_at?: string | null
          color_key?: string
          drive_url?: string | null
          id?: string
          level?: string
          meet_url?: string | null
          name?: string
          notes?: string
          objective?: string
          owner_id?: string
          price_cents?: number
          price_model?: Database["public"]["Enums"]["price_model"] | null
          schedule_end_date?: string | null
          schedule_start_date?: string
          status?: Database["public"]["Enums"]["student_status"]
        }
        Relationships: []
      }
      tasks: {
        Row: {
          category: string | null
          completed_at: string | null
          created_at: string
          date: string | null
          deadline: string | null
          description: string
          due_at: string
          id: string
          lesson_id: string | null
          owner_id: string
          status: Database["public"]["Enums"]["task_status"]
          student_id: string | null
          title: string
          type: Database["public"]["Enums"]["task_type"]
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          completed_at?: string | null
          created_at: string
          date?: string | null
          deadline?: string | null
          description?: string
          due_at: string
          id: string
          lesson_id?: string | null
          owner_id?: string
          status?: Database["public"]["Enums"]["task_status"]
          student_id?: string | null
          title: string
          type: Database["public"]["Enums"]["task_type"]
        }
        Update: {
          category?: string | null
          completed_at?: string | null
          created_at?: string
          date?: string | null
          deadline?: string | null
          description?: string
          due_at?: string
          id?: string
          lesson_id?: string | null
          owner_id?: string
          status?: Database["public"]["Enums"]["task_status"]
          student_id?: string | null
          title?: string
          type?: Database["public"]["Enums"]["task_type"]
        }
        Relationships: [
          {
            foreignKeyName: "tasks_owner_id_student_id_fkey"
            columns: ["owner_id", "student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["owner_id", "id"]
          },
        ]
      }
      teacher_settings: {
        Row: {
          action_cancel_early: Database["public"]["Enums"]["policy_action"]
          action_cancel_late: Database["public"]["Enums"]["policy_action"]
          action_completed: Database["public"]["Enums"]["policy_action"]
          action_lost: Database["public"]["Enums"]["policy_action"]
          action_makeup: Database["public"]["Enums"]["policy_action"]
          action_student_absence: Database["public"]["Enums"]["policy_action"]
          action_teacher_absence: Database["public"]["Enums"]["policy_action"]
          billing_due_days: number
          billing_notice_hours: number
          owner_id: string
          prep_lead_days: number
          teacher_name: string
          theme: string | null
          timer_enabled: boolean
          timer_interval_minutes: number
          timer_message: string
        }
        ComputedFields: never
        Insert: {
          action_cancel_early?: Database["public"]["Enums"]["policy_action"]
          action_cancel_late?: Database["public"]["Enums"]["policy_action"]
          action_completed?: Database["public"]["Enums"]["policy_action"]
          action_lost?: Database["public"]["Enums"]["policy_action"]
          action_makeup?: Database["public"]["Enums"]["policy_action"]
          action_student_absence?: Database["public"]["Enums"]["policy_action"]
          action_teacher_absence?: Database["public"]["Enums"]["policy_action"]
          billing_due_days?: number
          billing_notice_hours?: number
          owner_id?: string
          prep_lead_days?: number
          teacher_name?: string
          theme?: string | null
          timer_enabled?: boolean
          timer_interval_minutes?: number
          timer_message?: string
        }
        Update: {
          action_cancel_early?: Database["public"]["Enums"]["policy_action"]
          action_cancel_late?: Database["public"]["Enums"]["policy_action"]
          action_completed?: Database["public"]["Enums"]["policy_action"]
          action_lost?: Database["public"]["Enums"]["policy_action"]
          action_makeup?: Database["public"]["Enums"]["policy_action"]
          action_student_absence?: Database["public"]["Enums"]["policy_action"]
          action_teacher_absence?: Database["public"]["Enums"]["policy_action"]
          billing_due_days?: number
          billing_notice_hours?: number
          owner_id?: string
          prep_lead_days?: number
          teacher_name?: string
          theme?: string | null
          timer_enabled?: boolean
          timer_interval_minutes?: number
          timer_message?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      assert_charge_paid: {
        Args: { p_charge: string; p_owner: string }
        Returns: undefined
      }
      assert_coverage: {
        Args: { p_charge: string; p_owner: string }
        Returns: undefined
      }
      lock_owner: { Args: { p_owner: string }; Returns: undefined }
    }
    Enums: {
      absence_policy: "unset" | "charge" | "no_charge"
      cancellation_author: "student" | "teacher"
      charge_source: "manual" | "auto"
      content_coverage: "complete" | "incomplete"
      development_level: "basic" | "intermediate" | "advanced"
      lesson_kind: "normal" | "makeup"
      lesson_resolution: "pending" | "makeup_scheduled" | "lost"
      lesson_status:
        | "scheduled"
        | "completed"
        | "cancelled"
        | "student_absence"
        | "teacher_absence"
      payment_method: "pix" | "cash" | "transfer" | "card" | "other"
      policy_action: "charge" | "none" | "review"
      price_model: "hourly" | "fixed"
      rating: "good" | "average" | "insufficient"
      retire_reason: "pause" | "schedule" | "archive" | "agenda"
      review_decision: "keep" | "cancel"
      skill: "speaking" | "comprehension" | "reading" | "writing"
      student_status: "active" | "paused"
      task_status: "pending" | "done" | "cancelled"
      task_type:
        | "prepare_plan"
        | "review_lesson"
        | "resolve_cancellation"
        | "absence_alert"
        | "manual"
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
      absence_policy: ["unset", "charge", "no_charge"],
      cancellation_author: ["student", "teacher"],
      charge_source: ["manual", "auto"],
      content_coverage: ["complete", "incomplete"],
      development_level: ["basic", "intermediate", "advanced"],
      lesson_kind: ["normal", "makeup"],
      lesson_resolution: ["pending", "makeup_scheduled", "lost"],
      lesson_status: [
        "scheduled",
        "completed",
        "cancelled",
        "student_absence",
        "teacher_absence",
      ],
      payment_method: ["pix", "cash", "transfer", "card", "other"],
      policy_action: ["charge", "none", "review"],
      price_model: ["hourly", "fixed"],
      rating: ["good", "average", "insufficient"],
      retire_reason: ["pause", "schedule", "archive", "agenda"],
      review_decision: ["keep", "cancel"],
      skill: ["speaking", "comprehension", "reading", "writing"],
      student_status: ["active", "paused"],
      task_status: ["pending", "done", "cancelled"],
      task_type: [
        "prepare_plan",
        "review_lesson",
        "resolve_cancellation",
        "absence_alert",
        "manual",
      ],
    },
  },
} as const
