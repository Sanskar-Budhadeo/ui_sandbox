import { useClinicAdminAuth } from '@/clinic-admin/hooks/useClinicAdminAuth';
import { BranchAvailabilityEditor } from './BranchAvailabilityEditor';
import { applyProcedureBranchAvailability } from '@/lib/services/branchImportHelper';
import { ProcedureWorkflowEditor } from './ProcedureWorkflowEditor';
import React, { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { supabase } from '@/integrations/supabase/client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useToast } from '@/hooks/use-toast';
import { useLookupValues } from '@/hooks/useLookupValues';
import { useGstSlabOptions } from '@/hooks/useGstSlabOptions';
import { CollapsibleSection } from '@/components/ui/CollapsibleSection';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Separator } from '@/components/ui/separator';
import { Checkbox } from '@/components/ui/checkbox';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import {
  Form, FormControl, FormField, FormItem, FormLabel, FormMessage,
} from '@/components/ui/form';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import {
  ArrowLeft, Clock, Sparkles, Loader2, Trash2, Plus, X, Save,
  ScanLine, Package, DollarSign, ClipboardList, Users, Wrench,
  FileText, MapPin, AlertCircle, FileCheck,
} from 'lucide-react';
import { STAFF_ROLE_BADGE_COLORS } from '@/config/roleConfig';
import { ConsentFormsTab } from '../treatment-tabs/ConsentFormsTab';

// ─── Schema ──────────────────────────────────────────────
const procedureSchema = z.object({
  procedure_name: z.string().min(3, 'Name must be at least 3 characters'),
  procedure_description: z.string().optional(),
  category_l1: z.string().min(1, 'Category is required'),
  category_l2: z.string().optional().default(''),
  service_area_id: z.string().optional(),
  duration_minutes: z.coerce.number().min(5),
  base_price: z.coerce.number().min(0).optional(),
  price_editable: z.boolean().optional(),
  discount_type: z.string().default('none'),
  discount_value: z.coerce.number().min(0).default(0),
  tax_type: z.string().optional(),
  gst_percent: z.coerce.number().min(0).max(100).default(18),
  hsn_code: z.string().optional(),
  doctor_id: z.string().optional(),
  requires_scan: z.boolean().default(false),
  scan_type: z.string().nullable().optional(),
  patient_instructions: z.string().optional(),
  sessions_required: z.coerce.number().min(1).default(1),
  machine_used: z.string().optional(),
  before_after_required: z.boolean().default(false),
  analysis_type: z.string().optional(),
  contraindications_text: z.string().optional(),
  track_consumables: z.boolean().default(true),
});

const ANALYSIS_TYPE_OPTIONS = [
  { value: 'skin_facial', label: 'Skin / Facial' },
  { value: 'hair', label: 'Hair & Scalp' },
  { value: 'targeted_skin', label: 'Targeted Skin' },
  { value: 'body', label: 'Body' },
  { value: 'none', label: 'None' },
];

interface ClinicProcedureRow {
  id: string;
  doctor_id: string;
  procedure_name: string;
  procedure_description: string | null;
  procedure_category: string;
  procedure_type_id: string | null;
  treatment_category_id: string | null;
  duration_minutes: number;
  base_price: number;
  precautions: any[];
  pre_procedure_instructions: any[];
  post_procedure_instructions: any[];
  patient_instructions: string | null;
  requires_scan: boolean | null;
  scan_type: string | null;
  track_consumables?: boolean | null;
  is_active: boolean;
  follow_up_schedule: any;
  created_at: string;
  updated_at: string;
}

interface DoctorOption {
  user_id: string;
  full_name: string;
}

interface ProcedureFormPageProps {
  clinicId: string;
  doctors: DoctorOption[];
  treatmentCategories: any[];
  editingProcedure: ClinicProcedureRow | null;
  onClose: () => void;
  onSaved: (procedureId: string, saved?: any) => void;
}

export function ProcedureFormPage({
  clinicId,
  doctors,
  treatmentCategories,
  editingProcedure,
  onClose,
  onSaved,
}: ProcedureFormPageProps) {
  const { data: gstSlabs = [] } = useGstSlabOptions(clinicId);
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { data: scanTypes = [] } = useLookupValues('scan_type');
  const [isGenerating, setIsGenerating] = useState(false);

  // Allowed executor roles
  const [allowedExecutorRoles, setAllowedExecutorRoles] = useState<string[]>(['doctor']);

  // Branch availability for new procedures (before save)
  const [branchMode, setBranchMode] = useState<'all_branches' | 'selected_branches'>('all_branches');
  const [selectedBranchIds, setSelectedBranchIds] = useState<string[]>([]);
  const { data: clinicBranches = [] } = useQuery({
    queryKey: ['clinic-branches', clinicId],
    enabled: !!clinicId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('clinic_branches')
        .select('id, branch_name, branch_code')
        .eq('clinic_id', clinicId)
        .eq('is_active', true)
        .is('deleted_at', null)
        .order('branch_name');
      if (error) throw error;
      return data || [];
    },
  });

  // Instructions state
  const [precautions, setPrecautions] = useState<string[]>([]);
  const [preInstructions, setPreInstructions] = useState<string[]>([]);
  const [postInstructions, setPostInstructions] = useState<string[]>([]);

  // Service areas
  const { data: serviceAreas = [] } = useQuery({
    queryKey: ['service-areas'],
    queryFn: async () => {
      const { data, error } = await supabase.from('service_areas' as any).select('*').order('display_order');
      if (error) throw error;
      return (data as any[]) || [];
    },
  });

  // Machines / equipment for dropdown
  const { data: machineOptions = [] } = useQuery({
    queryKey: ['clinic-machines', clinicId],
    queryFn: async () => {
      const { data, error } = await (supabase.from('clinic_resources') as any)
        .select('id, resource_name, resource_type')
        .eq('clinic_id', clinicId)
        .eq('is_active', true)
        .in('resource_type', ['machine', 'equipment'])
        .order('resource_name');
      if (error) throw error;
      return (data as any[]) || [];
    },
    enabled: !!clinicId,
  });

  // ─── Form ──────────────────────────────────────────────
  const form = useForm({
    resolver: zodResolver(procedureSchema),
    defaultValues: {
      procedure_name: '', procedure_description: '',
      category_l1: '', category_l2: '',
      service_area_id: '', tax_type: '',
      gst_percent: 18, hsn_code: '9993',
      duration_minutes: 30, base_price: 0, price_editable: true,
      discount_type: 'none', discount_value: 0,
      doctor_id: doctors[0]?.user_id || '',
      requires_scan: false, scan_type: null as string | null,
      patient_instructions: '',
      sessions_required: 1,
      machine_used: '',
      before_after_required: false,
      analysis_type: '',
      contraindications_text: '',
      track_consumables: true,
    },
  });

  const requiresScan = form.watch('requires_scan');

  // Populate form when editing
  useEffect(() => {
    if (editingProcedure) {
      const tcId = editingProcedure.treatment_category_id;
      const tc = treatmentCategories.find((c: any) => c.id === tcId);
      let l1 = '', l2 = '';
      if (tc) {
        if (tc.level === 2) { l2 = tc.id; l1 = tc.parent_id || ''; }
        else if (tc.level === 1) { l1 = tc.id; }
      }
      form.reset({
        procedure_name: editingProcedure.procedure_name,
        procedure_description: editingProcedure.procedure_description || '',
        category_l1: l1, category_l2: l2,
        service_area_id: (editingProcedure as any).service_area_id || '',
        tax_type: (editingProcedure as any).tax_type || '',
        gst_percent: (editingProcedure as any).gst_percent ?? 18,
        hsn_code: (editingProcedure as any).hsn_code || '9993',
        duration_minutes: editingProcedure.duration_minutes,
        base_price: editingProcedure.base_price || 0,
        price_editable: (editingProcedure as any).price_editable ?? true,
        discount_type: (editingProcedure as any).discount_type || 'none',
        discount_value: (editingProcedure as any).discount_value || 0,
        doctor_id: editingProcedure.doctor_id,
        requires_scan: editingProcedure.requires_scan || false,
        scan_type: editingProcedure.scan_type || null,
        patient_instructions: editingProcedure.patient_instructions || '',
        sessions_required: (editingProcedure as any).sessions_required || 1,
        machine_used: (editingProcedure as any).machine_used || '',
        before_after_required: (editingProcedure as any).before_after_required || false,
        analysis_type: (editingProcedure as any).analysis_type || '',
        track_consumables: (editingProcedure as any).track_consumables ?? true,
        contraindications_text: Array.isArray((editingProcedure as any).contraindications) 
          ? (editingProcedure as any).contraindications.join('\n') : '',
      });
      setPrecautions((editingProcedure.precautions || []).map((p: any) => typeof p === 'string' ? p : p?.text || ''));
      setPreInstructions((editingProcedure.pre_procedure_instructions || []).map((p: any) => typeof p === 'string' ? p : p?.text || ''));
      setPostInstructions((editingProcedure.post_procedure_instructions || []).map((p: any) => typeof p === 'string' ? p : p?.text || ''));
      // Populate allowed executor roles
      const existingRoles = (editingProcedure as any).allowed_executor_roles;
      if (Array.isArray(existingRoles) && existingRoles.length > 0) {
        setAllowedExecutorRoles(existingRoles);
      }
    }
  }, [editingProcedure]);

  // Doctors load after the form mounts, so the first doctor has to be filled in
  // once they arrive — otherwise saving a new procedure fails with no doctor.
  useEffect(() => {
    if (editingProcedure) return;
    if (!doctors?.length) return;
    if (!form.getValues('doctor_id')) {
      form.setValue('doctor_id', doctors[0].user_id, { shouldDirty: false });
    }
  }, [doctors, editingProcedure, form]);

  // ─── Mutations ──────────────────────────────────────────────
  const [step, setStep] = useState(0);
  const STEPS_COUNT = 6;
  const createMutation = useMutation({
    mutationFn: async (data: any) => {
      if (!clinicId) throw new Error('Select a clinic');
      const { data: doctor, error: doctorError } = await supabase.from('doctor_profiles').select('id').eq('user_id', data.doctor_id).eq('clinic_id', clinicId).maybeSingle();
      if (doctorError || !doctor) throw new Error('Doctor not available in this clinic');
      const { data: result, error } = await supabase.from('clinic_procedures').insert({ ...data, clinic_id: clinicId }).select().single();
      if (error) throw error;
      // Auto-create junction table entry for the default doctor
      await supabase.from('procedure_doctor_assignments').insert({
        procedure_id: result.id,
        doctor_id: data.doctor_id,
        is_primary: true,
      });
      await applyProcedureBranchAvailability(
        supabase,
        clinicId,
        result.id,
        data.branch_availability_mode || 'all_branches',
        selectedBranchIds,
      );
      return result;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['clinic-admin-procedures'] });
      queryClient.invalidateQueries({ queryKey: ['procedure-doctor-assignments'] });
      toast({ title: 'Procedure Created', description: 'You can now configure pricing, consumables, and more below.' });
      onSaved(data.id, data);
      // TC-8: open Advanced straight after the first save.
      setStep(STEPS_COUNT - 1);
    },
    onError: (e: any) => toast({ title: 'Error', description: e.message, variant: 'destructive' }),
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, ...updates }: any) => {
      const { data: result, error } = await supabase.from('clinic_procedures').update({ ...updates, clinic_id: clinicId }).eq('id', id).eq('clinic_id', clinicId).select().single();
      if (error) throw error;
      return result;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['clinic-admin-procedures'] });
      toast({ title: 'Procedure saved', description: 'Your changes are saved.' });
      onSaved(data.id, data);
    },
    onError: (e: any) => toast({ title: 'Error', description: e.message, variant: 'destructive' }),
  });

  const handleGenerateContent = async () => {
    const name = form.getValues('procedure_name');
    const categoryId = form.getValues('category_l2');
    const categoryName = treatmentCategories.find((c: any) => c.id === categoryId)?.category_name || '';
    if (!name) {
      toast({ title: 'Missing Info', description: 'Please enter a procedure name before generating content.', variant: 'destructive' });
      return;
    }
    if (!categoryName) {
      toast({ title: 'Missing Info', description: 'Please select a category and subcategory before generating content.', variant: 'destructive' });
      return;
    }
    setIsGenerating(true);
    try {
      const { data, error } = await supabase.functions.invoke('generate-procedure-content', {
        body: { procedure_name: name, procedure_category: categoryName },
      });
      if (error) {
        const { extractFunctionError } = await import('@/lib/supabaseFunctionError');
        const msg = await extractFunctionError(error);
        throw new Error(msg);
      }
      if (!data?.success) throw new Error(data?.error || 'Generation failed');
      const c = data.content;
      if (c.description) form.setValue('procedure_description', c.description);
      if (c.precautions) setPrecautions(c.precautions.map((p: any) => typeof p === 'string' ? p : p?.text || ''));
      if (c.pre_procedure_instructions) setPreInstructions(c.pre_procedure_instructions.map((p: any) => typeof p === 'string' ? p : p?.text || ''));
      if (c.post_procedure_instructions) setPostInstructions(c.post_procedure_instructions.map((p: any) => typeof p === 'string' ? p : p?.text || ''));
      if (c.patient_instructions) form.setValue('patient_instructions', c.patient_instructions);
      toast({ title: 'AI Content Generated', description: 'Procedure content has been filled in successfully.' });
    } catch (e: any) {
      toast({ title: 'Generation Failed', description: e.message || 'Could not generate content. Please try again.', variant: 'destructive' });
    } finally {
      setIsGenerating(false);
    }
  };

  const onSubmit = (values: any) => {
    const resolvedDoctorId = values.doctor_id || doctors?.[0]?.user_id || editingProcedure?.doctor_id || '';
    if (!resolvedDoctorId) {
      toast({
        title: 'Choose a doctor first',
        description: 'This procedure needs a doctor. Add a doctor to the clinic, then save again.',
        variant: 'destructive',
      });
      return;
    }
    const finalTcId = values.category_l2 || values.category_l1;
    const selectedCat = treatmentCategories.find((c: any) => c.id === finalTcId);
    const contraindications = (values.contraindications_text || '')
      .split('\n')
      .map((s: string) => s.trim())
      .filter(Boolean);
    const basePrice = values.base_price || 0;
    const discountValue = values.discount_value || 0;
    if (values.discount_type === 'percentage' && discountValue > 100) {
      toast({ title: 'Invalid discount', description: 'Percentage discount cannot exceed 100%', variant: 'destructive' });
      return;
    }
    if (values.discount_type === 'fixed' && discountValue > basePrice) {
      toast({ title: 'Invalid discount', description: 'Fixed discount cannot exceed base price', variant: 'destructive' });
      return;
    }
    const payload: any = {
      procedure_name: values.procedure_name,
      procedure_description: values.procedure_description || null,
      procedure_category: selectedCat?.category_name || 'Other',
      treatment_category_id: finalTcId || null,
      service_area_id: values.service_area_id || null,
      duration_minutes: values.duration_minutes,
      base_price: values.base_price || 0,
      price_editable: values.price_editable ?? true,
      discount_type: values.discount_type || 'none',
      discount_value: values.discount_value || 0,
      tax_type: values.tax_type || null,
      gst_percent: values.gst_percent ?? 18,
      hsn_code: values.hsn_code || null,
      doctor_id: resolvedDoctorId,
      requires_scan: values.requires_scan,
      scan_type: values.requires_scan ? values.scan_type : null,
      patient_instructions: values.patient_instructions || null,
      sessions_required: values.sessions_required || 1,
      machine_used: values.machine_used || null,
      before_after_required: values.before_after_required || false,
      track_consumables: values.track_consumables ?? true,
      analysis_type: values.analysis_type || null,
      contraindications,
      precautions,
      pre_procedure_instructions: preInstructions,
      post_procedure_instructions: postInstructions,
      allowed_executor_roles: allowedExecutorRoles,
      // Saving must never flip an inactive service back to active (TC-14).
      ...(editingProcedure ? {} : { is_active: true, branch_availability_mode: branchMode }),
    };
    if (!editingProcedure && branchMode === 'selected_branches' && selectedBranchIds.length === 0) {
      toast({
        title: 'Pick at least one branch',
        description: 'Select one or more branches, or switch to All branches.',
        variant: 'destructive',
      });
      return;
    }
    if (editingProcedure) {
      updateMutation.mutate({ id: editingProcedure.id, ...payload });
    } else {
      createMutation.mutate(payload);
    }
  };

  const isSubmitting = createMutation.isPending || updateMutation.isPending;
  const procedureId = editingProcedure?.id;

  // ─── Stepper config ──────────────────────────────────────
  const STEPS: {
    key: string;
    title: string;
    icon: React.ReactNode;
    description: string;
    fields: (keyof z.infer<typeof procedureSchema>)[];
    requiresSave?: boolean;
  }[] = [
    {
      key: 'basics',
      title: 'Basics',
      icon: <ClipboardList className="h-4 w-4" />,
      description: 'Name, category, and description',
      fields: ['procedure_name', 'category_l1', 'category_l2'],
    },
    {
      key: 'pricing',
      title: 'Pricing & Tax',
      icon: <DollarSign className="h-4 w-4" />,
      description: 'Price, discount, GST, HSN',
      fields: ['base_price', 'gst_percent'],
    },
    {
      key: 'clinical',
      title: 'Clinical',
      icon: <ScanLine className="h-4 w-4" />,
      description: 'Duration, sessions, scan, equipment',
      fields: ['duration_minutes', 'sessions_required'],
    },
    {
      key: 'instructions',
      title: 'Instructions',
      icon: <FileText className="h-4 w-4" />,
      description: 'Patient & procedural instructions',
      fields: [],
    },
    {
      key: 'executors',
      title: 'Executors',
      icon: <Users className="h-4 w-4" />,
      description: 'Roles allowed to perform',
      fields: [],
    },
    {
      key: 'advanced',
      title: 'Advanced',
      icon: <Wrench className="h-4 w-4" />,
      description: 'Consumables, tiers, resources, consent',
      fields: [],
      requiresSave: true,
    },
  ];

  const totalSteps = STEPS.length;
  const isLastRequiredStep = step === totalSteps - 2; // executors
  const isAdvanced = step === totalSteps - 1;
  const canGoToAdvanced = !!procedureId;

  // KAN-33: never fail silently — say which fields need attention and jump there.
  const onInvalid = (errors: Record<string, any>) => {
    const keys = Object.keys(errors);
    const labels = keys.map(k => k.replace(/_/g, ' ')).join(', ');
    const firstStep = STEPS.findIndex(s => (s.fields as string[]).some(f => keys.includes(f)));
    if (firstStep >= 0 && firstStep !== step) setStep(firstStep);
    toast({
      title: 'Please complete the required fields',
      description: labels ? `Check: ${labels}` : 'Some details are missing or invalid.',
      variant: 'destructive',
    });
  };

  const goNext = async () => {
    const fields = STEPS[step].fields;
    if (fields.length > 0) {
      const valid = await form.trigger(fields as any);
      if (!valid) { onInvalid(form.formState.errors as any); return; }
    }
    if (step === totalSteps - 2 && !procedureId) {
      // submit to create, then advanced unlocks via onSaved
      form.handleSubmit(onSubmit, onInvalid)();
      return;
    }
    setStep(Math.min(step + 1, totalSteps - 1));
  };

  const goBack = () => setStep(Math.max(step - 1, 0));

  const goToStep = (idx: number) => {
    if (idx === step) return;
    if (idx < step) { setStep(idx); return; }
    if (STEPS[idx].requiresSave && !canGoToAdvanced) return;
    setStep(idx);
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Button aria-label="Go back" variant="ghost" size="icon" onClick={onClose} className="h-8 w-8">
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <h2 className="text-lg font-semibold">
              {editingProcedure ? 'Edit Procedure' : 'Add New Procedure'}
            </h2>
            <p className="text-sm text-muted-foreground">
              Step {step + 1} of {totalSteps} — {STEPS[step].description}
            </p>
          </div>
        </div>
        <Button variant="outline" size="sm" onClick={onClose}>Cancel</Button>
      </div>

      {/* Step indicator */}
      <div className="flex items-center justify-between gap-1 overflow-x-auto pb-2 border-b border-border snap-x">
        {STEPS.map((s, idx) => {
          const isActive = idx === step;
          const isCompleted = idx < step;
          const disabled = s.requiresSave && !canGoToAdvanced;
          return (
            <button
              key={s.key}
              type="button"
              onClick={() => goToStep(idx)}
              disabled={disabled}
              className={`flex flex-col items-center gap-1 min-w-[80px] px-2 py-1 rounded-md transition-colors ${
                disabled ? 'opacity-40 cursor-not-allowed' : 'hover:bg-muted'
              } ${
                isActive ? 'text-primary' : isCompleted ? 'text-foreground' : 'text-muted-foreground'
              }`}
            >
              <div className={`h-8 w-8 rounded-full flex items-center justify-center border-2 transition-colors ${
                isActive
                  ? 'border-primary bg-primary/10'
                  : isCompleted
                  ? 'border-primary/60 bg-primary/5'
                  : 'border-muted-foreground/30 bg-muted'
              }`}>
                {s.icon}
              </div>
              <span className="text-[11px] font-medium leading-tight text-center">{s.title}</span>
            </button>
          );
        })}
      </div>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit, onInvalid)} className="space-y-4 min-h-[400px]">

          {/* Step 0: Basics */}
          {step === 0 && (
            <Card><CardContent className="p-4 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField control={form.control} name="procedure_name" render={({ field }) => (
                  <FormItem className="md:col-span-2">
                    <FormLabel>Procedure Name *</FormLabel>
                    <FormControl><Input placeholder="e.g. CO2 Fractional Laser" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />

                <FormField control={form.control} name="category_l1" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Category *</FormLabel>
                    <Select onValueChange={(val) => { field.onChange(val); form.setValue('category_l2', ''); }} value={field.value}>
                      <FormControl><SelectTrigger><SelectValue placeholder="Select category" /></SelectTrigger></FormControl>
                      <SelectContent>
                        {treatmentCategories.filter((c: any) => !c.parent_id).map((c: any) => (
                          <SelectItem key={c.id} value={c.id}>{c.category_name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="category_l2" render={({ field }) => {
                  const l1Val = form.watch('category_l1');
                  const subcategories = treatmentCategories.filter((c: any) => c.parent_id === l1Val);
                  return (
                    <FormItem>
                      <FormLabel>Subcategory{subcategories.length > 0 ? ' *' : ''}</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value} disabled={!l1Val || subcategories.length === 0}>
                        <FormControl><SelectTrigger><SelectValue placeholder={!l1Val ? 'Select category first' : subcategories.length === 0 ? 'No subcategories' : 'Select subcategory'} /></SelectTrigger></FormControl>
                        <SelectContent>
                          {subcategories.map((c: any) => (
                            <SelectItem key={c.id} value={c.id}>{c.category_name}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  );
                }} />

                <FormField control={form.control} name="service_area_id" render={({ field }) => (
                  <FormItem className="md:col-span-2">
                    <FormLabel>Service Area</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value || ''}>
                      <FormControl><SelectTrigger><SelectValue placeholder="Optional" /></SelectTrigger></FormControl>
                      <SelectContent>
                        {serviceAreas.map((a: any) => (
                          <SelectItem key={a.id} value={a.id}>{a.area_name} ({a.body_region})</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </FormItem>
                )} />
              </div>

              <div className="flex justify-end">
                <Button type="button" variant="outline" size="sm" onClick={handleGenerateContent} disabled={isGenerating}>
                  {isGenerating ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Sparkles className="h-4 w-4 mr-1" />}
                  AI Generate Content
                </Button>
              </div>

              <FormField control={form.control} name="procedure_description" render={({ field }) => (
                <FormItem>
                  <FormLabel>Description</FormLabel>
                  <FormControl><Textarea rows={4} placeholder="Brief description of the procedure..." {...field} /></FormControl>
                </FormItem>
              )} />
            </CardContent></Card>
          )}

          {/* Step 1: Pricing & Tax */}
          {step === 1 && (
            <Card><CardContent className="p-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField control={form.control} name="base_price" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Base Price (₹)</FormLabel>
                    <FormControl><Input type="number" min={0} {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />

                <FormField control={form.control} name="price_editable" render={({ field }) => (
                  <FormItem className="flex items-start justify-between gap-3 rounded-md border border-border p-3">
                    <div>
                      <FormLabel className="!mt-0">Allow price change during billing</FormLabel>
                      <p className="text-xs text-muted-foreground">On: staff can edit this charge on the invoice. Off: price is fixed to the base price.</p>
                    </div>
                    <FormControl><Switch checked={field.value ?? true} onCheckedChange={field.onChange} /></FormControl>
                  </FormItem>
                )} />

                <FormField control={form.control} name="discount_type" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Discount Type</FormLabel>
                    <Select onValueChange={(val) => { field.onChange(val); if (val === 'none') form.setValue('discount_value', 0); }} value={field.value || 'none'}>
                      <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                      <SelectContent>
                        <SelectItem value="none">No Discount</SelectItem>
                        <SelectItem value="percent">Percentage (%)</SelectItem>
                        <SelectItem value="amount">Fixed Amount (₹)</SelectItem>
                      </SelectContent>
                    </Select>
                  </FormItem>
                )} />

                {form.watch('discount_type') !== 'none' && (
                  <FormField control={form.control} name="discount_value" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Discount Value {form.watch('discount_type') === 'percent' ? '(%)' : '(₹)'}</FormLabel>
                      <FormControl><Input type="number" min={0} max={form.watch('discount_type') === 'percent' ? 100 : undefined} {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                )}

                <FormField control={form.control} name="tax_type" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Tax Type</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value || ''}>
                      <FormControl><SelectTrigger><SelectValue placeholder="Inherit from defaults" /></SelectTrigger></FormControl>
                      <SelectContent>
                        <SelectItem value="procedure">Procedure</SelectItem>
                        <SelectItem value="product">Product</SelectItem>
                        <SelectItem value="consultation">Consultation</SelectItem>
                      </SelectContent>
                    </Select>
                  </FormItem>
                )} />

                <FormField control={form.control} name="gst_percent" render={({ field }) => (
                  <FormItem>
                    <FormLabel>GST %</FormLabel>
                    <Select value={String(field.value ?? 18)} onValueChange={(v) => field.onChange(Number(v))}>
                      <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                      <SelectContent>
                        {gstSlabs.map((o) => (
                          <SelectItem key={o.percent} value={String(o.percent)}>{o.percent}% — {o.label}</SelectItem>
                        ))}
                        {!gstSlabs.some((o) => o.percent === Number(field.value ?? 18)) && (
                          <SelectItem value={String(Number(field.value ?? 18))}>{Number(field.value ?? 18)}% (existing)</SelectItem>
                        )}
                      </SelectContent>
                    </Select>
                    <p className="text-[10px] text-muted-foreground mt-1">Rates come from your clinic GST settings, or the global GST master</p>
                    <FormMessage />
                  </FormItem>
                )} />

                <FormField control={form.control} name="hsn_code" render={({ field }) => (
                  <FormItem>
                    <FormLabel>HSN / SAC Code</FormLabel>
                    <FormControl><Input placeholder="9993" {...field} value={field.value || ''} /></FormControl>
                    <p className="text-[10px] text-muted-foreground mt-1">SAC 9993 default for healthcare</p>
                    <FormMessage />
                  </FormItem>
                )} />
              </div>
              {!editingProcedure && clinicBranches.length > 0 && (
                <>
                  <Separator className="my-4" />
                  <div className="space-y-3">
                    <div className="flex items-center gap-2">
                      <MapPin className="h-4 w-4 text-muted-foreground" />
                      <span className="text-sm font-semibold">Offered at</span>
                    </div>
                    <div className="flex gap-2">
                      <Button type="button" size="sm" variant={branchMode === 'all_branches' ? 'default' : 'outline'} onClick={() => setBranchMode('all_branches')}>
                        All branches
                      </Button>
                      <Button type="button" size="sm" variant={branchMode === 'selected_branches' ? 'default' : 'outline'} onClick={() => setBranchMode('selected_branches')}>
                        Selected branches only
                      </Button>
                    </div>
                    {branchMode === 'selected_branches' && (
                      <div className="grid grid-cols-2 gap-2">
                        {clinicBranches.map((b: any) => (
                          <label key={b.id} className="flex items-center gap-2 text-sm">
                            <Checkbox
                              checked={selectedBranchIds.includes(b.id)}
                              onCheckedChange={(c) =>
                                setSelectedBranchIds(c ? [...selectedBranchIds, b.id] : selectedBranchIds.filter((x) => x !== b.id))
                              }
                            />
                            {b.branch_name}
                          </label>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              )}
            </CardContent></Card>
          )}

          {/* Step 2: Clinical */}
          {step === 2 && (
            <Card><CardContent className="p-4 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField control={form.control} name="duration_minutes" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Duration (minutes) *</FormLabel>
                    <FormControl><Input type="number" min={5} {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />

                <FormField control={form.control} name="sessions_required" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Sessions Required</FormLabel>
                    <FormControl><Input type="number" min={1} {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />

                <FormField control={form.control} name="machine_used" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Machine / Equipment Used</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value || ''}>
                      <FormControl><SelectTrigger><SelectValue placeholder="Select machine/equipment" /></SelectTrigger></FormControl>
                      <SelectContent>
                        <SelectItem value="none">None</SelectItem>
                        {machineOptions.map((r: any) => (
                          <SelectItem key={r.id} value={r.resource_name}>{r.resource_name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </FormItem>
                )} />

                <FormField control={form.control} name="analysis_type" render={({ field }) => (
                  <FormItem>
                    <FormLabel>AI Analysis Type</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value || ''}>
                      <FormControl><SelectTrigger><SelectValue placeholder="Select analysis type" /></SelectTrigger></FormControl>
                      <SelectContent>
                        {ANALYSIS_TYPE_OPTIONS.map(opt => (
                          <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </FormItem>
                )} />
              </div>

              <div className="flex flex-wrap items-center gap-4 pt-3 border-t border-border">
                <FormField control={form.control} name="requires_scan" render={({ field }) => (
                  <FormItem className="flex items-center gap-2">
                    <FormControl><Switch checked={field.value} onCheckedChange={field.onChange} /></FormControl>
                    <FormLabel className="!mt-0 flex items-center gap-1">
                      <ScanLine className="h-3.5 w-3.5" /> Requires Scan
                    </FormLabel>
                  </FormItem>
                )} />
                {requiresScan && (
                  <FormField control={form.control} name="scan_type" render={({ field }) => (
                    <Select onValueChange={field.onChange} value={field.value || ''}>
                      <SelectTrigger className="w-[180px]"><SelectValue placeholder="Scan type" /></SelectTrigger>
                      <SelectContent>
                        {scanTypes.map(s => <SelectItem key={s.value_code} value={s.value_code}>{s.value_label}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  )} />
                )}
                <FormField control={form.control} name="before_after_required" render={({ field }) => (
                  <FormItem className="flex items-center gap-2">
                    <FormControl><Switch checked={field.value} onCheckedChange={field.onChange} /></FormControl>
                    <FormLabel className="!mt-0">Before/After Photos Required</FormLabel>
                  </FormItem>
                )} />
                <FormField control={form.control} name="track_consumables" render={({ field }) => (
                  <FormItem className="flex items-center gap-2">
                    <FormControl><Switch checked={field.value ?? true} onCheckedChange={field.onChange} /></FormControl>
                    <FormLabel className="!mt-0 flex items-center gap-1">
                      <Package className="h-3.5 w-3.5 text-green-600" /> Auto-Track Consumables
                    </FormLabel>
                  </FormItem>
                )} />
              </div>

              <FormField control={form.control} name="contraindications_text" render={({ field }) => (
                <FormItem>
                  <FormLabel>Contraindications</FormLabel>
                  <FormControl>
                    <Textarea rows={3} placeholder="One per line, e.g.&#10;Pregnancy&#10;Active skin infection&#10;Blood thinners" {...field} />
                  </FormControl>
                  <p className="text-xs text-muted-foreground">Enter one contraindication per line</p>
                </FormItem>
              )} />
            </CardContent></Card>
          )}

          {/* Step 3: Instructions */}
          {step === 3 && (
            <Card><CardContent className="p-4 space-y-4">
              <FormField control={form.control} name="patient_instructions" render={({ field }) => (
                <FormItem>
                  <FormLabel>Patient Instructions</FormLabel>
                  <FormControl><Textarea rows={2} placeholder="General instructions for the patient..." {...field} /></FormControl>
                </FormItem>
              )} />
              <ListEditor label="Precautions" items={precautions} onChange={setPrecautions} placeholder="Add a precaution..." />
              <ListEditor label="Pre-Procedure Instructions" items={preInstructions} onChange={setPreInstructions} placeholder="Add pre-procedure instruction..." />
              <ListEditor label="Post-Procedure Instructions" items={postInstructions} onChange={setPostInstructions} placeholder="Add post-procedure instruction..." />
            </CardContent></Card>
          )}

          {/* Step 4: Executors */}
          {step === 4 && (
            <Card><CardContent className="p-4">
              <AllowedExecutorsSection
                selectedRoles={allowedExecutorRoles}
                onChange={setAllowedExecutorRoles}
              />
            </CardContent></Card>
          )}

          {/* Step 5: Advanced */}
          {isAdvanced && (
            <div className="space-y-4">
              {!procedureId ? (
                <Card><CardContent className="p-6">
                  <SaveFirstNotice label="advanced settings" />
                </CardContent></Card>
              ) : (
                <>
                  <CollapsibleSection title="Workflow & Protocol Steps" icon={<ClipboardList className="h-4 w-4 text-primary" />} defaultExpanded={true}>
                    <ProcedureWorkflowEditor clinicId={clinicId} procedureId={procedureId} />
                  </CollapsibleSection>
                  <CollapsibleSection
                    title="Consumables Mapping"
                    icon={<Package className="h-4 w-4 text-green-600" />}
                    description="Inventory items consumed per session"
                    defaultExpanded={true}
                  >
                    <InlineConsumables procedureId={procedureId} />
                  </CollapsibleSection>

                  <CollapsibleSection
                    title="Pricing Tiers & Branch Overrides"
                    icon={<DollarSign className="h-4 w-4 text-emerald-600" />}
                    description="Member, VIP pricing and branch-wise overrides"
                    defaultExpanded={false}
                  >
                    <InlinePricing procedureId={procedureId} clinicId={clinicId} basePrice={form.watch('base_price') || editingProcedure?.base_price || 0} />
                  </CollapsibleSection>

                  <CollapsibleSection
                    title="Resources & Equipment"
                    icon={<Wrench className="h-4 w-4 text-purple-600" />}
                    description="Required devices, rooms, and equipment"
                    defaultExpanded={false}
                  >
                    <InlineResources procedureId={procedureId} clinicId={clinicId} />
                  </CollapsibleSection>

                  <CollapsibleSection
                    title="Consent Forms"
                    icon={<FileCheck className="h-4 w-4 text-purple-600" />}
                    description="Map consent templates with signature requirements"
                    defaultExpanded={false}
                  >
                    <ConsentFormsTab
                      procedure={{
                        id: procedureId,
                        procedure_name: form.watch('procedure_name') || editingProcedure?.procedure_name || '',
                        procedure_category: editingProcedure?.procedure_category || '',
                        doctor_id: form.watch('doctor_id') || editingProcedure?.doctor_id || '',
                      }}
                      clinicId={clinicId}
                    />
                  </CollapsibleSection>
                </>
              )}
            </div>
          )}

        </form>
      </Form>

      {/* Sticky stepper footer */}
      <div className="sticky bottom-0 bg-background border-t border-border p-3 flex items-center justify-between -mx-4 px-4 z-10">
        <Button variant="outline" size="sm" onClick={goBack} disabled={step === 0}>
          Back
        </Button>
        <p className="text-xs text-muted-foreground hidden sm:block">
          {editingProcedure ? 'Editing: ' + editingProcedure.procedure_name : 'Creating new procedure'}
        </p>
        <div className="flex gap-2">
          {editingProcedure && (
            <Button
              size="sm"
              variant={isAdvanced ? "default" : "outline"}
              onClick={form.handleSubmit(onSubmit, onInvalid)}
              disabled={isSubmitting}
            >
              {isSubmitting && <Loader2 className="h-4 w-4 animate-spin mr-1" />}
              <Save className="h-4 w-4 mr-1" />
              Update Procedure
            </Button>
          )}
          {!isAdvanced && (
            <Button size="sm" onClick={goNext} disabled={isSubmitting}>
              {isSubmitting && <Loader2 className="h-4 w-4 animate-spin mr-1" />}
              Next: {STEPS[step + 1]?.title} →
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Allowed Executors Section ──────────────────────────
export const EXECUTOR_ROLE_OPTIONS: { key: string; label: string; badgeClass: string }[] = [
  { key: 'doctor', label: 'Doctor', badgeClass: 'bg-blue-100 text-blue-700' },
  { key: 'nurse', label: 'Nurse', badgeClass: STAFF_ROLE_BADGE_COLORS.nurse },
  { key: 'paramedic', label: 'Paramedic', badgeClass: STAFF_ROLE_BADGE_COLORS.paramedic },
  { key: 'technician', label: 'Technician', badgeClass: STAFF_ROLE_BADGE_COLORS.technician },
  { key: 'lab_technician', label: 'Lab Technician', badgeClass: STAFF_ROLE_BADGE_COLORS.lab_technician },
  { key: 'pharmacist', label: 'Pharmacist', badgeClass: STAFF_ROLE_BADGE_COLORS.pharmacist },
  { key: 'counsellor', label: 'Counsellor', badgeClass: STAFF_ROLE_BADGE_COLORS.counsellor },
  { key: 'branch_admin', label: 'Branch Admin', badgeClass: STAFF_ROLE_BADGE_COLORS.branch_admin },
];

function AllowedExecutorsSection({
  selectedRoles,
  onChange,
}: {
  selectedRoles: string[];
  onChange: (roles: string[]) => void;
}) {
  const toggleRole = (roleKey: string) => {
    if (selectedRoles.includes(roleKey)) {
      const updated = selectedRoles.filter(r => r !== roleKey);
      if (updated.length === 0) return; // at least one required
      onChange(updated);
    } else {
      onChange([...selectedRoles, roleKey]);
    }
  };

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">Select which roles can perform this procedure. At least one role must be selected.</p>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {EXECUTOR_ROLE_OPTIONS.map((role) => {
          const isSelected = selectedRoles.includes(role.key);
          return (
            <button
              key={role.key}
              type="button"
              onClick={() => toggleRole(role.key)}
              className={`flex items-center gap-2 p-3 rounded-lg border-2 transition-all text-left ${
                isSelected
                  ? 'border-primary bg-primary/5 shadow-sm'
                  : 'border-border hover:border-muted-foreground/30'
              }`}
            >
              <div className={`w-4 h-4 rounded border-2 flex items-center justify-center ${
                isSelected ? 'border-primary bg-primary' : 'border-muted-foreground/40'
              }`}>
                {isSelected && (
                  <svg className="w-3 h-3 text-primary-foreground" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                  </svg>
                )}
              </div>
              <Badge variant="secondary" className={`${role.badgeClass} text-xs font-medium`}>
                {role.label}
              </Badge>
            </button>
          );
        })}
      </div>
      {selectedRoles.length > 0 && (
        <div className="flex items-center gap-2 pt-1">
          <span className="text-xs text-muted-foreground">Selected:</span>
          {selectedRoles.map(r => {
            const opt = EXECUTOR_ROLE_OPTIONS.find(o => o.key === r);
            return opt ? (
              <Badge key={r} variant="secondary" className={`${opt.badgeClass} text-xs`}>
                {opt.label}
              </Badge>
            ) : null;
          })}
        </div>
      )}
    </div>
  );
}

function SaveFirstNotice({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-3 py-6 justify-center text-muted-foreground">
      <AlertCircle className="h-4 w-4" />
      <p className="text-sm">Save the procedure first to configure {label}</p>
    </div>
  );
}

// ─── Helper: List Editor ──────────────────────────────────
function ListEditor({
  label, items, onChange, placeholder,
}: {
  label: string; items: string[]; onChange: (items: string[]) => void; placeholder: string;
}) {
  const [newItem, setNewItem] = useState('');

  const add = () => {
    if (!newItem.trim()) return;
    onChange([...items, newItem.trim()]);
    setNewItem('');
  };

  return (
    <div>
      <Label className="text-sm font-medium">{label}</Label>
      <div className="mt-1 space-y-1">
        {items.map((item, i) => (
          <div key={i} className="flex items-center gap-2 text-sm bg-muted/50 rounded-md px-3 py-1.5">
            <span className="flex-1">{item}</span>
            <Button type="button" variant="ghost" size="icon" className="h-6 w-6 shrink-0"
              onClick={() => onChange(items.filter((_, j) => j !== i))}>
              <X className="h-3 w-3" />
            </Button>
          </div>
        ))}
      </div>
      <div className="flex gap-2 mt-2">
        <Input
          className="h-8 text-sm"
          placeholder={placeholder}
          value={newItem}
          onChange={e => setNewItem(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); add(); } }}
        />
        <Button type="button" variant="outline" size="sm" className="h-8 shrink-0" onClick={add} disabled={!newItem.trim()}>
          <Plus className="h-3.5 w-3.5" />
        </Button>
      </div>
    </div>
  );
}

// ─── Inline Consumables ──────────────────────────────────
function InlineConsumables({ procedureId }: { procedureId: string }) {
  const { clinicId } = useClinicAdminAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [adding, setAdding] = useState(false);
  const [newItemId, setNewItemId] = useState('');
  const [newQty, setNewQty] = useState('1');
  const [newRequired, setNewRequired] = useState(true);

  const { data: mappings = [], isLoading } = useQuery({
    queryKey: ['procedure-consumables', procedureId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('procedure_consumables_map')
        .select('id, procedure_id, inventory_item_id, default_quantity, is_required, notes, inventory_items (id, item_name, unit_of_measure)')
        .eq('procedure_id', procedureId);
      if (error) throw error;
      return data || [];
    },
  });

  const { data: inventoryItems = [] } = useQuery({
    queryKey: ['inventory-items-list', clinicId],
    queryFn: async () => {
      const { data, error } = await supabase.from('inventory_items').select('id, item_name, unit_of_measure').eq('clinic_id', clinicId).eq('is_active', true).order('item_name');
      if (error) throw error;
      return data || [];
    },
    enabled: adding && !!clinicId,
  });

  const addMutation = useMutation({
    mutationFn: async () => {
      const existingItems = mappings.map((m: any) => ({
        inventory_item_id: m.inventory_item_id,
        default_quantity: m.default_quantity || 1,
        is_required: m.is_required !== false,
      }));
      const nextItems = [
        ...existingItems,
        {
          inventory_item_id: newItemId,
          default_quantity: parseFloat(newQty) || 1,
          is_required: newRequired,
        },
      ];

      const { error: rpcErr } = await supabase.rpc('save_procedure_consumables_map', {
        p_procedure_id: procedureId,
        p_items: nextItems,
      });

      if (rpcErr) {
        const { error } = await supabase.from('procedure_consumables_map').insert({
          procedure_id: procedureId, inventory_item_id: newItemId, default_quantity: parseFloat(newQty) || 1, is_required: newRequired,
        });
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['procedure-consumables', procedureId] });
      toast({ title: 'Consumable mapped' });
      setAdding(false); setNewItemId(''); setNewQty('1'); setNewRequired(true);
    },
    onError: (e: any) => toast({ title: 'Error', description: e.message, variant: 'destructive' }),
  });

  const toggleRequiredMutation = useMutation({
    mutationFn: async ({ id, is_required }: { id: string; is_required: boolean }) => {
      const updatedItems = mappings.map((m: any) => ({
        inventory_item_id: m.inventory_item_id,
        default_quantity: m.default_quantity || 1,
        is_required: m.id === id ? is_required : m.is_required !== false,
      }));

      const { error: rpcErr } = await supabase.rpc('save_procedure_consumables_map', {
        p_procedure_id: procedureId,
        p_items: updatedItems,
      });

      if (rpcErr) {
        const { error } = await supabase.from('procedure_consumables_map').update({ is_required }).eq('id', id);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['procedure-consumables', procedureId] });
      toast({ title: 'Consumable requirement updated' });
    },
    onError: (e: any) => toast({ title: 'Error', description: e.message, variant: 'destructive' }),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const remainingItems = mappings.filter((m: any) => m.id !== id).map((m: any) => ({
        inventory_item_id: m.inventory_item_id,
        default_quantity: m.default_quantity || 1,
        is_required: m.is_required !== false,
      }));

      const { error: rpcErr } = await supabase.rpc('save_procedure_consumables_map', {
        p_procedure_id: procedureId,
        p_items: remainingItems,
      });

      if (rpcErr) {
        const { error } = await supabase.from('procedure_consumables_map').delete().eq('id', id);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['procedure-consumables', procedureId] });
      toast({ title: 'Consumable removed' });
    },
  });

  const usedIds = mappings.map((m: any) => m.inventory_item_id);
  const availableItems = inventoryItems.filter((i: any) => !usedIds.includes(i.id));

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-sm text-muted-foreground">{mappings.length} consumable{mappings.length !== 1 ? 's' : ''} mapped</span>
        <Button type="button" size="sm" variant="outline" onClick={() => setAdding(true)}>
          <Plus className="h-3.5 w-3.5 mr-1" /> Add
        </Button>
      </div>

      {isLoading ? <Loader2 className="h-5 w-5 animate-spin text-muted-foreground mx-auto" /> : mappings.length === 0 && !adding ? (
        <p className="text-sm text-muted-foreground text-center py-3">No consumables mapped yet</p>
      ) : (
        <Table>
          <TableHeader><TableRow>
            <TableHead>Item</TableHead><TableHead>Qty</TableHead><TableHead>Unit</TableHead><TableHead>Requirement</TableHead><TableHead className="w-10" />
          </TableRow></TableHeader>
          <TableBody>
            {mappings.map((m: any) => (
              <TableRow key={m.id}>
                <TableCell className="text-sm">{m.inventory_items?.item_name || 'Unknown'}</TableCell>
                <TableCell className="text-sm">{m.default_quantity}</TableCell>
                <TableCell className="text-sm">{m.inventory_items?.unit_of_measure || '-'}</TableCell>
                <TableCell>
                  <Badge
                    variant={m.is_required !== false ? 'default' : 'outline'}
                    className="text-xs cursor-pointer select-none hover:opacity-80"
                    onClick={() => toggleRequiredMutation.mutate({ id: m.id, is_required: m.is_required === false })}
                    title="Click to toggle Mandatory / Optional"
                  >
                    {m.is_required !== false ? 'Mandatory' : 'Optional'}
                  </Badge>
                </TableCell>
                <TableCell>
                  <Button type="button" variant="ghost" size="icon" className="h-7 w-7" onClick={() => deleteMutation.mutate(m.id)}>
                    <Trash2 className="h-3.5 w-3.5 text-destructive" />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
            {adding && (
              <TableRow>
                <TableCell colSpan={2}>
                  <Select value={newItemId} onValueChange={setNewItemId}>
                    <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Select item" /></SelectTrigger>
                    <SelectContent>{availableItems.map((item: any) => <SelectItem key={item.id} value={item.id}>{item.item_name}</SelectItem>)}</SelectContent>
                  </Select>
                </TableCell>
                <TableCell><Input className="h-8 text-xs w-20" type="number" value={newQty} onChange={e => setNewQty(e.target.value)} /></TableCell>
                <TableCell>
                  <Select value={newRequired ? 'mandatory' : 'optional'} onValueChange={v => setNewRequired(v === 'mandatory')}>
                    <SelectTrigger className="h-8 text-xs w-28"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="mandatory">Mandatory</SelectItem>
                      <SelectItem value="optional">Optional</SelectItem>
                    </SelectContent>
                  </Select>
                </TableCell>
                <TableCell>
                  <div className="flex gap-1">
                    <Button type="button" variant="ghost" size="icon" className="h-7 w-7" onClick={() => addMutation.mutate()} disabled={!newItemId}><Plus className="h-3.5 w-3.5 text-primary" /></Button>
                    <Button type="button" variant="ghost" size="icon" className="h-7 w-7" onClick={() => setAdding(false)}><X className="h-3.5 w-3.5" /></Button>
                  </div>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      )}
    </div>
  );
}

// ─── Inline Pricing ──────────────────────────────────────
function InlinePricing({ procedureId, clinicId, basePrice }: { procedureId: string; clinicId: string; basePrice: number }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { data: tierTypes = [] } = useLookupValues('tier_type');
  const [adding, setAdding] = useState(false);
  const [newTier, setNewTier] = useState({ tier_type: 'member', tier_name: '', price: basePrice ? String(basePrice) : '', discount_percent: '' });
  const [editingTierId, setEditingTierId] = useState<string | null>(null);
  const [editTier, setEditTier] = useState({ price: '', discount_percent: '' });

  const { data: tiers = [], isLoading } = useQuery({
    queryKey: ['pricing-tiers', procedureId],
    queryFn: async () => {
      const { data, error } = await supabase.from('pricing_tiers' as any).select('*').eq('clinic_id', clinicId).eq('ref_type', 'procedure').eq('ref_id', procedureId);
      if (error) throw error;
      return data || [];
    },
  });

  // Branch overrides
  const { data: branches = [] } = useQuery({
    queryKey: ['clinic-branches', clinicId],
    queryFn: async () => {
      const { data, error } = await supabase.from('clinic_branches').select('id, branch_name, branch_code').eq('clinic_id', clinicId).eq('is_active', true).order('branch_name');
      if (error) throw error;
      return data || [];
    },
  });

  const { data: branchOverrides = [] } = useQuery({
    queryKey: ['branch-overrides', procedureId],
    queryFn: async () => {
      const { data, error } = await supabase.from('branch_price_overrides').select('*').eq('procedure_id', procedureId).eq('clinic_id', clinicId).eq('is_active', true);
      if (error) throw error;
      return data || [];
    },
  });

  const [editingBranchId, setEditingBranchId] = useState<string | null>(null);
  const [branchPrice, setBranchPrice] = useState('');
  const [branchReason, setBranchReason] = useState('');

  const addTierMutation = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from('pricing_tiers' as any).insert({
        clinic_id: clinicId, ref_type: 'procedure', ref_id: procedureId,
        tier_type: newTier.tier_type, tier_name: newTier.tier_name || newTier.tier_type,
        price: newTier.price ? parseFloat(newTier.price) : null,
        discount_percent: newTier.discount_percent ? parseFloat(newTier.discount_percent) : null,
        is_active: true,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['pricing-tiers', procedureId] });
      toast({ title: 'Tier added' });
      setAdding(false); setNewTier({ tier_type: 'member', tier_name: '', price: basePrice ? String(basePrice) : '', discount_percent: '' });
    },
    onError: (e: any) => toast({ title: 'Error', description: e.message, variant: 'destructive' }),
  });

  const updateTierMutation = useMutation({
    mutationFn: async ({ id, updates }: { id: string; updates: Record<string, any> }) => {
      const { error } = await supabase.from('pricing_tiers' as any).update(updates).eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['pricing-tiers', procedureId] });
      toast({ title: 'Tier updated' });
      setEditingTierId(null);
    },
    onError: (e: any) => toast({ title: 'Error', description: e.message, variant: 'destructive' }),
  });

  const deleteTierMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('pricing_tiers' as any).delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['pricing-tiers', procedureId] }); toast({ title: 'Tier removed' }); },
  });

  const upsertOverrideMutation = useMutation({
    mutationFn: async ({ branchId, price, reason }: { branchId: string; price: number; reason: string }) => {
      const existing = branchOverrides.find((o: any) => o.branch_id === branchId);
      if (existing) {
        const { error } = await supabase.from('branch_price_overrides').update({ override_price: price, override_reason: reason || null }).eq('id', existing.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('branch_price_overrides').insert({
          clinic_id: clinicId, branch_id: branchId, procedure_id: procedureId, override_price: price, override_reason: reason || null, is_active: true,
        });
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['branch-overrides', procedureId] });
      toast({ title: 'Branch price saved' });
      setEditingBranchId(null); setBranchPrice(''); setBranchReason('');
    },
    onError: (e: any) => toast({ title: 'Error', description: e.message, variant: 'destructive' }),
  });

  const deleteOverrideMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('branch_price_overrides').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['branch-overrides', procedureId] }); toast({ title: 'Override removed' }); },
  });

  const handleStartEdit = (tier: any) => {
    setEditingTierId(tier.id);
    setEditTier({ price: tier.price != null ? String(tier.price) : '', discount_percent: tier.discount_percent != null ? String(tier.discount_percent) : '' });
  };

  const handleSaveEdit = (tierId: string) => {
    updateTierMutation.mutate({
      id: tierId,
      updates: {
        price: editTier.price ? parseFloat(editTier.price) : null,
        discount_percent: editTier.discount_percent ? parseFloat(editTier.discount_percent) : null,
      },
    });
  };

  const handleToggleActive = (tier: any) => {
    updateTierMutation.mutate({ id: tier.id, updates: { is_active: !tier.is_active } });
  };

  const handleAddClick = () => {
    setNewTier({ tier_type: 'member', tier_name: '', price: basePrice ? String(basePrice) : '', discount_percent: '' });
    setAdding(true);
  };

  return (
    <div className="space-y-4">
      {/* Base price display */}
      <div className="flex items-center justify-between bg-muted/50 rounded-lg px-4 py-2">
        <span className="text-sm font-medium">Base Price</span>
        <span className="text-lg font-semibold">₹{basePrice}</span>
      </div>

      {/* Tiers */}
      <div className="flex items-center justify-between">
        <span className="text-sm font-semibold">Pricing Tiers</span>
        <Button type="button" size="sm" variant="outline" onClick={handleAddClick}><Plus className="h-3.5 w-3.5 mr-1" /> Add Tier</Button>
      </div>
      {isLoading ? <Loader2 className="h-5 w-5 animate-spin mx-auto" /> : tiers.length === 0 && !adding ? (
        <p className="text-sm text-muted-foreground text-center py-3">No pricing tiers</p>
      ) : (
        <Table>
          <TableHeader><TableRow><TableHead>Type</TableHead><TableHead>Name</TableHead><TableHead>Price</TableHead><TableHead>Discount</TableHead><TableHead className="w-16">Active</TableHead><TableHead className="w-20" /></TableRow></TableHeader>
          <TableBody>
            {(tiers as any[]).map((tier: any) => {
              const isEditing = editingTierId === tier.id;
              const isActive = tier.is_active !== false;
              return (
                <TableRow key={tier.id} className={!isActive ? 'opacity-50' : ''}>
                  <TableCell><Badge variant="outline" className="text-xs">{tier.tier_type}</Badge></TableCell>
                  <TableCell className="text-sm">{tier.tier_name}</TableCell>
                  <TableCell className="text-sm">
                    {isEditing ? (
                      <Input className="h-8 text-xs w-24" type="number" value={editTier.price} onChange={e => setEditTier({ ...editTier, price: e.target.value })} />
                    ) : (
                      <span className={!isActive ? 'text-muted-foreground' : ''} onDoubleClick={() => isActive && handleStartEdit(tier)}>
                        {tier.price != null ? `₹${tier.price}` : '-'}
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="text-sm">
                    {isEditing ? (
                      <Input className="h-8 text-xs w-20" type="number" placeholder="%" value={editTier.discount_percent} onChange={e => setEditTier({ ...editTier, discount_percent: e.target.value })} />
                    ) : (
                      <span className={!isActive ? 'text-muted-foreground' : ''} onDoubleClick={() => isActive && handleStartEdit(tier)}>
                        {tier.discount_percent != null ? `${tier.discount_percent}%` : '-'}
                      </span>
                    )}
                  </TableCell>
                  <TableCell>
                    <Switch checked={isActive} onCheckedChange={() => handleToggleActive(tier)} />
                  </TableCell>
                  <TableCell>
                    <div className="flex gap-1">
                      {isEditing ? (
                        <>
                          <Button type="button" variant="ghost" size="icon" className="h-7 w-7" onClick={() => handleSaveEdit(tier.id)} disabled={updateTierMutation.isPending}><Save className="h-3.5 w-3.5 text-primary" /></Button>
                          <Button type="button" variant="ghost" size="icon" className="h-7 w-7" onClick={() => setEditingTierId(null)}><X className="h-3.5 w-3.5" /></Button>
                        </>
                      ) : (
                        <Button type="button" variant="ghost" size="icon" className="h-7 w-7" onClick={() => deleteTierMutation.mutate(tier.id)}><Trash2 className="h-3.5 w-3.5 text-destructive" /></Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
            {adding && (
              <TableRow>
                <TableCell>
                  <Select value={newTier.tier_type} onValueChange={v => setNewTier({ ...newTier, tier_type: v })}>
                    <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                    <SelectContent>{tierTypes.filter(t => t.value_code !== 'base').map(t => <SelectItem key={t.value_code} value={t.value_code}>{t.value_label}</SelectItem>)}</SelectContent>
                  </Select>
                </TableCell>
                <TableCell><Input className="h-8 text-xs" placeholder="Name" value={newTier.tier_name} onChange={e => setNewTier({ ...newTier, tier_name: e.target.value })} /></TableCell>
                <TableCell><Input className="h-8 text-xs" type="number" placeholder="₹" value={newTier.price} onChange={e => setNewTier({ ...newTier, price: e.target.value })} /></TableCell>
                <TableCell><Input className="h-8 text-xs" type="number" placeholder="%" value={newTier.discount_percent} onChange={e => setNewTier({ ...newTier, discount_percent: e.target.value })} /></TableCell>
                <TableCell />
                <TableCell>
                  <div className="flex gap-1">
                    <Button type="button" variant="ghost" size="icon" className="h-7 w-7" onClick={() => addTierMutation.mutate()} disabled={addTierMutation.isPending}><Plus className="h-3.5 w-3.5 text-primary" /></Button>
                    <Button type="button" variant="ghost" size="icon" className="h-7 w-7" onClick={() => setAdding(false)}><X className="h-3.5 w-3.5" /></Button>
                  </div>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      )}

      {/* Branch overrides */}
      {branches.length > 0 && (
        <>
          <Separator />
          <BranchAvailabilityEditor procedureId={procedureId} clinicId={clinicId} branches={branches as any} />
          <Separator />
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 text-muted-foreground" />
            <span className="text-sm font-semibold">Branch-Wise Pricing</span>
          </div>
          <Table>
            <TableHeader><TableRow><TableHead>Branch</TableHead><TableHead>Price</TableHead><TableHead>Reason</TableHead><TableHead className="w-24">Action</TableHead></TableRow></TableHeader>
            <TableBody>
              {branches.map((branch: any) => {
                const override = branchOverrides.find((o: any) => o.branch_id === branch.id);
                const isEditing = editingBranchId === branch.id;
                if (isEditing) {
                  return (
                    <TableRow key={branch.id}>
                      <TableCell className="text-sm font-medium">{branch.branch_name}</TableCell>
                      <TableCell><Input className="h-8 text-xs w-28" type="number" value={branchPrice} onChange={e => setBranchPrice(e.target.value)} /></TableCell>
                      <TableCell><Input className="h-8 text-xs" placeholder="Reason" value={branchReason} onChange={e => setBranchReason(e.target.value)} /></TableCell>
                      <TableCell>
                        <div className="flex gap-1">
                          <Button type="button" variant="ghost" size="icon" className="h-7 w-7" disabled={!branchPrice} onClick={() => upsertOverrideMutation.mutate({ branchId: branch.id, price: parseFloat(branchPrice), reason: branchReason })}><Save className="h-3.5 w-3.5 text-primary" /></Button>
                          <Button type="button" variant="ghost" size="icon" className="h-7 w-7" onClick={() => setEditingBranchId(null)}><X className="h-3.5 w-3.5" /></Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                }
                return (
                  <TableRow key={branch.id}>
                    <TableCell className="text-sm">{branch.branch_name}</TableCell>
                    <TableCell className="text-sm font-medium">{override ? `₹${override.override_price}` : <span className="text-muted-foreground">₹{basePrice} (base)</span>}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">{override?.override_reason || '-'}</TableCell>
                    <TableCell>
                      <div className="flex gap-1">
                        <Button type="button" variant="ghost" size="sm" className="h-7 text-xs" onClick={() => {
                          setEditingBranchId(branch.id);
                          setBranchPrice(override ? String(override.override_price) : '');
                          setBranchReason(override?.override_reason || '');
                        }}>Edit</Button>
                        {override && <Button type="button" variant="ghost" size="icon" className="h-7 w-7" onClick={() => deleteOverrideMutation.mutate(override.id)}><Trash2 className="h-3.5 w-3.5 text-destructive" /></Button>}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </>
      )}
    </div>
  );
}

// ─── Inline Resources ──────────────────────────────────────
function InlineResources({ procedureId, clinicId }: { procedureId: string; clinicId: string }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [adding, setAdding] = useState(false);
  const [newResourceId, setNewResourceId] = useState('');
  const [newDuration, setNewDuration] = useState('');
  const [newRequired, setNewRequired] = useState(true);

  const { data: mappings = [], isLoading } = useQuery({
    queryKey: ['procedure-resources', procedureId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('procedure_resources')
        .select('id, procedure_id, resource_id, is_required, usage_duration_minutes, notes, clinic_resources!procedure_resources_resource_id_fkey (id, resource_name, resource_type)')
        .eq('procedure_id', procedureId)
        .eq('clinic_id', clinicId);
      if (error) throw error;
      return data || [];
    },
  });

  const { data: resources = [] } = useQuery({
    queryKey: ['clinic-resources-list', clinicId],
    queryFn: async () => {
      const { data, error } = await (supabase.from('clinic_resources') as any).select('id, resource_name, resource_type').eq('clinic_id', clinicId).eq('is_active', true).order('resource_name');
      if (error) throw error;
      return data || [];
    },
    enabled: !!clinicId,
  });

  const addMutation = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from('procedure_resources').insert({
        procedure_id: procedureId, resource_id: newResourceId, is_required: newRequired,
        usage_duration_minutes: newDuration ? parseInt(newDuration) : null, clinic_id: clinicId,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['procedure-resources', procedureId] });
      toast({ title: 'Resource added' });
      setAdding(false); setNewResourceId(''); setNewDuration('');
    },
    onError: (e: any) => toast({ title: 'Error', description: e.message, variant: 'destructive' }),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('procedure_resources').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['procedure-resources', procedureId] }); toast({ title: 'Resource removed' }); },
  });

  const usedIds = mappings.map((m: any) => m.resource_id);
  const availableResources = resources.filter((r: any) => !usedIds.includes(r.id));

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-sm text-muted-foreground">{mappings.length} resource{mappings.length !== 1 ? 's' : ''} linked</span>
        <Button type="button" size="sm" variant="outline" onClick={() => setAdding(true)}><Plus className="h-3.5 w-3.5 mr-1" /> Add</Button>
      </div>

      {isLoading ? <Loader2 className="h-5 w-5 animate-spin mx-auto" /> : mappings.length === 0 && !adding ? (
        <p className="text-sm text-muted-foreground text-center py-3">No resources linked</p>
      ) : (
        <Table>
          <TableHeader><TableRow><TableHead>Resource</TableHead><TableHead>Type</TableHead><TableHead>Duration</TableHead><TableHead>Required</TableHead><TableHead className="w-10" /></TableRow></TableHeader>
          <TableBody>
            {mappings.map((m: any) => (
              <TableRow key={m.id}>
                <TableCell className="text-sm">{m.clinic_resources?.resource_name || 'Unknown'}</TableCell>
                <TableCell><Badge variant="outline" className="text-xs">{m.clinic_resources?.resource_type || '-'}</Badge></TableCell>
                <TableCell className="text-sm">{m.usage_duration_minutes ? `${m.usage_duration_minutes} min` : '-'}</TableCell>
                <TableCell><Badge variant={m.is_required ? 'default' : 'secondary'} className="text-xs">{m.is_required ? 'Yes' : 'No'}</Badge></TableCell>
                <TableCell><Button type="button" variant="ghost" size="icon" className="h-7 w-7" onClick={() => deleteMutation.mutate(m.id)}><Trash2 className="h-3.5 w-3.5 text-destructive" /></Button></TableCell>
              </TableRow>
            ))}
            {adding && (
              <TableRow>
                <TableCell colSpan={2}>
                  <Select value={newResourceId} onValueChange={setNewResourceId}>
                    <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Select resource" /></SelectTrigger>
                    <SelectContent>{availableResources.map((r: any) => <SelectItem key={r.id} value={r.id}>{r.resource_name} ({r.resource_type})</SelectItem>)}</SelectContent>
                  </Select>
                </TableCell>
                <TableCell><Input className="h-8 text-xs w-20" type="number" placeholder="Min" value={newDuration} onChange={e => setNewDuration(e.target.value)} /></TableCell>
                <TableCell><Switch checked={newRequired} onCheckedChange={setNewRequired} className="scale-75" /></TableCell>
                <TableCell>
                  <div className="flex gap-1">
                    <Button type="button" variant="ghost" size="icon" className="h-7 w-7" onClick={() => addMutation.mutate()} disabled={!newResourceId}><Plus className="h-3.5 w-3.5 text-primary" /></Button>
                    <Button type="button" variant="ghost" size="icon" className="h-7 w-7" onClick={() => setAdding(false)}><X className="h-3.5 w-3.5" /></Button>
                  </div>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
