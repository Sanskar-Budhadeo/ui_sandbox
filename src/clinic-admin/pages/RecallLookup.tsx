import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Search, AlertTriangle, Package, Users, Plus, Loader2, ShieldAlert } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useClinicAdminAuth } from '../hooks/useClinicAdminAuth';
import { useToast } from '@/hooks/use-toast';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';

interface AffectedPatient {
  patient_id: string;
  patient_name: string;
  batch_number: string;
  consumed_at: string;
  quantity_used: number;
  item_name: string;
}

export default function RecallLookup() {
  const { clinicId } = useClinicAdminAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [searchBatch, setSearchBatch] = useState('');
  const [searchResults, setSearchResults] = useState<AffectedPatient[]>([]);
  const [searching, setSearching] = useState(false);
  const [createAlertOpen, setCreateAlertOpen] = useState(false);
  const [alertForm, setAlertForm] = useState({
    batch_number: '',
    product_name: '',
    recall_reason: '',
    severity: 'medium' as string,
  });

  // Fetch existing recall alerts
  const { data: recallAlerts = [], isLoading: loadingAlerts } = useQuery({
    queryKey: ['recall-alerts', clinicId],
    queryFn: async () => {
      if (!clinicId) return [];
      const { data, error } = await supabase
        .from('product_recall_alerts')
        .select('*')
        .eq('clinic_id', clinicId)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data || [];
    },
    enabled: !!clinicId,
  });

  const handleSearch = async () => {
    if (!searchBatch.trim() || !clinicId) return;
    setSearching(true);
    try {
      const { data, error } = await supabase
        .from('stock_consumption')
        .select(`
          patient_id,
          batch_number,
          consumed_at,
          quantity_used,
          inventory_items (item_name)
        `)
        .eq('clinic_id', clinicId)
        .ilike('batch_number', `%${searchBatch.trim()}%`);

      if (error) throw error;

      // Get patient names
      const patientIds = [...new Set((data || []).map(d => d.patient_id).filter(Boolean))];
      let profileMap: Record<string, string> = {};
      if (patientIds.length > 0) {
        const { data: profiles } = await supabase
          .from('profiles')
          .select('id, full_name')
          .in('id', patientIds as string[]);
        profileMap = (profiles || []).reduce((acc, p) => ({ ...acc, [p.id]: p.full_name || 'Unknown' }), {} as Record<string, string>);
      }

      setSearchResults((data || []).filter(d => d.patient_id).map(d => ({
        patient_id: d.patient_id!,
        patient_name: profileMap[d.patient_id!] || 'Unknown',
        batch_number: d.batch_number || '',
        consumed_at: d.consumed_at || '',
        quantity_used: d.quantity_used,
        item_name: (d.inventory_items as any)?.item_name || 'Unknown',
      })));
    } catch (error: any) {
      toast({ title: 'Search failed', description: error.message, variant: 'destructive' });
    } finally {
      setSearching(false);
    }
  };

  const createAlert = useMutation({
    mutationFn: async () => {
      if (!clinicId) throw new Error('No clinic');
      const { error } = await supabase
        .from('product_recall_alerts')
        .insert({
          clinic_id: clinicId,
          batch_number: alertForm.batch_number,
          product_name: alertForm.product_name,
          recall_reason: alertForm.recall_reason,
          severity: alertForm.severity,
          affected_patients_count: searchResults.length,
        });
      if (error) throw error;
    },
    onSuccess: () => {
      toast({ title: 'Recall alert created' });
      setCreateAlertOpen(false);
      setAlertForm({ batch_number: '', product_name: '', recall_reason: '', severity: 'medium' });
      queryClient.invalidateQueries({ queryKey: ['recall-alerts'] });
    },
    onError: (err: any) => toast({ title: 'Failed', description: err.message, variant: 'destructive' }),
  });

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'critical': return 'destructive';
      case 'high': return 'destructive';
      case 'medium': return 'default';
      default: return 'secondary';
    }
  };

  if (!clinicId) return <div className="text-center py-12 text-muted-foreground">Loading...</div>;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="sr-only">
            <ShieldAlert className="h-6 w-6 text-destructive" />
            Product Recall & Batch Lookup
          </h1>
          <p className="text-muted-foreground">Search by batch number to find affected patients for recalls</p>
        </div>
        <Button onClick={() => setCreateAlertOpen(true)}>
          <Plus className="h-4 w-4 mr-2" />
          Create Recall Alert
        </Button>
      </div>

      {/* Search Section */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Search className="h-5 w-5" />
            Batch Number Search
          </CardTitle>
          <CardDescription>Enter a batch number to find all patients who received products from that batch</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex gap-3">
            <Input
              placeholder="Enter batch number (e.g., LOT-2026-001)"
              value={searchBatch}
              onChange={(e) => setSearchBatch(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
              className="max-w-md"
            />
            <Button onClick={handleSearch} disabled={searching || !searchBatch.trim()}>
              {searching ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Search className="h-4 w-4 mr-2" />}
              Search
            </Button>
          </div>

          {searchResults.length > 0 && (
            <div className="mt-6 space-y-4">
              <div className="flex items-center gap-4">
                <Badge variant="outline" className="text-base px-3 py-1">
                  <Users className="h-4 w-4 mr-2" />
                  {searchResults.length} patient{searchResults.length !== 1 ? 's' : ''} affected
                </Badge>
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => {
                    setAlertForm(prev => ({
                      ...prev,
                      batch_number: searchBatch,
                      product_name: searchResults[0]?.item_name || '',
                    }));
                    setCreateAlertOpen(true);
                  }}
                >
                  <AlertTriangle className="h-4 w-4 mr-2" />
                  Create Recall Alert for this Batch
                </Button>
              </div>

              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Patient</TableHead>
                    <TableHead>Product</TableHead>
                    <TableHead>Batch</TableHead>
                    <TableHead>Qty Used</TableHead>
                    <TableHead>Date Used</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {searchResults.map((r, i) => (
                    <TableRow key={i}>
                      <TableCell className="font-medium">{r.patient_name}</TableCell>
                      <TableCell>{r.item_name}</TableCell>
                      <TableCell><Badge variant="outline">{r.batch_number}</Badge></TableCell>
                      <TableCell>{r.quantity_used}</TableCell>
                      <TableCell>{r.consumed_at ? format(new Date(r.consumed_at), 'dd MMM yyyy') : '-'}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}

          {searchResults.length === 0 && searchBatch && !searching && (
            <p className="mt-4 text-sm text-muted-foreground">No records found for this batch number.</p>
          )}
        </CardContent>
      </Card>

      {/* Active Recall Alerts */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-amber-500" />
            Active Recall Alerts
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loadingAlerts ? (
            <div className="flex justify-center py-8"><Loader2 className="h-6 w-6 animate-spin" /></div>
          ) : recallAlerts.length === 0 ? (
            <p className="text-center py-8 text-muted-foreground">No active recall alerts</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Product</TableHead>
                  <TableHead>Batch</TableHead>
                  <TableHead>Severity</TableHead>
                  <TableHead>Reason</TableHead>
                  <TableHead>Affected</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Created</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {recallAlerts.map((alert: any) => (
                  <TableRow key={alert.id}>
                    <TableCell className="font-medium">{alert.product_name}</TableCell>
                    <TableCell><Badge variant="outline">{alert.batch_number}</Badge></TableCell>
                    <TableCell>
                      <Badge variant={getSeverityColor(alert.severity)}>{alert.severity}</Badge>
                    </TableCell>
                    <TableCell className="max-w-[200px] truncate">{alert.recall_reason}</TableCell>
                    <TableCell>{alert.affected_patients_count}</TableCell>
                    <TableCell><Badge variant="outline">{alert.status}</Badge></TableCell>
                    <TableCell>{format(new Date(alert.created_at), 'dd MMM yyyy')}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Create Alert Dialog */}
      <Dialog open={createAlertOpen} onOpenChange={setCreateAlertOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create Product Recall Alert</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium">Batch Number</label>
              <Input value={alertForm.batch_number} onChange={(e) => setAlertForm(prev => ({ ...prev, batch_number: e.target.value }))} />
            </div>
            <div>
              <label className="text-sm font-medium">Product Name</label>
              <Input value={alertForm.product_name} onChange={(e) => setAlertForm(prev => ({ ...prev, product_name: e.target.value }))} />
            </div>
            <div>
              <label className="text-sm font-medium">Severity</label>
              <Select value={alertForm.severity} onValueChange={(v) => setAlertForm(prev => ({ ...prev, severity: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="low">Low</SelectItem>
                  <SelectItem value="medium">Medium</SelectItem>
                  <SelectItem value="high">High</SelectItem>
                  <SelectItem value="critical">Critical</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-sm font-medium">Recall Reason</label>
              <Textarea value={alertForm.recall_reason} onChange={(e) => setAlertForm(prev => ({ ...prev, recall_reason: e.target.value }))} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateAlertOpen(false)}>Cancel</Button>
            <Button variant="destructive" onClick={() => createAlert.mutate()} disabled={createAlert.isPending || !alertForm.batch_number || !alertForm.recall_reason}>
              {createAlert.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
              Create Alert
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
