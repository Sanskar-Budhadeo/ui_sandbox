
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '../consumer/hooks/useAuth';
import { useToast } from '@/components/ui/use-toast';
import { ProductRecommendation } from '@/types/recommendation';

// Helper function to validate if an object is a valid ProductRecommendation
function isValidRecommendation(obj: any): obj is ProductRecommendation {
  return (
    typeof obj === 'object' &&
    obj !== null &&
    typeof obj.name === 'string' &&
    typeof obj.category === 'string' &&
    typeof obj.matchScore === 'number' &&
    Array.isArray(obj.keyIngredients) &&
    Array.isArray(obj.benefits)
  );
}

export const usePersonalizedRecommendations = (category?: string) => {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [isGenerating, setIsGenerating] = useState(false);

  // Enhanced query function that handles category filtering
  const fetchRecommendations = async () => {
    if (!user?.id) {
      return [];
    }

    const { data, error } = await supabase
      .from('user_recommendations')
      .select('recommendations')
      .eq('user_id', user.id)
      .maybeSingle();

    if (error) {
      console.error('Error fetching recommendations:', error);
      throw error;
    }

    if (!data || !data.recommendations) {
      return [];
    }
    
    // Parse and validate the recommendations from the database
    const recommendations = Array.isArray(data.recommendations) 
      ? data.recommendations
      : [];
      
    // Filter and transform the recommendations to ensure they match the required type
    let validRecommendations = recommendations
      .filter(item => isValidRecommendation(item))
      .map(item => item as ProductRecommendation);
      
    // Filter by category if provided and not 'overview'
    if (category && category !== 'overview') {
      console.log(`Filtering recommendations by category: ${category}`);
      validRecommendations = validRecommendations.filter(
        item => item.category.toLowerCase() === category.toLowerCase()
      );
    }
      
    return validRecommendations;
  };

  const { data: userRecommendations, isLoading } = useQuery({
    queryKey: ['userRecommendations', user?.id, category],
    queryFn: fetchRecommendations,
    enabled: !!user?.id,
  });

  const generateMutation = useMutation({
    mutationFn: async (specificCategory?: string) => {
      setIsGenerating(true);
      try {
        // Use the specific category if provided, otherwise use the category from the hook
        const categoryToUse = specificCategory || category;
        console.log(`Generating recommendations for category: ${categoryToUse || 'all categories'}`);
        
        // FIX: Changed userId to user_id to match the expected parameter in the edge function
        const { data, error } = await supabase.functions.invoke('generate-recommendations', {
          body: { 
            user_id: user?.id,
            category: categoryToUse
          },
        });
        
        if (error) throw error;
        return data;
      } finally {
        setIsGenerating(false);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['userRecommendations', user?.id, category] });
      toast({
        title: 'Recommendations generated',
        description: 'New personalized recommendations are ready for you.',
      });
    },
    onError: (error) => {
      console.error('Error generating recommendations:', error);
      toast({
        title: 'Failed to generate recommendations',
        description: 'Please try again later.',
        variant: 'destructive',
      });
    },
  });

  // Modified to handle button click events properly
  const generateRecommendations = (specificCategoryOrEvent?: any) => {
    if (!user?.id) {
      toast({
        title: 'User not authenticated',
        description: 'Please login to generate recommendations.',
        variant: 'destructive',
      });
      return;
    }
    
    // If this was called from a button click handler, don't pass the event object
    // Only pass string values that might be category names
    const categoryToUse = typeof specificCategoryOrEvent === 'string' ? specificCategoryOrEvent : undefined;
    
    generateMutation.mutate(categoryToUse);
  };

  // Filter recommendations by a specific category if needed
  const getRecommendationsByCategory = (categoryName: string): ProductRecommendation[] => {
    if (!userRecommendations) return [];
    return userRecommendations.filter(rec => 
      rec.category.toLowerCase() === categoryName.toLowerCase()
    );
  };

  return {
    recommendations: userRecommendations || [],
    isLoading,
    isGenerating,
    generateRecommendations,
    getRecommendationsByCategory
  };
};
