import React from 'react';
import { motion } from 'framer-motion';
import { FileText, Calendar, User, Clock, Shield } from 'lucide-react';
import { format } from 'date-fns';
import { Badge } from '@/components/ui/badge';

interface ProfessionalReportHeaderProps {
  reportType: string;
  patientId: string;
  createdAt: string;
  subtitle?: string;
  status?: 'draft' | 'final' | 'reviewed';
  reviewedBy?: string;
}

export const ProfessionalReportHeader: React.FC<ProfessionalReportHeaderProps> = ({
  reportType,
  patientId,
  createdAt,
  subtitle = "AI-Powered Clinical Assessment",
  status = 'final',
  reviewedBy
}) => {
  const getStatusColor = (status: string) => {
    switch (status) {
      case 'final': return 'bg-scoring-excellent text-white';
      case 'reviewed': return 'bg-scoring-good text-white';
      default: return 'bg-scoring-average text-white';
    }
  };

  return (
    <motion.div 
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-card border border-border rounded-lg p-6 mb-6 shadow-sm"
    >
      {/* Header Row */}
      <div className="flex justify-between items-start mb-4">
        <div className="flex items-center space-x-4">
          <div className="bg-primary/10 p-3 rounded-lg">
            <FileText className="w-6 h-6 text-primary" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-foreground mb-1">{reportType}</h1>
            <p className="text-sm text-muted-foreground">{subtitle}</p>
          </div>
        </div>
        <Badge className={getStatusColor(status)} variant="secondary">
          <Shield className="w-3 h-3 mr-1" />
          {status.toUpperCase()}
        </Badge>
      </div>

      {/* Metadata Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4 border-t border-border">
        <div className="flex items-center space-x-2 text-sm">
          <Calendar className="w-4 h-4 text-muted-foreground" />
          <span className="text-muted-foreground">Generated:</span>
          <span className="font-medium text-foreground">
            {format(new Date(createdAt), 'MMM dd, yyyy HH:mm')}
          </span>
        </div>
        
        <div className="flex items-center space-x-2 text-sm">
          <User className="w-4 h-4 text-muted-foreground" />
          <span className="text-muted-foreground">Patient ID:</span>
          <span className="font-mono font-medium text-foreground">
            {patientId.slice(0, 12)}...
          </span>
        </div>

        {reviewedBy && (
          <div className="flex items-center space-x-2 text-sm">
            <Clock className="w-4 h-4 text-muted-foreground" />
            <span className="text-muted-foreground">Reviewed by:</span>
            <span className="font-medium text-foreground">{reviewedBy}</span>
          </div>
        )}
      </div>
    </motion.div>
  );
};