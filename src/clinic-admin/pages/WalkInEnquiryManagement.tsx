import { useState, useEffect } from 'react';
import { useTablePagination } from '@/hooks/useTablePagination';
import { DataPagination } from '@/components/ui/data-pagination';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useClinicAdminAuth } from '../hooks/useClinicAdminAuth';
import { useBranchFilter } from '../hooks/useBranchFilter';
import { BranchSelect } from '../components/BranchSelect';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { toast } from 'sonner';
import { Plus, QrCode, Printer, Eye, Pencil, Trash2, ClipboardList, Search, MapPin, AlertCircle, UserPlus, ExternalLink, PhoneCall, MessageSquare } from 'lucide-react';
import { format } from 'date-fns';
import QRCode from 'qrcode';
import type { Json } from '@/integrations/supabase/types';
import { EnquiryDetailDialog } from '@/components/shared/EnquiryDetailDialog';
import { usePatientDobRequirement } from '@/hooks/usePatientDobRequirement';

import { MEDIKNO_LOGO_URL } from '@/lib/constants';
const MEDIKNO_LOGO = MEDIKNO_LOGO_URL;

interface TemplateField {
  key: string;
  label: string;
  type: string;
  enabled: boolean;
  required: boolean;
  options?: string[];
}

const DEFAULT_FIELDS: TemplateField[] = [
  { key: 'full_name', label: 'Full Name', type: 'text', enabled: true, required: true },
  { key: 'phone', label: 'Phone', type: 'text', enabled: true, required: true },
  { key: 'email', label: 'Email', type: 'email', enabled: true, required: false },
  { key: 'gender', label: 'Gender', type: 'select', enabled: true, required: false, options: ['male', 'female', 'other'] },
  { key: 'date_of_birth', label: 'Date of Birth', type: 'date', enabled: true, required: false },
  { key: 'purpose', label: 'Purpose of Visit', type: 'select', enabled: true, required: false, options: ['consultation', 'treatment', 'enquiry', 'follow-up'] },
  { key: 'interested_services', label: 'Interested Services', type: 'multi-select', enabled: true, required: false },
  { key: 'notes', label: 'Notes', type: 'textarea', enabled: true, required: false },
];

const PUBLISHED_URL = window.location.origin;

export default function WalkInEnquiryManagement() {
  const { clinicId, clinic } = useClinicAdminAuth();
  const { requirePatientDob } = usePatientDobRequirement(clinicId);
  const { selectedBranchId, setSelectedBranchId, branches } = useBranchFilter();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState('templates');

  // Templates state
  const [templateDialogOpen, setTemplateDialogOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<any>(null);
  const [templateName, setTemplateName] = useState('');
  const [templateDescription, setTemplateDescription] = useState('');
  const [fields, setFields] = useState<TemplateField[]>(DEFAULT_FIELDS);
  const [interestedServices, setInterestedServices] = useState('');

  // QR dialog state (enquiry only now)
  const [qrDialogOpen, setQrDialogOpen] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [qrTemplateName, setQrTemplateName] = useState('');
  const [qrTemplateId, setQrTemplateId] = useState('');
  const [qrBranchName, setQrBranchName] = useState('');

  // Registration QR dialog state (branch-level)
  const [regQrDialogOpen, setRegQrDialogOpen] = useState(false);
  const [regQrDataUrl, setRegQrDataUrl] = useState('');
  const [regQrBranchName, setRegQrBranchName] = useState('');
  const [regQrBranchId, setRegQrBranchId] = useState('');

  // Enquiries filters
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [assignedFilter, setAssignedFilter] = useState('all');

  // Auto-register state
  const [registerDialogOpen, setRegisterDialogOpen] = useState(false);
  const [registeringEnquiry, setRegisteringEnquiry] = useState<any>(null);
  const [registerGender, setRegisterGender] = useState('');
  const [registerDob, setRegisterDob] = useState('');
  const [registering, setRegistering] = useState(false);

  // Enquiry detail dialog state
  const [detailEnquiry, setDetailEnquiry] = useState<any>(null);
  const [detailOpen, setDetailOpen] = useState(false);

  // Follow-up dialog state
  const [followUpDialogOpen, setFollowUpDialogOpen] = useState(false);
  const [followUpEnquiry, setFollowUpEnquiry] = useState<any>(null);
  const [followUpType, setFollowUpType] = useState('call');
  const [followUpNotes, setFollowUpNotes] = useState('');
  const [followUpOutcome, setFollowUpOutcome] = useState('');
  const [followUpNextDate, setFollowUpNextDate] = useState('');
  const [submittingFollowUp, setSubmittingFollowUp] = useState(false);

  // Branch registration QR URLs cache
  const [branchRegQrUrls, setBranchRegQrUrls] = useState<Record<string, string>>({});

  // Real-time subscription for new enquiries
  useEffect(() => {
    if (!clinicId) return;
    const channel = supabase
      .channel('enquiries-realtime')
      .on('postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'patient_enquiries', filter: `clinic_id=eq.${clinicId}` },
        () => { queryClient.invalidateQueries({ queryKey: ['patient-enquiries'] }); }
      )
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [clinicId, queryClient]);

  // Generate registration QR URLs for all branches
  useEffect(() => {
    if (!branches.length) return;
    const generate = async () => {
      const urls: Record<string, string> = {};
      for (const b of branches) {
        const regUrl = `${PUBLISHED_URL}/register/${b.id}`;
        urls[b.id] = await QRCode.toDataURL(regUrl, { width: 300, margin: 2 });
      }
      setBranchRegQrUrls(urls);
    };
    generate();
  }, [branches]);

  // Fetch templates with branch join
  const { data: templates = [], isLoading: templatesLoading } = useQuery({
    queryKey: ['enquiry-templates', clinicId, selectedBranchId],
    queryFn: async () => {
      if (!clinicId) return [];
      let query = supabase
        .from('enquiry_form_templates')
        .select('*, clinic_branches(branch_name)')
        .eq('clinic_id', clinicId)
        .order('created_at', { ascending: false });
      if (selectedBranchId) {
        query = query.eq('branch_id', selectedBranchId);
      }
      const { data, error } = await query;
      if (error) throw error;
      return data;
    },
    enabled: !!clinicId,
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
  });

  // Fetch branches with settings for registration toggle
  const { data: branchesWithSettings = [] } = useQuery({
    queryKey: ['clinic-branches-settings', clinicId],
    queryFn: async () => {
      if (!clinicId) return [];
      const { data, error } = await supabase
        .from('clinic_branches')
        .select('id, branch_name, branch_code, settings, is_active')
        .eq('clinic_id', clinicId)
        .eq('is_active', true)
        .order('branch_name');
      if (error) throw error;
      return data;
    },
    enabled: !!clinicId,
  });

  // Fetch enquiries with branch join + assigned staff
  const { data: enquiries = [], isLoading: enquiriesLoading } = useQuery({
    queryKey: ['patient-enquiries', clinicId, statusFilter, selectedBranchId, assignedFilter],
    queryFn: async () => {
      if (!clinicId) return [];
      let query = supabase
        .from('patient_enquiries')
        .select('*, enquiry_form_templates(template_name), clinic_branches(branch_name), assigned_profile:profiles!patient_enquiries_assigned_to_fkey(full_name)')
        .eq('clinic_id', clinicId)
        .order('created_at', { ascending: false });
      if (statusFilter !== 'all') {
        query = query.eq('status', statusFilter);
      }
      if (selectedBranchId) {
        query = query.eq('branch_id', selectedBranchId);
      }
      if (assignedFilter === 'unassigned') {
        query = query.is('assigned_to', null);
      } else if (assignedFilter !== 'all') {
        query = query.eq('assigned_to', assignedFilter);
      }
      const { data, error } = await query;
      if (error) throw error;
      return data;
    },
    enabled: !!clinicId,
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
  });

  // Fetch branch staff for assignment dropdown
  const { data: branchStaff = [] } = useQuery({
    queryKey: ['branch-staff-for-assignment', clinicId],
    queryFn: async () => {
      if (!clinicId) return [];
      const { data, error } = await supabase
        .from('branch_staff')
        .select('user_id, full_name, staff_role, branch_id, clinic_branches(branch_name)')
        .eq('clinic_id', clinicId)
        .eq('is_active', true)
        .order('full_name');
      if (error) throw error;
      return data;
    },
    enabled: !!clinicId,
  });

  // Assign enquiry to staff
  const assignEnquiryMutation = useMutation({
    mutationFn: async ({ enquiryId, staffId }: { enquiryId: string; staffId: string | null }) => {
      const { error } = await supabase
        .from('patient_enquiries')
        .update({
          assigned_to: staffId,
          assigned_at: staffId ? new Date().toISOString() : null,
          ...(staffId && { status: 'contacted', first_contact_at: new Date().toISOString() }),
        })
        .eq('id', enquiryId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['patient-enquiries'] });
      toast.success('Lead assigned');
    },
    onError: (err: any) => toast.error(err.message),
  });

  // Submit follow-up
  const submitFollowUp = async () => {
    if (!followUpEnquiry || !followUpNotes.trim()) {
      toast.error('Please add notes');
      return;
    }
    setSubmittingFollowUp(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      const { error } = await supabase.from('enquiry_follow_ups').insert({
        enquiry_id: followUpEnquiry.id,
        staff_id: user.id,
        follow_up_type: followUpType,
        notes: followUpNotes,
        outcome: followUpOutcome || null,
        next_follow_up_date: followUpNextDate || null,
      });
      if (error) throw error;

      // Update enquiry status based on outcome
      if (followUpOutcome === 'converted') {
        await supabase.from('patient_enquiries')
          .update({ status: 'converted', converted_at: new Date().toISOString() })
          .eq('id', followUpEnquiry.id);
      } else if (followUpOutcome && followUpEnquiry.status === 'new') {
        await supabase.from('patient_enquiries')
          .update({ status: 'contacted', first_contact_at: new Date().toISOString() })
          .eq('id', followUpEnquiry.id);
      }

      queryClient.invalidateQueries({ queryKey: ['patient-enquiries'] });
      toast.success('Follow-up logged');
      setFollowUpDialogOpen(false);
      resetFollowUpForm();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSubmittingFollowUp(false);
    }
  };

  const resetFollowUpForm = () => {
    setFollowUpEnquiry(null);
    setFollowUpType('call');
    setFollowUpNotes('');
    setFollowUpOutcome('');
    setFollowUpNextDate('');
  };

  // Save template with branch_id
  const saveTemplateMutation = useMutation({
    mutationFn: async () => {
      if (!clinicId) throw new Error('No clinic');
      if (!selectedBranchId && !editingTemplate) throw new Error('Please select a branch first');
      const templateId = editingTemplate?.id;

      const payload = {
        clinic_id: clinicId,
        template_name: templateName,
        description: templateDescription || null,
        fields: fields as unknown as Json,
        interested_services_options: interestedServices ? interestedServices.split(',').map(s => s.trim()).filter(Boolean) : null,
        is_active: true,
        ...((!editingTemplate && selectedBranchId) ? { branch_id: selectedBranchId } : {}),
      };

      if (templateId) {
        const qrUrl = `${PUBLISHED_URL}/enquiry/${templateId}`;
        const qrDataUrl = await QRCode.toDataURL(qrUrl, { width: 300, margin: 2 });
        const { error } = await supabase
          .from('enquiry_form_templates')
          .update({ ...payload, qr_code_url: qrDataUrl })
          .eq('id', templateId);
        if (error) throw error;
      } else {
        const { data, error } = await supabase
          .from('enquiry_form_templates')
          .insert(payload)
          .select()
          .single();
        if (error) throw error;
        const qrUrl = `${PUBLISHED_URL}/enquiry/${data.id}`;
        const qrDataUrl = await QRCode.toDataURL(qrUrl, { width: 300, margin: 2 });
        await supabase
          .from('enquiry_form_templates')
          .update({ qr_code_url: qrDataUrl })
          .eq('id', data.id);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['enquiry-templates'] });
      toast.success(editingTemplate ? 'Template updated' : 'Template created');
      closeTemplateDialog();
    },
    onError: (err: any) => toast.error(err.message),
  });

  // Toggle template active
  const toggleActiveMutation = useMutation({
    mutationFn: async ({ id, isActive }: { id: string; isActive: boolean }) => {
      const { error } = await supabase
        .from('enquiry_form_templates')
        .update({ is_active: !isActive })
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['enquiry-templates'] });
      toast.success('Template status updated');
    },
  });

  // Toggle branch registration enabled
  const toggleBranchRegistrationMutation = useMutation({
    mutationFn: async ({ branchId, currentSettings }: { branchId: string; currentSettings: any }) => {
      const settings = currentSettings || {};
      const isEnabled = settings.registration_enabled !== false;
      const { error } = await supabase
        .from('clinic_branches')
        .update({ settings: { ...settings, registration_enabled: !isEnabled } } as any)
        .eq('id', branchId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['clinic-branches-settings'] });
      toast.success('Registration status updated');
    },
  });

  // Delete template
  const deleteTemplateMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('enquiry_form_templates')
        .delete()
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['enquiry-templates'] });
      toast.success('Template deleted');
    },
  });

  // Update enquiry status
  const updateEnquiryStatusMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const { error } = await supabase
        .from('patient_enquiries')
        .update({ status })
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['patient-enquiries'] });
      toast.success('Status updated');
    },
  });

  const openCreateTemplate = () => {
    if (!selectedBranchId) {
      toast.error('Please select a specific branch before creating a template');
      return;
    }
    setEditingTemplate(null);
    setTemplateName('');
    setTemplateDescription('');
    setFields(DEFAULT_FIELDS);
    setInterestedServices('');
    setTemplateDialogOpen(true);
  };

  const openEditTemplate = (template: any) => {
    setEditingTemplate(template);
    setTemplateName(template.template_name);
    setTemplateDescription(template.description || '');
    const rawFields = Array.isArray(template.fields) ? template.fields as TemplateField[] : DEFAULT_FIELDS;
    const existingKeys = new Set(rawFields.map(f => f.key));
    const missingDefaults = DEFAULT_FIELDS.filter(f => !existingKeys.has(f.key));
    const parsedFields = [...rawFields, ...missingDefaults];
    setFields(parsedFields);
    setInterestedServices(template.interested_services_options?.join(', ') || '');
    setTemplateDialogOpen(true);
  };

  const closeTemplateDialog = () => {
    setTemplateDialogOpen(false);
    setEditingTemplate(null);
  };

  const toggleFieldEnabled = (key: string) => {
    setFields(prev => prev.map(f => f.key === key ? { ...f, enabled: !f.enabled, required: !f.enabled ? f.required : false } : f));
  };

  const toggleFieldRequired = (key: string) => {
    setFields(prev => prev.map(f => f.key === key ? { ...f, required: !f.required } : f));
  };

  const showEnquiryQrCode = async (template: any) => {
    const enquiryUrl = `${PUBLISHED_URL}/enquiry/${template.id}`;
    const enquiryDataUrl = template.qr_code_url || await QRCode.toDataURL(enquiryUrl, { width: 300, margin: 2 });
    setQrDataUrl(enquiryDataUrl);
    setQrTemplateName(template.template_name);
    setQrTemplateId(template.id);
    setQrBranchName(template.clinic_branches?.branch_name || '');
    setQrDialogOpen(true);
  };

  const showRegQrCode = async (branch: any) => {
    const regUrl = `${PUBLISHED_URL}/register/${branch.id}`;
    const regDataUrl = branchRegQrUrls[branch.id] || await QRCode.toDataURL(regUrl, { width: 300, margin: 2 });
    setRegQrDataUrl(regDataUrl);
    setRegQrBranchName(branch.branch_name);
    setRegQrBranchId(branch.id);
    setRegQrDialogOpen(true);
  };

  const printQrCode = async (type: 'enquiry' | 'registration') => {
    const imgSrc = type === 'registration' ? regQrDataUrl : qrDataUrl;
    if (!imgSrc) return;
    const label = type === 'registration' ? 'Patient Registration' : 'Enquiry Form';
    const formTitle = type === 'registration' ? `${regQrBranchName} — ${label}` : `${qrTemplateName} — ${label}`;
    const branchLabel = type === 'registration' ? regQrBranchName : qrBranchName;
    const clinicName = clinic?.clinic_name || 'Clinic';
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      toast.error('Pop-up blocked. Please allow pop-ups to print QR codes.');
      return;
    }
    const html = `<!DOCTYPE html>
<html><head><meta charset="UTF-8"><title>${formTitle}</title>
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body { font-family: Inter, system-ui, -apple-system, sans-serif; display: flex; justify-content: center; align-items: center; min-height: 100vh; background: #fff; }
  .card { text-align: center; padding: 48px 40px; max-width: 400px; }
  .clinic-name { font-size: 22px; font-weight: 700; color: #171717; margin-bottom: 8px; }
  .branch-name { font-size: 14px; color: #6b7280; margin-bottom: 4px; }
  .form-name { font-size: 16px; font-weight: 600; color: #171717; margin-bottom: 24px; }
  .qr-img { width: 280px; height: 280px; margin: 0 auto 28px; }
  .powered { font-size: 11px; color: #9ca3af; margin-bottom: 6px; }
  .logo { height: 28px; opacity: 0.7; }
  @media print { body { margin: 0; } @page { size: A5; margin: 1cm; } }
</style></head><body>
<div class="card">
  <div class="clinic-name">${clinicName}</div>
  ${branchLabel ? `<div class="branch-name">${branchLabel}</div>` : ''}
  <div class="form-name">${label}</div>
  <img class="qr-img" src="${imgSrc}" alt="QR Code" />
  <div class="powered">Powered by</div>
  <img class="logo" src="${MEDIKNO_LOGO}" alt="Medikno" />
</div>
</body></html>`;
    printWindow.document.open();
    printWindow.document.write(html);
    printWindow.document.close();
    printWindow.onload = () => { setTimeout(() => { printWindow.focus(); printWindow.print(); }, 300); };
    printWindow.onafterprint = () => { printWindow.close(); };
  };

  const filteredEnquiries = enquiries.filter((e: any) => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return (
      e.full_name?.toLowerCase().includes(q) ||
      e.phone?.toLowerCase().includes(q) ||
      e.email?.toLowerCase().includes(q)
    );
  });

  const {
    paginatedData: paginatedEnquiries,
    currentPage: enquiryPage,
    pageSize: enquiryPageSize,
    totalItems: enquiryTotalItems,
    setCurrentPage: setEnquiryPage,
    setPageSize: setEnquiryPageSize,
  } = useTablePagination(filteredEnquiries);

  const getStatusBadgeVariant = (status: string) => {
    switch (status) {
      case 'new': return 'default';
      case 'contacted': return 'secondary';
      case 'converted': return 'outline';
      case 'closed': return 'destructive';
      default: return 'outline';
    }
  };

  const handleRegisterClick = (enquiry: any) => {
    if (!enquiry.full_name?.trim() || !enquiry.phone?.trim()) {
      toast.error('Name and phone are required to register a patient');
      return;
    }
    setRegisteringEnquiry(enquiry);
    setRegisterGender(enquiry.gender || '');
    setRegisterDob(enquiry.date_of_birth || '');
    if (!enquiry.gender || (requirePatientDob && !enquiry.date_of_birth)) {
      setRegisterDialogOpen(true);
    } else {
      executeRegister(enquiry, enquiry.gender, enquiry.date_of_birth);
    }
  };

  const executeRegister = async (enquiry: any, gender: string, dob: string) => {
    setRegistering(true);
    try {
      const { data: doctors } = await supabase
        .from('doctor_profiles')
        .select('user_id')
        .eq('clinic_id', clinicId!)
        .limit(1);
      const doctorId = doctors?.[0]?.user_id;
      if (!doctorId) throw new Error('No doctor found for this clinic');

      // kiosk-patient-register expects action_type + a nested patient_data object
      // using `birth_date` (not date_of_birth). The old flat payload was rejected
      // with a 400 before any patient was created.
      const { data: regResult, error: regError } = await supabase.functions.invoke('kiosk-patient-register', {
        body: {
          action_type: 'register_new',
          doctor_id: doctorId,
          branch_id: enquiry.branch_id || undefined,
          source: 'enquiry_conversion',
          patient_data: {
            full_name: enquiry.full_name,
            phone: enquiry.phone,
            email: enquiry.email || undefined,
            gender: gender || undefined,
            birth_date: dob || undefined,
          },
        },
      });
      if (regError) {
        // Surface the function's real validation message instead of "non-2xx status".
        let detail = (regResult as any)?.error as string | undefined;
        try {
          const ctx = (regError as any)?.context;
          if (!detail && ctx?.json) detail = (await ctx.json())?.error;
        } catch { /* body already consumed or not JSON */ }
        throw new Error(detail || regError.message || 'Registration failed');
      }
      if ((regResult as any)?.error) throw new Error((regResult as any).error);

      const patientId = regResult?.patient_id || regResult?.user_id || regResult?.patient?.id;

      await supabase
        .from('patient_enquiries')
        .update({ status: 'converted', converted_patient_id: patientId })
        .eq('id', enquiry.id);

      queryClient.invalidateQueries({ queryKey: ['patient-enquiries'] });
      toast.success(`${enquiry.full_name} registered successfully`);
      setRegisterDialogOpen(false);
      setRegisteringEnquiry(null);
    } catch (err: any) {
      toast.error(err.message || 'Registration failed');
    } finally {
      setRegistering(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="sr-only">Walk-In Enquiries</h1>
          <p className="text-muted-foreground">Manage enquiry form templates, view submissions, and generate QR codes</p>
        </div>
        <BranchSelect
          value={selectedBranchId}
          onChange={setSelectedBranchId}
        />
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="templates">Templates</TabsTrigger>
          <TabsTrigger value="enquiries">Enquiries ({enquiries.length})</TabsTrigger>
          <TabsTrigger value="qr-codes">QR Codes</TabsTrigger>
        </TabsList>

        {/* TEMPLATES TAB */}
        <TabsContent value="templates" className="space-y-4">
          <div className="flex justify-between items-center">
            {!selectedBranchId && (
              <p className="text-sm text-muted-foreground flex items-center gap-1">
                <AlertCircle className="h-4 w-4" />
                Select a branch to create templates
              </p>
            )}
            <div className="ml-auto">
              <Button onClick={openCreateTemplate} disabled={!selectedBranchId}>
                <Plus className="h-4 w-4 mr-2" /> Create Template
              </Button>
            </div>
          </div>

          {templatesLoading ? (
            <p className="text-muted-foreground text-center py-8">Loading templates...</p>
          ) : templates.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center py-12">
                <ClipboardList className="h-12 w-12 text-muted-foreground mb-4" />
                <p className="text-muted-foreground">No templates yet. {selectedBranchId ? 'Create one to get started.' : 'Select a branch to view or create templates.'}</p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {templates.map((t: any) => {
                const fieldCount = Array.isArray(t.fields) ? (t.fields as TemplateField[]).filter(f => f.enabled).length : 0;
                const branchName = t.clinic_branches?.branch_name;
                return (
                  <Card key={t.id}>
                    <CardHeader className="pb-3">
                      <div className="flex items-start justify-between">
                        <div>
                          <CardTitle className="text-base">{t.template_name}</CardTitle>
                          {t.description && <CardDescription className="mt-1">{t.description}</CardDescription>}
                        </div>
                        <Badge variant={t.is_active ? 'default' : 'secondary'}>
                          {t.is_active ? 'Active' : 'Inactive'}
                        </Badge>
                      </div>
                      {branchName && (
                        <Badge variant="outline" className="w-fit mt-2">
                          <MapPin className="h-3 w-3 mr-1" />
                          {branchName}
                        </Badge>
                      )}
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <p className="text-sm text-muted-foreground">{fieldCount} fields enabled</p>
                      {/* Enquiry Form Actions */}
                      <div className="flex items-center justify-between bg-muted/50 rounded-lg px-3 py-2">
                        <span className="text-sm font-medium">Enquiry Form</span>
                        <div className="flex gap-2">
                          <Button size="sm" variant="outline" onClick={() => openEditTemplate(t)}>
                            <Pencil className="h-3 w-3 mr-1" /> Edit
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => showEnquiryQrCode(t)}>
                            <QrCode className="h-3 w-3 mr-1" /> QR
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => toggleActiveMutation.mutate({ id: t.id, isActive: t.is_active })}
                          >
                            {t.is_active ? 'Deactivate' : 'Activate'}
                          </Button>
                        </div>
                      </div>

                      {/* Delete */}
                      <div className="flex justify-end">
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => deleteTemplateMutation.mutate(t.id)}
                        >
                          <Trash2 className="h-3 w-3 mr-1" /> Delete
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </TabsContent>

        {/* ENQUIRIES TAB */}
        <TabsContent value="enquiries" className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by name, phone, email..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
              />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-[160px]">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="new">New</SelectItem>
                <SelectItem value="contacted">Contacted</SelectItem>
                <SelectItem value="converted">Converted</SelectItem>
                <SelectItem value="closed">Closed</SelectItem>
              </SelectContent>
            </Select>
            <Select value={assignedFilter} onValueChange={setAssignedFilter}>
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="Assigned To" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Staff</SelectItem>
                <SelectItem value="unassigned">Unassigned</SelectItem>
                {branchStaff.map((s: any) => (
                  <SelectItem key={s.user_id} value={s.user_id}>{s.full_name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Phone</TableHead>
                    <TableHead>Branch</TableHead>
                    <TableHead>Source</TableHead>
                    <TableHead>Assigned To</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {enquiriesLoading ? (
                    <TableRow>
                      <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">Loading...</TableCell>
                    </TableRow>
                  ) : paginatedEnquiries.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">No enquiries found</TableCell>
                    </TableRow>
                  ) : (
                    paginatedEnquiries.map((e: any) => (
                      <TableRow key={e.id}>
                        <TableCell className="font-medium">{e.full_name}</TableCell>
                        <TableCell>{e.phone}</TableCell>
                        <TableCell>
                          {e.clinic_branches?.branch_name ? (
                            <Badge variant="outline" className="text-xs">
                              <MapPin className="h-3 w-3 mr-1" />
                              {e.clinic_branches.branch_name}
                            </Badge>
                          ) : '-'}
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-col gap-0.5">
                            <Badge variant="outline" className="capitalize w-fit">{e.source || 'walk-in'}</Badge>
                            {e.utm_source && (
                              <span className="text-[10px] text-muted-foreground">utm: {e.utm_source}</span>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <Select
                            value={e.assigned_to || 'none'}
                            onValueChange={(val) => assignEnquiryMutation.mutate({ enquiryId: e.id, staffId: val === 'none' ? null : val })}
                          >
                            <SelectTrigger className="w-[140px] h-8">
                              <SelectValue placeholder="Assign" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="none">Unassigned</SelectItem>
                              {branchStaff.map((s: any) => (
                                <SelectItem key={s.user_id} value={s.user_id}>{s.full_name}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </TableCell>
                        <TableCell>
                          <Badge variant={getStatusBadgeVariant(e.status)} className="capitalize">{e.status}</Badge>
                        </TableCell>
                        <TableCell className="text-sm">{format(new Date(e.created_at), 'dd MMM yyyy')}</TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1">
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-7 w-7"
                              onClick={() => { setDetailEnquiry(e); setDetailOpen(true); }}
                              title="View details"
                            >
                              <Eye className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-7 w-7"
                              onClick={() => {
                                setFollowUpEnquiry(e);
                                setFollowUpDialogOpen(true);
                              }}
                              title="Log follow-up"
                            >
                              <PhoneCall className="h-3.5 w-3.5" />
                            </Button>
                            <Select
                              value={e.status}
                              onValueChange={(val) => updateEnquiryStatusMutation.mutate({ id: e.id, status: val })}
                            >
                              <SelectTrigger className="w-[100px] h-7 text-xs">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="new">New</SelectItem>
                                <SelectItem value="contacted">Contacted</SelectItem>
                                <SelectItem value="converted">Converted</SelectItem>
                                <SelectItem value="closed">Closed</SelectItem>
                              </SelectContent>
                            </Select>
                            {e.status !== 'converted' && !e.converted_patient_id && (
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 text-xs"
                                onClick={() => handleRegisterClick(e)}
                              >
                                <UserPlus className="h-3 w-3 mr-1" /> Register
                              </Button>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
              <DataPagination
                currentPage={enquiryPage}
                totalItems={enquiryTotalItems}
                pageSize={enquiryPageSize}
                onPageChange={setEnquiryPage}
                onPageSizeChange={setEnquiryPageSize}
              />
            </CardContent>
          </Card>
        </TabsContent>

        {/* QR CODES TAB */}
        <TabsContent value="qr-codes" className="space-y-6">
          {/* Enquiry QR Codes */}
          <div>
            <h2 className="text-lg font-semibold mb-3">Enquiry QR Codes</h2>
            {templates.length === 0 ? (
              <Card>
                <CardContent className="flex flex-col items-center py-12">
                  <QrCode className="h-12 w-12 text-muted-foreground mb-4" />
                  <p className="text-muted-foreground">No enquiry templates found. Create a template first.</p>
                </CardContent>
              </Card>
            ) : (
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {templates.map((t: any) => (
                  <Card key={t.id} className={!t.is_active ? 'opacity-60' : ''}>
                    <CardHeader className="text-center pb-2">
                      <div className="flex items-center justify-center gap-2">
                        <CardTitle className="text-base">{t.template_name}</CardTitle>
                        <Badge variant={t.is_active ? 'default' : 'secondary'} className="text-[10px]">
                          {t.is_active ? 'Active' : 'Inactive'}
                        </Badge>
                      </div>
                      {t.clinic_branches?.branch_name && (
                        <Badge variant="outline" className="w-fit mx-auto mt-1">
                          <MapPin className="h-3 w-3 mr-1" />
                          {t.clinic_branches.branch_name}
                        </Badge>
                      )}
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <div className="text-center">
                        {t.qr_code_url ? (
                          <img src={t.qr_code_url} alt="Enquiry QR" className="w-40 h-40 mx-auto" />
                        ) : (
                          <div className="w-40 h-40 mx-auto bg-muted rounded flex items-center justify-center">
                            <QrCode className="h-8 w-8 text-muted-foreground" />
                          </div>
                        )}
                      </div>
                      <div className="flex gap-2 justify-center">
                        <Button size="sm" variant="outline" onClick={() => showEnquiryQrCode(t)}>
                          <Eye className="h-3 w-3 mr-1" /> View & Print
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => window.open(`/enquiry/${t.id}`, '_blank')}>
                          <ExternalLink className="h-3 w-3 mr-1" /> Preview
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </div>

          {/* Patient Registration QR Codes (branch-level) */}
          <div>
            <h2 className="text-lg font-semibold mb-3">Patient Registration</h2>
            <p className="text-sm text-muted-foreground mb-3">Registration QR codes are available for each branch. Patients can self-register by scanning.</p>
            {branchesWithSettings.length === 0 ? (
              <Card>
                <CardContent className="flex flex-col items-center py-12">
                  <UserPlus className="h-12 w-12 text-muted-foreground mb-4" />
                  <p className="text-muted-foreground">No active branches found.</p>
                </CardContent>
              </Card>
            ) : (
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {branchesWithSettings.map((branch: any) => {
                  const isEnabled = (branch.settings as any)?.registration_enabled !== false;
                  return (
                    <Card key={branch.id} className={!isEnabled ? 'opacity-60' : ''}>
                      <CardHeader className="text-center pb-2">
                        <div className="flex items-center justify-center gap-2">
                          <CardTitle className="text-base flex items-center gap-1.5">
                            <MapPin className="h-4 w-4" />
                            {branch.branch_name}
                          </CardTitle>
                        </div>
                        <div className="flex items-center justify-center gap-2 mt-2">
                          <span className="text-xs text-muted-foreground">Registration</span>
                          <Switch
                            checked={isEnabled}
                            onCheckedChange={() => toggleBranchRegistrationMutation.mutate({ branchId: branch.id, currentSettings: branch.settings })}
                          />
                          <Badge variant={isEnabled ? 'default' : 'secondary'} className="text-[10px]">
                            {isEnabled ? 'Active' : 'Inactive'}
                          </Badge>
                        </div>
                      </CardHeader>
                      <CardContent className="space-y-3">
                        <div className="text-center">
                          {branchRegQrUrls[branch.id] ? (
                            <img
                              src={branchRegQrUrls[branch.id]}
                              alt="Registration QR"
                              className={`w-40 h-40 mx-auto ${!isEnabled ? 'grayscale' : ''}`}
                            />
                          ) : (
                            <div className="w-40 h-40 mx-auto bg-muted rounded flex items-center justify-center">
                              <QrCode className="h-8 w-8 text-muted-foreground" />
                            </div>
                          )}
                        </div>
                        <div className="flex gap-2 justify-center">
                          <Button size="sm" variant="outline" onClick={() => showRegQrCode(branch)}>
                            <Eye className="h-3 w-3 mr-1" /> View & Print
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => window.open(`/register/${branch.id}`, '_blank')}>
                            <ExternalLink className="h-3 w-3 mr-1" /> Preview
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
          </div>
        </TabsContent>
      </Tabs>

      {/* TEMPLATE DIALOG */}
      <Dialog open={templateDialogOpen} onOpenChange={setTemplateDialogOpen}>
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingTemplate ? 'Edit Template' : 'Create Template'}</DialogTitle>
            <DialogDescription>Configure which fields patients will see on the enquiry form.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Template Name *</Label>
              <Input value={templateName} onChange={(e) => setTemplateName(e.target.value)} placeholder="e.g. General Enquiry" />
            </div>
            <div>
              <Label>Description</Label>
              <Textarea value={templateDescription} onChange={(e) => setTemplateDescription(e.target.value)} placeholder="Optional description" />
            </div>
            <div>
              <Label className="mb-2 block">Field Configuration</Label>
              <div className="space-y-3 border rounded-lg p-3">
                {fields.map((field) => (
                  <div key={field.key} className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <Switch checked={field.enabled} onCheckedChange={() => toggleFieldEnabled(field.key)} />
                      <span className={field.enabled ? 'text-foreground' : 'text-muted-foreground'}>{field.label}</span>
                    </div>
                    {field.enabled && (
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-muted-foreground">Required</span>
                        <Switch checked={field.required} onCheckedChange={() => toggleFieldRequired(field.key)} />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
            <div>
              <Label>Interested Services Options</Label>
              <Input
                value={interestedServices}
                onChange={(e) => setInterestedServices(e.target.value)}
                placeholder="e.g. Facial, Hair Treatment, Consultation"
              />
              <p className="text-xs text-muted-foreground mt-1">Comma-separated list of services</p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={closeTemplateDialog}>Cancel</Button>
            <Button
              onClick={() => saveTemplateMutation.mutate()}
              disabled={!templateName.trim() || saveTemplateMutation.isPending}
            >
              {saveTemplateMutation.isPending ? 'Saving...' : editingTemplate ? 'Update' : 'Create'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ENQUIRY QR CODE DIALOG */}
      <Dialog open={qrDialogOpen} onOpenChange={setQrDialogOpen}>
        <DialogContent className="max-w-md text-center">
          <DialogHeader>
            <DialogTitle>{clinic?.clinic_name || 'Clinic'}</DialogTitle>
            <DialogDescription>
              {qrBranchName && <span className="block font-medium text-foreground mb-1">{qrBranchName}</span>}
              {qrTemplateName} — Enquiry Form
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 mt-2">
            {qrDataUrl && <img src={qrDataUrl} alt="Enquiry QR Code" className="w-64 h-64 mx-auto" />}
            <p className="text-xs text-muted-foreground break-all">{PUBLISHED_URL}/enquiry/{qrTemplateId}</p>
            <Button onClick={() => printQrCode('enquiry')}>
              <Printer className="h-4 w-4 mr-2" /> Print QR
            </Button>
          </div>
          <div className="flex flex-col items-center gap-1 pt-2 border-t">
            <span className="text-[11px] text-muted-foreground">Powered by</span>
            <img src={MEDIKNO_LOGO} alt="Medikno" className="h-7 opacity-70" />
          </div>
        </DialogContent>
      </Dialog>

      {/* REGISTRATION QR CODE DIALOG (branch-level) */}
      <Dialog open={regQrDialogOpen} onOpenChange={setRegQrDialogOpen}>
        <DialogContent className="max-w-md text-center">
          <DialogHeader>
            <DialogTitle>{clinic?.clinic_name || 'Clinic'}</DialogTitle>
            <DialogDescription>
              <span className="block font-medium text-foreground mb-1">{regQrBranchName}</span>
              Patient Registration
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 mt-2">
            {regQrDataUrl && <img src={regQrDataUrl} alt="Registration QR Code" className="w-64 h-64 mx-auto" />}
            <p className="text-xs text-muted-foreground break-all">{PUBLISHED_URL}/register/{regQrBranchId}</p>
            <Button onClick={() => printQrCode('registration')}>
              <Printer className="h-4 w-4 mr-2" /> Print QR
            </Button>
          </div>
          <div className="flex flex-col items-center gap-1 pt-2 border-t">
            <span className="text-[11px] text-muted-foreground">Powered by</span>
            <img src={MEDIKNO_LOGO} alt="Medikno" className="h-7 opacity-70" />
          </div>
        </DialogContent>
      </Dialog>

      {/* REGISTER PATIENT DIALOG */}
      <Dialog open={registerDialogOpen} onOpenChange={setRegisterDialogOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Complete Patient Details</DialogTitle>
            <DialogDescription>Please fill in the missing information to register this patient.</DialogDescription>
          </DialogHeader>
          {registeringEnquiry && (
            <div className="space-y-4">
              <div>
                <Label className="text-muted-foreground text-xs">Name</Label>
                <p className="font-medium">{registeringEnquiry.full_name}</p>
              </div>
              <div>
                <Label className="text-muted-foreground text-xs">Phone</Label>
                <p className="font-medium">{registeringEnquiry.phone}</p>
              </div>
              {!registeringEnquiry.gender && (
                <div>
                  <Label>Gender <span className="text-destructive">*</span></Label>
                  <Select value={registerGender} onValueChange={setRegisterGender}>
                    <SelectTrigger><SelectValue placeholder="Select gender" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="male">Male</SelectItem>
                      <SelectItem value="female">Female</SelectItem>
                      <SelectItem value="other">Other</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}
              {!registeringEnquiry.date_of_birth && (
                <div>
                  <Label>Date of Birth {requirePatientDob ? '*' : '(Optional)'}</Label>
                  <Input type="date" value={registerDob} onChange={(e) => setRegisterDob(e.target.value)} />
                </div>
              )}
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setRegisterDialogOpen(false)}>Cancel</Button>
            <Button
              onClick={() => {
                if (!registerGender && !registeringEnquiry?.gender) {
                  toast.error('Gender is required');
                  return;
                }
                if (requirePatientDob && !registerDob && !registeringEnquiry?.date_of_birth) {
                  toast.error('Date of birth is required');
                  return;
                }
                executeRegister(
                  registeringEnquiry,
                  registeringEnquiry?.gender || registerGender,
                  registeringEnquiry?.date_of_birth || registerDob
                );
              }}
              disabled={registering}
            >
              {registering ? 'Registering...' : 'Register Patient'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ENQUIRY DETAIL DIALOG */}
      <EnquiryDetailDialog
        enquiry={detailEnquiry}
        open={detailOpen}
        onOpenChange={setDetailOpen}
      />

      {/* FOLLOW-UP LOG DIALOG */}
      <Dialog open={followUpDialogOpen} onOpenChange={(open) => { setFollowUpDialogOpen(open); if (!open) resetFollowUpForm(); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Log Follow-Up</DialogTitle>
            <DialogDescription>
              {followUpEnquiry && `Record interaction with ${followUpEnquiry.full_name}`}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Contact Method</Label>
              <Select value={followUpType} onValueChange={setFollowUpType}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="call">Phone Call</SelectItem>
                  <SelectItem value="whatsapp">WhatsApp</SelectItem>
                  <SelectItem value="email">Email</SelectItem>
                  <SelectItem value="sms">SMS</SelectItem>
                  <SelectItem value="in_person">In Person</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Notes <span className="text-destructive">*</span></Label>
              <Textarea
                value={followUpNotes}
                onChange={(e) => setFollowUpNotes(e.target.value)}
                placeholder="What was discussed..."
                rows={3}
              />
            </div>
            <div>
              <Label>Outcome</Label>
              <Select value={followUpOutcome} onValueChange={setFollowUpOutcome}>
                <SelectTrigger><SelectValue placeholder="Select outcome" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="interested">Interested</SelectItem>
                  <SelectItem value="not_interested">Not Interested</SelectItem>
                  <SelectItem value="callback">Callback Requested</SelectItem>
                  <SelectItem value="no_answer">No Answer</SelectItem>
                  <SelectItem value="converted">Converted</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Next Follow-Up Date</Label>
              <Input type="date" value={followUpNextDate} onChange={(e) => setFollowUpNextDate(e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setFollowUpDialogOpen(false); resetFollowUpForm(); }}>Cancel</Button>
            <Button onClick={submitFollowUp} disabled={submittingFollowUp}>
              {submittingFollowUp ? 'Saving...' : 'Log Follow-Up'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
