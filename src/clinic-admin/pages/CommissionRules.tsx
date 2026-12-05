import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Plus, Loader2, Percent, DollarSign, Pencil, Trash2, Upload } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useClinicAdminAuth } from '../hooks/useClinicAdminAuth';
import { AiGenerateButton } from '@/components/ui/AiGenerateButton';
import { BulkUploadDialog, ColumnMapping, ValidationResult } from '@/components/bulk-upload';

const BULK_COLUMNS: ColumnMapping[] = [
  { templateColumn: 'Rule Name', required: true },
  { templateColumn: 'Staff Role', required: false, description: 'doctor, aesthetician, nurse, technician, receptionist' },
  { templateColumn: 'Procedure Category', required: false, description: 'e.g. Laser, Injectable' },
  { templateColumn: 'Commission Type', required: true, description: 'percentage or flat' },
  { templateColumn: 'Commission Value', required: true },
  { templateColumn: 'Applies To', required: false, description: 'performer, referrer, or closer' },
];
import { useToast } from '@/hooks/use-toast';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import MultilevelProfilesTab from '../components/commissions/MultilevelProfilesTab';
import StaffCommissionAssignmentTab from '../components/commissions/StaffCommissionAssignmentTab';

export default function CommissionRules() {
  const { clinicId } = useClinicAdminAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({
    rule_name: '',
    staff_role: '',
    procedure_category: '',
    commission_type: 'percentage',
    commission_value: '',
    applies_to: 'performer',
  });
  const [showBulkUpload, setShowBulkUpload] = useState(false);

  const validateRow = (row: Record<string, any>, rowIndex: number): ValidationResult => {
    if (!row['Rule Name']?.trim()) return { row: rowIndex, status: 'error', message: 'Rule Name required', data: row };
    if (!row['Commission Type']?.trim()) return { row: rowIndex, status: 'error', message: 'Commission Type required', data: row };
    if (!row['Commission Value']) return { row: rowIndex, status: 'error', message: 'Commission Value required', data: row };
    return { row: rowIndex, status: 'valid', data: row };
  };

  const importData = async (validRows: Record<string, any>[]) => {
    const records = validRows.map(r => ({
      clinic_id: clinicId,
      rule_name: r['Rule Name']?.trim(),
      staff_role: r['Staff Role']?.trim().toLowerCase() || null,
      procedure_category: r['Procedure Category']?.trim() || null,
      commission_type: r['Commission Type']?.trim().toLowerCase() || 'percentage',
      commission_value: parseFloat(r['Commission Value']),
      applies_to: r['Applies To']?.trim().toLowerCase() || 'performer',
    }));
    const { error } = await supabase.from('commission_rules').insert(records);
    if (error) throw error;
    return { success: records.length, failed: 0 };
  };

  const { data: rules = [], isLoading } = useQuery({
    queryKey: ['commission-rules', clinicId],
    queryFn: async () => {
      if (!clinicId) return [];
      const { data, error } = await supabase
        .from('commission_rules')
        .select('*')
        .eq('clinic_id', clinicId)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data || [];
    },
    enabled: !!clinicId,
  });

  const saveRule = useMutation({
    mutationFn: async () => {
      if (!clinicId) throw new Error('No clinic');
      const payload = {
        clinic_id: clinicId,
        rule_name: form.rule_name,
        staff_role: form.staff_role || null,
        procedure_category: form.procedure_category || null,
        commission_type: form.commission_type,
        commission_value: parseFloat(form.commission_value),
        applies_to: form.applies_to,
      };

      if (editingId) {
        const { error } = await supabase.from('commission_rules').update(payload).eq('id', editingId);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('commission_rules').insert(payload);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      toast({ title: editingId ? 'Rule updated' : 'Rule created' });
      setDialogOpen(false);
      resetForm();
      queryClient.invalidateQueries({ queryKey: ['commission-rules'] });
    },
    onError: (err: any) => toast({ title: 'Failed', description: err.message, variant: 'destructive' }),
  });

  const toggleRule = useMutation({
    mutationFn: async ({ id, active }: { id: string; active: boolean }) => {
      const { error } = await supabase.from('commission_rules').update({ is_active: active }).eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['commission-rules'] }),
  });

  const deleteRule = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('commission_rules').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast({ title: 'Rule deleted' });
      queryClient.invalidateQueries({ queryKey: ['commission-rules'] });
    },
  });

  const resetForm = () => {
    setForm({ rule_name: '', staff_role: '', procedure_category: '', commission_type: 'percentage', commission_value: '', applies_to: 'performer' });
    setEditingId(null);
  };

  const handleEdit = (rule: any) => {
    setForm({
      rule_name: rule.rule_name,
      staff_role: rule.staff_role || '',
      procedure_category: rule.procedure_category || '',
      commission_type: rule.commission_type,
      commission_value: String(rule.commission_value),
      applies_to: rule.applies_to,
    });
    setEditingId(rule.id);
    setDialogOpen(true);
  };

  if (!clinicId) return <div className="text-center py-12 text-muted-foreground">Loading...</div>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="sr-only">Staff Commission</h1>
        <p className="text-muted-foreground">Flat rules, multilevel profiles, and per-staff assignments</p>
      </div>

      <Tabs defaultValue="flat" className="space-y-4">
        <TabsList>
          <TabsTrigger value="flat">Flat Rules</TabsTrigger>
          <TabsTrigger value="multilevel">Multilevel Profiles</TabsTrigger>
          <TabsTrigger value="staff">Staff Assignment</TabsTrigger>
        </TabsList>

        <TabsContent value="flat" className="space-y-4">
          <div className="flex items-center justify-end gap-2">
            <Button variant="outline" onClick={() => setShowBulkUpload(true)}>
              <Upload className="h-4 w-4 mr-2" /> Bulk Upload
            </Button>
            <Button onClick={() => { resetForm(); setDialogOpen(true); }}>
              <Plus className="h-4 w-4 mr-2" /> Add Rule
            </Button>
          </div>

          <Card>
        <CardContent className="pt-6">
          {isLoading ? (
            <div className="flex justify-center py-8"><Loader2 className="h-6 w-6 animate-spin" /></div>
          ) : rules.length === 0 ? (
            <div className="text-center py-12">
              <Percent className="h-12 w-12 mx-auto text-muted-foreground mb-3" />
              <p className="text-muted-foreground">No commission rules configured yet</p>
              <Button className="mt-4" onClick={() => { resetForm(); setDialogOpen(true); }}>
                <Plus className="h-4 w-4 mr-2" /> Create First Rule
              </Button>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Rule Name</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Value</TableHead>
                  <TableHead>Applies To</TableHead>
                  <TableHead>Active</TableHead>
                  <TableHead></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rules.map((rule: any) => (
                  <TableRow key={rule.id}>
                    <TableCell className="font-medium">{rule.rule_name}</TableCell>
                    <TableCell>{rule.staff_role || <span className="text-muted-foreground">All</span>}</TableCell>
                    <TableCell>{rule.procedure_category || <span className="text-muted-foreground">All</span>}</TableCell>
                    <TableCell>
                      <Badge variant="outline">
                        {rule.commission_type === 'percentage' ? <Percent className="h-3 w-3 mr-1" /> : <DollarSign className="h-3 w-3 mr-1" />}
                        {rule.commission_type}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-semibold">
                      {rule.commission_type === 'percentage' ? `${rule.commission_value}%` : `₹${rule.commission_value}`}
                    </TableCell>
                    <TableCell><Badge variant="secondary">{rule.applies_to}</Badge></TableCell>
                    <TableCell>
                      <Switch checked={rule.is_active} onCheckedChange={(v) => toggleRule.mutate({ id: rule.id, active: v })} />
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-1">
                        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => handleEdit(rule)}>
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => deleteRule.mutate(rule.id)}>
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
        </TabsContent>

        <TabsContent value="multilevel">
          <MultilevelProfilesTab />
        </TabsContent>

        <TabsContent value="staff">
          <StaffCommissionAssignmentTab />
        </TabsContent>
      </Tabs>

      {/* Add/Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingId ? 'Edit' : 'Create'} Commission Rule</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            {!editingId && (
              <AiGenerateButton
                masterType="commission_rule"
                placeholder="e.g. 10% commission for doctor performing laser procedures"
                buttonLabel="AI Auto-Fill"
                onGenerated={(data) => setForm(f => ({ ...f, ...data, commission_value: String(data.commission_value || f.commission_value) }))}
              />
            )}
            <div>
              <label className="text-sm font-medium">Rule Name</label>
              <Input placeholder="e.g., Doctor Performer Commission" value={form.rule_name} onChange={(e) => setForm(prev => ({ ...prev, rule_name: e.target.value }))} />
            </div>
            <div>
              <label className="text-sm font-medium">Staff Role (optional)</label>
              <Select value={form.staff_role} onValueChange={(v) => setForm(prev => ({ ...prev, staff_role: v }))}>
                <SelectTrigger><SelectValue placeholder="All roles" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="doctor">Doctor</SelectItem>
                  <SelectItem value="aesthetician">Aesthetician</SelectItem>
                  <SelectItem value="nurse">Nurse</SelectItem>
                  <SelectItem value="technician">Technician</SelectItem>
                  <SelectItem value="receptionist">Receptionist</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-sm font-medium">Procedure Category (optional)</label>
              <Input placeholder="e.g., Laser, Injectable, Facial" value={form.procedure_category} onChange={(e) => setForm(prev => ({ ...prev, procedure_category: e.target.value }))} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-sm font-medium">Commission Type</label>
                <Select value={form.commission_type} onValueChange={(v) => setForm(prev => ({ ...prev, commission_type: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="percentage">Percentage (%)</SelectItem>
                    <SelectItem value="flat">Flat Amount (₹)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-sm font-medium">Value</label>
                <Input type="number" step="0.01" placeholder={form.commission_type === 'percentage' ? 'e.g., 10' : 'e.g., 500'} value={form.commission_value} onChange={(e) => setForm(prev => ({ ...prev, commission_value: e.target.value }))} />
              </div>
            </div>
            <div>
              <label className="text-sm font-medium">Applies To</label>
              <Select value={form.applies_to} onValueChange={(v) => setForm(prev => ({ ...prev, applies_to: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="performer">Performer (who does the procedure)</SelectItem>
                  <SelectItem value="referrer">Referrer (who referred the patient)</SelectItem>
                  <SelectItem value="closer">Closer (who closed the sale)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button onClick={() => saveRule.mutate()} disabled={saveRule.isPending || !form.rule_name || !form.commission_value}>
              {saveRule.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
              {editingId ? 'Update' : 'Create'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <BulkUploadDialog
        open={showBulkUpload}
        onClose={() => setShowBulkUpload(false)}
        entityType="commission_rule"
        clinicId={clinicId || undefined}
        onComplete={() => queryClient.invalidateQueries({ queryKey: ['commission-rules'] })}
        templateColumns={BULK_COLUMNS}
        validateRow={validateRow}
        importData={importData}
      />
    </div>
  );
}
