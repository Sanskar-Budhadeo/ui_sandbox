import React from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Skeleton } from '@/components/ui/skeleton';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { History, Lock, Unlock, RefreshCw, Shield } from 'lucide-react';

interface DeviceAuditLogDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  deviceId: string;
}

export const DeviceAuditLogDialog: React.FC<DeviceAuditLogDialogProps> = ({
  open,
  onOpenChange,
  deviceId
}) => {
  const { data: auditLogs, isLoading } = useQuery({
    queryKey: ['device-audit-log', deviceId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('kiosk_device_audit_log')
        .select(`
          *,
          performer:profiles!kiosk_device_audit_log_performed_by_fkey(full_name, email)
        `)
        .eq('kiosk_device_id', deviceId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      return data;
    },
    enabled: open && !!deviceId
  });

  const getActionIcon = (action: string) => {
    switch (action) {
      case 'bound':
        return <Lock className="h-4 w-4" />;
      case 'unbound':
      case 'unlocked':
        return <Unlock className="h-4 w-4" />;
      case 'transferred':
        return <RefreshCw className="h-4 w-4" />;
      case 'locked':
        return <Shield className="h-4 w-4" />;
      default:
        return <History className="h-4 w-4" />;
    }
  };

  const getActionBadgeVariant = (action: string): "default" | "secondary" | "destructive" | "outline" => {
    switch (action) {
      case 'bound':
      case 'locked':
        return 'destructive';
      case 'unbound':
      case 'unlocked':
        return 'secondary';
      case 'transferred':
        return 'default';
      default:
        return 'outline';
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[80vh]">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <History className="h-5 w-5 text-muted-foreground" />
            <div>
              <DialogTitle>Device Audit Log</DialogTitle>
              <DialogDescription>
                Complete history of device binding and security changes
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="overflow-auto">
          {isLoading ? (
            <div className="space-y-2">
              {[1, 2, 3, 4, 5].map(i => <Skeleton key={i} className="h-16" />)}
            </div>
          ) : auditLogs && auditLogs.length > 0 ? (
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Action</TableHead>
                    <TableHead>Details</TableHead>
                    <TableHead>Performed By</TableHead>
                    <TableHead>Timestamp</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {auditLogs.map((log: any) => (
                    <TableRow key={log.id}>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          {getActionIcon(log.action)}
                          <Badge variant={getActionBadgeVariant(log.action)}>
                            {log.action}
                          </Badge>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="space-y-1 text-sm">
                          {log.old_device_uuid && (
                            <div>
                              <span className="text-muted-foreground">Old UUID: </span>
                              <span className="font-mono text-xs">{log.old_device_uuid.substring(0, 8)}...</span>
                            </div>
                          )}
                          {log.new_device_uuid && (
                            <div>
                              <span className="text-muted-foreground">New UUID: </span>
                              <span className="font-mono text-xs">{log.new_device_uuid.substring(0, 8)}...</span>
                            </div>
                          )}
                          {log.reason && (
                            <div className="text-muted-foreground italic">
                              "{log.reason}"
                            </div>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        {log.performer ? (
                          <div>
                            <p className="font-medium text-sm">{log.performer.full_name}</p>
                            <p className="text-xs text-muted-foreground">{log.performer.email}</p>
                          </div>
                        ) : (
                          <span className="text-muted-foreground text-sm">System</span>
                        )}
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {new Date(log.created_at).toLocaleString()}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : (
            <div className="text-center py-12 text-muted-foreground">
              <History className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>No audit log entries found for this device.</p>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};