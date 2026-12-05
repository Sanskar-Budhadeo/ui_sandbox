import React, { useMemo, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Phone, CalendarPlus, UserPlus, X, RefreshCw, MessageSquare, Users } from 'lucide-react';
import { format } from 'date-fns';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { BookingSheet } from '@/components/calendar/BookingSheet';
import type { Patient } from '@/components/appointments/appointmentSchema';
import { useWalkIns, WALK_IN_STAGES, WalkIn, WalkInStatus } from '@/staff/hooks/useWalkIns';

interface WalkInTrackerProps {
  clinicId?: string | null;
  branchId?: string | null;
  /** Compact mode renders a shorter list for dashboards. */
  compact?: boolean;
  onBookingComplete?: () => void;
}

const statusVariant = (status: WalkInStatus) => {
  switch (status) {
    case 'new': return 'default' as const;
    case 'contacted': return 'secondary' as const;
    case 'booked': return 'outline' as const;
    case 'converted': return 'outline' as const;
    default: return 'destructive' as const;
  }
};

export const WalkInTracker: React.FC<WalkInTrackerProps> = ({
  clinicId,
  branchId,
  compact = false,
  onBookingComplete,
}) => {
  const { walkIns, isLoading, isFetching, refetch, setStatus, markBooked, registerWalkIn } = useWalkIns({
    clinicId,
    branchId,
  });

  const [stageFilter, setStageFilter] = useState<WalkInStatus | 'all'>('all');
  const [search, setSearch] = useState('');
  const [bookingWalkIn, setBookingWalkIn] = useState<WalkIn | null>(null);
  const [bookingPatient, setBookingPatient] = useState<Patient | null>(null);
  const [noteWalkIn, setNoteWalkIn] = useState<WalkIn | null>(null);
  const [noteText, setNoteText] = useState('');
  const [registerWalkInRow, setRegisterWalkInRow] = useState<WalkIn | null>(null);
  const [registerGender, setRegisterGender] = useState('');
  const [registerDob, setRegisterDob] = useState('');

  const counts = useMemo(() => {
    const map: Record<string, number> = {};
    walkIns.forEach(w => { map[w.status] = (map[w.status] || 0) + 1; });
    return map;
  }, [walkIns]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    let rows = walkIns;
    if (stageFilter !== 'all') rows = rows.filter(w => w.status === stageFilter);
    if (term) {
      rows = rows.filter(w =>
        w.full_name?.toLowerCase().includes(term) || (w.phone || '').toLowerCase().includes(term)
      );
    }
    return compact ? rows.slice(0, 6) : rows;
  }, [walkIns, stageFilter, search, compact]);

  const openBooking = async (walkIn: WalkIn) => {
    if (!walkIn.converted_patient_id) {
      toast.info('Register this walk-in as a patient first, then book.');
      startRegister(walkIn);
      return;
    }
    const { data, error } = await supabase
      .from('profiles')
      .select('id, full_name, phone, email')
      .eq('id', walkIn.converted_patient_id)
      .maybeSingle();
    if (error || !data) {
      toast.error('Could not load the registered patient record');
      return;
    }
    setBookingPatient(data as Patient);
    setBookingWalkIn(walkIn);
  };

  const startRegister = (walkIn: WalkIn) => {
    if (!walkIn.full_name?.trim() || !walkIn.phone?.trim()) {
      toast.error('Name and phone are required to register a patient');
      return;
    }
    setRegisterWalkInRow(walkIn);
    setRegisterGender(walkIn.gender || '');
    setRegisterDob(walkIn.date_of_birth || '');
  };

  const submitRegister = async () => {
    if (!registerWalkInRow) return;
    await registerWalkIn.mutateAsync({
      walkIn: registerWalkInRow,
      gender: registerGender || undefined,
      dateOfBirth: registerDob || undefined,
    });
    setRegisterWalkInRow(null);
  };

  const saveNote = async () => {
    if (!noteWalkIn) return;
    await setStatus.mutateAsync({ id: noteWalkIn.id, status: noteWalkIn.status, notes: noteText });
    toast.success('Note saved');
    setNoteWalkIn(null);
  };

  return (
    <Card className="card-minimal">
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <Users className="h-4 w-4 text-primary" />
            Walk-ins
          </CardTitle>
          <div className="flex items-center gap-2">
            {!compact && (
              <Input
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Search name or phone"
                className="h-8 w-48"
              />
            )}
            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => refetch()} aria-label="Refresh">
              <RefreshCw className={`h-4 w-4 ${isFetching ? 'animate-spin' : ''}`} />
            </Button>
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5 pt-2">
          <Button
            variant={stageFilter === 'all' ? 'default' : 'outline'}
            size="sm"
            className="h-7 rounded-full text-xs"
            onClick={() => setStageFilter('all')}
          >
            All {walkIns.length}
          </Button>
          {WALK_IN_STAGES.map(stage => (
            <Button
              key={stage.status}
              variant={stageFilter === stage.status ? 'default' : 'outline'}
              size="sm"
              className="h-7 rounded-full text-xs"
              onClick={() => setStageFilter(stage.status)}
            >
              {stage.label} {counts[stage.status] || 0}
            </Button>
          ))}
        </div>
      </CardHeader>
      <CardContent className="space-y-2">
        {isLoading ? (
          <>
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
          </>
        ) : filtered.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">No walk-ins to show.</p>
        ) : (
          filtered.map(walkIn => (
            <div
              key={walkIn.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-card p-3"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="truncate text-sm font-medium text-foreground">{walkIn.full_name}</span>
                  <Badge variant={statusVariant(walkIn.status)} className="text-xs">
                    {WALK_IN_STAGES.find(s => s.status === walkIn.status)?.label || walkIn.status}
                  </Badge>
                </div>
                <p className="truncate text-xs text-muted-foreground">
                  {walkIn.phone || 'No phone'}
                  {walkIn.interested_services?.length ? ` · ${walkIn.interested_services.join(', ')}` : ''}
                  {` · ${format(new Date(walkIn.created_at), 'dd MMM, h:mm a')}`}
                </p>
              </div>
              <div className="flex items-center gap-1">
                {walkIn.phone && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-8"
                    aria-label={`Call ${walkIn.full_name}`}
                    title="Call"
                    onClick={() => {
                      window.location.href = `tel:${walkIn.phone}`;
                      if (walkIn.status === 'new') {
                        setStatus.mutate({ id: walkIn.id, status: 'contacted' });
                      }
                    }}
                  >
                    <Phone className="h-3.5 w-3.5" />
                  </Button>
                )}
                <Button variant="outline" size="sm" className="h-8" onClick={() => openBooking(walkIn)}>
                  <CalendarPlus className="mr-1 h-3.5 w-3.5" />
                  Book
                </Button>
                {!walkIn.converted_patient_id && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-8"
                    aria-label={`Register ${walkIn.full_name} as patient`}
                    title="Register as patient"
                    onClick={() => startRegister(walkIn)}
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-8"
                  aria-label={`Add note for ${walkIn.full_name}`}
                  title="Add note"
                  onClick={() => { setNoteWalkIn(walkIn); setNoteText(walkIn.notes || ''); }}
                >
                  <MessageSquare className="h-3.5 w-3.5" />
                </Button>

                {walkIn.status !== 'closed' && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-8"
                    onClick={() => setStatus.mutate({ id: walkIn.id, status: 'closed' })}
                    aria-label="Close walk-in"
                  >
                    <X className="h-3.5 w-3.5" />
                  </Button>
                )}
              </div>
            </div>
          ))
        )}
      </CardContent>

      {/* Book appointment — shared booking sheet */}
      <BookingSheet
        open={!!bookingWalkIn && !!bookingPatient}
        onOpenChange={open => { if (!open) { setBookingWalkIn(null); setBookingPatient(null); } }}
        selectedDate={new Date()}
        clinicId={bookingWalkIn?.clinic_id || undefined}
        branchId={bookingWalkIn?.branch_id || undefined}
        preselectedPatient={bookingPatient as any}
        onBookingComplete={async () => {
          if (bookingWalkIn) await markBooked.mutateAsync({ id: bookingWalkIn.id });
          setBookingWalkIn(null);
          setBookingPatient(null);
          onBookingComplete?.();
        }}
      />

      {/* Register as patient */}
      <Dialog open={!!registerWalkInRow} onOpenChange={open => { if (!open) setRegisterWalkInRow(null); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Register {registerWalkInRow?.full_name}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label>Gender</Label>
              <Select value={registerGender} onValueChange={setRegisterGender}>
                <SelectTrigger className="h-10">
                  <SelectValue placeholder="Select gender" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="male">Male</SelectItem>
                  <SelectItem value="female">Female</SelectItem>
                  <SelectItem value="other">Other</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Date of birth</Label>
              <Input type="date" className="h-10" value={registerDob} onChange={e => setRegisterDob(e.target.value)} />
            </div>
            <Button className="w-full" onClick={submitRegister} disabled={registerWalkIn.isPending}>
              {registerWalkIn.isPending ? 'Registering…' : 'Register patient'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Note */}
      <Dialog open={!!noteWalkIn} onOpenChange={open => { if (!open) setNoteWalkIn(null); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Note — {noteWalkIn?.full_name}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <Input value={noteText} onChange={e => setNoteText(e.target.value)} placeholder="Add a note" className="h-10" />
            <Button className="w-full" onClick={saveNote} disabled={setStatus.isPending}>
              Save note
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </Card>
  );
};
