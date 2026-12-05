import React, { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Loader2, Sparkles, Plus, X } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useProcedures, ClinicProcedure } from '@/hooks/useProcedures';
import { useDoctorAuth } from '@/doctor/hooks/useDoctorAuth';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { ReminderTemplateEditor } from './ReminderTemplateEditor';
import { ReminderTemplate } from '@/types/reminderTemplates';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible';
import { ChevronDown } from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

const procedureSchema = z.object({
  procedure_name: z.string().min(3, 'Name must be at least 3 characters'),
  procedure_description: z.string().optional(),
  category_l1: z.string().min(1, 'Category is required'),
  category_l2: z.string().min(1, 'Subcategory is required'),
  service_area_id: z.string().optional(),
  duration_minutes: z.coerce.number().min(5, 'Duration must be at least 5 minutes'),
  patient_instructions: z.string().optional(),
});

type ProcedureFormValues = z.infer<typeof procedureSchema>;

interface AddEditProcedureDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  procedure?: ClinicProcedure | null;
}

export function AddEditProcedureDialog({
  open,
  onOpenChange,
  procedure,
}: AddEditProcedureDialogProps) {
  const { createProcedure, updateProcedure, isCreating, isUpdating, generateProcedureContent, isGenerating } =
    useProcedures();
  const { doctorProfile } = useDoctorAuth();
  
  const { data: treatmentCategories } = useQuery({
    queryKey: ['treatment-categories-flat'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('treatment_categories')
        .select('*')
        .eq('is_active', true)
        .order('level')
        .order('display_order');
      if (error) throw error;
      return data;
    }
  });
  
  // Fetch service areas
  const { data: serviceAreas } = useQuery({
    queryKey: ['service-areas'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('service_areas' as any)
        .select('*')
        .order('display_order');
      if (error) throw error;
      return (data as any[]) || [];
    },
  });

  const { data: categories } = useQuery({
    queryKey: ['procedure-categories'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('procedure_categories')
        .select('*')
        .eq('is_active', true)
        .order('display_order');
      
      if (error) throw error;
      return data;
    }
  });
  const [precautions, setPrecautions] = useState<Array<string | { text: string; severity?: string }>>([]);
  const [preInstructions, setPreInstructions] = useState<Array<string | { text: string; severity?: string }>>([]);
  const [postInstructions, setPostInstructions] = useState<Array<string | { text: string; severity?: string }>>([]);
  const [currentPrecaution, setCurrentPrecaution] = useState('');
  const [currentPreInstruction, setCurrentPreInstruction] = useState('');
  const [currentPostInstruction, setCurrentPostInstruction] = useState('');
  const [reminderTemplates, setReminderTemplates] = useState<{
    pre_procedure: ReminderTemplate | null;
    post_procedure: ReminderTemplate | null;
    daily_care: ReminderTemplate | null;
    session_reminder: ReminderTemplate | null;
  }>({
    pre_procedure: null,
    post_procedure: null,
    daily_care: null,
    session_reminder: null
  });

  const form = useForm<ProcedureFormValues>({
    resolver: zodResolver(procedureSchema),
    defaultValues: {
      procedure_name: '',
      procedure_description: '',
      category_l1: '',
      category_l2: '',
      service_area_id: '',
      duration_minutes: 30,
      patient_instructions: '',
    },
  });

  useEffect(() => {
    if (procedure && open) {
      // Resolve L1 and L2 from treatment_category_id
      const tcId = (procedure as any).treatment_category_id;
      const tc = treatmentCategories?.find((c: any) => c.id === tcId);
      let l1 = '', l2 = '';
      if (tc) {
        if (tc.level === 2) {
          l2 = tc.id; l1 = tc.parent_id || '';
        } else if (tc.level === 1) {
          l1 = tc.id;
        }
      }
      form.reset({
        procedure_name: procedure.procedure_name,
        procedure_description: procedure.procedure_description || '',
        category_l1: l1,
        category_l2: l2,
        service_area_id: (procedure as any).service_area_id || '',
        duration_minutes: procedure.duration_minutes,
        patient_instructions: procedure.patient_instructions || '',
      });
      setPrecautions(Array.isArray(procedure.precautions) ? procedure.precautions : []);
      setPreInstructions(Array.isArray(procedure.pre_procedure_instructions) ? procedure.pre_procedure_instructions : []);
      setPostInstructions(Array.isArray(procedure.post_procedure_instructions) ? procedure.post_procedure_instructions : []);
      setReminderTemplates({
        pre_procedure: procedure.pre_procedure_reminder_template || null,
        post_procedure: procedure.post_procedure_reminder_template || null,
        daily_care: procedure.daily_care_reminder_template || null,
        session_reminder: procedure.session_reminder_template || null
      });
    } else if (!open) {
      form.reset();
      setPrecautions([]);
      setPreInstructions([]);
      setPostInstructions([]);
      setCurrentPrecaution('');
      setCurrentPreInstruction('');
      setCurrentPostInstruction('');
      setReminderTemplates({
        pre_procedure: null,
        post_procedure: null,
        daily_care: null,
        session_reminder: null
      });
    }
  }, [procedure, open, form]);

  const handleGenerateContent = async () => {
    const name = form.getValues('procedure_name');
    const categoryId = form.getValues('category_l2');
    const categoryName = treatmentCategories?.find((c: any) => c.id === categoryId)?.category_name || '';
    
    if (!name) {
      const { toast } = await import('@/hooks/use-toast');
      toast({ title: 'Missing Info', description: 'Please enter a procedure name first.', variant: 'destructive' });
      return;
    }
    if (!categoryName) {
      const { toast } = await import('@/hooks/use-toast');
      toast({ title: 'Missing Info', description: 'Please select a category and subcategory first.', variant: 'destructive' });
      return;
    }

    const specialization = doctorProfile?.specialization?.[0] || 'General Practice';
    const content = await generateProcedureContent(name, categoryName, specialization);
    
    if (content) {
      if (content.description) {
        form.setValue('procedure_description', content.description);
      }
      if (content.precautions && Array.isArray(content.precautions)) {
        setPrecautions(content.precautions);
      }
      if (content.pre_procedure_instructions && Array.isArray(content.pre_procedure_instructions)) {
        setPreInstructions(content.pre_procedure_instructions);
      }
      if (content.post_procedure_instructions && Array.isArray(content.post_procedure_instructions)) {
        setPostInstructions(content.post_procedure_instructions);
      }
      if (content.patient_instructions) {
        form.setValue('patient_instructions', content.patient_instructions);
      }
    }
  };

  const addItem = (value: string, setter: React.Dispatch<React.SetStateAction<Array<string | { text: string; severity?: string }>>>, clearInput: () => void) => {
    if (value.trim()) {
      setter(prev => [...prev, value.trim()]);
      clearInput();
    }
  };

  const removeItem = (index: number, setter: React.Dispatch<React.SetStateAction<Array<string | { text: string; severity?: string }>>>) => {
    setter(prev => prev.filter((_, i) => i !== index));
  };

  const onSubmit = (values: ProcedureFormValues) => {
    const selectedCat = treatmentCategories?.find((c: any) => c.id === values.category_l2);
    const procedureData: Partial<ClinicProcedure> = {
      procedure_name: values.procedure_name,
      procedure_description: values.procedure_description || null,
      procedure_category: selectedCat?.category_name || 'General',
      treatment_category_id: values.category_l2 || null,
      service_area_id: values.service_area_id || null,
      precautions,
      pre_procedure_instructions: preInstructions,
      post_procedure_instructions: postInstructions,
      pre_procedure_reminder_template: reminderTemplates.pre_procedure,
      post_procedure_reminder_template: reminderTemplates.post_procedure,
      daily_care_reminder_template: reminderTemplates.daily_care,
      session_reminder_template: reminderTemplates.session_reminder,
    } as any;

    if (procedure) {
      updateProcedure({ id: procedure.id, ...procedureData });
    } else {
      createProcedure(procedureData);
    }
    onOpenChange(false);
  };

  const isSubmitting = isCreating || isUpdating;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {procedure ? 'Edit Procedure' : 'Add New Procedure'}
          </DialogTitle>
          <DialogDescription>
            Define your clinic procedure with details, pricing, and instructions
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            {/* Basic Information */}
            <div className="space-y-4">
              <h3 className="text-sm font-medium text-foreground">Basic Information</h3>
              
              <FormField
                control={form.control}
                name="procedure_name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Procedure Name *</FormLabel>
                    <FormControl>
                      <Input placeholder="e.g., PRP Hair Treatment" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="category_l1"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Category *</FormLabel>
                      <Select onValueChange={(val) => { field.onChange(val); form.setValue('category_l2', ''); }} value={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select category" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {treatmentCategories?.filter((c: any) => c.level === 1).map((cat: any) => (
                            <SelectItem key={cat.id} value={cat.id}>
                              {cat.category_name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="category_l2"
                  render={({ field }) => {
                    const l1Val = form.watch('category_l1');
                    const subcategories = treatmentCategories?.filter((c: any) => c.level === 2 && c.parent_id === l1Val) || [];
                    return (
                      <FormItem>
                        <FormLabel>Subcategory *</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value} disabled={!l1Val}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder={l1Val ? 'Select subcategory' : 'Select category first'} />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {subcategories.map((cat: any) => (
                              <SelectItem key={cat.id} value={cat.id}>
                                {cat.category_name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    );
                  }}
                />

                <FormField
                  control={form.control}
                  name="service_area_id"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Service Area</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value || ''}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select area (optional)" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {serviceAreas?.map((a: any) => (
                            <SelectItem key={a.id} value={a.id}>
                              {a.area_name} ({a.body_region})
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="duration_minutes"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Duration (minutes) *</FormLabel>
                      <FormControl>
                        <Input type="number" min="5" placeholder="30" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={form.control}
                name="procedure_description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Description</FormLabel>
                    <FormControl>
                      <Textarea 
                        placeholder="Describe the procedure..."
                        rows={3}
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <Button
                type="button"
                variant="outline"
                onClick={handleGenerateContent}
                disabled={isGenerating || !form.watch('procedure_name')}
                className="w-full"
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Generating...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4 mr-2" />
                    Generate Content with AI
                  </>
                )}
              </Button>
            </div>

            {/* Precautions */}
            <div className="space-y-3">
              <h3 className="text-sm font-medium text-foreground">Precautions</h3>
              <div className="flex gap-2">
                <Input
                  placeholder="Add a precaution..."
                  value={currentPrecaution}
                  onChange={(e) => setCurrentPrecaution(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addItem(currentPrecaution, setPrecautions, () => setCurrentPrecaution(''));
                    }
                  }}
                />
                <Button
                  type="button"
                  size="icon"
                  variant="outline"
                  onClick={() => addItem(currentPrecaution, setPrecautions, () => setCurrentPrecaution(''))}
                >
                  <Plus className="h-4 w-4" />
                </Button>
              </div>
              <div className="flex flex-wrap gap-2">
                {precautions.map((item, index) => {
                  const text = typeof item === 'string' ? item : item?.text || '';
                  return (
                    <Badge key={index} variant="secondary" className="gap-1">
                      {text}
                      <X
                        className="h-3 w-3 cursor-pointer"
                        onClick={() => removeItem(index, setPrecautions)}
                      />
                    </Badge>
                  );
                })}
              </div>
            </div>

            {/* Pre-Procedure Instructions */}
            <div className="space-y-3">
              <h3 className="text-sm font-medium text-foreground">Pre-Procedure Instructions</h3>
              <div className="flex gap-2">
                <Input
                  placeholder="Add an instruction..."
                  value={currentPreInstruction}
                  onChange={(e) => setCurrentPreInstruction(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addItem(currentPreInstruction, setPreInstructions, () => setCurrentPreInstruction(''));
                    }
                  }}
                />
                <Button
                  type="button"
                  size="icon"
                  variant="outline"
                  onClick={() => addItem(currentPreInstruction, setPreInstructions, () => setCurrentPreInstruction(''))}
                >
                  <Plus className="h-4 w-4" />
                </Button>
              </div>
              <div className="flex flex-wrap gap-2">
                {preInstructions.map((item, index) => {
                  const text = typeof item === 'string' ? item : item?.text || '';
                  return (
                    <Badge key={index} variant="secondary" className="gap-1">
                      {text}
                      <X
                        className="h-3 w-3 cursor-pointer"
                        onClick={() => removeItem(index, setPreInstructions)}
                      />
                    </Badge>
                  );
                })}
              </div>
            </div>

            {/* Post-Procedure Instructions */}
            <div className="space-y-3">
              <h3 className="text-sm font-medium text-foreground">Post-Procedure Instructions</h3>
              <div className="flex gap-2">
                <Input
                  placeholder="Add an instruction..."
                  value={currentPostInstruction}
                  onChange={(e) => setCurrentPostInstruction(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addItem(currentPostInstruction, setPostInstructions, () => setCurrentPostInstruction(''));
                    }
                  }}
                />
                <Button
                  type="button"
                  size="icon"
                  variant="outline"
                  onClick={() => addItem(currentPostInstruction, setPostInstructions, () => setCurrentPostInstruction(''))}
                >
                  <Plus className="h-4 w-4" />
                </Button>
              </div>
              <div className="flex flex-wrap gap-2">
                {postInstructions.map((item, index) => {
                  const text = typeof item === 'string' ? item : item?.text || '';
                  return (
                    <Badge key={index} variant="secondary" className="gap-1">
                      {text}
                      <X
                        className="h-3 w-3 cursor-pointer"
                        onClick={() => removeItem(index, setPostInstructions)}
                      />
                    </Badge>
                  );
                })}
              </div>
            </div>

            {/* Patient Instructions */}
            <FormField
              control={form.control}
              name="patient_instructions"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>General Patient Instructions</FormLabel>
                  <FormControl>
                    <Textarea 
                      placeholder="General instructions for patients..."
                      rows={3}
                      {...field}
                    />
                  </FormControl>
                  <FormDescription>
                    General instructions that will be shared with patients
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* WhatsApp Reminder Templates */}
            <Collapsible className="space-y-2">
              <CollapsibleTrigger asChild>
                <Button type="button" variant="outline" className="w-full justify-between">
                  <span>WhatsApp Reminder Templates (Optional)</span>
                  <ChevronDown className="h-4 w-4" />
                </Button>
              </CollapsibleTrigger>
              <CollapsibleContent className="space-y-4 pt-2">
                <p className="text-sm text-muted-foreground">
                  Create reusable message templates for WhatsApp reminders. Use variables like{' '}
                  {'{{patient_name}}'} and {'{{procedure_name}}'} to personalize messages.
                </p>
                
                <Tabs defaultValue="pre_procedure" className="w-full">
                  <TabsList className="grid w-full h-auto grid-cols-2 sm:grid-cols-3 lg:grid-cols-4">
                    <TabsTrigger value="pre_procedure">Pre-Procedure</TabsTrigger>
                    <TabsTrigger value="post_procedure">Post-Procedure</TabsTrigger>
                    <TabsTrigger value="daily_care">Daily Care</TabsTrigger>
                    <TabsTrigger value="session_reminder">Session</TabsTrigger>
                  </TabsList>
                  
                  <TabsContent value="pre_procedure" className="space-y-4">
                    <ReminderTemplateEditor
                      template={reminderTemplates.pre_procedure}
                      onChange={(template) => setReminderTemplates({ ...reminderTemplates, pre_procedure: template })}
                      reminderType="pre_procedure"
                      procedureName={form.watch('procedure_name')}
                      procedureCategory={treatmentCategories?.find((c: any) => c.id === form.watch('category_l2'))?.category_name || ''}
                      clinicName={doctorProfile?.clinic_name}
                    />
                  </TabsContent>
                  
                  <TabsContent value="post_procedure" className="space-y-4">
                    <ReminderTemplateEditor
                      template={reminderTemplates.post_procedure}
                      onChange={(template) => setReminderTemplates({ ...reminderTemplates, post_procedure: template })}
                      reminderType="post_procedure"
                      procedureName={form.watch('procedure_name')}
                      procedureCategory={treatmentCategories?.find((c: any) => c.id === form.watch('category_l2'))?.category_name || ''}
                      clinicName={doctorProfile?.clinic_name}
                    />
                  </TabsContent>
                  
                  <TabsContent value="daily_care" className="space-y-4">
                    <ReminderTemplateEditor
                      template={reminderTemplates.daily_care}
                      onChange={(template) => setReminderTemplates({ ...reminderTemplates, daily_care: template })}
                      reminderType="daily_care"
                      procedureName={form.watch('procedure_name')}
                      procedureCategory={treatmentCategories?.find((c: any) => c.id === form.watch('category_l2'))?.category_name || ''}
                      clinicName={doctorProfile?.clinic_name}
                    />
                  </TabsContent>
                  
                  <TabsContent value="session_reminder" className="space-y-4">
                    <ReminderTemplateEditor
                      template={reminderTemplates.session_reminder}
                      onChange={(template) => setReminderTemplates({ ...reminderTemplates, session_reminder: template })}
                      reminderType="session_reminder"
                      procedureName={form.watch('procedure_name')}
                      procedureCategory={treatmentCategories?.find((c: any) => c.id === form.watch('category_l2'))?.category_name || ''}
                      clinicName={doctorProfile?.clinic_name}
                    />
                  </TabsContent>
                </Tabs>
              </CollapsibleContent>
            </Collapsible>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={isSubmitting}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Saving...
                  </>
                ) : (
                  procedure ? 'Update Procedure' : 'Create Procedure'
                )}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
