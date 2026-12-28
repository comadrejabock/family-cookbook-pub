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
    PostgrestVersion: "14.4"
  }
  public: {
    Tables: {
      book_project_recipes: {
        Row: {
          book_project_id: string
          deleted: boolean
          position: number
          recipe_id: string
        }
        ComputedFields: never
        Insert: {
          book_project_id: string
          deleted?: boolean
          position: number
          recipe_id: string
        }
        Update: {
          book_project_id?: string
          deleted?: boolean
          position?: number
          recipe_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "book_project_recipes_book_project_id_fkey"
            columns: ["book_project_id"]
            isOneToOne: false
            referencedRelation: "book_projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "book_project_recipes_recipe_id_fkey"
            columns: ["recipe_id"]
            isOneToOne: false
            referencedRelation: "recipes"
            referencedColumns: ["id"]
          },
        ]
      }
      book_projects: {
        Row: {
          cover_image_url: string | null
          created_at: string | null
          created_by: string | null
          deleted: boolean
          description: string | null
          id: string
          language: string
          name: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          cover_image_url?: string | null
          created_at?: string | null
          created_by?: string | null
          deleted?: boolean
          description?: string | null
          id?: string
          language: string
          name: string
          updated_at?: string | null
        }
        Update: {
          cover_image_url?: string | null
          created_at?: string | null
          created_by?: string | null
          deleted?: boolean
          description?: string | null
          id?: string
          language?: string
          name?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "book_projects_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      categories: {
        Row: {
          color_hex: string | null
          created_at: string | null
          deleted: boolean
          id: string
          name_en: string
          name_es: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          color_hex?: string | null
          created_at?: string | null
          deleted?: boolean
          id?: string
          name_en: string
          name_es: string
          sort_order?: number
        }
        Update: {
          color_hex?: string | null
          created_at?: string | null
          deleted?: boolean
          id?: string
          name_en?: string
          name_es?: string
          sort_order?: number
        }
        Relationships: []
      }
      favorites: {
        Row: {
          created_at: string | null
          recipe_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          recipe_id: string
          user_id: string
        }
        Update: {
          created_at?: string | null
          recipe_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "favorites_recipe_id_fkey"
            columns: ["recipe_id"]
            isOneToOne: false
            referencedRelation: "recipes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "favorites_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      invitations: {
        Row: {
          created_at: string | null
          deleted: boolean
          email: string
          expires_at: string | null
          id: string
          invited_by: string | null
          role_to_assign: Database["public"]["Enums"]["app_role"]
          status: string
          token: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          deleted?: boolean
          email: string
          expires_at?: string | null
          id?: string
          invited_by?: string | null
          role_to_assign: Database["public"]["Enums"]["app_role"]
          status?: string
          token?: string
        }
        Update: {
          created_at?: string | null
          deleted?: boolean
          email?: string
          expires_at?: string | null
          id?: string
          invited_by?: string | null
          role_to_assign?: Database["public"]["Enums"]["app_role"]
          status?: string
          token?: string
        }
        Relationships: [
          {
            foreignKeyName: "invitations_invited_by_fkey"
            columns: ["invited_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          active: boolean
          avatar_url: string | null
          created_at: string | null
          email: string
          id: string
          name: string
          preferred_lang: string
          reading_comfort: string
          role: Database["public"]["Enums"]["app_role"]
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          avatar_url?: string | null
          created_at?: string | null
          email: string
          id: string
          name: string
          preferred_lang?: string
          reading_comfort?: string
          role?: Database["public"]["Enums"]["app_role"]
        }
        Update: {
          active?: boolean
          avatar_url?: string | null
          created_at?: string | null
          email?: string
          id?: string
          name?: string
          preferred_lang?: string
          reading_comfort?: string
          role?: Database["public"]["Enums"]["app_role"]
        }
        Relationships: []
      }
      recipe_categories: {
        Row: {
          category_id: string
          recipe_id: string
        }
        ComputedFields: never
        Insert: {
          category_id: string
          recipe_id: string
        }
        Update: {
          category_id?: string
          recipe_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "recipe_categories_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recipe_categories_recipe_id_fkey"
            columns: ["recipe_id"]
            isOneToOne: false
            referencedRelation: "recipes"
            referencedColumns: ["id"]
          },
        ]
      }
      recipe_subcategories: {
        Row: {
          recipe_id: string
          subcategory_id: string
        }
        ComputedFields: never
        Insert: {
          recipe_id: string
          subcategory_id: string
        }
        Update: {
          recipe_id?: string
          subcategory_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "recipe_subcategories_recipe_id_fkey"
            columns: ["recipe_id"]
            isOneToOne: false
            referencedRelation: "recipes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recipe_subcategories_subcategory_id_fkey"
            columns: ["subcategory_id"]
            isOneToOne: false
            referencedRelation: "subcategories"
            referencedColumns: ["id"]
          },
        ]
      }
      recipe_votes: {
        Row: {
          created_at: string
          id: string
          recipe_id: string
          updated_at: string
          user_id: string
          vote: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          recipe_id: string
          updated_at?: string
          user_id: string
          vote: number
        }
        Update: {
          created_at?: string
          id?: string
          recipe_id?: string
          updated_at?: string
          user_id?: string
          vote?: number
        }
        Relationships: [
          {
            foreignKeyName: "recipe_votes_recipe_id_fkey"
            columns: ["recipe_id"]
            isOneToOne: false
            referencedRelation: "recipes"
            referencedColumns: ["id"]
          },
        ]
      }
      recipes: {
        Row: {
          created_at: string | null
          created_by: string | null
          deleted: boolean
          description_en: string | null
          description_es: string | null
          dish_photo_url: string | null
          dish_photo_urls: string[]
          id: string
          ingredients_en: string | null
          ingredients_es: string | null
          is_published: boolean | null
          main_language: string
          notebook_photo_urls: string[] | null
          notes_en: string | null
          notes_es: string | null
          steps_en: string | null
          steps_es: string | null
          tags: string[] | null
          title_en: string | null
          title_es: string | null
          updated_at: string | null
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          created_by?: string | null
          deleted?: boolean
          description_en?: string | null
          description_es?: string | null
          dish_photo_url?: string | null
          dish_photo_urls?: string[]
          id?: string
          ingredients_en?: string | null
          ingredients_es?: string | null
          is_published?: boolean | null
          main_language?: string
          notebook_photo_urls?: string[] | null
          notes_en?: string | null
          notes_es?: string | null
          steps_en?: string | null
          steps_es?: string | null
          tags?: string[] | null
          title_en?: string | null
          title_es?: string | null
          updated_at?: string | null
          updated_by?: string | null
        }
        Update: {
          created_at?: string | null
          created_by?: string | null
          deleted?: boolean
          description_en?: string | null
          description_es?: string | null
          dish_photo_url?: string | null
          dish_photo_urls?: string[]
          id?: string
          ingredients_en?: string | null
          ingredients_es?: string | null
          is_published?: boolean | null
          main_language?: string
          notebook_photo_urls?: string[] | null
          notes_en?: string | null
          notes_es?: string | null
          steps_en?: string | null
          steps_es?: string | null
          tags?: string[] | null
          title_en?: string | null
          title_es?: string | null
          updated_at?: string | null
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "recipes_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recipes_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      subcategories: {
        Row: {
          category_id: string
          created_at: string | null
          deleted: boolean
          id: string
          name_en: string
          name_es: string
          position: number
        }
        ComputedFields: never
        Insert: {
          category_id: string
          created_at?: string | null
          deleted?: boolean
          id?: string
          name_en: string
          name_es: string
          position?: number
        }
        Update: {
          category_id?: string
          created_at?: string | null
          deleted?: boolean
          id?: string
          name_en?: string
          name_es?: string
          position?: number
        }
        Relationships: [
          {
            foreignKeyName: "subcategories_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      can_manage_recipe_photo: {
        Args: { _bucket: string; _name: string; _owner: string }
        Returns: boolean
      }
      get_recipe_authors: {
        Args: { _recipe_id?: string }
        Returns: {
          id: string
          name: string
        }[]
      }
      get_recipe_vote_counts: {
        Args: { _recipe_id?: string }
        Returns: {
          dislikes_count: number
          likes_count: number
          recipe_id: string
        }[]
      }
      get_user_role: {
        Args: { _user_id: string }
        Returns: Database["public"]["Enums"]["app_role"]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_active_member: { Args: Record<PropertyKey, never>; Returns: boolean }
    }
    Enums: {
      app_role: "ADMIN" | "RECIPE_OWNER" | "VIEWER"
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
      app_role: ["ADMIN", "RECIPE_OWNER", "VIEWER"],
    },
  },
} as const
