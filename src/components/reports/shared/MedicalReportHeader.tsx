import React from 'react';
import { motion } from 'framer-motion';
import { FileText, Calendar, User } from 'lucide-react';
import { format } from 'date-fns';

interface MedicalReportHeaderProps {
  reportType: string;
  patientId: string;
  createdAt: string;
  subtitle?: string;
}

export const MedicalReportHeader: React.FC<MedicalReportHeaderProps> = ({
  reportType,
  patientId,
  createdAt,
  subtitle = "Advanced AI-Powered Assessment"
}) => {
  return (
    <motion.div 
      initial={{ opacity: 0, y: -20 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-gradient-to-r from-primary to-primary/80 text-white p-6 rounded-t-xl"
    >
      <div className="flex justify-between items-start">
        <div className="flex items-center space-x-4">
          <div className="bg-white/20 p-3 rounded-lg">
            <FileText className="w-8 h-8" />
          </div>
          <div>
            <h1 className="text-2xl font-bold">{reportType}</h1>
            <p className="text-primary-foreground/80 mt-1">{subtitle}</p>
          </div>
        </div>
        <div className="text-right text-sm">
          <div className="flex items-center space-x-2 mb-2">
            <Calendar className="w-4 h-4" />
            <span>{format(new Date(createdAt), 'MMM dd, yyyy')}</span>
          </div>
        </div>
      </div>
    </motion.div>
  );
};