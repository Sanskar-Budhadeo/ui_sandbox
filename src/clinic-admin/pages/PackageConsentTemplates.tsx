import type { Json } from '@/integrations/supabase/types';
import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useClinicAdminAuth } from '@/clinic-admin/hooks/useClinicAdminAuth';
import { useClinic } from '@/hooks/useClinic';
import { useTenant } from '@/contexts/TenantContext';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { FileSignature, Plus, Trash2, Edit3, Eye, Loader2, UploadCloud, CheckCircle2 } from 'lucide-react';
import { toast } from 'sonner';

interface TermItem {
  title: string;
  text: string;
}

interface PackageConsentTemplatesProps {
  clinicId?: string | null;
}

const DEFAULT_TERMS: TermItem[] = [
  {
    title: 'Package Validity',
    text: 'The package will remain valid only until the expiry date mentioned above. All sessions must be completed within this validity period. Any unused sessions remaining after the expiry date will automatically lapse and cannot be carried forward or extended.',
  },
  {
    title: 'Session Schedule',
    text: 'Sessions must be taken at the intervals and according to the schedule recommended by the clinic doctor or authorized staff.',
  },
  {
    title: 'Advance Payment',
    text: '100% advance payment must be made before availing the first session or any package benefits.',
  },
  {
    title: 'No Refund Policy',
    text: 'Once the package has been booked and fully paid for, no full or partial refund will be provided under any circumstances, including personal reasons, medical reasons, or any other reason for cancellation.',
  },
];

const DEFAULT_DECLARATION =
  'I confirm that I have read and understood all the above terms and conditions. I voluntarily agree to the package validity, session schedule, advance payment requirements, and no-refund policy. I accept these terms and conditions and agree to abide by them.';

export default function PackageConsentTemplates({ clinicId: propClinicId }: PackageConsentTemplatesProps = {}) {
  const { clinicId: adminClinicId, loading: authLoading } = useClinicAdminAuth();
  const { clinic, loading: clinicLoading } = useClinic();
  const { tenant } = useTenant();

  const clinicId = propClinicId || adminClinicId || clinic?.id || tenant?.clinicId || null;
  const loadingClinic = !clinicId && (authLoading || clinicLoading);
  const queryClient = useQueryClient();

  const [editorOpen, setEditorOpen] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  // Editor form state
  const [templateName, setTemplateName] = useState('Standard Package Consent');
  const [packageId, setPackageId] = useState<string>('all');
  const [formTitle, setFormTitle] = useState('PACKAGE BOOKING CONSENT FORM');
  const [terms, setTerms] = useState<TermItem[]>(DEFAULT_TERMS);
  const [declaration, setDeclaration] = useState(DEFAULT_DECLARATION);
  const [previewTemplate, setPreviewTemplate] = useState<any>(null);

  // Query clinic settings
  const { data: settings, isLoading: loadingSettings } = useQuery({
    queryKey: ['clinic_package_consent_settings', clinicId],
    enabled: !!clinicId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('clinic_package_consent_settings')
        .select('*')
        .eq('clinic_id', clinicId!)
        .maybeSingle();
      if (error && error.code !== 'PGRST116') throw error;
      return data || { enabled: false, send_on_booking: true };
    },
  });

  // Query package templates
  const { data: templates, isLoading: loadingTemplates } = useQuery({
    queryKey: ['package_consent_templates', clinicId],
    enabled: !!clinicId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('package_consent_templates')
        .select('*, treatment_packages(id, package_name)')
        .eq('clinic_id', clinicId!)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data || [];
    },
  });

  // Query treatment packages for mapping
  const { data: packages } = useQuery({
    queryKey: ['treatment_packages_list', clinicId],
    enabled: !!clinicId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('treatment_packages')
        .select('id, package_name')
        .eq('clinic_id', clinicId!)
        .eq('is_active', true)
        .order('package_name');
      if (error) throw error;
      return data || [];
    },
  });

  // Toggle automation mutation
  const toggleMutation = useMutation({
    mutationFn: async (enabled: boolean) => {
      if (!clinicId) throw new Error('Clinic not loaded');
      const { error } = await supabase
        .from('clinic_package_consent_settings')
        .upsert({
          clinic_id: clinicId,
          enabled,
          send_on_booking: true,
          updated_at: new Date().toISOString(),
        });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['clinic_package_consent_settings', clinicId] });
      toast.success('Package consent settings updated');
    },
    onError: (err: any) => {
      toast.error(err.message || 'Failed to update settings');
    },
  });

  // Save template mutation
  const saveTemplateMutation = useMutation({
    mutationFn: async () => {
      if (!clinicId) throw new Error('Clinic not loaded');
      if (!templateName.trim()) throw new Error('Template name is required');
      if (terms.length === 0) throw new Error('At least one term or condition is required');

      const payload = {
        clinic_id: clinicId,
        template_name: templateName.trim(),
        package_id: packageId === 'all' ? null : packageId,
        title: formTitle.trim() || 'PACKAGE BOOKING CONSENT FORM',
        terms_and_conditions: terms as unknown as Json,
        declaration_text: declaration.trim(),
        is_active: true,
        updated_at: new Date().toISOString(),
      };

      if (editingId) {
        const { error } = await supabase
          .from('package_consent_templates')
          .update(payload)
          .eq('id', editingId);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('package_consent_templates')
          .insert(payload);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['package_consent_templates', clinicId] });
      toast.success(editingId ? 'Template updated' : 'Template created');
      setEditorOpen(false);
      resetEditor();
    },
    onError: (err: any) => {
      toast.error(err.message || 'Failed to save template');
    },
  });

  // Delete template mutation
  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('package_consent_templates')
        .delete()
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['package_consent_templates', clinicId] });
      toast.success('Template deleted');
    },
  });

  const resetEditor = () => {
    setEditingId(null);
    setTemplateName('Standard Package Consent');
    setPackageId('all');
    setFormTitle('PACKAGE BOOKING CONSENT FORM');
    setTerms(DEFAULT_TERMS);
    setDeclaration(DEFAULT_DECLARATION);
  };

  const openNew = () => {
    resetEditor();
    setEditorOpen(true);
  };

  const openEdit = (tpl: any) => {
    setEditingId(tpl.id);
    setTemplateName(tpl.template_name || 'Standard Package Consent');
    setPackageId(tpl.package_id || 'all');
    setFormTitle(tpl.title || 'PACKAGE BOOKING CONSENT FORM');
    setTerms(Array.isArray(tpl.terms_and_conditions) ? tpl.terms_and_conditions : DEFAULT_TERMS);
    setDeclaration(tpl.declaration_text || DEFAULT_DECLARATION);
    setEditorOpen(true);
  };

  const handleAddTerm = () => {
    setTerms([...terms, { title: 'New Condition', text: 'Enter clause text here.' }]);
  };

  const handleTermChange = (index: number, field: 'title' | 'text', val: string) => {
    const updated = [...terms];
    updated[index] = { ...updated[index], [field]: val };
    setTerms(updated);
  };

  const handleRemoveTerm = (index: number) => {
    setTerms(terms.filter((_, i) => i !== index));
  };

  const openPreview = (tpl: any) => {
    setPreviewTemplate(tpl);
    setPreviewOpen(true);
  };

  return (
    <div className="space-y-6">
      {/* Automation Toggle Card */}
      <Card className="border-border">
        <CardHeader className="pb-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center text-primary shrink-0 mt-0.5">
                <FileSignature className="h-5 w-5" />
              </div>
              <div>
                <CardTitle className="text-base sm:text-lg">Package Booking Consent & Declaration</CardTitle>
                <CardDescription className="text-xs sm:text-sm mt-0.5">
                  Automatically require patients to review, accept terms, and sign a declaration form via WhatsApp when booking or purchasing a package.
                </CardDescription>
              </div>
            </div>
            <div className="flex items-center gap-3 self-end sm:self-center">
              <span className="text-xs font-medium text-muted-foreground">
                {settings?.enabled ? 'Enabled' : 'Disabled'}
              </span>
              <Switch
                checked={settings?.enabled ?? false}
                disabled={loadingSettings || toggleMutation.isPending || loadingClinic || !clinicId}
                onCheckedChange={(checked) => toggleMutation.mutate(checked)}
              />
            </div>
          </div>
        </CardHeader>
      </Card>

      {/* Templates List */}
      <Card className="border-border">
        <CardHeader className="flex flex-row items-center justify-between pb-3">
          <div>
            <CardTitle className="text-base">Consent Form Templates</CardTitle>
            <CardDescription className="text-xs">
              Manage declaration text and terms & conditions clauses for your packages.
            </CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <Button size="sm" onClick={openNew} disabled={loadingClinic || !clinicId}>
              <Plus className="h-4 w-4 mr-1.5" /> New Template
            </Button>
          </div>
        </CardHeader>

        <CardContent className="p-0 sm:p-6">
          {loadingTemplates ? (
            <div className="py-12 flex justify-center text-muted-foreground">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
            </div>
          ) : templates?.length === 0 ? (
            <div className="text-center py-10 px-4 border border-dashed rounded-lg m-4">
              <FileSignature className="h-10 w-10 mx-auto text-muted-foreground/50 mb-2" />
              <h4 className="text-sm font-semibold">No package consent templates</h4>
              <p className="text-xs text-muted-foreground mt-1 mb-4">
                Create a standard clinic template to customize validity, schedule, advance payment, and refund policies.
              </p>
              <Button size="sm" onClick={openNew}>
                <Plus className="h-4 w-4 mr-1.5" /> Create Default Template
              </Button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Template Name</TableHead>
                    <TableHead>Target Package</TableHead>
                    <TableHead>Terms & Clauses</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {templates?.map((tpl) => {
                    const termsArr = Array.isArray(tpl.terms_and_conditions) ? tpl.terms_and_conditions : [];
                    return (
                      <TableRow key={tpl.id}>
                        <TableCell className="font-medium text-xs sm:text-sm">
                          {tpl.template_name}
                        </TableCell>
                        <TableCell className="text-xs">
                          {tpl.treatment_packages?.package_name ? (
                            <Badge variant="outline" className="font-normal text-xs">
                              {tpl.treatment_packages.package_name}
                            </Badge>
                          ) : (
                            <Badge variant="secondary" className="text-xs font-normal">
                              All Packages (Default)
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {termsArr.length} clause{termsArr.length !== 1 ? 's' : ''}
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant={tpl.is_active ? 'default' : 'secondary'}
                            className={`text-[10px] ${tpl.is_active ? 'bg-emerald-600' : ''}`}
                          >
                            {tpl.is_active ? 'Active' : 'Inactive'}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right space-x-1">
                          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openPreview(tpl)}>
                            <Eye className="h-3.5 w-3.5 text-muted-foreground" />
                          </Button>
                          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEdit(tpl)}>
                            <Edit3 className="h-3.5 w-3.5 text-muted-foreground" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-destructive hover:text-destructive"
                            onClick={() => {
                              if (confirm('Delete this template?')) deleteMutation.mutate(tpl.id);
                            }}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Template Editor Dialog */}
      <Dialog open={editorOpen} onOpenChange={setEditorOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingId ? 'Edit Package Consent Template' : 'New Package Consent Template'}</DialogTitle>
            <DialogDescription className="text-xs">
              Customize the declaration form presented to the patient when purchasing this package.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2 text-xs sm:text-sm">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="tpl-name" className="text-xs">Template Name</Label>
                <Input
                  id="tpl-name"
                  value={templateName}
                  onChange={(e) => setTemplateName(e.target.value)}
                  placeholder="e.g. Standard Package Consent"
                  className="mt-1"
                />
              </div>

              <div>
                <Label htmlFor="pkg-select" className="text-xs">Applies To Package</Label>
                <Select value={packageId} onValueChange={setPackageId}>
                  <SelectTrigger id="pkg-select" className="mt-1">
                    <SelectValue placeholder="Select package" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Packages (Clinic Default)</SelectItem>
                    {packages?.map((p) => (
                      <SelectItem key={p.id} value={p.id}>{p.package_name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div>
              <Label htmlFor="form-title" className="text-xs">Form Header Title</Label>
              <Input
                id="form-title"
                value={formTitle}
                onChange={(e) => setFormTitle(e.target.value)}
                placeholder="PACKAGE BOOKING CONSENT FORM"
                className="mt-1"
              />
            </div>

            {/* Terms and Conditions Builder */}
            <div className="border rounded-lg p-3 bg-slate-50/50 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="font-semibold text-xs uppercase tracking-wider text-slate-700">
                    Terms & Conditions Clauses ({terms.length})
                  </h4>
                  <p className="text-[11px] text-muted-foreground">
                    Customize clauses such as Validity, Session Schedule, Advance Payment, and Refund Policy.
                  </p>
                </div>
                <Button type="button" variant="outline" size="sm" onClick={handleAddTerm} className="h-7 text-xs">
                  <Plus className="h-3 w-3 mr-1" /> Add Clause
                </Button>
              </div>

              <div className="space-y-3">
                {terms.map((item, idx) => (
                  <div key={idx} className="bg-white border rounded p-2.5 relative space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 flex-1">
                        <span className="font-bold text-xs text-slate-500 w-4">{idx + 1}.</span>
                        <Input
                          value={item.title}
                          onChange={(e) => handleTermChange(idx, 'title', e.target.value)}
                          placeholder="Clause Title (e.g. Package Validity)"
                          className="h-7 text-xs font-semibold flex-1"
                        />
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-destructive hover:text-destructive"
                        onClick={() => handleRemoveTerm(idx)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                    <Textarea
                      value={item.text}
                      onChange={(e) => handleTermChange(idx, 'text', e.target.value)}
                      placeholder="Enter clause description..."
                      rows={2}
                      className="text-xs resize-none"
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* Declaration Text */}
            <div>
              <Label htmlFor="decl-text" className="text-xs">Patient Declaration Text</Label>
              <Textarea
                id="decl-text"
                value={declaration}
                onChange={(e) => setDeclaration(e.target.value)}
                rows={3}
                placeholder="Declaration accepted before signing..."
                className="mt-1 text-xs"
              />
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => setEditorOpen(false)}>Cancel</Button>
            <Button onClick={() => saveTemplateMutation.mutate()} disabled={saveTemplateMutation.isPending || !clinicId}>
              {saveTemplateMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              {editingId ? 'Save Changes' : 'Create Template'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Preview Dialog */}
      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-sm font-semibold">Form Preview</DialogTitle>
          </DialogHeader>

          {previewTemplate && (
            <div className="border rounded p-6 bg-white space-y-5 text-xs sm:text-sm text-slate-800">
              <div className="text-center border-b pb-3">
                <h3 className="font-bold text-base tracking-wide text-slate-800 uppercase">
                  {tenant?.clinicName || 'THE CLINIC'}
                </h3>
                <p className="font-semibold text-xs tracking-wider text-slate-600 mt-0.5 uppercase">
                  {previewTemplate.title || 'PACKAGE BOOKING CONSENT FORM'}
                </p>
              </div>

              {/* Patient Details Mock */}
              <div>
                <h4 className="font-bold text-[11px] uppercase tracking-wider text-slate-600 mb-1.5">
                  Patient Details
                </h4>
                <div className="border border-slate-300 rounded overflow-hidden">
                  <table className="w-full text-xs">
                    <tbody>
                      <tr className="border-b border-slate-300">
                        <td className="w-1/4 bg-slate-50 font-semibold p-2 border-r border-slate-300">Patient Name:</td>
                        <td className="w-1/4 p-2 border-r border-slate-300">Jane Doe</td>
                        <td className="w-1/4 bg-slate-50 font-semibold p-2 border-r border-slate-300">Contact Number:</td>
                        <td className="w-1/4 p-2">+91 98765 43210</td>
                      </tr>
                      <tr className="border-b border-slate-300">
                        <td className="bg-slate-50 font-semibold p-2 border-r border-slate-300">Booked Package:</td>
                        <td className="p-2 border-r border-slate-300 font-medium">
                          {previewTemplate.treatment_packages?.package_name || 'Laser Hair Reduction (6 Sessions)'}
                        </td>
                        <td className="bg-slate-50 font-semibold p-2 border-r border-slate-300">Total Sessions:</td>
                        <td className="p-2">6</td>
                      </tr>
                      <tr>
                        <td className="bg-slate-50 font-semibold p-2 border-r border-slate-300">Package Expiry Date:</td>
                        <td colSpan={3} className="p-2">31 Dec 2026</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Terms */}
              <div>
                <h4 className="font-bold text-[11px] uppercase tracking-wider text-slate-600 mb-1.5">
                  Terms and Conditions
                </h4>
                <div className="space-y-2 text-xs text-slate-700 leading-relaxed">
                  {(Array.isArray(previewTemplate.terms_and_conditions) ? previewTemplate.terms_and_conditions : []).map((t: any, i: number) => (
                    <div key={i} className="flex gap-1.5 items-start">
                      <span className="font-bold text-slate-900">{i + 1}.</span>
                      <div>
                        <span className="font-bold text-slate-900">{t.title}: </span>
                        <span>{t.text}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Declaration */}
              <div className="border-t pt-3">
                <h4 className="font-bold text-[11px] uppercase tracking-wider text-slate-600 mb-1">
                  Patient Declaration
                </h4>
                <p className="text-xs italic bg-slate-50 p-2.5 rounded border border-slate-200">
                  "{previewTemplate.declaration_text || DEFAULT_DECLARATION}"
                </p>
              </div>

              {/* Signatures */}
              <div className="border-t pt-3 grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <span className="font-semibold text-[11px] uppercase text-slate-600">Patient Signature:</span>
                  <div className="h-16 border border-dashed rounded bg-slate-50 flex items-center justify-center text-[11px] text-muted-foreground">
                    [Signature Canvas]
                  </div>
                  <span className="text-[11px] text-muted-foreground">Date: [Date of Signing]</span>
                </div>
                <div className="space-y-1">
                  <span className="font-semibold text-[11px] uppercase text-slate-600">Authorized Signature:</span>
                  <div className="h-16 border border-slate-200 rounded bg-slate-50 flex items-end justify-center pb-1 text-[11px] text-muted-foreground">
                    For {tenant?.clinicName || 'Clinic'}
                  </div>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
