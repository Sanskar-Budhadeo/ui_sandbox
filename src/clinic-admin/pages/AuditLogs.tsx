import React, { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useClinicAdminHeaderActions } from '../hooks/useClinicAdminHeaderActions';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { format } from 'date-fns';
import { Search, Download, Clock, User, Activity, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';

interface AuditLog {
  id: string;
  action_type: string;
  entity_type: string;
  entity_id: string | null;
  user_id: string | null;
  old_values: any;
  new_values: any;
  metadata: any;
  ip_address: string | null;
  created_at: string;
}

export default function AuditLogs() {
  const [searchTerm, setSearchTerm] = useState('');
  const [actionFilter, setActionFilter] = useState<string>('all');
  const [entityFilter, setEntityFilter] = useState<string>('all');
  const [dateFilter, setDateFilter] = useState<string>('7days');

  const { data: logs, isLoading, refetch } = useQuery({
    queryKey: ['audit-logs', actionFilter, entityFilter, dateFilter],
    queryFn: async () => {
      let query = supabase
        .from('audit_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(500);

      if (actionFilter !== 'all') {
        query = query.eq('action_type', actionFilter);
      }

      if (entityFilter !== 'all') {
        query = query.eq('entity_type', entityFilter);
      }

      // Date filtering
      const now = new Date();
      if (dateFilter === '24hours') {
        query = query.gte('created_at', new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString());
      } else if (dateFilter === '7days') {
        query = query.gte('created_at', new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString());
      } else if (dateFilter === '30days') {
        query = query.gte('created_at', new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString());
      }

      const { data, error } = await query;
      if (error) throw error;
      return data as AuditLog[];
    }
  });

  // Show who did it by name, never by internal account number.
  const userIds = Array.from(new Set((logs || []).map(l => l.user_id).filter(Boolean))) as string[];
  const { data: userNames = {} } = useQuery({
    queryKey: ['audit-log-users', userIds.join(',')],
    enabled: userIds.length > 0,
    queryFn: async () => {
      const { data } = await supabase.from('profiles').select('id, full_name, email').in('id', userIds);
      return Object.fromEntries((data || []).map((p: any) => [p.id, p.full_name || p.email || 'Staff member'])) as Record<string, string>;
    },
  });

  const filteredLogs = logs?.filter(log => {
    if (!searchTerm) return true;
    const search = searchTerm.toLowerCase();
    return (
      log.action_type.toLowerCase().includes(search) ||
      log.entity_type.toLowerCase().includes(search) ||
      log.entity_id?.toLowerCase().includes(search) ||
      (log.user_id ? userNames[log.user_id] || '' : '').toLowerCase().includes(search)
    );
  });


  const exportToCSV = () => {
    if (!filteredLogs?.length) {
      toast.error('No logs to export');
      return;
    }

    const headers = ['Timestamp', 'Action', 'Entity Type', 'Entity ID', 'User ID', 'IP Address'];
    const rows = filteredLogs.map(log => [
      format(new Date(log.created_at), 'yyyy-MM-dd HH:mm:ss'),
      log.action_type,
      log.entity_type,
      log.entity_id || '',
      log.user_id || '',
      log.ip_address || ''
    ]);

    const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `audit-logs-${format(new Date(), 'yyyy-MM-dd')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Audit logs exported');
  };

  const getActionBadgeVariant = (action: string) => {
    if (action.includes('create') || action.includes('insert')) return 'default';
    if (action.includes('update')) return 'secondary';
    if (action.includes('delete')) return 'destructive';
    return 'outline';
  };

  return (
    <div className="space-y-6">
      {/* Actions sit inside the page so they stay aligned when embedded in Settings (KAN-79) */}
      <div className="relative z-0 flex min-w-0 flex-wrap items-center justify-end gap-2">
        <Button variant="outline" size="sm" onClick={() => refetch()}>
          <RefreshCw className="h-4 w-4 mr-2" />
          Refresh
        </Button>
        <Button variant="outline" size="sm" onClick={exportToCSV}>
          <Download className="h-4 w-4 mr-2" />
          Export
        </Button>
      </div>

      {/* Filters */}
      <Card className="p-4">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2 flex-1 min-w-[200px]">
            <Search className="h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search logs..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="flex-1"
            />
          </div>
          
          <Select value={actionFilter} onValueChange={setActionFilter}>
            <SelectTrigger className="w-[150px]">
              <SelectValue placeholder="Action Type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Actions</SelectItem>
              <SelectItem value="create">Create</SelectItem>
              <SelectItem value="update">Update</SelectItem>
              <SelectItem value="delete">Delete</SelectItem>
              <SelectItem value="login">Login</SelectItem>
              <SelectItem value="logout">Logout</SelectItem>
            </SelectContent>
          </Select>

          <Select value={entityFilter} onValueChange={setEntityFilter}>
            <SelectTrigger className="w-[150px]">
              <SelectValue placeholder="Entity Type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Entities</SelectItem>
              <SelectItem value="patient">Patient</SelectItem>
              <SelectItem value="appointment">Appointment</SelectItem>
              <SelectItem value="invoice">Invoice</SelectItem>
              <SelectItem value="prescription">Prescription</SelectItem>
              <SelectItem value="token">Token</SelectItem>
            </SelectContent>
          </Select>

          <Select value={dateFilter} onValueChange={setDateFilter}>
            <SelectTrigger className="w-[150px]">
              <SelectValue placeholder="Time Range" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="24hours">Last 24 Hours</SelectItem>
              <SelectItem value="7days">Last 7 Days</SelectItem>
              <SelectItem value="30days">Last 30 Days</SelectItem>
              <SelectItem value="all">All Time</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </Card>

      {/* Logs List */}
      <Card>
        <div className="divide-y">
          {isLoading ? (
            <div className="p-8 text-center text-muted-foreground">Loading audit logs...</div>
          ) : filteredLogs?.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground">
              <Activity className="h-12 w-12 mx-auto mb-4 opacity-20" />
              <p>No audit logs found</p>
            </div>
          ) : (
            filteredLogs?.map((log) => (
              <div key={log.id} className="p-4 hover:bg-muted/50 transition-colors">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 space-y-1">
                    <div className="flex items-center gap-2">
                      <Badge variant={getActionBadgeVariant(log.action_type)}>
                        {log.action_type}
                      </Badge>
                      <span className="text-sm font-medium">{log.entity_type}</span>
                    </div>
                    
                    <div className="flex items-center gap-4 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {format(new Date(log.created_at), 'MMM d, yyyy h:mm a')}
                      </span>
                      {log.user_id && (
                        <span className="flex items-center gap-1">
                          <User className="h-3 w-3" />
                          {userNames[log.user_id] || 'Staff member'}
                        </span>
                      )}
                      {log.ip_address && (
                        <span className="font-mono">{log.ip_address}</span>
                      )}
                    </div>

                    {log.metadata && Object.keys(log.metadata).length > 0 && (
                      <div className="mt-2 text-xs bg-muted/50 rounded p-2 font-mono">
                        {JSON.stringify(log.metadata, null, 2).slice(0, 200)}
                        {JSON.stringify(log.metadata).length > 200 && '...'}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </Card>

      {/* Summary Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="p-4 text-center">
          <p className="text-2xl font-bold">{filteredLogs?.length || 0}</p>
          <p className="text-sm text-muted-foreground">Total Events</p>
        </Card>
        <Card className="p-4 text-center">
          <p className="text-2xl font-bold">
            {filteredLogs?.filter(l => l.action_type.includes('create')).length || 0}
          </p>
          <p className="text-sm text-muted-foreground">Creates</p>
        </Card>
        <Card className="p-4 text-center">
          <p className="text-2xl font-bold">
            {filteredLogs?.filter(l => l.action_type.includes('update')).length || 0}
          </p>
          <p className="text-sm text-muted-foreground">Updates</p>
        </Card>
        <Card className="p-4 text-center">
          <p className="text-2xl font-bold">
            {filteredLogs?.filter(l => l.action_type.includes('delete')).length || 0}
          </p>
          <p className="text-sm text-muted-foreground">Deletes</p>
        </Card>
      </div>
    </div>
  );
}
