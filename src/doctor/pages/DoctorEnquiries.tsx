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

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="sr-only">Walk-In Enquiries</h1>
          <p className="text-muted-foreground">View all patient enquiries for your clinic</p>
        </div>
        <ExportDataButton
          data={exportData}
          filename={`enquiries-${format(new Date(), 'yyyy-MM-dd')}`}
          columns={exportColumns}
        />
      </div>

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
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Phone</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Branch</TableHead>
                <TableHead>Purpose</TableHead>
                <TableHead>Source</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={9} className="text-center py-8 text-muted-foreground">Loading...</TableCell>
                </TableRow>
              ) : filteredEnquiries.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={9} className="text-center py-8 text-muted-foreground">
                    <ClipboardList className="h-8 w-8 mx-auto mb-2 text-muted-foreground/50" />
                    No enquiries found
                  </TableCell>
                </TableRow>
              ) : (
                filteredEnquiries.map((e: any) => (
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
                ))
              )}
            </TableBody>
          </Table>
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
