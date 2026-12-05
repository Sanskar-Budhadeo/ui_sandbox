import { searchMyClinicPatients } from '@/lib/patients/searchClinicPatients';
import { useState, useEffect, useMemo } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { toast } from 'sonner';
import { Plus, Trash2, Save, Send, Copy, PackageCheck } from 'lucide-react';
import { DialogSearchInput } from '@/shared/components/DialogSearchInput';

interface QuotationEditorDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  quotation: any;
  clinicId: string;
  branchId?: string | null;
  onSaved: () => void;
}

interface LineItem {
  id?: string;
  procedure_id?: string;
  item_name: string;
  item_category?: string;
  description?: string;
  quantity: number;
  sessions: number;
  unit_price: number;
  discount_amount: number;
  tax_percent: number;
  total_amount: number;
  sort_order: number;
  notes?: string;
}

export function QuotationEditorDialog({ open, onOpenChange, quotation, clinicId, branchId, onSaved }: QuotationEditorDialogProps) {
  const isEditing = quotation?.id;
  const [patientSearch, setPatientSearch] = useState('');
  const [selectedPatientId, setSelectedPatientId] = useState<string | null>(null);
  const [selectedPatientName, setSelectedPatientName] = useState('');
  const [notes, setNotes] = useState('');
  const [internalNotes, setInternalNotes] = useState('');
  const [validUntil, setValidUntil] = useState('');
  const [discountPercent, setDiscountPercent] = useState(0);
  const [items, setItems] = useState<LineItem[]>([]);
  const [saving, setSaving] = useState(false);

  // Load procedures for autocomplete
  const { data: procedures = [], isFetching: loadingProcedures, isError: procedureError } = useQuery({
    queryKey: ['clinic-procedures-for-quotation', clinicId],
    enabled: !!clinicId && open,
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from('clinic_procedures')
        .select('id, procedure_name, procedure_category, base_price, duration_minutes')
        .eq('clinic_id', clinicId)
        .eq('is_active', true)
        .order('procedure_name');
      if (error) throw error;
      return data || [];
    },
  });

  // Patient search
  const { data: patients = [], isFetching: loadingPatients, isError: patientError } = useQuery({
    queryKey: ['patient-search-quotation', clinicId, patientSearch],
    enabled: !!clinicId && patientSearch.length >= 2 && open,
    queryFn: async () => {
      // Clinic-scoped: name, phone or clinic patient ID
      return (await searchMyClinicPatients(patientSearch, clinicId)).slice(0, 10);
    },
  });

  // Staff list for counsellor assignment
  const { data: staffList = [] } = useQuery({
    queryKey: ['staff-for-counsellor', clinicId],
    enabled: !!clinicId && open,
    queryFn: async () => {
      const { data } = await supabase
        .from('branch_staff')
        .select('user_id, staff_role, full_name')
        .eq('clinic_id', clinicId!)
        .eq('is_active', true);
      return data || [];
    },
  });

  const [assignedCounsellorId, setAssignedCounsellorId] = useState<string | null>(null);

  // Initialize form when quotation changes
  useEffect(() => {
    if (!open) return;
    if (isEditing) {
      setSelectedPatientId(quotation.patient_id);
      setSelectedPatientName(quotation.patient?.full_name || quotation.enquiry?.full_name || '');
      setNotes(quotation.notes || '');
      setInternalNotes(quotation.internal_notes || '');
      setValidUntil(quotation.valid_until || '');
      setDiscountPercent(Number(quotation.discount_percent) || 0);
      setAssignedCounsellorId(quotation.assigned_counsellor_id);
      setItems(
        (quotation.items || []).map((it: any, i: number) => ({
          id: it.id,
          procedure_id: it.procedure_id,
          item_name: it.item_name,
          item_category: it.item_category,
          quantity: it.quantity || 1,
          sessions: it.sessions || 1,
          unit_price: Number(it.unit_price) || 0,
          discount_amount: Number(it.discount_amount) || 0,
          tax_percent: Number(it.tax_percent) || 18,
          total_amount: Number(it.total_amount) || 0,
          sort_order: it.sort_order ?? i,
          notes: it.notes,
        }))
      );
    } else if (quotation?._fromRecommendation) {
      setSelectedPatientId(quotation.patient_id);
      setSelectedPatientName('');
      setNotes('');
      setInternalNotes('');
      setValidUntil('');
      setDiscountPercent(0);
      setAssignedCounsellorId(null);
      setItems(quotation.items || []);
    } else {
      setSelectedPatientId(null);
      setSelectedPatientName('');
      setNotes('');
      setInternalNotes('');
      setValidUntil('');
      setDiscountPercent(0);
      setAssignedCounsellorId(null);
      setItems([]);
    }
  }, [open, quotation]);

  const addProcedureItem = (proc: any) => {
    setItems(prev => [...prev, {
      procedure_id: proc.id,
      item_name: proc.procedure_name,
      item_category: proc.procedure_category,
      quantity: 1,
      sessions: 1,
      unit_price: Number(proc.base_price) || 0,
      discount_amount: 0,
      tax_percent: 18,
      total_amount: Number(proc.base_price) || 0,
      sort_order: prev.length,
    }]);
  };

  const addBlankItem = () => {
    setItems(prev => [...prev, {
      item_name: '',
      quantity: 1,
      sessions: 1,
      unit_price: 0,
      discount_amount: 0,
      tax_percent: 18,
      total_amount: 0,
      sort_order: prev.length,
    }]);
  };

  const updateItem = (index: number, field: keyof LineItem, value: any) => {
    setItems(prev => {
      const updated = [...prev];
      (updated[index] as any)[field] = value;
      // Recalculate total
      const item = updated[index];
      const gross = item.unit_price * item.quantity * item.sessions;
      const afterDiscount = gross - item.discount_amount;
      item.total_amount = afterDiscount + (afterDiscount * item.tax_percent / 100);
      return updated;
    });
  };

  const removeItem = (index: number) => {
    setItems(prev => prev.filter((_, i) => i !== index));
  };

  // Totals
  const subtotal = items.reduce((s, it) => s + (it.unit_price * it.quantity * it.sessions), 0);
  const itemDiscounts = items.reduce((s, it) => s + it.discount_amount, 0);
  const overallDiscount = discountPercent > 0 ? (subtotal - itemDiscounts) * discountPercent / 100 : 0;
  const totalDiscount = itemDiscounts + overallDiscount;
  const taxableAmount = subtotal - totalDiscount;
  const taxAmount = items.reduce((s, it) => {
    const gross = it.unit_price * it.quantity * it.sessions - it.discount_amount;
    return s + (gross * it.tax_percent / 100);
  }, 0);
  const grandTotal = taxableAmount + taxAmount;

  const handleSave = async (sendAfterSave = false) => {
    if (!selectedPatientId && !quotation?.enquiry_id) {
      toast.error('Please select a patient');
      return;
    }
    if (items.length === 0) {
      toast.error('Add at least one item');
      return;
    }

    setSaving(true);
    try {
      const user = (await supabase.auth.getUser()).data.user;
      const quotationData = {
        clinic_id: clinicId,
        branch_id: branchId || null,
        patient_id: selectedPatientId,
        enquiry_id: quotation?.enquiry_id || null,
        created_by: user!.id,
        assigned_counsellor_id: assignedCounsellorId,
        referred_by_doctor_id: quotation?.referred_by_doctor_id || null,
        status: sendAfterSave ? 'sent' : 'draft',
        subtotal,
        discount_amount: totalDiscount,
        discount_percent: discountPercent,
        tax_amount: taxAmount,
        total_amount: grandTotal,
        valid_until: validUntil || null,
        notes,
        internal_notes: internalNotes,
      };

      let quotationId = quotation?.id;
      if (isEditing) {
        const { error } = await (supabase as any).from('patient_quotations').update(quotationData).eq('id', quotation.id);
        if (error) throw error;
        // Delete old items and re-insert
        await (supabase as any).from('quotation_items').delete().eq('quotation_id', quotation.id);
      } else {
        const { data, error } = await (supabase as any).from('patient_quotations').insert(quotationData).select('id').single();
        if (error) throw error;
        quotationId = data.id;
      }

      // Insert items
      if (items.length > 0) {
        const { error: itemsError } = await (supabase as any).from('quotation_items').insert(
          items.map((it, i) => ({
            quotation_id: quotationId,
            procedure_id: it.procedure_id || null,
            item_name: it.item_name,
            item_category: it.item_category || null,
            quantity: it.quantity,
            sessions: it.sessions,
            unit_price: it.unit_price,
            discount_amount: it.discount_amount,
            tax_percent: it.tax_percent,
            total_amount: it.total_amount,
            sort_order: i,
            notes: it.notes || null,
          }))
        );
        if (itemsError) throw itemsError;
      }

      // If from recommendation, update its status
      if (quotation?._fromRecommendation) {
        await (supabase as any).from('doctor_recommendations')
          .update({ status: 'quoted' })
          .eq('id', quotation._fromRecommendation.id);
      }

      toast.success(sendAfterSave ? 'Quotation sent!' : 'Quotation saved!');
      onSaved();
      onOpenChange(false);
    } catch (err: any) {
      toast.error(err.message || 'Failed to save');
    } finally {
      setSaving(false);
    }
  };

  const [procSearch, setProcSearch] = useState('');
  const filteredProcs = procSearch.length >= 2
    ? procedures.filter((p: any) => p.procedure_name.toLowerCase().includes(procSearch.toLowerCase()))
    : [];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{isEditing ? `Edit Quotation ${quotation?.quotation_number || ''}` : 'New Quotation'}</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Patient Selection */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>Patient</Label>
              {selectedPatientId ? (
                <div className="flex items-center gap-2 mt-1">
                  <Badge variant="secondary">{selectedPatientName || 'Selected'}</Badge>
                  <Button variant="ghost" size="sm" onClick={() => { setSelectedPatientId(null); setSelectedPatientName(''); }}>Change</Button>
                </div>
              ) : (
                <div>
                  <DialogSearchInput
                    placeholder="Search patient by name or phone..."
                    value={patientSearch}
                    onChange={setPatientSearch}
                    loading={loadingPatients} error={patientError}
                    items={patients.map((p: any) => ({ id: p.id, name: p.full_name, detail: p.phone }))}
                    onPick={p => { setSelectedPatientId(p.id); setSelectedPatientName(p.name); setPatientSearch(''); }}
                  />
                </div>
              )}
            </div>
            <div>
              <Label>Assigned Counsellor</Label>
              <Select value={assignedCounsellorId || ''} onValueChange={v => setAssignedCounsellorId(v || null)}>
                <SelectTrigger className="mt-1"><SelectValue placeholder="Select counsellor" /></SelectTrigger>
                <SelectContent>
                  {staffList.map((s: any) => (
                    <SelectItem key={s.user_id} value={s.user_id}>
                      {s.full_name || s.user_id} ({s.staff_role})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Add Procedure */}
          <div>
            <Label>Add Procedure</Label>
            <div className="flex gap-2 mt-1">
              <div className="min-w-0 flex-1">
                <DialogSearchInput placeholder="Search procedures..." value={procSearch} onChange={setProcSearch}
                  loading={loadingProcedures} error={procedureError}
                  items={filteredProcs.map((p: any) => ({ id: p.id, name: p.procedure_name, detail: `₹${p.base_price || 0}` }))}
                  onPick={item => { const proc = procedures.find((p: any) => p.id === item.id); if (proc) addProcedureItem(proc); setProcSearch(''); }} />
              </div>
              <Button variant="outline" size="sm" onClick={addBlankItem}><Plus className="w-4 h-4 mr-1" /> Custom</Button>
            </div>
          </div>

          {/* Line Items Table */}
          <div className="border rounded-md overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="min-w-[200px]">Item</TableHead>
                  <TableHead className="w-16">Qty</TableHead>
                  <TableHead className="w-20">Sessions</TableHead>
                  <TableHead className="w-24">Unit Price</TableHead>
                  <TableHead className="w-24">Discount</TableHead>
                  <TableHead className="w-20">Tax %</TableHead>
                  <TableHead className="w-24 text-right">Total</TableHead>
                  <TableHead className="w-10"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((item, idx) => (
                  <TableRow key={idx}>
                    <TableCell>
                      <Input
                        value={item.item_name}
                        onChange={e => updateItem(idx, 'item_name', e.target.value)}
                        className="h-8 text-sm"
                        placeholder="Item name"
                      />
                    </TableCell>
                    <TableCell>
                      <Input type="number" min={1} value={item.quantity} onChange={e => updateItem(idx, 'quantity', parseInt(e.target.value) || 1)} className="h-8 text-sm w-14" />
                    </TableCell>
                    <TableCell>
                      <Input type="number" min={1} value={item.sessions} onChange={e => updateItem(idx, 'sessions', parseInt(e.target.value) || 1)} className="h-8 text-sm w-16" />
                    </TableCell>
                    <TableCell>
                      <Input type="number" min={0} value={item.unit_price} onChange={e => updateItem(idx, 'unit_price', parseFloat(e.target.value) || 0)} className="h-8 text-sm w-20" />
                    </TableCell>
                    <TableCell>
                      <Input type="number" min={0} value={item.discount_amount} onChange={e => updateItem(idx, 'discount_amount', parseFloat(e.target.value) || 0)} className="h-8 text-sm w-20" />
                    </TableCell>
                    <TableCell>
                      <Input type="number" min={0} max={100} value={item.tax_percent} onChange={e => updateItem(idx, 'tax_percent', parseFloat(e.target.value) || 0)} className="h-8 text-sm w-16" />
                    </TableCell>
                    <TableCell className="text-right font-medium text-sm">₹{item.total_amount.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</TableCell>
                    <TableCell>
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => removeItem(idx)}>
                        <Trash2 className="w-3.5 h-3.5 text-destructive" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
                {items.length === 0 && (
                  <TableRow><TableCell colSpan={8} className="text-center py-6 text-muted-foreground text-sm">No items added yet</TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          </div>

          {/* Totals */}
          <div className="flex justify-end">
            <div className="w-72 space-y-1 text-sm">
              <div className="flex justify-between"><span className="text-muted-foreground">Subtotal</span><span>₹{subtotal.toLocaleString('en-IN')}</span></div>
              <div className="flex justify-between items-center gap-2">
                <span className="text-muted-foreground">Overall Discount %</span>
                <Input type="number" min={0} max={100} value={discountPercent} onChange={e => setDiscountPercent(parseFloat(e.target.value) || 0)} className="h-7 w-16 text-sm" />
              </div>
              <div className="flex justify-between"><span className="text-muted-foreground">Total Discount</span><span className="text-destructive">-₹{totalDiscount.toLocaleString('en-IN')}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">Tax</span><span>₹{taxAmount.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</span></div>
              <div className="flex justify-between font-bold text-base border-t pt-1"><span>Grand Total</span><span>₹{grandTotal.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</span></div>
            </div>
          </div>

          {/* Notes */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>Notes (visible to patient)</Label>
              <Textarea value={notes} onChange={e => setNotes(e.target.value)} rows={2} className="mt-1" placeholder="Payment terms, validity info..." />
            </div>
            <div>
              <Label>Internal Notes</Label>
              <Textarea value={internalNotes} onChange={e => setInternalNotes(e.target.value)} rows={2} className="mt-1" placeholder="Internal comments..." />
            </div>
          </div>

          <div>
            <Label>Valid Until</Label>
            <Input type="date" value={validUntil} onChange={e => setValidUntil(e.target.value)} className="w-48 mt-1" />
          </div>
        </div>

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button variant="secondary" onClick={() => handleSave(false)} disabled={saving}>
            <Save className="w-4 h-4 mr-1" /> Save Draft
          </Button>
          <Button onClick={() => handleSave(true)} disabled={saving}>
            <Send className="w-4 h-4 mr-1" /> Save & Send
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
