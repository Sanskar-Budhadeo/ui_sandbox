import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useDoctorAuth } from '@/doctor/hooks/useDoctorAuth';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ExportDataButton } from '@/shared/components/tables';
import { EnquiryDetailDialog } from '@/components/shared/EnquiryDetailDialog';
import { Search, ClipboardList, MapPin, Eye, UserPlus } from 'lucide-react';
import { format } from 'date-fns';
import { toast } from 'sonner';
import { usePatientDobRequirement } from '@/hooks/usePatientDobRequirement';

export default function DoctorEnquiries() {
  const { doctorProfile, loading: authLoading } = useDoctorAuth();
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Detail dialog state
  const [selectedEnquiry, setSelectedEnquiry] = useState<any>(null);
  const [detailOpen, setDetailOpen] = useState(false);

  // Register state
  const [registerDialogOpen, setRegisterDialogOpen] = useState(false);
  const [registeringEnquiry, setRegisteringEnquiry] = useState<any>(null);
  const [registerGender, setRegisterGender] = useState('');
  const [registerDob, setRegisterDob] = useState('');
  const [registering, setRegistering] = useState(false);

  const clinicId = doctorProfile?.clinic_id;
  const { requirePatientDob } = usePatientDobRequirement(clinicId);
  const doctorId = doctorProfile?.user_id;

  const { data: enquiries = [], isLoading } = useQuery({
    queryKey: ['doctor-enquiries', clinicId, statusFilter],
    queryFn: async () => {
      if (!clinicId) return [];
      let query = supabase
        .from('patient_enquiries')
        .select('*, clinic_branches(branch_name), enquiry_form_templates(template_name)')
        .eq('clinic_id', clinicId)
        .order('created_at', { ascending: false });
      if (statusFilter !== 'all') {
        query = query.eq('status', statusFilter);
      }
      const { data, error } = await query;
      if (error) throw error;
      return data;
    },
    enabled: !!clinicId,
  });

  const filteredEnquiries = enquiries.filter((e: any) => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return (
      e.full_name?.toLowerCase().includes(q) ||
      e.phone?.toLowerCase().includes(q) ||
      e.email?.toLowerCase().includes(q)
    );
  });

  const getStatusBadgeVariant = (status: string) => {
    switch (status) {
      case 'new': return 'default';
      case 'contacted': return 'secondary';
      case 'converted': return 'outline';
      case 'closed': return 'destructive';
      default: return 'outline';
    }
  };

  const handleViewClick = (enquiry: any) => {
    setSelectedEnquiry(enquiry);
    setDetailOpen(true);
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
      const { data: regResult, error: regError } = await supabase.functions.invoke('kiosk-patient-register', {
        body: {
          doctor_id: doctorId,
          patient_data: {
            full_name: enquiry.full_name,
            phone: enquiry.phone,
            email: enquiry.email || undefined,
            gender: gender || undefined,
            birth_date: dob || undefined,
          },
          action_type: 'register_new',
          branch_id: enquiry.branch_id || undefined,
          source: 'enquiry_conversion',
        },
      });
      if (regError) throw regError;

      const patientId = regResult?.patient_id || regResult?.user_id || regResult?.patient?.id;

      await supabase
        .from('patient_enquiries')
        .update({ status: 'converted', converted_patient_id: patientId })
        .eq('id', enquiry.id);

      queryClient.invalidateQueries({ queryKey: ['doctor-enquiries'] });
      toast.success(`${enquiry.full_name} registered successfully`);
      setRegisterDialogOpen(false);
      setRegisteringEnquiry(null);
    } catch (err: any) {
      toast.error(err.message || 'Registration failed');
    } finally {
      setRegistering(false);
    }
  };

  const exportColumns = [
    { key: 'full_name' as const, label: 'Name' },
    { key: 'phone' as const, label: 'Phone' },
    { key: 'email' as const, label: 'Email' },
    { key: 'branch_name' as const, label: 'Branch' },
    { key: 'purpose' as const, label: 'Purpose' },
    { key: 'source' as const, label: 'Source' },
    { key: 'status' as const, label: 'Status' },
    { key: 'created_at' as const, label: 'Date' },
  ];

  const exportData = filteredEnquiries.map((e: any) => ({
    full_name: e.full_name || '',
    phone: e.phone || '',
    email: e.email || '',
    branch_name: e.clinic_branches?.branch_name || '',
    purpose: e.purpose || '',
    source: e.source || 'walk-in',
    status: e.status || '',
    created_at: e.created_at ? format(new Date(e.created_at), 'dd MMM yyyy') : '',
  }));

  if (authLoading) {
    return <div className="flex items-center justify-center py-12 text-muted-foreground">Loading...</div>;
  }

  const totalCount = enquiries.length;
  const newCount = enquiries.filter((e: any) => (e.status || 'new') === 'new').length;
  const contactedCount = enquiries.filter((e: any) => e.status === 'contacted').length;
  const convertedCount = enquiries.filter((e: any) => e.status === 'converted').length;
  const closedCount = enquiries.filter((e: any) => e.status === 'closed').length;
  const hasActiveFilter = Boolean(searchQuery.trim() || statusFilter !== 'all');

  return (
    <div className="min-h-full bg-white space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-neutral-950">Patient Enquiries</h1>
          <p className="text-sm text-neutral-500 mt-0.5">View all patient enquiries for your clinic</p>
        </div>
        <div className="shrink-0">
          <ExportDataButton
            data={exportData}
            filename={`enquiries-${format(new Date(), 'yyyy-MM-dd')}`}
            columns={exportColumns}
          />
        </div>
      </div>

      {/* Compact Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-5 divide-y sm:divide-y-0 sm:divide-x divide-neutral-200 rounded-xl border border-neutral-200 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.03)] overflow-hidden">
        {[
          { label: 'Total', value: totalCount, filter: 'all' },
          { label: 'New', value: newCount, filter: 'new' },
          { label: 'Contacted', value: contactedCount, filter: 'contacted' },
          { label: 'Converted', value: convertedCount, filter: 'converted' },
          { label: 'Closed', value: closedCount, filter: 'closed' },
        ].map((item) => (
          <button
            key={item.label}
            type="button"
            onClick={() => setStatusFilter(item.filter)}
            className={`px-4 py-3 text-left transition-colors ${
              statusFilter === item.filter ? 'bg-[#FAF8F4]' : 'bg-white hover:bg-[#FAF8F4]/50'
            }`}
          >
            <div className="text-[11px] font-medium uppercase tracking-wider text-neutral-500">{item.label}</div>
            <div className="text-lg font-bold text-neutral-950 leading-none mt-1 tabular-nums">{item.value}</div>
          </button>
        ))}
      </div>

      {/* Enquiries Workspace */}
      <Card className="rounded-xl border border-neutral-200 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.03)] overflow-hidden">
        {/* Clean Filter Toolbar */}
        <div className="p-3.5 border-b border-neutral-200 bg-[#FAF8F4]/60 flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400 pointer-events-none" />
            <Input
              placeholder="Search by name, phone, email..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 h-9 rounded-lg border-neutral-200 bg-white focus-visible:ring-neutral-950 text-sm"
            />
          </div>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-full sm:w-[160px] h-9 rounded-lg border-neutral-200 bg-white text-xs sm:text-sm">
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
        </div>

        <CardContent className="p-0">
          {isLoading ? (
            <div className="text-center py-10 text-sm text-neutral-500">Loading...</div>
          ) : filteredEnquiries.length === 0 ? (
            <div className="p-6">
              <div className="rounded-lg border border-dashed border-neutral-200 bg-[#FAF8F4]/60 px-6 py-8 text-center">
                <div className="max-w-md mx-auto space-y-2.5">
                  <div className="h-10 w-10 rounded-xl bg-white border border-neutral-200 mx-auto flex items-center justify-center">
                    <ClipboardList className="h-5 w-5 text-neutral-700" />
                  </div>
                  <h3 className="text-sm font-semibold text-neutral-950">
                    {hasActiveFilter ? 'No matching enquiries' : 'No enquiries yet'}
                  </h3>
                  <p className="text-xs text-neutral-500 leading-relaxed">
                    {hasActiveFilter
                      ? 'No enquiries match your current search or status filter.'
                      : 'Patient enquiries from walk-ins, website forms, and campaigns will appear here.'}
                  </p>
                  {hasActiveFilter && (
                    <div className="pt-1">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setSearchQuery('');
                          setStatusFilter('all');
                        }}
                        className="h-8 px-3 rounded-lg border-neutral-200 bg-white text-neutral-800 hover:bg-neutral-950 hover:text-white text-xs"
                      >
                        Clear Filters
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader className="bg-[#FAF8F4] border-b border-neutral-200">
                  <TableRow className="hover:bg-transparent border-neutral-200">
                    <TableHead className="text-xs font-semibold uppercase tracking-wider text-neutral-600">Name</TableHead>
                    <TableHead className="text-xs font-semibold uppercase tracking-wider text-neutral-600">Phone</TableHead>
                    <TableHead className="text-xs font-semibold uppercase tracking-wider text-neutral-600">Email</TableHead>
                    <TableHead className="text-xs font-semibold uppercase tracking-wider text-neutral-600">Branch</TableHead>
                    <TableHead className="text-xs font-semibold uppercase tracking-wider text-neutral-600">Purpose</TableHead>
                    <TableHead className="text-xs font-semibold uppercase tracking-wider text-neutral-600">Source</TableHead>
                    <TableHead className="text-xs font-semibold uppercase tracking-wider text-neutral-600">Status</TableHead>
                    <TableHead className="text-xs font-semibold uppercase tracking-wider text-neutral-600">Date</TableHead>
                    <TableHead className="text-xs font-semibold uppercase tracking-wider text-neutral-600">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                {filteredEnquiries.map((e: any) => (
                  <TableRow key={e.id}>
                    <TableCell className="font-medium">{e.full_name}</TableCell>
                    <TableCell>{e.phone}</TableCell>
                    <TableCell>{e.email || '-'}</TableCell>
                    <TableCell>
                      {e.clinic_branches?.branch_name ? (
                        <Badge variant="outline" className="text-xs">
                          <MapPin className="h-3 w-3 mr-1" />
                          {e.clinic_branches.branch_name}
                        </Badge>
                      ) : '-'}
                    </TableCell>
                    <TableCell>{e.purpose || '-'}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className="capitalize">{e.source || 'walk-in'}</Badge>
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
                          className="h-8 w-8"
                          onClick={() => handleViewClick(e)}
                          title="View details"
                        >
                          <Eye className="h-4 w-4" />
                        </Button>
                        {e.status !== 'converted' && !e.converted_patient_id && (
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-8 w-8"
                            onClick={() => handleRegisterClick(e)}
                            title="Register patient"
                          >
                            <UserPlus className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          )}
        </CardContent>
      </Card>

      {/* Detail Dialog */}
      <EnquiryDetailDialog
        enquiry={selectedEnquiry}
        open={detailOpen}
        onOpenChange={setDetailOpen}
      />

      {/* Register Gender/DOB Prompt Dialog */}
      <Dialog open={registerDialogOpen} onOpenChange={setRegisterDialogOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Complete Patient Details</DialogTitle>
            <DialogDescription>
              Patient details — {registeringEnquiry?.full_name}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            {!registeringEnquiry?.gender && (
              <div className="space-y-2">
                <Label>Gender</Label>
                <Select value={registerGender} onValueChange={setRegisterGender}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select gender" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="male">Male</SelectItem>
                    <SelectItem value="female">Female</SelectItem>
                    <SelectItem value="other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}
            {!registeringEnquiry?.date_of_birth && (
              <div className="space-y-2">
                <Label>Date of Birth {requirePatientDob ? '*' : '(Optional)'}</Label>
                <Input
                  type="date"
                  value={registerDob}
                  onChange={(e) => setRegisterDob(e.target.value)}
                />
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRegisterDialogOpen(false)}>Cancel</Button>
            <Button
              onClick={() => {
                if (!registerGender && !registeringEnquiry?.gender) {
                  toast.error('Please select a gender');
                  return;
                }
                if (requirePatientDob && !registerDob && !registeringEnquiry?.date_of_birth) {
                  toast.error('Please enter date of birth');
                  return;
                }
                executeRegister(
                  registeringEnquiry,
                  registerGender || registeringEnquiry?.gender,
                  registerDob || registeringEnquiry?.date_of_birth
                );
              }}
              disabled={registering}
            >
              {registering ? 'Registering...' : 'Register Patient'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
