import React from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { User, Sparkles, ArrowRight, Info } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Profile } from '@/integrations/supabase/types/profile-types';

interface PersonalizationBannerProps {
  profile: Profile | null;
  className?: string;
}

export const PersonalizationBanner: React.FC<PersonalizationBannerProps> = ({ 
  profile, 
  className = "" 
}) => {
  const navigate = useNavigate();

  // Check if user needs to complete skin profile
  const needsSkinProfile = !profile?.skin_scan_completed || !profile?.skin_type || !profile?.skin_tone;
  
  // Don't show if profile is complete
  if (!needsSkinProfile) {
    return null;
  }

  const handleCompleteProfile = () => {
    navigate('/profile');
  };

  return (
    <Alert className={`border-primary/20 bg-primary/5 ${className}`}>
      <Info className="h-4 w-4" />
      <AlertDescription className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-primary" />
            <span className="font-medium">Get Personalized Analysis</span>
          </div>
          <span className="text-sm text-muted-foreground">
            Complete your skin profile for tailored cosmetic recommendations based on your skin type, concerns, and preferences.
          </span>
        </div>
        <Button 
          onClick={handleCompleteProfile}
          size="sm"
          className="flex items-center gap-2 ml-4"
        >
          <User className="h-3 w-3" />
          Complete Profile
          <ArrowRight className="h-3 w-3" />
        </Button>
      </AlertDescription>
    </Alert>
  );
};