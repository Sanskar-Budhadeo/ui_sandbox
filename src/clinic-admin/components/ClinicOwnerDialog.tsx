/**
 * Checklist step: assign the clinic owner.
 *
 * The owner is promoted from a doctor already created for this clinic; if none
 * exists yet, the dialog links straight into the doctor onboarding wizard.
 */
import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Loader2, ShieldCheck, UserPlus, Crown } from 'lucide-react';

interface DoctorOption {
  user_id: string;
  full_name: string | null;
  email: string | null;
}

interface ClinicOwnerDialogProps {
  open: boolean;
  clinicId: string;
  onClose: () => void;
  onChanged: () => void;
}

export function ClinicOwnerDialog({ open, clinicId, onClose, onChanged }: ClinicOwnerDialogProps) {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);
  const [doctors, setDoctors] = useState<DoctorOption[]>([]);
  const [ownerIds, setOwnerIds] = useState<string[]>([]);
  const [nameMap, setNameMap] = useState<
    Record<string, { full_name: string | null; email: string | null }>
  >({});

  const load = useCallback(async () => {
    setLoading(true);
    const [docRes, ownerRes] = await Promise.all([
      supabase.from('doctor_profiles').select('user_id').eq('clinic_id', clinicId),
      supabase
        .from('clinic_admins')
        .select('user_id')
        .eq('clinic_id', clinicId)
        .eq('admin_role', 'owner'),
    ]);
    if (docRes.error) toast.error(`Could not load doctors: ${docRes.error.message}`);

    const doctorIds = ((docRes.data as { user_id: string }[]) || [])
      .map((d) => d.user_id)
      .filter(Boolean);
    const owners = ((ownerRes.data as { user_id: string }[]) || []).map((r) => r.user_id);
    const allIds = Array.from(new Set([...doctorIds, ...owners]));

    let names: Record<string, { full_name: string | null; email: string | null }> = {};
    if (allIds.length) {
      const { data: profs } = await supabase
        .from('profiles')
        .select('id, full_name, email')
        .in('id', allIds);
      names = Object.fromEntries(
        ((profs as { id: string; full_name: string | null; email: string | null }[]) || []).map(
          (p) => [p.id, { full_name: p.full_name, email: p.email }]
        )
      );
    }

    setDoctors(
      doctorIds
        .map((id) => ({
          user_id: id,
          full_name: names[id]?.full_name ?? null,
          email: names[id]?.email ?? null,
        }))
        .sort((a, b) => (a.full_name || '').localeCompare(b.full_name || ''))
    );
    setOwnerIds(owners);
    setNameMap(names);
    setLoading(false);
  }, [clinicId]);

  useEffect(() => {
    if (open) load();
  }, [open, load]);

  const assign = async (userId: string) => {
    setSaving(userId);
    const { error } = await supabase
      .from('clinic_admins')
      .insert({ clinic_id: clinicId, user_id: userId, admin_role: 'owner' });
    setSaving(null);
    if (error) {
      toast.error(
        error.code === '23505' || error.message.includes('duplicate')
          ? 'This user is already the clinic owner.'
          : `Could not assign owner: ${error.message}`
      );
      return;
    }
    toast.success('Clinic owner assigned.');
    await load();
    onChanged();
  };

  const remove = async (userId: string) => {
    setSaving(userId);
    const { error } = await supabase
      .from('clinic_admins')
      .delete()
      .eq('clinic_id', clinicId)
      .eq('user_id', userId)
      .eq('admin_role', 'owner');
    setSaving(null);
    if (error) {
      toast.error(`Could not remove owner: ${error.message}`);
      return;
    }
    toast.success('Owner role removed.');
    await load();
    onChanged();
  };

  const available = doctors.filter((d) => !ownerIds.includes(d.user_id));

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Crown className="h-4 w-4 text-primary" />
            Clinic owner
          </DialogTitle>
          <DialogDescription>
            Promote one of this clinic&apos;s doctors to owner, or create a new doctor first through
            the onboarding wizard.
          </DialogDescription>
        </DialogHeader>

        {loading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <div className="space-y-4">
            <div className="space-y-2">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Current owners
              </p>
              {ownerIds.length === 0 ? (
                <p className="rounded-lg border border-scoring-average/40 bg-muted/40 p-3 text-sm">
                  No owner assigned yet — this is mandatory before go-live.
                </p>
              ) : (
                ownerIds.map((id) => {
                  const doc = doctors.find((d) => d.user_id === id) ?? {
                    user_id: id,
                    full_name: nameMap[id]?.full_name ?? null,
                    email: nameMap[id]?.email ?? null,
                  };
                  return (
                    <div
                      key={id}
                      className="flex items-center justify-between gap-3 rounded-lg border border-border p-3"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">
                          {doc?.full_name || 'Clinic user'}
                        </p>
                        <p className="truncate text-xs text-muted-foreground">
                          {doc?.email || id}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <Badge variant="default" className="text-[10px] uppercase">
                          Owner
                        </Badge>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 text-xs"
                          disabled={saving === id}
                          onClick={() => remove(id)}
                        >
                          Remove
                        </Button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <div className="space-y-2">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Doctors in this clinic
              </p>
              {available.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No further doctors available. Create a doctor first, then assign the owner role.
                </p>
              ) : (
                <div className="max-h-[38vh] space-y-2 overflow-y-auto">
                  {available.map((d) => (
                    <div
                      key={d.user_id}
                      className="flex items-center justify-between gap-3 rounded-lg border border-border p-3"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">{d.full_name || 'Doctor'}</p>
                        <p className="truncate text-xs text-muted-foreground">{d.email}</p>
                      </div>
                      <Button
                        size="sm"
                        className="h-8 shrink-0 text-xs"
                        disabled={!!saving}
                        onClick={() => assign(d.user_id)}
                      >
                        {saving === d.user_id ? (
                          <Loader2 className="mr-1.5 h-3 w-3 animate-spin" />
                        ) : (
                          <ShieldCheck className="mr-1.5 h-3 w-3" />
                        )}
                        Make owner
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        <DialogFooter className="gap-2 sm:justify-between">
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              onClose();
              navigate('/clinic-admin/doctor-onboarding');
            }}
          >
            <UserPlus className="mr-1.5 h-4 w-4" />
            Create new doctor
          </Button>
          <Button variant="ghost" size="sm" onClick={onClose}>
            Done
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
