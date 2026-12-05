import React, { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Plus, X } from 'lucide-react';
import type { ApplicabilityItem, MembershipKind } from '@/components/billing/core/membershipRules';

interface Props {
  clinicId: string;
  value: ApplicabilityItem[];
  onChange: (items: ApplicabilityItem[]) => void;
}

const KIND_LABEL: Record<MembershipKind, string> = {
  service: 'Service',
  product: 'Product',
  package: 'Package',
  prepaid: 'Prepaid',
  voucher: 'Voucher',
};

export const MembershipApplicabilityBuilder: React.FC<Props> = ({ clinicId, value, onChange }) => {
  const [draftKind, setDraftKind] = useState<MembershipKind>('service');
  const [options, setOptions] = useState<{ id: string; name: string }[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');
  const [discountType, setDiscountType] = useState<'percent' | 'flat'>('percent');
  const [discountValue, setDiscountValue] = useState<number>(0);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      let res: any[] = [];
      if (draftKind === 'service') {
        const { data } = await supabase
          .from('clinic_procedures' as any)
          .select('id, procedure_name')
          .eq('clinic_id', clinicId)
          .limit(500);
        res = (data || []).map((r: any) => ({ id: r.id, name: r.procedure_name }));
      } else if (draftKind === 'product') {
        const { data } = await supabase
          .from('inventory_items' as any)
          .select('id, item_name')
          .eq('clinic_id', clinicId)
          .limit(500);
        res = (data || []).map((r: any) => ({ id: r.id, name: r.item_name }));
      } else if (draftKind === 'package') {
        const { data } = await supabase
          .from('treatment_packages' as any)
          .select('id, package_name')
          .eq('clinic_id', clinicId)
          .limit(500);
        res = (data || []).map((r: any) => ({ id: r.id, name: r.package_name }));
      } else {
        const voucherType = draftKind === 'prepaid' ? 'prepaid' : 'voucher';
        const { data } = await supabase
          .from('voucher_templates' as any)
          .select('id, name, voucher_type')
          .eq('clinic_id', clinicId)
          .eq('voucher_type', voucherType)
          .limit(500);
        res = (data || []).map((r: any) => ({ id: r.id, name: r.name }));
      }
      if (!cancelled) {
        setOptions(res);
        setSelectedId('');
      }
    })();
    return () => { cancelled = true; };
  }, [draftKind, clinicId]);

  const addItem = () => {
    if (!selectedId) return;
    const opt = options.find((o) => o.id === selectedId);
    if (!opt) return;
    if (value.some((v) => v.kind === draftKind && v.ref_id === selectedId)) return;
    onChange([
      ...value,
      { kind: draftKind, ref_id: selectedId, name: opt.name, discount_type: discountType, discount_value: discountValue },
    ]);
    setSelectedId('');
    setDiscountValue(0);
  };

  const removeItem = (kind: MembershipKind, ref_id: string) => {
    onChange(value.filter((v) => !(v.kind === kind && v.ref_id === ref_id)));
  };

  return (
    <div className="space-y-3 rounded-md border border-border p-3 bg-muted/30">
      <Label className="text-sm font-medium">Applicability — per item discounts</Label>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-2 items-end">
        <div className="md:col-span-3">
          <Label className="text-xs">Type</Label>
          <Select value={draftKind} onValueChange={(v) => setDraftKind(v as MembershipKind)}>
            <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
            <SelectContent>
              {(Object.keys(KIND_LABEL) as MembershipKind[]).map((k) => (
                <SelectItem key={k} value={k}>{KIND_LABEL[k]}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="md:col-span-4">
          <Label className="text-xs">Item</Label>
          <Select value={selectedId} onValueChange={setSelectedId}>
            <SelectTrigger className="h-9"><SelectValue placeholder="Select..." /></SelectTrigger>
            <SelectContent>
              {options.map((o) => (
                <SelectItem key={o.id} value={o.id}>{o.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="md:col-span-2">
          <Label className="text-xs">Discount</Label>
          <Select value={discountType} onValueChange={(v) => setDiscountType(v as 'percent' | 'flat')}>
            <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="percent">%</SelectItem>
              <SelectItem value="flat">₹</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="md:col-span-2">
          <Label className="text-xs">Value</Label>
          <Input
            type="number" min={0}
            value={discountValue}
            onChange={(e) => setDiscountValue(Number(e.target.value))}
            className="h-9"
          />
        </div>
        <div className="md:col-span-1">
          <Button type="button" size="sm" onClick={addItem} disabled={!selectedId} className="w-full h-9">
            <Plus className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {value.length > 0 ? (
        <div className="space-y-1.5">
          {value.map((v) => (
            <div key={`${v.kind}-${v.ref_id}`} className="flex items-center justify-between rounded-md border border-border bg-background px-3 py-2 text-sm">
              <div className="flex items-center gap-2 min-w-0">
                <Badge variant="outline" className="text-[10px]">{KIND_LABEL[v.kind]}</Badge>
                <span className="truncate">{v.name || v.ref_id}</span>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-xs text-muted-foreground">
                  {v.discount_type === 'percent' ? `${v.discount_value}%` : `₹${v.discount_value}`}
                </span>
                <Button type="button" variant="ghost" size="icon" className="h-6 w-6" onClick={() => removeItem(v.kind, v.ref_id)}>
                  <X className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">No specific items added. Falls back to weekday/weekend discount on selected applies-to types.</p>
      )}
    </div>
  );
};
