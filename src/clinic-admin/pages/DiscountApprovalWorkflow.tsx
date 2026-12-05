import { useState, useEffect } from 'react';
import { useClinic } from '@/hooks/useClinic';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { useClinicAdminHeaderActions } from '../hooks/useClinicAdminHeaderActions';
import { Shield, Check, X, Clock, Loader2, Plus, Settings, Percent, AlertTriangle } from 'lucide-react';
import { format } from 'date-fns';

interface DiscountRule {
  id: string;
  role_name: string;
  max_discount_percent: number;
  max_discount_amount: number | null;
  requires_approval_above: number | null;
  approver_role: string | null;
  is_active: boolean;
}

interface DiscountRequest {
  id: string;
  branch_id: string | null;
  invoice_id: string | null;
  requested_by: string;
  requested_by_role: string;
  patient_id: string | null;
  discount_percent: number | null;
  discount_amount: number | null;
  original_amount: number;
  reason: string | null;
  status: string;
  reviewed_by: string | null;
  reviewed_at: string | null;
  review_notes: string | null;
  created_at: string;
}

const ROLES = ['branch_admin', 'front_desk', 'manager', 'nurse', 'owner', 'receptionist', 'technician'];

export default function DiscountApprovalWorkflow() {
  const { clinic } = useClinic();
  const { user } = useAuth();
  const { toast } = useToast();
  const { setActions, clearActions } = useClinicAdminHeaderActions();
  const [rules, setRules] = useState<DiscountRule[]>([]);
  const [requests, setRequests] = useState<DiscountRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('requests');
  const [ruleDialog, setRuleDialog] = useState<{ open: boolean; rule: Partial<DiscountRule> | null }>({ open: false, rule: null });
  const [reviewDialog, setReviewDialog] = useState<{ open: boolean; request: DiscountRequest | null; action: 'approved' | 'rejected'; notes: string }>({ open: false, request: null, action: 'approved', notes: '' });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setActions(
      <Button size="sm" onClick={() => setRuleDialog({ open: true, rule: { max_discount_percent: 5, is_active: true } })}>
        <Plus className="h-4 w-4 mr-1" /> Add Rule
      </Button>
    );
    return () => clearActions();
  }, [setActions, clearActions]);

  useEffect(() => {
    if (clinic?.id) {
      fetchAll();
      const interval = setInterval(fetchAll, 60_000);
      return () => clearInterval(interval);
    }
  }, [clinic?.id]);

  const fetchAll = async () => {
    if (!clinic?.id) return;
    setLoading(true);
    try {
      const [rulesRes, requestsRes] = await Promise.all([
        supabase.from('discount_approval_rules' as any).select('*').eq('clinic_id', clinic.id).order('role_name'),
        supabase.from('discount_requests' as any).select('*').eq('clinic_id', clinic.id).order('created_at', { ascending: false }).limit(100),
      ]);
      setRules((rulesRes.data as any[]) || []);
      setRequests((requestsRes.data as any[]) || []);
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
      const payload = { ...ruleDialog.rule, clinic_id: clinic.id };
      if (ruleDialog.rule.id) {
        const { error } = await supabase.from('discount_approval_rules' as any).update(payload as any).eq('id', ruleDialog.rule.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('discount_approval_rules' as any).insert(payload as any);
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

  const handleReview = async () => {
    if (!reviewDialog.request || !user?.id) return;
    setSaving(true);
    try {
      const { error } = await supabase.from('discount_requests' as any).update({
        status: reviewDialog.action,
        reviewed_by: user.id,
        reviewed_at: new Date().toISOString(),
        review_notes: reviewDialog.notes || null,
      } as any).eq('id', reviewDialog.request.id);
      if (error) throw error;
      toast({ title: `Discount ${reviewDialog.action}` });
      setReviewDialog({ open: false, request: null, action: 'approved', notes: '' });
      fetchAll();
    } catch (err: any) {
      toast({ title: 'Error', description: err.message, variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  const pendingCount = requests.filter(r => r.status === 'pending').length;

  const statusBadge = (status: string) => {
    switch (status) {
      case 'pending': return <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-200"><Clock className="h-3 w-3 mr-1" />Pending</Badge>;
      case 'approved': return <Badge className="bg-scoring-excellent/10 text-scoring-excellent"><Check className="h-3 w-3 mr-1" />Approved</Badge>;
      case 'rejected': return <Badge variant="destructive"><X className="h-3 w-3 mr-1" />Rejected</Badge>;
      default: return <Badge variant="secondary">{status}</Badge>;
    }
  };

  if (loading) {
    return <div className="flex items-center justify-center h-64"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>;
  }

  return (
    <div className="space-y-6">
      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4 text-center">
            <div className="text-2xl font-bold text-amber-600">{pendingCount}</div>
            <div className="text-xs text-muted-foreground">Pending Approvals</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <div className="text-2xl font-bold text-scoring-excellent">{requests.filter(r => r.status === 'approved').length}</div>
            <div className="text-xs text-muted-foreground">Approved</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <div className="text-2xl font-bold text-destructive">{requests.filter(r => r.status === 'rejected').length}</div>
            <div className="text-xs text-muted-foreground">Rejected</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <div className="text-2xl font-bold">{rules.length}</div>
            <div className="text-xs text-muted-foreground">Active Rules</div>
          </CardContent>
        </Card>
      </div>

      <div className="flex items-center justify-between">
        <Tabs value={tab} onValueChange={setTab} className="flex-1">
        <TabsList>
          <TabsTrigger value="requests">
            Discount Requests {pendingCount > 0 && <Badge className="ml-1 bg-amber-500 text-white text-[10px] px-1.5">{pendingCount}</Badge>}
          </TabsTrigger>
          <TabsTrigger value="rules"><Settings className="h-3.5 w-3.5 mr-1" />Approval Rules</TabsTrigger>
        </TabsList>
        </Tabs>
        <Button size="sm" onClick={() => setRuleDialog({ open: true, rule: { max_discount_percent: 5, is_active: true } })}>
          <Plus className="h-4 w-4 mr-1" /> Add Rule
        </Button>
      </div>

      <Tabs value={tab} onValueChange={setTab}>

        <TabsContent value="requests">
          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Requested By</TableHead>
                    <TableHead className="text-right">Original (₹)</TableHead>
                    <TableHead className="text-right">Discount</TableHead>
                    <TableHead>Reason</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {requests.length === 0 ? (
                    <TableRow><TableCell colSpan={7} className="text-center text-muted-foreground py-8">No discount requests yet</TableCell></TableRow>
                  ) : requests.map(req => (
                    <TableRow key={req.id}>
                      <TableCell className="text-sm">{format(new Date(req.created_at), 'dd MMM, HH:mm')}</TableCell>
                      <TableCell>
                        <div className="text-sm">{req.requested_by_role}</div>
                      </TableCell>
                      <TableCell className="text-right font-mono">₹{req.original_amount?.toLocaleString('en-IN')}</TableCell>
                      <TableCell className="text-right">
                        {req.discount_percent ? <span className="font-mono">{req.discount_percent}%</span> : null}
                        {req.discount_amount ? <span className="font-mono ml-1">₹{req.discount_amount.toLocaleString('en-IN')}</span> : null}
                      </TableCell>
                      <TableCell className="max-w-[150px] truncate text-sm">{req.reason || '—'}</TableCell>
                      <TableCell>{statusBadge(req.status)}</TableCell>
                      <TableCell>
                        {req.status === 'pending' && (
                          <div className="flex gap-1">
                            <Button size="sm" variant="outline" className="h-7 text-scoring-excellent" onClick={() => setReviewDialog({ open: true, request: req, action: 'approved', notes: '' })}>
                              <Check className="h-3 w-3" />
                            </Button>
                            <Button size="sm" variant="outline" className="h-7 text-destructive" onClick={() => setReviewDialog({ open: true, request: req, action: 'rejected', notes: '' })}>
                              <X className="h-3 w-3" />
                            </Button>
                          </div>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="rules">
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2"><Shield className="h-4 w-4" />Discount Limits by Role</CardTitle>
              <CardDescription>Define how much discount each role can apply and when approval is required.</CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Role</TableHead>
                    <TableHead className="text-right">Max Discount %</TableHead>
                    <TableHead className="text-right">Max Amount (₹)</TableHead>
                    <TableHead className="text-right">Needs Approval Above %</TableHead>
                    <TableHead>Approver</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rules.length === 0 ? (
                    <TableRow><TableCell colSpan={7} className="text-center text-muted-foreground py-8">No rules configured. Add rules to control discounting.</TableCell></TableRow>
                  ) : rules.map(rule => (
                    <TableRow key={rule.id}>
                      <TableCell className="font-medium capitalize">{rule.role_name.replace('_', ' ')}</TableCell>
                      <TableCell className="text-right font-mono">{rule.max_discount_percent}%</TableCell>
                      <TableCell className="text-right font-mono">{rule.max_discount_amount ? `₹${rule.max_discount_amount.toLocaleString('en-IN')}` : '—'}</TableCell>
                      <TableCell className="text-right font-mono">{rule.requires_approval_above != null ? `${rule.requires_approval_above}%` : '—'}</TableCell>
                      <TableCell className="capitalize">{rule.approver_role?.replace('_', ' ') || '—'}</TableCell>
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
      </Tabs>

      {/* Rule Dialog */}
      <Dialog open={ruleDialog.open} onOpenChange={(open) => !open && setRuleDialog({ open: false, rule: null })}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{ruleDialog.rule?.id ? 'Edit' : 'Add'} Discount Rule</DialogTitle>
          </DialogHeader>
          {ruleDialog.rule && (
            <div className="space-y-4">
              <div>
                <Label>Role</Label>
                <Select value={ruleDialog.rule.role_name || ''} onValueChange={(v) => setRuleDialog(prev => ({ ...prev, rule: { ...prev.rule!, role_name: v } }))}>
                  <SelectTrigger><SelectValue placeholder="Select role" /></SelectTrigger>
                  <SelectContent>
                    {ROLES.map(r => <SelectItem key={r} value={r} className="capitalize">{r.replace('_', ' ')}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Max Discount %</Label>
                <Input type="number" value={ruleDialog.rule.max_discount_percent || 0} onChange={(e) => setRuleDialog(prev => ({ ...prev, rule: { ...prev.rule!, max_discount_percent: parseFloat(e.target.value) || 0 } }))} />
              </div>
              <div>
                <Label>Max Discount Amount (₹, optional)</Label>
                <Input type="number" value={ruleDialog.rule.max_discount_amount || ''} onChange={(e) => setRuleDialog(prev => ({ ...prev, rule: { ...prev.rule!, max_discount_amount: parseFloat(e.target.value) || null } }))} />
              </div>
              <div>
                <Label>Needs Approval Above % (optional)</Label>
                <Input type="number" value={ruleDialog.rule.requires_approval_above || ''} onChange={(e) => setRuleDialog(prev => ({ ...prev, rule: { ...prev.rule!, requires_approval_above: parseFloat(e.target.value) || null } }))} />
              </div>
              <div>
                <Label>Approver Role</Label>
                <Select value={ruleDialog.rule.approver_role || ''} onValueChange={(v) => setRuleDialog(prev => ({ ...prev, rule: { ...prev.rule!, approver_role: v } }))}>
                  <SelectTrigger><SelectValue placeholder="Select approver" /></SelectTrigger>
                  <SelectContent>
                    {ROLES.map(r => <SelectItem key={r} value={r} className="capitalize">{r.replace('_', ' ')}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setRuleDialog({ open: false, rule: null })}>Cancel</Button>
            <Button onClick={handleSaveRule} disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 animate-spin mr-1" />}
              Save Rule
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Review Dialog */}
      <Dialog open={reviewDialog.open} onOpenChange={(open) => !open && setReviewDialog({ open: false, request: null, action: 'approved', notes: '' })}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{reviewDialog.action === 'approved' ? 'Approve' : 'Reject'} Discount Request</DialogTitle>
          </DialogHeader>
          {reviewDialog.request && (
            <div className="space-y-4">
              <div className="p-3 bg-muted/50 rounded-lg space-y-1">
                <div className="flex justify-between text-sm"><span>Original Amount:</span><span className="font-mono">₹{reviewDialog.request.original_amount?.toLocaleString('en-IN')}</span></div>
                {reviewDialog.request.discount_percent && <div className="flex justify-between text-sm"><span>Discount:</span><span className="font-mono">{reviewDialog.request.discount_percent}%</span></div>}
                {reviewDialog.request.discount_amount && <div className="flex justify-between text-sm"><span>Discount Amount:</span><span className="font-mono">₹{reviewDialog.request.discount_amount?.toLocaleString('en-IN')}</span></div>}
                {reviewDialog.request.reason && <div className="text-sm"><span className="text-muted-foreground">Reason: </span>{reviewDialog.request.reason}</div>}
              </div>
              <div>
                <Label>Review Notes</Label>
                <Textarea value={reviewDialog.notes} onChange={(e) => setReviewDialog(prev => ({ ...prev, notes: e.target.value }))} placeholder="Optional notes..." />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setReviewDialog({ open: false, request: null, action: 'approved', notes: '' })}>Cancel</Button>
            <Button variant={reviewDialog.action === 'approved' ? 'default' : 'destructive'} onClick={handleReview} disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 animate-spin mr-1" />}
              {reviewDialog.action === 'approved' ? 'Approve' : 'Reject'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
