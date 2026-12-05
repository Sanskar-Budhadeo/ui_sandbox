
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/consumer/hooks/useAuth";

// Common type for all insights to keep consistency across components
export interface CrossAnalysisEffect {
  ingredient: string;
  effect: string;
  category: 'positive' | 'negative' | 'neutral';
}

export interface HealthInsight {
  title: string;
  description: string;
  type: "warning" | "recommendation" | "connection" | "info";
  relatedCategories: string[];
  ingredients?: string[];
  effects?: CrossAnalysisEffect[];
  confidence?: number;
}

// Default category-specific insights to show when no data is available
const defaultCategoryInsights = {
  medicine: [
    {
      title: "Check Medicine Interactions",
      description: "Always inform healthcare providers about all medications you're taking to avoid potential interactions.",
      type: "recommendation" as const,
      relatedCategories: ["medicine"],
      confidence: 0.95,
      effects: []
    },
    {
      title: "Proper Medicine Storage",
      description: "Store medications as directed on packaging. Most should be kept in a cool, dry place away from direct sunlight.",
      type: "recommendation" as const,
      relatedCategories: ["medicine"],
      confidence: 0.9,
      effects: []
    }
  ],
  cosmetic: [
    {
      title: "Patch Test New Products",
      description: "Always test new cosmetic products on a small area of skin before full application to check for potential allergic reactions.",
      type: "recommendation" as const,
      relatedCategories: ["cosmetic"],
      confidence: 0.9,
      effects: []
    },
    {
      title: "Check Expiration Dates",
      description: "Cosmetics have limited shelf lives. Using expired products may lead to skin irritation or infections.",
      type: "recommendation" as const, 
      relatedCategories: ["cosmetic"],
      confidence: 0.85,
      effects: []
    }
  ],
  skin: [
    {
      title: "Daily Sun Protection",
      description: "Apply broad-spectrum sunscreen daily, even on cloudy days, to protect skin from UV damage and prevent premature aging.",
      type: "recommendation" as const,
      relatedCategories: ["skin"],
      confidence: 0.95,
      effects: []
    },
    {
      title: "Consistent Hydration",
      description: "Maintain skin hydration by drinking adequate water and using appropriate moisturizers for your skin type.",
      type: "recommendation" as const,
      relatedCategories: ["skin"],
      confidence: 0.9,
      effects: []
    }
  ],
  hair: [
    {
      title: "Heat Protection",
      description: "Always use heat protectant products before styling with hot tools to prevent damage and breakage.",
      type: "recommendation" as const,
      relatedCategories: ["hair"],
      confidence: 0.9,
      effects: []
    },
    {
      title: "Regular Trims",
      description: "Schedule regular trims every 6-8 weeks to prevent split ends and maintain hair health.",
      type: "recommendation" as const,
      relatedCategories: ["hair"],
      confidence: 0.85,
      effects: []
    }
  ],
  overview: [
    {
      title: "Holistic Health Approach",
      description: "Consider how your product choices, skin care, and hair care routines work together for overall health.",
      type: "recommendation" as const,
      relatedCategories: ["medicine", "cosmetic", "skin", "hair"],
      confidence: 0.9,
      effects: []
    },
    {
      title: "Ingredient Awareness",
      description: "Pay attention to common ingredients across your products to identify potential sensitivities or allergies.",
      type: "recommendation" as const,
      relatedCategories: ["medicine", "cosmetic", "skin", "hair"],
      confidence: 0.85,
      effects: []
    }
  ]
};

export const useCrossAnalysisInsights = (category?: string) => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [isGenerating, setIsGenerating] = useState(false);
  
  // Function to get default insights for a specific category
  const getDefaultInsightsForCategory = (categoryName?: string): HealthInsight[] => {
    if (!categoryName || categoryName === 'overview') {
      return defaultCategoryInsights.overview;
    }
    
    return defaultCategoryInsights[categoryName as keyof typeof defaultCategoryInsights] || [];
  };

  const fetchInsights = async (category?: string) => {
    if (!user?.id) {
      return { insights: getDefaultInsightsForCategory(category), source: 'default' };
    }

    // Ensure we have a valid (non-expired) session before invoking the edge
    // function; otherwise it returns 401 and blanks the page.
    let { data: { session } } = await supabase.auth.getSession();
    if (!session?.access_token) {
      return { insights: getDefaultInsightsForCategory(category), source: 'default' };
    }
    const expiresAt = session.expires_at ?? 0;
    if (expiresAt * 1000 - Date.now() < 30_000) {
      const { data: refreshed, error: refreshError } = await supabase.auth.refreshSession();
      if (refreshError || !refreshed.session?.access_token) {
        return { insights: getDefaultInsightsForCategory(category), source: 'default' };
      }
    }

    console.log(`Fetching AI-generated insights for category: ${category || 'all'}`);

    try {
      const { data, error } = await supabase.functions.invoke('generate-cross-insights', {
        body: {
          user_id: user.id,
          category: category
        },
      });

      if (error) {
        console.error("Error fetching insights:", error);
        return { insights: getDefaultInsightsForCategory(category), source: 'error' };
      }
      
      if (!data || !data.insights || data.insights.length === 0) {
        console.log("No insights returned from API, using default insights");
        return { insights: getDefaultInsightsForCategory(category), source: 'default' };
      }
      
      console.log("AI insights received:", data);
      
      // Filter insights by category if specified
      let filteredInsights = data.insights;
      if (category && category !== 'overview') {
        filteredInsights = data.insights.filter((insight: HealthInsight) => 
          insight.relatedCategories && insight.relatedCategories.includes(category)
        );
        
        console.log(`Filtered insights for ${category}:`, filteredInsights);
        
        // If filtering resulted in no insights, return default ones
        if (filteredInsights.length === 0) {
          console.log(`No specific insights for ${category}, returning defaults`);
          return { insights: getDefaultInsightsForCategory(category), source: 'default' };
        }
      }
      
      return { insights: filteredInsights, source: 'ai', timestamp: data.timestamp };
    } catch (err) {
      console.error("Failed to fetch insights:", err);
      return { insights: getDefaultInsightsForCategory(category), source: 'error' };
    }
  };

  const generateMutation = useMutation({
    mutationFn: async () => {
      setIsGenerating(true);
      try {
        const { data, error } = await supabase.functions.invoke('generate-first-time-analysis', {
          body: { user_id: user?.id },
        });
        
        if (error) throw error;
        return data;
      } finally {
        setIsGenerating(false);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['crossAnalysisInsights', user?.id, category] });
    },
    onError: (error) => {
      console.error('Error generating first-time insights:', error);
    },
  });

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['crossAnalysisInsights', user?.id, category],
    queryFn: () => fetchInsights(category),
    enabled: true,
  });

  return {
    insights: (data?.insights || getDefaultInsightsForCategory(category)) as HealthInsight[],
    isLoading,
    isGenerating,
    source: data?.source || 'default',
    timestamp: data?.timestamp,
    generateFirstTimeInsights: generateMutation.mutate,
    refetch,
    // Properties needed for OverviewTabContent
    regenerateInsights: generateMutation.mutate,
    isRegenerating: generateMutation.isPending, 
    insightSource: data?.source || 'default'
  };
};
