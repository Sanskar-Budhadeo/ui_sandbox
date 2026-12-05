import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

export interface DietProfile {
  id?: string;
  user_id?: string;
  daily_kcal_goal: number;
  protein_goal_g: number;
  carbs_goal_g: number;
  fat_goal_g: number;
  diet_type: string;
  region: string;
  language_pref: string;
  dislikes: string[];
  allergies: string[];
}

const DEFAULTS: DietProfile = {
  daily_kcal_goal: 2000,
  protein_goal_g: 50,
  carbs_goal_g: 275,
  fat_goal_g: 78,
  diet_type: "vegetarian",
  region: "north",
  language_pref: "hinglish",
  dislikes: [],
  allergies: [],
};

export const useDietProfile = () => {
  const { user } = useAuth();
  const qc = useQueryClient();

  const query = useQuery({
    queryKey: ["diet-profile", user?.id],
    enabled: !!user?.id,
    queryFn: async () => {
      const { data } = await supabase.from("diet_profiles").select("*").eq("user_id", user!.id).maybeSingle();
      return (data as DietProfile) || DEFAULTS;
    },
  });

  const upsert = useMutation({
    mutationFn: async (patch: Partial<DietProfile>) => {
      if (!user?.id) throw new Error("not signed in");
      const merged = { ...DEFAULTS, ...(query.data || {}), ...patch, user_id: user.id };
      const { data, error } = await supabase.from("diet_profiles").upsert(merged, { onConflict: "user_id" }).select().single();
      if (error) throw error;
      return data as DietProfile;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["diet-profile", user?.id] }),
  });

  return { profile: query.data || DEFAULTS, isLoading: query.isLoading, save: upsert.mutate, saving: upsert.isPending };
};
