import React, { useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Scissors, Wind, Droplets, Sparkles, RotateCcw, AlertCircle, Camera } from 'lucide-react';
import { Profile } from '@/integrations/supabase/types/profile-types';
import { useProfileHairAnalysis } from '@/hooks/useProfileHairAnalysis';
import { toast } from 'sonner';
import { EnhancedButton } from '@/components/ui/enhanced-button';
import { EnhancedCameraInterface } from '@/components/assessment/EnhancedCameraInterface';
import { PhotoVerificationInterface } from '@/components/assessment/PhotoVerificationInterface';
import { AssessmentResultCard } from '@/components/assessment/AssessmentResultCard';
import { AssessmentLoadingState } from '@/components/assessment/AssessmentLoadingState';
import { AssessmentEmptyState } from '@/components/assessment/AssessmentEmptyState';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { motion } from 'framer-motion';

interface HairAssessmentSectionProps {
  profile: Profile;
  onHairDataChange: (hairData: Partial<Profile>) => void;
  isLoading?: boolean;
}

export const HairAssessmentSection: React.FC<HairAssessmentSectionProps> = ({
  profile,
  onHairDataChange,
  isLoading = false
}) => {
  const [showCameraInterface, setShowCameraInterface] = useState(false);
  const [capturedPhoto, setCapturedPhoto] = useState<string | null>(null);
  const [showVerification, setShowVerification] = useState(false);
  const { analyzeProfileHair, isAnalyzing } = useProfileHairAnalysis();

  const hasProfilePhoto = !!profile.avatar_url;

  const handlePhotoCapture = async (imageBase64: string) => {
    if (!profile.id) {
      toast.error("Profile not found. Please try again.");
      return;
    }
    
    setCapturedPhoto(imageBase64);
    setShowCameraInterface(false);
    setShowVerification(true);
  };

  const handleVerificationComplete = async (passed: boolean) => {
    setShowVerification(false);
    
    if (!passed || !capturedPhoto) {
      setCapturedPhoto(null);
      toast.error("Verification failed. Please try again.");
      return;
    }

    if (!profile.id) {
      toast.error("Profile not found");
      return;
    }
    
    try {
      console.log('🔍 Starting profile hair analysis...');
      
      const analysis = await analyzeProfileHair(capturedPhoto, profile.id);
      
      if (analysis) {
        console.log('✅ Profile hair analysis completed, updating profile...');
        
        const hairData = extractHairDataFromProfileAnalysis(analysis);
        
        await onHairDataChange({
          ...hairData,
          hair_scan_completed: true,
          hair_scan_date: new Date().toISOString()
        });
        
        setCapturedPhoto(null);
        toast.success("Hair assessment completed successfully!");
      } else {
        toast.error("Analysis failed. Please try again.");
      }
    } catch (error) {
      console.error('❌ Profile hair analysis error:', error);
      toast.error("An error occurred during analysis. Please try again.");
      setCapturedPhoto(null);
    }
  };

  const extractHairDataFromProfileAnalysis = (analysis: any): Partial<Profile> => {
    console.log('📊 Processing profile hair analysis data:', analysis);
    
    try {
      const hairData: Partial<Profile> = {
        hair_type: analysis.hair_type,
        hair_density: analysis.hair_density,
        hair_porosity: analysis.hair_porosity,
        scalp_condition: analysis.scalp_condition,
        hair_concerns: analysis.hair_concerns || []
      };
      
      Object.keys(hairData).forEach(key => {
        if (hairData[key as keyof Profile] === undefined) {
          delete hairData[key as keyof Profile];
        }
      });
      
      console.log('📋 Extracted hair data from profile analysis:', hairData);
      return hairData;
      
    } catch (error) {
      console.error('❌ Error extracting hair data from profile analysis:', error);
      return {
        hair_type: 'normal' as const,
        hair_density: 'medium' as const,
        hair_porosity: 'normal' as const,
        scalp_condition: 'healthy' as const,
        hair_concerns: []
      };
    }
  };

  const handleStartAssessment = () => {
    if (!hasProfilePhoto) {
      toast.error("Please upload a profile photo first");
      return;
    }
    setShowCameraInterface(true);
  };

  const hairAssessmentCompleted = profile.hair_scan_completed || false;
  const lastAssessmentDate = profile.hair_scan_date;

  if (isAnalyzing) {
    return <AssessmentLoadingState category="hair" message="Analyzing your hair..." />;
  }

  if (showVerification && capturedPhoto && profile.avatar_url) {
    return (
      <PhotoVerificationInterface
        userId={profile.id}
        profilePhotoUrl={profile.avatar_url}
        assessmentPhotoBase64={capturedPhoto}
        assessmentType="hair"
        onVerificationComplete={handleVerificationComplete}
        onCancel={() => {
          setShowVerification(false);
          setCapturedPhoto(null);
        }}
      />
    );
  }

  if (showCameraInterface) {
    return (
      <EnhancedCameraInterface
        category="hair"
        onPhotoCapture={handlePhotoCapture}
        onCancel={() => setShowCameraInterface(false)}
        isAnalyzing={isAnalyzing}
      />
    );
  }

  if (!hasProfilePhoto) {
    return (
      <Card className="card-elevated">
        <CardContent className="p-6 space-y-4">
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-lg bg-destructive/10">
              <AlertCircle className="h-6 w-6 text-destructive" />
            </div>
            <div>
              <h3 className="font-semibold text-lg">Profile Photo Required</h3>
              <p className="text-sm text-muted-foreground">Upload a photo to unlock assessments</p>
            </div>
          </div>
          <Alert>
            <Camera className="h-4 w-4" />
            <AlertDescription>
              You must upload a profile photo before taking hair assessments. 
              This ensures accurate verification and personalized analysis.
              Go to the top of the page to upload your photo.
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>
    );
  }

  if (!hairAssessmentCompleted) {
    return (
      <AssessmentEmptyState
        category="hair"
        onStartAssessment={handleStartAssessment}
        isLoading={isLoading}
      />
    );
  }

  const resultData = [
    {
      icon: Scissors,
      label: 'Hair Type',
      value: profile.hair_type || 'Not assessed',
    },
    {
      icon: Wind,
      label: 'Hair Density',
      value: profile.hair_density || 'Not assessed',
    },
    {
      icon: Droplets,
      label: 'Hair Porosity',
      value: profile.hair_porosity || 'Not assessed',
    },
    {
      icon: Sparkles,
      label: 'Scalp Condition',
      value: profile.scalp_condition || 'Not assessed',
    },
    ...(profile.hair_concerns && profile.hair_concerns.length > 0
      ? [{
          icon: AlertCircle,
          label: 'Primary Concerns',
          value: profile.hair_concerns.slice(0, 2).join(', '),
          description: profile.hair_concerns.length > 2 
            ? `+${profile.hair_concerns.length - 2} more concerns`
            : undefined,
        }]
      : []),
  ];

  return (
    <Card className="card-elevated overflow-hidden h-full">
      <div className="bg-gradient-to-br from-category-hair/10 to-category-hair/5 border-b border-category-hair/20 p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-lg bg-category-hair-light">
              <Sparkles className="h-4 w-4 text-category-hair" />
            </div>
            <div>
              <h3 className="text-base font-semibold">Hair Assessment</h3>
              {lastAssessmentDate && (
                <p className="text-xs text-muted-foreground">
                  {new Date(lastAssessmentDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                </p>
              )}
            </div>
          </div>
          
          <EnhancedButton
            onClick={handleStartAssessment}
            disabled={isAnalyzing || isLoading}
            variant="outline"
            size="sm"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </EnhancedButton>
        </div>
      </div>

      <CardContent className="p-4">
        <motion.div 
          className="grid grid-cols-1 gap-3"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.2 }}
        >
          {resultData.map((result, index) => (
            <AssessmentResultCard
              key={index}
              {...result}
              category="hair"
              index={index}
            />
          ))}
        </motion.div>
      </CardContent>
    </Card>
  );
};
