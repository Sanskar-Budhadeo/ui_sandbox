import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useClinic } from '@/hooks/useClinic';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Plus, Pencil, Trash2, IndianRupee, Upload } from 'lucide-react';
import { AiGenerateButton } from '@/components/ui/AiGenerateButton';
import { toast } from 'sonner';
import { BulkUploadDialog, ColumnMapping, ValidationResult } from '@/components/bulk-upload';
import { useLookupValues } from '@/hooks/useLookupValues';

interface PricingTier {
  id: string;
  clinic_id: string;
  ref_type: string;
  ref_id: string;
  tier_type: string;
  tier_name: string;
  price: number | null;
  discount_percent: number | null;
  effective_from: string | null;
  effective_until: string | null;
  is_active: boolean;
}

// TIER_TYPES and REF_TYPES now fetched from DB via useLookupValues

const BULK_COLUMNS: ColumnMapping[] = [
  { templateColumn: 'Tier Name', required: true, description: 'e.g. Gold Member Price' },
  { templateColumn: 'Tier Type', required: true, description: 'base, member, package, promo, area_based, practitioner_premium' },
  { templateColumn: 'Ref Type', required: false, description: 'procedure, service, or product' },
  { templateColumn: 'Price', required: false, description: 'Numeric value' },
  { templateColumn: 'Discount %', required: false, description: 'Percentage discount' },
  { templateColumn: 'Effective From', required: false, description: 'YYYY-MM-DD' },
  { templateColumn: 'Effective Until', required: false, description: 'YYYY-MM-DD' },
];

export default function MasterPricingTiers() {
  const { clinic } = useClinic();
  const { data: tierTypes = [] } = useLookupValues('tier_type');
  const { data: refTypes = [] } = useLookupValues('ref_type');
  const [tiers, setTiers] = useState<PricingTier[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<PricingTier | null>(null);
  const [filterType, setFilterType] = useState<string>('all');
  const [showBulkUpload, setShowBulkUpload] = useState(false);
  const [form, setForm] = useState({ ref_type: 'procedure', ref_id: '', tier_type: 'base', tier_name: '', price: '', discount_percent: '' });

  const fetchTiers = useCallback(async () => {
    if (!clinic?.id) return;
    setLoading(true);
    try {
      let query = supabase.from('pricing_tiers' as any).select('*').eq('clinic_id', clinic.id).order('tier_type');
      if (filterType !== 'all') query = query.eq('tier_type', filterType);
      const { data, error } = await query;
      if (error) throw error;
      setTiers((data as unknown as PricingTier[]) || []);
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [clinic?.id, filterType]);

  useEffect(() => { fetchTiers(); }, [fetchTiers]);

  const openAdd = () => {
    setEditing(null);
    setForm({ ref_type: 'procedure', ref_id: '', tier_type: 'base', tier_name: '', price: '', discount_percent: '' });
    setDialogOpen(true);
  };

  const openEdit = (tier: PricingTier) => {
    setEditing(tier);
    setForm({ ref_type: tier.ref_type, ref_id: tier.ref_id, tier_type: tier.tier_type, tier_name: tier.tier_name, price: tier.price?.toString() || '', discount_percent: tier.discount_percent?.toString() || '' });
    setDialogOpen(true);
  };

  const handleSave = async () => {
    if (!clinic?.id || !form.tier_name.trim()) return;
    const payload: any = {
      clinic_id: clinic.id, ref_type: form.ref_type,
      ref_id: form.ref_id || '00000000-0000-0000-0000-000000000000',
      tier_type: form.tier_type, tier_name: form.tier_name.trim(),
      price: form.price ? parseFloat(form.price) : null,
      discount_percent: form.discount_percent ? parseFloat(form.discount_percent) : null,
    };
    try {
      if (editing) {
        const { error } = await supabase.from('pricing_tiers' as any).update(payload).eq('id', editing.id);
        if (error) throw error;
        toast.success('Pricing tier updated');
      } else {
        const { error } = await supabase.from('pricing_tiers' as any).insert(payload);
        if (error) throw error;
        toast.success('Pricing tier added');
      }
      setDialogOpen(false);
      fetchTiers();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      const { error } = await supabase.from('pricing_tiers' as any).delete().eq('id', id);
      if (error) throw error;
      toast.success('Pricing tier deleted');
      fetchTiers();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const tierTypeColor = (type: string) => {
    const colors: Record<string, string> = {
      base: 'bg-primary/10 text-primary',
      member: 'bg-scoring-good/10 text-scoring-good',
      package: 'bg-category-cosmetic/10 text-category-cosmetic',
      promo: 'bg-scoring-average/10 text-scoring-average',
      area_based: 'bg-category-skin/10 text-category-skin',
      practitioner_premium: 'bg-category-medicine/10 text-category-medicine',
    };
    return colors[type] || '';
  };

  const validateRow = (row: Record<string, any>, rowIndex: number): ValidationResult => {
    if (!row['Tier Name']?.trim()) return { row: rowIndex, status: 'error', message: 'Tier Name is required', data: row };
    if (!row['Tier Type']?.trim()) return { row: rowIndex, status: 'error', message: 'Tier Type is required', data: row };
    return { row: rowIndex, status: 'valid', data: row };
  };

  const importData = async (validRows: Record<string, any>[]) => {
    const records = validRows.map(r => ({
      tier_name: r['Tier Name']?.trim(),
      tier_type: r['Tier Type']?.trim().toLowerCase() || 'base',
      ref_type: r['Ref Type']?.trim().toLowerCase() || 'procedure',
      ref_id: '00000000-0000-0000-0000-000000000000',
      price: parseFloat(r['Price']) || null,
      discount_percent: parseFloat(r['Discount %']) || null,
      effective_from: r['Effective From']?.trim() || null,
      effective_until: r['Effective Until']?.trim() || null,
      clinic_id: clinic?.id,
    }));
    const { error } = await supabase.from('pricing_tiers' as any).insert(records as any);
    if (error) throw error;
    return { success: records.length, failed: 0 };
  };

  return (
    <>
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2"><IndianRupee className="h-5 w-5" /> Pricing Tiers</CardTitle>
              <CardDescription>Configure multi-tier pricing for procedures, services, and products</CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <Select value={filterType} onValueChange={setFilterType}>
                <SelectTrigger className="w-40"><SelectValue placeholder="Filter" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Tiers</SelectItem>
                  {tierTypes.map(t => <SelectItem key={t.value_code} value={t.value_code}>{t.value_label}</SelectItem>)}
                </SelectContent>
              </Select>
              <Button variant="outline" onClick={() => setShowBulkUpload(true)} size="sm">
                <Upload className="h-4 w-4 mr-1" /> Bulk Upload
              </Button>
              <Button onClick={openAdd} size="sm"><Plus className="h-4 w-4 mr-1" /> Add Tier</Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-center text-muted-foreground py-8">Loading...</p>
          ) : tiers.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">No pricing tiers configured.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Tier Name</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Applies To</TableHead>
                  <TableHead className="text-right">Price</TableHead>
                  <TableHead className="text-right">Discount %</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {tiers.map(tier => (
                  <TableRow key={tier.id}>
                    <TableCell className="font-medium">{tier.tier_name}</TableCell>
                    <TableCell>
                      <Badge className={tierTypeColor(tier.tier_type)} variant="secondary">
                        {tierTypes.find(t => t.value_code === tier.tier_type)?.value_label || tier.tier_type}
                      </Badge>
                    </TableCell>
                    <TableCell className="capitalize">{tier.ref_type}</TableCell>
                    <TableCell className="text-right">{tier.price != null ? `₹${tier.price}` : '—'}</TableCell>
                    <TableCell className="text-right">{tier.discount_percent != null ? `${tier.discount_percent}%` : '—'}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEdit(tier)}><Pencil className="h-3.5 w-3.5" /></Button>
                        <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => handleDelete(tier.id)}><Trash2 className="h-3.5 w-3.5" /></Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit' : 'Add'} Pricing Tier</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            {!editing && (
              <AiGenerateButton
                masterType="pricing_tier"
                placeholder="e.g. Premium membership discount tier"
                onGenerated={(data) => setForm(f => ({
                  ...f,
                  tier_name: data.tier_name || f.tier_name,
                  tier_type: data.tier_type || f.tier_type,
                  ref_type: data.ref_type || f.ref_type,
                  price: data.price?.toString() || f.price,
                  discount_percent: data.discount_percent?.toString() || f.discount_percent,
                }))}
              />
            )}
            <div>
              <Label>Tier Name</Label>
              <Input value={form.tier_name} onChange={e => setForm(f => ({ ...f, tier_name: e.target.value }))} placeholder="e.g. Gold Member Price" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Tier Type</Label>
                <Select value={form.tier_type} onValueChange={v => setForm(f => ({ ...f, tier_type: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{tierTypes.map(t => <SelectItem key={t.value_code} value={t.value_code}>{t.value_label}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div>
                <Label>Applies To</Label>
                <Select value={form.ref_type} onValueChange={v => setForm(f => ({ ...f, ref_type: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{refTypes.map(t => <SelectItem key={t.value_code} value={t.value_code}>{t.value_label}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Price (₹)</Label>
                <Input type="number" value={form.price} onChange={e => setForm(f => ({ ...f, price: e.target.value }))} placeholder="0.00" />
              </div>
              <div>
                <Label>Discount %</Label>
                <Input type="number" value={form.discount_percent} onChange={e => setForm(f => ({ ...f, discount_percent: e.target.value }))} placeholder="0" />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleSave} disabled={!form.tier_name.trim()}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {clinic?.id && (
        <BulkUploadDialog
          open={showBulkUpload}
          onClose={() => setShowBulkUpload(false)}
          entityType="pricing_tier"
          clinicId={clinic.id}
          branchId={null}
          onComplete={fetchTiers}
          templateColumns={BULK_COLUMNS}
          validateRow={validateRow}
          importData={importData}
        />
      )}
    </>
  );
}
