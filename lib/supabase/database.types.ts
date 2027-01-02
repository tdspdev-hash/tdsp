/**
 * Database types for the live TDSP Supabase project, public schema.
 *
 * Derived from the live schema (migrations 0001_identity and 0004_projects, verified 20 Nov 2026)
 * and written in the shape of `supabase gen types typescript`. Regenerate or
 * update this file after every migration; never edit it to disagree with the
 * database. The `private` schema is intentionally absent (not exposed to the API).
 */
export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  public: {
    Tables: {
      audit_log: {
        Row: {
          action: string;
          actor_id: string | null;
          created_at: string;
          details: Json;
          entity_id: string | null;
          entity_type: string;
          id: number;
        };
        // No client write path exists (no INSERT grant); typed for completeness.
        Insert: {
          action: string;
          actor_id?: string | null;
          created_at?: string;
          details?: Json;
          entity_id?: string | null;
          entity_type: string;
          id?: never;
        };
        Update: {
          action?: string;
          actor_id?: string | null;
          created_at?: string;
          details?: Json;
          entity_id?: string | null;
          entity_type?: string;
          id?: never;
        };
        Relationships: [];
      };
      profiles: {
        Row: {
          avatar_path: string | null;
          // Migration 0019. Read-only for clients (no column UPDATE grant); written by consume_email_code only.
          email_verified_at: string | null;
          consent_accepted_at: string | null;
          created_at: string;
          district: string | null;
          full_name: string;
          gender: string | null;
          id: string;
          occupation: string | null;
          participation_areas: string[];
          phone: string | null;
          region: string | null;
          updated_at: string;
          village: string | null;
          ward: string | null;
        };
        // Rows are created only by the sign-up trigger; clients have no INSERT grant.
        Insert: {
          avatar_path?: string | null;
          email_verified_at?: string | null;
          consent_accepted_at?: string | null;
          created_at?: string;
          district?: string | null;
          full_name: string;
          gender?: string | null;
          id: string;
          occupation?: string | null;
          participation_areas?: string[];
          phone?: string | null;
          region?: string | null;
          updated_at?: string;
          village?: string | null;
          ward?: string | null;
        };
        // Clients may update only these descriptive columns and avatar_path (column-level grant).
        Update: {
          avatar_path?: string | null;
          district?: string | null;
          full_name?: string;
          gender?: string | null;
          occupation?: string | null;
          participation_areas?: string[];
          phone?: string | null;
          region?: string | null;
          village?: string | null;
          ward?: string | null;
        };
        Relationships: [];
      };
      // memberships and membership_applications: from migration 0002, PREPARED, NOT APPLIED.
      // Only the columns the app reads. No client write path exists.
      membership_applications: {
        Row: {
          applicant_type: "farmer" | "livestock_keeper" | "fisher" | "entrepreneur" | "group" | "ngo" | "company_institution" | "other";
          auth_method: "email" | "phone";
          created_at: string;
          email: string | null;
          full_name: string;
          id: string;
          reference: string;
          requested_category: "kawaida" | "hai" | "premium" | null;
          review_note: string | null;
          reviewed_at: string | null;
          status: "submitted" | "needs_correction" | "approved" | "rejected";
          user_id: string;
        };
        Insert: Record<string, never>;
        Update: Record<string, never>;
        Relationships: [];
      };
      memberships: {
        Row: {
          application_id: string;
          approved_at: string;
          member_number: string;
          status: "active" | "suspended" | "ended";
          user_id: string;
        };
        Insert: Record<string, never>;
        Update: Record<string, never>;
        Relationships: [];
      };
      project_admin: {
        Row: {
          created_at: string;
          created_by: string | null;
          internal_note: string | null;
          owner_id: string | null;
          project_id: string;
          updated_at: string;
        };
        // Staff-only. Clients may write only owner_id and internal_note (column grants).
        Insert: {
          created_at?: string;
          created_by?: string | null;
          internal_note?: string | null;
          owner_id?: string | null;
          project_id: string;
          updated_at?: string;
        };
        Update: {
          internal_note?: string | null;
          owner_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "project_admin_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: true;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
        ];
      };
      project_documents: {
        Row: {
          created_at: string;
          created_by: string | null;
          id: string;
          project_id: string;
          storage_path: string;
          title_en: string;
          title_sw: string;
          visibility: "public" | "staff";
        };
        Insert: {
          project_id: string;
          storage_path: string;
          title_en: string;
          title_sw: string;
          visibility?: "public" | "staff";
        };
        Update: {
          storage_path?: string;
          title_en?: string;
          title_sw?: string;
          visibility?: "public" | "staff";
        };
        Relationships: [
          {
            foreignKeyName: "project_documents_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
        ];
      };
      projects: {
        Row: {
          category: string | null;
          cover_image_path: string | null;
          created_at: string;
          description_en: string;
          description_sw: string;
          end_date: string | null;
          /** Release 1 project funding (0027). Set only through staff_set_project_funding(); no client write grant. */
          funding_deadline: string | null;
          funding_state: "active" | "paused" | "closed";
          funding_target_tzs: number | null;
          /** 0028: NULL = the "how the funds were used" statement is not public. Set only through staff_publish_project_fund_use(). */
          fund_use_published_at: string | null;
          fund_use_published_by: string | null;
          id: string;
          is_sample: boolean;
          location: string | null;
          objectives_en: string | null;
          objectives_sw: string | null;
          period_label: string | null;
          project_number: number;
          publication_status: "draft" | "published" | "archived";
          published_at: string | null;
          slug: string;
          start_date: string | null;
          status: "planned" | "ongoing" | "completed" | "cancelled";
          summary_en: string;
          summary_sw: string;
          target_group_en: string | null;
          target_group_sw: string | null;
          title_en: string;
          title_sw: string;
          updated_at: string;
        };
        // id, project_number, created_at and updated_at are set by the database.
        Insert: {
          category?: string | null;
          cover_image_path?: string | null;
          description_en: string;
          description_sw: string;
          end_date?: string | null;
          is_sample?: boolean;
          location?: string | null;
          objectives_en?: string | null;
          objectives_sw?: string | null;
          period_label?: string | null;
          publication_status?: "draft" | "published" | "archived";
          published_at?: string | null;
          slug: string;
          start_date?: string | null;
          status?: "planned" | "ongoing" | "completed" | "cancelled";
          summary_en: string;
          summary_sw: string;
          target_group_en?: string | null;
          target_group_sw?: string | null;
          title_en: string;
          title_sw: string;
        };
        Update: {
          category?: string | null;
          cover_image_path?: string | null;
          description_en?: string;
          description_sw?: string;
          end_date?: string | null;
          is_sample?: boolean;
          location?: string | null;
          objectives_en?: string | null;
          objectives_sw?: string | null;
          period_label?: string | null;
          publication_status?: "draft" | "published" | "archived";
          published_at?: string | null;
          slug?: string;
          start_date?: string | null;
          status?: "planned" | "ongoing" | "completed" | "cancelled";
          summary_en?: string;
          summary_sw?: string;
          target_group_en?: string | null;
          target_group_sw?: string | null;
          title_en?: string;
          title_sw?: string;
        };
        Relationships: [];
      };
      // Project funding (migration 0027): readable only by staff holding funding.manage or funding.verify; every write goes through a function.
      project_contributions: {
        Row: { id: string; project_id: string; donor_id: string | null; donor_display_name: string; show_publicly: boolean; status: "recorded" | "cancelled"; created_by: string; created_at: string; updated_at: string };
        Insert: never;
        Update: never;
        Relationships: [{ foreignKeyName: "project_contributions_project_id_fkey"; columns: ["project_id"]; isOneToOne: false; referencedRelation: "projects"; referencedColumns: ["id"] }];
      };
      project_contribution_payments: {
        Row: { id: string; contribution_id: string; amount_tzs: number; payment_channel: "bank" | "mobile_money" | "in_person" | "other"; payment_reference: string | null; received_on: string; evidence_path: string | null; verification_status: "pending_verification" | "verified" | "rejected" | "reversed"; recorded_by: string; verified_by: string | null; verified_at: string | null; verification_note: string | null; created_at: string; updated_at: string };
        Insert: never;
        Update: never;
        Relationships: [{ foreignKeyName: "project_contribution_payments_contribution_id_fkey"; columns: ["contribution_id"]; isOneToOne: false; referencedRelation: "project_contributions"; referencedColumns: ["id"] }];
      };
      project_contribution_payment_history: {
        Row: { id: number; payment_id: string; from_status: string | null; to_status: string; changed_by: string | null; note: string | null; created_at: string };
        Insert: never;
        Update: never;
        Relationships: [{ foreignKeyName: "project_contribution_payment_history_payment_id_fkey"; columns: ["payment_id"]; isOneToOne: false; referencedRelation: "project_contribution_payments"; referencedColumns: ["id"] }];
      };
      // Fund use (migration 0028): readable only by staff holding a funding permission; every write goes through a function.
      project_fund_uses: {
        Row: { id: string; project_id: string; description_sw: string; description_en: string; amount_tzs: number; sort_order: number; created_by: string; created_at: string; updated_at: string };
        Insert: never;
        Update: never;
        Relationships: [{ foreignKeyName: "project_fund_uses_project_id_fkey"; columns: ["project_id"]; isOneToOne: false; referencedRelation: "projects"; referencedColumns: ["id"] }];
      };
      // Reference lists (migration 0011): public, read-only for clients, empty until TDSP supplies the approved data.
      ref_regions: {
        Row: { id: number; name: string; created_at: string };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      ref_districts: {
        Row: { id: number; region_id: number; name: string; created_at: string };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      document_categories: {
        Row: { key: string; name_sw: string; name_en: string; sort: number; active: boolean };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      provider_categories: {
        Row: { key: string; name_sw: string; name_en: string; sort: number; active: boolean };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      value_chains: {
        Row: { key: string; name_sw: string; name_en: string; sort: number; active: boolean };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      user_roles: {
        Row: {
          granted_at: string;
          granted_by: string | null;
          role: Database["public"]["Enums"]["app_role"];
          user_id: string;
        };
        // Read-only for clients (no write grants).
        Insert: {
          granted_at?: string;
          granted_by?: string | null;
          role: Database["public"]["Enums"]["app_role"];
          user_id: string;
        };
        Update: {
          granted_at?: string;
          granted_by?: string | null;
          role?: Database["public"]["Enums"]["app_role"];
          user_id?: string;
        };
        Relationships: [];
      };
    };
    Views: { [_ in never]: never };
    Functions: {
      // From migration 0014: buyer requirements and TDSP's matching.
      submit_buyer_requirement: { Args: { p_product: string; p_value_chain: string | null; p_quantity_note: string | null; p_region: number | null; p_district: number | null; p_needed_by: string | null }; Returns: string };
      get_my_buyer_requirements: { Args: Record<string, never>; Returns: { id: string; product: string; quantity_note: string | null; needed_by: string | null; status: string; created_at: string }[] };
      withdraw_my_buyer_requirement: { Args: { p_id: string }; Returns: undefined };
      staff_list_buyer_requirements: { Args: { p_status?: string; p_limit?: number; p_offset?: number }; Returns: unknown };
      staff_create_match: { Args: { p_listing: string; p_requirement: string; p_note?: string }; Returns: string };
      // From migrations 0013/0014: staff review of listings and the provider directory.
      staff_list_market_listings: { Args: { p_status?: string; p_limit?: number; p_offset?: number }; Returns: unknown };
      staff_review_market_listing: { Args: { p_id: string; p_decision: string; p_note?: string }; Returns: undefined };
      staff_list_providers: { Args: { p_verification?: string; p_limit?: number; p_offset?: number }; Returns: unknown };
      staff_upsert_provider: { Args: { p_id: string | null; p_name: string; p_category: string; p_desc_sw: string; p_desc_en: string; p_region: number | null; p_district: number | null; p_phone: string | null; p_email: string | null; p_contact_public: boolean }; Returns: string };
      staff_set_provider_status: { Args: { p_id: string; p_verification: string; p_publication: string; p_note?: string }; Returns: undefined };
      // From migration 0013: published providers (anonymous callers allowed).
      get_published_providers: { Args: { p_category?: string; p_region?: number; p_limit?: number; p_offset?: number }; Returns: { id: string; name: string; category_key: string; description_sw: string | null; description_en: string | null; region_id: number | null; district_id: number | null; contact_phone: string | null; contact_email: string | null; verification_status: string }[] };
      // From migration 0014: member marketplace (active members only).
      get_approved_market_listings: { Args: { p_limit?: number; p_offset?: number }; Returns: { id: string; produce: string; value_chain_key: string | null; quantity_note: string | null; region_id: number | null; district_id: number | null; available_from: string | null; available_until: string | null; created_at: string }[] };
      get_my_market_listings: { Args: Record<string, never>; Returns: { id: string; produce: string; quantity_note: string | null; available_from: string | null; available_until: string | null; status: string; review_note: string | null; created_at: string }[] };
      submit_market_listing: { Args: { p_produce: string; p_value_chain: string | null; p_quantity_note: string | null; p_region: number | null; p_district: number | null; p_from: string | null; p_until: string | null }; Returns: string };
      withdraw_my_market_listing: { Args: { p_id: string }; Returns: undefined };
      // From migration 0021 (DEV only): agents (Wakala).
      get_my_agent_state: { Args: Record<string, never>; Returns: unknown };
      agent_list_clients: {
        Args: Record<string, never>;
        Returns: { client_id: string; full_name: string; phone: string | null; registered_at: string; application_reference: string | null; application_status: string | null; member_number: string | null; member_status: string | null }[];
      };
      agent_client_overview: { Args: { p_client: string }; Returns: unknown };
      agent_owns_client: { Args: { p_client: string }; Returns: boolean };
      agent_update_client_profile: { Args: { p_client: string; p_full_name: string; p_gender: string; p_region: string; p_district: string; p_ward: string; p_village: string; p_occupation: string }; Returns: undefined };
      agent_submit_application: { Args: { p_client: string; p_applicant_type: string; p_applicant_type_other: string | null; p_occupation: string | null; p_is_adult: boolean }; Returns: string };
      agent_submit_service_request: { Args: { p_client: string; p_service_type: string; p_subject: string; p_description: string | null }; Returns: { id: string; reference: string }[] };
      admin_list_agents: {
        Args: Record<string, never>;
        Returns: { user_id: string; full_name: string | null; phone: string | null; status: "active" | "suspended" | "ended"; appointed_at: string; people: number; people_limit: number }[];
      };
      admin_list_agent_clients: { Args: { p_agent: string }; Returns: { client_id: string; full_name: string; phone: string | null; registered_at: string; application_status: string | null }[] };
      admin_appoint_agent: { Args: { p_email: string }; Returns: string };
      admin_set_agent_status: { Args: { p_agent: string; p_status: string; p_reason: string }; Returns: undefined };
      admin_reassign_client: { Args: { p_client: string; p_new_agent: string | null; p_reason: string }; Returns: undefined };
      // From migration 0002 (PREPARED, NOT APPLIED). Signed-in callers only; returns the Application ID.
      // Migration 0023 (DEV): the AMOUNT is never an argument; the database works it out from its fee table.
      submit_membership_payment: { Args: { p_ref: string; p_plan: string | null; p_category: string | null; p_paid_on: string; p_path: string }; Returns: string };
      select_my_package: { Args: { p_category: string; p_plan: string }; Returns: undefined };
      get_my_billing: { Args: Record<PropertyKey, never>; Returns: Json };
      staff_pending_payments: { Args: Record<PropertyKey, never>; Returns: Json };
      get_my_payment: { Args: Record<PropertyKey, never>; Returns: Json };
      staff_payment_receipt: {
        Args: { p_payment: string }
        Returns: { receipt_number: string; full_name: string; email: string | null; member_number: string | null; reference: string; amount_tzs: number; joining_tzs: number; plan: "yearly" | "monthly" | null; category: "kawaida" | "hai" | "premium" | null; paid_on: string; verified_at: string }[]
      }
      staff_approval_notice: {
        Args: { p_application: string }
        Returns: { full_name: string; email: string; member_number: string; approved_at: string }[]
      }
      staff_approve_application: {
        Args: { p_id: string; p_note?: string }
        Returns: string
      }
      staff_application_payments: { Args: { p_application: string }; Returns: Json };
      staff_open_receipt: { Args: { p_payment: string }; Returns: string };
      review_membership_payment: { Args: { p_payment: string; p_decision: string; p_reason?: string }; Returns: undefined };
      submit_membership_application: {
        Args: { p_applicant_type?: string; p_applicant_type_other?: string; p_occupation?: string; p_is_adult?: boolean };
        Returns: string;
      };
      // From migration 0003 (PREPARED, NOT APPLIED). Each acts on the signed-in caller only.
      set_my_date_of_birth: { Args: { p_dob: string }; Returns: undefined };
      set_my_identification: { Args: { p_type: string; p_number: string }; Returns: undefined };
      register_my_photo: { Args: { p_path: string }; Returns: undefined };
      // From migration 0005 (PREPARED, NOT APPLIED).
      get_my_member_access: { Args: Record<string, never>; Returns: unknown };
      check_my_entitlement: { Args: { p_key: string }; Returns: boolean };
      get_approved_entitlement_matrix: {
        Args: Record<string, never>;
        Returns: { category: string; entitlement_key: string; access: string; usage_limit: number | null; limit_period: string | null }[];
      };
      // From migration 0006 (PREPARED, NOT APPLIED).
      get_my_notifications: {
        Args: { p_filter?: string; p_limit?: number; p_offset?: number };
        Returns: { id: string; category: string; title: string; body: string | null; link: string | null; created_at: string; read_at: string | null }[];
      };
      get_my_notification_counts: { Args: Record<string, never>; Returns: { total: number; unread: number }[] };
      mark_my_notification_read: { Args: { p_id: string }; Returns: undefined };
      mark_all_my_notifications_read: { Args: Record<string, never>; Returns: number };
      get_my_service_requests: {
        Args: Record<string, never>;
        Returns: { id: string; reference: string; service_type: string; subject: string; status: string; stage: string | null; created_at: string; updated_at: string; closed_at: string | null }[];
      };
      get_my_service_request: {
        Args: { p_id: string };
        Returns: { id: string; reference: string; service_type: string; subject: string; description: string | null; status: string; stage: string | null; created_at: string; updated_at: string; closed_at: string | null }[];
      };
      submit_service_request: { Args: { p_service_type: string; p_subject: string; p_description?: string | null }; Returns: { id: string; reference: string }[] };
      // Migration 0019 (email codes). Executable by service_role only: called from server actions, never from the browser.
      issue_email_code: { Args: { p_user: string; p_purpose: string; p_hash: string; p_ttl_seconds?: number }; Returns: undefined };
      consume_email_code: { Args: { p_user: string; p_purpose: string; p_hash: string }; Returns: string };
      find_user_id_by_email: { Args: { p_email: string }; Returns: string | null };
      // Migration 0017 (entrepreneurship module). Member functions only; the staff review functions have no screen yet.
      get_my_businesses: {
        Args: { p_id?: string | null };
        Returns: {
          id: string; business_name: string; business_description: string | null; business_type: string | null; business_structure: string | null; business_stage: string | null;
          industry: string | null; year_established: number | null; registration_type: string; registration_authority: string | null; registration_number: string | null;
          registration_date: string | null; registration_note: string | null; region_id: number | null; district_id: number | null; village_ward: string | null;
          physical_address: string | null; phone: string | null; email: string | null; website: string | null; main_products: string | null; target_customers: string | null;
          number_of_employees: number | null; value_chain_key: string | null; challenges: string | null; verification_status: string; member_feedback: string | null;
          submitted_at: string | null; reviewed_at: string | null; created_at: string; updated_at: string;
        }[];
      };
      save_my_business: { Args: { p_id: string | null; p_data: Json }; Returns: string };
      submit_my_business: { Args: { p_id: string }; Returns: undefined };
      staff_list_applications: { Args: { p_status?: string; p_limit?: number; p_offset?: number }; Returns: { id: string; reference: string; full_name: string; applicant_type: string; requested_category: string | null; region: string | null; district: string | null; status: string; created_at: string; reviewed_at: string | null }[] };
      admin_list_members: { Args: { p_category?: string; p_status?: string; p_limit?: number; p_offset?: number }; Returns: { membership_id: string; user_id: string; member_number: string; full_name: string | null; category: string | null; status: string; region: string | null; district: string | null; valid_until: string | null }[] };
      admin_overview: { Args: Record<string, never>; Returns: Json };
      review_membership_application: { Args: { p_id: string; p_decision: string; p_note?: string; p_category?: string }; Returns: string };
      admin_set_membership_status: { Args: { p_membership_id: string; p_status: string; p_reason: string }; Returns: undefined };
      admin_set_membership_category: { Args: { p_membership_id: string; p_category: string; p_reason: string }; Returns: undefined };
      staff_work_queue: { Args: Record<string, never>; Returns: Json };
      staff_list_service_requests: { Args: { p_status?: string; p_department?: string; p_limit?: number; p_offset?: number }; Returns: { id: string; reference: string; service_type: string; subject: string; status: string; stage: string | null; department_key: string | null; assigned_to: string | null; requester_id: string; requester_name: string | null; created_at: string; updated_at: string }[] };
      staff_update_service_request: { Args: { p_id: string; p_status: string; p_stage?: string; p_note?: string }; Returns: undefined };
      get_published_documents: { Args: { p_category?: string; p_query?: string; p_limit?: number; p_offset?: number }; Returns: { id: string; document_number: number; document_code: string | null; title_sw: string; title_en: string; description_sw: string | null; description_en: string | null; category_key: string | null; version_label: string; file_format: string; size_bytes: number; effective_date: string | null; storage_path: string }[] };
      staff_upsert_document: { Args: { p_id: string | null; p_title_sw: string; p_title_en: string; p_desc_sw: string; p_desc_en: string; p_category: string | null; p_code?: string }; Returns: string };
      staff_add_document_version: { Args: { p_document: string; p_version_id: string; p_version_label: string; p_file_format: string; p_size: number }; Returns: string };
      staff_set_document_status: { Args: { p_id: string; p_status: string }; Returns: undefined };
      // Fund use (0028).
      staff_upsert_project_fund_use: { Args: { p_id: string | null; p_project: string; p_desc_sw: string; p_desc_en: string; p_amount: number; p_sort: number }; Returns: string };
      staff_delete_project_fund_use: { Args: { p_id: string }; Returns: undefined };
      staff_publish_project_fund_use: { Args: { p_project: string; p_publish: boolean }; Returns: undefined };
      get_project_fund_uses: { Args: { p_project?: string }; Returns: { project_id: string; description_sw: string; description_en: string; amount_tzs: number; sort_order: number }[] };
      // Project funding (0027).
      staff_set_project_funding: { Args: { p_project: string; p_target: number | null; p_deadline: string | null; p_state: string }; Returns: undefined };
      staff_record_project_contribution: { Args: { p_project: string; p_donor_name: string; p_show_publicly: boolean; p_amount: number; p_channel: string; p_reference: string | null; p_received_on: string }; Returns: string };
      staff_decide_project_payment: { Args: { p_payment: string; p_decision: string; p_note: string | null }; Returns: undefined };
      staff_project_funding_overview: { Args: Record<string, never>; Returns: { project_id: string; slug: string; title_sw: string; title_en: string; publication_status: string; target_tzs: number | null; funding_deadline: string | null; funding_state: string; verified_tzs: number; pending_tzs: number; remaining_tzs: number | null; percent: number | null; verified_count: number; pending_count: number }[] };
      get_project_funding: { Args: { p_project?: string }; Returns: { project_id: string; target_tzs: number; received_tzs: number; remaining_tzs: number; percent: number; contributions: number; funding_status: "open" | "funded"; funding_state: "active" | "paused" | "closed"; funding_deadline: string | null; last_verified_at: string | null }[] };
      report_period_summary: { Args: { p_from: string; p_to: string }; Returns: Json };
      admin_get_applicant_private: { Args: { p_user_id: string }; Returns: { date_of_birth: string | null; id_type: string | null; id_number: string | null; photo_path: string | null }[] };
      admin_grant_permission: { Args: { p_user: string; p_permission: string; p_reason: string }; Returns: undefined };
      admin_revoke_permission: { Args: { p_user: string; p_permission: string; p_reason: string }; Returns: undefined };
      get_my_private_status: { Args: Record<string, never>; Returns: { has_date_of_birth: boolean; has_identification: boolean; has_photo: boolean }[] };
    };
    Enums: {
      app_role: "staff" | "admin";
    };
    CompositeTypes: { [_ in never]: never };
  };
};
