import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export interface DynamicInsight {
  id: string;
  clinic_id: string;
  insight_type: "revenue" | "appointments" | "inventory" | "patients" | "staff" | "anomaly";
  title: string;
  description: string;
  metric_value?: number;
  metric_change?: number;
  change_direction?: "up" | "down" | "stable";
  severity?: "info" | "warning" | "success" | "error";
  action_url?: string;
  is_dismissed: boolean;
  valid_until?: string;
  created_at: string;
}

export const useDynamicInsights = (clinicId?: string) => {
  const queryClient = useQueryClient();

  // Fetch active insights
  const { data: insights, isLoading, refetch } = useQuery({
    queryKey: ["dynamic-insights", clinicId],
    queryFn: async () => {
      if (!clinicId) return [];

      const now = new Date().toISOString();

      const { data, error } = await supabase
        .from("dynamic_insights")
        .select("*")
        .eq("clinic_id", clinicId)
        .eq("is_dismissed", false)
        .or(`valid_until.is.null,valid_until.gt.${now}`)
        .order("created_at", { ascending: false })
        .limit(10);

      if (error) throw error;
      return data as DynamicInsight[];
    },
    enabled: !!clinicId,
    refetchInterval: 5 * 60 * 1000, // Refresh every 5 minutes
  });

  // Dismiss an insight
  const dismissInsight = useMutation({
    mutationFn: async ({ insightId, userId }: { insightId: string; userId: string }) => {
      const { error } = await supabase
        .from("dynamic_insights")
        .update({
          is_dismissed: true,
          dismissed_by: userId,
          dismissed_at: new Date().toISOString(),
        })
        .eq("id", insightId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["dynamic-insights"] });
    },
    onError: (error) => {
      console.error("Dismiss insight error:", error);
      toast.error("Failed to dismiss insight");
    },
  });

  // Create a new insight (for internal use)
  const createInsight = useMutation({
    mutationFn: async (insight: Omit<DynamicInsight, "id" | "created_at" | "is_dismissed">) => {
      const { data, error } = await supabase
        .from("dynamic_insights")
        .insert({
          ...insight,
          is_dismissed: false,
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["dynamic-insights"] });
    },
  });

  // Group insights by type
  const insightsByType = insights?.reduce((acc, insight) => {
    if (!acc[insight.insight_type]) {
      acc[insight.insight_type] = [];
    }
    acc[insight.insight_type].push(insight);
    return acc;
  }, {} as Record<string, DynamicInsight[]>);

  // Get priority insights (warnings and errors)
  const priorityInsights = insights?.filter(
    (i) => i.severity === "warning" || i.severity === "error"
  );

  return {
    insights,
    insightsByType,
    priorityInsights,
    isLoading,
    refetch,
    dismissInsight,
    createInsight,
  };
};

// Severity utilities
export const getSeverityIcon = (severity?: string) => {
  switch (severity) {
    case "error":
      return "AlertTriangle";
    case "warning":
      return "AlertCircle";
    case "success":
      return "CheckCircle";
    default:
      return "Info";
  }
};

export const getSeverityColor = (severity?: string) => {
  switch (severity) {
    case "error":
      return "text-red-600 bg-red-50 border-red-200";
    case "warning":
      return "text-amber-600 bg-amber-50 border-amber-200";
    case "success":
      return "text-green-600 bg-green-50 border-green-200";
    default:
      return "text-blue-600 bg-blue-50 border-blue-200";
  }
};

export const getChangeIcon = (direction?: string) => {
  switch (direction) {
    case "up":
      return "TrendingUp";
    case "down":
      return "TrendingDown";
    default:
      return "Minus";
  }
};

export const getChangeColor = (direction?: string, isPositive = true) => {
  if (direction === "up") {
    return isPositive ? "text-green-600" : "text-red-600";
  }
  if (direction === "down") {
    return isPositive ? "text-red-600" : "text-green-600";
  }
  return "text-gray-600";
};
