import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export interface StockoutPrediction {
  id: string;
  inventory_item_id: string;
  clinic_id: string;
  branch_id?: string;
  current_stock: number;
  daily_usage_rate: number;
  predicted_stockout_date: string;
  days_until_stockout: number;
  recommended_order_qty: number;
  recommended_order_date: string;
  urgency_level: "low" | "medium" | "high" | "critical";
  is_acknowledged: boolean;
  acknowledged_by?: string;
  acknowledged_at?: string;
  inventory_item?: {
    item_name: string;
    unit_of_measure: string;
    current_stock: number;
  };
}

export interface InventoryForecast {
  id: string;
  inventory_item_id: string;
  clinic_id: string;
  forecast_date: string;
  predicted_usage: number;
  confidence_score: number;
  based_on_appointments: number;
  actual_usage?: number;
  variance?: number;
}

export interface ForecastSummary {
  totalItems: number;
  criticalItems: number;
  highRiskItems: number;
  mediumRiskItems: number;
}

export const useInventoryForecasts = (clinicId?: string, branchId?: string) => {
  const queryClient = useQueryClient();

  // Fetch stockout predictions
  const { data: stockoutAlerts, isLoading: isLoadingAlerts, refetch: refetchAlerts } = useQuery({
    queryKey: ["stockout-predictions", clinicId, branchId],
    queryFn: async () => {
      if (!clinicId) return [];

      let query = supabase
        .from("stockout_predictions")
        .select(`
          *,
          inventory_item:inventory_item_id(item_name, unit_of_measure, current_stock)
        `)
        .eq("clinic_id", clinicId)
        .order("days_until_stockout");

      if (branchId) {
        query = query.eq("branch_id", branchId);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data as StockoutPrediction[];
    },
    enabled: !!clinicId,
  });

  // Fetch inventory forecasts for a date range
  const useForecasts = (itemId?: string, days = 14) => {
    return useQuery({
      queryKey: ["inventory-forecasts", clinicId, itemId, days],
      queryFn: async () => {
        if (!clinicId) return [];

        const endDate = new Date();
        endDate.setDate(endDate.getDate() + days);

        let query = supabase
          .from("inventory_forecasts")
          .select("*")
          .eq("clinic_id", clinicId)
          .gte("forecast_date", new Date().toISOString().split("T")[0])
          .lte("forecast_date", endDate.toISOString().split("T")[0])
          .order("forecast_date");

        if (itemId) {
          query = query.eq("inventory_item_id", itemId);
        }

        const { data, error } = await query;
        if (error) throw error;
        return data as InventoryForecast[];
      },
      enabled: !!clinicId,
    });
  };

  // Generate new forecasts
  const generateForecasts = useMutation({
    mutationFn: async ({ forecastDays = 30 }: { forecastDays?: number } = {}) => {
      if (!clinicId) throw new Error("Clinic ID required");

      const { data, error } = await supabase.functions.invoke("inventory-forecaster", {
        body: {
          action: "generate-forecasts",
          clinicId,
          branchId,
          forecastDays,
        },
      });

      if (error) throw error;
      return data as { forecasts: any[]; summary: ForecastSummary };
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["stockout-predictions"] });
      queryClient.invalidateQueries({ queryKey: ["inventory-forecasts"] });
      toast.success(
        `Forecast complete: ${data.summary.criticalItems} critical, ${data.summary.highRiskItems} high-risk items`
      );
    },
    onError: (error) => {
      console.error("Forecast generation error:", error);
      toast.error("Failed to generate forecasts");
    },
  });

  // Acknowledge a stockout alert
  const acknowledgeAlert = useMutation({
    mutationFn: async ({ alertId, userId }: { alertId: string; userId: string }) => {
      const { error } = await supabase
        .from("stockout_predictions")
        .update({
          is_acknowledged: true,
          acknowledged_by: userId,
          acknowledged_at: new Date().toISOString(),
        })
        .eq("id", alertId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["stockout-predictions"] });
      toast.success("Alert acknowledged");
    },
    onError: (error) => {
      console.error("Acknowledge error:", error);
      toast.error("Failed to acknowledge alert");
    },
  });

  // Get critical and high-risk alerts only
  const criticalAlerts = stockoutAlerts?.filter(
    (a) => a.urgency_level === "critical" || a.urgency_level === "high"
  );

  // Unacknowledged alerts
  const unacknowledgedAlerts = stockoutAlerts?.filter((a) => !a.is_acknowledged);

  return {
    stockoutAlerts,
    criticalAlerts,
    unacknowledgedAlerts,
    isLoadingAlerts,
    refetchAlerts,
    useForecasts,
    generateForecasts,
    acknowledgeAlert,
  };
};

// Urgency level utilities
export const getUrgencyColor = (level: string) => {
  switch (level) {
    case "critical":
      return "text-red-600 bg-red-100 border-red-200";
    case "high":
      return "text-orange-600 bg-orange-100 border-orange-200";
    case "medium":
      return "text-yellow-600 bg-yellow-100 border-yellow-200";
    case "low":
      return "text-green-600 bg-green-100 border-green-200";
    default:
      return "text-gray-600 bg-gray-100 border-gray-200";
  }
};

export const getUrgencyLabel = (level: string) => {
  switch (level) {
    case "critical":
      return "Order Immediately";
    case "high":
      return "Order Soon";
    case "medium":
      return "Monitor";
    case "low":
      return "Stable";
    default:
      return "Unknown";
  }
};
