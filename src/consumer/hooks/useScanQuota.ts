import { supabase } from "@/integrations/supabase/client";

export type ScanType = "skin" | "hair" | "medicine" | "cosmetic" | "hair_product" | "diet_label";

export interface QuotaResult {
  allowed: boolean;
  consumed?: boolean;
  plan_code: string;
  is_free: boolean;
  used: number;
  limit: number | null;
  remaining: number | null;
}

const mapCategory = (c: string): ScanType | null => {
  switch (c) {
    case "skin": return "skin";
    case "hair": return "hair";
    case "medicine": return "medicine";
    case "cosmetic": return "cosmetic";
    case "hair_product": return "hair_product";
    case "diet_label":
    case "diet": return "diet_label";
    default: return null;
  }
};

export const useScanQuota = () => {
  const check = async (category: string): Promise<QuotaResult | null> => {
    const t = mapCategory(category);
    if (!t) return null;
    const { data, error } = await supabase.functions.invoke("consume-scan-quota", {
      body: { scan_type: t, mode: "check" },
    });
    if (error) return null;
    return data as QuotaResult;
  };

  const consume = async (category: string): Promise<QuotaResult | null> => {
    const t = mapCategory(category);
    if (!t) return null;
    const { data, error } = await supabase.functions.invoke("consume-scan-quota", {
      body: { scan_type: t, mode: "consume" },
    });
    if (error) return null;
    return data as QuotaResult;
  };

  return { check, consume };
};
