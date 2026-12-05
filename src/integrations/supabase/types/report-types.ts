
import { MedicineAnalysis } from "./analysis-types";
import { Scan } from "./scan-types";

export type Report = {
  id: string;
  scan_id: string;
  safety_score: number | null;
  authenticity_score: number | null;
  usage_complexity_score: number | null;
  risk_factor_rating: number | null;
  ingredients: string[] | null;
  warnings: string[] | null;
  usage_guidelines: string | null;
  storage_requirements: string | null;
  created_at: string;
  scan?: Scan;
  medicine_specific_analysis?: MedicineAnalysis[];
  evidenceBased?: boolean; // Indicates if findings are evidence-based
  category: string; // Required field to track product category
};
