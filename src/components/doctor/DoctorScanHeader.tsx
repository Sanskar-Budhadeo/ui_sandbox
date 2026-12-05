
import React from 'react';
import { ArrowLeft, User, Calendar, Clock, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ProductCategory } from '@/components/reports/types';

interface Patient {
  id: string;
  patient: {
    id: string;
    full_name: string;
    email: string;
    phone?: string;
    medical_conditions?: string[];
    allergies?: string[];
  };
  consent_given: boolean;
  created_at: string;
}

interface DoctorScanHeaderProps {
  category: ProductCategory;
  patient: Patient;
  sessionData?: any;
  sessionType?: string | null;
  analysisTypeName?: string; // Add this to pass the actual analysis type name
  onBack: () => void;
}

export const DoctorScanHeader = ({ 
  category, 
  patient, 
  sessionData, 
  sessionType,
  analysisTypeName, // Accept the actual analysis type name
  onBack 
}: DoctorScanHeaderProps) => {
  const getCategoryTitle = () => {
    // Use the provided analysis type name if available
    if (analysisTypeName) return analysisTypeName;
    
    switch (category) {
      case 'skin': return 'Face Analysis';
      case 'hair': return 'Hair Analysis';
      case 'medicine': return 'Medicine Analysis';
      case 'cosmetic': return 'Cosmetic Analysis';
      default: return 'Medical Analysis';
    }
  };

  const getCategoryColor = () => {
    switch (category) {
      case 'skin': return 'text-green-700 bg-green-100 border-green-200';
      case 'hair': return 'text-amber-700 bg-amber-100 border-amber-200';
      case 'medicine': return 'text-purple-700 bg-purple-100 border-purple-200';
      case 'cosmetic': return 'text-blue-700 bg-blue-100 border-blue-200';
      default: return 'text-gray-700 bg-gray-100 border-gray-200';
    }
  };

  const getSessionTypeDisplay = () => {
    if (!sessionType) return null;
    
    const types: Record<string, { label: string; color: string }> = {
      'baseline': { label: 'Baseline', color: 'bg-blue-100 text-blue-800 border-blue-200' },
      'follow_up': { label: 'Follow-up', color: 'bg-green-100 text-green-800 border-green-200' },
      'emergency': { label: 'Emergency', color: 'bg-red-100 text-red-800 border-red-200' },
      'consultation': { label: 'Consultation', color: 'bg-purple-100 text-purple-800 border-purple-200' }
    };
    
    return types[sessionType] || { label: sessionType, color: 'bg-gray-100 text-gray-800 border-gray-200' };
  };

  const sessionTypeInfo = getSessionTypeDisplay();

  return (
    <div className="fixed top-0 left-0 right-0 bg-black/90 backdrop-blur-sm border-b border-white/20 z-nav h-12">
      <div className="px-2 py-0.5 h-full flex items-center">
        <div className="w-full flex items-center justify-between">
          {/* Left section - Back button and patient name */}
          <div className="flex items-center space-x-2">
            <Button variant="outline" size="sm" onClick={onBack} className="text-white border-white/20 bg-black/40 hover:bg-white/10 text-xs h-6 px-2">
              <ArrowLeft className="w-3 h-3 mr-1" />
              Back
            </Button>
            
            <div className="flex items-center space-x-1">
              <h1 className="text-sm font-medium text-white">
                {patient.patient.full_name}
              </h1>
              <Badge variant="outline" className="text-xs font-medium border-white/20 bg-white/10 text-white px-1 py-0">
                {getCategoryTitle()}
              </Badge>
            </div>
          </div>

          {/* Right section - Session info only */}
          <div className="flex items-center space-x-1">
            {sessionTypeInfo && (
              <Badge variant="outline" className="border-white/20 bg-white/10 text-white font-medium text-xs px-1 py-0">
                {sessionTypeInfo.label}
              </Badge>
            )}
            
            {sessionData && (
              <div className="flex items-center space-x-1 text-xs text-white/80">
                <Clock className="w-3 h-3" />
                <span>{new Date(sessionData.created_at).toLocaleDateString()}</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
