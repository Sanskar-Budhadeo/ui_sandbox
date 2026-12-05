import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export interface RiskPrediction {
  id: string;
  appointment_id: string;
  patient_id: string;
  clinic_id: string;
  risk_score: number;
  risk_level: "low" | "medium" | "high" | "critical";
  risk_factors: any;
  historical_no_show_rate: number;
  days_until_appointment: number;
  is_prepaid: boolean;
  predicted_at: string;
  actual_outcome?: string;
  created_at: string;
}

export interface AttendanceMetrics {
  id: string;
  patient_id: string;
  clinic_id: string;
  total_appointments: number;
  completed_count: number;
  no_show_count: number;
  cancelled_count: number;
  late_arrival_count: number;
  risk_score: number;
  last_no_show_date?: string;
  last_completed_date?: string;
}

export const useNoShowPredictions = (clinicId?: string) => {
  const queryClient = useQueryClient();

  // Fetch high-risk predictions
  const { data: predictions, isLoading, refetch } = useQuery({
    queryKey: ["risk-predictions", clinicId],
    queryFn: async () => {
      if (!clinicId) return [];

      const { data, error } = await supabase
        .from("appointment_risk_predictions")
        .select(`
          *,
          appointment:appointment_id(
            id,
            appointment_date,
            status,
            patient:patient_id(id, full_name, phone)
          )
        `)
        .eq("clinic_id", clinicId)
        .in("risk_level", ["high", "critical"])
        .gte("days_until_appointment", 0)
        .order("risk_score", { ascending: false })
        .limit(20);

      if (error) throw error;
      return data as unknown as (RiskPrediction & { appointment: any })[];
    },
    enabled: !!clinicId,
  });

  // Fetch prediction for a specific appointment
  const useAppointmentRisk = (appointmentId?: string) => {
    return useQuery({
      queryKey: ["appointment-risk", appointmentId],
      queryFn: async () => {
        if (!appointmentId) return null;

        const { data, error } = await supabase
          .from("appointment_risk_predictions")
          .select("*")
          .eq("appointment_id", appointmentId)
          .single();

        if (error && error.code !== "PGRST116") throw error;
        return data as unknown as RiskPrediction | null;
      },
      enabled: !!appointmentId,
    });
  };

  // Fetch patient attendance metrics
  const usePatientMetrics = (patientId?: string) => {
    return useQuery({
      queryKey: ["patient-metrics", patientId],
      queryFn: async () => {
        if (!patientId) return null;

        const { data, error } = await supabase
          .from("patient_attendance_metrics")
          .select("*")
          .eq("patient_id", patientId)
          .single();

        if (error && error.code !== "PGRST116") throw error;
        return data as AttendanceMetrics | null;
      },
      enabled: !!patientId,
    });
  };

  // Predict risk for a single appointment
  const predictRisk = useMutation({
    mutationFn: async ({ appointmentId, clinicId }: { appointmentId: string; clinicId: string }) => {
      const { data, error } = await supabase.functions.invoke("no-show-predictor", {
        body: {
          action: "predict-single",
          appointmentId,
          clinicId,
        },
      });

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["risk-predictions"] });
    },
    onError: (error) => {
      console.error("Risk prediction error:", error);
      toast.error("Failed to calculate risk score");
    },
  });

  // Batch predict for all upcoming appointments
  const predictBatch = useMutation({
    mutationFn: async (clinicId: string) => {
      const { data, error } = await supabase.functions.invoke("no-show-predictor", {
        body: {
          action: "predict-batch",
          clinicId,
        },
      });

      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["risk-predictions"] });
      toast.success(`Analyzed ${data.processed} appointments, ${data.highRisk} high-risk detected`);
    },
    onError: (error) => {
      console.error("Batch prediction error:", error);
      toast.error("Failed to run batch prediction");
    },
  });

  // Update patient metrics after appointment outcome
  const updateMetrics = useMutation({
    mutationFn: async ({ patientId, clinicId }: { patientId: string; clinicId: string }) => {
      const { data, error } = await supabase.functions.invoke("no-show-predictor", {
        body: {
          action: "update-metrics",
          patientId,
          clinicId,
        },
      });

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["patient-metrics"] });
    },
  });

  return {
    predictions,
    isLoading,
    refetch,
    useAppointmentRisk,
    usePatientMetrics,
    predictRisk,
    predictBatch,
    updateMetrics,
  };
};

// Risk level utilities
export const getRiskColor = (level: string) => {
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

export const getRiskLabel = (level: string) => {
  switch (level) {
    case "critical":
      return "Critical Risk";
    case "high":
      return "High Risk";
    case "medium":
      return "Medium Risk";
    case "low":
      return "Low Risk";
    default:
      return "Unknown";
  }
};
