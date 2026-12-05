import React, { useState, useMemo } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  UserCheck,
  Clock,
  Sparkles,
  Send,
  Plus,
  CheckCircle2,
  AlertCircle,
  Calendar,
  Phone,
  Timer,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export interface WaitlistEntry {
  id: string;
  patientName: string;
  patientPhone: string;
  preferredDoctor: string;
  requestedService: string;
  preferredTimeWindow: string;
  priority: 'high' | 'normal' | 'urgent';
  createdAt: string;
  status: 'waiting' | 'offered' | 'confirmed' | 'declined';
  offerExpiresAt?: string;
  offeredSlot?: string;
}

const PRIORITY_TO_NUM = { normal: 1, high: 2, urgent: 3 } as const;
const numToPriority = (n: number): WaitlistEntry['priority'] => (n >= 3 ? 'urgent' : n === 2 ? 'high' : 'normal');

function parseNotes(notes: string | null): { service?: string; doctor?: string } {
  if (!notes) return {};
  try { const j = JSON.parse(notes); return typeof j === 'object' && j ? j : { service: notes }; } catch { return { service: notes }; }
}

function toEntry(r: any): WaitlistEntry {
  const n = parseNotes(r.notes);
  const exp = r.offer_expires_at ? new Date(r.offer_expires_at) : null;
  const minsLeft = exp ? Math.round((exp.getTime() - Date.now()) / 60000) : null;
  return {
    id: r.id,
    patientName: r.patient_name || 'Unknown patient',
    patientPhone: r.patient_phone,
    preferredDoctor: n.doctor || 'Any Available Specialist',
    requestedService: n.service || 'General Consultation',
    preferredTimeWindow: r.preferred_window || 'Any time',
    priority: numToPriority(r.priority ?? 1),
    createdAt: format(new Date(r.created_at), 'dd MMM, h:mm a'),
    status: (['waiting', 'offered', 'confirmed', 'declined'].includes(r.status) ? r.status : 'waiting') as WaitlistEntry['status'],
    offeredSlot: r.offered_slot ? format(new Date(r.offered_slot), 'dd MMM, h:mm a') : undefined,
    offerExpiresAt: minsLeft === null ? undefined : minsLeft > 0 ? `${minsLeft} min remaining` : 'Offer expired',
  };
}

interface WaitlistManagementDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  branchName?: string;
  clinicId?: string | null;
  branchId?: string | null;
}

export const WaitlistManagementDialog: React.FC<WaitlistManagementDialogProps> = ({
  open,
  onOpenChange,
  branchName = 'Main Clinic',
  clinicId,
  branchId,
}) => {
  const qc = useQueryClient();
  const scopedBranch = branchId && branchId !== 'all' ? branchId : null;
  const { data: entries = [], isLoading } = useQuery({
    queryKey: ['waitlist-entries', clinicId, scopedBranch],
    enabled: open && !!clinicId,
    refetchInterval: open ? 30000 : false,
    queryFn: async () => {
      let q = supabase.from('appointment_waitlist').select('*')
        .eq('clinic_id', clinicId as string)
        .in('status', ['waiting', 'offered', 'confirmed'])
        .order('priority', { ascending: false }).order('created_at', { ascending: true }).limit(200);
      if (scopedBranch) q = q.eq('branch_id', scopedBranch);
      const { data, error } = await q;
      if (error) throw error;
      return (data || []).map(toEntry);
    },
  });
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['waitlist-entries'] });
    qc.invalidateQueries({ queryKey: ['calendar-waitlist-count'] });
  };
  const [activeTab, setActiveTab] = useState<'list' | 'add'>('list');

  // New entry form state
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newService, setNewService] = useState('');
  const [newDoctor, setNewDoctor] = useState('Any Available Specialist');
  const [newWindow, setNewWindow] = useState('Immediate / First cancellation');
  const [newPriority, setNewPriority] = useState<'normal' | 'high' | 'urgent'>('high');

  const handleAddEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newPhone.trim()) {
      toast.error('Patient name and phone number are required');
      return;
    }

    if (!clinicId) { toast.error('No clinic selected'); return; }
    const { error } = await supabase.from('appointment_waitlist').insert({
      clinic_id: clinicId,
      branch_id: scopedBranch,
      patient_name: newName.trim(),
      patient_phone: newPhone.trim(),
      preferred_window: newWindow,
      priority: PRIORITY_TO_NUM[newPriority],
      notes: JSON.stringify({ service: newService.trim() || 'General Consultation', doctor: newDoctor }),
      source: 'calendar',
      status: 'waiting',
    });
    if (error) { toast.error(`Could not add: ${error.message}`); return; }
    toast.success(`${newName.trim()} added to the waitlist`);
    refresh();
    setNewName('');
    setNewPhone('');
    setNewService('');
    setActiveTab('list');
  };

  const handleDispatchOffer = async (entry: WaitlistEntry) => {
    const now = new Date();
    const { error } = await supabase.from('appointment_waitlist').update({
      status: 'offered',
      offered_at: now.toISOString(),
      offer_expires_at: new Date(now.getTime() + 15 * 60000).toISOString(),
      dispatch_channel: 'whatsapp',
    }).eq('id', entry.id);
    if (error) { toast.error(`Could not send offer: ${error.message}`); return; }
    toast.success(`Offer marked as sent to ${entry.patientName} (15-minute hold)`);
    refresh();
  };

  const handleConfirmOffer = async (entryId: string) => {
    const { error } = await supabase.from('appointment_waitlist').update({ status: 'confirmed' }).eq('id', entryId);
    if (error) { toast.error(`Could not confirm: ${error.message}`); return; }
    toast.success('Marked as confirmed. Book the slot from Quick Book.');
    refresh();
  };

  const waitingCount = entries.filter((e) => e.status === 'waiting').length;
  const offeredCount = entries.filter((e) => e.status === 'offered').length;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] flex flex-col">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-lg bg-primary/10 text-primary">
              <Users className="h-5 w-5" />
            </div>
            <div>
              <DialogTitle className="flex items-center gap-2">
                Automated Waitlist Management
                <Badge variant="outline" className="text-xs bg-primary/5 text-primary border-primary/20">
                  {branchName}
                </Badge>
              </DialogTitle>
              <DialogDescription className="text-xs">
                Auto-fill cancelled slots by cascading instant WhatsApp/SMS booking offers to waiting patients.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as any)} className="flex-1 flex flex-col min-h-0">
          <div className="flex items-center justify-between border-b pb-2">
            <TabsList>
              <TabsTrigger value="list" className="gap-2 text-xs">
                Active Waitlist
                <Badge variant="secondary" className="h-4 px-1 text-[10px]">
                  {entries.length}
                </Badge>
              </TabsTrigger>
              <TabsTrigger value="add" className="gap-1 text-xs">
                <Plus className="h-3.5 w-3.5" />
                Add Patient
              </TabsTrigger>
            </TabsList>

            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <span className="flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-amber-500" />
                {waitingCount} Waiting
              </span>
              <span className="flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-cyan-500" />
                {offeredCount} Offered
              </span>
            </div>
          </div>

          <TabsContent value="list" className="flex-1 overflow-y-auto space-y-3 pt-3 pr-1">
            {entries.length === 0 ? (
              <div className="text-center py-12 border border-dashed rounded-lg text-muted-foreground text-xs">
                No patients on waitlist for this branch.
              </div>
            ) : (
              entries.map((entry) => (
                <div
                  key={entry.id}
                  className="rounded-lg border bg-card p-3.5 space-y-2 hover:border-primary/40 transition-colors"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-sm">{entry.patientName}</span>
                        <span className="text-xs text-muted-foreground flex items-center gap-1">
                          <Phone className="h-3 w-3" /> {entry.patientPhone}
                        </span>
                        {entry.priority === 'urgent' && (
                          <Badge className="bg-destructive text-[10px] h-4 px-1.5 uppercase font-bold">
                            Urgent
                          </Badge>
                        )}
                        {entry.priority === 'high' && (
                          <Badge variant="secondary" className="text-amber-600 bg-amber-500/10 text-[10px] h-4 px-1.5">
                            High
                          </Badge>
                        )}
                      </div>
                      <div className="text-xs text-primary font-medium mt-0.5">
                        {entry.requestedService}
                      </div>
                    </div>

                    <div>
                      {entry.status === 'waiting' && (
                        <Badge variant="outline" className="text-[10px] text-amber-600 border-amber-500/30 bg-amber-500/5">
                          Waiting for opening
                        </Badge>
                      )}
                      {entry.status === 'offered' && (
                        <Badge className="text-[10px] bg-cyan-600 text-white animate-pulse">
                          Slot Offered
                        </Badge>
                      )}
                      {entry.status === 'confirmed' && (
                        <Badge className="text-[10px] bg-scoring-excellent text-white">
                          Confirmed & Booked
                        </Badge>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-[11px] text-muted-foreground bg-muted/40 p-2 rounded-md">
                    <div>
                      <span className="font-medium text-foreground">Doctor: </span>
                      {entry.preferredDoctor}
                    </div>
                    <div>
                      <span className="font-medium text-foreground">Preference: </span>
                      {entry.preferredTimeWindow}
                    </div>
                  </div>

                  {entry.status === 'offered' && (
                    <div className="rounded border border-cyan-500/30 bg-cyan-500/10 p-2 text-xs flex items-center justify-between text-cyan-900 dark:text-cyan-200">
                      <div className="flex items-center gap-1.5">
                        <Timer className="h-3.5 w-3.5 text-cyan-600 animate-spin" />
                        <span>Offered: <strong>{entry.offeredSlot}</strong> ({entry.offerExpiresAt})</span>
                      </div>
                      <Button
                        size="sm"
                        variant="default"
                        className="h-7 text-xs bg-cyan-600 hover:bg-cyan-700 text-white"
                        onClick={() => handleConfirmOffer(entry.id)}
                      >
                        Confirm Booking
                      </Button>
                    </div>
                  )}

                  {entry.status === 'waiting' && (
                    <div className="flex justify-end gap-2 pt-1">
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 text-xs gap-1.5 text-primary border-primary/30 hover:bg-primary/5"
                        onClick={() => handleDispatchOffer(entry)}
                      >
                        <Sparkles className="h-3 w-3" />
                        Match Open Slot & Dispatch Offer
                      </Button>
                    </div>
                  )}
                </div>
              ))
            )}
          </TabsContent>

          <TabsContent value="add" className="pt-3">
            <form onSubmit={handleAddEntry} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs">Patient Full Name</Label>
                  <Input
                    required
                    placeholder="e.g. Meera S."
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    className="h-8 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Mobile Number</Label>
                  <Input
                    required
                    placeholder="+91 98765 43210"
                    value={newPhone}
                    onChange={(e) => setNewPhone(e.target.value)}
                    className="h-8 text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs">Requested Service / Procedure</Label>
                  <Input
                    placeholder="e.g. Botox 40 Units or Laser Consultation"
                    value={newService}
                    onChange={(e) => setNewService(e.target.value)}
                    className="h-8 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Preferred Doctor</Label>
                  <Input
                    placeholder="e.g. Dr. Alex M. or Any"
                    value={newDoctor}
                    onChange={(e) => setNewDoctor(e.target.value)}
                    className="h-8 text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs">Preferred Window</Label>
                  <Input
                    placeholder="e.g. Weekday evenings, Saturday mornings"
                    value={newWindow}
                    onChange={(e) => setNewWindow(e.target.value)}
                    className="h-8 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Priority</Label>
                  <select
                    className="h-8 w-full rounded-md border border-input bg-background px-2 text-xs"
                    value={newPriority}
                    onChange={(e) => setNewPriority(e.target.value as any)}
                  >
                    <option value="normal">Normal</option>
                    <option value="high">High</option>
                    <option value="urgent">Urgent</option>
                  </select>
                </div>
              </div>

              <div className="pt-3 flex justify-end gap-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setActiveTab('list')} className="text-xs">
                  Cancel
                </Button>
                <Button type="submit" size="sm" className="text-xs gap-1.5">
                  <Plus className="h-3.5 w-3.5" />
                  Save to Waitlist
                </Button>
              </div>
            </form>
          </TabsContent>
        </Tabs>

        <DialogFooter className="pt-2 border-t text-xs text-muted-foreground flex justify-between items-center sm:justify-between">
          <span className="flex items-center gap-1 text-[11px]">
            <CheckCircle2 className="h-3.5 w-3.5 text-scoring-excellent" />
            Automatic 15-minute WhatsApp slot countdown enabled
          </span>
          <Button variant="outline" size="sm" onClick={() => onOpenChange(false)} className="text-xs">
            Done
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
