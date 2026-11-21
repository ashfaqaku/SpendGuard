export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export interface Database {
  public: {
    Tables: {
      companies: {
        Row: {
          id: string;
          name: string;
          slug: string;
          logo_url: string | null;
          settings: Json;
          stripe_customer_id: string | null;
          stripe_subscription_id: string | null;
          subscription_status: string;
          subscription_plan: string;
          trial_ends_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          slug: string;
          logo_url?: string | null;
          settings?: Json;
          stripe_customer_id?: string | null;
          stripe_subscription_id?: string | null;
          subscription_status?: string;
          subscription_plan?: string;
          trial_ends_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          slug?: string;
          logo_url?: string | null;
          settings?: Json;
          stripe_customer_id?: string | null;
          stripe_subscription_id?: string | null;
          subscription_status?: string;
          subscription_plan?: string;
          trial_ends_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      users: {
        Row: {
          id: string;
          company_id: string | null;
          email: string;
          full_name: string | null;
          avatar_url: string | null;
          role: string;
          is_active: boolean;
          last_login_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          company_id?: string | null;
          email: string;
          full_name?: string | null;
          avatar_url?: string | null;
          role?: string;
          is_active?: boolean;
          last_login_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          company_id?: string | null;
          email?: string;
          full_name?: string | null;
          avatar_url?: string | null;
          role?: string;
          is_active?: boolean;
          last_login_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "users_company_id_fkey";
            columns: ["company_id"];
            isOneToOne: false;
            referencedRelation: "companies";
            referencedColumns: ["id"];
          },
        ];
      };
      subscriptions: {
        Row: {
          id: string;
          company_id: string;
          name: string;
          amount: number;
          currency: string;
          billing_cycle: "monthly" | "yearly";
          renewal_date: string;
          category: string | null;
          notes: string | null;
          website_url: string | null;
          logo_url: string | null;
          is_active: boolean;
          waste_status: "active" | "low_usage" | "unused";
          last_used_at: string | null;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          company_id: string;
          name: string;
          amount: number;
          currency?: string;
          billing_cycle: "monthly" | "yearly";
          renewal_date: string;
          category?: string | null;
          notes?: string | null;
          website_url?: string | null;
          logo_url?: string | null;
          is_active?: boolean;
          waste_status?: "active" | "low_usage" | "unused";
          last_used_at?: string | null;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          company_id?: string;
          name?: string;
          amount?: number;
          currency?: string;
          billing_cycle?: "monthly" | "yearly";
          renewal_date?: string;
          category?: string | null;
          notes?: string | null;
          website_url?: string | null;
          logo_url?: string | null;
          is_active?: boolean;
          waste_status?: "active" | "low_usage" | "unused";
          last_used_at?: string | null;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "subscriptions_company_id_fkey";
            columns: ["company_id"];
            isOneToOne: false;
            referencedRelation: "companies";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "subscriptions_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      team_members: {
        Row: {
          id: string;
          company_id: string;
          user_id: string | null;
          email: string;
          role: "admin" | "member";
          invited_by: string | null;
          invited_at: string;
          accepted_at: string | null;
          status: "pending" | "accepted" | "declined";
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          company_id: string;
          user_id?: string | null;
          email: string;
          role?: "admin" | "member";
          invited_by?: string | null;
          invited_at?: string;
          accepted_at?: string | null;
          status?: "pending" | "accepted" | "declined";
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          company_id?: string;
          user_id?: string | null;
          email?: string;
          role?: "admin" | "member";
          invited_by?: string | null;
          invited_at?: string;
          accepted_at?: string | null;
          status?: "pending" | "accepted" | "declined";
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "team_members_company_id_fkey";
            columns: ["company_id"];
            isOneToOne: false;
            referencedRelation: "companies";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "team_members_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "team_members_invited_by_fkey";
            columns: ["invited_by"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      invitations: {
        Row: {
          id: string;
          company_id: string;
          email: string;
          role: "admin" | "member";
          invited_by: string | null;
          token: string;
          expires_at: string;
          accepted_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          company_id: string;
          email: string;
          role?: "admin" | "member";
          invited_by?: string | null;
          token?: string;
          expires_at?: string;
          accepted_at?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          company_id?: string;
          email?: string;
          role?: "admin" | "member";
          invited_by?: string | null;
          token?: string;
          expires_at?: string;
          accepted_at?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "invitations_company_id_fkey";
            columns: ["company_id"];
            isOneToOne: false;
            referencedRelation: "companies";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "invitations_invited_by_fkey";
            columns: ["invited_by"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      invoice_uploads: {
        Row: {
          id: string;
          company_id: string;
          uploaded_by: string | null;
          file_name: string;
          file_url: string;
          file_type: string;
          file_size: number | null;
          extracted_data: Json | null;
          extraction_status: "pending" | "processing" | "completed" | "failed";
          error_message: string | null;
          created_subscription_id: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          company_id: string;
          uploaded_by?: string | null;
          file_name: string;
          file_url: string;
          file_type: string;
          file_size?: number | null;
          extracted_data?: Json | null;
          extraction_status?: "pending" | "processing" | "completed" | "failed";
          error_message?: string | null;
          created_subscription_id?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          company_id?: string;
          uploaded_by?: string | null;
          file_name?: string;
          file_url?: string;
          file_type?: string;
          file_size?: number | null;
          extracted_data?: Json | null;
          extraction_status?: "pending" | "processing" | "completed" | "failed";
          error_message?: string | null;
          created_subscription_id?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "invoice_uploads_company_id_fkey";
            columns: ["company_id"];
            isOneToOne: false;
            referencedRelation: "companies";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "invoice_uploads_uploaded_by_fkey";
            columns: ["uploaded_by"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "invoice_uploads_created_subscription_id_fkey";
            columns: ["created_subscription_id"];
            isOneToOne: false;
            referencedRelation: "subscriptions";
            referencedColumns: ["id"];
          },
        ];
      };
      renewal_alerts: {
        Row: {
          id: string;
          company_id: string;
          subscription_id: string;
          alert_type: "7_days" | "1_day" | "today" | "overdue";
          sent_at: string;
          email_sent: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          company_id: string;
          subscription_id: string;
          alert_type: "7_days" | "1_day" | "today" | "overdue";
          sent_at?: string;
          email_sent?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          company_id?: string;
          subscription_id?: string;
          alert_type?: "7_days" | "1_day" | "today" | "overdue";
          sent_at?: string;
          email_sent?: boolean;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "renewal_alerts_company_id_fkey";
            columns: ["company_id"];
            isOneToOne: false;
            referencedRelation: "companies";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "renewal_alerts_subscription_id_fkey";
            columns: ["subscription_id"];
            isOneToOne: false;
            referencedRelation: "subscriptions";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      company_monthly_spend: {
        Row: {
          company_id: string;
          total_monthly_spend: number;
          active_tools_count: number;
          wasted_tools_count: number;
          estimated_monthly_waste: number;
        };
        Relationships: [];
      };
      upcoming_renewals: {
        Row: {
          id: string;
          company_id: string;
          name: string;
          amount: number;
          currency: string;
          billing_cycle: "monthly" | "yearly";
          renewal_date: string;
          category: string | null;
          logo_url: string | null;
          alert_level: "overdue" | "today" | "7_days" | "30_days";
        };
        Relationships: [];
      };
    };
    Functions: {
      get_user_company_id: {
        Args: Record<PropertyKey, never>;
        Returns: string;
      };
      update_updated_at_column: {
        Args: Record<PropertyKey, never>;
        Returns: unknown;
      };
    };
    Enums: {
      billing_cycle: "monthly" | "yearly";
      waste_status: "active" | "low_usage" | "unused";
      team_role: "admin" | "member";
      invitation_status: "pending" | "accepted" | "declined";
      extraction_status: "pending" | "processing" | "completed" | "failed";
      alert_type: "7_days" | "1_day" | "today" | "overdue";
      subscription_status: "trial" | "active" | "past_due" | "canceled";
      subscription_plan: "starter" | "growth" | "agency";
      user_role: "owner" | "admin" | "member";
    };
    CompositeTypes: {};
  };
}