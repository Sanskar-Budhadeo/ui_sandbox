import React from 'react';
import { User, Calendar, Shield, Activity } from 'lucide-react';
import { format } from 'date-fns';
import { cn } from '@/lib/utils';
import { MEDIKNO_LOGO_URL } from '@/lib/constants';

interface ClinicalHeaderProps {
  patientId?: string;
  patientName?: string;
  analysisDate: string;
  overallScore: number;
  imageQuality: number;
  confidencePercentage: number;
  clinicName?: string;
  clinicLogoUrl?: string | null;
}

export const ClinicalHeader: React.FC<ClinicalHeaderProps> = ({
  patientId,
  patientName: providedName,
  analysisDate,
  overallScore,
  imageQuality,
  confidencePercentage,
  clinicName,
  clinicLogoUrl
}) => {
  const displayName = providedName || 'Patient';

  const getScoreColor = (score: number) => {
    if (score >= 85) return 'from-emerald-500 to-green-600';
    if (score >= 70) return 'from-blue-500 to-cyan-600';
    if (score >= 50) return 'from-yellow-500 to-orange-500';
    return 'from-red-500 to-red-600';
  };

  return (
    <div className="bg-gradient-to-r from-indigo-600 to-purple-600 text-white p-6 print:bg-white print:text-gray-900 print:border-b print:border-gray-300">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          {/* Clinic Logo */}
          {clinicLogoUrl ? (
            <img 
              src={clinicLogoUrl} 
              alt={`${clinicName || 'Clinic'} Logo`}
              className="h-14 w-auto object-contain print:h-12"
            />
          ) : (
            <div className="w-14 h-14 bg-white/20 rounded-xl flex items-center justify-center backdrop-blur-sm print:bg-gray-200">
              <User className="w-7 h-7 print:text-gray-700" />
            </div>
          )}
          <div>
            <h1 className="text-2xl font-bold print:text-xl">{displayName}</h1>
            <p className="text-indigo-100 text-sm flex items-center gap-2 print:text-gray-600">
              <Calendar className="w-3.5 h-3.5" />
              {format(new Date(analysisDate), 'MMM dd, yyyy')}
              {patientId && <span className="ml-2 font-mono">• ID: {patientId}</span>}
              {clinicName && <span className="ml-2">• {clinicName}</span>}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-6">
          {/* Medikno Logo */}
          <img 
            src={MEDIKNO_LOGO_URL} 
            alt="Medikno"
            className="h-12 w-auto object-contain print:h-10"
          />
          
          <div className="flex items-center gap-4">
            <div className="text-right">
              <div className={cn(
                'text-4xl font-black bg-gradient-to-r bg-clip-text text-transparent print:text-gray-900',
                getScoreColor(overallScore)
              )}>
                {Math.round(overallScore)}
              </div>
              <div className="text-xs text-indigo-200 print:text-gray-600">Overall Score</div>
            </div>

            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-2 text-xs bg-white/10 px-3 py-1 rounded-full print:bg-gray-100 print:text-gray-700">
                <Shield className="w-3 h-3" />
                <span>{confidencePercentage}% confidence</span>
              </div>
              <div className="flex items-center gap-2 text-xs bg-white/10 px-3 py-1 rounded-full print:bg-gray-100 print:text-gray-700">
                <Activity className="w-3 h-3" />
                <span>Quality: {imageQuality}/10</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
