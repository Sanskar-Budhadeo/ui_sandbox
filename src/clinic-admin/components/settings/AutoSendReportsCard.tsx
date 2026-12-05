import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useClinicReportAutoSend } from '@/hooks/useClinicReportAutoSend';
import { useClinicSettingsPermission } from '@/clinic-admin/hooks/useClinicSettingsPermission';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import {
  Send,
  Loader2,
  CheckCircle2,
  Clock,
  RotateCcw,
  Building2,
  ShieldAlert,
} from 'lucide-react';

interface AutoSendReportsCardProps {
  clinicId: string;
}

interface BranchOption {
  id: string;
  branch_name: string;
}

export function AutoSendReportsCard({ clinicId }: AutoSendReportsCardProps) {
  const [selectedBranchId, setSelectedBranchId] = useState<string>('all');
  const branchIdParam = selectedBranchId === 'all' ? null : selectedBranchId;

  const { state, isLoading, setAutoSend, isUpdating } = useClinicReportAutoSend(clinicId, branchIdParam);
  const { canEdit, loading: permissionLoading } = useClinicSettingsPermission(clinicId);

  // Query branches
  const { data: branches = [] } = useQuery<BranchOption[]>({
    queryKey: ['clinic-branches-reports-select', clinicId],
    enabled: !!clinicId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('clinic_branches')
        .select('id, branch_name')
        .eq('clinic_id', clinicId)
        .eq('is_active', true)
        .order('branch_name');
      if (error) throw error;
      return (data as BranchOption[]) || [];
    },
  });

  const handleToggle = async (checked: boolean) => {
    if (!canEdit) return;
    await setAutoSend(checked);
  };

  const handleResetToDefault = async () => {
    if (!canEdit || !branchIdParam) return;
    await setAutoSend(null);
  };

  const isEnabled = state?.effective_enabled ?? true;
  const isOverridden = state?.is_overridden ?? false;

  return (
    <Card className="w-full border-border shadow-sm">
      <CardHeader>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="space-y-1">
            <CardTitle className="text-xl flex items-center gap-2">
              <Send className="h-5 w-5 text-primary" />
              Auto-Send Reports to Patient
            </CardTitle>
            <CardDescription>
              Configure automatic patient delivery for completed AI scans and diagnostic reports.
            </CardDescription>
          </div>

          {branches.length > 0 && (
            <div className="flex items-center gap-2">
              <Label htmlFor="branch-select-reports" className="text-xs font-medium text-muted-foreground whitespace-nowrap">
                Scope:
              </Label>
              <Select value={selectedBranchId} onValueChange={setSelectedBranchId}>
                <SelectTrigger id="branch-select-reports" className="w-[200px] h-9 text-xs">
                  <SelectValue placeholder="Select scope" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Branches (Clinic Default)</SelectItem>
                  {branches.map((b) => (
                    <SelectItem key={b.id} value={b.id}>
                      Branch: {b.branch_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
        </div>
      </CardHeader>

      <CardContent className="space-y-5">
        {isLoading || permissionLoading ? (
          <div className="flex items-center justify-center p-8 text-sm text-muted-foreground gap-2">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading report auto-send settings…
          </div>
        ) : (
          <>
            {/* Branch override status banner */}
            {branchIdParam && (
              <div className="flex items-center justify-between rounded-lg border border-muted bg-muted/30 px-3 py-2 text-xs">
                <div className="flex items-center gap-2">
                  <Building2 className="h-4 w-4 text-muted-foreground" />
                  <span>
                    {isOverridden ? (
                      <span className="font-medium text-foreground">
                        Custom override active for this branch
                      </span>
                    ) : (
                      <span className="text-muted-foreground">
                        Inheriting clinic default setting (
                        {state?.clinic_default ? 'Auto-Dispatch' : 'Manual Hold'}
                        )
                      </span>
                    )}
                  </span>
                </div>
                {isOverridden && canEdit && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={handleResetToDefault}
                    disabled={isUpdating}
                    className="h-7 px-2 text-xs text-primary hover:text-primary"
                  >
                    <RotateCcw className="h-3 w-3 mr-1" />
                    Reset to Clinic Default
                  </Button>
                )}
              </div>
            )}

            {/* Toggle Area */}
            <div
              className={`rounded-xl border p-4 transition-all ${
                isEnabled
                  ? 'border-green-200 bg-green-50/30 dark:border-green-950 dark:bg-green-950/10'
                  : 'border-amber-200 bg-amber-50/30 dark:border-amber-950 dark:bg-amber-950/10'
              }`}
            >
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1.5 flex-1">
                  <div className="flex items-center gap-2">
                    <Label htmlFor="auto-send-toggle" className="text-base font-semibold cursor-pointer">
                      Auto-Send Reports to Patient
                    </Label>
                    {isEnabled ? (
                      <Badge className="bg-green-600 hover:bg-green-600 text-white gap-1 text-[11px] font-medium">
                        <CheckCircle2 className="h-3 w-3" /> Auto-Dispatch Active
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="border-amber-500 text-amber-700 dark:text-amber-400 gap-1 text-[11px] font-medium">
                        <Clock className="h-3 w-3" /> EMR Review Gate (Manual Release)
                      </Badge>
                    )}
                  </div>

                  <p className="text-xs text-muted-foreground leading-relaxed">
                    {isEnabled ? (
                      <span>
                        <strong className="text-foreground">Automatic dispatch after report completion: </strong>
                        AI scan reports are sent directly to patients via WhatsApp and Email immediately after scan analysis completes.
                      </span>
                    ) : (
                      <span>
                        <strong className="text-foreground">Held in EMR for doctor review: </strong>
                        Completed reports are held securely in the patient&apos;s chart. No reports or notifications are dispatched until a doctor or clinical staff reviews and manually releases them.
                      </span>
                    )}
                  </p>
                </div>

                <div className="flex items-center gap-2 pt-1">
                  {isUpdating && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
                  <Switch
                    id="auto-send-toggle"
                    checked={isEnabled}
                    disabled={!canEdit || isUpdating}
                    onCheckedChange={handleToggle}
                  />
                </div>
              </div>

              {!canEdit && (
                <div className="mt-3 flex items-center gap-2 rounded-md bg-muted px-3 py-1.5 text-xs text-muted-foreground">
                  <ShieldAlert className="h-3.5 w-3.5 text-muted-foreground" />
                  <span>Admin access required to modify report delivery rules.</span>
                </div>
              )}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
