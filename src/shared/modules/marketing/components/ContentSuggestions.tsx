import React from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Lightbulb, X, TrendingUp, Clock, Sparkles } from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useClinicDoctorIds } from '@/hooks/useClinicDoctorIds';

export const ContentSuggestions: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const basePath = location.pathname.startsWith('/clinic-admin') ? '/clinic-admin' : '/doctor';
  const queryClient = useQueryClient();
  const { doctorIds } = useClinicDoctorIds();

  const { data: suggestions } = useQuery({
    queryKey: ['content-suggestions', doctorIds],
    queryFn: async () => {
      // Get marketing stats
      const { data: posts, error: postsError } = await supabase
        .from('marketing_posts')
        .select('treatment_type, created_at')
        .in('doctor_id', doctorIds);

      if (postsError) throw postsError;

      // Analyze posting patterns
      const now = new Date();
      const recentPosts = posts?.filter(p => {
        const postDate = new Date(p.created_at);
        const daysDiff = Math.floor((now.getTime() - postDate.getTime()) / (1000 * 60 * 60 * 24));
        return daysDiff <= 7;
      }) || [];

      const suggestions = [];

      // Suggestion 1: Posting frequency
      if (recentPosts.length === 0) {
        suggestions.push({
          id: 'post_frequency',
          type: 'timing',
          icon: Clock,
          title: 'Increase Posting Frequency',
          description: 'You haven\'t posted in the last 7 days. Consistent posting boosts engagement!',
          action: 'Create Post',
          actionFn: () => navigate(`${basePath}/marketing/create`)
        });
      }

      // Suggestion 2: Treatment diversity
      const treatmentTypes = posts?.map(p => p.treatment_type).filter(Boolean) || [];
      const uniqueTreatments = new Set(treatmentTypes);
      
      if (uniqueTreatments.size < 3 && posts && posts.length > 5) {
        suggestions.push({
          id: 'treatment_diversity',
          type: 'treatment',
          icon: Sparkles,
          title: 'Showcase Treatment Variety',
          description: 'Diversify your content by featuring different treatment types to reach a wider audience.',
          action: 'Browse Patients',
          actionFn: () => navigate(`${basePath}/marketing/bulk`)
        });
      }

      // Suggestion 3: Bulk creation
      if (posts && posts.length < 10) {
        suggestions.push({
          id: 'bulk_creation',
          type: 'timing',
          icon: TrendingUp,
          title: 'Try Bulk Creation',
          description: 'Save time by generating multiple posts at once with our bulk creation feature.',
          action: 'Start Bulk Creation',
          actionFn: () => navigate(`${basePath}/marketing/bulk`)
        });
      }

      // Suggestion 4: Optimal posting times (example)
      suggestions.push({
        id: 'optimal_timing',
        type: 'timing',
        icon: Clock,
        title: 'Optimal Posting Time',
        description: 'Best engagement typically happens Tuesday-Thursday, 10 AM - 2 PM.',
        action: 'Schedule Post',
        actionFn: () => navigate(`${basePath}/marketing/create`)
      });

      return suggestions.slice(0, 3); // Show top 3 suggestions
    },
    enabled: doctorIds.length > 0
  });

  const dismissMutation = useMutation({
    mutationFn: async (suggestionId: string) => {
      return suggestionId;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['content-suggestions'] });
    }
  });

  if (!suggestions || suggestions.length === 0) {
    return null;
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground mb-2">
        <Lightbulb className="h-3.5 w-3.5" />
        <span>AI Suggestions</span>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {suggestions.map((suggestion: any) => (
          <Card key={suggestion.id} variant="minimal" className="p-3 hover:border-primary/50 transition-colors relative border">
            <Button
              size="icon"
              variant="ghost"
              className="h-5 w-5 absolute top-2 right-2"
              onClick={() => dismissMutation.mutate(suggestion.id)}
            >
              <X className="h-3 w-3" />
            </Button>
            <div className="flex items-start gap-2 mb-2">
              <div className="p-1.5 rounded bg-primary/10">
                <suggestion.icon className="h-3.5 w-3.5 text-primary" />
              </div>
              <h4 className="text-xs font-semibold flex-1">{suggestion.title}</h4>
            </div>
            <p className="text-xs text-muted-foreground mb-2 line-clamp-2">
              {suggestion.description}
            </p>
            <Button
              size="sm"
              variant="ghost"
              onClick={suggestion.actionFn}
              className="text-xs h-7 w-full"
            >
              {suggestion.action}
            </Button>
          </Card>
        ))}
      </div>
    </div>
  );
};
