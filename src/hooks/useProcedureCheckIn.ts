import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

interface CheckInData {
  sessionId: string;
  analysisId: string;
  analysisData: any;
  checkedInBy: string;
  /** Therapist / staff performing the session. */
  therapistId?: string | null;
  /** Supervising doctor (optional). */
  doctorId?: string | null;
  /** Optional assisting staff with commission share. */
  assistingStaffId?: string | null;
  assistingSharePercent?: number;
}

export const useProcedureCheckIn = () => {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const checkInMutation = useMutation({
    mutationFn: async (data: CheckInData) => {
      const { data: result, error } = await supabase.functions.invoke(
        'link-scan-to-procedure',
        { body: data }
      );

      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['procedureSessions'] });
      queryClient.invalidateQueries({ queryKey: ['procedureBookings'] });
      toast({
        title: "Check-in Complete",
        description: "Patient check-in and scan analysis completed successfully.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Check-in Failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  return {
    checkIn: checkInMutation.mutate,
    isCheckingIn: checkInMutation.isPending,
  };
};
