import React, { useState } from 'react';
import { Pencil, Loader2 } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useClinicAdminAuth } from '@/shared/hooks/useClinicAdminAuth';
import { composePatientFullName, splitPatientFullName } from '@/lib/patients/patientNameParts';
import { toast } from 'sonner';

export const EditPatientNameButton: React.FC<{ patientId: string; currentName: string }> = ({ patientId, currentName }) => {
  const { clinicId } = useClinicAdminAuth();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [parts, setParts] = useState(() => splitPatientFullName(currentName));
  const [saving, setSaving] = useState(false);
  if (!clinicId) return null;

  const fullName = composePatientFullName(parts);

  const save = async () => {
    if (!parts.firstName.trim() || fullName.length < 2) return;
    setSaving(true);
    const { error } = await (supabase.rpc as any)('update_clinic_patient_name', { p_patient_id: patientId, p_clinic_id: clinicId, p_new_name: fullName });
    setSaving(false);
    if (error) return toast.error(error.message || 'Could not update name');
    toast.success('Patient name updated');
    setOpen(false);
    qc.invalidateQueries();
    setTimeout(() => window.location.reload(), 300);
  };

  return (
    <>
      <Button variant="ghost" size="icon" className="h-6 w-6 shrink-0" aria-label="Edit name" onClick={() => { setParts(splitPatientFullName(currentName)); setOpen(true); }}>
        <Pencil className="h-3.5 w-3.5" />
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>Edit patient name</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1 min-w-0">
                <Label htmlFor="edit-patient-first" className="text-xs font-medium">
                  First Name <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="edit-patient-first"
                  value={parts.firstName}
                  onChange={(e) => setParts((prev) => ({ ...prev, firstName: e.target.value }))}
                  placeholder="First name"
                  maxLength={50}
                  autoComplete="given-name"
                  autoFocus
                />
              </div>
              <div className="space-y-1 min-w-0">
                <Label htmlFor="edit-patient-middle" className="text-xs font-medium">
                  Middle Name
                </Label>
                <Input
                  id="edit-patient-middle"
                  value={parts.middleName}
                  onChange={(e) => setParts((prev) => ({ ...prev, middleName: e.target.value }))}
                  placeholder="Optional"
                  maxLength={50}
                  autoComplete="additional-name"
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label htmlFor="edit-patient-last" className="text-xs font-medium">
                Last Name
              </Label>
              <Input
                id="edit-patient-last"
                value={parts.lastName}
                onChange={(e) => setParts((prev) => ({ ...prev, lastName: e.target.value }))}
                placeholder="Last name (optional)"
                maxLength={50}
                autoComplete="family-name"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={save} disabled={saving || !parts.firstName.trim() || fullName.length < 2 || fullName === currentName.trim()}>
              {saving && <Loader2 className="h-4 w-4 animate-spin mr-1" />}Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};
