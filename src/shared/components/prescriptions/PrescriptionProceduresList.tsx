import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Syringe, Calendar, CheckCircle, Clock, Plus, ExternalLink, Loader2 } from 'lucide-react';
import { usePrescriptionProcedures, MatchedProcedure, PrescribedProcedure } from '@/hooks/usePrescriptionProcedures';
import { CreateBookingFromProcedureDialog } from './CreateBookingFromProcedureDialog';
import { cn } from '@/lib/utils';

interface PrescriptionProceduresListProps {
  prescriptionId: string;
  prescriptionNumber: string;
  patientId: string;
  doctorId: string;
  procedures: PrescribedProcedure[];
  branchId?: string;
  readOnly?: boolean;
  compact?: boolean;
  onBookingCreated?: () => void;
}

export const PrescriptionProceduresList: React.FC<PrescriptionProceduresListProps> = ({
  prescriptionId,
  prescriptionNumber,
  patientId,
  doctorId,
  procedures,
  branchId,
  readOnly = false,
  compact = false,
  onBookingCreated
}) => {
  const { getMatchedProcedures, isLoading } = usePrescriptionProcedures();
  const [matchedProcedures, setMatchedProcedures] = useState<MatchedProcedure[]>([]);
  const [selectedProcedure, setSelectedProcedure] = useState<{ procedure: PrescribedProcedure; index: number } | null>(null);
  const [showBookingDialog, setShowBookingDialog] = useState(false);

  useEffect(() => {
    if (prescriptionId && doctorId && procedures.length > 0) {
      loadMatchedProcedures();
    } else {
      // If no prescription ID yet, just show procedures without matching
      setMatchedProcedures(procedures.map((p, i) => ({ ...p, index: i })));
    }
  }, [prescriptionId, doctorId, procedures]);

  const loadMatchedProcedures = async () => {
    const matched = await getMatchedProcedures(prescriptionId, doctorId);
    if (matched.length > 0) {
      setMatchedProcedures(matched);
    } else {
      // Fallback to show procedures without matching info
      setMatchedProcedures(procedures.map((p, i) => ({ ...p, index: i })));
    }
  };

  const handleCreateBooking = (procedure: PrescribedProcedure, index: number) => {
    setSelectedProcedure({ procedure, index });
    setShowBookingDialog(true);
  };

  const handleBookingSuccess = () => {
    loadMatchedProcedures();
    onBookingCreated?.();
  };

  if (!procedures || procedures.length === 0) {
    return null;
  }

  const getStatusBadge = (proc: MatchedProcedure) => {
    if (proc.bookingId) {
      if (proc.bookingStatus === 'completed') {
        return (
          <Badge variant="default" className="bg-scoring-good text-white gap-1">
            <CheckCircle className="h-3 w-3" />
            Completed
          </Badge>
        );
      }
      if (proc.bookingStatus === 'in_progress') {
        return (
          <Badge variant="secondary" className="gap-1 bg-category-cosmetic/20 text-category-cosmetic">
            <Clock className="h-3 w-3" />
            {proc.completedSessions}/{proc.totalSessions} Done
          </Badge>
        );
      }
      if (proc.bookingStatus === 'scheduled') {
        return (
          <Badge variant="secondary" className="gap-1">
            <Calendar className="h-3 w-3" />
            Scheduled
          </Badge>
        );
      }
    }
    return null;
  };

  if (compact) {
    return (
      <div className="space-y-2">
        <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
          <Syringe className="h-4 w-4" />
          Recommended Procedures ({procedures.length})
        </div>
        <div className="flex flex-wrap gap-2">
          {matchedProcedures.map((proc, idx) => (
            <Badge 
              key={idx} 
              variant={proc.bookingId ? 'default' : 'outline'}
              className={cn(
                "gap-1",
                proc.bookingId && proc.bookingStatus === 'completed' && 'bg-scoring-good',
                proc.bookingId && proc.bookingStatus === 'in_progress' && 'bg-category-cosmetic/20 text-category-cosmetic border-category-cosmetic',
                proc.bookingId && proc.bookingStatus === 'scheduled' && 'bg-primary/10 text-primary border-primary'
              )}
            >
              {proc.name}
              {proc.sessions && <span className="opacity-70">({proc.sessions})</span>}
              {proc.bookingId && <CheckCircle className="h-3 w-3 ml-1" />}
            </Badge>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h4 className="text-sm font-medium flex items-center gap-2">
          <Syringe className="h-4 w-4 text-category-medicine" />
          Recommended Procedures
        </h4>
        {isLoading && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
      </div>

      <div className="space-y-2">
        {matchedProcedures.map((proc, idx) => (
          <div 
            key={idx} 
            className={cn(
              "p-3 rounded-lg border transition-colors",
              proc.bookingId ? 'bg-muted/30' : 'bg-card hover:bg-muted/50'
            )}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-medium text-sm">{proc.name}</span>
                  {proc.type && (
                    <Badge variant="outline" className="text-xs">{proc.type}</Badge>
                  )}
                  {getStatusBadge(proc)}
                </div>
                
                <div className="flex flex-wrap gap-3 mt-1.5 text-xs text-muted-foreground">
                  {proc.frequency && (
                    <span className="flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {proc.frequency}
                    </span>
                  )}
                  {proc.sessions && (
                    <span>{proc.sessions} sessions</span>
                  )}
                </div>

                {proc.instructions && (
                  <p className="text-xs text-muted-foreground mt-1 line-clamp-1">
                    {proc.instructions}
                  </p>
                )}

                {/* Progress bar for in-progress bookings */}
                {proc.bookingId && proc.bookingStatus === 'in_progress' && proc.totalSessions && (
                  <div className="mt-2">
                    <Progress 
                      value={(proc.completedSessions || 0) / proc.totalSessions * 100} 
                      className="h-1.5"
                    />
                  </div>
                )}
              </div>

              {/* Actions */}
              {!readOnly && (
                <div className="shrink-0">
                  {proc.bookingId ? (
                    <Button size="sm" variant="ghost" className="h-8 text-xs gap-1">
                      <ExternalLink className="h-3 w-3" />
                      View
                    </Button>
                  ) : (
                    <Button 
                      size="sm" 
                      variant="outline" 
                      className="h-8 text-xs gap-1"
                      onClick={() => handleCreateBooking(proc, proc.index)}
                    >
                      <Plus className="h-3 w-3" />
                      Book Now
                    </Button>
                  )}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Booking Dialog */}
      {selectedProcedure && (
        <CreateBookingFromProcedureDialog
          open={showBookingDialog}
          onOpenChange={setShowBookingDialog}
          prescriptionId={prescriptionId}
          prescriptionNumber={prescriptionNumber}
          patientId={patientId}
          doctorId={doctorId}
          procedure={selectedProcedure.procedure}
          procedureIndex={selectedProcedure.index}
          branchId={branchId}
          onSuccess={handleBookingSuccess}
        />
      )}
    </div>
  );
};
