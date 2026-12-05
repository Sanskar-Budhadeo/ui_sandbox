import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { Building2, Loader2, Lock } from 'lucide-react';
import { useBranchMode } from '@/hooks/useBranchMode';

interface BranchModeCardProps {
  clinicId: string;
  /** Rendered without the Card chrome when false (for use inside existing cards/dialogs). */
  withCard?: boolean;
}

/**
 * Enable / disable branch features for a clinic. Available to clinic admins
 * (their own clinic) and super admins (any clinic) — same underlying field.
 */
export function BranchModeCard({ clinicId, withCard = true }: BranchModeCardProps) {
  const queryClient = useQueryClient();
  const { branchMode, branchCount, isMultiBranch, loading } = useBranchMode(clinicId);
  const [saving, setSaving] = useState(false);

  const isChecked = isMultiBranch || branchMode === 'multi';

  const handleToggle = async (enabled: boolean) => {
    if (!enabled && branchCount > 1) {
      // Blocked — don't call the DB. The tooltip already explains why.
      return;
    }
    setSaving(true);
    try {
      const { error } = await supabase
        .from('clinics')
        .update({ branch_mode: enabled ? 'multi' : 'auto', updated_at: new Date().toISOString() })
        .eq('id', clinicId);
      if (error) throw error;
      await queryClient.invalidateQueries({ queryKey: ['branch-mode', clinicId] });
      await queryClient.invalidateQueries({ queryKey: ['clinic-bootstrap'] });
      await queryClient.invalidateQueries({ queryKey: ['admin-clinics'] });
      toast.success(enabled ? 'Branch mode enabled' : 'Single-location mode enabled');
    } catch (error: any) {
      toast.error(error.message || 'Failed to update branch mode');
    } finally {
      setSaving(false);
    }
  };

  const body = (
    <div className="space-y-3">
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-1">
          <Label htmlFor={`branch-mode-${clinicId}`} className="text-body-sm font-medium">
            Enable branch features
          </Label>
          <p className="text-body-xs text-muted-foreground max-w-md">
            Turn on to show branch selectors, branch columns and Branch Management everywhere.
            Turn off for a single-location clinic to keep the interface clean — all data keeps
            its branch behind the scenes.
          </p>
        </div>
        <div className="flex items-center gap-2 pt-1">
          {(saving || loading) && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
          {branchCount > 1 && isChecked ? (
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <div className="flex items-center gap-1.5 text-muted-foreground cursor-not-allowed">
                    <Lock className="h-3.5 w-3.5" />
                    <Switch
                      id={`branch-mode-${clinicId}`}
                      checked={true}
                      disabled={true}
                      aria-label="Branch mode locked — multiple branches active"
                    />
                  </div>
                </TooltipTrigger>
                <TooltipContent side="left" className="max-w-xs text-xs">
                  Locked: this clinic has {branchCount} active branches. Deactivate extra branches
                  in Branch Management before disabling branch mode.
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          ) : (
            <Switch
              id={`branch-mode-${clinicId}`}
              checked={isChecked}
              disabled={saving || loading}
              onCheckedChange={handleToggle}
            />
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="outline" className="gap-1">
          <Building2 className="h-3 w-3" />
          {branchCount} active {branchCount === 1 ? 'branch' : 'branches'}
        </Badge>
        <Badge variant={isChecked ? 'default' : 'secondary'}>
          {isChecked ? 'Branch features visible' : 'Branch features hidden'}
        </Badge>
      </div>

      {branchCount > 1 ? (
        <p className="text-body-xs text-muted-foreground">
          Branch mode is active for this clinic across its {branchCount} active branches.
        </p>
      ) : (
        <p className="text-body-xs text-muted-foreground">
          {isChecked 
            ? 'Branch features are enabled. Branch selectors and branch management are active.'
            : 'Single-location mode is active. Interface is simplified with branch options hidden.'}
        </p>
      )}
    </div>
  );

  if (!withCard) return body;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-heading-sm">
          <Building2 className="h-4 w-4 text-primary" />
          Branch Mode
        </CardTitle>
        <CardDescription>
          Single location or multiple branches — controls whether branch options appear across the
          portals.
        </CardDescription>
      </CardHeader>
      <CardContent>{body}</CardContent>
    </Card>
  );
}
