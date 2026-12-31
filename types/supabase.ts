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
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      admission_enquiries: {
        Row: {
          created_at: string
          grade_interest: string
          id: string
          message: string | null
          parent_name: string
          parent_phone: string
          program_interest: string
          status: Database["public"]["Enums"]["enquiry_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          grade_interest: string
          id?: string
          message?: string | null
          parent_name: string
          parent_phone: string
          program_interest: string
          status?: Database["public"]["Enums"]["enquiry_status"]
          updated_at?: string
        }
        Update: {
          created_at?: string
          grade_interest?: string
          id?: string
          message?: string | null
          parent_name?: string
          parent_phone?: string
          program_interest?: string
          status?: Database["public"]["Enums"]["enquiry_status"]
          updated_at?: string
        }
        Relationships: []
      }
      attendance_records: {
        Row: {
          class_date: string
          created_at: string
          id: string
          marked_by: string | null
          status: Database["public"]["Enums"]["attendance_status"]
          student_id: string
          subject: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          class_date?: string
          created_at?: string
          id?: string
          marked_by?: string | null
          status: Database["public"]["Enums"]["attendance_status"]
          student_id: string
          subject?: string
          updated_at?: string
        }
        Update: {
          class_date?: string
          created_at?: string
          id?: string
          marked_by?: string | null
          status?: Database["public"]["Enums"]["attendance_status"]
          student_id?: string
          subject?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "attendance_records_marked_by_fkey"
            columns: ["marked_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_records_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_log: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          id?: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "audit_log_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      class_timetable_periods: {
        Row: {
          created_at: string
          created_by: string | null
          day_of_week: Database["public"]["Enums"]["weekday"]
          end_time: string
          grade_level: string
          id: string
          section: string
          start_time: string
          subject: string
          teacher_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          day_of_week: Database["public"]["Enums"]["weekday"]
          end_time: string
          grade_level: string
          id?: string
          section: string
          start_time: string
          subject: string
          teacher_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          day_of_week?: Database["public"]["Enums"]["weekday"]
          end_time?: string
          grade_level?: string
          id?: string
          section?: string
          start_time?: string
          subject?: string
          teacher_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "class_timetable_periods_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "class_timetable_periods_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "teachers"
            referencedColumns: ["id"]
          },
        ]
      }
      complaint_history: {
        Row: {
          action_date: string | null
          action_taken: string | null
          actor_id: string | null
          complaint_id: string
          created_at: string
          id: string
          response: string | null
          status: Database["public"]["Enums"]["complaint_status"]
        }
        ComputedFields: never
        Insert: {
          action_date?: string | null
          action_taken?: string | null
          actor_id?: string | null
          complaint_id: string
          created_at?: string
          id?: string
          response?: string | null
          status: Database["public"]["Enums"]["complaint_status"]
        }
        Update: {
          action_date?: string | null
          action_taken?: string | null
          actor_id?: string | null
          complaint_id?: string
          created_at?: string
          id?: string
          response?: string | null
          status?: Database["public"]["Enums"]["complaint_status"]
        }
        Relationships: [
          {
            foreignKeyName: "complaint_history_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "complaint_history_complaint_id_fkey"
            columns: ["complaint_id"]
            isOneToOne: false
            referencedRelation: "complaints"
            referencedColumns: ["id"]
          },
        ]
      }
      complaints: {
        Row: {
          action_date: string | null
          action_taken: string | null
          complaint_no: number
          details: string
          id: string
          parent_id: string | null
          response: string | null
          status: Database["public"]["Enums"]["complaint_status"]
          student_id: string
          subject: string
          submitted_at: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          action_date?: string | null
          action_taken?: string | null
          complaint_no?: never
          details: string
          id?: string
          parent_id?: string | null
          response?: string | null
          status?: Database["public"]["Enums"]["complaint_status"]
          student_id: string
          subject: string
          submitted_at?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          action_date?: string | null
          action_taken?: string | null
          complaint_no?: never
          details?: string
          id?: string
          parent_id?: string | null
          response?: string | null
          status?: Database["public"]["Enums"]["complaint_status"]
          student_id?: string
          subject?: string
          submitted_at?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "complaints_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "complaints_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "complaints_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      expense_heads: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          name: string
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          name?: string
        }
        Relationships: []
      }
      expenses: {
        Row: {
          amount: number
          created_at: string
          created_by: string | null
          description: string | null
          expense_no: number
          head_id: string
          id: string
          method: Database["public"]["Enums"]["fee_method"]
          payee: string
          reference: string | null
          spent_on: string
          void_reason: string | null
          voided_at: string | null
          voided_by: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          created_by?: string | null
          description?: string | null
          expense_no?: never
          head_id: string
          id?: string
          method?: Database["public"]["Enums"]["fee_method"]
          payee: string
          reference?: string | null
          spent_on?: string
          void_reason?: string | null
          voided_at?: string | null
          voided_by?: string | null
        }
        Update: {
          amount?: number
          created_at?: string
          created_by?: string | null
          description?: string | null
          expense_no?: never
          head_id?: string
          id?: string
          method?: Database["public"]["Enums"]["fee_method"]
          payee?: string
          reference?: string | null
          spent_on?: string
          void_reason?: string | null
          voided_at?: string | null
          voided_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "expenses_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expenses_head_id_fkey"
            columns: ["head_id"]
            isOneToOne: false
            referencedRelation: "expense_heads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expenses_voided_by_fkey"
            columns: ["voided_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      fee_charges: {
        Row: {
          amount: number
          created_at: string
          created_by: string | null
          discount: number
          due_date: string | null
          head_id: string
          id: string
          month: number | null
          note: string | null
          student_id: string
          updated_at: string
          voided_at: string | null
          voided_by: string | null
          year: number
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          created_by?: string | null
          discount?: number
          due_date?: string | null
          head_id: string
          id?: string
          month?: number | null
          note?: string | null
          student_id: string
          updated_at?: string
          voided_at?: string | null
          voided_by?: string | null
          year: number
        }
        Update: {
          amount?: number
          created_at?: string
          created_by?: string | null
          discount?: number
          due_date?: string | null
          head_id?: string
          id?: string
          month?: number | null
          note?: string | null
          student_id?: string
          updated_at?: string
          voided_at?: string | null
          voided_by?: string | null
          year?: number
        }
        Relationships: [
          {
            foreignKeyName: "fee_charges_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fee_charges_head_id_fkey"
            columns: ["head_id"]
            isOneToOne: false
            referencedRelation: "fee_heads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fee_charges_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fee_charges_voided_by_fkey"
            columns: ["voided_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      fee_heads: {
        Row: {
          created_at: string
          default_amount: number | null
          id: string
          is_active: boolean
          is_monthly: boolean
          name: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          default_amount?: number | null
          id?: string
          is_active?: boolean
          is_monthly?: boolean
          name: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          default_amount?: number | null
          id?: string
          is_active?: boolean
          is_monthly?: boolean
          name?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      fee_payments: {
        Row: {
          created_at: string
          id: string
          marked_by: string | null
          month: number
          status: Database["public"]["Enums"]["fee_status"]
          student_id: string
          updated_at: string
          year: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          marked_by?: string | null
          month: number
          status?: Database["public"]["Enums"]["fee_status"]
          student_id: string
          updated_at?: string
          year: number
        }
        Update: {
          created_at?: string
          id?: string
          marked_by?: string | null
          month?: number
          status?: Database["public"]["Enums"]["fee_status"]
          student_id?: string
          updated_at?: string
          year?: number
        }
        Relationships: [
          {
            foreignKeyName: "fee_payments_marked_by_fkey"
            columns: ["marked_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fee_payments_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      fee_receipts: {
        Row: {
          amount: number
          charge_id: string
          created_at: string
          id: string
          method: Database["public"]["Enums"]["fee_method"]
          note: string | null
          paid_on: string
          receipt_no: number
          received_by: string | null
          reference: string | null
          student_id: string
          void_reason: string | null
          voided_at: string | null
          voided_by: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          charge_id: string
          created_at?: string
          id?: string
          method?: Database["public"]["Enums"]["fee_method"]
          note?: string | null
          paid_on?: string
          receipt_no?: never
          received_by?: string | null
          reference?: string | null
          student_id: string
          void_reason?: string | null
          voided_at?: string | null
          voided_by?: string | null
        }
        Update: {
          amount?: number
          charge_id?: string
          created_at?: string
          id?: string
          method?: Database["public"]["Enums"]["fee_method"]
          note?: string | null
          paid_on?: string
          receipt_no?: never
          received_by?: string | null
          reference?: string | null
          student_id?: string
          void_reason?: string | null
          voided_at?: string | null
          voided_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fee_receipts_charge_id_fkey"
            columns: ["charge_id"]
            isOneToOne: false
            referencedRelation: "fee_charge_balances"
            referencedColumns: ["charge_id"]
          },
          {
            foreignKeyName: "fee_receipts_charge_id_fkey"
            columns: ["charge_id"]
            isOneToOne: false
            referencedRelation: "fee_charges"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fee_receipts_received_by_fkey"
            columns: ["received_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fee_receipts_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fee_receipts_voided_by_fkey"
            columns: ["voided_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      fee_vouchers: {
        Row: {
          amount: number
          due_date: string
          generated_at: string
          generated_by: string | null
          id: string
          month: number
          student_id: string
          voucher_no: number
          year: number
        }
        ComputedFields: never
        Insert: {
          amount: number
          due_date: string
          generated_at?: string
          generated_by?: string | null
          id?: string
          month: number
          student_id: string
          voucher_no?: never
          year: number
        }
        Update: {
          amount?: number
          due_date?: string
          generated_at?: string
          generated_by?: string | null
          id?: string
          month?: number
          student_id?: string
          voucher_no?: never
          year?: number
        }
        Relationships: [
          {
            foreignKeyName: "fee_vouchers_generated_by_fkey"
            columns: ["generated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fee_vouchers_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      mark_absences: {
        Row: {
          created_at: string
          exam_date: string
          exam_type: Database["public"]["Enums"]["exam_type"]
          id: string
          recorded_by: string | null
          remarks: string | null
          student_id: string
          subject: string
          term: string
          test_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          exam_date: string
          exam_type: Database["public"]["Enums"]["exam_type"]
          id?: string
          recorded_by?: string | null
          remarks?: string | null
          student_id: string
          subject: string
          term: string
          test_id?: string | null
        }
        Update: {
          created_at?: string
          exam_date?: string
          exam_type?: Database["public"]["Enums"]["exam_type"]
          id?: string
          recorded_by?: string | null
          remarks?: string | null
          student_id?: string
          subject?: string
          term?: string
          test_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "mark_absences_recorded_by_fkey"
            columns: ["recorded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mark_absences_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mark_absences_test_id_fkey"
            columns: ["test_id"]
            isOneToOne: false
            referencedRelation: "tests"
            referencedColumns: ["id"]
          },
        ]
      }
      marks: {
        Row: {
          created_at: string
          exam_date: string
          exam_type: Database["public"]["Enums"]["exam_type"]
          id: string
          max_score: number
          recorded_by: string | null
          remarks: string | null
          score: number
          student_id: string
          subject: string
          term: string
          test_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          exam_date?: string
          exam_type: Database["public"]["Enums"]["exam_type"]
          id?: string
          max_score?: number
          recorded_by?: string | null
          remarks?: string | null
          score: number
          student_id: string
          subject: string
          term: string
          test_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          exam_date?: string
          exam_type?: Database["public"]["Enums"]["exam_type"]
          id?: string
          max_score?: number
          recorded_by?: string | null
          remarks?: string | null
          score?: number
          student_id?: string
          subject?: string
          term?: string
          test_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "marks_recorded_by_fkey"
            columns: ["recorded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marks_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marks_test_id_fkey"
            columns: ["test_id"]
            isOneToOne: false
            referencedRelation: "tests"
            referencedColumns: ["id"]
          },
        ]
      }
      marks_edit_history: {
        Row: {
          edited_at: string
          edited_by: string | null
          id: string
          mark_id: string
          new_score: number
          previous_score: number
        }
        ComputedFields: never
        Insert: {
          edited_at?: string
          edited_by?: string | null
          id?: string
          mark_id: string
          new_score: number
          previous_score: number
        }
        Update: {
          edited_at?: string
          edited_by?: string | null
          id?: string
          mark_id?: string
          new_score?: number
          previous_score?: number
        }
        Relationships: [
          {
            foreignKeyName: "marks_edit_history_edited_by_fkey"
            columns: ["edited_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marks_edit_history_mark_id_fkey"
            columns: ["mark_id"]
            isOneToOne: false
            referencedRelation: "marks"
            referencedColumns: ["id"]
          },
        ]
      }
      notices: {
        Row: {
          audience: Database["public"]["Enums"]["notice_audience"]
          body: string
          category: Database["public"]["Enums"]["notice_category"]
          created_at: string
          id: string
          published: boolean
          published_at: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          audience?: Database["public"]["Enums"]["notice_audience"]
          body: string
          category: Database["public"]["Enums"]["notice_category"]
          created_at?: string
          id?: string
          published?: boolean
          published_at?: string
          title: string
          updated_at?: string
        }
        Update: {
          audience?: Database["public"]["Enums"]["notice_audience"]
          body?: string
          category?: Database["public"]["Enums"]["notice_category"]
          created_at?: string
          id?: string
          published?: boolean
          published_at?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      notification_log: {
        Row: {
          channel: Database["public"]["Enums"]["notification_channel"]
          id: string
          payload: string
          recipient: string
          sent_at: string
          status: Database["public"]["Enums"]["notification_status"]
        }
        ComputedFields: never
        Insert: {
          channel: Database["public"]["Enums"]["notification_channel"]
          id?: string
          payload: string
          recipient: string
          sent_at?: string
          status: Database["public"]["Enums"]["notification_status"]
        }
        Update: {
          channel?: Database["public"]["Enums"]["notification_channel"]
          id?: string
          payload?: string
          recipient?: string
          sent_at?: string
          status?: Database["public"]["Enums"]["notification_status"]
        }
        Relationships: []
      }
      parent_credentials: {
        Row: {
          parent_id: string
          password_enc: string
          set_by: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          parent_id: string
          password_enc: string
          set_by?: string | null
          updated_at?: string
        }
        Update: {
          parent_id?: string
          password_enc?: string
          set_by?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "parent_credentials_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "parent_credentials_set_by_fkey"
            columns: ["set_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      parent_student_links: {
        Row: {
          created_at: string
          parent_id: string
          student_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          parent_id: string
          student_id: string
        }
        Update: {
          created_at?: string
          parent_id?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "parent_student_links_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "parent_student_links_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      portal_notifications: {
        Row: {
          body: string
          created_at: string
          created_by: string | null
          id: string
          kind: string
          parent_id: string
          parent_name: string
          read_at: string | null
          student_id: string
          title: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          created_by?: string | null
          id?: string
          kind: string
          parent_id: string
          parent_name?: string
          read_at?: string | null
          student_id: string
          title: string
        }
        Update: {
          body?: string
          created_at?: string
          created_by?: string | null
          id?: string
          kind?: string
          parent_id?: string
          parent_name?: string
          read_at?: string | null
          student_id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "portal_notifications_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "portal_notifications_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "portal_notifications_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          email: string
          full_name: string | null
          id: string
          is_active: boolean
          phone: string | null
          role: Database["public"]["Enums"]["user_role"]
          secondary_phone: string | null
          updated_at: string
          whatsapp_number_2: string | null
          whatsapp_opt_out: boolean
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          full_name?: string | null
          id: string
          is_active?: boolean
          phone?: string | null
          role: Database["public"]["Enums"]["user_role"]
          secondary_phone?: string | null
          updated_at?: string
          whatsapp_number_2?: string | null
          whatsapp_opt_out?: boolean
        }
        Update: {
          created_at?: string
          email?: string
          full_name?: string | null
          id?: string
          is_active?: boolean
          phone?: string | null
          role?: Database["public"]["Enums"]["user_role"]
          secondary_phone?: string | null
          updated_at?: string
          whatsapp_number_2?: string | null
          whatsapp_opt_out?: boolean
        }
        Relationships: []
      }
      ptm_bookings: {
        Row: {
          cancelled_at: string | null
          created_at: string
          id: string
          meeting_id: string
          note: string | null
          parent_id: string | null
          slot_id: string
          student_id: string
        }
        ComputedFields: never
        Insert: {
          cancelled_at?: string | null
          created_at?: string
          id?: string
          meeting_id: string
          note?: string | null
          parent_id?: string | null
          slot_id: string
          student_id: string
        }
        Update: {
          cancelled_at?: string | null
          created_at?: string
          id?: string
          meeting_id?: string
          note?: string | null
          parent_id?: string | null
          slot_id?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ptm_bookings_meeting_id_fkey"
            columns: ["meeting_id"]
            isOneToOne: false
            referencedRelation: "ptm_meetings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ptm_bookings_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ptm_bookings_slot_id_fkey"
            columns: ["slot_id"]
            isOneToOne: false
            referencedRelation: "ptm_slots"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ptm_bookings_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      ptm_meetings: {
        Row: {
          briefing: string | null
          created_at: string
          created_by: string | null
          id: string
          is_published: boolean
          meeting_date: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          briefing?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          is_published?: boolean
          meeting_date: string
          title: string
          updated_at?: string
        }
        Update: {
          briefing?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          is_published?: boolean
          meeting_date?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ptm_meetings_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      ptm_slots: {
        Row: {
          ends_at: string
          id: string
          meeting_id: string
          starts_at: string
          with_whom: string | null
        }
        ComputedFields: never
        Insert: {
          ends_at: string
          id?: string
          meeting_id: string
          starts_at: string
          with_whom?: string | null
        }
        Update: {
          ends_at?: string
          id?: string
          meeting_id?: string
          starts_at?: string
          with_whom?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ptm_slots_meeting_id_fkey"
            columns: ["meeting_id"]
            isOneToOne: false
            referencedRelation: "ptm_meetings"
            referencedColumns: ["id"]
          },
        ]
      }
      roll_number_counters: {
        Row: {
          academic_year: number
          grade_level: string
          next_number: number
          section: string
        }
        ComputedFields: never
        Insert: {
          academic_year: number
          grade_level: string
          next_number?: number
          section: string
        }
        Update: {
          academic_year?: number
          grade_level?: string
          next_number?: number
          section?: string
        }
        Relationships: []
      }
      rule_documents: {
        Row: {
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          is_published: boolean
          published_at: string | null
          sort_order: number
          storage_path: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          is_published?: boolean
          published_at?: string | null
          sort_order?: number
          storage_path: string
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          is_published?: boolean
          published_at?: string | null
          sort_order?: number
          storage_path?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "rule_documents_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      student_subject_enrollments: {
        Row: {
          created_at: string
          enrolled_by: string | null
          student_id: string
          subject_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          enrolled_by?: string | null
          student_id: string
          subject_id: string
        }
        Update: {
          created_at?: string
          enrolled_by?: string | null
          student_id?: string
          subject_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_subject_enrollments_enrolled_by_fkey"
            columns: ["enrolled_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_subject_enrollments_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_subject_enrollments_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
        ]
      }
      student_subject_exclusions: {
        Row: {
          created_at: string
          excluded_by: string | null
          student_id: string
          subject_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          excluded_by?: string | null
          student_id: string
          subject_id: string
        }
        Update: {
          created_at?: string
          excluded_by?: string | null
          student_id?: string
          subject_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_subject_exclusions_excluded_by_fkey"
            columns: ["excluded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_subject_exclusions_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_subject_exclusions_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
        ]
      }
      students: {
        Row: {
          academic_year: number
          address: string | null
          card_group: string | null
          created_at: string
          deleted_at: string | null
          enrollment_date: string
          fee_category: string
          full_name: string
          gr_number: string | null
          grade_level: string
          guardian_profession: string | null
          id: string
          is_late_enrollment: boolean
          last_qualification: string | null
          list_sort: string | null
          monthly_discount: number
          photo_path: string | null
          photo_updated_at: string | null
          photo_updated_by: string | null
          previous_school: string | null
          program: string
          registration_fee: number | null
          registration_number: string
          roll_number: string
          roll_sort: string | null
          section: string
          status: Database["public"]["Enums"]["student_status"]
          stream: string | null
          tuition_fee: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          academic_year: number
          address?: string | null
          card_group?: string | null
          created_at?: string
          deleted_at?: string | null
          enrollment_date?: string
          fee_category?: string
          full_name: string
          gr_number?: string | null
          grade_level: string
          guardian_profession?: string | null
          id?: string
          is_late_enrollment?: boolean
          last_qualification?: string | null
          list_sort?: never
          monthly_discount?: number
          photo_path?: string | null
          photo_updated_at?: string | null
          photo_updated_by?: string | null
          previous_school?: string | null
          program: string
          registration_fee?: number | null
          registration_number: string
          roll_number: string
          roll_sort?: never
          section: string
          status?: Database["public"]["Enums"]["student_status"]
          stream?: string | null
          tuition_fee?: number | null
          updated_at?: string
        }
        Update: {
          academic_year?: number
          address?: string | null
          card_group?: string | null
          created_at?: string
          deleted_at?: string | null
          enrollment_date?: string
          fee_category?: string
          full_name?: string
          gr_number?: string | null
          grade_level?: string
          guardian_profession?: string | null
          id?: string
          is_late_enrollment?: boolean
          last_qualification?: string | null
          list_sort?: never
          monthly_discount?: number
          photo_path?: string | null
          photo_updated_at?: string | null
          photo_updated_by?: string | null
          previous_school?: string | null
          program?: string
          registration_fee?: number | null
          registration_number?: string
          roll_number?: string
          roll_sort?: never
          section?: string
          status?: Database["public"]["Enums"]["student_status"]
          stream?: string | null
          tuition_fee?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "students_photo_updated_by_fkey"
            columns: ["photo_updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      subjects: {
        Row: {
          created_at: string
          created_by: string | null
          deleted_at: string | null
          grade_level: string
          id: string
          name: string
          type: Database["public"]["Enums"]["subject_type"]
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          grade_level: string
          id?: string
          name: string
          type: Database["public"]["Enums"]["subject_type"]
        }
        Update: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          grade_level?: string
          id?: string
          name?: string
          type?: Database["public"]["Enums"]["subject_type"]
        }
        Relationships: [
          {
            foreignKeyName: "subjects_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      teachers: {
        Row: {
          classes: string[]
          created_at: string
          email: string | null
          full_name: string
          id: string
          phone: string | null
          subject: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          classes?: string[]
          created_at?: string
          email?: string | null
          full_name: string
          id?: string
          phone?: string | null
          subject: string
          updated_at?: string
        }
        Update: {
          classes?: string[]
          created_at?: string
          email?: string | null
          full_name?: string
          id?: string
          phone?: string | null
          subject?: string
          updated_at?: string
        }
        Relationships: []
      }
      tests: {
        Row: {
          created_at: string
          created_by: string | null
          grade_level: string
          id: string
          max_score: number
          section: string
          subject_id: string
          test_date: string
          title: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          grade_level: string
          id?: string
          max_score?: number
          section: string
          subject_id: string
          test_date?: string
          title: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          grade_level?: string
          id?: string
          max_score?: number
          section?: string
          subject_id?: string
          test_date?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "tests_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tests_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
        ]
      }
      video_lectures: {
        Row: {
          created_at: string
          duration_seconds: number
          id: string
          storage_path: string | null
          subject: string
          title: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          duration_seconds: number
          id?: string
          storage_path?: string | null
          subject: string
          title: string
        }
        Update: {
          created_at?: string
          duration_seconds?: number
          id?: string
          storage_path?: string | null
          subject?: string
          title?: string
        }
        Relationships: []
      }
      video_watch_sessions: {
        Row: {
          completed: boolean
          created_at: string
          id: string
          last_heartbeat_at: string | null
          lecture_id: string
          student_id: string
          updated_at: string
          watched_seconds: number
        }
        ComputedFields: never
        Insert: {
          completed?: boolean
          created_at?: string
          id?: string
          last_heartbeat_at?: string | null
          lecture_id: string
          student_id: string
          updated_at?: string
          watched_seconds?: number
        }
        Update: {
          completed?: boolean
          created_at?: string
          id?: string
          last_heartbeat_at?: string | null
          lecture_id?: string
          student_id?: string
          updated_at?: string
          watched_seconds?: number
        }
        Relationships: [
          {
            foreignKeyName: "video_watch_sessions_lecture_id_fkey"
            columns: ["lecture_id"]
            isOneToOne: false
            referencedRelation: "video_lectures"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "video_watch_sessions_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      whatsapp_outbox: {
        Row: {
          attempts: number
          created_at: string
          created_by: string | null
          dedupe_key: string
          id: string
          kind: Database["public"]["Enums"]["whatsapp_outbox_kind"]
          last_error: string | null
          next_attempt_at: string
          params: NonNullable<Json>
          parent_id: string | null
          phone_raw: string | null
          provider_msg_id: string | null
          report_month: string | null
          report_scope: string | null
          sent_at: string | null
          status: Database["public"]["Enums"]["whatsapp_outbox_status"]
          student_id: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          created_at?: string
          created_by?: string | null
          dedupe_key: string
          id?: string
          kind: Database["public"]["Enums"]["whatsapp_outbox_kind"]
          last_error?: string | null
          next_attempt_at?: string
          params?: NonNullable<Json>
          parent_id?: string | null
          phone_raw?: string | null
          provider_msg_id?: string | null
          report_month?: string | null
          report_scope?: string | null
          sent_at?: string | null
          status?: Database["public"]["Enums"]["whatsapp_outbox_status"]
          student_id: string
        }
        Update: {
          attempts?: number
          created_at?: string
          created_by?: string | null
          dedupe_key?: string
          id?: string
          kind?: Database["public"]["Enums"]["whatsapp_outbox_kind"]
          last_error?: string | null
          next_attempt_at?: string
          params?: NonNullable<Json>
          parent_id?: string | null
          phone_raw?: string | null
          provider_msg_id?: string | null
          report_month?: string | null
          report_scope?: string | null
          sent_at?: string | null
          status?: Database["public"]["Enums"]["whatsapp_outbox_status"]
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_outbox_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "whatsapp_outbox_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "whatsapp_outbox_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      fee_charge_balances: {
        Row: {
          amount: number | null
          charge_id: string | null
          discount: number | null
          due: number | null
          due_date: string | null
          head_id: string | null
          month: number | null
          note: string | null
          outstanding: number | null
          paid: number | null
          status: string | null
          student_id: string | null
          year: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "fee_charges_head_id_fkey"
            columns: ["head_id"]
            isOneToOne: false
            referencedRelation: "fee_heads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fee_charges_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      fee_voucher_status: {
        Row: {
          due: number | null
          due_date: string | null
          generated_amount: number | null
          generated_at: string | null
          id: string | null
          month: number | null
          outstanding: number | null
          paid: number | null
          status: string | null
          student_id: string | null
          voucher_no: number | null
          year: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "fee_vouchers_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      allocate_roll_number: {
        Args: { p_grade: string; p_section: string; p_year: number }
        Returns: number
      }
      attendance_class_day: {
        Args: { p_date: string }
        Returns: {
          grade_level: string
          n: number
          section: string
          status: Database["public"]["Enums"]["attendance_status"]
        }[]
      }
      attendance_class_term: {
        Args: { p_grade: string; p_section: string }
        Returns: {
          absent: number
          late: number
          present: number
          student_id: string
          total: number
        }[]
      }
      attendance_day_stats: {
        Args: { p_dates: string[] }
        Returns: {
          absent: number
          class_date: string
          late: number
          present: number
        }[]
      }
      attendance_grade_rates: {
        Args: Record<PropertyKey, never>
        Returns: {
          attended: number
          grade_level: string
          total: number
        }[]
      }
      attendance_student_stats: {
        Args: Record<PropertyKey, never>
        Returns: {
          present: number
          student_id: string
          total: number
        }[]
      }
      attendance_weekly_rates: {
        Args: { p_today: string }
        Returns: {
          attended: number
          bucket: number
          total: number
        }[]
      }
      bulk_upsert_marks: {
        Args: { p_rows: Json }
        Returns: {
          changed: Json
          inserted: number
          updated: number
        }[]
      }
      current_role: {
        Args: Record<PropertyKey, never>
        Returns: Database["public"]["Enums"]["user_role"]
      }
      delete_marks_upload: {
        Args: {
          p_exam_date: string
          p_exam_type: Database["public"]["Enums"]["exam_type"]
          p_subject: string
        }
        Returns: number
      }
      enrol_student: {
        Args: {
          p_address?: string
          p_full_name: string
          p_gr_number?: string
          p_grade_level: string
          p_guardian_profession?: string
          p_is_late_enrollment: boolean
          p_last_qualification?: string
          p_parent_id: string
          p_previous_school?: string
          p_program: string
          p_registration_fee?: number
          p_section: string
          p_stream?: string
          p_tuition_fee?: number
        }
        Returns: {
          academic_year: number
          address: string | null
          card_group: string | null
          created_at: string
          deleted_at: string | null
          enrollment_date: string
          fee_category: string
          full_name: string
          gr_number: string | null
          grade_level: string
          guardian_profession: string | null
          id: string
          is_late_enrollment: boolean
          last_qualification: string | null
          list_sort: string | null
          monthly_discount: number
          photo_path: string | null
          photo_updated_at: string | null
          photo_updated_by: string | null
          previous_school: string | null
          program: string
          registration_fee: number | null
          registration_number: string
          roll_number: string
          roll_sort: string | null
          section: string
          status: Database["public"]["Enums"]["student_status"]
          stream: string | null
          tuition_fee: number | null
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "students"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      expense_breakdown: {
        Args: { p_from: string; p_head: string; p_to: string }
        Returns: {
          kind: string
          label: string
          n: number
          total: number
        }[]
      }
      fee_generate_monthly_charges: {
        Args: { p_due: string; p_month: number; p_year: number }
        Returns: number
      }
      fee_generate_vouchers: {
        Args: {
          p_due: string
          p_month: number
          p_student_ids: string[]
          p_year: number
        }
        Returns: number
      }
      fee_overview: {
        Args: { p_from: string; p_to: string }
        Returns: {
          collected: number
          outstanding: number
          receipt_count: number
        }[]
      }
      fee_sync_monthly_status: {
        Args: { p_charge: string }
        Returns: undefined
      }
      finance_by_period: {
        Args: { p_from: string; p_to: string; p_unit: string }
        Returns: {
          expenses: number
          income: number
          period: string
        }[]
      }
      finance_totals: {
        Args: { p_from: string; p_to: string }
        Returns: {
          expense_count: number
          expenses: number
          income: number
          net: number
          outstanding: number
          receipt_count: number
        }[]
      }
      marks_class_stats: {
        Args: Record<PropertyKey, never>
        Returns: {
          avg_pct: number
          entries: number
          grade_level: string
          graded: number
          section: string
        }[]
      }
      marks_existing: {
        Args: {
          p_date: string
          p_exam_type: Database["public"]["Enums"]["exam_type"]
          p_grade: string
          p_section: string
          p_subject: string
        }
        Returns: {
          max_score: number
          score: number
          student_id: string
        }[]
      }
      marks_student_averages: {
        Args: Record<PropertyKey, never>
        Returns: {
          avg_pct: number
          entry_count: number
          student_id: string
        }[]
      }
      marks_subject_stats: {
        Args: Record<PropertyKey, never>
        Returns: {
          avg_pct: number
          entries: number
          subject: string
        }[]
      }
      marks_upload_groups: {
        Args: Record<PropertyKey, never>
        Returns: {
          exam_date: string
          exam_type: Database["public"]["Enums"]["exam_type"]
          last_recorded: string
          marks_count: number
          students_count: number
          subject: string
        }[]
      }
      natural_sort_key: { Args: { t: string }; Returns: string }
      ptm_taken_slots: { Args: { p_meeting: string }; Returns: string[] }
      rename_subject: {
        Args: { p_id: string; p_name: string }
        Returns: undefined
      }
      tests_mark_counts: {
        Args: Record<PropertyKey, never>
        Returns: {
          entries: number
          test_id: string
        }[]
      }
    }
    Enums: {
      attendance_status: "present" | "absent" | "late" | "leave"
      complaint_status: "pending" | "in_progress" | "resolved"
      enquiry_status:
        | "unread"
        | "contacted"
        | "awaiting_visit"
        | "enrolled"
        | "declined"
      exam_type: "monthly" | "half_yearly" | "final" | "custom"
      fee_method: "cash" | "bank_transfer" | "cheque" | "online" | "other"
      fee_status: "paid" | "unpaid"
      notice_audience: "All" | "Students" | "Parents" | "Staff"
      notice_category: "Academic" | "Event" | "Holiday" | "Admissions"
      notification_channel: "whatsapp" | "sms"
      notification_status: "sent" | "failed"
      student_status: "active" | "inactive"
      subject_type: "compulsory" | "elected"
      user_role:
        | "super_admin"
        | "admissions_admin"
        | "attendance_admin"
        | "marks_admin"
        | "student"
        | "parent"
      weekday:
        | "monday"
        | "tuesday"
        | "wednesday"
        | "thursday"
        | "friday"
        | "saturday"
      whatsapp_outbox_kind: "absence" | "report"
      whatsapp_outbox_status:
        | "queued"
        | "sending"
        | "sent"
        | "failed"
        | "skipped"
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
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      attendance_status: ["present", "absent", "late", "leave"],
      complaint_status: ["pending", "in_progress", "resolved"],
      enquiry_status: [
        "unread",
        "contacted",
        "awaiting_visit",
        "enrolled",
        "declined",
      ],
      exam_type: ["monthly", "half_yearly", "final", "custom"],
      fee_method: ["cash", "bank_transfer", "cheque", "online", "other"],
      fee_status: ["paid", "unpaid"],
      notice_audience: ["All", "Students", "Parents", "Staff"],
      notice_category: ["Academic", "Event", "Holiday", "Admissions"],
      notification_channel: ["whatsapp", "sms"],
      notification_status: ["sent", "failed"],
      student_status: ["active", "inactive"],
      subject_type: ["compulsory", "elected"],
      user_role: [
        "super_admin",
        "admissions_admin",
        "attendance_admin",
        "marks_admin",
        "student",
        "parent",
      ],
      weekday: [
        "monday",
        "tuesday",
        "wednesday",
        "thursday",
        "friday",
        "saturday",
      ],
      whatsapp_outbox_kind: ["absence", "report"],
      whatsapp_outbox_status: [
        "queued",
        "sending",
        "sent",
        "failed",
        "skipped",
      ],
    },
  },
} as const
