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
      tenants: {
        Row: {
          id: string;
          name: string;
          name_ar: string | null;
          logo_url: string | null;
          settings: Json | null;
          subscription_plan: string;
          created_at: string;
          updated_at: string;
        };
        Insert: Omit<Database["public"]["Tables"]["tenants"]["Row"], "id" | "created_at" | "updated_at">;
        Update: Partial<Database["public"]["Tables"]["tenants"]["Insert"]>;
      };
      profiles: {
        Row: {
          id: string;
          tenant_id: string;
          email: string;
          full_name_en: string;
          full_name_ar: string | null;
          role: string;
          permissions: string[];
          avatar_url: string | null;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: Omit<Database["public"]["Tables"]["profiles"]["Row"], "id" | "created_at" | "updated_at">;
        Update: Partial<Database["public"]["Tables"]["profiles"]["Insert"]>;
      };
      cases: {
        Row: {
          id: string;
          tenant_id: string;
          file_number: string;
          case_uid: string | null;
          subject: string;
          case_type_id: string | null;
          court_id: string | null;
          status: string;
          filing_date: string | null;
          financial_claim: number | null;
          contract_no: string | null;
          unit_id: string | null;
          building_id: string | null;
          notes: string | null;
          created_by: string;
          created_at: string;
          updated_at: string;
        };
        Insert: Omit<Database["public"]["Tables"]["cases"]["Row"], "id" | "created_at" | "updated_at">;
        Update: Partial<Database["public"]["Tables"]["cases"]["Insert"]>;
      };
      case_parties: {
        Row: {
          id: string;
          case_id: string;
          party_type: "client" | "opponent";
          party_id: string;
          capacity: string | null;
          created_at: string;
        };
        Insert: Omit<Database["public"]["Tables"]["case_parties"]["Row"], "id" | "created_at">;
        Update: Partial<Database["public"]["Tables"]["case_parties"]["Insert"]>;
      };
      case_stages: {
        Row: {
          id: string;
          case_id: string;
          stage_name: string;
          stage_name_ar: string | null;
          status: string;
          notes: string | null;
          created_at: string;
        };
        Insert: Omit<Database["public"]["Tables"]["case_stages"]["Row"], "id" | "created_at">;
        Update: Partial<Database["public"]["Tables"]["case_stages"]["Insert"]>;
      };
      case_teams: {
        Row: {
          id: string;
          case_id: string;
          user_id: string;
          role: string;
          assigned_at: string;
        };
        Insert: Omit<Database["public"]["Tables"]["case_teams"]["Row"], "id" | "assigned_at">;
        Update: Partial<Database["public"]["Tables"]["case_teams"]["Insert"]>;
      };
      clients: {
        Row: {
          id: string;
          tenant_id: string;
          name_en: string;
          name_ar: string | null;
          contact_person: string | null;
          phone: string | null;
          email: string | null;
          address: string | null;
          portal_user_id: string | null;
          notes: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: Omit<Database["public"]["Tables"]["clients"]["Row"], "id" | "created_at" | "updated_at">;
        Update: Partial<Database["public"]["Tables"]["clients"]["Insert"]>;
      };
      opponents: {
        Row: {
          id: string;
          tenant_id: string;
          name_en: string;
          name_ar: string | null;
          lawyer_name: string | null;
          lawyer_phone: string | null;
          notes: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: Omit<Database["public"]["Tables"]["opponents"]["Row"], "id" | "created_at" | "updated_at">;
        Update: Partial<Database["public"]["Tables"]["opponents"]["Insert"]>;
      };
      experts: {
        Row: {
          id: string;
          tenant_id: string;
          name_en: string;
          name_ar: string | null;
          specialization: string | null;
          phone: string | null;
          email: string | null;
          notes: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: Omit<Database["public"]["Tables"]["experts"]["Row"], "id" | "created_at" | "updated_at">;
        Update: Partial<Database["public"]["Tables"]["experts"]["Insert"]>;
      };
      hearings: {
        Row: {
          id: string;
          tenant_id: string;
          case_id: string;
          hearing_date: string;
          hall: string | null;
          hearing_type_id: string | null;
          decision: string | null;
          needs: string | null;
          assigned_lawyer_id: string | null;
          notes: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: Omit<Database["public"]["Tables"]["hearings"]["Row"], "id" | "created_at" | "updated_at">;
        Update: Partial<Database["public"]["Tables"]["hearings"]["Insert"]>;
      };
      tasks: {
        Row: {
          id: string;
          tenant_id: string;
          case_id: string | null;
          hearing_id: string | null;
          subject: string;
          task_type: string | null;
          status: string;
          assignee_id: string;
          start_date: string | null;
          due_date: string | null;
          completion_date: string | null;
          hours_logged: number;
          notes: string | null;
          created_by: string;
          created_at: string;
          updated_at: string;
        };
        Insert: Omit<Database["public"]["Tables"]["tasks"]["Row"], "id" | "created_at" | "updated_at">;
        Update: Partial<Database["public"]["Tables"]["tasks"]["Insert"]>;
      };
      documents: {
        Row: {
          id: string;
          tenant_id: string;
          case_id: string | null;
          hearing_id: string | null;
          name: string;
          file_type: string;
          storage_path: string;
          version: number;
          uploaded_by: string;
          created_at: string;
        };
        Insert: Omit<Database["public"]["Tables"]["documents"]["Row"], "id" | "created_at">;
        Update: Partial<Database["public"]["Tables"]["documents"]["Insert"]>;
      };
      invoices: {
        Row: {
          id: string;
          tenant_id: string;
          case_id: string;
          invoice_number: string;
          amount: number;
          status: string;
          due_date: string | null;
          paid_date: string | null;
          notes: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: Omit<Database["public"]["Tables"]["invoices"]["Row"], "id" | "created_at" | "updated_at">;
        Update: Partial<Database["public"]["Tables"]["invoices"]["Insert"]>;
      };
      payments: {
        Row: {
          id: string;
          tenant_id: string;
          invoice_id: string;
          amount: number;
          payment_method: string | null;
          payment_date: string;
          reference: string | null;
          created_at: string;
        };
        Insert: Omit<Database["public"]["Tables"]["payments"]["Row"], "id" | "created_at">;
        Update: Partial<Database["public"]["Tables"]["payments"]["Insert"]>;
      };
      buildings: {
        Row: {
          id: string;
          tenant_id: string;
          name: string;
          building_no: string;
          emirate: string | null;
          address: string | null;
          notes: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: Omit<Database["public"]["Tables"]["buildings"]["Row"], "id" | "created_at" | "updated_at">;
        Update: Partial<Database["public"]["Tables"]["buildings"]["Insert"]>;
      };
      units: {
        Row: {
          id: string;
          tenant_id: string;
          building_id: string;
          unit_no: string;
          unit_type: string | null;
          status: string | null;
          owner: string | null;
          notes: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: Omit<Database["public"]["Tables"]["units"]["Row"], "id" | "created_at" | "updated_at">;
        Update: Partial<Database["public"]["Tables"]["units"]["Insert"]>;
      };
      notifications: {
        Row: {
          id: string;
          tenant_id: string;
          user_id: string;
          type: string;
          title: string;
          body: string | null;
          is_read: boolean;
          case_id: string | null;
          created_at: string;
        };
        Insert: Omit<Database["public"]["Tables"]["notifications"]["Row"], "id" | "created_at">;
        Update: Partial<Database["public"]["Tables"]["notifications"]["Insert"]>;
      };
      lookup_codes: {
        Row: {
          id: string;
          tenant_id: string | null;
          category: string;
          code: string;
          name_en: string;
          name_ar: string | null;
          parent_id: string | null;
          sort_order: number;
          is_active: boolean;
          created_at: string;
        };
        Insert: Omit<Database["public"]["Tables"]["lookup_codes"]["Row"], "id" | "created_at">;
        Update: Partial<Database["public"]["Tables"]["lookup_codes"]["Insert"]>;
      };
      audit_log: {
        Row: {
          id: string;
          tenant_id: string;
          user_id: string;
          action: string;
          entity_type: string;
          entity_id: string;
          old_values: Json | null;
          new_values: Json | null;
          created_at: string;
        };
        Insert: Omit<Database["public"]["Tables"]["audit_log"]["Row"], "id" | "created_at">;
        Update: Partial<Database["public"]["Tables"]["audit_log"]["Insert"]>;
      };
    };
  };
}
