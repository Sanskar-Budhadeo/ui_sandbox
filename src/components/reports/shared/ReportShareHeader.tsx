import React from 'react';
import { motion } from 'framer-motion';
import { MediKnoLogo } from '@/components/mobile/MediknoLogo';
import { Calendar, User } from 'lucide-react';
import { format } from 'date-fns';

interface ReportShareHeaderProps {
  reportTitle: string;
  patientName?: string;
  reportDate?: string;
  reportType?: string;
}

export const ReportShareHeader: React.FC<ReportShareHeaderProps> = ({
  reportTitle,
  patientName,
  reportDate,
  reportType,
}) => {
  const formattedDate = reportDate
    ? format(new Date(reportDate), 'MMM d, yyyy')
    : format(new Date(), 'MMM d, yyyy');

  return (
    <motion.div
      initial={{ opacity: 0, y: -12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
      className="relative overflow-hidden rounded-2xl border border-border/50 bg-card print:border-gray-300"
    >
      {/* Gradient accent top */}
      <div className="h-1 bg-gradient-to-r from-primary via-primary/70 to-scoring-excellent print:bg-gray-300" />

      <div className="px-6 py-4 flex items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="p-2 rounded-xl bg-primary/8 border border-primary/15">
            <MediKnoLogo size="sm" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-foreground leading-tight">{reportTitle}</h1>
            {reportType && (
              <span className="text-[10px] font-semibold uppercase tracking-wider text-primary/70">
                {reportType}
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-4 text-xs text-muted-foreground">
          {patientName && (
            <span className="flex items-center gap-1.5">
              <User className="w-3.5 h-3.5" />
              {patientName}
            </span>
          )}
          <span className="flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5" />
            {formattedDate}
          </span>
        </div>
      </div>

      {/* Bottom branding */}
      <div className="px-6 pb-3">
        <div className="premium-divider" />
        <p className="text-[9px] text-muted-foreground/60 mt-2 text-right font-medium tracking-wide">
          Powered by MediKno AI
        </p>
      </div>
    </motion.div>
  );
};
