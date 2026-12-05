/**
 * BillingMastersPage — manages clinic-scoped invoice number series and coupons.
 * Mounted under Billing & Finance Hub → "Series & Coupons".
 */
import React, { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Plus, Loader2, Hash, Tag, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { useClinicAdminAuth } from '@/clinic-admin/hooks/useClinicAdminAuth';
import { MasterBulkImportButton } from '@/components/bulk-upload';

interface SeriesRow {
  id: string;
  prefix: string;
  current_number: number;
  padding: number;
  is_default: boolean;
  is_active: boolean;
}

interface CouponRow {
  id: string;
  code: string;
  description: string | null;
  discount_type: 'percent' | 'amount';
  discount_value: number;
  min_invoice_amount: number | null;
  max_discount_amount: number | null;
  usage_limit: number | null;
  usage_count: number;
  valid_from: string | null;
  valid_until: string | null;
  is_active: boolean;
}

const BillingMastersPage: React.FC<{ section?: string }> = ({ section }) => {
  const { clinicId } = useClinicAdminAuth();
  const [loading, setLoading] = useState(true);
  const [series, setSeries] = useState<SeriesRow[]>([]);
  const [coupons, setCoupons] = useState<CouponRow[]>([]);

  // Series form
  const [newSeries, setNewSeries] = useState({ prefix: '', current_number: 0, padding: 4, is_default: false });
  const [savingSeries, setSavingSeries] = useState(false);

  // Coupon form
  const [newCoupon, setNewCoupon] = useState({
    code: '',
    description: '',
    discount_type: 'percent' as 'percent' | 'amount',
    discount_value: 10,
    min_invoice_amount: '',
    max_discount_amount: '',
    usage_limit: '',
    valid_from: '',
    valid_until: '',
  });
  const [savingCoupon, setSavingCoupon] = useState(false);

  const load = async () => {
    if (!clinicId) return;
    setLoading(true);
    const [s, c] = await Promise.all([
      supabase.from('invoice_number_series').select('*').eq('clinic_id', clinicId).order('created_at'),
      supabase.from('coupons').select('*').eq('clinic_id', clinicId).order('created_at', { ascending: false }),
    ]);
    setSeries((s.data as SeriesRow[]) || []);
    setCoupons((c.data as CouponRow[]) || []);
    setLoading(false);
  };

  useEffect(() => { load(); }, [clinicId]);

  const addSeries = async () => {
    if (!clinicId || !newSeries.prefix.trim()) { toast.error('Prefix required'); return; }
    setSavingSeries(true);
    const { error } = await supabase.from('invoice_number_series').insert({
      clinic_id: clinicId,
      prefix: newSeries.prefix.trim().toUpperCase(),
      current_number: newSeries.current_number || 0,
      padding: newSeries.padding || 4,
      is_default: newSeries.is_default,
      is_active: true,
    });
    setSavingSeries(false);
    if (error) { toast.error(error.message); return; }
    toast.success('Series added');
    setNewSeries({ prefix: '', current_number: 0, padding: 4, is_default: false });
    load();
  };

  const toggleSeriesActive = async (row: SeriesRow) => {
    await supabase.from('invoice_number_series').update({ is_active: !row.is_active }).eq('id', row.id);
    load();
  };

  const setDefaultSeries = async (row: SeriesRow) => {
    if (!clinicId) return;
    // Clear default on others
    await supabase.from('invoice_number_series').update({ is_default: false }).eq('clinic_id', clinicId);
    await supabase.from('invoice_number_series').update({ is_default: true }).eq('id', row.id);
    load();
  };

  const addCoupon = async () => {
    if (!clinicId || !newCoupon.code.trim()) { toast.error('Code required'); return; }
    setSavingCoupon(true);
    const { error } = await supabase.from('coupons').insert({
      clinic_id: clinicId,
      code: newCoupon.code.trim().toUpperCase(),
      description: newCoupon.description.trim() || null,
      discount_type: newCoupon.discount_type,
      discount_value: Number(newCoupon.discount_value) || 0,
      min_invoice_amount: newCoupon.min_invoice_amount ? Number(newCoupon.min_invoice_amount) : null,
      max_discount_amount: newCoupon.max_discount_amount ? Number(newCoupon.max_discount_amount) : null,
      usage_limit: newCoupon.usage_limit ? Number(newCoupon.usage_limit) : null,
      valid_from: newCoupon.valid_from || null,
      valid_until: newCoupon.valid_until || null,
      is_active: true,
    });
    setSavingCoupon(false);
    if (error) { toast.error(error.message); return; }
    toast.success('Coupon created');
    setNewCoupon({
      code: '', description: '', discount_type: 'percent', discount_value: 10,
      min_invoice_amount: '', max_discount_amount: '', usage_limit: '',
      valid_from: '', valid_until: '',
    });
    load();
  };

  const toggleCouponActive = async (row: CouponRow) => {
    await supabase.from('coupons').update({ is_active: !row.is_active }).eq('id', row.id);
    load();
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="w-full space-y-4">
      <div>
        <p className="text-sm text-muted-foreground">Manage invoice number series and coupon codes.</p>
      </div>

      <Tabs value={section} defaultValue="series">
        {!section && <TabsList>
          <TabsTrigger value="series"><Hash className="h-4 w-4 mr-1.5" />Number Series</TabsTrigger>
          <TabsTrigger value="coupons"><Tag className="h-4 w-4 mr-1.5" />Coupons</TabsTrigger>
        </TabsList>}

        {/* Invoice Number Series */}
        <TabsContent value="series" className="space-y-4 mt-4">
          <div className="flex justify-end">
            <MasterBulkImportButton entity="invoice_series" clinicId={clinicId} onComplete={load} label="Bulk Import Series" />
          </div>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Add new series</CardTitle>
              <CardDescription>Each invoice can use a different prefix. Numbers auto-increment.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                <div>
                  <Label className="text-xs">Prefix</Label>
                  <Input
                    value={newSeries.prefix}
                    onChange={(e) => setNewSeries(s => ({ ...s, prefix: e.target.value.toUpperCase() }))}
                    placeholder="INV-"
                    className="uppercase"
                  />
                </div>
                <div>
                  <Label className="text-xs">Start at #</Label>
                  <Input
                    type="number" min={0}
                    value={newSeries.current_number}
                    onChange={(e) => setNewSeries(s => ({ ...s, current_number: Number(e.target.value) }))}
                  />
                </div>
                <div>
                  <Label className="text-xs">Padding</Label>
                  <Input
                    type="number" min={1} max={10}
                    value={newSeries.padding}
                    onChange={(e) => setNewSeries(s => ({ ...s, padding: Number(e.target.value) }))}
                  />
                </div>
                <div className="flex items-end gap-2">
                  <label className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Switch
                      checked={newSeries.is_default}
                      onCheckedChange={(v) => setNewSeries(s => ({ ...s, is_default: v }))}
                    />
                    Default
                  </label>
                </div>
              </div>
              <Button onClick={addSeries} disabled={savingSeries}>
                {savingSeries ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Plus className="h-4 w-4 mr-1" />}
                Add Series
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="text-base">Existing series</CardTitle></CardHeader>
            <CardContent>
              {series.length === 0 ? (
                <p className="text-sm text-muted-foreground">No series yet.</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Prefix</TableHead>
                      <TableHead>Next #</TableHead>
                      <TableHead>Padding</TableHead>
                      <TableHead>Default</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {series.map(s => (
                      <TableRow key={s.id}>
                        <TableCell className="font-mono">{s.prefix}</TableCell>
                        <TableCell>{s.current_number + 1}</TableCell>
                        <TableCell>{s.padding}</TableCell>
                        <TableCell>
                          {s.is_default ? (
                            <Badge>Default</Badge>
                          ) : (
                            <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => setDefaultSeries(s)}>
                              Make default
                            </Button>
                          )}
                        </TableCell>
                        <TableCell>
                          <Switch checked={s.is_active} onCheckedChange={() => toggleSeriesActive(s)} />
                        </TableCell>
                        <TableCell />
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Coupons */}
        <TabsContent value="coupons" className="space-y-4 mt-4">
          <div className="flex justify-end">
            <MasterBulkImportButton entity="coupon" clinicId={clinicId} onComplete={load} label="Bulk Import Coupons" />
          </div>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Create coupon</CardTitle>
              <CardDescription>Customers enter the code at checkout to apply the discount.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <Label className="text-xs">Code</Label>
                  <Input
                    value={newCoupon.code}
                    onChange={(e) => setNewCoupon(c => ({ ...c, code: e.target.value.toUpperCase() }))}
                    placeholder="WELCOME10"
                    className="uppercase"
                  />
                </div>
                <div>
                  <Label className="text-xs">Type</Label>
                  <Select
                    value={newCoupon.discount_type}
                    onValueChange={(v) => setNewCoupon(c => ({ ...c, discount_type: v as 'percent' | 'amount' }))}
                  >
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="percent">% Percent</SelectItem>
                      <SelectItem value="amount">₹ Flat amount</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label className="text-xs">Value</Label>
                  <Input
                    type="number" min={0}
                    value={newCoupon.discount_value}
                    onChange={(e) => setNewCoupon(c => ({ ...c, discount_value: Number(e.target.value) }))}
                  />
                </div>
                <div>
                  <Label className="text-xs">Min invoice ₹</Label>
                  <Input
                    type="number" min={0}
                    value={newCoupon.min_invoice_amount}
                    onChange={(e) => setNewCoupon(c => ({ ...c, min_invoice_amount: e.target.value }))}
                    placeholder="Optional"
                  />
                </div>
                <div>
                  <Label className="text-xs">Max discount cap ₹</Label>
                  <Input
                    type="number" min={0}
                    value={newCoupon.max_discount_amount}
                    onChange={(e) => setNewCoupon(c => ({ ...c, max_discount_amount: e.target.value }))}
                    placeholder="Optional"
                  />
                </div>
                <div>
                  <Label className="text-xs">Usage limit</Label>
                  <Input
                    type="number" min={0}
                    value={newCoupon.usage_limit}
                    onChange={(e) => setNewCoupon(c => ({ ...c, usage_limit: e.target.value }))}
                    placeholder="Unlimited"
                  />
                </div>
                <div>
                  <Label className="text-xs">Valid from</Label>
                  <Input
                    type="date"
                    value={newCoupon.valid_from}
                    onChange={(e) => setNewCoupon(c => ({ ...c, valid_from: e.target.value }))}
                  />
                </div>
                <div>
                  <Label className="text-xs">Valid until</Label>
                  <Input
                    type="date"
                    value={newCoupon.valid_until}
                    onChange={(e) => setNewCoupon(c => ({ ...c, valid_until: e.target.value }))}
                  />
                </div>
                <div className="md:col-span-3">
                  <Label className="text-xs">Description</Label>
                  <Input
                    value={newCoupon.description}
                    onChange={(e) => setNewCoupon(c => ({ ...c, description: e.target.value }))}
                    placeholder="Internal note (optional)"
                  />
                </div>
              </div>
              <Button onClick={addCoupon} disabled={savingCoupon}>
                {savingCoupon ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Plus className="h-4 w-4 mr-1" />}
                Create Coupon
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="text-base">Existing coupons</CardTitle></CardHeader>
            <CardContent>
              {coupons.length === 0 ? (
                <p className="text-sm text-muted-foreground">No coupons yet.</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Code</TableHead>
                      <TableHead>Discount</TableHead>
                      <TableHead>Min ₹</TableHead>
                      <TableHead>Cap ₹</TableHead>
                      <TableHead>Used / Limit</TableHead>
                      <TableHead>Validity</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {coupons.map(c => (
                      <TableRow key={c.id}>
                        <TableCell className="font-mono font-semibold">{c.code}</TableCell>
                        <TableCell>
                          {c.discount_type === 'percent'
                            ? `${c.discount_value}%`
                            : `₹${c.discount_value}`}
                        </TableCell>
                        <TableCell>{c.min_invoice_amount ? `₹${c.min_invoice_amount}` : '—'}</TableCell>
                        <TableCell>{c.max_discount_amount ? `₹${c.max_discount_amount}` : '—'}</TableCell>
                        <TableCell>{c.usage_count} / {c.usage_limit ?? '∞'}</TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {c.valid_from || '—'} → {c.valid_until || '∞'}
                        </TableCell>
                        <TableCell>
                          <Switch checked={c.is_active} onCheckedChange={() => toggleCouponActive(c)} />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default BillingMastersPage;
