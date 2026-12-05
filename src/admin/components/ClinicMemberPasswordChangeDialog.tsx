import React, { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  KeyRound,
  ShieldAlert,
  ShieldCheck,
  Building2,
  UserCheck,
  Search,
  Copy,
  Check,
  Eye,
  EyeOff,
  Loader2,
} from 'lucide-react';
import { toast } from 'sonner';
import { extractFunctionError } from '@/lib/supabaseFunctionError';

interface ClinicMemberItem {
  user_id: string;
  full_name: string;
  email: string;
  role: string;
  clinic_id: string;
  clinic_name: string;
}

interface ClinicMemberPasswordChangeDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  preselectedClinicId?: string | null;
}

export const ClinicMemberPasswordChangeDialog: React.FC<ClinicMemberPasswordChangeDialogProps> = ({
  open,
  onOpenChange,
  preselectedClinicId,
}) => {
  const [clinics, setClinics] = useState<{ id: string; clinic_name: string }[]>([]);
  const [selectedClinicId, setSelectedClinicId] = useState<string>(preselectedClinicId || 'all');
  const [searchQuery, setSearchQuery] = useState('');
  const [members, setMembers] = useState<ClinicMemberItem[]>([]);
  const [loadingMembers, setLoadingMembers] = useState(false);
  const [selectedMember, setSelectedMember] = useState<ClinicMemberItem | null>(null);

  const [resetMode, setResetMode] = useState<'auto' | 'custom'>('auto');
  const [customPassword, setCustomPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCustomPassword, setShowCustomPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [generatedPassword, setGeneratedPassword] = useState('');
  const [showResult, setShowResult] = useState(false);
  const [copiedPassword, setCopiedPassword] = useState(false);

  // Load clinics list
  useEffect(() => {
    if (!open) return;
    (async () => {
      const { data } = await supabase
        .from('clinics')
        .select('id, clinic_name')
        .order('clinic_name');
      setClinics((data as any[]) || []);
    })();
  }, [open]);

  // Load members whenever selectedClinicId or open changes
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoadingMembers(true);

    (async () => {
      try {
        const memberMap = new Map<string, ClinicMemberItem>();

        // 1. Doctors query
        let docQ = supabase
          .from('doctor_profiles')
          .select('user_id, clinic_id, clinics(clinic_name)');
        if (selectedClinicId && selectedClinicId !== 'all') {
          docQ = docQ.eq('clinic_id', selectedClinicId);
        }
        const { data: doctors } = await docQ;

        // 2. Staff query
        let staffQ = supabase
          .from('branch_staff')
          .select('user_id, clinic_id, staff_role, clinics(clinic_name)');
        if (selectedClinicId && selectedClinicId !== 'all') {
          staffQ = staffQ.eq('clinic_id', selectedClinicId);
        }
        const { data: staff } = await staffQ;

        // 3. Clinic admins query
        let adminQ = supabase
          .from('clinic_admins')
          .select('user_id, clinic_id, admin_role, clinics(clinic_name)');
        if (selectedClinicId && selectedClinicId !== 'all') {
          adminQ = adminQ.eq('clinic_id', selectedClinicId);
        }
        const { data: clinicAdmins } = await adminQ;

        // Gather all user IDs to fetch profile full_name and email
        const userIds = [
          ...(doctors || []).map((d: any) => d.user_id),
          ...(staff || []).map((s: any) => s.user_id),
          ...(clinicAdmins || []).map((a: any) => a.user_id),
        ].filter(Boolean);

        const uniqueUserIds = [...new Set(userIds)];
        let profilesMap = new Map<string, { full_name: string; email: string }>();

        if (uniqueUserIds.length > 0) {
          // Batch fetch profiles in chunks of 500
          for (let i = 0; i < uniqueUserIds.length; i += 500) {
            const chunk = uniqueUserIds.slice(i, i + 500);
            const { data: profs } = await supabase
              .from('profiles')
              .select('id, full_name, email')
              .in('id', chunk);
            (profs || []).forEach((p: any) => {
              profilesMap.set(p.id, { full_name: p.full_name || 'Member', email: p.email || '' });
            });
          }
        }

        // Populate doctors
        (doctors || []).forEach((d: any) => {
          if (!d.user_id) return;
          const prof = profilesMap.get(d.user_id);
          memberMap.set(d.user_id, {
            user_id: d.user_id,
            full_name: prof?.full_name ? (prof.full_name.startsWith('Dr.') ? prof.full_name : `Dr. ${prof.full_name}`) : 'Doctor',
            email: prof?.email || '',
            role: 'Doctor',
            clinic_id: d.clinic_id,
            clinic_name: d.clinics?.clinic_name || 'Clinic',
          });
        });

        // Populate staff
        (staff || []).forEach((s: any) => {
          if (!s.user_id || memberMap.has(s.user_id)) return;
          const prof = profilesMap.get(s.user_id);
          memberMap.set(s.user_id, {
            user_id: s.user_id,
            full_name: prof?.full_name || 'Staff',
            email: prof?.email || '',
            role: s.staff_role ? `Staff (${s.staff_role.replace(/_/g, ' ')})` : 'Staff',
            clinic_id: s.clinic_id,
            clinic_name: s.clinics?.clinic_name || 'Clinic',
          });
        });

        // Populate admins
        (clinicAdmins || []).forEach((a: any) => {
          if (!a.user_id || memberMap.has(a.user_id)) return;
          const prof = profilesMap.get(a.user_id);
          memberMap.set(a.user_id, {
            user_id: a.user_id,
            full_name: prof?.full_name || 'Clinic Manager',
            email: prof?.email || '',
            role: a.admin_role ? `Clinic Admin (${a.admin_role})` : 'Clinic Admin',
            clinic_id: a.clinic_id,
            clinic_name: a.clinics?.clinic_name || 'Clinic',
          });
        });

        if (!cancelled) {
          setMembers(Array.from(memberMap.values()));
        }
      } catch (err) {
        console.error('Failed to load clinic members:', err);
      } finally {
        if (!cancelled) setLoadingMembers(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [open, selectedClinicId]);

  const filteredMembers = members.filter((m) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      m.full_name.toLowerCase().includes(q) ||
      m.email.toLowerCase().includes(q) ||
      m.clinic_name.toLowerCase().includes(q) ||
      m.role.toLowerCase().includes(q)
    );
  });

  const handleReset = async () => {
    if (!selectedMember) {
      toast.error('Select a clinic member first');
      return;
    }

    if (resetMode === 'custom') {
      if (!customPassword || customPassword.length < 8) {
        toast.error('New password must be at least 8 characters');
        return;
      }
      if (customPassword !== confirmPassword) {
        toast.error('Passwords do not match');
        return;
      }
    }

    setIsSubmitting(true);
    try {
      const payload: { user_id: string; new_password?: string } = {
        user_id: selectedMember.user_id,
      };
      if (resetMode === 'custom') {
        payload.new_password = customPassword.trim();
      }

      const { data, error } = await supabase.functions.invoke('reset-user-password', {
        body: payload,
      });

      if (error) {
        const errorMsg = await extractFunctionError(error);
        throw new Error(errorMsg);
      }
      if (data?.error) throw new Error(data.error);

      setGeneratedPassword(data.temporary_password || customPassword);
      setShowResult(true);
      toast.success(data.message || 'Password updated successfully');
    } catch (err: any) {
      toast.error(err.message || 'Failed to update member password');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleClose = () => {
    setShowResult(false);
    setGeneratedPassword('');
    setCustomPassword('');
    setConfirmPassword('');
    setShowCustomPassword(false);
    setSelectedMember(null);
    setSearchQuery('');
    setResetMode('auto');
    onOpenChange(false);
  };

  const handleCopyPassword = async () => {
    await navigator.clipboard.writeText(generatedPassword);
    setCopiedPassword(true);
    toast.success('Password copied to clipboard');
    setTimeout(() => setCopiedPassword(false), 2000);
  };

  return (
    <>
      {/* Main Dialog */}
      <Dialog open={open && !showResult} onOpenChange={handleClose}>
        <DialogContent className="max-w-xl max-h-[85vh] flex flex-col overflow-hidden">
          <DialogHeader className="shrink-0">
            <DialogTitle className="flex items-center gap-2">
              <KeyRound className="h-5 w-5 text-primary" />
              Emergency / Officer Password Change
            </DialogTitle>
            <DialogDescription>
              Securely update passwords for clinic members (doctors, staff, receptionists, clinic managers).
            </DialogDescription>
          </DialogHeader>

          <Alert className="border-amber-200 bg-amber-50 dark:bg-amber-950/20 text-amber-800 dark:text-amber-200 shrink-0">
            <ShieldAlert className="h-4 w-4 text-amber-600" />
            <AlertDescription className="text-xs leading-relaxed">
              To protect clinic integrity and prevent data leaks, this action is restricted to verified clinic members only, and every reset is recorded in the platform security audit log.
            </AlertDescription>
          </Alert>

          <div className="flex-1 overflow-y-auto space-y-4 py-2 pr-1">
            {/* Step 1: Filter & Choose Clinic Member */}
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <Label className="text-xs font-semibold uppercase text-muted-foreground">Filter by Clinic</Label>
                  <Select value={selectedClinicId} onValueChange={setSelectedClinicId}>
                    <SelectTrigger className="mt-1 text-xs">
                      <SelectValue placeholder="All Clinics" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Clinics</SelectItem>
                      {clinics.map((c) => (
                        <SelectItem key={c.id} value={c.id}>
                          {c.clinic_name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label className="text-xs font-semibold uppercase text-muted-foreground">Search Member</Label>
                  <div className="relative mt-1">
                    <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                    <Input
                      placeholder="Name, email, or role..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="pl-8 text-xs h-9"
                    />
                  </div>
                </div>
              </div>

              {/* Members Selection List */}
              <div className="rounded-lg border bg-muted/20 overflow-hidden">
                <div className="bg-muted/50 px-3 py-1.5 border-b text-[11px] font-semibold uppercase tracking-wider text-muted-foreground flex justify-between">
                  <span>Available Clinic Members</span>
                  <span>{filteredMembers.length} found</span>
                </div>

                <div className="max-h-40 overflow-y-auto divide-y divide-border">
                  {loadingMembers ? (
                    <div className="p-4 text-center text-xs text-muted-foreground flex items-center justify-center gap-2">
                      <Loader2 className="h-4 w-4 animate-spin" /> Loading clinic members...
                    </div>
                  ) : filteredMembers.length === 0 ? (
                    <div className="p-4 text-center text-xs text-muted-foreground">
                      No matching clinic members found.
                    </div>
                  ) : (
                    filteredMembers.map((m) => {
                      const isSelected = selectedMember?.user_id === m.user_id;
                      return (
                        <div
                          key={m.user_id}
                          onClick={() => setSelectedMember(m)}
                          className={`p-2.5 flex items-center justify-between text-xs cursor-pointer transition-colors ${
                            isSelected ? 'bg-primary/10 border-l-4 border-l-primary' : 'hover:bg-muted/40'
                          }`}
                        >
                          <div className="min-w-0 pr-2">
                            <p className="font-medium text-foreground truncate">{m.full_name}</p>
                            <p className="text-muted-foreground text-[11px] font-mono truncate">{m.email || 'No email'}</p>
                          </div>
                          <div className="text-right shrink-0">
                            <span className="inline-block px-2 py-0.5 rounded-full bg-muted text-[10px] font-medium">
                              {m.role}
                            </span>
                            <p className="text-[10px] text-muted-foreground truncate max-w-[120px]">{m.clinic_name}</p>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>

            {/* Step 2: Selected Member Summary & Password Settings */}
            {selectedMember && (
              <div className="space-y-3 pt-2 border-t">
                <div className="rounded-lg border bg-primary/5 p-3 flex items-start justify-between">
                  <div>
                    <p className="text-xs text-primary font-semibold uppercase">Target Member</p>
                    <p className="text-sm font-semibold">{selectedMember.full_name}</p>
                    <p className="text-xs font-mono text-muted-foreground">{selectedMember.email}</p>
                  </div>
                  <div className="text-right">
                    <span className="text-xs font-medium text-primary">{selectedMember.role}</span>
                    <p className="text-xs text-muted-foreground">{selectedMember.clinic_name}</p>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label className="text-xs font-semibold uppercase text-muted-foreground">Password Action</Label>
                  <RadioGroup value={resetMode} onValueChange={(v: 'auto' | 'custom') => setResetMode(v)} className="grid grid-cols-2 gap-2">
                    <label
                      htmlFor="officer-mode-auto"
                      className={`flex items-center gap-2 rounded-lg border p-2.5 cursor-pointer text-xs font-medium transition-colors ${
                        resetMode === 'auto' ? 'border-primary bg-primary/5 text-primary' : 'hover:bg-muted/50'
                      }`}
                    >
                      <RadioGroupItem value="auto" id="officer-mode-auto" />
                      <span>Auto-Generate Temporary</span>
                    </label>

                    <label
                      htmlFor="officer-mode-custom"
                      className={`flex items-center gap-2 rounded-lg border p-2.5 cursor-pointer text-xs font-medium transition-colors ${
                        resetMode === 'custom' ? 'border-primary bg-primary/5 text-primary' : 'hover:bg-muted/50'
                      }`}
                    >
                      <RadioGroupItem value="custom" id="officer-mode-custom" />
                      <span>Set Specific Password</span>
                    </label>
                  </RadioGroup>
                </div>

                {resetMode === 'custom' && (
                  <div className="space-y-3 rounded-lg border p-3 bg-muted/20">
                    <div className="space-y-1">
                      <Label htmlFor="officer-custom-pw" className="text-xs font-medium">New Password (min 8 chars)</Label>
                      <div className="relative">
                        <Input
                          id="officer-custom-pw"
                          type={showCustomPassword ? 'text' : 'password'}
                          placeholder="Enter new password"
                          value={customPassword}
                          onChange={(e) => setCustomPassword(e.target.value)}
                          className="pr-10 text-xs font-mono h-9"
                        />
                        <button
                          type="button"
                          onClick={() => setShowCustomPassword(!showCustomPassword)}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                          title={showCustomPassword ? 'Hide password' : 'Show password'}
                        >
                          {showCustomPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <Label htmlFor="officer-confirm-pw" className="text-xs font-medium">Confirm Password</Label>
                      <Input
                        id="officer-confirm-pw"
                        type={showCustomPassword ? 'text' : 'password'}
                        placeholder="Re-enter password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        className="text-xs font-mono h-9"
                      />
                      {customPassword && confirmPassword && customPassword !== confirmPassword && (
                        <p className="text-[11px] text-destructive">Passwords do not match</p>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t shrink-0">
            <Button variant="outline" size="sm" onClick={handleClose} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button
              size="sm"
              onClick={handleReset}
              disabled={
                !selectedMember ||
                isSubmitting ||
                (resetMode === 'custom' && (!customPassword || customPassword.length < 8 || customPassword !== confirmPassword))
              }
            >
              {isSubmitting && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              {resetMode === 'custom' ? 'Change Password' : 'Reset Password'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Result Dialog */}
      {showResult && (
        <Dialog open={showResult} onOpenChange={handleClose}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-emerald-600">
                <ShieldCheck className="h-5 w-5" />
                Password Successfully Changed
              </DialogTitle>
              <DialogDescription>
                {resetMode === 'custom'
                  ? `Password for ${selectedMember?.full_name} has been set. Share this securely with the clinic member.`
                  : `A temporary password has been created for ${selectedMember?.full_name}. They must update it upon login.`}
              </DialogDescription>
            </DialogHeader>

            <Alert className="bg-muted">
              <AlertDescription className="space-y-3">
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground uppercase font-semibold">Clinic Member Email:</p>
                  <p className="font-mono text-sm">{selectedMember?.email}</p>
                </div>

                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground uppercase font-semibold">
                    {resetMode === 'custom' ? 'Configured Password:' : 'New Temporary Password:'}
                  </p>
                  <div className="flex items-center gap-2">
                    <code className="flex-1 rounded bg-background px-3 py-2 text-sm font-mono border">
                      {generatedPassword}
                    </code>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={handleCopyPassword}
                      title="Copy Password"
                    >
                      {copiedPassword ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
                    </Button>
                  </div>
                </div>
              </AlertDescription>
            </Alert>

            <p className="text-xs text-muted-foreground">
              Audit log entry written for clinic: <span className="font-medium text-foreground">{selectedMember?.clinic_name}</span>.
            </p>

            <div className="flex justify-end">
              <Button onClick={handleClose}>Done</Button>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
};

