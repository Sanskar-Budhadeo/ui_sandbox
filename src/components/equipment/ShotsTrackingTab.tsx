import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { supabase } from '@/integrations/supabase/client';
import { useClinicAdminAuth } from '@/clinic-admin/hooks/useClinicAdminAuth';
import { useBranchFilter } from '@/clinic-admin/hooks/useBranchFilter';
import { useQuery } from '@tanstack/react-query';
import { Zap, AlertTriangle, Plus, History } from 'lucide-react';
import { LogShotsDialog } from './LogShotsDialog';
import { format } from 'date-fns';
import { cn } from '@/lib/utils';

export default function ShotsTrackingTab() {
  const { clinicId } = useClinicAdminAuth();
  const { selectedBranchId } = useBranchFilter();
  const [logDialog, setLogDialog] = useState<{ open: boolean; resource: any | null }>({ open: false, resource: null });

  const { data: equipment = [], isLoading, refetch } = useQuery({
    queryKey: ['equipment-shots', clinicId, selectedBranchId],
    queryFn: async () => {
      if (!clinicId) return [];
      let query = supabase
        .from('clinic_resources')
        .select('*')
        .eq('clinic_id', clinicId)
        .in('resource_type', ['equipment', 'machine']);
      if (selectedBranchId) query = query.eq('branch_id', selectedBranchId);
      const { data, error } = await query;
      if (error) throw error;
      return data || [];
    },
    enabled: !!clinicId,
  });

  const { data: recentLogs = [] } = useQuery({
    queryKey: ['shot-logs-recent', clinicId],
    queryFn: async () => {
      if (!clinicId) return [];
      const resourceIds = equipment.map(e => e.id);
      if (resourceIds.length === 0) return [];
      const { data, error } = await supabase
        .from('equipment_shot_logs')
        .select('*')
        .in('resource_id', resourceIds)
        .order('created_at', { ascending: false })
        .limit(20);
      if (error) throw error;
      return data || [];
    },
    enabled: equipment.length > 0,
  });

  const equipmentWithShots = equipment.filter((e: any) => e.total_shot_capacity);

  return (
    <div className="space-y-6">
      {/* Equipment Shot Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {equipmentWithShots.length === 0 ? (
          <Card className="col-span-full">
            <CardContent className="py-12 text-center">
              <Zap className="h-10 w-10 mx-auto text-muted-foreground mb-3" />
              <p className="text-muted-foreground">No equipment with shot capacity configured</p>
              <p className="text-sm text-muted-foreground mt-1">Edit equipment in Resource Setup to add shot capacity</p>
            </CardContent>
          </Card>
        ) : (
          equipmentWithShots.map((eq: any) => {
            const remaining = eq.total_shot_capacity - (eq.shots_used || 0);
            const usedPercent = eq.total_shot_capacity > 0 ? ((eq.shots_used || 0) / eq.total_shot_capacity) * 100 : 0;
            const isLow = eq.shot_alert_threshold && remaining <= eq.shot_alert_threshold;

            return (
              <Card key={eq.id} className={cn('relative overflow-hidden', isLow && 'border-scoring-poor/50')}>
                {isLow && (
                  <div className="absolute top-0 left-0 right-0 h-1 bg-scoring-poor" />
                )}
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-sm font-medium">{eq.resource_name}</CardTitle>
                    {isLow && (
                      <Badge variant="destructive" className="text-[10px] gap-1">
                        <AlertTriangle className="h-3 w-3" />
                        Low
                      </Badge>
                    )}
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div>
                    <div className="flex justify-between text-xs text-muted-foreground mb-1">
                      <span>{(eq.shots_used || 0).toLocaleString()} used</span>
                      <span>{remaining.toLocaleString()} remaining</span>
                    </div>
                    <Progress value={usedPercent} className="h-2" />
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-muted-foreground">Total: {eq.total_shot_capacity.toLocaleString()}</span>
                    {eq.cartridge_info && (
                      <span className="text-muted-foreground truncate max-w-[120px]">{eq.cartridge_info}</span>
                    )}
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    className="w-full"
                    onClick={() => setLogDialog({ open: true, resource: eq })}
                  >
                    <Plus className="h-3.5 w-3.5 mr-1" />
                    Log Shots
                  </Button>
                </CardContent>
              </Card>
            );
          })
        )}
      </div>

      {/* Recent Shot Logs */}
      {recentLogs.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm flex items-center gap-2">
              <History className="h-4 w-4" />
              Recent Shot Logs
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {recentLogs.map((log: any) => {
                const eq = equipment.find((e: any) => e.id === log.resource_id);
                return (
                  <div key={log.id} className="flex items-center justify-between py-2 border-b last:border-0 text-sm">
                    <div>
                      <span className="font-medium">{eq?.resource_name || 'Unknown'}</span>
                      {log.notes && <span className="text-muted-foreground ml-2">— {log.notes}</span>}
                    </div>
                    <div className="flex items-center gap-3">
                      <Badge variant="outline">{log.shots_used} shots</Badge>
                      <span className="text-xs text-muted-foreground">{format(new Date(log.created_at), 'dd MMM, HH:mm')}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {logDialog.resource && (
        <LogShotsDialog
          open={logDialog.open}
          onOpenChange={(open) => setLogDialog({ open, resource: open ? logDialog.resource : null })}
          resourceId={logDialog.resource.id}
          resourceName={logDialog.resource.resource_name}
          totalCapacity={logDialog.resource.total_shot_capacity}
          currentUsed={logDialog.resource.shots_used || 0}
          onSuccess={() => refetch()}
        />
      )}
    </div>
  );
}
