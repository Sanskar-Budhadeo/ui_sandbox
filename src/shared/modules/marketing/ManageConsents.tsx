import { doctorClinicId, NO_CLINIC_ID } from '@/lib/doctorClinic';
import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { ArrowLeft, UserCheck, AlertCircle, Calendar, Mail, Check, X, CheckCircle, XCircle, FileText } from 'lucide-react';
import { PatientConsentApprovalDialog } from '@/components/patient/PatientConsentApprovalDialog';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { format, isAfter, addDays } from 'date-fns';
import { toast } from 'sonner';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useClinicDoctorIds } from '@/hooks/useClinicDoctorIds';
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@/components/ui/tabs';

export default function ManageConsents() {
  const navigate = useNavigate();
  const location = useLocation();
  const basePath = location.pathname.startsWith('/clinic-admin') ? '/clinic-admin' : '/doctor';
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState<'all' | 'active' | 'expiring' | 'expired'>('all');
  const [activeTab, setActiveTab] = useState<'consents' | 'available'>('consents');
  const [selectedConsent, setSelectedConsent] = useState<any>(null);
  const { doctorIds, clinicId } = useClinicDoctorIds();

  const { data: consents, isLoading } = useQuery({
    queryKey: ['marketing-consents', doctorIds],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('patient_marketing_consent')
        .select(`
          *,
          patient:profiles!patient_id (
            id,
            full_name,
            email
          ),
          doctor:profiles!doctor_id (
            id,
            full_name
          )
        `)
        .in('doctor_id', doctorIds)
        .order('created_at', { ascending: false });

      if (error) throw error;
      return data;
    },
    enabled: doctorIds.length > 0
  });

  // Get patients without consent
  const { data: patientsWithoutConsent, isLoading: loadingPatients } = useQuery({
    queryKey: ['patients-without-consent', doctorIds],
    queryFn: async () => {
      // Get all active patient relationships for these doctors
      const { data: relationships, error: relError } = await supabase
        .from('clinic_patient_relationships')
        .select(`
          patient:profiles!patient_id (
            id,
            full_name,
            email
          )
        `)
        .eq('clinic_id', clinicId || NO_CLINIC_ID)
        .eq('relationship_status', 'active');

      if (relError) throw relError;

      // Get patients who already have consent
      const { data: existingConsents, error: consentError } = await supabase
        .from('patient_marketing_consent')
        .select('patient_id')
        .in('doctor_id', doctorIds);

      if (consentError) throw consentError;

      const consentedPatientIds = new Set(existingConsents?.map(c => c.patient_id) || []);

      // Filter out patients who already have consent
      return relationships?.filter(r => 
        r.patient && !consentedPatientIds.has(r.patient.id)
      ).map(r => r.patient) || [];
    },
    enabled: doctorIds.length > 0
  });

  const requestConsentMutation = useMutation({
    mutationFn: async ({ patientId, expiryMonths, restrictions }: { patientId: string; expiryMonths: number; restrictions?: string }) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      const expiryDate = new Date();
      expiryDate.setMonth(expiryDate.getMonth() + expiryMonths);

      const { error } = await supabase
        .from('patient_marketing_consent')
        .insert({
          patient_id: patientId,
          doctor_id: user.id,
          consent_given: false,
          consent_type: 'social_media',
          consent_expiry_date: expiryDate.toISOString(),
          restrictions: restrictions || null
        });

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['marketing-consents'] });
      queryClient.invalidateQueries({ queryKey: ['patients-without-consent'] });
      toast.success('Consent request sent successfully');
    },
    onError: () => {
      toast.error('Failed to send consent request');
    }
  });

  const filteredConsents = consents?.filter(consent => {
    const matchesSearch = consent.patient.full_name?.toLowerCase().includes(search.toLowerCase()) ||
                         consent.patient.email?.toLowerCase().includes(search.toLowerCase());
    
    if (!matchesSearch) return false;

    if (filterStatus === 'all') return true;
    
    const now = new Date();
    const expiryDate = consent.consent_expiry_date ? new Date(consent.consent_expiry_date) : null;
    
    if (filterStatus === 'active') {
      return consent.consent_given && (!expiryDate || isAfter(expiryDate, addDays(now, 30)));
    }
    if (filterStatus === 'expiring') {
      return consent.consent_given && expiryDate && isAfter(expiryDate, now) && !isAfter(expiryDate, addDays(now, 30));
    }
    if (filterStatus === 'expired') {
      return !consent.consent_given || (expiryDate && !isAfter(expiryDate, now));
    }
    
    return true;
  });

  const getConsentStatus = (consent: any) => {
    if (!consent.consent_given) return { label: 'Pending', color: 'bg-yellow-500/10 text-yellow-700' };
    
    const now = new Date();
    const expiryDate = consent.consent_expiry_date ? new Date(consent.consent_expiry_date) : null;
    
    if (!expiryDate) return { label: 'Active', color: 'bg-green-500/10 text-green-700' };
    
    if (!isAfter(expiryDate, now)) return { label: 'Expired', color: 'bg-red-500/10 text-red-700' };
    
    if (!isAfter(expiryDate, addDays(now, 30))) return { label: 'Expiring Soon', color: 'bg-orange-500/10 text-orange-700' };
    
    return { label: 'Active', color: 'bg-green-500/10 text-green-700' };
  };

  return (
    <div className="space-y-6">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex items-center gap-4">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => navigate(`${basePath}/marketing`)}
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div className="flex-1">
            <h1 className="sr-only">Marketing Consent Management</h1>
            <p className="text-sm text-muted-foreground">
              Request and track patient consent for social media marketing
            </p>
          </div>
        </div>

        <Tabs value={activeTab} onValueChange={(v: any) => setActiveTab(v)}>
          <TabsList className="grid w-full max-w-md grid-cols-2">
            <TabsTrigger value="consents">
              <CheckCircle className="h-4 w-4 mr-2" />
              Active Consents ({consents?.length || 0})
            </TabsTrigger>
            <TabsTrigger value="available">
              <XCircle className="h-4 w-4 mr-2" />
              Need Consent ({patientsWithoutConsent?.length || 0})
            </TabsTrigger>
          </TabsList>

          {/* Active Consents Tab */}
          <TabsContent value="consents" className="space-y-4">
            <div className="flex gap-4">
              <Input
                placeholder="Search patients..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="max-w-sm"
              />
              <Select value={filterStatus} onValueChange={(v: any) => setFilterStatus(v)}>
                <SelectTrigger className="w-[180px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Consents</SelectItem>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="expiring">Expiring Soon</SelectItem>
                  <SelectItem value="expired">Expired</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {isLoading ? (
              <Card className="p-6">Loading consents...</Card>
            ) : !filteredConsents || filteredConsents.length === 0 ? (
              <Card className="p-6">
                <div className="text-center py-8">
                  <AlertCircle className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <h3 className="text-lg font-semibold mb-2">No Consent Records Found</h3>
                  <p className="text-sm text-muted-foreground mb-4">
                    Switch to "Need Consent" tab to request consent from your patients
                  </p>
                </div>
              </Card>
            ) : (
              <div className="grid gap-4">
                {filteredConsents.map((consent) => {
                  const status = getConsentStatus(consent);
                  return (
                    <Card key={consent.id} className="p-4">
                      <div className="flex items-start justify-between">
                        <div className="flex items-start gap-3">
                          <div className={`p-2 rounded-full ${consent.consent_given ? 'bg-primary/10' : 'bg-muted'}`}>
                            <UserCheck className={`h-5 w-5 ${consent.consent_given ? 'text-primary' : 'text-muted-foreground'}`} />
                          </div>
                          <div>
                            <h4 className="font-medium">{consent.patient.full_name || 'Unnamed Patient'}</h4>
                            <p className="text-sm text-muted-foreground">{consent.patient.email}</p>
                            <div className="mt-2 flex items-center gap-4 text-xs text-muted-foreground">
                              <span className={`px-2 py-1 rounded-full ${status.color}`}>
                                {status.label}
                              </span>
                              {consent.consent_date && (
                                <span className="flex items-center gap-1">
                                  <Check className="h-3 w-3" />
                                  Granted {format(new Date(consent.consent_date), 'MMM d, yyyy')}
                                </span>
                              )}
                              {consent.consent_expiry_date && (
                                <span className="flex items-center gap-1">
                                  <Calendar className="h-3 w-3" />
                                  Expires {format(new Date(consent.consent_expiry_date), 'MMM d, yyyy')}
                                </span>
                              )}
                            </div>
                            {consent.restrictions && (
                              <p className="mt-2 text-xs text-muted-foreground">
                                <strong>Restrictions:</strong> {consent.restrictions}
                              </p>
                             )}
                           </div>
                         </div>
                         {!consent.consent_given && (
                           <div className="mt-3 pt-3 border-t flex justify-end">
                             <Button
                               size="sm"
                               onClick={() => setSelectedConsent(consent)}
                             >
                               <FileText className="h-4 w-4 mr-2" />
                               Give Consent
                             </Button>
                           </div>
                         )}
                       </div>
                     </Card>
                   );
                 })}
               </div>
            )}
          </TabsContent>

          {/* Patients Without Consent Tab */}
          <TabsContent value="available" className="space-y-4">
            <Card className="p-4 bg-blue-500/5 border-blue-500/20">
              <h3 className="text-sm font-semibold mb-2">How to Request Consent</h3>
              <ol className="text-sm text-muted-foreground space-y-1">
                <li>1. Click "Request Consent" on any patient below</li>
                <li>2. Patient will receive notification to approve consent</li>
                <li>3. Once approved, they'll appear in "Active Consents" tab</li>
                <li>4. You can then create marketing posts using their photos</li>
              </ol>
            </Card>

            {loadingPatients ? (
              <Card className="p-6">Loading patients...</Card>
            ) : !patientsWithoutConsent || patientsWithoutConsent.length === 0 ? (
              <Card className="p-6">
                <div className="text-center py-8">
                  <CheckCircle className="h-12 w-12 text-green-600 mx-auto mb-4" />
                  <h3 className="text-lg font-semibold mb-2">All Patients Have Consent</h3>
                  <p className="text-sm text-muted-foreground">
                    All your active patients have marketing consent on file
                  </p>
                </div>
              </Card>
            ) : (
              <div className="grid gap-4">
                {patientsWithoutConsent.map((patient: any) => (
                  <Card key={patient.id} className="p-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="p-2 rounded-full bg-muted">
                          <UserCheck className="h-5 w-5 text-muted-foreground" />
                        </div>
                        <div>
                          <h4 className="font-medium">{patient.full_name || 'Unnamed Patient'}</h4>
                          <p className="text-sm text-muted-foreground">{patient.email}</p>
                        </div>
                      </div>
                      <RequestConsentDialog
                        patient={patient}
                        onSubmit={requestConsentMutation.mutate}
                      />
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>
        </Tabs>

        {/* Consent Approval Dialog */}
        {selectedConsent && (
          <PatientConsentApprovalDialog
            consent={selectedConsent}
            doctorName={selectedConsent.doctor?.full_name || 'Doctor'}
            patientName={selectedConsent.patient?.full_name || 'Patient'}
            onApprove={() => {
              setSelectedConsent(null);
              queryClient.invalidateQueries({ queryKey: ['marketing-consents'] });
            }}
            onDecline={() => {
              setSelectedConsent(null);
              queryClient.invalidateQueries({ queryKey: ['marketing-consents'] });
            }}
          />
        )}
      </div>
    </div>
  );
}

function RequestConsentDialog({ patient, onSubmit }: { patient: any; onSubmit: (data: { patientId: string; expiryMonths: number; restrictions?: string }) => void }) {
  const [open, setOpen] = useState(false);
  const [expiryMonths, setExpiryMonths] = useState('12');
  const [restrictions, setRestrictions] = useState('');

  const handleSubmit = () => {
    onSubmit({ 
      patientId: patient.id, 
      expiryMonths: parseInt(expiryMonths),
      restrictions: restrictions.trim() || undefined
    });
    setOpen(false);
    setRestrictions('');
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm">
          <Mail className="h-4 w-4 mr-2" />
          Request Consent
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Request Marketing Consent</DialogTitle>
          <DialogDescription>
            Send consent request to {patient.full_name || patient.email}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="p-3 bg-muted rounded text-sm">
            <p className="font-medium mb-1">{patient.full_name || 'Patient'}</p>
            <p className="text-muted-foreground text-xs">{patient.email}</p>
          </div>

          <div>
            <Label>Consent Duration</Label>
            <Select value={expiryMonths} onValueChange={setExpiryMonths}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="6">6 months</SelectItem>
                <SelectItem value="12">1 year</SelectItem>
                <SelectItem value="24">2 years</SelectItem>
                <SelectItem value="999">Indefinite</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label>Restrictions (Optional)</Label>
            <Textarea
              value={restrictions}
              onChange={(e) => setRestrictions(e.target.value)}
              placeholder="e.g., Face must be blurred, no identifying marks shown"
              rows={3}
              className="resize-none"
            />
            <p className="text-xs text-muted-foreground mt-1">
              Specify any special requirements or restrictions
            </p>
          </div>

          <div className="p-3 bg-blue-500/5 border border-blue-500/20 rounded text-xs space-y-1">
            <p className="font-medium">What happens next:</p>
            <p className="text-muted-foreground">1. Patient receives consent request notification</p>
            <p className="text-muted-foreground">2. They review and approve the consent</p>
            <p className="text-muted-foreground">3. Once approved, you can create marketing posts</p>
          </div>

          <Button onClick={handleSubmit} className="w-full">
            Send Consent Request
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

