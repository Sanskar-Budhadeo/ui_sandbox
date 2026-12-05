import React, { useEffect, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Checkbox } from '@/components/ui/checkbox';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';

export type VoucherTemplate = {
  id: string;
  clinic_id: string;
  template_type: 'prepaid' | 'voucher';
  name: string;
  actual_price: number;
  offer_price: number;
  duration_days: number;
  description?: string | null;
  link_type?: 'membership' | 'package' | null;
  link_id?: string | null;
  tax_enabled: boolean;
  tax_phase?: 'on_sell' | 'on_redeem' | null;
  tax_mode?: 'inclusive' | 'exclusive' | null;
  tax_type?: string | null;
  is_active: boolean;
};

type Props = {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  clinicId: string;
  initial: VoucherTemplate | null;
  memberships: { id: string; name: string }[];
  packages: { id: string; name: string }[];
  onSaved: () => void;
};

const blank = (clinicId: string): Partial<VoucherTemplate> => ({
  clinic_id: clinicId,
  template_type: 'voucher',
  name: '',
  actual_price: 0,
  offer_price: 0,
  duration_days: 365,
  description: '',
  link_type: null,
  link_id: null,
  tax_enabled: false,
  tax_phase: null,
  tax_mode: null,
  tax_type: null,
  is_active: true,
});

export const VoucherTemplateFormDialog: React.FC<Props> = ({
  open, onOpenChange, clinicId, initial, memberships, packages, onSaved,
}) => {
  const [form, setForm] = useState<Partial<VoucherTemplate>>(blank(clinicId));

  useEffect(() => {
    if (open) setForm(initial ? { ...initial } : blank(clinicId));
  }, [open, initial, clinicId]);

  const set = (patch: Partial<VoucherTemplate>) => setForm((f) => ({ ...f, ...patch }));

  const save = useMutation({
    mutationFn: async () => {
      if (!form.name?.trim()) throw new Error('Name is required');
      const payload = {
        clinic_id: clinicId,
        template_type: form.template_type,
        name: form.name.trim(),
        actual_price: Number(form.actual_price) || 0,
        offer_price: Number(form.offer_price) || 0,
        duration_days: Number(form.duration_days) || 0,
        description: form.description || null,
        link_type: form.link_type || null,
        link_id: form.link_type ? form.link_id || null : null,
        tax_enabled: !!form.tax_enabled,
        tax_phase: form.tax_enabled ? form.tax_phase || 'on_sell' : null,
        tax_mode: form.tax_enabled && form.tax_phase === 'on_sell' ? form.tax_mode || 'exclusive' : null,
        tax_type: form.tax_enabled ? form.tax_type || null : null,
        is_active: form.is_active ?? true,
      };
      if (initial?.id) {
        const { error } = await supabase.from('voucher_templates' as any).update(payload).eq('id', initial.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('voucher_templates' as any).insert(payload);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      toast.success(initial ? 'Template updated' : 'Template created');
      onSaved();
      onOpenChange(false);
    },
    onError: (e: any) => toast.error(e.message || 'Save failed'),
  });

  const linkOptions = form.link_type === 'membership' ? memberships : form.link_type === 'package' ? packages : [];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{initial ? 'Edit' : 'Add'} Voucher / Prepaid</DialogTitle>
        </DialogHeader>

        <div className="grid gap-4 py-2">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Type *</Label>
              <Select value={form.template_type} onValueChange={(v) => set({ template_type: v as any })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="voucher">Voucher</SelectItem>
                  <SelectItem value="prepaid">Prepaid</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Name *</Label>
              <Input value={form.name || ''} onChange={(e) => set({ name: e.target.value })} placeholder="e.g. Family 365" />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label>Actual Price (₹)</Label>
              <Input type="number" min={0} value={form.actual_price ?? 0} onChange={(e) => set({ actual_price: Number(e.target.value) })} />
            </div>
            <div className="space-y-2">
              <Label>Offer Price (₹)</Label>
              <Input type="number" min={0} value={form.offer_price ?? 0} onChange={(e) => set({ offer_price: Number(e.target.value) })} />
            </div>
            <div className="space-y-2">
              <Label>Duration (days)</Label>
              <Input type="number" min={0} value={form.duration_days ?? 0} onChange={(e) => set({ duration_days: Number(e.target.value) })} />
            </div>
          </div>

          <div className="space-y-2">
            <Label>Description</Label>
            <Textarea rows={2} value={form.description || ''} onChange={(e) => set({ description: e.target.value })} placeholder="Narration or notes..." />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Connect With</Label>
              <Select
                value={form.link_type || 'none'}
                onValueChange={(v) => set({ link_type: v === 'none' ? null : (v as any), link_id: null })}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">None</SelectItem>
                  <SelectItem value="membership">Membership</SelectItem>
                  <SelectItem value="package">Package</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Select</Label>
              <Select
                value={form.link_id || ''}
                onValueChange={(v) => set({ link_id: v })}
                disabled={!form.link_type}
              >
                <SelectTrigger><SelectValue placeholder={form.link_type ? 'Choose...' : 'Select link type first'} /></SelectTrigger>
                <SelectContent>
                  {linkOptions.map((o) => (
                    <SelectItem key={o.id} value={o.id}>{o.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="rounded-lg border p-4 space-y-3">
            <div className="flex items-center gap-3">
              <Checkbox
                id="tax_enabled"
                checked={!!form.tax_enabled}
                onCheckedChange={(c) => set({ tax_enabled: !!c })}
              />
              <Label htmlFor="tax_enabled" className="cursor-pointer font-medium">Apply Tax</Label>
            </div>

            {form.tax_enabled && (
              <div className="space-y-3 pl-7">
                <div>
                  <Label className="text-sm">When?</Label>
                  <RadioGroup
                    className="flex gap-6 mt-2"
                    value={form.tax_phase || 'on_sell'}
                    onValueChange={(v) => set({ tax_phase: v as any })}
                  >
                    <div className="flex items-center gap-2">
                      <RadioGroupItem value="on_sell" id="on_sell" />
                      <Label htmlFor="on_sell" className="cursor-pointer">On Sell</Label>
                    </div>
                    <div className="flex items-center gap-2">
                      <RadioGroupItem value="on_redeem" id="on_redeem" />
                      <Label htmlFor="on_redeem" className="cursor-pointer">On Redeem</Label>
                    </div>
                  </RadioGroup>
                </div>

                {form.tax_phase === 'on_sell' && (
                  <div>
                    <Label className="text-sm">Pricing</Label>
                    <RadioGroup
                      className="flex gap-6 mt-2"
                      value={form.tax_mode || 'exclusive'}
                      onValueChange={(v) => set({ tax_mode: v as any })}
                    >
                      <div className="flex items-center gap-2">
                        <RadioGroupItem value="inclusive" id="inclusive" />
                        <Label htmlFor="inclusive" className="cursor-pointer">Tax Inclusive</Label>
                      </div>
                      <div className="flex items-center gap-2">
                        <RadioGroupItem value="exclusive" id="exclusive" />
                        <Label htmlFor="exclusive" className="cursor-pointer">Tax Exclusive</Label>
                      </div>
                    </RadioGroup>
                  </div>
                )}

                <div className="space-y-2 max-w-xs">
                  <Label className="text-sm">Tax Type</Label>
                  <Select value={form.tax_type || ''} onValueChange={(v) => set({ tax_type: v })}>
                    <SelectTrigger><SelectValue placeholder="Choose..." /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="GST_5">GST 5%</SelectItem>
                      <SelectItem value="GST_12">GST 12%</SelectItem>
                      <SelectItem value="GST_18">GST 18%</SelectItem>
                      <SelectItem value="GST_28">GST 28%</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center gap-3">
            <Switch id="is_active" checked={!!form.is_active} onCheckedChange={(c) => set({ is_active: c })} />
            <Label htmlFor="is_active" className="cursor-pointer">Active</Label>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={() => save.mutate()} disabled={save.isPending}>
            {save.isPending ? 'Saving...' : initial ? 'Update' : 'Save'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
