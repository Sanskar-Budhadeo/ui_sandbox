import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Search, Loader2, Eye, Shield, FileText } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useClinicAdminAuth } from '../hooks/useClinicAdminAuth';
import { useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';

const TRACKED_TABLES = ['invoices', 'invoice_items', 'inventory_items', 'stock_consumption', 'patient_consents', 'derma_case_sheets', 'prescriptions'];

export default function AuditTrailViewer() {
  const { clinicId } = useClinicAdminAuth();
  const [tableFilter, setTableFilter] = useState<string>('all');
  const [actionFilter, setActionFilter] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedEntry, setSelectedEntry] = useState<any>(null);
  const [page, setPage] = useState(0);
  const PAGE_SIZE = 50;

  const { data: entries = [], isLoading } = useQuery({
    queryKey: ['audit-trail', tableFilter, actionFilter, searchTerm, page],
    queryFn: async () => {
      let query = supabase
        .from('comprehensive_audit_trail')
        .select('*')
        .order('changed_at', { ascending: false })
        .range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1);

      if (tableFilter !== 'all') query = query.eq('table_name', tableFilter);
      if (actionFilter !== 'all') query = query.eq('action', actionFilter);
      if (searchTerm) query = query.ilike('record_id', `%${searchTerm}%`);

      const { data, error } = await query;
      if (error) throw error;
      return data || [];
    },
  });

  // Fetch user names for changed_by
  const userIds = [...new Set(entries.map((e: any) => e.changed_by).filter(Boolean))];
  const { data: userProfiles = {} } = useQuery({
    queryKey: ['audit-users', userIds.join(',')],
    queryFn: async () => {
      if (!userIds.length) return {};
      const { data } = await supabase
        .from('profiles')
        .select('id, full_name')
        .in('id', userIds);
      return (data || []).reduce((acc: any, p: any) => ({ ...acc, [p.id]: p.full_name }), {});
    },
    enabled: userIds.length > 0,
  });

  const getActionBadge = (action: string) => {
    switch (action) {
      case 'INSERT': return <Badge className="bg-scoring-excellent text-white">INSERT</Badge>;
      case 'UPDATE': return <Badge className="bg-blue-100 text-blue-700">UPDATE</Badge>;
      case 'DELETE': return <Badge variant="destructive">DELETE</Badge>;
      default: return <Badge variant="outline">{action}</Badge>;
    }
  };

  const renderDiff = (entry: any) => {
    if (!entry) return null;
    const changedFields = entry.changed_fields || [];
    const oldData = entry.old_data || {};
    const newData = entry.new_data || {};

    if (entry.action === 'INSERT') {
      return (
        <div className="space-y-2">
          <h4 className="font-medium text-sm text-scoring-excellent">New Record</h4>
          <pre className="text-xs bg-muted p-3 rounded overflow-x-auto max-h-[400px]">
            {JSON.stringify(newData, null, 2)}
          </pre>
        </div>
      );
    }

    if (entry.action === 'DELETE') {
      return (
        <div className="space-y-2">
          <h4 className="font-medium text-sm text-destructive">Deleted Record</h4>
          <pre className="text-xs bg-muted p-3 rounded overflow-x-auto max-h-[400px]">
            {JSON.stringify(oldData, null, 2)}
          </pre>
        </div>
      );
    }

    // UPDATE - show diff
    return (
      <div className="space-y-3">
        <h4 className="font-medium text-sm">Changed Fields ({changedFields.length})</h4>
        {changedFields.length > 0 ? (
          <div className="space-y-2">
            {changedFields.map((field: string) => (
              <div key={field} className="border rounded p-3">
                <p className="font-mono text-xs font-semibold mb-1">{field}</p>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="bg-red-50 dark:bg-red-950/30 p-2 rounded">
                    <span className="text-muted-foreground">Old:</span>
                    <pre className="mt-1 whitespace-pre-wrap break-all">{JSON.stringify(oldData[field], null, 2) || 'null'}</pre>
                  </div>
                  <div className="bg-green-50 dark:bg-green-950/30 p-2 rounded">
                    <span className="text-muted-foreground">New:</span>
                    <pre className="mt-1 whitespace-pre-wrap break-all">{JSON.stringify(newData[field], null, 2) || 'null'}</pre>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            <div>
              <h5 className="text-xs font-medium mb-1 text-destructive">Before</h5>
              <pre className="text-xs bg-muted p-3 rounded overflow-x-auto max-h-[300px]">{JSON.stringify(oldData, null, 2)}</pre>
            </div>
            <div>
              <h5 className="text-xs font-medium mb-1 text-scoring-excellent">After</h5>
              <pre className="text-xs bg-muted p-3 rounded overflow-x-auto max-h-[300px]">{JSON.stringify(newData, null, 2)}</pre>
            </div>
          </div>
        )}
      </div>
    );
  };

  if (!clinicId) return <div className="text-center py-12 text-muted-foreground">Loading...</div>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="sr-only">
          <Shield className="h-6 w-6" />
          Comprehensive Audit Trail
        </h1>
        <p className="text-muted-foreground">Track all changes to critical clinical and financial records</p>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center gap-3 flex-wrap">
            <Select value={tableFilter} onValueChange={(v) => { setTableFilter(v); setPage(0); }}>
              <SelectTrigger className="w-[180px]"><SelectValue placeholder="All Tables" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Tables</SelectItem>
                {TRACKED_TABLES.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={actionFilter} onValueChange={(v) => { setActionFilter(v); setPage(0); }}>
              <SelectTrigger className="w-[140px]"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Actions</SelectItem>
                <SelectItem value="INSERT">INSERT</SelectItem>
                <SelectItem value="UPDATE">UPDATE</SelectItem>
                <SelectItem value="DELETE">DELETE</SelectItem>
              </SelectContent>
            </Select>
            <Input
              placeholder="Search by record ID..."
              className="max-w-[200px]"
              value={searchTerm}
              onChange={(e) => { setSearchTerm(e.target.value); setPage(0); }}
            />
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex justify-center py-8"><Loader2 className="h-6 w-6 animate-spin" /></div>
          ) : entries.length === 0 ? (
            <div className="text-center py-12">
              <FileText className="h-12 w-12 mx-auto text-muted-foreground mb-3" />
              <p className="text-muted-foreground">No audit entries found</p>
            </div>
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Timestamp</TableHead>
                    <TableHead>Table</TableHead>
                    <TableHead>Action</TableHead>
                    <TableHead>Record</TableHead>
                    <TableHead>Changed By</TableHead>
                    <TableHead>Fields</TableHead>
                    <TableHead></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {entries.map((entry: any) => (
                    <TableRow key={entry.id}>
                      <TableCell className="text-xs">{format(new Date(entry.changed_at), 'dd MMM yyyy HH:mm:ss')}</TableCell>
                      <TableCell><Badge variant="outline" className="font-mono text-xs">{entry.table_name}</Badge></TableCell>
                      <TableCell>{getActionBadge(entry.action)}</TableCell>
                      <TableCell className="font-mono text-xs max-w-[120px] truncate">{entry.record_id}</TableCell>
                      <TableCell className="text-sm">{(userProfiles as any)[entry.changed_by] || <span className="text-muted-foreground">System</span>}</TableCell>
                      <TableCell>
                        {entry.changed_fields?.length > 0 && (
                          <span className="text-xs text-muted-foreground">{entry.changed_fields.length} fields</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <Button variant="ghost" size="sm" onClick={() => setSelectedEntry(entry)}>
                          <Eye className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>

              <div className="flex justify-between items-center mt-4">
                <Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage(p => p - 1)}>Previous</Button>
                <span className="text-sm text-muted-foreground">Page {page + 1}</span>
                <Button variant="outline" size="sm" disabled={entries.length < PAGE_SIZE} onClick={() => setPage(p => p + 1)}>Next</Button>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Diff Detail Dialog */}
      <Dialog open={!!selectedEntry} onOpenChange={() => setSelectedEntry(null)}>
        <DialogContent className="max-w-3xl max-h-[80vh]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              Audit Detail
              {selectedEntry && getActionBadge(selectedEntry.action)}
            </DialogTitle>
          </DialogHeader>
          <ScrollArea className="max-h-[60vh]">
            <div className="space-y-4 p-1">
              {selectedEntry && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
                    <div>
                      <span className="text-muted-foreground">Table:</span>
                      <p className="font-mono font-medium">{selectedEntry.table_name}</p>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Record ID:</span>
                      <p className="font-mono text-xs">{selectedEntry.record_id}</p>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Changed By:</span>
                      <p>{(userProfiles as any)[selectedEntry.changed_by] || 'System'}</p>
                    </div>
                  </div>
                  {renderDiff(selectedEntry)}
                </>
              )}
            </div>
          </ScrollArea>
        </DialogContent>
      </Dialog>
    </div>
  );
}
