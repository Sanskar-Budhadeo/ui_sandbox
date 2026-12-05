import React, { useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Droplets, Sun, AlertCircle, Sparkles, RotateCcw, Camera } from 'lucide-react';
import { Profile } from '@/integrations/supabase/types/profile-types';
import { useProfileSkinAnalysis } from '@/hooks/useProfileSkinAnalysis';
import { toast } from 'sonner';
import { EnhancedButton } from '@/components/ui/enhanced-button';
import { EnhancedCameraInterface } from '@/components/assessment/EnhancedCameraInterface';
import { PhotoVerificationInterface } from '@/components/assessment/PhotoVerificationInterface';
import { AssessmentResultCard } from '@/components/assessment/AssessmentResultCard';
import { AssessmentLoadingState } from '@/components/assessment/AssessmentLoadingState';
import { AssessmentEmptyState } from '@/components/assessment/AssessmentEmptyState';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { motion } from 'framer-motion';

interface SkinAssessmentSectionProps {
  profile: Profile;
  onSkinDataChange: (skinData: Partial<Profile>) => void;
  isLoading?: boolean;
}

export const SkinAssessmentSection: React.FC<SkinAssessmentSectionProps> = ({
  profile,
  onSkinDataChange,
  isLoading = false
}) => {
  const [showCameraInterface, setShowCameraInterface] = useState(false);
  const [capturedPhoto, setCapturedPhoto] = useState<string | null>(null);
  const [showVerification, setShowVerification] = useState(false);
  const { analyzeProfileSkin, isAnalyzing } = useProfileSkinAnalysis();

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
      console.log('🔍 Starting profile skin analysis...');
      
      const analysis = await analyzeProfileSkin(capturedPhoto, profile.id);
      
      if (analysis) {
        console.log('✅ Profile skin analysis completed, updating profile...');
        
        const skinData = extractSkinDataFromProfileAnalysis(analysis);
        
        await onSkinDataChange({
          ...skinData,
          skin_scan_completed: true,
          skin_scan_date: new Date().toISOString()
        });
        
        setCapturedPhoto(null);
        toast.success("Skin assessment completed successfully!");
      } else {
        toast.error("Analysis failed. Please try again.");
      }
    } catch (error) {
      console.error('❌ Profile skin analysis error:', error);
      toast.error("An error occurred during analysis. Please try again.");
      setCapturedPhoto(null);
    }
  };

  const extractSkinDataFromProfileAnalysis = (analysis: any): Partial<Profile> => {
    console.log('📊 Processing profile analysis data:', analysis);
    
    try {
      const skinData: Partial<Profile> = {
        skin_type: analysis.skin_type,
        skin_tone: analysis.skin_tone,
        skin_shade: analysis.skin_shade,
        sensitivity_level: analysis.sensitivity_level,
        hydration_level: analysis.hydration_level,
        sebum_production: analysis.sebum_production,
        sun_sensitivity: analysis.sun_sensitivity,
        skin_concerns: analysis.skin_concerns || []
      };
      
      Object.keys(skinData).forEach(key => {
        if (skinData[key as keyof Profile] === undefined) {
          delete skinData[key as keyof Profile];
        }
      });
      
      console.log('📋 Extracted skin data from profile analysis:', skinData);
      return skinData;
      
    } catch (error) {
      console.error('❌ Error extracting skin data from profile analysis:', error);
      return {
        skin_type: 'normal' as const,
        skin_tone: 'medium' as const,
        sensitivity_level: 'medium' as const,
        hydration_level: 50,
        sebum_production: 'normal' as const,
        sun_sensitivity: 'medium' as const,
        skin_concerns: []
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

  if (isAnalyzing) {
    return <AssessmentLoadingState category="skin" message="Analyzing your skin..." />;
  }

  if (showVerification && capturedPhoto && profile.avatar_url) {
    return (
      <PhotoVerificationInterface
        userId={profile.id}
        profilePhotoUrl={profile.avatar_url}
        assessmentPhotoBase64={capturedPhoto}
        assessmentType="skin"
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
        category="skin"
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
              You must upload a profile photo before taking skin assessments. 
              This ensures accurate verification and personalized analysis.
              Go to the top of the page to upload your photo.
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>
    );
  }

  if (!profile.skin_scan_completed) {
    return (
      <AssessmentEmptyState
        category="skin"
        onStartAssessment={handleStartAssessment}
        isLoading={isLoading}
      />
    );
  }

  const lastAssessmentDate = profile.skin_scan_date;
  const resultData = [
    {
      icon: Droplets,
      label: 'Skin Type',
      value: profile.skin_type || 'Not assessed',
    },
    {
      icon: Sun,
      label: 'Skin Tone',
      value: profile.skin_tone || 'Not assessed',
    },
    ...(profile.skin_shade ? [{
      icon: Sparkles,
      label: 'Skin Shade',
      value: profile.skin_shade.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' '),
    }] : []),
    {
      icon: AlertCircle,
      label: 'Sensitivity',
      value: profile.sensitivity_level || 'Not assessed',
    },
    ...(profile.skin_concerns && profile.skin_concerns.length > 0
      ? [{
          icon: AlertCircle,
          label: 'Primary Concerns',
          value: profile.skin_concerns.slice(0, 2).join(', '),
          description: profile.skin_concerns.length > 2 
            ? `+${profile.skin_concerns.length - 2} more concerns`
            : undefined,
        }]
      : []),
  ];

  return (
    <Card className="card-elevated overflow-hidden h-full">
      <div className="bg-gradient-to-br from-category-skin/10 to-category-skin/5 border-b border-category-skin/20 p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-lg bg-category-skin-light">
              <Sparkles className="h-4 w-4 text-category-skin" />
            </div>
            <div>
              <h3 className="text-base font-semibold">Skin Assessment</h3>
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
              category="skin"
              index={index}
            />
          ))}
        </motion.div>
      </CardContent>
    </Card>
  );
};
