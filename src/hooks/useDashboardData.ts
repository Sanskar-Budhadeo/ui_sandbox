import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useTimedQuery } from "@/lib/perf/useTimedQuery";

export const useDashboardData = (userId: string | undefined) => {
  return useTimedQuery("consumer-dashboard.bootstrap", {
    queryKey: ["dashboardData", userId],
    queryFn: async () => {
      if (!userId) return null;

      // Single optimized query for all dashboard data
      const [profileResult, scansResult, skinResult, hairResult] = await Promise.all([
        supabase
          .from("profiles")
          .select("full_name, email")
          .eq('id', userId)
          .single(),
        
        supabase
          .from("scans")
          .select(`
            *,
            reports (
              id,
              safety_score,
              authenticity_score,
              usage_complexity_score
            )
          `)
          .eq('user_id', userId)
          .in('product_category', ['medicine', 'cosmetic'])
          .not('image_url', 'is', null)
          .order('created_at', { ascending: false })
          .limit(5),
        
        supabase
          .from('skin_analysis')
          .select('*')
          .eq('user_id', userId)
          .eq('is_active', true)
          .order('created_at', { ascending: false })
          .limit(5),
        
        supabase
          .from('hair_analysis')
          .select('*')
          .eq('user_id', userId)
          .eq('is_active', true)
          .order('created_at', { ascending: false })
          .limit(5)
      ]);

      if (profileResult.error) console.error("Profile error:", profileResult.error);
      if (scansResult.error) console.error("Scans error:", scansResult.error);
      if (skinResult.error) console.error("Skin error:", skinResult.error);
      if (hairResult.error) console.error("Hair error:", hairResult.error);

      const productScans = scansResult.data || [];
      
      return {
        profile: profileResult.data,
        medicineScans: productScans.filter(scan => scan.product_category === 'medicine'),
        cosmeticScans: productScans.filter(scan => scan.product_category === 'cosmetic'),
        skinAnalyses: skinResult.data || [],
        hairAnalyses: hairResult.data || []
      };
    },
    enabled: !!userId,
    staleTime: 30000, // Cache for 30 seconds
  }, 'bootstrap');
};
