import { ProcedureContentBulkDialog } from '@/clinic-admin/components/procedure-bulk/ProcedureContentBulkDialog';
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useClinicAdminAuth } from '@/clinic-admin/hooks/useClinicAdminAuth';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { toast } from 'sonner';
import { Plus, FileText, Loader2, Eye, Trash2, GripVertical, Check, Droplets, Scissors, Sun, ShieldAlert, Sparkles } from 'lucide-react';
import { AiGenerateButton } from '@/components/ui/AiGenerateButton';
import { DERMATOLOGY_INTAKE_PRESETS } from '@/clinic-admin/data/dermatologyIntakePresets';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { ChevronDown, ArrowUp, ArrowDown, Pencil, MessageCircle } from 'lucide-react';
import { TemplateIntakeForm } from '@/components/intake/TemplateIntakeForm';
import { IntakeComplaintMapping } from '@/clinic-admin/components/IntakeComplaintMapping';
import PreVisitQuestionnaire from '@/pages/PreVisitQuestionnaire';
import { useClinicBranding } from '@/hooks/useClinicBranding';

const SOAP_TARGETS = [
  { value: 'none', label: 'Not in DermaSheet' },
  { value: 'chief_complaint', label: 'Chief complaint' },
  { value: 'history_of_present_illness', label: 'Present illness' },
  { value: 'past_medical_history', label: 'Past medical history' },
  { value: 'family_history', label: 'Family history' },
  { value: 'social_history', label: 'Social / lifestyle' },
];
const HAS_OPTIONS = ['select', 'radio', 'checkbox'];

interface FormSection {
  id: string;
  title: string;
  fields: FormField[];
  show_when?: { field: string; equals: string };
  is_declaration?: boolean;
  declaration_text?: string;
  signature_required?: boolean;
}

interface FormField {
  id: string;
  label: string;
  type: 'text' | 'number' | 'select' | 'textarea' | 'checkbox' | 'radio' | 'scale';
  required: boolean;
  options?: string[];
  placeholder?: string;
  soap_mapping?: string;
  min?: number;
  max?: number;
  show_when?: { field: string; equals: string };
  followup_if?: { equals: string; label?: string; placeholder?: string };
}

const IntakeFormTemplates = () => {
  const { clinicId, user } = useClinicAdminAuth();
  const [bulkOpen, setBulkOpen] = useState(false);
  const { branding: clinicBranding } = useClinicBranding(clinicId);
  const branding = { clinic_name: clinicBranding.name, clinic_logo_url: clinicBranding.logoUrl, address: clinicBranding.address, phone: clinicBranding.phone };
  const queryClient = useQueryClient();
  const [showDialog, setShowDialog] = useState(false);
  const [previewTemplate, setPreviewTemplate] = useState<any>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formName, setFormName] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [includeDeclaration, setIncludeDeclaration] = useState(false);
  const [declarationText, setDeclarationText] = useState(
    'I hereby declare that all information provided above is complete, accurate, and true to the best of my knowledge. I understand that withholding medical history or previous treatments may affect my diagnosis, treatment plan, and safety.'
  );
  const [requireSignature, setRequireSignature] = useState(true);
  const [sections, setSections] = useState<FormSection[]>([
    {
      id: crypto.randomUUID(),
      title: 'Basic Information',
      fields: [
        { id: crypto.randomUUID(), label: 'Chief Complaint', type: 'select', required: true, options: ['Acne', 'Pigmentation', 'Hair Loss', 'Aging/Wrinkles', 'Scars', 'Other'] },
      ],
    },
  ]);

  const { data: templates = [], isLoading } = useQuery({
    queryKey: ['intake-form-templates', clinicId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('intake_form_templates')
        .select('*')
        .eq('clinic_id', clinicId ?? '')
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data;
    },
    enabled: !!clinicId,
  });

  const createTemplate = useMutation({
    mutationFn: async () => {
      const clean = sections.map(s => ({
        ...s,
        fields: s.fields.filter(f => f.label.trim()).map(f => {
          const res: any = { ...f };
          if (f.followup_if?.equals && f.followup_if?.label) {
            res.followup_if = {
              equals: f.followup_if.equals.trim(),
              label: f.followup_if.label.trim(),
              placeholder: f.followup_if.placeholder?.trim() || 'Please specify details...',
            };
          } else {
            delete res.followup_if;
          }
          if (f.show_when?.field && f.show_when?.equals) {
            res.show_when = {
              field: f.show_when.field.trim(),
              equals: f.show_when.equals.trim(),
            };
          } else {
            delete res.show_when;
          }
          return res;
        }),
      }));

      const finalSections = clean.filter(s => !s.is_declaration && !s.declaration_text);
      if (includeDeclaration) {
        finalSections.push({
          id: 'section_declaration',
          title: 'Patient Declaration',
          is_declaration: true,
          declaration_text: declarationText.trim(),
          signature_required: requireSignature,
          fields: [],
        });
      }

      if (!finalSections.some(s => s.fields.length || s.is_declaration)) throw new Error('Add at least one question');
      const { error } = editingId
        ? await supabase.from('intake_form_templates').update({ form_name: formName, description: formDescription, sections: finalSections as any, updated_at: new Date().toISOString() }).eq('id', editingId).eq('clinic_id', clinicId!)
        : await supabase.from('intake_form_templates').insert([{
          clinic_id: clinicId!,
          form_name: formName,
          description: formDescription,
          sections: finalSections as any,
          created_by: user?.id,
        }]);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['intake-form-templates'] });
      toast.success(editingId ? 'Template updated' : 'Template created');
      setShowDialog(false);
      resetForm();
    },
    onError: (e: any) => toast.error(e.message),
  });

  const updateTemplate = useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: Record<string, any> }) => {
      if (patch.use_for_whatsapp) {
        if (!clinicId) throw new Error('Clinic unavailable');
        const form = templates.find(t => t.id === id);
        if (!form) throw new Error('Form unavailable');
        const { error } = await supabase.rpc('set_intake_form_routing', { p_clinic_id: clinicId, p_template_id: id, p_complaints: form.complaint_names ?? [], p_general: true });
        if (error) throw error;
        return;
      }
      const { error } = await supabase.from('intake_form_templates').update(patch as any).eq('id', id).eq('clinic_id', clinicId!);
      if (error) throw error;
    },
    onSuccess: () => { void queryClient.invalidateQueries({ queryKey: ['intake-form-templates'] }); void queryClient.invalidateQueries({ queryKey: ['booking-complaints'] }); },
    onError: (e: any) => toast.error(e.message),
  });

  const deleteTemplate = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('intake_form_templates').delete().eq('id', id).eq('clinic_id', clinicId!);
      if (error) throw error;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['intake-form-templates'] }); toast.success('Template deleted'); },
    onError: (e: any) => toast.error(e.message),
  });

  const openEdit = (t: any) => {
    setEditingId(t.id);
    setFormName(t.form_name || '');
    setFormDescription(t.description || '');
    const rawSections = (t.sections as any[]) || [];
    const declSec = rawSections.find(s => s.is_declaration || !!s.declaration_text);
    if (declSec) {
      setIncludeDeclaration(true);
      setDeclarationText(declSec.declaration_text || 'I hereby declare that all information provided above is complete, accurate, and true to the best of my knowledge.');
      setRequireSignature(declSec.signature_required !== false);
    } else {
      setIncludeDeclaration(false);
    }
    setSections(rawSections.filter(s => !s.is_declaration && !s.declaration_text).map((s: any) => ({
      ...s,
      id: s.id || crypto.randomUUID(),
      fields: (s.fields || []).map((f: any) => ({ ...f, id: f.id || crypto.randomUUID() })),
    })));
    setShowDialog(true);
  };

  const moveField = (sIdx: number, fIdx: number, dir: -1 | 1) => {
    const updated = [...sections];
    const fields = [...updated[sIdx].fields];
    const to = fIdx + dir;
    if (to < 0 || to >= fields.length) return;
    [fields[fIdx], fields[to]] = [fields[to], fields[fIdx]];
    updated[sIdx] = { ...updated[sIdx], fields };
    setSections(updated);
  };

  const resetForm = () => {
    setEditingId(null);
    setFormName('');
    setFormDescription('');
    setIncludeDeclaration(false);
    setDeclarationText('I hereby declare that all information provided above is complete, accurate, and true to the best of my knowledge. I understand that withholding medical history or previous treatments may affect my diagnosis, treatment plan, and safety.');
    setRequireSignature(true);
    setSections([{
      id: crypto.randomUUID(),
      title: 'Basic Information',
      fields: [{ id: crypto.randomUUID(), label: 'Chief Complaint', type: 'select', required: true, options: ['Acne', 'Pigmentation', 'Hair Loss', 'Aging/Wrinkles', 'Scars', 'Other'] }],
    }]);
  };

  const addSection = () => {
    setSections([...sections, {
      id: crypto.randomUUID(),
      title: '',
      fields: [],
    }]);
  };

  const addField = (sectionIdx: number) => {
    const updated = [...sections];
    updated[sectionIdx].fields.push({
      id: crypto.randomUUID(),
      label: '',
      type: 'text',
      required: false,
    });
    setSections(updated);
  };

  const updateSection = (idx: number, key: string, value: any) => {
    const updated = [...sections];
    (updated[idx] as any)[key] = value;
    setSections(updated);
  };

  const updateField = (sIdx: number, fIdx: number, key: string, value: any) => {
    const updated = [...sections];
    (updated[sIdx].fields[fIdx] as any)[key] = value;
    setSections(updated);
  };

  const removeSection = (idx: number) => {
    setSections(sections.filter((_, i) => i !== idx));
  };

  const removeField = (sIdx: number, fIdx: number) => {
    const updated = [...sections];
    updated[sIdx].fields = updated[sIdx].fields.filter((_, i) => i !== fIdx);
    setSections(updated);
  };

  const iconMap: Record<string, React.ReactNode> = {
    Droplets: <Droplets className="h-5 w-5 text-category-skin" />,
    Scissors: <Scissors className="h-5 w-5 text-category-hair" />,
    Sun: <Sun className="h-5 w-5 text-category-cosmetic" />,
    ShieldAlert: <ShieldAlert className="h-5 w-5 text-destructive" />,
    Sparkles: <Sparkles className="h-5 w-5 text-category-medicine" />,
  };

  const addPresetMutation = useMutation({
    mutationFn: async (preset: typeof DERMATOLOGY_INTAKE_PRESETS[number]) => {
      if (!clinicId) throw new Error('Clinic not loaded yet');
      // Prevent duplicate inserts on repeated clicks / stale lists
      const { data: existing } = await supabase.from('intake_form_templates')
        .select('id').eq('clinic_id', clinicId).eq('form_name', preset.form_name).limit(1);
      if (existing && existing.length) throw new Error('This preset is already added');
      // Fresh IDs per clinic so embedded section/question IDs are never shared
      const reId = (v: any): any => Array.isArray(v) ? v.map(reId)
        : v && typeof v === 'object'
          ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, k === 'id' ? crypto.randomUUID() : reId(x)]))
          : v;
      const { error } = await supabase.from('intake_form_templates').insert([{
        clinic_id: clinicId,
        form_name: preset.form_name,
        description: preset.description,
        form_type: preset.form_type,
        sections: reId(preset.sections),
        is_default: true,
        is_active: true,
        created_by: user?.id,
      }]);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['intake-form-templates'] });
      toast.success('Dermatology preset added');
    },
    onError: (e: any) => toast.error(e.message),
  });

  const addedPresetNames = new Set(
    templates.filter((t: any) => t.is_default).map((t: any) => t.form_name)
  );

  return (
    <div className="space-y-6">
      <div className="flex justify-end"><Button size="sm" variant="outline" onClick={() => setBulkOpen(true)}>Bulk upload intake forms (Excel)</Button></div>
      <ProcedureContentBulkDialog open={bulkOpen} onClose={() => setBulkOpen(false)} clinicId={clinicId ?? null} kinds={['intake']} title="Bulk pre-visit intake forms" />
      <IntakeComplaintMapping clinicId={clinicId} onPreview={setPreviewTemplate} />
      <Button variant="outline" onClick={() => setPreviewTemplate({ builtin: true })}><Eye className="h-4 w-4 mr-2" />Preview built-in general intake</Button>
      <div className="flex items-center justify-between">
        <div>
          <h1 className="sr-only">Smart Intake Forms</h1>
          <p className="text-muted-foreground">Adaptive patient registration forms with conditional logic</p>
        </div>
        <Dialog open={showDialog} onOpenChange={o => { setShowDialog(o); if (!o) resetForm(); }}>
          <DialogTrigger asChild>
            <Button className="gap-2"><Plus className="h-4 w-4" /> New Template</Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{editingId ? 'Edit Intake Form' : 'Create Intake Form Template'}</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 pt-4">
              <AiGenerateButton
                masterType="intake_form_template"
                placeholder="e.g. Pre-consultation form for acne patients"
                buttonLabel="AI Generate Template"
                onGenerated={(data) => {
                  if (data.form_name) setFormName(data.form_name);
                  if (data.description) setFormDescription(data.description);
                  if (data.sections) setSections(data.sections.map((s: any) => ({ ...s, id: crypto.randomUUID(), fields: (s.fields || []).map((f: any) => ({ ...f, id: crypto.randomUUID() })) })));
                }}
              />
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <Label>Form Name</Label>
                  <Input value={formName} onChange={e => setFormName(e.target.value)} placeholder="e.g., Acne Consultation Intake" />
                </div>
                <div>
                  <Label>Description</Label>
                  <Input value={formDescription} onChange={e => setFormDescription(e.target.value)} placeholder="Brief description" />
                </div>
              </div>

              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-medium">Sections</h3>
                  <Button variant="outline" size="sm" onClick={addSection} className="gap-1">
                    <Plus className="h-3 w-3" /> Add Section
                  </Button>
                </div>

                {sections.map((section, sIdx) => (
                  <Card key={section.id} className="border-dashed">
                    <CardHeader className="pb-3">
                      <div className="flex items-center justify-between gap-2">
                        <Input
                          value={section.title}
                          onChange={e => updateSection(sIdx, 'title', e.target.value)}
                          placeholder="Section title"
                          className="font-medium"
                        />
                        <Button variant="ghost" size="icon" onClick={() => removeSection(sIdx)}>
                          <Trash2 className="h-4 w-4 text-muted-foreground" />
                        </Button>
                      </div>
                      <div className="flex items-center gap-2 mt-2">
                        <Label className="text-xs text-muted-foreground">Show when field</Label>
                        <Input
                          className="h-7 text-xs w-32"
                          placeholder="field name"
                          value={section.show_when?.field || ''}
                          onChange={e => updateSection(sIdx, 'show_when', { ...section.show_when, field: e.target.value })}
                        />
                        <Label className="text-xs text-muted-foreground">equals</Label>
                        <Input
                          className="h-7 text-xs w-32"
                          placeholder="value"
                          value={section.show_when?.equals || ''}
                          onChange={e => updateSection(sIdx, 'show_when', { ...section.show_when, equals: e.target.value })}
                        />
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      {section.fields.map((field, fIdx) => (
                        <div key={field.id} className="flex items-start gap-2 p-2 bg-muted/30 rounded">
                          <div className="flex flex-col">
                            <Button variant="ghost" size="icon" className="h-6 w-6" aria-label="Move question up" onClick={() => moveField(sIdx, fIdx, -1)}><ArrowUp className="h-3 w-3" /></Button>
                            <Button variant="ghost" size="icon" className="h-6 w-6" aria-label="Move question down" onClick={() => moveField(sIdx, fIdx, 1)}><ArrowDown className="h-3 w-3" /></Button>
                          </div>
                          <div className="flex-1 grid gap-2 md:grid-cols-3">
                            <Input
                              value={field.label}
                              onChange={e => updateField(sIdx, fIdx, 'label', e.target.value)}
                              placeholder="Field label"
                              className="text-sm"
                            />
                            <Select value={field.type} onValueChange={v => updateField(sIdx, fIdx, 'type', v)}>
                              <SelectTrigger className="text-sm"><SelectValue /></SelectTrigger>
                              <SelectContent>
                                <SelectItem value="text">Text</SelectItem>
                                <SelectItem value="number">Number</SelectItem>
                                <SelectItem value="select">Dropdown</SelectItem>
                                <SelectItem value="textarea">Long Text</SelectItem>
                                <SelectItem value="checkbox">Checkbox</SelectItem>
                                <SelectItem value="radio">Radio</SelectItem>
                                <SelectItem value="scale">Scale (1-10)</SelectItem>
                              </SelectContent>
                            </Select>
                            <div className="flex items-center gap-2">
                              <Switch
                                checked={field.required}
                                onCheckedChange={v => updateField(sIdx, fIdx, 'required', v)}
                              />
                              <Label className="text-xs">Required</Label>
                            </div>
                            {HAS_OPTIONS.includes(field.type) && (
                              <Input
                                className="text-sm md:col-span-2"
                                placeholder="Choices, separated by commas"
                                value={(field.options || []).join(', ')}
                                onChange={e => updateField(sIdx, fIdx, 'options', e.target.value.split(',').map(o => o.trim()).filter(Boolean))}
                              />
                            )}
                            <Select value={field.soap_mapping || 'none'} onValueChange={v => updateField(sIdx, fIdx, 'soap_mapping', v === 'none' ? undefined : v)}>
                              <SelectTrigger className="text-sm"><SelectValue placeholder="DermaSheet field" /></SelectTrigger>
                              <SelectContent>
                                {SOAP_TARGETS.map(t => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
                              </SelectContent>
                            </Select>

                            {/* Conditional Follow-up (e.g. If Yes, specify) */}
                            <div className="md:col-span-3 pt-1 border-t border-border/40 flex flex-wrap items-center gap-2">
                              {field.followup_if ? (
                                <div className="flex flex-wrap items-center gap-2 bg-background p-2 rounded border border-border/60 text-xs w-full">
                                  <span className="font-semibold text-primary">If answer equals:</span>
                                  <Input
                                    className="h-7 text-xs w-24"
                                    value={field.followup_if.equals || 'Yes'}
                                    onChange={e => updateField(sIdx, fIdx, 'followup_if', { ...field.followup_if, equals: e.target.value })}
                                    placeholder="Yes"
                                  />
                                  <span className="font-semibold text-primary">specify prompt:</span>
                                  <Input
                                    className="h-7 text-xs flex-1 min-w-[200px]"
                                    value={field.followup_if.label || ''}
                                    onChange={e => updateField(sIdx, fIdx, 'followup_if', { ...field.followup_if, label: e.target.value })}
                                    placeholder="e.g. If yes, please specify procedures and dates"
                                  />
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    className="h-7 text-xs text-muted-foreground hover:text-destructive px-2"
                                    onClick={() => updateField(sIdx, fIdx, 'followup_if', undefined)}
                                  >
                                    Remove follow-up
                                  </Button>
                                </div>
                              ) : (
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  className="h-6 text-xs text-primary gap-1 px-1.5 hover:bg-primary/10"
                                  onClick={() => {
                                    const currentOptions = field.options || [];
                                    const newOptions = currentOptions.length ? currentOptions : ['Yes', 'No'];
                                    const newType = field.type === 'text' ? 'radio' : field.type;
                                    updateField(sIdx, fIdx, 'options', newOptions);
                                    updateField(sIdx, fIdx, 'type', newType);
                                    updateField(sIdx, fIdx, 'followup_if', {
                                      equals: 'Yes',
                                      label: 'If yes, please specify details',
                                      placeholder: 'Specify procedures, dates, and details...',
                                    });
                                  }}
                                >
                                  <Plus className="h-3 w-3" /> Add conditional follow-up (if yes, specify)
                                </Button>
                              )}
                            </div>
                          </div>
                          <Button variant="ghost" size="icon" className="shrink-0" onClick={() => removeField(sIdx, fIdx)}>
                            <Trash2 className="h-3 w-3" />
                          </Button>
                        </div>
                      ))}
                      <Button variant="outline" size="sm" onClick={() => addField(sIdx)} className="w-full gap-1 border-dashed">
                        <Plus className="h-3 w-3" /> Add Field
                      </Button>
                    </CardContent>
                  </Card>
                ))}
              </div>

              {/* Declaration & Signature Section */}
              <Card className="border border-primary/30 bg-primary/5">
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <ShieldAlert className="h-4 w-4 text-primary" />
                      <Label className="font-semibold text-sm cursor-pointer">
                        Patient Declaration & Signature
                      </Label>
                    </div>
                    <Switch
                      checked={includeDeclaration}
                      onCheckedChange={setIncludeDeclaration}
                    />
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">
                    Require patients to confirm a legal/clinical declaration and provide a digital signature before submitting.
                  </p>
                </CardHeader>
                {includeDeclaration && (
                  <CardContent className="space-y-3 pt-0">
                    <div className="space-y-1.5">
                      <Label className="text-xs font-medium">Declaration Text</Label>
                      <Textarea
                        rows={3}
                        className="text-xs leading-relaxed"
                        value={declarationText}
                        onChange={e => setDeclarationText(e.target.value)}
                        placeholder="Enter declaration text..."
                      />
                    </div>
                    <div className="flex items-center justify-between pt-1">
                      <div>
                        <Label className="text-xs font-medium cursor-pointer">Require Digital Signature</Label>
                        <p className="text-[11px] text-muted-foreground">Patient must sign on their device screen.</p>
                      </div>
                      <Switch
                        checked={requireSignature}
                        onCheckedChange={setRequireSignature}
                      />
                    </div>
                  </CardContent>
                )}
              </Card>

              <Button
                onClick={() => createTemplate.mutate()}
                disabled={!formName || createTemplate.isPending}
                className="w-full"
              >
                {createTemplate.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                {editingId ? 'Save Changes' : 'Create Template'}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {/* Dermatology Presets Section */}
      <Collapsible defaultOpen>
        <Card className="border-2 border-dashed border-primary/20">
          <CollapsibleTrigger className="w-full">
            <CardHeader className="flex flex-row items-center justify-between py-3 cursor-pointer hover:bg-muted/50 transition-colors">
              <div className="flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-primary" />
                <CardTitle className="text-base">Dermatology Presets</CardTitle>
                <Badge variant="secondary" className="text-xs">5 templates</Badge>
              </div>
              <ChevronDown className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
          </CollapsibleTrigger>
          <CollapsibleContent>
            <CardContent className="pt-0">
              <p className="text-sm text-muted-foreground mb-4">
                Ready-to-use intake forms for common dermatology conditions with SOAP field mapping for auto-population into DermaSheet.
              </p>
              <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                {DERMATOLOGY_INTAKE_PRESETS.map((preset) => {
                  const isAdded = addedPresetNames.has(preset.form_name);
                  const fieldCount = preset.sections.reduce((sum, s) => sum + s.fields.length, 0);
                  return (
                    <Card key={preset.form_name} className={`transition-shadow hover:shadow-md ${isAdded ? 'border-scoring-excellent/40 bg-scoring-excellent/5' : ''}`}>
                      <CardHeader className="pb-2">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            {iconMap[preset.icon]}
                            <CardTitle className="text-sm">{preset.category}</CardTitle>
                          </div>
                          {isAdded && (
                            <Badge variant="outline" className="text-xs border-scoring-excellent/40 text-scoring-excellent gap-1">
                              <Check className="h-3 w-3" /> Added
                            </Badge>
                          )}
                        </div>
                      </CardHeader>
                      <CardContent className="pt-0 space-y-2">
                        <p className="text-xs text-muted-foreground line-clamp-2">{preset.description}</p>
                        <div className="flex items-center justify-between">
                          <span className="text-xs text-muted-foreground">{preset.sections.length} sections · {fieldCount} fields</span>
                          <Button size="sm" variant="ghost" aria-label={`Preview ${preset.form_name}`} onClick={() => setPreviewTemplate(preset)}><Eye className="h-4 w-4" /></Button>
                          {!isAdded && (
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-7 text-xs"
                              onClick={() => addPresetMutation.mutate(preset)}
                              disabled={addPresetMutation.isPending}
                            >
                              {addPresetMutation.isPending ? <Loader2 className="h-3 w-3 animate-spin" /> : 'Use Preset'}
                            </Button>
                          )}
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            </CardContent>
          </CollapsibleContent>
        </Card>
      </Collapsible>

      {isLoading ? (
        <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin" /></div>
      ) : templates.length === 0 ? (
        <Card><CardContent className="py-12 text-center text-muted-foreground">
          <FileText className="h-12 w-12 mx-auto mb-3 opacity-30" />
          <p>No intake form templates yet.</p>
          <p className="text-sm">Create adaptive forms that show relevant questions based on the patient's complaint.</p>
        </CardContent></Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {templates.map(template => {
            const sectionCount = (template.sections as any[])?.length || 0;
            const fieldCount = (template.sections as any[])?.reduce((sum: number, s: any) => sum + (s.fields?.length || 0), 0) || 0;
            return (
              <Card key={template.id} className="hover:shadow-md transition-shadow">
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-base">{template.form_name}</CardTitle>
                    <Badge variant={template.is_active ? 'default' : 'secondary'}>
                      {template.is_active ? 'Active' : 'Inactive'}
                    </Badge>
                  </div>
                  {template.description && <p className="text-sm text-muted-foreground">{template.description}</p>}
                </CardHeader>
                <CardContent>
                  <div className="flex items-center gap-4 text-sm text-muted-foreground">
                    <span>{sectionCount} sections</span>
                    <span>{fieldCount} fields</span>
                    {template.is_default && <Badge variant="outline" className="text-xs">Default</Badge>}
                    {(template as any).use_for_whatsapp && <Badge className="text-xs gap-1"><MessageCircle className="h-3 w-3" /> General WhatsApp form</Badge>}
                  </div>
                  <div className="flex items-center gap-2 mt-3">
                    <Switch
                      checked={!!template.is_active}
                      onCheckedChange={v => updateTemplate.mutate({ id: template.id, patch: { is_active: v, ...(v ? {} : { use_for_whatsapp: false }) } })}
                      aria-label="Active"
                    />
                    <span className="text-xs text-muted-foreground">Active</span>
                  </div>
                  <div className="flex flex-wrap gap-2 mt-3">
                    <Button size="sm" variant="outline" className="gap-1" onClick={() => openEdit(template)}><Pencil className="h-3 w-3" /> Edit</Button>
                    <Button size="sm" variant="outline" className="gap-1" onClick={() => setPreviewTemplate(template)}><Eye className="h-3 w-3" /> Preview</Button>
                    {!(template as any).use_for_whatsapp && (
                      <Button size="sm" variant="outline" className="gap-1" disabled={!template.is_active}
                        onClick={() => updateTemplate.mutate({ id: template.id, patch: { use_for_whatsapp: true } }, { onSuccess: () => toast.success('General intake form saved') })}>
                        <MessageCircle className="h-3 w-3" /> Use as general form
                      </Button>
                    )}
                    <Button size="sm" variant="ghost" aria-label="Delete template"
                      onClick={() => { if (confirm(`Delete "${template.form_name}"?`)) deleteTemplate.mutate(template.id); }}>
                      <Trash2 className="h-3 w-3 text-destructive" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <Dialog open={!!previewTemplate} onOpenChange={o => !o && setPreviewTemplate(null)}>
        <DialogContent className="max-w-md max-h-[85vh] overflow-y-auto p-0">
          <DialogHeader className="sr-only"><DialogTitle>Preview</DialogTitle></DialogHeader>
          {previewTemplate?.builtin ? <PreVisitQuestionnaire previewBranding={branding} /> : previewTemplate && (
            <TemplateIntakeForm branding={branding} name={previewTemplate.form_name} sections={previewTemplate.sections || []} signatureRequired={false} submitting={false}
              onSubmit={() => toast.info('Preview only — nothing was saved')} />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default IntakeFormTemplates;
