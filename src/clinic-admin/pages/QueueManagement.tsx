import { useEffect, useState } from 'react';
import { searchPatients as sharedPatientSearch } from '@/shared/hooks/usePatientSearch';
import { useClinic } from '@/hooks/useClinic';
import { supabase } from '@/integrations/supabase/client';
import { useBranchFilter } from '../hooks/useBranchFilter';
import { checkQueueLimit } from '../hooks/useBranchLimits';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useClinicAdminHeaderActions } from '../hooks/useClinicAdminHeaderActions';
import { toast } from 'sonner';
import { format } from 'date-fns';
import {
  Ticket,
  Plus,
  Phone,
  User,
  Clock,
  CheckCircle,
  XCircle,
  RefreshCw,
  Loader2,
  Search,
} from 'lucide-react';
import { useTablePagination } from '@/hooks/useTablePagination';
import { DataPagination } from '@/components/ui/data-pagination';

interface Token {
  id: string;
  token_number: number;
  token_prefix: string;
  token_type: string;
  status: string;
  priority_level: number;
  room_number: string | null;
  notes: string | null;
  created_at: string;
  called_at: string | null;
  consultation_started_at: string | null;
  patient: {
    id: string;
    full_name: string;
    phone: string | null;
  } | null;
  doctor: {
    id: string;
    full_name: string;
  } | null;
}

export default function QueueManagement() {
  const { clinic } = useClinic();
  const { setActions, clearActions } = useClinicAdminHeaderActions();
  const { selectedBranchId } = useBranchFilter();
  const [tokens, setTokens] = useState<Token[]>([]);
  const [loading, setLoading] = useState(true);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [newToken, setNewToken] = useState({
    patient_id: '',
    token_type: 'walk_in',
    doctor_id: '',
    priority_level: 0,
    notes: '',
  });
  const [patients, setPatients] = useState<any[]>([]);
  const [doctors, setDoctors] = useState<any[]>([]);
  const [patientSearch, setPatientSearch] = useState('');
  const [saving, setSaving] = useState(false);

  // Set header actions
  useEffect(() => {
    setActions(
      <Button onClick={() => setIsDialogOpen(true)}>
        <Plus className="mr-2 h-4 w-4" />
        Generate Token
      </Button>
    );
    return () => clearActions();
  }, [setActions, clearActions]);

  useEffect(() => {
    if (clinic?.id) {
      fetchTokens();
      fetchDoctors();
      setupRealtimeSubscription();
      const interval = setInterval(fetchTokens, 30_000);
      return () => clearInterval(interval);
    }
  }, [clinic?.id, selectedBranchId]);

  const fetchTokens = async () => {
    if (!clinic?.id) return;

    try {
      const today = format(new Date(), 'yyyy-MM-dd');
      let query = supabase
        .from('clinic_tokens')
        .select(`
          *,
          patient:profiles!clinic_tokens_patient_id_fkey(id, full_name, phone),
          doctor:profiles!clinic_tokens_doctor_id_fkey(id, full_name)
        `)
        .eq('clinic_id', clinic.id)
        .eq('token_date', today);
      if (selectedBranchId) query = query.eq('branch_id', selectedBranchId);
      const { data, error } = await query
        .order('priority_level', { ascending: false })
        .order('token_number', { ascending: true });

      if (error) throw error;
      setTokens(data || []);
    } catch (error) {
      console.error('Error fetching tokens:', error);
      toast.error('Failed to load queue');
    } finally {
      setLoading(false);
    }
  };

  const fetchDoctors = async () => {
    if (!clinic?.id) return;

    const { data } = await supabase
      .from('doctor_profiles')
      .select('user_id, clinic_name')
      .eq('clinic_id', clinic.id);

    if (data) {
      const doctorIds = data.map(d => d.user_id);
      const { data: profiles } = await supabase
        .from('profiles')
        .select('id, full_name')
        .in('id', doctorIds);
      setDoctors(profiles || []);
    }
  };

  const searchPatients = async (query: string) => {
    if (!query || query.length < 2) {
      setPatients([]);
      return;
    }

    const data = await sharedPatientSearch(query);

    setPatients(data || []);
  };

  const setupRealtimeSubscription = () => {
    const channel = supabase
      .channel('queue-changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'clinic_tokens',
          filter: `clinic_id=eq.${clinic?.id}`,
        },
        () => {
          fetchTokens();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  };

  const generateToken = async () => {
    if (!clinic?.id || !newToken.patient_id) {
      toast.error('Please select a patient');
      return;
    }

    setSaving(true);
    try {
      const limitCheck = await checkQueueLimit(clinic.id, selectedBranchId);
      if (!limitCheck.allowed) {
        toast.error(limitCheck.reason || 'Queue limit reached');
        setSaving(false);
        return;
      }
      const { error } = await supabase
        .from('clinic_tokens')
        .insert({
          clinic_id: clinic.id,
          branch_id: selectedBranchId || null,
          patient_id: newToken.patient_id,
          token_type: newToken.token_type,
          doctor_id: newToken.doctor_id || null,
          priority_level: newToken.priority_level,
          notes: newToken.notes || null,
          token_number: 0,
        });

      if (error) throw error;

      toast.success('Token generated successfully');
      setIsDialogOpen(false);
      setNewToken({
        patient_id: '',
        token_type: 'walk_in',
        doctor_id: '',
        priority_level: 0,
        notes: '',
      });
      setPatientSearch('');
      fetchTokens();
    } catch (error) {
      console.error('Error generating token:', error);
      toast.error('Failed to generate token');
    } finally {
      setSaving(false);
    }
  };

  const updateTokenStatus = async (tokenId: string, status: string) => {
    try {
      const updates: any = { status };
      
      if (status === 'called') {
        updates.called_at = new Date().toISOString();
      } else if (status === 'in_consultation') {
        updates.consultation_started_at = new Date().toISOString();
      } else if (status === 'completed') {
        updates.consultation_ended_at = new Date().toISOString();
      }

      const { error } = await supabase
        .from('clinic_tokens')
        .update(updates)
        .eq('id', tokenId);

      if (error) throw error;
      toast.success(`Token marked as ${status}`);
      fetchTokens();
    } catch (error) {
      console.error('Error updating token:', error);
      toast.error('Failed to update token');
    }
  };

  const filteredTokens = tokens.filter(token => {
    const matchesSearch = !searchQuery || 
      token.patient?.full_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      token.token_number.toString().includes(searchQuery);
    
    const matchesStatus = filterStatus === 'all' || token.status === filterStatus;
    
    return matchesSearch && matchesStatus;
  });

  const {
    paginatedData: paginatedTokens,
    currentPage,
    pageSize,
    totalItems,
    setCurrentPage,
    setPageSize,
  } = useTablePagination(filteredTokens, 25);

  const waitingCount = tokens.filter(t => t.status === 'waiting').length;
  const inConsultationCount = tokens.filter(t => t.status === 'in_consultation').length;
  const completedCount = tokens.filter(t => t.status === 'completed').length;

  const getStatusBadge = (status: string) => {
    const variants: Record<string, { variant: 'default' | 'secondary' | 'destructive' | 'outline', label: string }> = {
      waiting: { variant: 'secondary', label: 'Waiting' },
      called: { variant: 'default', label: 'Called' },
      in_consultation: { variant: 'default', label: 'In Consultation' },
      completed: { variant: 'outline', label: 'Completed' },
      cancelled: { variant: 'destructive', label: 'Cancelled' },
      no_show: { variant: 'destructive', label: 'No Show' },
    };
    const config = variants[status] || { variant: 'secondary', label: status };
    return <Badge variant={config.variant}>{config.label}</Badge>;
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Stats */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Waiting</p>
                <p className="text-2xl font-bold">{waitingCount}</p>
              </div>
              <Clock className="h-8 w-8 text-yellow-500" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">In Consultation</p>
                <p className="text-2xl font-bold">{inConsultationCount}</p>
              </div>
              <User className="h-8 w-8 text-blue-500" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Completed</p>
                <p className="text-2xl font-bold">{completedCount}</p>
              </div>
              <CheckCircle className="h-8 w-8 text-green-500" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Total Today</p>
                <p className="text-2xl font-bold">{tokens.length}</p>
              </div>
              <Ticket className="h-8 w-8 text-primary" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search by patient name or token number..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select value={filterStatus} onValueChange={setFilterStatus}>
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="Filter by status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            <SelectItem value="waiting">Waiting</SelectItem>
            <SelectItem value="called">Called</SelectItem>
            <SelectItem value="in_consultation">In Consultation</SelectItem>
            <SelectItem value="completed">Completed</SelectItem>
            <SelectItem value="cancelled">Cancelled</SelectItem>
          </SelectContent>
        </Select>
        <Button variant="outline" onClick={fetchTokens}>
          <RefreshCw className="mr-2 h-4 w-4" />
          Refresh
        </Button>
      </div>

      {/* Token List */}
      <Card>
        <CardHeader>
          <CardTitle>Today's Queue</CardTitle>
          <CardDescription>
            {filteredTokens.length} tokens in the queue
          </CardDescription>
        </CardHeader>
        <CardContent>
          {paginatedTokens.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Ticket className="mx-auto h-12 w-12 mb-4 opacity-50" />
              <p>No tokens found</p>
            </div>
          ) : (
            <div className="space-y-3">
              {paginatedTokens.map((token) => (
                <div
                  key={token.id}
                  className={`flex flex-col sm:flex-row sm:items-center justify-between p-4 rounded-lg border ${
                    token.priority_level > 0 ? 'border-orange-200 bg-orange-50/50' : ''
                  }`}
                >
                  <div className="flex items-center gap-4">
                    <div className="flex items-center justify-center w-14 h-14 rounded-lg bg-primary/10">
                      <span className="text-lg font-bold text-primary">
                        {token.token_prefix}{token.token_number}
                      </span>
                    </div>
                    <div>
                      <p className="font-medium">
                        {token.patient?.full_name || 'Unknown Patient'}
                      </p>
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        {token.patient?.phone && (
                          <span className="flex items-center gap-1">
                            <Phone className="h-3 w-3" />
                            {token.patient.phone}
                          </span>
                        )}
                        <span>•</span>
                        <span>{format(new Date(token.created_at), 'h:mm a')}</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 mt-3 sm:mt-0">
                    {getStatusBadge(token.status)}
                    {token.status === 'waiting' && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => updateTokenStatus(token.id, 'called')}
                      >
                        Call
                      </Button>
                    )}
                    {token.status === 'called' && (
                      <Button
                        size="sm"
                        onClick={() => updateTokenStatus(token.id, 'in_consultation')}
                      >
                        Start
                      </Button>
                    )}
                    {token.status === 'in_consultation' && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => updateTokenStatus(token.id, 'completed')}
                      >
                        Complete
                      </Button>
                    )}
                    {(token.status === 'waiting' || token.status === 'called') && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => updateTokenStatus(token.id, 'no_show')}
                      >
                        <XCircle className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
          <DataPagination
            currentPage={currentPage}
            totalItems={totalItems}
            pageSize={pageSize}
            onPageChange={setCurrentPage}
            onPageSizeChange={setPageSize}
          />
        </CardContent>
      </Card>

      {/* Generate Token Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Generate New Token</DialogTitle>
            <DialogDescription>
              Create a new token for a patient
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Search Patient</Label>
              <Input
                placeholder="Search by name or phone..."
                value={patientSearch}
                onChange={(e) => {
                  setPatientSearch(e.target.value);
                  searchPatients(e.target.value);
                }}
              />
              {patients.length > 0 && (
                <div className="border rounded-lg max-h-40 overflow-y-auto">
                  {patients.map((patient) => (
                    <div
                      key={patient.id}
                      className={`p-2 cursor-pointer hover:bg-muted ${
                        newToken.patient_id === patient.id ? 'bg-primary/10' : ''
                      }`}
                      onClick={() => {
                        setNewToken({ ...newToken, patient_id: patient.id });
                        setPatientSearch(patient.full_name);
                        setPatients([]);
                      }}
                    >
                      <p className="text-sm font-medium">{patient.full_name}</p>
                      <p className="text-xs text-muted-foreground">{patient.phone}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-2">
              <Label>Token Type</Label>
              <Select
                value={newToken.token_type}
                onValueChange={(value) => setNewToken({ ...newToken, token_type: value })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="walk_in">Walk-in</SelectItem>
                  <SelectItem value="appointment">Appointment</SelectItem>
                  <SelectItem value="priority">Priority</SelectItem>
                  <SelectItem value="emergency">Emergency</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Assign Doctor (Optional)</Label>
              <Select
                value={newToken.doctor_id}
                onValueChange={(value) => setNewToken({ ...newToken, doctor_id: value })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select doctor" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">Any available</SelectItem>
                  {doctors.map((doctor) => (
                    <SelectItem key={doctor.id} value={doctor.id}>
                      {doctor.full_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Priority Level</Label>
              <Select
                value={newToken.priority_level.toString()}
                onValueChange={(value) => setNewToken({ ...newToken, priority_level: parseInt(value) })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="0">Normal</SelectItem>
                  <SelectItem value="1">High</SelectItem>
                  <SelectItem value="2">Urgent</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Notes (Optional)</Label>
              <Input
                placeholder="Add notes..."
                value={newToken.notes}
                onChange={(e) => setNewToken({ ...newToken, notes: e.target.value })}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={generateToken} disabled={saving || !newToken.patient_id}>
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Generate Token
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
