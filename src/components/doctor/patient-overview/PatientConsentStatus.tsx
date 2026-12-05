import React from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ShieldCheck, ShieldAlert, Clock, AlertTriangle } from 'lucide-react';
import { format } from 'date-fns';
import { motion } from 'framer-motion';
import { useConsentCoverage, type ConsentRowStatus } from '@/components/patient-profile/hooks/useConsentCoverage';

interface PatientConsentStatusProps {
  patientId: string;
}

const statusConfig: Record<ConsentRowStatus, { icon: React.ElementType; className: string; badge: string; label: string }> = {
  signed: { icon: ShieldCheck, className: 'text-scoring-excellent', badge: 'bg-scoring-excellent/10 text-scoring-excellent border-scoring-excellent/20', label: 'signed' },
  pending: { icon: Clock, className: 'text-scoring-average', badge: 'bg-scoring-average/10 text-scoring-average border-scoring-average/20', label: 'pending' },
  missing: { icon: AlertTriangle, className: 'text-scoring-poor', badge: 'bg-scoring-poor/10 text-scoring-poor border-scoring-poor/20', label: 'not started' },
  withdrawn: { icon: ShieldAlert, className: 'text-scoring-poor', badge: 'bg-scoring-poor/10 text-scoring-poor border-scoring-poor/20', label: 'withdrawn' },
  expired: { icon: ShieldAlert, className: 'text-muted-foreground', badge: 'bg-muted/30 text-muted-foreground', label: 'expired' },
};

export const PatientConsentStatus: React.FC<PatientConsentStatusProps> = ({ patientId }) => {
  const { rows, signedCount, pendingCount, missingCount } = useConsentCoverage(patientId);
  const visible = rows.slice(0, 5);

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.25 }}
    >
      <Card className="border-border rounded-xl overflow-hidden">
        <div className="h-1 bg-gradient-to-r from-scoring-excellent via-primary to-category-medicine" />
        <CardContent className="p-4 space-y-3">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-scoring-excellent/10 flex items-center justify-center">
              <ShieldCheck className="w-4 h-4 text-scoring-excellent" />
            </div>
            <h3 className="text-sm font-semibold text-foreground">Consent Status</h3>
            <div className="ml-auto flex gap-1.5">
              {signedCount > 0 && (
                <Badge variant="outline" className={`text-[10px] ${statusConfig.signed.badge}`}>
                  {signedCount} signed
                </Badge>
              )}
              {pendingCount > 0 && (
                <Badge variant="outline" className={`text-[10px] ${statusConfig.pending.badge}`}>
                  {pendingCount} pending
                </Badge>
              )}
              {missingCount > 0 && (
                <Badge variant="outline" className={`text-[10px] ${statusConfig.missing.badge}`}>
                  {missingCount} not started
                </Badge>
              )}
            </div>
          </div>

          {visible.length > 0 ? (
            <div className="space-y-2">
              {visible.map((row) => {
                const config = statusConfig[row.status];
                const Icon = config.icon;
                const when = row.signedAt || row.createdAt;
                return (
                  <div key={row.key} className="flex items-center gap-2.5 py-1.5 border-b border-border/50 last:border-0">
                    <Icon className={`w-4 h-4 flex-shrink-0 ${config.className}`} />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-foreground truncate">{row.name}</p>
                      <p className="text-[10px] text-muted-foreground">
                        {when ? format(new Date(when), 'dd MMM yyyy') : row.procedureName ? `For ${row.procedureName}` : 'Not sent yet'}
                      </p>
                    </div>
                    <Badge variant="outline" className={`text-[10px] capitalize ${config.badge}`}>
                      {config.label}
                    </Badge>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="text-center py-3">
              <ShieldCheck className="w-5 h-5 text-muted-foreground/30 mx-auto mb-1" />
              <p className="text-xs text-muted-foreground">No consent forms recorded</p>
            </div>
          )}
        </CardContent>
      </Card>
    </motion.div>
  );
};
