import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import { CredentialsManager } from '@/components/credentials/CredentialsManager';

interface Props {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  doctor: any; // raw doctor_profiles row + profiles join
  clinicId: string | null;
}

export function EditDoctorDialog({ open, onOpenChange, doctor, clinicId }: Props) {
  const qc = useQueryClient();
  const [saving, setSaving] = useState(false);

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [license, setLicense] = useState('');
  const [licenseExpiry, setLicenseExpiry] = useState('');
  const [credentials, setCredentials] = useState('');
  const [specialization, setSpecialization] = useState('');
  const [yearsExp, setYearsExp] = useState<string>('');
  const [isActive, setIsActive] = useState(true);
  const [defaultBranchId, setDefaultBranchId] = useState<string>('');
  const [extraBranchIds, setExtraBranchIds] = useState<Set<string>>(new Set());

  // Branches
  const { data: branches = [] } = useQuery({
    queryKey: ['edit-doctor-branches', clinicId],
    queryFn: async () => {
      if (!clinicId) return [];
      const { data, error } = await supabase
        .from('clinic_branches')
        .select('id, branch_name, branch_code')
        .eq('clinic_id', clinicId)
        .eq('is_active', true)
        .order('branch_name');
      if (error) throw error;
      return data || [];
    },
    enabled: !!clinicId && open,
  });

  // Existing schedules → infer additional branches
  const { data: existingSchedules = [] } = useQuery({
    queryKey: ['edit-doctor-schedules', doctor?.id, clinicId],
    queryFn: async () => {
      if (!doctor?.id || !clinicId) return [];
      const { data, error } = await supabase
        .from('doctor_branch_schedules')
        .select('id, branch_id, is_active')
        .eq('clinic_id', clinicId)
        .eq('doctor_id', doctor.id);
      if (error) throw error;
      return data || [];
    },
    enabled: !!doctor?.id && open,
  });

  useEffect(() => {
    if (!doctor || !open) return;
    setFullName(doctor.profiles?.full_name || '');
    setPhone(doctor.profiles?.phone || doctor.phone || '');
    setLicense(doctor.medical_license_number || '');
    setLicenseExpiry(doctor.license_expires_at ? String(doctor.license_expires_at).slice(0, 10) : '');
    setSpecialization((doctor.specialization || []).join(', '));
    setCredentials((doctor.credentials || []).join(', '));
    setYearsExp(doctor.years_of_experience?.toString() || '');
    setIsActive(doctor.is_verified !== false);
    setDefaultBranchId(doctor.default_branch_id || '');
  }, [doctor, open]);

  useEffect(() => {
    const active = existingSchedules.filter((s: any) => s.is_active).map((s: any) => s.branch_id);
    setExtraBranchIds(new Set(active));
  }, [existingSchedules]);

  const toggleExtra = (id: string) => {
    setExtraBranchIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSave = async () => {
    if (!doctor || !clinicId || doctor.clinic_id !== clinicId) return;
    setSaving(true);
    try {
      // 1. Update profiles
      if (doctor.user_id) {
        const { error: pErr } = await (supabase as any)
          .from('profiles')
          .update({ full_name: fullName, phone })
          .eq('id', doctor.user_id);
        if (pErr) throw pErr;
      }

      // 2. Update doctor_profiles
      const specArr = specialization
        .split(',')
        .map(s => s.trim())
        .filter(Boolean);

      const docUpdate: any = {
        medical_license_number: license || null,
        license_expires_at: licenseExpiry || null,
        specialization: specArr,
        credentials: credentials.split(',').map(s => s.trim()).filter(Boolean),
        years_of_experience: yearsExp ? parseInt(yearsExp, 10) : null,
        is_verified: isActive,
        default_branch_id: defaultBranchId || null,
        phone: phone || null,
      };
      const { error: dErr } = await (supabase as any)
        .from('doctor_profiles')
        .update(docUpdate)
        .eq('id', doctor.id).eq('clinic_id', clinicId);
      if (dErr) throw dErr;

      // 3. Sync doctor_branch_schedules for additional branches (skip default branch)
      const desiredExtras = new Set(extraBranchIds);
      desiredExtras.delete(defaultBranchId);

      const existingByBranch = new Map<string, any[]>();
      for (const s of existingSchedules as any[]) {
        const arr = existingByBranch.get(s.branch_id) || [];
        arr.push(s);
        existingByBranch.set(s.branch_id, arr);
      }

      // Activate/insert desired
      for (const bId of desiredExtras) {
        const existing = existingByBranch.get(bId) || [];
        if (existing.length > 0) {
          // Re-activate any inactive rows for this branch
          const inactiveIds = existing.filter((s: any) => !s.is_active).map((s: any) => s.id);
          if (inactiveIds.length > 0) {
            await supabase
              .from('doctor_branch_schedules')
              .update({ is_active: true })
              .in('id', inactiveIds).eq('clinic_id', clinicId).eq('doctor_id', doctor.id);
          }
        } else {
          // Fetch branch business hours so defaults match the branch's actual operational hours (including Sunday)
          const { data: bHours } = await supabase
            .from('branch_business_hours')
            .select('weekday, open_time, close_time, is_closed')
            .eq('branch_id', bId);
          const bHoursMap = new Map((bHours || []).map((h: any) => [Number(h.weekday), h]));

          const rows = [0, 1, 2, 3, 4, 5, 6].map(dow => {
            const bh = bHoursMap.get(dow);
            return {
              clinic_id: clinicId,
              doctor_id: doctor.id,
              branch_id: bId,
              day_of_week: dow,
              start_time: (bh?.open_time?.slice(0, 5)) || '09:00',
              end_time: (bh?.close_time?.slice(0, 5)) || '23:00',
              is_active: bh ? !bh.is_closed : true,
            };
          });
          const { error: sErr } = await supabase.from('doctor_branch_schedules').insert(rows);
          if (sErr) throw sErr;
        }
      }

      // Deactivate removed branches
      for (const [bId, rows] of existingByBranch.entries()) {
        if (bId === defaultBranchId) continue;
        if (!desiredExtras.has(bId)) {
          const activeIds = rows.filter((s: any) => s.is_active).map((s: any) => s.id);
          if (activeIds.length > 0) {
            await supabase
              .from('doctor_branch_schedules')
              .update({ is_active: false })
              .in('id', activeIds).eq('clinic_id', clinicId).eq('doctor_id', doctor.id);
          }
        }
      }

      toast.success('Doctor updated');
      qc.invalidateQueries({ queryKey: ['unified-doctors'] });
      qc.invalidateQueries({ queryKey: ['clinic-bootstrap'] });
      qc.invalidateQueries({ queryKey: ['clinic-doctors'] });
      qc.invalidateQueries({ queryKey: ['edit-doctor-schedules', doctor.id] });
      onOpenChange(false);
    } catch (e: any) {
      console.error(e);
      toast.error(e.message || 'Failed to update doctor');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Edit Doctor</DialogTitle>
          <DialogDescription>Update doctor profile, license and branch assignments.</DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Full Name</Label>
              <Input value={fullName} onChange={(e) => setFullName(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Phone</Label>
              <Input value={phone} onChange={(e) => setPhone(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Medical License No.</Label>
              <Input value={license} onChange={(e) => setLicense(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Licence Expiry</Label>
              <Input type="date" value={licenseExpiry} onChange={(e) => setLicenseExpiry(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Years of Experience</Label>
              <Input type="number" value={yearsExp} onChange={(e) => setYearsExp(e.target.value)} />
            </div>
            <div className="space-y-1.5 col-span-2">
              <Label>Qualifications (comma-separated)</Label>
              <Input value={credentials} onChange={(e) => setCredentials(e.target.value)} placeholder="MBBS, MD (Dermatology)" />
            </div>
            <div className="space-y-1.5 col-span-2">
              <Label>Specialization (comma-separated)</Label>
              <Input value={specialization} onChange={(e) => setSpecialization(e.target.value)} placeholder="Dermatology, Cosmetology" />
            </div>
          </div>

          <div className="flex items-center gap-3 border-t pt-3">
            <Switch checked={isActive} onCheckedChange={setIsActive} />
            <Label className="text-sm">Active (Verified)</Label>
          </div>

          {branches.length === 0 ? (
            <div className="border-t pt-3">
              <p className="text-sm text-muted-foreground mb-2">No branches exist for this clinic yet.</p>
              <Button variant="outline" size="sm" type="button" onClick={() => window.open('/clinic-admin/branches', '_blank')}>
                Create your first branch
              </Button>
            </div>
          ) : (
            <>
              <div className="space-y-2 border-t pt-3">
                <Label className="text-sm font-semibold">Default Branch</Label>
                <Select value={defaultBranchId || 'none'} onValueChange={(v) => setDefaultBranchId(v === 'none' ? '' : v)}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select default branch" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">— No default —</SelectItem>
                    {branches.map((b: any) => (
                      <SelectItem key={b.id} value={b.id}>{b.branch_name} ({b.branch_code})</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2 border-t pt-3">
                <Label className="text-sm font-semibold">Additional Branches</Label>
                <p className="text-xs text-muted-foreground">
                  Doctor will also be available at these branches (Mon–Sat, 09:00–18:00 default schedule).
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {branches
                    .filter((b: any) => b.id !== defaultBranchId)
                    .map((b: any) => (
                      <label key={b.id} className="flex items-center gap-2 p-2 rounded border cursor-pointer hover:bg-muted/50">
                        <Checkbox
                          checked={extraBranchIds.has(b.id)}
                          onCheckedChange={() => toggleExtra(b.id)}
                        />
                        <span className="text-sm">{b.branch_name}</span>
                      </label>
                    ))}
                  {branches.filter((b: any) => b.id !== defaultBranchId).length === 0 && (
                    <p className="text-xs text-muted-foreground col-span-2">No additional branches available.</p>
                  )}
                </div>
              </div>
            </>
          )}
        </div>

        <div className="border-t pt-4">
          <CredentialsManager
            subjectType="doctor"
            subjectId={doctor?.id}
            clinicId={clinicId}
            title="Licence & Certificate Copies"
            description="Medical licence, council registration, degree certificates and ID proof."
          />
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>Cancel</Button>
          <Button onClick={handleSave} disabled={saving}>{saving ? 'Saving…' : 'Save Changes'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
