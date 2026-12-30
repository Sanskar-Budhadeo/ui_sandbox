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
    <Card className="rounded-xl border border-neutral-200 bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)] space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Lightbulb className="h-4 w-4 text-neutral-800" />
          <h2 className="text-sm font-semibold text-neutral-950">AI Suggestions</h2>
        </div>
        <span className="text-[11px] text-neutral-500">{suggestions.length} recommendations</span>
      </div>
      <div className="divide-y divide-neutral-100 rounded-lg border border-neutral-200 bg-[#FAF8F4]/40">
        {suggestions.map((suggestion: any) => (
          <div
            key={suggestion.id}
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 p-3 hover:bg-[#FAF8F4] transition-colors"
          >
            <div className="flex items-start gap-2.5 min-w-0">
              <div className="p-1.5 rounded-md bg-white border border-neutral-200 shrink-0 mt-0.5">
                <suggestion.icon className="h-3.5 w-3.5 text-neutral-800" />
              </div>
              <div className="min-w-0">
                <h4 className="text-xs font-semibold text-neutral-950">{suggestion.title}</h4>
                <p className="text-xs text-neutral-500 mt-0.5 leading-snug">
                  {suggestion.description}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
              <Button
                size="sm"
                variant="outline"
                onClick={suggestion.actionFn}
                className="h-7 px-2.5 rounded-md border-neutral-200 bg-white text-neutral-900 hover:bg-neutral-950 hover:text-white hover:border-neutral-950 transition-all duration-150 text-xs font-medium"
              >
                {suggestion.action}
              </Button>
              <Button
                size="icon"
                variant="ghost"
                className="h-7 w-7 rounded-md text-neutral-400 hover:text-neutral-950 hover:bg-neutral-100"
                onClick={() => dismissMutation.mutate(suggestion.id)}
                aria-label={`Dismiss ${suggestion.title}`}
              >
                <X className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
};
