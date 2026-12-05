import { searchMyClinicPatients } from '@/lib/patients/searchClinicPatients';
import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogTrigger,
} from '@/components/ui/dialog';
import { Users, Plus, ShieldCheck, ShieldAlert } from 'lucide-react';
import { toast } from 'sonner';
import { useNavigate } from 'react-router-dom';
import { useClinicAdminAuth } from '@/clinic-admin/hooks/useClinicAdminAuth';
import { patientContactEmail } from '@/lib/patients/patientContactEmail';

interface Props { patientId: string; appointmentId?: string | null; }

const FamilyMembersTab: React.FC<Props> = ({ patientId }) => {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const toggleShare = async (id: string, k: string, v: boolean) => {
    const { error } = await supabase.from('patient_family_members').update({ [k]: v } as any).eq('id', id);
    if (error) return toast.error(error.message);
    qc.invalidateQueries({ queryKey: ['family-members', patientId] });
  };
  const { clinicId } = useClinicAdminAuth();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [form, setForm] = useState({
    related_patient_id: '',
    related_name: '',
    relationship: 'Spouse',
    share_membership: false,
    share_package: false,
    share_voucher: false,
    share_wallet: false,
  });

  const { data: members = [], isLoading } = useQuery({
    queryKey: ['family-members', patientId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('patient_family_members')
        .select('*')
        .eq('primary_patient_id', patientId)
        .order('created_at', { ascending: false });
      if (error) throw error;
      // Hydrate related profile names
      const ids = (data || []).map((r: any) => r.related_patient_id);
      if (ids.length === 0) return data || [];
      const { data: profiles } = await supabase
        .from('profiles')
        .select('id, full_name, phone, email')
        .in('id', ids);
      const map = new Map((profiles || []).map((p: any) => [p.id, p]));
      return (data || []).map((m: any) => ({ ...m, related_profile: map.get(m.related_patient_id) }));
    },
  });

  const handleSearch = async (term: string) => {
    setSearch(term);
    if (term.length < 3) { setSearchResults([]); return; }
    const data = await searchMyClinicPatients(term);
    setSearchResults(data.filter((p: any) => p.id !== patientId).slice(0, 5) as any);
  };

  const addMut = useMutation({
    mutationFn: async () => {
      if (!clinicId) throw new Error('Clinic context missing');
      if (!form.related_patient_id) throw new Error('Select a family member');
      const { error } = await supabase.from('patient_family_members').insert({
        primary_patient_id: patientId,
        related_patient_id: form.related_patient_id,
        relationship: form.relationship,
        share_membership: form.share_membership,
        share_package: form.share_package,
        share_voucher: form.share_voucher,
        share_wallet: form.share_wallet,
        clinic_id: clinicId,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['family-members', patientId] });
      setOpen(false);
      setForm({ related_patient_id: '', related_name: '', relationship: 'Spouse', share_membership: false, share_package: false, share_voucher: false, share_wallet: false });
      setSearch(''); setSearchResults([]);
      toast.success('Family member linked');
    },
    onError: (e: any) => toast.error(e.message),
  });

  const verifyMut = useMutation({
    mutationFn: async (id: string) => {
      // OTP verification stub: mark verified_at = now()
      const { error } = await supabase.from('patient_family_members').update({ verified_at: new Date().toISOString() }).eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['family-members', patientId] }); toast.success('Verified'); },
  });

  const removeMut = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('patient_family_members').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['family-members', patientId] }); toast.success('Removed'); },
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold text-foreground flex items-center gap-2">
          <Users className="h-5 w-5" /> Family Members ({members.length})
        </h3>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button size="sm" className="gap-1.5"><Plus className="h-4 w-4" /> Add Family Member</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>Link Family Member</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <div>
                <Label>Search existing patient (name / phone / email)</Label>
                <Input value={search} onChange={(e) => handleSearch(e.target.value)} placeholder="Type at least 3 chars…" />
                {searchResults.length > 0 && (
                  <div className="mt-2 border rounded-md max-h-40 overflow-auto">
                    {searchResults.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        className="w-full text-left p-2 hover:bg-muted text-sm border-b last:border-b-0"
                        onClick={() => {
                          setForm({ ...form, related_patient_id: p.id, related_name: p.full_name });
                          setSearch(p.full_name);
                          setSearchResults([]);
                        }}
                      >
                        <p className="font-medium">{p.full_name}</p>
                        <p className="text-xs text-muted-foreground">{p.phone || patientContactEmail(p.email)}</p>
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <div>
                <Label>Relationship</Label>
                <div className="flex flex-wrap gap-1.5">
                  {['Spouse', 'Child', 'Parent', 'Sibling', 'Grandparent', 'Other'].map((r) => (
                    <button key={r} type="button" onClick={() => setForm({ ...form, relationship: r })}
                      className={`rounded-full px-3 py-1 text-xs border ${form.relationship === r ? 'bg-primary text-primary-foreground border-primary' : 'border-border text-muted-foreground hover:bg-muted'}`}>{r}</button>
                  ))}
                </div>
              </div>
              <div className="space-y-2 pt-2 border-t">
                <p className="text-xs font-medium text-muted-foreground">Share permissions</p>
                {[
                  { k: 'share_membership', l: 'Memberships' },
                  { k: 'share_package', l: 'Packages' },
                  { k: 'share_voucher', l: 'Vouchers' },
                  { k: 'share_wallet', l: 'Wallet balance' },
                ].map((p) => (
                  <div key={p.k} className="flex items-center justify-between">
                    <Label className="text-sm">{p.l}</Label>
                    <Switch
                      checked={(form as any)[p.k]}
                      onCheckedChange={(v) => setForm({ ...form, [p.k]: v } as any)}
                    />
                  </div>
                ))}
              </div>
            </div>
            <DialogFooter>
              <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
              <Button onClick={() => addMut.mutate()} disabled={addMut.isPending || !form.related_patient_id}>Link</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {isLoading && <p className="text-sm text-muted-foreground">Loading…</p>}
      {!isLoading && members.length === 0 && (
        <Card><CardContent className="p-8 text-center">
          <Users className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
          <p className="text-sm text-muted-foreground">No family members linked.</p>
        </CardContent></Card>
      )}

      {members.length > 0 && (
        <div className="grid grid-cols-3 gap-3">
          <Card className="rounded-2xl"><CardContent className="p-4"><p className="text-xs text-muted-foreground">Linked</p><p className="text-xl font-bold">{members.length}</p></CardContent></Card>
          <Card className="rounded-2xl"><CardContent className="p-4"><p className="text-xs text-muted-foreground">Verified</p><p className="text-xl font-bold">{members.filter((m: any) => m.verified_at).length}</p></CardContent></Card>
          <Card className="rounded-2xl"><CardContent className="p-4"><p className="text-xs text-muted-foreground">Sharing wallet</p><p className="text-xl font-bold">{members.filter((m: any) => m.share_wallet).length}</p></CardContent></Card>
        </div>
      )}
      <div className="grid gap-4 md:grid-cols-2">
        {members.map((m: any) => {
          const name = m.related_profile?.full_name || 'Patient';
          const initials = name.split(' ').map((w: string) => w[0]).slice(0, 2).join('').toUpperCase();
          return (
            <Card key={m.id} className="rounded-2xl">
              <CardContent className="p-4 space-y-3">
                <div className="flex items-start gap-3">
                  <div className="h-11 w-11 shrink-0 rounded-full bg-accent text-accent-foreground flex items-center justify-center font-semibold">{initials}</div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-semibold truncate">{name}</p>
                      <Badge variant="outline" className="text-xs">{m.relationship}</Badge>
                      {m.verified_at
                        ? <Badge variant="default" className="text-xs gap-1"><ShieldCheck className="h-3 w-3" /> Verified</Badge>
                        : <Badge variant="secondary" className="text-xs gap-1"><ShieldAlert className="h-3 w-3" /> Unverified</Badge>}
                    </div>
                    <p className="text-xs text-muted-foreground">{m.related_profile?.phone || patientContactEmail(m.related_profile?.email) || '—'}</p>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 rounded-xl bg-muted/50 p-2">
                  {[['share_membership', 'Memberships'], ['share_package', 'Packages'], ['share_voucher', 'Vouchers'], ['share_wallet', 'Wallet']].map(([k, l]) => (
                    <label key={k} className="flex items-center justify-between gap-2 text-xs px-1">
                      <span>{l}</span>
                      <Switch checked={!!m[k]} onCheckedChange={(v) => toggleShare(m.id, k, v)} />
                    </label>
                  ))}
                </div>
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" onClick={() => navigate(`/doctor/patient/${m.related_patient_id}`)}>Open profile</Button>
                  {!m.verified_at && <Button size="sm" variant="outline" onClick={() => verifyMut.mutate(m.id)}>Verify</Button>}
                  <Button size="sm" variant="ghost" className="ml-auto text-destructive" onClick={() => { if (confirm('Remove link?')) removeMut.mutate(m.id); }}>Remove</Button>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
};

export default FamilyMembersTab;
