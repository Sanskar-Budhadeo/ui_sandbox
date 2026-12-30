import { useState, useEffect } from 'react';
import { useClinic } from '@/hooks/useClinic';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { useClinicAdminHeaderActions } from '../hooks/useClinicAdminHeaderActions';
import { IndianRupee, Building2, Edit2, Trash2, Plus, Loader2, ArrowUpDown, Check } from 'lucide-react';
import { MasterBulkImportButton } from '@/components/bulk-upload';

interface Procedure {
  id: string;
  procedure_name: string;
  base_price: number;
  category_name?: string;
}

interface Branch {
  id: string;
  branch_name: string;
  branch_code: string;
}

interface PriceOverride {
  id: string;
  branch_id: string;
  procedure_id: string;
  override_price: number;
  override_reason: string | null;
  is_active: boolean;
}

export default function CentralPricingEngine() {
  const { clinic } = useClinic();
  const { toast } = useToast();
  const { setActions, clearActions } = useClinicAdminHeaderActions();
  const [procedures, setProcedures] = useState<Procedure[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [overrides, setOverrides] = useState<PriceOverride[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedBranch, setSelectedBranch] = useState<string>('all');
  const [editDialog, setEditDialog] = useState<{ open: boolean; procedureId: string; branchId: string; currentPrice: number; reason: string; existingId?: string }>({ open: false, procedureId: '', branchId: '', currentPrice: 0, reason: '' });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setActions(
      <div className="flex items-center gap-2">
        <Select value={selectedBranch} onValueChange={setSelectedBranch}>
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="Filter Branch" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Branches</SelectItem>
            {branches.map(b => (
              <SelectItem key={b.id} value={b.id}>{b.branch_name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    );
    return () => clearActions();
  }, [branches, selectedBranch, setActions, clearActions]);

  useEffect(() => {
    if (clinic?.id) fetchAll();
  }, [clinic?.id]);

  const fetchAll = async () => {
    if (!clinic?.id) return;
    setLoading(true);
    try {
      const procQuery = supabase.from('clinic_procedures').select('id, procedure_name, base_price');
      const procRes = await (procQuery as any).eq('clinic_id', clinic.id).eq('is_active', true).order('procedure_name');
      const branchQuery = supabase.from('clinic_branches').select('id, branch_name, branch_code');
      const branchRes = await (branchQuery as any).eq('clinic_id', clinic.id).eq('is_active', true).order('branch_name');
      const overrideRes = await (supabase.from('branch_price_overrides' as any).select('*') as any).eq('clinic_id', clinic.id).eq('is_active', true);
      setProcedures(procRes.data || []);
      setBranches(branchRes.data || []);
      setOverrides((overrideRes.data as any[]) || []);
    } catch (err) {
      console.error('Error fetching pricing data:', err);
    } finally {
      setLoading(false);
    }
  };

  const getOverrideForCell = (procedureId: string, branchId: string) => {
    return overrides.find(o => o.procedure_id === procedureId && o.branch_id === branchId);
  };

  const handleSaveOverride = async () => {
    if (!clinic?.id) return;
    if (Number.isNaN(Number(editDialog.currentPrice)) || Number(editDialog.currentPrice) < 0) {
      toast({ title: 'Invalid price', description: 'Override price cannot be negative', variant: 'destructive' });
      return;
    }
    setSaving(true);
    try {
      const payload = {
        clinic_id: clinic.id,
        branch_id: editDialog.branchId,
        procedure_id: editDialog.procedureId,
        override_price: editDialog.currentPrice,
        override_reason: editDialog.reason || null,
        is_active: true,
      };

      if (editDialog.existingId) {
        const { error } = await supabase.from('branch_price_overrides' as any).update({ override_price: editDialog.currentPrice, override_reason: editDialog.reason || null } as any).eq('id', editDialog.existingId);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('branch_price_overrides' as any).insert(payload as any);
        if (error) throw error;
      }
      toast({ title: 'Price override saved' });
      setEditDialog({ open: false, procedureId: '', branchId: '', currentPrice: 0, reason: '' });
      fetchAll();
    } catch (err: any) {
      toast({ title: 'Error', description: err.message, variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteOverride = async (id: string) => {
    try {
      const { error } = await supabase.from('branch_price_overrides' as any).delete().eq('id', id);
      if (error) throw error;
      toast({ title: 'Override removed — branch will use central price' });
      fetchAll();
    } catch (err: any) {
      toast({ title: 'Error', description: err.message, variant: 'destructive' });
    }
  };

  const filteredBranches = selectedBranch === 'all' ? branches : branches.filter(b => b.id === selectedBranch);

  if (loading) {
    return <div className="flex items-center justify-center h-64"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>;
  }

  return (
    <div className="min-h-full bg-white space-y-5">
      {/* Header & Secondary Import Actions */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-neutral-950">Central Pricing</h1>
          <p className="text-sm text-neutral-500 mt-0.5">
            Set clinic-wide base prices. Branches inherit central prices unless overridden.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <MasterBulkImportButton
            entity="branch_price_override"
            clinicId={clinic?.id}
            branchId={selectedBranch === 'all' ? null : selectedBranch}
            onComplete={fetchAll}
            label="Import Price Overrides"
          />
          <MasterBulkImportButton
            entity="doctor_branch_fee"
            clinicId={clinic?.id}
            onComplete={fetchAll}
            label="Import Doctor Fees"
          />
          <MasterBulkImportButton
            entity="branch_product_price_override"
            clinicId={clinic?.id}
            branchId={selectedBranch === 'all' ? null : selectedBranch}
            onComplete={fetchAll}
            label="Import Product Prices"
          />
        </div>
      </div>

      {/* Compact 4-Metric Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-neutral-200 rounded-xl border border-neutral-200 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.03)] overflow-hidden">
        <div className="px-4 py-3 flex items-center gap-3">
          <div className="h-9 w-9 rounded-lg bg-[#FAF8F4] border border-neutral-200 flex items-center justify-center shrink-0">
            <IndianRupee className="h-4 w-4 text-neutral-800" />
          </div>
          <div>
            <div className="text-lg font-bold text-neutral-950 leading-none tabular-nums">{procedures.length}</div>
            <div className="text-xs text-neutral-500 mt-1">Procedures</div>
          </div>
        </div>
        <div className="px-4 py-3 flex items-center gap-3">
          <div className="h-9 w-9 rounded-lg bg-[#FAF8F4] border border-neutral-200 flex items-center justify-center shrink-0">
            <Building2 className="h-4 w-4 text-neutral-800" />
          </div>
          <div>
            <div className="text-lg font-bold text-neutral-950 leading-none tabular-nums">{branches.length}</div>
            <div className="text-xs text-neutral-500 mt-1">Branches</div>
          </div>
        </div>
        <div className="px-4 py-3 flex items-center gap-3">
          <div className="h-9 w-9 rounded-lg bg-amber-50 border border-amber-200/80 flex items-center justify-center shrink-0">
            <Edit2 className="h-4 w-4 text-amber-700" />
          </div>
          <div>
            <div className="text-lg font-bold text-neutral-950 leading-none tabular-nums">{overrides.length}</div>
            <div className="text-xs text-neutral-500 mt-1">Price Overrides</div>
          </div>
        </div>
        <div className="px-4 py-3 flex items-center gap-3">
          <div className="h-9 w-9 rounded-lg bg-emerald-50 border border-emerald-200/80 flex items-center justify-center shrink-0">
            <IndianRupee className="h-4 w-4 text-emerald-700" />
          </div>
          <div>
            <div className="text-lg font-bold text-neutral-950 leading-none tabular-nums">{procedures.length * branches.length - overrides.length}</div>
            <div className="text-xs text-neutral-500 mt-1">Using Central Price</div>
          </div>
        </div>
      </div>

      {/* Pricing Matrix */}
      <Card className="rounded-xl border border-neutral-200 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.03)] overflow-hidden">
        <CardHeader className="px-4 py-3 border-b border-neutral-100 flex flex-row items-center justify-between gap-2 space-y-0">
          <div>
            <CardTitle className="text-sm font-semibold text-neutral-950">Procedure Pricing Matrix</CardTitle>
            <CardDescription className="text-xs text-neutral-500">
              Compare central base prices with branch-level pricing and overrides
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {procedures.length === 0 ? (
            <p className="p-6 text-sm text-neutral-500">No procedures configured. Add procedures in Master Data first.</p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader className="bg-[#FAF8F4] border-b border-neutral-200">
                  <TableRow className="hover:bg-transparent border-neutral-200">
                    <TableHead className="sticky left-0 bg-[#FAF8F4] z-10 min-w-[200px] text-xs font-semibold uppercase tracking-wider text-neutral-600">
                      Procedure
                    </TableHead>
                    <TableHead className="text-right min-w-[130px] text-xs font-semibold uppercase tracking-wider text-neutral-600">
                      <div className="flex items-center justify-end gap-1">
                        <Building2 className="h-3.5 w-3.5" />
                        Central Price
                      </div>
                    </TableHead>
                    {filteredBranches.map(branch => (
                      <TableHead key={branch.id} className="text-right min-w-[170px]">
                        <Badge variant="outline" className="bg-white text-neutral-700 border-neutral-200 text-[10px] font-semibold">
                          {branch.branch_code}
                        </Badge>
                        <div className="text-xs font-medium text-neutral-800 mt-1">{branch.branch_name}</div>
                      </TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {procedures.map(proc => (
                    <TableRow key={proc.id} className="border-neutral-100 hover:bg-[#FAF8F4]/50 transition-colors">
                      <TableCell className="sticky left-0 bg-white z-10 font-semibold text-sm text-neutral-950">
                        {proc.procedure_name}
                      </TableCell>
                      <TableCell className="text-right font-mono text-sm font-semibold text-neutral-950 bg-[#FAF8F4]/40 tabular-nums">
                        ₹{proc.base_price?.toLocaleString('en-IN') || '0'}
                      </TableCell>
                      {filteredBranches.map(branch => {
                        const override = getOverrideForCell(proc.id, branch.id);
                        const diff = override ? override.override_price - (proc.base_price || 0) : 0;
                        return (
                          <TableCell key={branch.id} className="text-right">
                            {override ? (
                              <div className="flex items-center justify-end gap-1.5">
                                <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-200 text-[10px] px-1.5 py-0">
                                  Override
                                </Badge>
                                <span className="font-mono text-sm font-semibold text-neutral-950 tabular-nums">
                                  ₹{override.override_price.toLocaleString('en-IN')}
                                </span>
                                <Badge variant={diff > 0 ? 'default' : 'secondary'} className="text-[10px] px-1">
                                  {diff > 0 ? '+' : ''}{diff.toLocaleString('en-IN')}
                                </Badge>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-7 w-7 rounded-md hover:bg-neutral-950 hover:text-white"
                                  onClick={() => setEditDialog({
                                    open: true, procedureId: proc.id, branchId: branch.id,
                                    currentPrice: override.override_price, reason: override.override_reason || '',
                                    existingId: override.id,
                                  })}
                                  title="Edit override"
                                >
                                  <Edit2 className="h-3 w-3" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-7 w-7 rounded-md text-destructive hover:bg-destructive/10"
                                  onClick={() => handleDeleteOverride(override.id)}
                                  title="Remove override"
                                >
                                  <Trash2 className="h-3 w-3" />
                                </Button>
                              </div>
                            ) : (
                              <div className="flex items-center justify-end gap-1.5">
                                <span className="text-[10px] font-medium text-neutral-500 bg-[#FAF8F4] border border-neutral-200 rounded px-1.5 py-0.5">
                                  Inherited
                                </span>
                                <span className="text-neutral-600 font-mono text-sm tabular-nums">
                                  ₹{proc.base_price?.toLocaleString('en-IN') || '0'}
                                </span>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-7 w-7 rounded-md text-neutral-600 hover:bg-neutral-950 hover:text-white transition-colors"
                                  onClick={() => setEditDialog({
                                    open: true, procedureId: proc.id, branchId: branch.id,
                                    currentPrice: proc.base_price || 0, reason: '',
                                  })}
                                  title="Set branch override"
                                >
                                  <Plus className="h-3.5 w-3.5" />
                                </Button>
                              </div>
                            )}
                          </TableCell>
                        );
                      })}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Edit Override Dialog */}
      <Dialog open={editDialog.open} onOpenChange={(open) => !open && setEditDialog({ open: false, procedureId: '', branchId: '', currentPrice: 0, reason: '' })}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editDialog.existingId ? 'Edit' : 'Set'} Branch Price Override</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Procedure</Label>
              <p className="text-sm text-muted-foreground">{procedures.find(p => p.id === editDialog.procedureId)?.procedure_name}</p>
            </div>
            <div>
              <Label>Branch</Label>
              <p className="text-sm text-muted-foreground">{branches.find(b => b.id === editDialog.branchId)?.branch_name}</p>
            </div>
            <div>
              <Label>Central Price</Label>
              <p className="text-sm font-mono">₹{procedures.find(p => p.id === editDialog.procedureId)?.base_price?.toLocaleString('en-IN') || '0'}</p>
            </div>
            <div>
              <Label>Override Price (₹)</Label>
              <Input type="number" value={editDialog.currentPrice} onChange={(e) => setEditDialog(prev => ({ ...prev, currentPrice: parseFloat(e.target.value) || 0 }))} />
            </div>
            <div>
              <Label>Reason (optional)</Label>
              <Textarea value={editDialog.reason} onChange={(e) => setEditDialog(prev => ({ ...prev, reason: e.target.value }))} placeholder="e.g. Higher rent at this branch" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditDialog({ open: false, procedureId: '', branchId: '', currentPrice: 0, reason: '' })}>Cancel</Button>
            <Button onClick={handleSaveOverride} disabled={saving}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Check className="h-4 w-4 mr-1" />}
              Save Override
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
