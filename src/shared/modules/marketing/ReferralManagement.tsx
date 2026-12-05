import { doctorClinicId, NO_CLINIC_ID } from '@/lib/doctorClinic';
import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { 
  ArrowLeftRight, 
  ArrowDownLeft, 
  ArrowUpRight, 
  Plus, 
  Search,
  Calendar,
  User,
  Building2,
  CheckCircle2,
  Clock,
  XCircle
} from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useClinicDoctorIds } from '@/hooks/useClinicDoctorIds';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { useHeaderActionsSafe } from '@/hooks/useHeaderActionsSafe';

interface Referral {
  id: string;
  patient_id: string;
  referral_type: 'incoming' | 'outgoing' | 'internal';
  referral_source: string | null;
  referral_destination: string | null;
  referred_specialty: string | null;
  referral_reason: string | null;
  referral_notes: string | null;
  referral_date: string;
  status: string;
  priority: string;
  follow_up_date: string | null;
  outcome: string | null;
  patient?: { full_name: string; phone: string };
}

export default function ReferralManagement() {
  const { user } = useAuth();
  const { doctorIds, clinicId } = useClinicDoctorIds();
  const [referrals, setReferrals] = useState<Referral[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [patients, setPatients] = useState<Array<{ id: string; full_name: string }>>([]);

  // New referral form
  const [newReferral, setNewReferral] = useState<{
    patient_id: string;
    referral_type: 'incoming' | 'outgoing' | 'internal';
    referral_source: string;
    referral_destination: string;
    referred_specialty: string;
    referral_reason: string;
    referral_notes: string;
    priority: string;
    follow_up_date: string;
  }>({
    patient_id: '',
    referral_type: 'outgoing',
    referral_source: '',
    referral_destination: '',
    referred_specialty: '',
    referral_reason: '',
    referral_notes: '',
    priority: 'normal',
    follow_up_date: ''
  });

  const { setActions, clearActions } = useHeaderActionsSafe();

  useEffect(() => {
    setActions(
      <Button size="sm" onClick={() => setIsDialogOpen(true)}>
        <Plus className="h-4 w-4 mr-2" />
        New Referral
      </Button>
    );
    return () => clearActions();
  }, []);

  useEffect(() => {
    if (user && doctorIds.length > 0) {
      fetchReferrals();
      fetchPatients();
    }
  }, [user, doctorIds]);

  const fetchReferrals = async () => {
    try {
      const { data, error } = await supabase
        .from('referrals')
        .select(`
          *,
          patient:profiles!referrals_patient_id_fkey(full_name, phone)
        `)
        .in('doctor_id', doctorIds)
        .order('referral_date', { ascending: false });

      if (error) throw error;
      setReferrals((data || []) as unknown as Referral[]);
    } catch (error) {
      console.error('Error fetching referrals:', error);
      toast.error('Failed to load referrals');
    } finally {
      setLoading(false);
    }
  };

  const fetchPatients = async () => {
    try {
      const { data, error } = await supabase
        .from('clinic_patient_relationships')
        .select('patient:profiles!clinic_patient_relationships_patient_id_fkey(id, full_name)')
        .eq('clinic_id', clinicId || NO_CLINIC_ID);

      if (error) throw error;
      setPatients((data || []).map((d: any) => d.patient).filter(Boolean));
    } catch (error) {
      console.error('Error fetching patients:', error);
    }
  };

  const handleCreateReferral = async () => {
    if (!newReferral.patient_id || !newReferral.referral_type) {
      toast.error('Please select a patient and referral type');
      return;
    }

    try {
      const { error } = await supabase
        .from('referrals')
        .insert({
          doctor_id: user?.id,
          patient_id: newReferral.patient_id,
          referral_type: newReferral.referral_type,
          referral_source: newReferral.referral_source || null,
          referral_destination: newReferral.referral_destination || null,
          referred_specialty: newReferral.referred_specialty || null,
          referral_reason: newReferral.referral_reason || null,
          referral_notes: newReferral.referral_notes || null,
          priority: newReferral.priority,
          follow_up_date: newReferral.follow_up_date || null
        });

      if (error) throw error;

      toast.success('Referral created successfully');
      setIsDialogOpen(false);
      setNewReferral({
        patient_id: '',
        referral_type: 'outgoing',
        referral_source: '',
        referral_destination: '',
        referred_specialty: '',
        referral_reason: '',
        referral_notes: '',
        priority: 'normal',
        follow_up_date: ''
      });
      fetchReferrals();
    } catch (error) {
      console.error('Error creating referral:', error);
      toast.error('Failed to create referral');
    }
  };

  const updateReferralStatus = async (id: string, status: string) => {
    try {
      const { error } = await supabase
        .from('referrals')
        .update({ 
          status, 
          completed_at: status === 'completed' ? new Date().toISOString() : null 
        })
        .eq('id', id);

      if (error) throw error;
      toast.success('Referral status updated');
      fetchReferrals();
    } catch (error) {
      console.error('Error updating referral:', error);
      toast.error('Failed to update referral');
    }
  };

  const filteredReferrals = referrals.filter(r => {
    const matchesSearch = 
      r.patient?.full_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      r.referral_source?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      r.referral_destination?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesType = typeFilter === 'all' || r.referral_type === typeFilter;
    const matchesStatus = statusFilter === 'all' || r.status === statusFilter;
    return matchesSearch && matchesType && matchesStatus;
  });

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'incoming': return <ArrowDownLeft className="h-4 w-4 text-green-600" />;
      case 'outgoing': return <ArrowUpRight className="h-4 w-4 text-blue-600" />;
      case 'internal': return <ArrowLeftRight className="h-4 w-4 text-purple-600" />;
      default: return null;
    }
  };

  const getStatusBadge = (status: string) => {
    const styles: Record<string, string> = {
      pending: 'bg-amber-100 text-amber-700',
      accepted: 'bg-blue-100 text-blue-700',
      completed: 'bg-green-100 text-green-700',
      declined: 'bg-red-100 text-red-700',
      cancelled: 'bg-gray-100 text-gray-700'
    };
    return <Badge className={styles[status] || styles.pending}>{status}</Badge>;
  };

  const getPriorityBadge = (priority: string) => {
    const styles: Record<string, string> = {
      low: 'bg-gray-100 text-gray-600',
      normal: 'bg-blue-100 text-blue-600',
      high: 'bg-orange-100 text-orange-600',
      urgent: 'bg-red-100 text-red-600'
    };
    return <Badge variant="outline" className={styles[priority] || styles.normal}>{priority}</Badge>;
  };

  if (loading) {
    return (
      <div className="min-h-[350px] flex items-center justify-center py-12">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="w-full space-y-6">
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>Create New Referral</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label>Patient</Label>
                <Select
                  value={newReferral.patient_id}
                  onValueChange={(v) => setNewReferral({ ...newReferral, patient_id: v })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select patient" />
                  </SelectTrigger>
                  <SelectContent>
                    {patients.map((p) => (
                      <SelectItem key={p.id} value={p.id}>{p.full_name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label>Referral Type</Label>
                <Select
                  value={newReferral.referral_type}
                  onValueChange={(v: any) => setNewReferral({ ...newReferral, referral_type: v })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="incoming">Incoming (Referred to you)</SelectItem>
                    <SelectItem value="outgoing">Outgoing (You are referring)</SelectItem>
                    <SelectItem value="internal">Internal (Within clinic)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {newReferral.referral_type === 'incoming' && (
                <div>
                  <Label>Referred From</Label>
                  <Input
                    value={newReferral.referral_source}
                    onChange={(e) => setNewReferral({ ...newReferral, referral_source: e.target.value })}
                    placeholder="Doctor/Clinic name"
                  />
                </div>
              )}

              {newReferral.referral_type === 'outgoing' && (
                <div>
                  <Label>Referred To</Label>
                  <Input
                    value={newReferral.referral_destination}
                    onChange={(e) => setNewReferral({ ...newReferral, referral_destination: e.target.value })}
                    placeholder="Doctor/Clinic name"
                  />
                </div>
              )}

              <div>
                <Label>Specialty</Label>
                <Input
                  value={newReferral.referred_specialty}
                  onChange={(e) => setNewReferral({ ...newReferral, referred_specialty: e.target.value })}
                  placeholder="e.g., Dermatology, Cardiology"
                />
              </div>

              <div>
                <Label>Reason for Referral</Label>
                <Textarea
                  value={newReferral.referral_reason}
                  onChange={(e) => setNewReferral({ ...newReferral, referral_reason: e.target.value })}
                  placeholder="Clinical reason for the referral"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Priority</Label>
                  <Select
                    value={newReferral.priority}
                    onValueChange={(v) => setNewReferral({ ...newReferral, priority: v })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="low">Low</SelectItem>
                      <SelectItem value="normal">Normal</SelectItem>
                      <SelectItem value="high">High</SelectItem>
                      <SelectItem value="urgent">Urgent</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Follow-up Date</Label>
                  <Input
                    type="date"
                    value={newReferral.follow_up_date}
                    onChange={(e) => setNewReferral({ ...newReferral, follow_up_date: e.target.value })}
                  />
                </div>
              </div>

              <Button onClick={handleCreateReferral} className="w-full">
                Create Referral
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      {/* Filters */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-wrap gap-4">
            <div className="flex-1 min-w-[200px]">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search referrals..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>
            <Select value={typeFilter} onValueChange={setTypeFilter}>
              <SelectTrigger className="w-[150px]">
                <SelectValue placeholder="Type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Types</SelectItem>
                <SelectItem value="incoming">Incoming</SelectItem>
                <SelectItem value="outgoing">Outgoing</SelectItem>
                <SelectItem value="internal">Internal</SelectItem>
              </SelectContent>
            </Select>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-[150px]">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="accepted">Accepted</SelectItem>
                <SelectItem value="completed">Completed</SelectItem>
                <SelectItem value="declined">Declined</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-green-100 rounded-lg">
                <ArrowDownLeft className="h-5 w-5 text-green-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Incoming</p>
                <p className="text-2xl font-bold">{referrals.filter(r => r.referral_type === 'incoming').length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-blue-100 rounded-lg">
                <ArrowUpRight className="h-5 w-5 text-blue-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Outgoing</p>
                <p className="text-2xl font-bold">{referrals.filter(r => r.referral_type === 'outgoing').length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-amber-100 rounded-lg">
                <Clock className="h-5 w-5 text-amber-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Pending</p>
                <p className="text-2xl font-bold">{referrals.filter(r => r.status === 'pending').length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-green-100 rounded-lg">
                <CheckCircle2 className="h-5 w-5 text-green-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Completed</p>
                <p className="text-2xl font-bold">{referrals.filter(r => r.status === 'completed').length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Referrals List */}
      <Card>
        <CardHeader>
          <CardTitle>Referrals ({filteredReferrals.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {filteredReferrals.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              No referrals found
            </div>
          ) : (
            <div className="space-y-4">
              {filteredReferrals.map((referral) => (
                <div key={referral.id} className="border rounded-lg p-4 hover:bg-muted/50 transition-colors">
                  <div className="flex items-start justify-between">
                    <div className="flex items-start gap-3">
                      {getTypeIcon(referral.referral_type)}
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-medium">{referral.patient?.full_name || 'Unknown Patient'}</span>
                          {getStatusBadge(referral.status)}
                          {getPriorityBadge(referral.priority)}
                        </div>
                        <p className="text-sm text-muted-foreground mt-1">
                          {referral.referral_type === 'incoming' && referral.referral_source ? (
                            <>From: {referral.referral_source}</>
                          ) : referral.referral_type === 'outgoing' && referral.referral_destination ? (
                            <>To: {referral.referral_destination}</>
                          ) : referral.referral_type === 'internal' ? (
                            'Internal referral'
                          ) : null}
                        </p>
                        {referral.referred_specialty && (
                          <p className="text-sm text-muted-foreground">
                            Specialty: {referral.referred_specialty}
                          </p>
                        )}
                        {referral.referral_reason && (
                          <p className="text-sm mt-2">{referral.referral_reason}</p>
                        )}
                        <p className="text-xs text-muted-foreground mt-2">
                          <Calendar className="h-3 w-3 inline mr-1" />
                          {format(new Date(referral.referral_date), 'PPP')}
                        </p>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      {referral.status === 'pending' && (
                        <>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => updateReferralStatus(referral.id, 'accepted')}
                          >
                            Accept
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => updateReferralStatus(referral.id, 'declined')}
                          >
                            Decline
                          </Button>
                        </>
                      )}
                      {referral.status === 'accepted' && (
                        <Button
                          size="sm"
                          onClick={() => updateReferralStatus(referral.id, 'completed')}
                        >
                          <CheckCircle2 className="h-4 w-4 mr-1" />
                          Complete
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
