import { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

interface LicenseTier {
  id: string;
  tier_name: string;
  tier_label: string;
  max_branches: number;
  max_kiosks: number;
  display_order: number;
  is_active: boolean;
  description: string | null;
}

interface LicenseTierEditorProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tier: LicenseTier | null;
  onSuccess: () => void;
}

export const LicenseTierEditor = ({
  open,
  onOpenChange,
  tier,
  onSuccess,
}: LicenseTierEditorProps) => {
  const [tierName, setTierName] = useState('');
  const [tierLabel, setTierLabel] = useState('');
  const [maxBranches, setMaxBranches] = useState(1);
  const [maxKiosks, setMaxKiosks] = useState(1);
  const [displayOrder, setDisplayOrder] = useState(0);
  const [isActive, setIsActive] = useState(true);
  const [description, setDescription] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (tier) {
      setTierName(tier.tier_name);
      setTierLabel(tier.tier_label);
      setMaxBranches(tier.max_branches);
      setMaxKiosks(tier.max_kiosks);
      setDisplayOrder(tier.display_order);
      setIsActive(tier.is_active);
      setDescription(tier.description || '');
    } else {
      setTierName('');
      setTierLabel('');
      setMaxBranches(1);
      setMaxKiosks(1);
      setDisplayOrder(0);
      setIsActive(true);
      setDescription('');
    }
  }, [tier, open]);

  const handleSave = async () => {
    if (!tierName || !tierLabel) {
      toast.error('Tier name and label are required');
      return;
    }

    setIsSaving(true);
    try {
      const tierData = {
        tier_name: tierName.toLowerCase().replace(/\s+/g, '_'),
        tier_label: tierLabel,
        max_branches: maxBranches,
        max_kiosks: maxKiosks,
        display_order: displayOrder,
        is_active: isActive,
        description: description || null,
      };

      if (tier) {
        // Update existing tier
        const { error } = await supabase
          .from('license_tiers')
          .update(tierData)
          .eq('id', tier.id);

        if (error) throw error;
        toast.success('License tier updated successfully');
      } else {
        // Create new tier
        const { error } = await supabase
          .from('license_tiers')
          .insert(tierData);

        if (error) throw error;
        toast.success('License tier created successfully');
      }

      onSuccess();
    } catch (error) {
      console.error('Error saving license tier:', error);
      toast.error('Failed to save license tier');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{tier ? 'Edit' : 'Add'} License Tier</DialogTitle>
          <DialogDescription>
            Configure the license tier settings for doctor quotas
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label htmlFor="tierName">Tier Name (Internal)</Label>
            <Input
              id="tierName"
              placeholder="e.g., professional"
              value={tierName}
              onChange={(e) => setTierName(e.target.value)}
              disabled={!!tier}
            />
            <p className="text-body-xs text-muted-foreground">
              Internal identifier (lowercase, underscores only)
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="tierLabel">Tier Label (Display)</Label>
            <Input
              id="tierLabel"
              placeholder="e.g., Professional (3 branches, 5 kiosks)"
              value={tierLabel}
              onChange={(e) => setTierLabel(e.target.value)}
            />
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
            <Label htmlFor="displayOrder">Display Order</Label>
            <Input
              id="displayOrder"
              type="number"
              min="0"
              value={displayOrder}
              onChange={(e) => setDisplayOrder(parseInt(e.target.value) || 0)}
            />
            <p className="text-body-xs text-muted-foreground">
              Lower numbers appear first
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">Description</Label>
            <Textarea
              id="description"
              placeholder="Brief description of this tier..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
            />
          </div>

          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label htmlFor="isActive">Active Status</Label>
              <p className="text-body-xs text-muted-foreground">
                Inactive tiers won't appear in the license editor
              </p>
            </div>
            <Switch
              id="isActive"
              checked={isActive}
              onCheckedChange={setIsActive}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isSaving}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={isSaving}>
            {isSaving ? 'Saving...' : 'Save Tier'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
