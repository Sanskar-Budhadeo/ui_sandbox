import { loadClinicDoctors } from '@/lib/clinicDoctors';
/**
 * AddServiceToBookingDialog — append additional service line(s) to an
 * existing appointment. Supports multi-select with per-line stylist override.
 */
import { useEffect, useMemo, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Loader2, Search, X } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { fetchAppointmentServices } from '@/lib/fetchClinicServices';
import { useAddServicesWithRooms } from './useAddServicesWithRooms';

interface AddServiceToBookingDialogProps {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  appointmentId: string;
  clinicId: string;
  branchId?: string | null;
  onAdded?: () => void;
}

interface ProcedureOption { id: string; name: string; price?: number | null; duration?: number; category?: string | null; }
interface StaffOption { id: string; name: string; }

interface SelectedLine {
  procedureId: string;
  staffId: string;
}

export const AddServiceToBookingDialog: React.FC<AddServiceToBookingDialogProps> = ({
  open, onOpenChange, appointmentId, clinicId, branchId, onAdded,
}) => {
  const [procedures, setProcedures] = useState<ProcedureOption[]>([]);
  const [staff, setStaff] = useState<StaffOption[]>([]);
  const [selected, setSelected] = useState<Record<string, SelectedLine>>({});
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [dialogContainer, setDialogContainer] = useState<HTMLDivElement | null>(null);
  const { addServices, roomDialog, roomPickerOpen } = useAddServicesWithRooms();

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setSelected({}); setProcedures([]); setStaff([]); setSearch('');
    const load = async () => {
      setLoading(true);
      setLoadError(false);
      try {
        const [{ data: procs }, { data: stf }] = await Promise.all([
          fetchAppointmentServices(clinicId, appointmentId).then((data) => ({ data })),
          loadClinicDoctors(clinicId).then(data => ({ data })),
        ]);
        if (cancelled) return;
        setProcedures(((procs as any[]) || []).map((p: any) => ({ id: p.id, name: p.procedure_name, price: p.base_price, duration: p.duration_minutes, category: p.procedure_category })));
        setStaff(((stf as any) || []).map((s: any) => ({ id: s.user_id, name: s.full_name })));
      } catch {
        if (!cancelled) { setProcedures([]); setStaff([]); setLoadError(true); }
      } finally { if (!cancelled) setLoading(false); }
    };
    load();
    return () => { cancelled = true; };
  }, [open, clinicId, branchId, appointmentId]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return procedures.slice(0, 100);
    return procedures.filter(p => p.name.toLowerCase().includes(q)).slice(0, 100);
  }, [procedures, search]);

  const toggle = (p: ProcedureOption) => {
    setSelected(prev => {
      const next = { ...prev };
      if (next[p.id]) delete next[p.id];
      else next[p.id] = { procedureId: p.id, staffId: '' };
      return next;
    });
  };

  const updateStaff = (id: string, staffId: string) => {
    setSelected(prev => ({ ...prev, [id]: { ...prev[id], staffId } }));
  };

  const remove = (id: string) => {
    setSelected(prev => { const n = { ...prev }; delete n[id]; return n; });
  };

  const selectedList = Object.values(selected);

  const submit = async () => {
    if (selectedList.length === 0) { toast.error('Select at least one service'); return; }
    setSubmitting(true);
    try {
      const available = await fetchAppointmentServices(clinicId, appointmentId);
      if (selectedList.some(line => !available.some(p => p.id === line.procedureId))) {
        throw new Error('A selected service is no longer available at this appointment’s branch');
      }
      const rows = selectedList.map(line => {
        const proc = procedures.find(p => p.id === line.procedureId);
        return { procedureId: line.procedureId, name: proc?.name || 'Service', category: proc?.category, durationMinutes: proc?.duration || 30, price: Number(proc?.price) || 0 };
      });
      const res = await addServices(appointmentId, rows);
      if (res.cancelled) return;
      toast.success(`${rows.length} service${rows.length > 1 ? 's' : ''} added`);
      onAdded?.();
      onOpenChange(false);
      setSelected({}); setSearch('');
    } catch (err: any) {
      toast.error(err.message || 'Failed to add services');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
    {roomDialog}
    <Dialog open={open} onOpenChange={(v) => { if (!v && roomPickerOpen) return; onOpenChange(v); }}>
      <DialogContent
        ref={setDialogContainer}
        className="max-w-2xl"
        onPointerDownOutside={(e) => { if (roomPickerOpen) e.preventDefault(); }}
        onInteractOutside={(e) => { if (roomPickerOpen) e.preventDefault(); }}
      >
        <DialogHeader>
          <DialogTitle>Add Services to Booking</DialogTitle>
        </DialogHeader>
        {loading ? (
          <div className="flex justify-center py-8"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
        ) : loadError ? (
          <p role="alert" className="text-sm text-destructive">Could not load services. Close and reopen to try again.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 py-2">
            {/* Left: search + checkbox list */}
            <div className="space-y-2">
              <Label>Services</Label>
              <div className="relative">
                <Search className="absolute left-2 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
                <Input
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  placeholder="Search services…"
                  className="pl-7 h-9"
                />
              </div>
              <div className="border rounded-md max-h-72 overflow-y-auto divide-y">
                {filtered.length === 0 ? (
                  <p className="text-xs text-muted-foreground p-3 text-center">No services found</p>
                ) : filtered.map(p => (
                  <label key={p.id} className="flex items-center gap-2 px-2 py-1.5 cursor-pointer hover:bg-muted/40 text-xs">
                    <Checkbox checked={!!selected[p.id]} onCheckedChange={() => toggle(p)} />
                    <span className="flex-1">{p.name}</span>
                    {p.price ? <span className="text-muted-foreground">₹{p.price}</span> : null}
                  </label>
                ))}
              </div>
            </div>

            {/* Right: selected lines with per-line stylist */}
            <div className="space-y-2">
              <Label>Selected ({selectedList.length})</Label>
              <div className="border rounded-md max-h-80 overflow-y-auto divide-y">
                {selectedList.length === 0 ? (
                  <p className="text-xs text-muted-foreground p-3 text-center">Pick services on the left</p>
                ) : selectedList.map(line => {
                  const proc = procedures.find(p => p.id === line.procedureId);
                  return (
                    <div key={line.procedureId} className="p-2 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-medium">{proc?.name}</span>
                        <button onClick={() => remove(line.procedureId)} className="text-muted-foreground hover:text-foreground">
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <Select value={line.staffId} onValueChange={(v) => updateStaff(line.procedureId, v)}>
                        <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Stylist (optional)" /></SelectTrigger>
                        <SelectContent container={dialogContainer} className="z-[250]" collisionPadding={8}>
                          {staff.map(s => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={submit} disabled={loading || loadError || submitting || selectedList.length === 0}>
            {submitting ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : null}
            Add {selectedList.length || ''} Service{selectedList.length === 1 ? '' : 's'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
    </>
  );
};
