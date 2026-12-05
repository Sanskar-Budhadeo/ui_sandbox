import React, { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Card, CardContent } from '@/components/ui/card';
import { Loader2, Plus, Search, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import type { StepModalProps } from '@/lib/visitWorkflowStepRegistry';

interface Procedure {
  id: string;
  procedure_name: string;
  procedure_category: string | null;
  base_price: number | null;
  duration_minutes: number | null;
}

interface LineItem {
  key: string;
  procedureId: string | null;
  name: string;
  category: string | null;
  qty: number;
  price: number;
  duration: number | null;
}

const ServiceStepModal: React.FC<StepModalProps> = ({
  open, onClose, patientId, appointmentId, onCompleted,
}) => {
  const [clinicId, setClinicId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [results, setResults] = useState<Procedure[]>([]);
  const [showPicker, setShowPicker] = useState(false);
  const [items, setItems] = useState<LineItem[]>([]);
  const [existing, setExisting] = useState<LineItem[]>([]);
  const [loadingResults, setLoadingResults] = useState(false);
  const [saving, setSaving] = useState(false);

  // Resolve clinic + load existing appointment_services
  useEffect(() => {
    if (!open || !appointmentId) return;
    let cancelled = false;
    (async () => {
      const [{ data: appt }, { data: svc }] = await Promise.all([
        (supabase as any).from('appointments').select('clinic_id').eq('id', appointmentId).maybeSingle(),
        (supabase as any)
          .from('appointment_services')
          .select('id, procedure_id, service_name, service_category, price, duration_minutes')
          .eq('appointment_id', appointmentId),
      ]);
      if (cancelled) return;
      setClinicId((appt as any)?.clinic_id ?? null);
      const existingRows = ((svc as any[]) || []).map((s: any) => ({
        key: s.id,
        procedureId: s.procedure_id,
        name: s.service_name,
        category: s.service_category,
        qty: 1,
        price: Number(s.price) || 0,
        duration: s.duration_minutes ?? null,
      }));
      setExisting(existingRows);
      setItems([]);
      // Open the picker straight away only when the visit has no services yet.
      setShowPicker(existingRows.length === 0);
    })();
    return () => { cancelled = true; };
  }, [open, appointmentId]);

  // Load clinic procedures from `clinic_procedures` (scoped by clinic_id)
  useEffect(() => {
    if (!open || !clinicId) return;
    let cancelled = false;
    setLoadingResults(true);
    (async () => {
      const { data, error } = await (supabase as any)
        .from('clinic_procedures')
        .select('id, procedure_name, procedure_category, base_price, duration_minutes')
        .eq('clinic_id', clinicId)
        .eq('is_active', true)
        .order('procedure_name', { ascending: true })
        .limit(500);
      if (cancelled) return;
      if (error) {
        toast.error('Failed to load services');
        setResults([]);
      } else {
        const list = (data as Procedure[]) || [];
        const q = search.trim().toLowerCase();
        setResults(q ? list.filter((p) => p.procedure_name.toLowerCase().includes(q)) : list);
      }
      setLoadingResults(false);
    })();
    return () => { cancelled = true; };
  }, [open, clinicId, search]);


  const totalAmount = useMemo(
    () => items.reduce((sum, i) => sum + i.price * i.qty, 0),
    [items]
  );

  const addProcedure = (p: Procedure) => {
    setItems((prev) => [
      ...prev,
      {
        key: `${p.id}-${Date.now()}`,
        procedureId: p.id,
        name: p.procedure_name,
        category: p.procedure_category,
        qty: 1,
        price: Number(p.base_price) || 0,
        duration: p.duration_minutes,
      },
    ]);
    setShowPicker(false);
    setSearch('');
  };

  const updateItem = (key: string, patch: Partial<LineItem>) => {
    setItems((prev) => prev.map((i) => (i.key === key ? { ...i, ...patch } : i)));
  };

  const removeItem = (key: string) => {
    setItems((prev) => prev.filter((i) => i.key !== key));
  };

  const handleSave = async () => {
    if (!appointmentId || items.length === 0) {
      onClose();
      return;
    }
    setSaving(true);
    try {
      // Expand qty into individual rows (appointment_services has no qty column)
      const rows = items.flatMap((i) =>
        Array.from({ length: Math.max(1, Math.floor(i.qty)) }, () => ({
          appointment_id: appointmentId,
          procedure_id: i.procedureId,
          service_name: i.name,
          service_category: i.category,
          price: i.price,
          duration_minutes: i.duration,
        }))
      );
      const { error } = await (supabase as any).from('appointment_services').insert(rows);
      if (error) throw error;
      toast.success(`${rows.length} service${rows.length > 1 ? 's' : ''} added`);
      onCompleted();
      onClose();
    } catch (e: any) {
      toast.error(e?.message || 'Failed to save services');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        className="max-w-3xl max-h-[90vh] overflow-y-auto z-popup"
        overlayClassName="z-popup"
      >
        <DialogHeader>
          <DialogTitle>Add Services</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <Label className="text-xs text-muted-foreground">Services on this visit</Label>
            {!showPicker && (
              <Button variant="outline" size="sm" onClick={() => setShowPicker(true)}>
                <Plus className="h-4 w-4 mr-2" /> Add new service
              </Button>
            )}
          </div>

          {existing.length === 0 && items.length === 0 ? (
            <Card>
              <CardContent className="p-6 text-sm text-center text-muted-foreground">
                No services added to this visit yet.
              </CardContent>
            </Card>
          ) : (
            <>
              <Card>
                <CardContent className="p-0">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Service</TableHead>
                        <TableHead className="w-20">Qty</TableHead>
                        <TableHead className="w-28">Price</TableHead>
                        <TableHead className="w-24 text-right">Total</TableHead>
                        <TableHead className="w-12" />
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {existing.map((e) => (
                        <TableRow key={e.key} className="text-muted-foreground">
                          <TableCell>
                            <div className="font-medium">{e.name}</div>
                            <div className="text-xs">{e.category ? `${e.category} · saved` : 'Saved'}</div>
                          </TableCell>
                          <TableCell>{e.qty}</TableCell>
                          <TableCell>₹{e.price.toFixed(2)}</TableCell>
                          <TableCell className="text-right">₹{(e.price * e.qty).toFixed(2)}</TableCell>
                          <TableCell />
                        </TableRow>
                      ))}
                      {items.map((i) => (
                        <TableRow key={i.key}>
                          <TableCell>
                            <div className="font-medium">{i.name}</div>
                            {i.category && <div className="text-xs text-muted-foreground">{i.category}</div>}
                          </TableCell>
                          <TableCell>
                            <Input
                              type="number"
                              min={1}
                              value={i.qty}
                              onChange={(e) => updateItem(i.key, { qty: Math.max(1, Number(e.target.value) || 1) })}
                              className="h-8"
                            />
                          </TableCell>
                          <TableCell>
                            <Input
                              type="number"
                              min={0}
                              step="0.01"
                              value={i.price}
                              onChange={(e) => updateItem(i.key, { price: Number(e.target.value) || 0 })}
                              className="h-8"
                            />
                          </TableCell>
                          <TableCell className="text-right font-medium">
                            ₹{(i.price * i.qty).toFixed(2)}
                          </TableCell>
                          <TableCell>
                            <Button variant="ghost" size="icon" onClick={() => removeItem(i.key)} className="h-8 w-8">
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
              {items.length > 0 && (
                <div className="text-right text-sm font-semibold">
                  New services total: ₹{totalAmount.toFixed(2)}
                </div>
              )}
            </>
          )}

          {showPicker && (
            <div className="space-y-2">
              <div className="relative">
                <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  autoFocus
                  placeholder="Search services..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-8"
                />
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setShowPicker(false)}
                  className="absolute right-1 top-1 h-7 w-7"
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
              <Card className="max-h-64 overflow-y-auto">
                <CardContent className="p-1">
                  {loadingResults ? (
                    <div className="flex items-center justify-center p-6 text-sm text-muted-foreground">
                      <Loader2 className="h-4 w-4 animate-spin mr-2" /> Loading...
                    </div>
                  ) : results.length === 0 ? (
                    <div className="p-6 text-sm text-center text-muted-foreground">
                      {search ? 'No matching services' : 'No services configured for this clinic'}
                    </div>
                  ) : (
                    results.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => addProcedure(p)}
                        className="w-full text-left px-3 py-2 rounded-md hover:bg-muted flex justify-between items-center"
                      >
                        <div>
                          <div className="font-medium text-sm">{p.procedure_name}</div>
                          {p.procedure_category && (
                            <div className="text-xs text-muted-foreground">{p.procedure_category}</div>
                          )}
                        </div>
                        <div className="text-sm font-medium">
                          ₹{Number(p.base_price || 0).toFixed(2)}
                        </div>
                      </button>
                    ))
                  )}
                </CardContent>
              </Card>
            </div>
          )}
        </div>


        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={saving || items.length === 0}>
            {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
            Save {items.length > 0 ? `(${items.length})` : ''}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default ServiceStepModal;
