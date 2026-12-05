import React from 'react';
import { Calendar, User, Activity, FileText } from 'lucide-react';
import { format } from 'date-fns';

interface ReportHeaderProps {
  patientId: string;
  patientName?: string;
  patientAge?: number;
  patientGender?: string;
  analysisDate: string;
  analysisId: string;
}

export const ReportHeader: React.FC<ReportHeaderProps> = ({
  patientId,
  patientName,
  patientAge,
  patientGender,
  analysisDate,
  analysisId
}) => {
  const displayName = patientName || 'Patient';
  
  // Safely parse and validate the date
  const parsedDate = analysisDate ? new Date(analysisDate) : new Date();
  const isValidDate = parsedDate instanceof Date && !isNaN(parsedDate.getTime());
  const formattedDate = isValidDate 
    ? format(parsedDate, "MMMM d, yyyy 'at' h:mm a")
    : format(new Date(), "MMMM d, yyyy 'at' h:mm a");

  return (
    <header className="bg-gradient-to-r from-background via-muted/20 to-background px-8 py-8 border-b border-border print:border-b print:py-4">
      <div className="flex justify-between items-start gap-6">
        {/* Left: Clinic Logo Placeholder */}
        <div className="flex items-center">
          <div className="w-16 h-16 bg-primary/10 rounded-2xl flex items-center justify-center print:w-12 print:h-12">
            <FileText className="w-8 h-8 text-primary print:w-6 print:h-6" />
          </div>
        </div>

        {/* Center: Report Info */}
        <div className="flex-1">
          <div className="mb-4">
            <h1 className="text-4xl font-bold bg-gradient-to-r from-foreground to-muted-foreground bg-clip-text text-transparent print:text-2xl print:text-foreground">
              Facial Skin Analysis Report
            </h1>
            <p className="text-xl text-muted-foreground font-medium print:text-base">
              {displayName}
              {patientAge && ` • ${patientAge} years`}
              {patientGender && ` • ${patientGender}`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground print:text-xs">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 print:w-3 print:h-3" />
              <span className="font-medium">
                {formattedDate}
              </span>
            </div>
            <div className="flex items-center gap-2 bg-green-50 px-3 py-1.5 rounded-full border border-green-200 print:bg-transparent print:border-gray-300">
              <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse print:animate-none"></div>
              <span className="text-green-700 font-semibold print:text-gray-700">Analysis Complete</span>
            </div>
            <div className="flex items-center gap-2 bg-muted/50 px-3 py-1.5 rounded-full print:bg-transparent print:border print:border-gray-300">
              <User className="w-4 h-4 print:w-3 print:h-3" />
              <span className="font-medium">ID: {patientId || 'Not recorded'}</span>
            </div>
            <div className="flex items-center gap-2 bg-muted/50 px-3 py-1.5 rounded-full print:bg-transparent print:border print:border-gray-300">
              <Activity className="w-4 h-4 print:w-3 print:h-3" />
              <span className="font-medium">Report ID: {analysisId?.slice(-8) || 'N/A'}</span>
            </div>
          </div>
        </div>

        {/* Right: Medikno Logo */}
        <div className="flex items-center">
          <span className="text-2xl font-bold text-foreground tracking-tight">Medikno</span>
        </div>
      </div>
    </header>
  );
};
