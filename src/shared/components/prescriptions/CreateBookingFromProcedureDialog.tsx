import React, { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Calendar, Clock, Loader2, AlertCircle, CheckCircle, Syringe } from 'lucide-react';
import { usePrescriptionProcedures, PrescribedProcedure } from '@/hooks/usePrescriptionProcedures';
import { format } from 'date-fns';

interface CreateBookingFromProcedureDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  prescriptionId: string;
  prescriptionNumber: string;
  patientId: string;
  doctorId: string;
  procedure: PrescribedProcedure;
  procedureIndex: number;
  branchId?: string;
  onSuccess?: (bookingId: string) => void;
}

const FREQUENCY_OPTIONS = [
  { value: 'daily', label: 'Daily' },
  { value: 'every_2_days', label: 'Every 2 Days' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'biweekly', label: 'Every 2 Weeks' },
  { value: 'custom', label: 'Custom Interval' }
];

const TIME_SLOTS = [
  '09:00', '09:30', '10:00', '10:30', '11:00', '11:30',
  '12:00', '14:00', '14:30', '15:00', '15:30', '16:00', '16:30', '17:00'
];

export const CreateBookingFromProcedureDialog: React.FC<CreateBookingFromProcedureDialogProps> = ({
  open,
  onOpenChange,
  prescriptionId,
  prescriptionNumber,
  patientId,
  doctorId,
  procedure,
  procedureIndex,
  branchId,
  onSuccess
}) => {
  const { matchProcedureToCatalog, getClinicProcedures, createBookingFromPrescription, isLoading } = usePrescriptionProcedures();
  
  const [matchedProcedure, setMatchedProcedure] = useState<{ id: string; name: string; duration: number; price: number } | null>(null);
  const [clinicProcedures, setClinicProcedures] = useState<Array<{ id: string; procedure_name: string; procedure_category: string; duration_minutes: number; base_price: number }>>([]);
  const [selectedProcedureId, setSelectedProcedureId] = useState<string>('');
  const [isMatching, setIsMatching] = useState(true);
  const [matchWarning, setMatchWarning] = useState<string | null>(null);

  // Form state
  const [sessions, setSessions] = useState(procedure.sessions || 4);
  const [frequency, setFrequency] = useState<'daily' | 'every_2_days' | 'weekly' | 'biweekly' | 'custom'>('weekly');
  const [customInterval, setCustomInterval] = useState(7);
  const [startDate, setStartDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [startTime, setStartTime] = useState('10:00');
  const [notes, setNotes] = useState(procedure.instructions || '');

  // Match procedure on open
  useEffect(() => {
    if (open) {
      matchProcedure();
      loadClinicProcedures();
    }
  }, [open, procedure.name, doctorId]);

  const matchProcedure = async () => {
    setIsMatching(true);
    setMatchWarning(null);
    
    const match = await matchProcedureToCatalog(procedure.name, doctorId);
    
    if (match) {
      setMatchedProcedure(match);
      setSelectedProcedureId(match.id);
    } else {
      setMatchWarning(`"${procedure.name}" not found in your procedure catalog. Please select manually.`);
    }
    
    setIsMatching(false);
  };

  const loadClinicProcedures = async () => {
    const procedures = await getClinicProcedures(doctorId);
    setClinicProcedures(procedures);
  };

  const handleSubmit = async () => {
    if (!selectedProcedureId) {
      return;
    }

    const booking = await createBookingFromPrescription({
      prescriptionId,
      patientId,
      doctorId,
      procedureId: selectedProcedureId,
      branchId,
      startDate,
      startTime,
      totalSessions: sessions,
      sessionFrequency: frequency,
      customIntervalDays: frequency === 'custom' ? customInterval : undefined,
      notes
    });

    if (booking) {
      onSuccess?.(booking.id);
      onOpenChange(false);
    }
  };

  const selectedProcedureDetails = clinicProcedures.find(p => p.id === selectedProcedureId);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Syringe className="h-5 w-5 text-primary" />
            Create Booking
          </DialogTitle>
          <DialogDescription>
            Create a procedure booking from prescription {prescriptionNumber}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {/* Procedure matching status */}
          {isMatching ? (
            <div className="flex items-center gap-2 text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              Matching procedure to catalog...
            </div>
          ) : matchedProcedure && !matchWarning ? (
            <Alert className="border-scoring-good/30 bg-scoring-good/5">
              <CheckCircle className="h-4 w-4 text-scoring-good" />
              <AlertDescription className="text-sm">
                Matched to: <strong>{matchedProcedure.name}</strong>
              </AlertDescription>
            </Alert>
          ) : matchWarning ? (
            <Alert className="border-scoring-average/30 bg-scoring-average/5">
              <AlertCircle className="h-4 w-4 text-scoring-average" />
              <AlertDescription className="text-sm">{matchWarning}</AlertDescription>
            </Alert>
          ) : null}

          {/* Procedure from prescription */}
          <div className="p-3 rounded-lg bg-muted/50 border">
            <p className="text-sm font-medium">{procedure.name}</p>
            <div className="flex flex-wrap gap-2 mt-2">
              {procedure.type && (
                <Badge variant="outline" className="text-xs">{procedure.type}</Badge>
              )}
              {procedure.frequency && (
                <Badge variant="secondary" className="text-xs">{procedure.frequency}</Badge>
              )}
              {procedure.sessions && (
                <Badge variant="secondary" className="text-xs">{procedure.sessions} sessions</Badge>
              )}
            </div>
          </div>

          {/* Procedure selection (if no match or want to change) */}
          <div className="space-y-2">
            <Label>Select Procedure from Catalog</Label>
            <Select value={selectedProcedureId} onValueChange={setSelectedProcedureId}>
              <SelectTrigger>
                <SelectValue placeholder="Select procedure..." />
              </SelectTrigger>
              <SelectContent>
                {clinicProcedures.map(proc => (
                  <SelectItem key={proc.id} value={proc.id}>
                    {proc.procedure_name}
                    {proc.procedure_category && (
                      <span className="text-muted-foreground ml-2">({proc.procedure_category})</span>
                    )}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {selectedProcedureDetails && (
              <p className="text-xs text-muted-foreground">
                Duration: {selectedProcedureDetails.duration_minutes} min | 
                Price: ₹{selectedProcedureDetails.base_price?.toLocaleString() || '0'}
              </p>
            )}
          </div>

          {/* Sessions */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Total Sessions</Label>
              <Input
                type="number"
                min={1}
                max={24}
                value={sessions}
                onChange={(e) => setSessions(parseInt(e.target.value) || 1)}
              />
            </div>
            <div className="space-y-2">
              <Label>Frequency</Label>
              <Select value={frequency} onValueChange={(v: any) => setFrequency(v)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {FREQUENCY_OPTIONS.map(opt => (
                    <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {frequency === 'custom' && (
            <div className="space-y-2">
              <Label>Custom Interval (days)</Label>
              <Input
                type="number"
                min={1}
                max={60}
                value={customInterval}
                onChange={(e) => setCustomInterval(parseInt(e.target.value) || 7)}
              />
            </div>
          )}

          {/* Start date and time */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label className="flex items-center gap-1">
                <Calendar className="h-3 w-3" />
                Start Date
              </Label>
              <Input
                type="date"
                value={startDate}
                min={format(new Date(), 'yyyy-MM-dd')}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label className="flex items-center gap-1">
                <Clock className="h-3 w-3" />
                Start Time
              </Label>
              <Select value={startTime} onValueChange={setStartTime}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TIME_SLOTS.map(time => (
                    <SelectItem key={time} value={time}>{time}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Notes */}
          <div className="space-y-2">
            <Label>Notes (Optional)</Label>
            <Textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Any special instructions..."
              rows={2}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button 
            onClick={handleSubmit} 
            disabled={isLoading || !selectedProcedureId}
          >
            {isLoading && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
            Create Booking
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
