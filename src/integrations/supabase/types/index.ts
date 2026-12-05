
export * from "./json-types";
export * from "./analysis-types";
export * from "./profile-types";
export * from "./report-types";
export * from "./scan-types";

// Keep the Database type for Supabase client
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
      comprehensive_facial_analysis: {
        Row: {
          id: string;
          patient_id: string;
          forehead_analysis: Json | null;
          right_cheek_analysis: Json | null;
          left_cheek_analysis: Json | null;
          nose_analysis: Json | null;
          chin_analysis: Json | null;
          overall_analysis: Json | null;
          skin_metrics: Json | null;
          severity_scores: Json | null;
          recommendations: string[] | null;
          treatment_suggestions: string[] | null;
          is_active: boolean | null;
          created_at: string | null;
          updated_at: string | null;
          forehead_image_url: string | null;
          right_cheek_image_url: string | null;
          left_cheek_image_url: string | null;
          nose_image_url: string | null;
          chin_image_url: string | null;
          primary_image_url: string | null;
          image_metadata: Json | null;
        };
        Insert: {
          id?: string;
          patient_id: string;
          forehead_analysis?: Json | null;
          right_cheek_analysis?: Json | null;
          left_cheek_analysis?: Json | null;
          nose_analysis?: Json | null;
          chin_analysis?: Json | null;
          overall_analysis?: Json | null;
          skin_metrics?: Json | null;
          severity_scores?: Json | null;
          recommendations?: string[] | null;
          treatment_suggestions?: string[] | null;
          is_active?: boolean | null;
          created_at?: string | null;
          updated_at?: string | null;
          forehead_image_url?: string | null;
          right_cheek_image_url?: string | null;
          left_cheek_image_url?: string | null;
          nose_image_url?: string | null;
          chin_image_url?: string | null;
          primary_image_url?: string | null;
          image_metadata?: Json | null;
        };
        Update: {
          id?: string;
          patient_id?: string;
          forehead_analysis?: Json | null;
          right_cheek_analysis?: Json | null;
          left_cheek_analysis?: Json | null;
          nose_analysis?: Json | null;
          chin_analysis?: Json | null;
          overall_analysis?: Json | null;
          skin_metrics?: Json | null;
          severity_scores?: Json | null;
          recommendations?: string[] | null;
          treatment_suggestions?: string[] | null;
          is_active?: boolean | null;
          created_at?: string | null;
          updated_at?: string | null;
          forehead_image_url?: string | null;
          right_cheek_image_url?: string | null;
          left_cheek_image_url?: string | null;
          nose_image_url?: string | null;
          chin_image_url?: string | null;
          primary_image_url?: string | null;
          image_metadata?: Json | null;
        };
      };
      cosmetic_specific_analysis: {
        Row: {
          comedogenic_rating: number | null;
          created_at: string;
          environmental_impact_score: number | null;
          id: string;
          report_id: string;
          shelf_life_stability: number | null;
          skin_safety_index: number | null;
          skin_type_compatibility: Json | null;
        };
        Insert: {
          comedogenic_rating?: number | null;
          created_at?: string;
          environmental_impact_score?: number | null;
          id?: string;
          report_id: string;
          shelf_life_stability?: number | null;
          skin_safety_index?: number | null;
          skin_type_compatibility?: Json | null;
        };
        Update: {
          comedogenic_rating?: number | null;
          created_at?: string;
          environmental_impact_score?: number | null;
          id?: string;
          report_id?: string;
          shelf_life_stability?: number | null;
          skin_safety_index?: number | null;
          skin_type_compatibility?: Json | null;
        };
      };
      medicine_specific_analysis: {
        Row: {
          counterfeit_indicators: Json | null;
          created_at: string;
          dosage_form: string | null;
          drug_interactions: string[] | null;
          expiry_date: string | null;
          food_restrictions: string[] | null;
          id: string;
          report_id: string;
          route_of_administration: string | null;
        };
        Insert: {
          counterfeit_indicators?: Json | null;
          created_at?: string;
          dosage_form?: string | null;
          drug_interactions?: string[] | null;
          expiry_date?: string | null;
          food_restrictions?: string[] | null;
          id?: string;
          report_id: string;
          route_of_administration?: string | null;
        };
        Update: {
          counterfeit_indicators?: Json | null;
          created_at?: string;
          dosage_form?: string | null;
          drug_interactions?: string[] | null;
          expiry_date?: string | null;
          food_restrictions?: string[] | null;
          id?: string;
          report_id?: string;
          route_of_administration?: string | null;
        };
      };
      profiles: {
        Row: {
          age: number | null
          allergies: string[] | null
          created_at: string
          email: string | null
          full_name: string | null
          height: number | null
          id: string
          medical_conditions: string[] | null
          updated_at: string
          weight: number | null
        }
        Insert: {
          age?: number | null
          allergies?: string[] | null
          created_at?: string
          email?: string | null
          full_name?: string | null
          height?: number | null
          id: string
          medical_conditions?: string[] | null
          updated_at?: string
          weight?: number | null
        }
        Update: {
          age?: number | null
          allergies?: string[] | null
          created_at?: string
          email?: string | null
          full_name?: string | null
          height?: number | null
          id?: string
          medical_conditions?: string[] | null
          updated_at?: string
          weight?: number | null
        }
        Relationships: []
      }
      reports: {
        Row: {
          authenticity_score: number | null
          created_at: string
          id: string
          ingredients: string[] | null
          risk_factor_rating: number | null
          safety_score: number | null
          scan_id: string
          storage_requirements: string | null
          usage_complexity_score: number | null
          usage_guidelines: string | null
          warnings: string[] | null
        }
        Insert: {
          authenticity_score?: number | null
          created_at?: string
          id?: string
          ingredients?: string[] | null
          risk_factor_rating?: number | null
          safety_score?: number | null
          scan_id: string
          storage_requirements?: string | null
          usage_complexity_score?: number | null
          usage_guidelines?: string | null
          warnings?: string[] | null
        }
        Update: {
          authenticity_score?: number | null
          created_at?: string
          id?: string
          ingredients?: string[] | null
          risk_factor_rating?: number | null
          safety_score?: number | null
          scan_id?: string
          storage_requirements?: string | null
          usage_complexity_score?: number | null
          usage_guidelines?: string | null
          warnings?: string[] | null
        }
        Relationships: [
          {
            foreignKeyName: "reports_scan_id_fkey"
            columns: ["scan_id"]
            isOneToOne: false
            referencedRelation: "scans"
            referencedColumns: ["id"]
          },
        ]
      }
      scans: {
        Row: {
          created_at: string
          id: string
          image_url: string | null
          product_category: Database["public"]["Enums"]["product_category"]
          product_name: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          image_url?: string | null
          product_category: Database["public"]["Enums"]["product_category"]
          product_name: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          image_url?: string | null
          product_category?: Database["public"]["Enums"]["product_category"]
          product_name?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "scans_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      [_ in never]: never;
    };
    Enums: {
      product_category: "medicine" | "cosmetic";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};
