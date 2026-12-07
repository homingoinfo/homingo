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
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      admin_premium_settings: {
        Row: {
          id: string
          setting_key: string
          setting_value: string
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          id?: string
          setting_key: string
          setting_value: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          id?: string
          setting_key?: string
          setting_value?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      admin_promotions: {
        Row: {
          column_position: number | null
          created_at: string
          created_by: string | null
          description: string | null
          display_days: number
          display_order: number | null
          expires_at: string
          id: string
          image_url: string | null
          image_urls: string[]
          is_active: boolean
          link_url: string | null
          placement: string
          row_position: number | null
          starts_at: string
          title: string
          updated_at: string
        }
        Insert: {
          column_position?: number | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          display_days?: number
          display_order?: number | null
          expires_at: string
          id?: string
          image_url?: string | null
          image_urls?: string[]
          is_active?: boolean
          link_url?: string | null
          placement?: string
          row_position?: number | null
          starts_at?: string
          title: string
          updated_at?: string
        }
        Update: {
          column_position?: number | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          display_days?: number
          display_order?: number | null
          expires_at?: string
          id?: string
          image_url?: string | null
          image_urls?: string[]
          is_active?: boolean
          link_url?: string | null
          placement?: string
          row_position?: number | null
          starts_at?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      agent_limits: {
        Row: {
          active_listings: number
          block_reason: string | null
          blocked_until: string | null
          created_at: string
          id: string
          is_blocked: boolean
          max_listings: number
          updated_at: string
          user_id: string
        }
        Insert: {
          active_listings?: number
          block_reason?: string | null
          blocked_until?: string | null
          created_at?: string
          id?: string
          is_blocked?: boolean
          max_listings?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          active_listings?: number
          block_reason?: string | null
          blocked_until?: string | null
          created_at?: string
          id?: string
          is_blocked?: boolean
          max_listings?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      ai_chat_conversations: {
        Row: {
          budget: string | null
          created_at: string
          id: string
          location: string | null
          messages: Json
          requirement: string | null
          session_id: string
          updated_at: string
          user_id: string | null
        }
        Insert: {
          budget?: string | null
          created_at?: string
          id?: string
          location?: string | null
          messages?: Json
          requirement?: string | null
          session_id: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          budget?: string | null
          created_at?: string
          id?: string
          location?: string | null
          messages?: Json
          requirement?: string | null
          session_id?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      bargain_requests: {
        Row: {
          counter_price: number | null
          created_at: string
          id: string
          message: string | null
          offered_price: number
          original_price: number
          owner_id: string
          property_id: string
          requester_id: string
          response_message: string | null
          status: string
          updated_at: string
        }
        Insert: {
          counter_price?: number | null
          created_at?: string
          id?: string
          message?: string | null
          offered_price: number
          original_price: number
          owner_id: string
          property_id: string
          requester_id: string
          response_message?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          counter_price?: number | null
          created_at?: string
          id?: string
          message?: string | null
          offered_price?: number
          original_price?: number
          owner_id?: string
          property_id?: string
          requester_id?: string
          response_message?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "bargain_requests_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_leads: {
        Row: {
          budget: string
          created_at: string
          id: string
          location: string
          requirement: string
        }
        Insert: {
          budget: string
          created_at?: string
          id?: string
          location: string
          requirement: string
        }
        Update: {
          budget?: string
          created_at?: string
          id?: string
          location?: string
          requirement?: string
        }
        Relationships: []
      }
      coin_transactions: {
        Row: {
          amount: number
          created_at: string
          description: string | null
          id: string
          source: string
          transaction_type: string
          user_id: string
        }
        Insert: {
          amount: number
          created_at?: string
          description?: string | null
          id?: string
          source: string
          transaction_type: string
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          description?: string | null
          id?: string
          source?: string
          transaction_type?: string
          user_id?: string
        }
        Relationships: []
      }
      daily_posts: {
        Row: {
          created_at: string | null
          id: string
          post_count: number | null
          post_date: string | null
          user_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          post_count?: number | null
          post_date?: string | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          post_count?: number | null
          post_date?: string | null
          user_id?: string
        }
        Relationships: []
      }
      daily_scratch_cards: {
        Row: {
          claimed_at: string | null
          created_at: string
          id: string
          is_claimed: boolean
          reward_amount: number
          scratch_date: string
          user_id: string
        }
        Insert: {
          claimed_at?: string | null
          created_at?: string
          id?: string
          is_claimed?: boolean
          reward_amount: number
          scratch_date?: string
          user_id: string
        }
        Update: {
          claimed_at?: string | null
          created_at?: string
          id?: string
          is_claimed?: boolean
          reward_amount?: number
          scratch_date?: string
          user_id?: string
        }
        Relationships: []
      }
      device_tracking: {
        Row: {
          action_type: string | null
          created_at: string | null
          device_fingerprint: string | null
          id: string
          ip_address: unknown
          user_agent: string | null
          user_id: string | null
        }
        Insert: {
          action_type?: string | null
          created_at?: string | null
          device_fingerprint?: string | null
          id?: string
          ip_address?: unknown
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          action_type?: string | null
          created_at?: string | null
          device_fingerprint?: string | null
          id?: string
          ip_address?: unknown
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      email_subscribers: {
        Row: {
          email: string
          id: string
          is_active: boolean
          subscribed_at: string
        }
        Insert: {
          email: string
          id?: string
          is_active?: boolean
          subscribed_at?: string
        }
        Update: {
          email?: string
          id?: string
          is_active?: boolean
          subscribed_at?: string
        }
        Relationships: []
      }
      featured_properties: {
        Row: {
          column_position: number | null
          created_at: string
          display_order: number
          id: string
          is_active: boolean
          property_id: string
          row_position: number | null
          source: string
          updated_at: string
        }
        Insert: {
          column_position?: number | null
          created_at?: string
          display_order?: number
          id?: string
          is_active?: boolean
          property_id: string
          row_position?: number | null
          source?: string
          updated_at?: string
        }
        Update: {
          column_position?: number | null
          created_at?: string
          display_order?: number
          id?: string
          is_active?: boolean
          property_id?: string
          row_position?: number | null
          source?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "featured_properties_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: true
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
        ]
      }
      image_hashes: {
        Row: {
          created_at: string
          id: string
          image_url: string
          perceptual_hash: string
          property_id: string | null
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          image_url: string
          perceptual_hash: string
          property_id?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          image_url?: string
          perceptual_hash?: string
          property_id?: string | null
          user_id?: string
        }
        Relationships: []
      }
      market_prices: {
        Row: {
          area: string
          avg_rent: number
          city: string
          created_at: string
          id: string
          last_updated: string
          max_rent: number | null
          min_rent: number | null
          property_type: string
          sample_count: number | null
        }
        Insert: {
          area: string
          avg_rent: number
          city: string
          created_at?: string
          id?: string
          last_updated?: string
          max_rent?: number | null
          min_rent?: number | null
          property_type: string
          sample_count?: number | null
        }
        Update: {
          area?: string
          avg_rent?: number
          city?: string
          created_at?: string
          id?: string
          last_updated?: string
          max_rent?: number | null
          min_rent?: number | null
          property_type?: string
          sample_count?: number | null
        }
        Relationships: []
      }
      messages: {
        Row: {
          attachment_mime_type: string | null
          attachment_name: string | null
          attachment_path: string | null
          bargain_request_id: string | null
          content: string
          created_at: string
          deleted_at: string | null
          edited_at: string | null
          id: string
          is_read: boolean
          property_id: string | null
          receiver_id: string
          reply_to_id: string | null
          sender_id: string
          visit_request_id: string | null
        }
        Insert: {
          attachment_mime_type?: string | null
          attachment_name?: string | null
          attachment_path?: string | null
          bargain_request_id?: string | null
          content: string
          created_at?: string
          deleted_at?: string | null
          edited_at?: string | null
          id?: string
          is_read?: boolean
          property_id?: string | null
          receiver_id: string
          reply_to_id?: string | null
          sender_id: string
          visit_request_id?: string | null
        }
        Update: {
          attachment_mime_type?: string | null
          attachment_name?: string | null
          attachment_path?: string | null
          bargain_request_id?: string | null
          content?: string
          created_at?: string
          deleted_at?: string | null
          edited_at?: string | null
          id?: string
          is_read?: boolean
          property_id?: string | null
          receiver_id?: string
          reply_to_id?: string | null
          sender_id?: string
          visit_request_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "messages_bargain_request_id_fkey"
            columns: ["bargain_request_id"]
            isOneToOne: false
            referencedRelation: "bargain_requests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_visit_request_id_fkey"
            columns: ["visit_request_id"]
            isOneToOne: false
            referencedRelation: "property_visit_requests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_reply_to_id_fkey"
            columns: ["reply_to_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
        ]
      }
      message_reactions: {
        Row: {
          created_at: string
          emoji: string
          id: string
          message_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          emoji: string
          id?: string
          message_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          emoji?: string
          id?: string
          message_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "message_reactions_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
        ]
      }
      hidden_conversations: {
        Row: {
          hidden_at: string
          partner_id: string
          user_id: string
        }
        Insert: {
          hidden_at?: string
          partner_id: string
          user_id: string
        }
        Update: {
          hidden_at?: string
          partner_id?: string
          user_id?: string
        }
        Relationships: []
      }
      property_visit_requests: {
        Row: {
          created_at: string
          id: string
          message: string | null
          owner_id: string
          property_id: string
          request_kind: "visit" | "roommate"
          requester_id: string
          requester_name: string
          requester_phone: string
          status: "pending" | "approved" | "declined"
          updated_at: string
          visit_date: string
          visit_time: string
        }
        Insert: {
          created_at?: string
          id?: string
          message?: string | null
          owner_id: string
          property_id: string
          request_kind: "visit" | "roommate"
          requester_id: string
          requester_name: string
          requester_phone: string
          status?: "pending" | "approved" | "declined"
          updated_at?: string
          visit_date: string
          visit_time: string
        }
        Update: {
          created_at?: string
          id?: string
          message?: string | null
          owner_id?: string
          property_id?: string
          request_kind?: "visit" | "roommate"
          requester_id?: string
          requester_name?: string
          requester_phone?: string
          status?: "pending" | "approved" | "declined"
          updated_at?: string
          visit_date?: string
          visit_time?: string
        }
        Relationships: []
      }
      otp_codes: {
        Row: {
          code: string
          created_at: string
          email: string
          expires_at: string
          id: string
          phone: string | null
          type: string
          verified: boolean | null
        }
        Insert: {
          code: string
          created_at?: string
          email: string
          expires_at: string
          id?: string
          phone?: string | null
          type?: string
          verified?: boolean | null
        }
        Update: {
          code?: string
          created_at?: string
          email?: string
          expires_at?: string
          id?: string
          phone?: string | null
          type?: string
          verified?: boolean | null
        }
        Relationships: []
      }
      phone_patterns: {
        Row: {
          created_at: string | null
          flagged: boolean | null
          id: string
          phone_prefix: string
          registration_count: number | null
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          flagged?: boolean | null
          id?: string
          phone_prefix: string
          registration_count?: number | null
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          flagged?: boolean | null
          id?: string
          phone_prefix?: string
          registration_count?: number | null
          updated_at?: string | null
        }
        Relationships: []
      }
      premium_orders: {
        Row: {
          amount: number
          created_at: string
          currency: string
          duration_days: number
          expires_at: string | null
          id: string
          is_paused: boolean
          paid_at: string | null
          paused_at: string | null
          plan_id: string
          provider: string
          provider_order_id: string
          provider_payment_id: string | null
          provider_signature: string | null
          remaining_days: number | null
          status: string
          updated_at: string
          user_id: string
        }
        Insert: {
          amount: number
          created_at?: string
          currency?: string
          duration_days: number
          expires_at?: string | null
          id?: string
          is_paused?: boolean
          paid_at?: string | null
          paused_at?: string | null
          plan_id: string
          provider?: string
          provider_order_id: string
          provider_payment_id?: string | null
          provider_signature?: string | null
          remaining_days?: number | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          currency?: string
          duration_days?: number
          expires_at?: string | null
          id?: string
          is_paused?: boolean
          paid_at?: string | null
          paused_at?: string | null
          plan_id?: string
          provider?: string
          provider_order_id?: string
          provider_payment_id?: string | null
          provider_signature?: string | null
          remaining_days?: number | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      premium_social_posts: {
        Row: {
          created_at: string
          id: string
          platforms: string[] | null
          posted_at: string | null
          property_id: string
          status: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          platforms?: string[] | null
          posted_at?: string | null
          property_id: string
          status?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          platforms?: string[] | null
          posted_at?: string | null
          property_id?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "premium_social_posts_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          bio: string | null
          created_at: string
          id: string
          is_voip_number: boolean | null
          location: string | null
          name: string | null
          phone: string | null
          phone_verified: boolean | null
          phone_verified_at: string | null
          profile_completed: boolean
          updated_at: string
          user_id: string
        }
        Insert: {
          avatar_url?: string | null
          bio?: string | null
          created_at?: string
          id?: string
          is_voip_number?: boolean | null
          location?: string | null
          name?: string | null
          phone?: string | null
          phone_verified?: boolean | null
          phone_verified_at?: string | null
          profile_completed?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          avatar_url?: string | null
          bio?: string | null
          created_at?: string
          id?: string
          is_voip_number?: boolean | null
          location?: string | null
          name?: string | null
          phone?: string | null
          phone_verified?: boolean | null
          phone_verified_at?: string | null
          profile_completed?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      properties: {
        Row: {
          address: string | null
          area: string
          available_date: string | null
          bathrooms: number | null
          bedrooms: number | null
          city: string
          contact_phone: string | null
          created_at: string
          description: string | null
          facing: string | null
          furnishing: string | null
          hidden_reason: string | null
          id: string
          images: string[] | null
          is_hidden: boolean | null
          latitude: number | null
          meal_included: string | null
          longitude: number | null
          plot_area: string | null
          property_type: string
          rent: number
          report_count: number | null
          room_type: string | null
          security_deposit: number | null
          sharing_type: string | null
          sqft: number | null
          star_rating: string | null
          status: string | null
          tenant_type: string | null
          title: string
          updated_at: string
          user_id: string
          views_count: number
          videos: string[] | null
        }
        Insert: {
          address?: string | null
          area: string
          available_date?: string | null
          bathrooms?: number | null
          bedrooms?: number | null
          city: string
          contact_phone?: string | null
          created_at?: string
          description?: string | null
          facing?: string | null
          furnishing?: string | null
          hidden_reason?: string | null
          id?: string
          images?: string[] | null
          is_hidden?: boolean | null
          latitude?: number | null
          meal_included?: string | null
          longitude?: number | null
          plot_area?: string | null
          property_type: string
          rent: number
          report_count?: number | null
          room_type?: string | null
          security_deposit?: number | null
          sharing_type?: string | null
          sqft?: number | null
          star_rating?: string | null
          status?: string | null
          tenant_type?: string | null
          title: string
          updated_at?: string
          user_id: string
          views_count?: number
          videos?: string[] | null
        }
        Update: {
          address?: string | null
          area?: string
          available_date?: string | null
          bathrooms?: number | null
          bedrooms?: number | null
          city?: string
          contact_phone?: string | null
          created_at?: string
          description?: string | null
          facing?: string | null
          furnishing?: string | null
          hidden_reason?: string | null
          id?: string
          images?: string[] | null
          is_hidden?: boolean | null
          latitude?: number | null
          meal_included?: string | null
          longitude?: number | null
          plot_area?: string | null
          property_type?: string
          rent?: number
          report_count?: number | null
          room_type?: string | null
          security_deposit?: number | null
          sharing_type?: string | null
          sqft?: number | null
          star_rating?: string | null
          status?: string | null
          tenant_type?: string | null
          title?: string
          updated_at?: string
          user_id?: string
          views_count?: number
          videos?: string[] | null
        }
        Relationships: []
      }
      saved_properties: {
        Row: {
          created_at: string
          property_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          property_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          property_id?: string
          user_id?: string
        }
        Relationships: []
      }
      property_reviews: {
        Row: {
          comment: string
          created_at: string
          id: string
          property_id: string
          rating: number
          reviewer_avatar_url: string | null
          reviewer_name: string
          updated_at: string
          user_id: string
        }
        Insert: {
          comment: string
          created_at?: string
          id?: string
          property_id: string
          rating: number
          reviewer_avatar_url?: string | null
          reviewer_name: string
          updated_at?: string
          user_id: string
        }
        Update: {
          comment?: string
          created_at?: string
          id?: string
          property_id?: string
          rating?: number
          reviewer_avatar_url?: string | null
          reviewer_name?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      property_comments: {
        Row: {
          comment: string
          commenter_avatar_url: string | null
          commenter_name: string
          created_at: string
          id: string
          property_id: string
          user_id: string
        }
        Insert: {
          comment: string
          commenter_avatar_url?: string | null
          commenter_name: string
          created_at?: string
          id?: string
          property_id: string
          user_id: string
        }
        Update: {
          comment?: string
          commenter_avatar_url?: string | null
          commenter_name?: string
          created_at?: string
          id?: string
          property_id?: string
          user_id?: string
        }
        Relationships: []
      }
      property_alerts: {
        Row: {
          bhk_type: string | null
          created_at: string
          end_date: string | null
          id: string
          is_active: boolean
          last_checked: string | null
          location: string
          matches_found: number
          max_budget: number | null
          min_budget: number | null
          property_type: string | null
          requirement: string
          start_date: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          bhk_type?: string | null
          created_at?: string
          end_date?: string | null
          id?: string
          is_active?: boolean
          last_checked?: string | null
          location: string
          matches_found?: number
          max_budget?: number | null
          min_budget?: number | null
          property_type?: string | null
          requirement: string
          start_date?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          bhk_type?: string | null
          created_at?: string
          end_date?: string | null
          id?: string
          is_active?: boolean
          last_checked?: string | null
          location?: string
          matches_found?: number
          max_budget?: number | null
          min_budget?: number | null
          property_type?: string | null
          requirement?: string
          start_date?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      property_reports: {
        Row: {
          created_at: string | null
          details: string | null
          id: string
          property_id: string
          reason: Database["public"]["Enums"]["report_reason"]
          reporter_id: string
        }
        Insert: {
          created_at?: string | null
          details?: string | null
          id?: string
          property_id: string
          reason: Database["public"]["Enums"]["report_reason"]
          reporter_id: string
        }
        Update: {
          created_at?: string | null
          details?: string | null
          id?: string
          property_id?: string
          reason?: Database["public"]["Enums"]["report_reason"]
          reporter_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "property_reports_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
        ]
      }
      property_drafts: {
        Row: {
          available_date: string | null
          created_at: string
          form_data: Json
          id: string
          images: string[]
          latitude: number | null
          longitude: number | null
          updated_at: string
          user_id: string
          video_paths: string[]
        }
        Insert: {
          available_date?: string | null
          created_at?: string
          form_data?: Json
          id?: string
          images?: string[]
          latitude?: number | null
          longitude?: number | null
          updated_at?: string
          user_id: string
          video_paths?: string[]
        }
        Update: {
          available_date?: string | null
          created_at?: string
          form_data?: Json
          id?: string
          images?: string[]
          latitude?: number | null
          longitude?: number | null
          updated_at?: string
          user_id?: string
          video_paths?: string[]
        }
        Relationships: []
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          p256dh: string
          updated_at: string
          user_id: string
        }
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          p256dh: string
          updated_at?: string
          user_id: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          p256dh?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      referral_codes: {
        Row: {
          code: string
          created_at: string
          id: string
          successful_referrals: number
          total_referrals: number
          user_id: string
        }
        Insert: {
          code: string
          created_at?: string
          id?: string
          successful_referrals?: number
          total_referrals?: number
          user_id: string
        }
        Update: {
          code?: string
          created_at?: string
          id?: string
          successful_referrals?: number
          total_referrals?: number
          user_id?: string
        }
        Relationships: []
      }
      referrals: {
        Row: {
          completed_at: string | null
          created_at: string
          id: string
          referral_code: string
          referred_user_id: string | null
          referrer_id: string
          status: string
        }
        Insert: {
          completed_at?: string | null
          created_at?: string
          id?: string
          referral_code: string
          referred_user_id?: string | null
          referrer_id: string
          status?: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          id?: string
          referral_code?: string
          referred_user_id?: string | null
          referrer_id?: string
          status?: string
        }
        Relationships: []
      }
      site_ads: {
        Row: {
          created_at: string
          description: string | null
          end_date: string | null
          id: string
          image_url: string | null
          is_active: boolean
          link_url: string | null
          placement: string
          priority: number
          start_date: string | null
          title: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          end_date?: string | null
          id?: string
          image_url?: string | null
          is_active?: boolean
          link_url?: string | null
          placement?: string
          priority?: number
          start_date?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          end_date?: string | null
          id?: string
          image_url?: string | null
          is_active?: boolean
          link_url?: string | null
          placement?: string
          priority?: number
          start_date?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      sponsored_properties: {
        Row: {
          ad_type: string
          amount_paid: number
          created_at: string
          ends_at: string
          id: string
          is_active: boolean
          property_id: string
          starts_at: string
          user_id: string
        }
        Insert: {
          ad_type?: string
          amount_paid: number
          created_at?: string
          ends_at: string
          id?: string
          is_active?: boolean
          property_id: string
          starts_at?: string
          user_id: string
        }
        Update: {
          ad_type?: string
          amount_paid?: number
          created_at?: string
          ends_at?: string
          id?: string
          is_active?: boolean
          property_id?: string
          starts_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sponsored_properties_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
        ]
      }
      tenant_contacts: {
        Row: {
          contacted_at: string
          created_at: string
          id: string
          property_id: string
          user_id: string
        }
        Insert: {
          contacted_at?: string
          created_at?: string
          id?: string
          property_id: string
          user_id: string
        }
        Update: {
          contacted_at?: string
          created_at?: string
          id?: string
          property_id?: string
          user_id?: string
        }
        Relationships: []
      }
      user_badges: {
        Row: {
          badge_type: string
          expires_at: string | null
          id: string
          user_id: string
          verification_data: Json | null
          verified_at: string | null
        }
        Insert: {
          badge_type: string
          expires_at?: string | null
          id?: string
          user_id: string
          verification_data?: Json | null
          verified_at?: string | null
        }
        Update: {
          badge_type?: string
          expires_at?: string | null
          id?: string
          user_id?: string
          verification_data?: Json | null
          verified_at?: string | null
        }
        Relationships: []
      }
      user_boosts: {
        Row: {
          boost_type: string
          created_at: string
          expires_at: string
          id: string
          is_active: boolean
          source: string
          user_id: string
        }
        Insert: {
          boost_type?: string
          created_at?: string
          expires_at: string
          id?: string
          is_active?: boolean
          source?: string
          user_id: string
        }
        Update: {
          boost_type?: string
          created_at?: string
          expires_at?: string
          id?: string
          is_active?: boolean
          source?: string
          user_id?: string
        }
        Relationships: []
      }
      user_coins: {
        Row: {
          balance: number
          created_at: string
          id: string
          total_earned: number
          total_withdrawn: number
          updated_at: string
          user_id: string
        }
        Insert: {
          balance?: number
          created_at?: string
          id?: string
          total_earned?: number
          total_withdrawn?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          balance?: number
          created_at?: string
          id?: string
          total_earned?: number
          total_withdrawn?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_notifications: {
        Row: {
          body: string
          created_at: string
          data: Json | null
          id: string
          is_read: boolean | null
          title: string
          user_id: string
        }
        Insert: {
          body: string
          created_at?: string
          data?: Json | null
          id?: string
          is_read?: boolean | null
          title: string
          user_id: string
        }
        Update: {
          body?: string
          created_at?: string
          data?: Json | null
          id?: string
          is_read?: boolean | null
          title?: string
          user_id?: string
        }
        Relationships: []
      }
      user_preferences: {
        Row: {
          created_at: string
          dark_mode: boolean
          email_notifications: boolean
          id: string
          push_notifications: boolean
          two_factor_auth: boolean
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          dark_mode?: boolean
          email_notifications?: boolean
          id?: string
          push_notifications?: boolean
          two_factor_auth?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          dark_mode?: boolean
          email_notifications?: boolean
          id?: string
          push_notifications?: boolean
          two_factor_auth?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_trust: {
        Row: {
          created_at: string | null
          daily_post_limit: number | null
          id: string
          is_suspended: boolean | null
          suspended_until: string | null
          suspension_reason: string | null
          total_posts: number | null
          total_reports_made: number | null
          total_reports_received: number | null
          trust_level: Database["public"]["Enums"]["user_trust_level"] | null
          updated_at: string | null
          user_id: string
        }
        Insert: {
          created_at?: string | null
          daily_post_limit?: number | null
          id?: string
          is_suspended?: boolean | null
          suspended_until?: string | null
          suspension_reason?: string | null
          total_posts?: number | null
          total_reports_made?: number | null
          total_reports_received?: number | null
          trust_level?: Database["public"]["Enums"]["user_trust_level"] | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          daily_post_limit?: number | null
          id?: string
          is_suspended?: boolean | null
          suspended_until?: string | null
          suspension_reason?: string | null
          total_posts?: number | null
          total_reports_made?: number | null
          total_reports_received?: number | null
          trust_level?: Database["public"]["Enums"]["user_trust_level"] | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      withdrawal_requests: {
        Row: {
          amount: number
          created_at: string
          id: string
          processed_at: string | null
          status: string
          upi_id: string
          user_id: string
        }
        Insert: {
          amount: number
          created_at?: string
          id?: string
          processed_at?: string | null
          status?: string
          upi_id: string
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          id?: string
          processed_at?: string | null
          status?: string
          upi_id?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_grant_free_premium: {
        Args: {
          _admin_user_id: string
          _duration_days: number
          _target_user_id: string
        }
        Returns: Json
      }
      admin_toggle_premium_pause: {
        Args: { _action: string; _admin_user_id: string; _order_id: string }
        Returns: Json
      }
      award_referral_coins: {
        Args: { coins_amount?: number; referrer_user_id: string }
        Returns: boolean
      }
      create_property_visit_request: {
        Args: {
          _message?: string
          _property_id: string
          _requester_name: string
          _requester_phone: string
          _visit_date: string
          _visit_time: string
        }
        Returns: string
      }
      can_agent_post: { Args: { _user_id: string }; Returns: boolean }
      can_post_property: { Args: { user_id_param: string }; Returns: Json }
      can_tenant_contact: { Args: { _user_id: string }; Returns: boolean }
      claim_scratch_card_reward:
        | { Args: { user_id_param: string }; Returns: number }
        | {
            Args: { reward_amount_param: number; user_id_param: string }
            Returns: boolean
          }
      cleanup_expired_otps: { Args: never; Returns: undefined }
      generate_referral_code: {
        Args: { user_id_param: string }
        Returns: string
      }
      get_active_premium_plan: { Args: { _user_id: string }; Returns: Json }
      get_agent_active_listings: { Args: { _user_id: string }; Returns: number }
      get_daily_contact_count: { Args: { _user_id: string }; Returns: number }
      get_total_contact_count: { Args: { _user_id: string }; Returns: number }
      get_roommate_public_profile_summaries: {
        Args: { _user_ids: string[] }
        Returns: { avatar_url: string | null; name: string | null; user_id: string }[]
      }
      get_user_role: {
        Args: { _user_id: string }
        Returns: Database["public"]["Enums"]["app_role"]
      }
      grant_admin_role: {
        Args: { _email: string }
        Returns: string
      }
      request_admin_access: {
        Args: { _email: string }
        Returns: string
      }
      respond_to_admin_access_invitation: {
        Args: { _decision: string; _invitation_id: string }
        Returns: string
      }
      switch_user_role: {
        Args: { new_role: string }
        Returns: Database["public"]["Enums"]["app_role"]
      }
      hide_conversations: {
        Args: { _partner_ids: string[] }
        Returns: { hidden_at: string; partner_id: string }[]
      }
      edit_own_message: {
        Args: { _content: string; _message_id: string }
        Returns: Database["public"]["Tables"]["messages"]["Row"]
      }
      delete_own_message: {
        Args: { _message_id: string }
        Returns: Database["public"]["Tables"]["messages"]["Row"]
      }
      send_admin_broadcast_message: {
        Args: { _content: string; _receiver_user_id?: string | null }
        Returns: number
      }
      grant_phone_verified_badge: {
        Args: { user_id_param: string }
        Returns: boolean
      }
      has_active_boost: { Args: { user_id_param: string }; Returns: boolean }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      increment_property_view: {
        Args: { _property_id: string }
        Returns: number | null
      }
      get_security_center_audit_logs: {
        Args: never
        Returns: Json
      }
      is_global_free_premium: { Args: never; Returns: boolean }
      process_referral: {
        Args: { new_user_id: string; referral_code_param: string }
        Returns: boolean
      }
      record_premium_contact: {
        Args: { _property_id: string; _user_id: string }
        Returns: Json
      }
      run_security_center_scan: {
        Args: never
        Returns: Json
      }
      record_property_post: {
        Args: { user_id_param: string }
        Returns: boolean
      }
      respond_to_property_visit_request: {
        Args: { _decision: string; _request_id: string }
        Returns: Json
      }
      redeem_coins_for_premium: {
        Args: { _plan_type: string; _user_id: string }
        Returns: Json
      }
      request_coin_withdrawal: {
        Args: {
          amount_param: number
          upi_id_param: string
          user_id_param: string
        }
        Returns: boolean
      }
      upgrade_trust_level: {
        Args: { user_id_param: string }
        Returns: Database["public"]["Enums"]["user_trust_level"]
      }
    }
    Enums: {
      app_role: "tenant" | "agent" | "admin" | "broker"
      report_reason:
        | "broker"
        | "fake_price"
        | "already_rented"
        | "spam"
        | "misleading_photos"
        | "wrong_location"
        | "other"
      user_trust_level: "new" | "verified" | "trusted" | "broker_flagged"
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
    Enums: {
      app_role: ["tenant", "agent", "admin", "broker"],
      report_reason: [
        "broker",
        "fake_price",
        "already_rented",
        "spam",
        "misleading_photos",
        "wrong_location",
        "other",
      ],
      user_trust_level: ["new", "verified", "trusted", "broker_flagged"],
    },
  },
} as const
