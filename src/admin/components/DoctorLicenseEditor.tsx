import { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { useQuery } from '@tanstack/react-query';

interface DoctorLicenseEditorProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  doctorId: string;
  currentLicense: {
    max_branches: number;
    max_kiosks: number;
    license_tier: string;
    license_expires_at?: string;
    license_notes?: string;
  };
  onSuccess: () => void;
}

export const DoctorLicenseEditor = ({
  open,
  onOpenChange,
  doctorId,
  currentLicense,
  onSuccess,
}: DoctorLicenseEditorProps) => {
  const [tier, setTier] = useState(currentLicense.license_tier);
  const [maxBranches, setMaxBranches] = useState(currentLicense.max_branches);
  const [maxKiosks, setMaxKiosks] = useState(currentLicense.max_kiosks);
  const [expiresAt, setExpiresAt] = useState(
    currentLicense.license_expires_at ? format(new Date(currentLicense.license_expires_at), 'yyyy-MM-dd') : ''
  );
  const [notes, setNotes] = useState(currentLicense.license_notes || '');
  const [reason, setReason] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  // Fetch license tiers from database
  const { data: tiers } = useQuery({
    queryKey: ['license-tiers'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('license_tiers')
        .select('*')
        .eq('is_active', true)
        .order('display_order');
      
      if (error) throw error;
      return data as Array<{
        tier_name: string;
        tier_label: string;
        max_branches: number;
        max_kiosks: number;
      }>;
    },
  });

  useEffect(() => {
    setTier(currentLicense.license_tier);
    setMaxBranches(currentLicense.max_branches);
    setMaxKiosks(currentLicense.max_kiosks);
    setExpiresAt(
      currentLicense.license_expires_at ? format(new Date(currentLicense.license_expires_at), 'yyyy-MM-dd') : ''
    );
    setNotes(currentLicense.license_notes || '');
    setReason('');
  }, [open, currentLicense]);

  const handleTierChange = (newTier: string) => {
    setTier(newTier);
    const selectedTier = tiers?.find(t => t.tier_name === newTier);
    if (selectedTier) {
      setMaxBranches(selectedTier.max_branches);
      setMaxKiosks(selectedTier.max_kiosks);
    }
  };

  const handleSave = async () => {
    if (!reason) {
      toast.error('Please provide a reason for this license change');
      return;
    }

    setIsSaving(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      // Record history
      await supabase.from('doctor_license_history').insert({
        doctor_id: doctorId,
        changed_by: user.id,
        previous_max_branches: currentLicense.max_branches,
        new_max_branches: maxBranches,
        previous_max_kiosks: currentLicense.max_kiosks,
        new_max_kiosks: maxKiosks,
        previous_tier: currentLicense.license_tier,
        new_tier: tier,
        change_reason: reason,
      });

      // Update doctor profile
      const { error } = await supabase
        .from('doctor_profiles')
        .update({
          max_branches: maxBranches,
          max_kiosks: maxKiosks,
          license_tier: tier,
          license_expires_at: expiresAt || null,
          license_notes: notes || null,
        })
        .eq('user_id', doctorId);

      if (error) throw error;

      toast.success('License updated successfully');
      onSuccess();
      onOpenChange(false);
    } catch (error) {
      console.error('Error updating license:', error);
      toast.error('Failed to update license');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Edit Doctor License</DialogTitle>
          <DialogDescription>
            Update the doctor's license tier and quotas. Changes will be logged for audit purposes.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label htmlFor="tier">License Tier</Label>
            <Select value={tier} onValueChange={handleTierChange}>
              <SelectTrigger id="tier">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {tiers?.map((t) => (
                  <SelectItem key={t.tier_name} value={t.tier_name}>
                    {t.tier_label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="maxBranches">Max Branches</Label>
              <Input
                id="maxBranches"
                type="number"
                min="1"
                value={maxBranches}
                onChange={(e) => setMaxBranches(parseInt(e.target.value) || 1)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="maxKiosks">Max Kiosks</Label>
              <Input
                id="maxKiosks"
                type="number"
                min="1"
                value={maxKiosks}
                onChange={(e) => setMaxKiosks(parseInt(e.target.value) || 1)}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="expiresAt">License Expiry Date (Optional)</Label>
            <Input
              id="expiresAt"
              type="date"
              value={expiresAt}
              onChange={(e) => setExpiresAt(e.target.value)}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="notes">License Notes (Optional)</Label>
            <Textarea
              id="notes"
              placeholder="Internal notes about this license..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={3}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="reason" className="text-destructive">
              Reason for Change (Required) *
            </Label>
            <Textarea
              id="reason"
              placeholder="Explain why you're making this license change..."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={3}
              required
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isSaving}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={isSaving || !reason}>
            {isSaving ? 'Saving...' : 'Save Changes'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
