import { useState, useEffect } from 'react';
import { useClinic } from '@/hooks/useClinic';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { useClinicAdminHeaderActions } from '../hooks/useClinicAdminHeaderActions';
import { Percent, Crown, Calculator, Loader2, Plus, IndianRupee, Calendar } from 'lucide-react';
import { format, startOfMonth, endOfMonth, subMonths } from 'date-fns';

interface RevenueSharingRule {
  id: string;
  branch_id: string | null;
  rule_name: string;
  share_type: string;
  share_value: number;
  tier_config: any;
  applies_to: string;
  is_active: boolean;
  effective_from: string | null;
  effective_until: string | null;
}

interface RoyaltyConfig {
  id: string;
  royalty_percent: number;
  minimum_monthly_royalty: number;
  calculation_basis: string;
  billing_cycle: string;
  is_active: boolean;
  notes: string | null;
}

interface RoyaltyCalc {
  id: string;
  branch_id: string;
  period_start: string;
  period_end: string;
  gross_revenue: number;
  net_revenue: number;
  royalty_percent: number;
  royalty_amount: number;
  status: string;
  notes: string | null;
}

interface Branch {
  id: string;
  branch_name: string;
  branch_code: string;
}

export default function RevenueSharingRoyalty() {
  const { clinic } = useClinic();
  const { user } = useAuth();
  const { toast } = useToast();
  const { setActions, clearActions } = useClinicAdminHeaderActions();
  const [tab, setTab] = useState('sharing');
  const [sharingRules, setSharingRules] = useState<RevenueSharingRule[]>([]);
  const [royaltyConfig, setRoyaltyConfig] = useState<RoyaltyConfig | null>(null);
  const [calculations, setCalculations] = useState<RoyaltyCalc[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [calculating, setCalculating] = useState(false);

  // Rule dialog
  const [ruleDialog, setRuleDialog] = useState<{ open: boolean; rule: Partial<RevenueSharingRule> | null }>({ open: false, rule: null });
  // Config dialog
  const [configDialog, setConfigDialog] = useState(false);
  const [configForm, setConfigForm] = useState<Partial<RoyaltyConfig>>({});

  useEffect(() => {
    setActions(
      <div className="flex gap-2">
        <Button size="sm" variant="outline" onClick={() => setConfigDialog(true)}>
          <Crown className="h-4 w-4 mr-1" /> Royalty Config
        </Button>
        <Button size="sm" onClick={() => setRuleDialog({ open: true, rule: { rule_name: '', share_type: 'percentage', share_value: 10, applies_to: 'all', is_active: true } })}>
          <Plus className="h-4 w-4 mr-1" /> Add Rule
        </Button>
      </div>
    );
    return () => clearActions();
  }, [setActions, clearActions]);

  useEffect(() => {
    if (clinic?.id) fetchAll();
  }, [clinic?.id]);

  const fetchAll = async () => {
    if (!clinic?.id) return;
    setLoading(true);
    try {
      const [rulesRes, configRes, calcsRes, branchRes] = await Promise.all([
        supabase.from('revenue_sharing_rules' as any).select('*').eq('clinic_id', clinic.id).order('created_at', { ascending: false }),
        supabase.from('royalty_config' as any).select('*').eq('clinic_id', clinic.id).eq('is_active', true).limit(1),
        supabase.from('royalty_calculations' as any).select('*').eq('clinic_id', clinic.id).order('period_start', { ascending: false }).limit(50),
        supabase.from('clinic_branches').select('id, branch_name, branch_code').eq('clinic_id', clinic.id).eq('is_active', true),
      ]);
      setSharingRules((rulesRes.data as any[]) || []);
      setRoyaltyConfig((configRes.data as any[])?.[0] || null);
      setCalculations((calcsRes.data as any[]) || []);
      setBranches(branchRes.data || []);
      if ((configRes.data as any[])?.[0]) setConfigForm((configRes.data as any[])[0]);
    } catch (err) {
      console.error('Error:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleSaveRule = async () => {
    if (!clinic?.id || !ruleDialog.rule) return;
    setSaving(true);
    try {
      const payload = { ...ruleDialog.rule, clinic_id: clinic.id, created_by: user?.id };
      if (ruleDialog.rule.id) {
        const { error } = await supabase.from('revenue_sharing_rules' as any).update(payload as any).eq('id', ruleDialog.rule.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('revenue_sharing_rules' as any).insert(payload as any);
        if (error) throw error;
      }
      toast({ title: 'Rule saved' });
      setRuleDialog({ open: false, rule: null });
      fetchAll();
    } catch (err: any) {
      toast({ title: 'Error', description: err.message, variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  const handleSaveConfig = async () => {
    if (!clinic?.id) return;
    setSaving(true);
    try {
      const payload = { ...configForm, clinic_id: clinic.id, is_active: true };
      if (configForm.id) {
        const { error } = await supabase.from('royalty_config' as any).update(payload as any).eq('id', configForm.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('royalty_config' as any).insert(payload as any);
        if (error) throw error;
      }
      toast({ title: 'Royalty config saved' });
      setConfigDialog(false);
      fetchAll();
    } catch (err: any) {
      toast({ title: 'Error', description: err.message, variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  const calculateRoyalties = async () => {
    if (!clinic?.id || !royaltyConfig) return;
    setCalculating(true);
    try {
      const lastMonth = subMonths(new Date(), 1);
      const periodStart = startOfMonth(lastMonth);
      const periodEnd = endOfMonth(lastMonth);

      for (const branch of branches) {
        // Fetch branch revenue for last month
        const { data: invoices } = await supabase
          .from('invoices')
          .select('total_amount, discount_amount')
          .eq('clinic_id', clinic.id)
          .eq('branch_id', branch.id)
          .eq('status', 'paid')
          .gte('created_at', periodStart.toISOString())
          .lte('created_at', periodEnd.toISOString());

        const grossRevenue = (invoices || []).reduce((s, i) => s + (i.total_amount || 0), 0);
        const totalDiscounts = (invoices || []).reduce((s, i) => s + (i.discount_amount || 0), 0);
        const netRevenue = grossRevenue - totalDiscounts;

        const basis = royaltyConfig.calculation_basis === 'net_revenue' ? netRevenue : grossRevenue;
        const royaltyAmount = Math.max(
          (basis * royaltyConfig.royalty_percent) / 100,
          royaltyConfig.minimum_monthly_royalty || 0
        );

        const { error } = await supabase.from('royalty_calculations' as any).upsert({
          clinic_id: clinic.id,
          branch_id: branch.id,
          period_start: format(periodStart, 'yyyy-MM-dd'),
          period_end: format(periodEnd, 'yyyy-MM-dd'),
          gross_revenue: grossRevenue,
          net_revenue: netRevenue,
          royalty_percent: royaltyConfig.royalty_percent,
          royalty_amount: Math.round(royaltyAmount * 100) / 100,
          status: 'calculated',
          calculated_by: user?.id,
        } as any, { onConflict: 'clinic_id,branch_id,period_start,period_end' });

        if (error) throw error;
      }

      toast({ title: 'Royalties calculated for last month' });
      fetchAll();
    } catch (err: any) {
      toast({ title: 'Error', description: err.message, variant: 'destructive' });
    } finally {
      setCalculating(false);
    }
  };

  const getBranchName = (id: string) => branches.find(b => b.id === id)?.branch_name || 'Unknown';

  if (loading) {
    return <div className="flex items-center justify-center h-64"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>;
  }

  return (
    <div className="space-y-6">
      {/* Royalty Summary */}
      {royaltyConfig && (
        <Card className="border-primary/20">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Crown className="h-5 w-5 text-amber-500" />
                <div>
                  <div className="font-medium">Royalty Rate: {royaltyConfig.royalty_percent}%</div>
                  <div className="text-xs text-muted-foreground">
                    Basis: {royaltyConfig.calculation_basis.replace('_', ' ')} · Cycle: {royaltyConfig.billing_cycle}
                    {royaltyConfig.minimum_monthly_royalty ? ` · Min: ₹${royaltyConfig.minimum_monthly_royalty.toLocaleString('en-IN')}` : ''}
                  </div>
                </div>
              </div>
              <Button size="sm" onClick={calculateRoyalties} disabled={calculating}>
                {calculating ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Calculator className="h-4 w-4 mr-1" />}
                Calculate Last Month
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="sharing"><Percent className="h-3.5 w-3.5 mr-1" />Revenue Sharing Rules</TabsTrigger>
          <TabsTrigger value="royalty"><Crown className="h-3.5 w-3.5 mr-1" />Royalty Calculations</TabsTrigger>
        </TabsList>

        <TabsContent value="sharing">
          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Rule Name</TableHead>
                    <TableHead>Branch</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead className="text-right">Value</TableHead>
                    <TableHead>Applies To</TableHead>
                    <TableHead>Period</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {sharingRules.length === 0 ? (
                    <TableRow><TableCell colSpan={8} className="text-center text-muted-foreground py-8">No revenue sharing rules configured</TableCell></TableRow>
                  ) : sharingRules.map(rule => (
                    <TableRow key={rule.id}>
                      <TableCell className="font-medium">{rule.rule_name}</TableCell>
                      <TableCell>{rule.branch_id ? getBranchName(rule.branch_id) : 'All Branches'}</TableCell>
                      <TableCell><Badge variant="outline" className="capitalize">{rule.share_type}</Badge></TableCell>
                      <TableCell className="text-right font-mono">
                        {rule.share_type === 'percentage' ? `${rule.share_value}%` : `₹${rule.share_value.toLocaleString('en-IN')}`}
                      </TableCell>
                      <TableCell className="capitalize">{rule.applies_to}</TableCell>
                      <TableCell className="text-sm">
                        {rule.effective_from ? format(new Date(rule.effective_from), 'dd MMM yy') : '—'}
                        {rule.effective_until ? ` - ${format(new Date(rule.effective_until), 'dd MMM yy')}` : ''}
                      </TableCell>
                      <TableCell><Badge variant={rule.is_active ? 'default' : 'secondary'}>{rule.is_active ? 'Active' : 'Inactive'}</Badge></TableCell>
                      <TableCell>
                        <Button variant="ghost" size="sm" onClick={() => setRuleDialog({ open: true, rule: { ...rule } })}>Edit</Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="royalty">
          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Period</TableHead>
                    <TableHead>Branch</TableHead>
                    <TableHead className="text-right">Gross Revenue</TableHead>
                    <TableHead className="text-right">Net Revenue</TableHead>
                    <TableHead className="text-right">Royalty %</TableHead>
                    <TableHead className="text-right">Royalty Amount</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {calculations.length === 0 ? (
                    <TableRow><TableCell colSpan={7} className="text-center text-muted-foreground py-8">
                      {royaltyConfig ? 'Click "Calculate Last Month" to generate royalty calculations' : 'Configure royalty settings first'}
                    </TableCell></TableRow>
                  ) : calculations.map(calc => (
                    <TableRow key={calc.id}>
                      <TableCell className="text-sm">{format(new Date(calc.period_start), 'MMM yyyy')}</TableCell>
                      <TableCell className="font-medium">{getBranchName(calc.branch_id)}</TableCell>
                      <TableCell className="text-right font-mono">₹{calc.gross_revenue.toLocaleString('en-IN')}</TableCell>
                      <TableCell className="text-right font-mono">₹{calc.net_revenue.toLocaleString('en-IN')}</TableCell>
                      <TableCell className="text-right font-mono">{calc.royalty_percent}%</TableCell>
                      <TableCell className="text-right font-mono font-medium">₹{calc.royalty_amount.toLocaleString('en-IN')}</TableCell>
                      <TableCell>
                        <Badge variant={calc.status === 'paid' ? 'default' : calc.status === 'invoiced' ? 'secondary' : 'outline'} className="capitalize">
                          {calc.status}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Rule Dialog */}
      <Dialog open={ruleDialog.open} onOpenChange={(open) => !open && setRuleDialog({ open: false, rule: null })}>
        <DialogContent>
          <DialogHeader><DialogTitle>{ruleDialog.rule?.id ? 'Edit' : 'Add'} Revenue Sharing Rule</DialogTitle></DialogHeader>
          {ruleDialog.rule && (
            <div className="space-y-4">
              <div>
                <Label>Rule Name</Label>
                <Input value={ruleDialog.rule.rule_name || ''} onChange={(e) => setRuleDialog(prev => ({ ...prev, rule: { ...prev.rule!, rule_name: e.target.value } }))} placeholder="e.g. Franchise Fee" />
              </div>
              <div>
                <Label>Branch (optional — leave blank for all)</Label>
                <Select value={ruleDialog.rule.branch_id || 'all'} onValueChange={(v) => setRuleDialog(prev => ({ ...prev, rule: { ...prev.rule!, branch_id: v === 'all' ? null : v } }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Branches</SelectItem>
                    {branches.map(b => <SelectItem key={b.id} value={b.id}>{b.branch_name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label>Type</Label>
                  <Select value={ruleDialog.rule.share_type || 'percentage'} onValueChange={(v) => setRuleDialog(prev => ({ ...prev, rule: { ...prev.rule!, share_type: v } }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="percentage">Percentage</SelectItem>
                      <SelectItem value="fixed">Fixed Amount</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Value</Label>
                  <Input type="number" value={ruleDialog.rule.share_value || 0} onChange={(e) => setRuleDialog(prev => ({ ...prev, rule: { ...prev.rule!, share_value: parseFloat(e.target.value) || 0 } }))} />
                </div>
              </div>
              <div>
                <Label>Applies To</Label>
                <Select value={ruleDialog.rule.applies_to || 'all'} onValueChange={(v) => setRuleDialog(prev => ({ ...prev, rule: { ...prev.rule!, applies_to: v } }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Revenue</SelectItem>
                    <SelectItem value="procedures">Procedures Only</SelectItem>
                    <SelectItem value="products">Products Only</SelectItem>
                    <SelectItem value="packages">Packages Only</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setRuleDialog({ open: false, rule: null })}>Cancel</Button>
            <Button onClick={handleSaveRule} disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 animate-spin mr-1" />}Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Config Dialog */}
      <Dialog open={configDialog} onOpenChange={setConfigDialog}>
        <DialogContent>
          <DialogHeader><DialogTitle>Royalty Configuration</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Royalty Percentage (%)</Label>
              <Input type="number" value={configForm.royalty_percent || 0} onChange={(e) => setConfigForm(prev => ({ ...prev, royalty_percent: parseFloat(e.target.value) || 0 }))} />
            </div>
            <div>
              <Label>Minimum Monthly Royalty (₹)</Label>
              <Input type="number" value={configForm.minimum_monthly_royalty || 0} onChange={(e) => setConfigForm(prev => ({ ...prev, minimum_monthly_royalty: parseFloat(e.target.value) || 0 }))} />
            </div>
            <div>
              <Label>Calculation Basis</Label>
              <Select value={configForm.calculation_basis || 'gross_revenue'} onValueChange={(v) => setConfigForm(prev => ({ ...prev, calculation_basis: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="gross_revenue">Gross Revenue</SelectItem>
                  <SelectItem value="net_revenue">Net Revenue (after discounts)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Billing Cycle</Label>
              <Select value={configForm.billing_cycle || 'monthly'} onValueChange={(v) => setConfigForm(prev => ({ ...prev, billing_cycle: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="monthly">Monthly</SelectItem>
                  <SelectItem value="quarterly">Quarterly</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Notes (optional)</Label>
              <Textarea value={configForm.notes || ''} onChange={(e) => setConfigForm(prev => ({ ...prev, notes: e.target.value }))} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfigDialog(false)}>Cancel</Button>
            <Button onClick={handleSaveConfig} disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 animate-spin mr-1" />}Save Config
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
