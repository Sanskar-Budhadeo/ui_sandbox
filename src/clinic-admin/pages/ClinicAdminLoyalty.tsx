import { ReferralRewardSettings } from '@/clinic-admin/components/ReferralRewardSettings';
import React, { useState, useEffect, useCallback } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import {
  Plus, Gift, Users, TrendingUp, Search, Coins, Loader2
} from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useClinicAdminAuth } from '@/clinic-admin/hooks/useClinicAdminAuth';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { useHeaderActionsSafe } from '@/hooks/useHeaderActionsSafe';
import LoyaltyLevelsTab from '@/clinic-admin/components/loyalty/LoyaltyLevelsTab';
import { loadLoyaltyMembers } from '@/lib/auditedQueries';

interface LoyaltyProgram {
  id: string;
  program_name: string;
  description: string | null;
  points_per_rupee: number;
  min_points_redemption: number;
  points_value_rupees: number;
  is_active: boolean;
  doctor_id: string | null;
}

interface PatientLoyalty {
  id: string;
  patient_id: string;
  program_id: string;
  total_points: number;
  redeemed_points: number;
  available_points: number;
  tier: string;
  lifetime_spent: number;
  last_activity_at: string | null;
  patient?: { full_name: string; phone: string };
}

interface LoyaltyTransaction {
  id: string;
  transaction_type: string;
  points: number;
  description: string | null;
  balance_after: number | null;
  created_at: string;
}

interface ClinicDoctor {
  user_id: string;
  full_name: string;
}

export default function ClinicAdminLoyalty() {
  const { user, clinicId, loading: authLoading } = useClinicAdminAuth();
  const [programs, setPrograms] = useState<LoyaltyProgram[]>([]);
  const [patientLoyalty, setPatientLoyalty] = useState<PatientLoyalty[]>([]);
  const [transactions, setTransactions] = useState<LoyaltyTransaction[]>([]);
  const [doctors, setDoctors] = useState<ClinicDoctor[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('programs');
  const [isProgramDialogOpen, setIsProgramDialogOpen] = useState(false);
  const [isPointsDialogOpen, setIsPointsDialogOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedLoyalty, setSelectedLoyalty] = useState<PatientLoyalty | null>(null);

  const [newProgram, setNewProgram] = useState({
    program_name: '',
    description: '',
    points_per_rupee: '1',
    min_points_redemption: '100',
    points_value_rupees: '0.10',
    doctor_id: '',
  });

  const [pointsAction, setPointsAction] = useState({
    loyalty_id: '',
    action: 'add' as 'add' | 'redeem',
    points: '',
    description: ''
  });

  const { setActions, clearActions } = useHeaderActionsSafe();

  useEffect(() => {
    setActions(
      <Button size="sm" onClick={() => setIsProgramDialogOpen(true)}>
        <Plus className="h-4 w-4 mr-2" />
        New Program
      </Button>
    );
    return () => clearActions();
  }, []);

  // Fetch doctors in clinic
  useEffect(() => {
    if (!clinicId) return;
    const fetchDoctors = async () => {
      const { data } = await supabase
        .from('doctor_profiles')
        .select('user_id, profiles!doctor_profiles_user_id_fkey(full_name)')
        .eq('clinic_id', clinicId);

      if (data) {
        setDoctors(data.map((d: any) => ({
          user_id: d.user_id,
          full_name: d.profiles?.full_name || 'Unknown Doctor',
        })));
      }
    };
    fetchDoctors();
  }, [clinicId]);

  const fetchPrograms = useCallback(async () => {
    if (!clinicId) return;
    try {
      setLoading(true);
      setPatientLoyalty([]);
      const { data, error } = await supabase
        .from('loyalty_programs')
        .select('*')
        .eq('clinic_id', clinicId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setPrograms((data || []) as LoyaltyProgram[]);

      if (data && data.length > 0) {
        const programIds = data.map(p => p.id);
        setPatientLoyalty(await loadLoyaltyMembers(clinicId, programIds));
      }
    } catch (error) {
      console.error('Error fetching programs:', error);
      toast.error('Unable to load loyalty members. Please try again.');
    } finally {
      setLoading(false);
    }
  }, [clinicId]);

  useEffect(() => {
    if (clinicId) fetchPrograms();
  }, [clinicId, fetchPrograms]);

  const fetchTransactions = async (loyaltyId: string) => {
    const { data, error } = await supabase
      .from('loyalty_transactions')
      .select('*')
      .eq('loyalty_id', loyaltyId)
      .order('created_at', { ascending: false })
      .limit(50);

    if (!error) setTransactions((data || []) as LoyaltyTransaction[]);
  };

  const handleCreateProgram = async () => {
    if (!newProgram.program_name || !clinicId) {
      toast.error('Please enter a program name');
      return;
    }

    try {
      const { error } = await supabase
        .from('loyalty_programs')
        .insert({
          doctor_id: newProgram.doctor_id || user?.id,
          clinic_id: clinicId,
          program_name: newProgram.program_name,
          description: newProgram.description || null,
          points_per_rupee: parseFloat(newProgram.points_per_rupee) || 1,
          min_points_redemption: parseInt(newProgram.min_points_redemption) || 100,
          points_value_rupees: parseFloat(newProgram.points_value_rupees) || 0.10,
        });

      if (error) throw error;
      toast.success('Loyalty program created');
      setIsProgramDialogOpen(false);
      setNewProgram({ program_name: '', description: '', points_per_rupee: '1', min_points_redemption: '100', points_value_rupees: '0.10', doctor_id: '' });
      fetchPrograms();
    } catch (error) {
      console.error('Error creating program:', error);
      toast.error('Failed to create program');
    }
  };

  const toggleProgramStatus = async (id: string, isActive: boolean) => {
    try {
      const { error } = await supabase
        .from('loyalty_programs')
        .update({ is_active: isActive })
        .eq('id', id);

      if (error) throw error;
      toast.success(`Program ${isActive ? 'activated' : 'deactivated'}`);
      fetchPrograms();
    } catch (error) {
      toast.error('Failed to update program');
    }
  };

  const handlePointsAction = async () => {
    if (!pointsAction.loyalty_id || !pointsAction.points) {
      toast.error('Please fill in all fields');
      return;
    }

    try {
      const points = parseInt(pointsAction.points);
      if (pointsAction.action === 'add') {
        const loyalty = patientLoyalty.find(l => l.id === pointsAction.loyalty_id);
        if (!loyalty) return;
        const program = programs.find(p => p.id === loyalty.program_id);
        if (!program) return;

        const { error } = await supabase.rpc('add_loyalty_points', {
          p_patient_id: loyalty.patient_id,
          p_program_id: program.id,
          p_points: points,
          p_description: pointsAction.description || 'Manual adjustment',
        });
        if (error) throw error;
      } else {
        const { error } = await supabase.rpc('redeem_loyalty_points', {
          p_loyalty_id: pointsAction.loyalty_id,
          p_points: points,
          p_description: pointsAction.description || 'Points redemption',
        });
        if (error) throw error;
      }

      toast.success(`Points ${pointsAction.action === 'add' ? 'added' : 'redeemed'} successfully`);
      setIsPointsDialogOpen(false);
      setPointsAction({ loyalty_id: '', action: 'add', points: '', description: '' });
      fetchPrograms();
    } catch (error: any) {
      toast.error(error.message || 'Failed to process points');
    }
  };

  const filteredLoyalty = patientLoyalty.filter(l =>
    l.patient?.full_name?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const getTierBadge = (tier: string) => {
    const colors: Record<string, string> = {
      bronze: 'bg-amber-100 text-amber-700',
      silver: 'bg-gray-100 text-gray-700',
      gold: 'bg-yellow-100 text-yellow-700',
      platinum: 'bg-purple-100 text-purple-700',
    };
    return <Badge className={colors[tier] || colors.bronze}>{tier}</Badge>;
  };

  const getTransactionBadge = (type: string) => {
    const colors: Record<string, string> = {
      earn: 'bg-green-100 text-green-700',
      redeem: 'bg-red-100 text-red-700',
      bonus: 'bg-blue-100 text-blue-700',
      expire: 'bg-gray-100 text-gray-700',
      adjust: 'bg-amber-100 text-amber-700',
    };
    return <Badge className={colors[type] || colors.earn}>{type}</Badge>;
  };

  if (authLoading || loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="w-full space-y-6">
      {clinicId && <ReferralRewardSettings clinicId={clinicId} />}
      {/* Create Program Dialog */}
      <Dialog open={isProgramDialogOpen} onOpenChange={setIsProgramDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Create Loyalty Program</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Program Name *</Label>
              <Input
                value={newProgram.program_name}
                onChange={(e) => setNewProgram({ ...newProgram, program_name: e.target.value })}
                placeholder="e.g., Skin Care Rewards"
              />
            </div>
            <div>
              <Label>Description</Label>
              <Textarea
                value={newProgram.description}
                onChange={(e) => setNewProgram({ ...newProgram, description: e.target.value })}
                placeholder="Describe your loyalty program"
              />
            </div>
            <div>
              <Label>Assign to Doctor (optional)</Label>
              <Select value={newProgram.doctor_id} onValueChange={(v) => setNewProgram({ ...newProgram, doctor_id: v })}>
                <SelectTrigger><SelectValue placeholder="All clinic doctors" /></SelectTrigger>
                <SelectContent>
                  {doctors.map(d => (
                    <SelectItem key={d.user_id} value={d.user_id}>{d.full_name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <Label>Points per ₹1</Label>
                <Input type="number" step="0.1" value={newProgram.points_per_rupee} onChange={(e) => setNewProgram({ ...newProgram, points_per_rupee: e.target.value })} />
              </div>
              <div>
                <Label>Min Redemption</Label>
                <Input type="number" value={newProgram.min_points_redemption} onChange={(e) => setNewProgram({ ...newProgram, min_points_redemption: e.target.value })} />
              </div>
              <div>
                <Label>Point Value (₹)</Label>
                <Input type="number" step="0.01" value={newProgram.points_value_rupees} onChange={(e) => setNewProgram({ ...newProgram, points_value_rupees: e.target.value })} />
              </div>
            </div>
            <div className="p-3 bg-muted rounded-lg text-sm">
              <p>Example: Patient spends ₹1000</p>
              <p>Earns: {(1000 * parseFloat(newProgram.points_per_rupee || '1')).toLocaleString()} points</p>
              <p>Value: ₹{((1000 * parseFloat(newProgram.points_per_rupee || '1')) * parseFloat(newProgram.points_value_rupees || '0.10')).toFixed(2)}</p>
            </div>
            <Button onClick={handleCreateProgram} className="w-full">Create Program</Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Points Dialog */}
      <Dialog open={isPointsDialogOpen} onOpenChange={setIsPointsDialogOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Manage Points</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Action</Label>
              <Select value={pointsAction.action} onValueChange={(v: 'add' | 'redeem') => setPointsAction({ ...pointsAction, action: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="add">Add Points</SelectItem>
                  <SelectItem value="redeem">Redeem Points</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Member</Label>
              <Select value={pointsAction.loyalty_id} onValueChange={(v) => setPointsAction({ ...pointsAction, loyalty_id: v })}>
                <SelectTrigger><SelectValue placeholder="Select member" /></SelectTrigger>
                <SelectContent>
                  {patientLoyalty.map(l => (
                    <SelectItem key={l.id} value={l.id}>
                      {l.patient?.full_name || 'Unknown'} ({l.available_points} pts)
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Points</Label>
              <Input type="number" value={pointsAction.points} onChange={(e) => setPointsAction({ ...pointsAction, points: e.target.value })} />
            </div>
            <div>
              <Label>Description</Label>
              <Input value={pointsAction.description} onChange={(e) => setPointsAction({ ...pointsAction, description: e.target.value })} placeholder="Reason" />
            </div>
            <Button onClick={handlePointsAction} className="w-full">
              {pointsAction.action === 'add' ? 'Add Points' : 'Redeem Points'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Inline header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-foreground">Loyalty Programs</h2>
          <p className="text-sm text-muted-foreground">Configure points earning and redemption</p>
        </div>
        <Button onClick={() => setIsProgramDialogOpen(true)}>
          <Plus className="h-4 w-4 mr-2" />New Program
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-blue-100 rounded-lg"><Gift className="h-5 w-5 text-blue-600" /></div>
              <div>
                <p className="text-sm text-muted-foreground">Active Programs</p>
                <p className="text-2xl font-bold">{programs.filter(p => p.is_active).length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-green-100 rounded-lg"><Users className="h-5 w-5 text-green-600" /></div>
              <div>
                <p className="text-sm text-muted-foreground">Total Members</p>
                <p className="text-2xl font-bold">{patientLoyalty.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-amber-100 rounded-lg"><Coins className="h-5 w-5 text-amber-600" /></div>
              <div>
                <p className="text-sm text-muted-foreground">Total Points</p>
                <p className="text-2xl font-bold">{patientLoyalty.reduce((s, l) => s + l.total_points, 0).toLocaleString()}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-purple-100 rounded-lg"><TrendingUp className="h-5 w-5 text-purple-600" /></div>
              <div>
                <p className="text-sm text-muted-foreground">Available Points</p>
                <p className="text-2xl font-bold">{patientLoyalty.reduce((s, l) => s + l.available_points, 0).toLocaleString()}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="programs">Programs</TabsTrigger>
          <TabsTrigger value="levels">Levels</TabsTrigger>
          <TabsTrigger value="members">Members</TabsTrigger>
          {selectedLoyalty && <TabsTrigger value="transactions">Transactions</TabsTrigger>}
        </TabsList>

        <TabsContent value="levels" className="space-y-4">
          {clinicId && <LoyaltyLevelsTab clinicId={clinicId} />}
        </TabsContent>

        <TabsContent value="programs" className="space-y-4">
          {programs.length === 0 ? (
            <Card><CardContent className="py-8 text-center text-muted-foreground">No loyalty programs yet. Create your first program to get started.</CardContent></Card>
          ) : (
            <div className="grid gap-4">
              {programs.map((program) => (
                <Card key={program.id}>
                  <CardContent className="pt-6">
                    <div className="flex items-start justify-between">
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-lg font-semibold">{program.program_name}</h3>
                          <Badge variant={program.is_active ? 'default' : 'secondary'}>
                            {program.is_active ? 'Active' : 'Inactive'}
                          </Badge>
                        </div>
                        {program.description && <p className="text-muted-foreground mt-1">{program.description}</p>}
                        <div className="flex gap-6 mt-3 text-sm">
                          <span><strong>{program.points_per_rupee}</strong> points per ₹1</span>
                          <span>Min redemption: <strong>{program.min_points_redemption}</strong> points</span>
                          <span>Point value: <strong>₹{program.points_value_rupees}</strong></span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Label htmlFor={`active-${program.id}`} className="text-sm">Active</Label>
                        <Switch id={`active-${program.id}`} checked={program.is_active} onCheckedChange={(checked) => toggleProgramStatus(program.id, checked)} />
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="members" className="space-y-4">
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between mb-4">
                <div className="relative flex-1 max-w-sm">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input placeholder="Search members..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="pl-10" />
                </div>
                <Button variant="outline" onClick={() => setIsPointsDialogOpen(true)}>
                  <Coins className="h-4 w-4 mr-2" />Manage Points
                </Button>
              </div>

              {filteredLoyalty.length === 0 ? (
                <p className="text-center py-8 text-muted-foreground">No loyalty members yet</p>
              ) : (
                <div className="space-y-3">
                  {filteredLoyalty.map((loyalty) => (
                    <div key={loyalty.id} className="flex items-center justify-between p-3 rounded-lg border cursor-pointer hover:bg-muted/50"
                      onClick={() => {
                        setSelectedLoyalty(loyalty);
                        fetchTransactions(loyalty.id);
                        setActiveTab('transactions');
                      }}>
                      <div>
                        <p className="font-medium">{loyalty.patient?.full_name || 'Unknown'}</p>
                        <p className="text-sm text-muted-foreground">{loyalty.patient?.phone}</p>
                      </div>
                      <div className="flex items-center gap-4">
                        {getTierBadge(loyalty.tier)}
                        <div className="text-right">
                          <p className="font-semibold">{loyalty.available_points.toLocaleString()} pts</p>
                          <p className="text-xs text-muted-foreground">Lifetime: ₹{loyalty.lifetime_spent.toLocaleString()}</p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {selectedLoyalty && (
          <TabsContent value="transactions" className="space-y-4">
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-semibold">Transactions for {selectedLoyalty.patient?.full_name}</h3>
                  <Button variant="ghost" size="sm" onClick={() => { setSelectedLoyalty(null); setActiveTab('members'); }}>← Back</Button>
                </div>
                {transactions.length === 0 ? (
                  <p className="text-center py-8 text-muted-foreground">No transactions found</p>
                ) : (
                  <div className="space-y-2">
                    {transactions.map((tx) => (
                      <div key={tx.id} className="flex items-center justify-between p-3 rounded-lg border">
                        <div className="flex items-center gap-3">
                          {getTransactionBadge(tx.transaction_type)}
                          <div>
                            <p className="text-sm font-medium">{tx.description || tx.transaction_type}</p>
                            <p className="text-xs text-muted-foreground">{format(new Date(tx.created_at), 'dd MMM yyyy, hh:mm a')}</p>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className={`font-semibold ${tx.transaction_type === 'redeem' ? 'text-red-600' : 'text-green-600'}`}>
                            {tx.transaction_type === 'redeem' ? '-' : '+'}{tx.points}
                          </p>
                          {tx.balance_after !== null && <p className="text-xs text-muted-foreground">Balance: {tx.balance_after}</p>}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
}
