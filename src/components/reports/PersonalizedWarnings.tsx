
import { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Shield, AlertCircle, AlertTriangle, Loader2, User } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/consumer/hooks/useAuth";
import { Warning } from './types/reportTypes';

interface UserProfile {
  allergies: string[];
  medicalConditions: string[];
}

interface PersonalizedWarningsProps {
  warnings?: Warning[];
  userProfile?: UserProfile;
  isLoading?: boolean;
  reportId?: string;
}

export const PersonalizedWarnings = ({ 
  warnings: propWarnings,
  userProfile: propUserProfile,
  isLoading: isPropLoading = false,
  reportId
}: PersonalizedWarningsProps) => {
  const { user } = useAuth();
  
  // Fetch user profile if not provided
  const { data: userProfile, isLoading: isProfileLoading } = useQuery({
    queryKey: ['user-profile'],
    queryFn: async () => {
      if (!user?.id) return null;
      
      const { data, error } = await supabase
        .from('profiles')
        .select('allergies, medical_conditions')
        .eq('id', user.id)
        .single();
        
      if (error) {
        console.error('Error fetching user profile:', error);
        return null;
      }
      
      return data ? {
        allergies: data.allergies || [],
        medicalConditions: data.medical_conditions || []
      } : null;
    },
    enabled: !!user?.id && !propUserProfile,
  });

  // Helper function to validate warning type
  const validateWarningType = (type: string): 'critical' | 'moderate' | 'mild' => {
    if (type === 'critical' || type === 'moderate' || type === 'mild') {
      return type;
    }
    // Default to mild if invalid type
    console.warn(`Invalid warning type: ${type}, defaulting to 'mild'`);
    return 'mild';
  };

  // Helper function to validate warning source
  const validateWarningSource = (source: string): 'allergy' | 'condition' | 'medication' | 'other' => {
    if (source === 'allergy' || source === 'condition' || source === 'medication' || source === 'other') {
      return source;
    }
    // Default to other if invalid source
    console.warn(`Invalid warning source: ${source}, defaulting to 'other'`);
    return 'other';
  };

  // Use provided warnings if available, otherwise fetch from DB
  const { data: dbWarnings, isLoading: isWarningsLoading } = useQuery({
    queryKey: ['warnings', reportId],
    queryFn: async () => {
      if (!reportId) return [];
      
      const { data, error } = await supabase
        .from('personalized_warnings')
        .select('*')
        .eq('report_id', reportId);
        
      if (error) {
        console.error('Error fetching warnings:', error);
        return [];
      }
      
      // Type casting and validation
      return (data || []).map((warning): Warning => ({
        id: warning.id,
        type: validateWarningType(warning.type),
        message: warning.message,
        source: validateWarningSource(warning.source),
      }));
    },
    enabled: !!reportId && !propWarnings,
  });

  // Use profile from props or from query
  const profile = propUserProfile || userProfile;
  
  // Use warnings from props or from query
  const warnings = propWarnings || dbWarnings || [];
  
  // Determine if we're loading
  const isLoading = isPropLoading || isProfileLoading || isWarningsLoading;

  // If no warnings and no profile, don't render the component
  if (!isLoading && warnings.length === 0 && (!profile || ((!profile.allergies || profile.allergies.length === 0) && 
      (!profile.medicalConditions || profile.medicalConditions.length === 0)))) {
    return null;
  }

  return (
    <Card className="border-red-100">
      <CardHeader className="bg-red-50 pb-2">
        <CardTitle className="text-base flex items-center">
          <Shield className="mr-2 h-5 w-5 text-red-500" /> Personalized Health Alerts
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-4">
        {isLoading ? (
          <div className="flex justify-center items-center py-8">
            <Loader2 className="h-8 w-8 text-red-400 animate-spin" />
          </div>
        ) : warnings && warnings.length > 0 ? (
          <div className="space-y-4">
            {warnings.map((warning) => (
              <div 
                key={warning.id}
                className={`p-3 rounded-lg border flex items-start gap-3 ${
                  warning.type === 'critical' ? 'bg-red-50 border-red-200' :
                  warning.type === 'moderate' ? 'bg-amber-50 border-amber-200' :
                  'bg-blue-50 border-blue-200'
                }`}
              >
                {warning.type === 'critical' ? (
                  <AlertTriangle className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" />
                ) : warning.type === 'moderate' ? (
                  <AlertCircle className="w-5 h-5 text-amber-500 flex-shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="w-5 h-5 text-blue-500 flex-shrink-0 mt-0.5" />
                )}
                
                <div className="flex-1">
                  <div className="flex items-center justify-between mb-1">
                    <Badge className={`
                      ${warning.type === 'critical' ? 'bg-red-200 text-red-800' :
                        warning.type === 'moderate' ? 'bg-amber-200 text-amber-800' :
                        'bg-blue-200 text-blue-800'} 
                      font-medium border-none`}
                    >
                      {warning.type === 'critical' ? 'Critical' : 
                       warning.type === 'moderate' ? 'Moderate' : 'Information'}
                    </Badge>
                    
                    <Badge className="bg-white border border-gray-200 text-gray-700 font-normal text-xs">
                      {warning.source === 'allergy' ? 'Allergy' :
                       warning.source === 'condition' ? 'Medical Condition' :
                       warning.source === 'medication' ? 'Medication' : 'Other'}
                    </Badge>
                  </div>
                  
                  <p className={`text-sm ${
                    warning.type === 'critical' ? 'text-red-800' :
                    warning.type === 'moderate' ? 'text-amber-800' :
                    'text-blue-800'
                  }`}>
                    {warning.message}
                  </p>
                </div>
              </div>
            ))}
          </div>
        ) : profile && (profile.allergies?.length > 0 || profile.medicalConditions?.length > 0) ? (
          <div className="bg-blue-50 p-4 rounded-lg">
            <div className="flex items-center mb-4">
              <User className="w-5 h-5 text-blue-500 mr-2" />
              <p className="text-sm font-medium text-blue-700">Your health profile is available but no specific warnings found for this medication.</p>
            </div>
            
            <div className="space-y-3">
              {profile.allergies && profile.allergies.length > 0 && (
                <div>
                  <p className="text-xs font-medium text-blue-800 mb-1">Your Allergies:</p>
                  <div className="flex flex-wrap gap-1">
                    {profile.allergies.map((allergy, i) => (
                      <Badge key={i} variant="outline" className="bg-white font-normal text-xs">{allergy}</Badge>
                    ))}
                  </div>
                </div>
              )}
              
              {profile.medicalConditions && profile.medicalConditions.length > 0 && (
                <div>
                  <p className="text-xs font-medium text-blue-800 mb-1">Your Medical Conditions:</p>
                  <div className="flex flex-wrap gap-1">
                    {profile.medicalConditions.map((condition, i) => (
                      <Badge key={i} variant="outline" className="bg-white font-normal text-xs">{condition}</Badge>
                    ))}
                  </div>
                </div>
              )}
            </div>
            
            <p className="mt-4 text-xs text-blue-600">For more personalized advice, consult with your healthcare provider.</p>
          </div>
        ) : (
          <div className="bg-gray-50 p-4 rounded-lg text-center">
            <p className="text-sm text-gray-600">No personalized health information available. Complete your profile for personalized warnings.</p>
            
            <div className="mt-3">
              <Button variant="outline" size="sm">
                Complete Health Profile
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
};
