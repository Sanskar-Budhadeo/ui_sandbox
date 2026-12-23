import { useState, useEffect } from 'react';
import { useClinic } from '@/hooks/useClinic';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogTrigger } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Textarea } from '@/components/ui/textarea';
import { useClinicAdminHeaderActions } from '../hooks/useClinicAdminHeaderActions';
import { toast } from 'sonner';
import { format } from 'date-fns';
import {
  ArrowLeftRight,
  Plus,
  Package,
  Truck,
  CheckCircle,
  Clock,
  XCircle,
  Loader2,
  Search,
  Eye,
  Trash2,
  Send,
  PackageCheck,
} from 'lucide-react';

interface Transfer {
  id: string;
  transfer_number: string;
  source_branch: { id: string; branch_name: string } | null;
  destination_branch: { id: string; branch_name: string } | null;
  status: string;
  priority: string;
  notes: string | null;
  requested_at: string;
  approved_at: string | null;
  shipped_at: string | null;
  received_at: string | null;
  items_count?: number;
}

interface TransferItem {
  id: string;
  inventory_item: { id: string; item_name: string; item_code: string } | null;
  quantity_requested: number;
  quantity_sent: number | null;
  quantity_received: number | null;
  notes: string | null;
}

interface Branch {
  id: string;
  branch_name: string;
  branch_code: string;
}

interface InventoryItem {
  id: string;
  item_name: string;
  item_code: string;
  current_stock: number;
  branch_id: string;
}

export default function InventoryTransfers() {
  const { clinic } = useClinic();
  const { user } = useAuth();
  const { setActions, clearActions } = useClinicAdminHeaderActions();
  const [loading, setLoading] = useState(true);
  const [transfers, setTransfers] = useState<Transfer[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [isViewDialogOpen, setIsViewDialogOpen] = useState(false);
  const [selectedTransfer, setSelectedTransfer] = useState<Transfer | null>(null);
  const [transferItems, setTransferItems] = useState<TransferItem[]>([]);
  const [saving, setSaving] = useState(false);

  // New transfer form
  const [newTransfer, setNewTransfer] = useState({
    source_branch_id: '',
    destination_branch_id: '',
    priority: 'normal',
    notes: '',
  });
  const [newItems, setNewItems] = useState<Array<{ inventory_item_id: string; quantity: number }>>([]);
  const [availableItems, setAvailableItems] = useState<InventoryItem[]>([]);

  useEffect(() => {
    setActions(
      <Button onClick={() => setIsCreateDialogOpen(true)}>
        <Plus className="mr-2 h-4 w-4" />
        New Transfer
      </Button>
    );
    return () => clearActions();
  }, [setActions, clearActions]);

  useEffect(() => {
    if (clinic?.id) {
      fetchData();
    }
  }, [clinic?.id]);

  const fetchData = async () => {
    if (!clinic?.id) return;
    setLoading(true);

    try {
      // Fetch branches
      const { data: branchData } = await supabase
        .from('clinic_branches')
        .select('id, branch_name, branch_code')
        .eq('clinic_id', clinic.id)
        .eq('is_active', true)
        .order('branch_name');

      setBranches(branchData || []);

      // Fetch transfers with branch info
      const { data: transferData } = await supabase
        .from('inventory_transfers')
        .select(`
          *,
          source_branch:clinic_branches!inventory_transfers_source_branch_id_fkey(id, branch_name),
          destination_branch:clinic_branches!inventory_transfers_destination_branch_id_fkey(id, branch_name)
        `)
        .eq('clinic_id', clinic.id)
        .order('created_at', { ascending: false });

      // Get item counts for each transfer
      const transfersWithCounts: Transfer[] = [];
      for (const transfer of transferData || []) {
        const { count } = await supabase
          .from('inventory_transfer_items')
          .select('id', { count: 'exact', head: true })
          .eq('transfer_id', transfer.id);

        transfersWithCounts.push({
          ...transfer,
          items_count: count || 0,
        });
      }

      setTransfers(transfersWithCounts);
    } catch (error) {
      console.error('Error fetching transfers:', error);
      toast.error('Failed to load transfers');
    } finally {
      setLoading(false);
    }
  };

  const fetchAvailableItems = async (branchId: string) => {
    if (!clinic?.id || !branchId) return;

    const { data } = await supabase
      .from('inventory_items')
      .select('id, item_name, item_code, current_stock, branch_id')
      .eq('clinic_id', clinic.id)
      .eq('branch_id', branchId)
      .eq('is_active', true)
      .gt('current_stock', 0)
      .order('item_name');

    setAvailableItems(data || []);
  };

  const fetchTransferItems = async (transferId: string) => {
    const { data } = await supabase
      .from('inventory_transfer_items')
      .select(`
        *,
        inventory_item:inventory_items(id, item_name, item_code)
      `)
      .eq('transfer_id', transferId);

    setTransferItems(data || []);
  };

  const handleSourceBranchChange = (branchId: string) => {
    setNewTransfer({ ...newTransfer, source_branch_id: branchId });
    setNewItems([]);
    fetchAvailableItems(branchId);
  };

  const addTransferItem = () => {
    setNewItems([...newItems, { inventory_item_id: '', quantity: 1 }]);
  };

  const updateTransferItem = (index: number, field: string, value: any) => {
    const items = [...newItems];
    items[index] = { ...items[index], [field]: value };
    setNewItems(items);
  };

  const removeTransferItem = (index: number) => {
    setNewItems(newItems.filter((_, i) => i !== index));
  };

  const createTransfer = async () => {
    if (!clinic?.id || !newTransfer.source_branch_id || !newTransfer.destination_branch_id) {
      toast.error('Please select source and destination branches');
      return;
    }

    if (newTransfer.source_branch_id === newTransfer.destination_branch_id) {
      toast.error('Source and destination branches must be different');
      return;
    }

    if (newItems.length === 0 || newItems.some(i => !i.inventory_item_id || i.quantity <= 0)) {
      toast.error('Please add at least one valid item');
      return;
    }

    setSaving(true);
    try {
      // Create transfer
      const { data: transfer, error: transferError } = await supabase
        .from('inventory_transfers')
        .insert({
          clinic_id: clinic.id,
          source_branch_id: newTransfer.source_branch_id,
          destination_branch_id: newTransfer.destination_branch_id,
          priority: newTransfer.priority,
          notes: newTransfer.notes || null,
          requested_by: user?.id,
          transfer_number: '', // Will be auto-generated
        })
        .select()
        .single();

      if (transferError) throw transferError;

      // Create transfer items
      const itemsToInsert = newItems.map(item => ({
        transfer_id: transfer.id,
        inventory_item_id: item.inventory_item_id,
        quantity_requested: item.quantity,
      }));

      const { error: itemsError } = await supabase
        .from('inventory_transfer_items')
        .insert(itemsToInsert);

      if (itemsError) throw itemsError;

      toast.success('Transfer request created successfully');
      setIsCreateDialogOpen(false);
      resetForm();
      fetchData();
    } catch (error) {
      console.error('Error creating transfer:', error);
      toast.error('Failed to create transfer');
    } finally {
      setSaving(false);
    }
  };

  const updateTransferStatus = async (transferId: string, status: string) => {
    setSaving(true);
    try {
      const updates: any = { status };

      if (status === 'approved') {
        updates.approved_at = new Date().toISOString();
        updates.approved_by = user?.id;
      } else if (status === 'in_transit') {
        updates.shipped_at = new Date().toISOString();
      } else if (status === 'received') {
        updates.received_at = new Date().toISOString();
        updates.received_by = user?.id;
      }

      const { error } = await supabase
        .from('inventory_transfers')
        .update(updates)
        .eq('id', transferId);

      if (error) throw error;

      toast.success(
        status === 'received'
          ? 'Transfer received — stock moved between branches'
          : `Transfer marked as ${status}`,
      );
      setIsViewDialogOpen(false);
      fetchData();
    } catch (error) {
      console.error('Error updating transfer:', error);
      toast.error('Failed to update transfer');
    } finally {
      setSaving(false);
    }
  };

  const resetForm = () => {
    setNewTransfer({
      source_branch_id: '',
      destination_branch_id: '',
      priority: 'normal',
      notes: '',
    });
    setNewItems([]);
    setAvailableItems([]);
  };

  const openViewDialog = async (transfer: Transfer) => {
    setSelectedTransfer(transfer);
    await fetchTransferItems(transfer.id);
    setIsViewDialogOpen(true);
  };

  const getStatusBadge = (status: string) => {
    const variants: Record<string, { variant: 'default' | 'secondary' | 'destructive' | 'outline', icon: any }> = {
      pending: { variant: 'secondary', icon: Clock },
      approved: { variant: 'default', icon: CheckCircle },
      in_transit: { variant: 'default', icon: Truck },
      received: { variant: 'outline', icon: PackageCheck },
      cancelled: { variant: 'destructive', icon: XCircle },
    };
    const config = variants[status] || { variant: 'secondary', icon: Clock };
    const Icon = config.icon;
    return (
      <Badge variant={config.variant} className="flex items-center gap-1">
        <Icon className="h-3 w-3" />
        {status.replace('_', ' ')}
      </Badge>
    );
  };

  const getPriorityBadge = (priority: string) => {
    const variants: Record<string, 'default' | 'secondary' | 'destructive' | 'outline'> = {
      low: 'outline',
      normal: 'secondary',
      high: 'default',
      urgent: 'destructive',
    };
    return <Badge variant={variants[priority] || 'secondary'}>{priority}</Badge>;
  };

  const filteredTransfers = transfers.filter(transfer => {
    const matchesStatus = filterStatus === 'all' || transfer.status === filterStatus;
    const matchesSearch = !searchQuery ||
      transfer.transfer_number.toLowerCase().includes(searchQuery.toLowerCase()) ||
      transfer.source_branch?.branch_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      transfer.destination_branch?.branch_name.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesStatus && matchesSearch;
  });

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Pending</p>
                <p className="text-2xl font-bold">
                  {transfers.filter(t => t.status === 'pending').length}
                </p>
              </div>
              <Clock className="h-8 w-8 text-amber-500" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">In Transit</p>
                <p className="text-2xl font-bold">
                  {transfers.filter(t => t.status === 'in_transit').length}
                </p>
              </div>
              <Truck className="h-8 w-8 text-blue-500" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Received</p>
                <p className="text-2xl font-bold">
                  {transfers.filter(t => t.status === 'received').length}
                </p>
              </div>
              <PackageCheck className="h-8 w-8 text-green-500" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Total Transfers</p>
                <p className="text-2xl font-bold">{transfers.length}</p>
              </div>
              <ArrowLeftRight className="h-8 w-8 text-primary" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search by transfer number or branch..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select value={filterStatus} onValueChange={setFilterStatus}>
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="Filter by status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            <SelectItem value="pending">Pending</SelectItem>
            <SelectItem value="approved">Approved</SelectItem>
            <SelectItem value="in_transit">In Transit</SelectItem>
            <SelectItem value="received">Received</SelectItem>
            <SelectItem value="cancelled">Cancelled</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Transfers Table */}
      <Card>
        <CardHeader>
          <CardTitle>Transfer Requests</CardTitle>
          <CardDescription>
            {filteredTransfers.length} transfers found
          </CardDescription>
        </CardHeader>
        <CardContent>
          {filteredTransfers.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <ArrowLeftRight className="mx-auto h-12 w-12 mb-4 opacity-50" />
              <p>No transfers found</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Transfer #</TableHead>
                  <TableHead>From → To</TableHead>
                  <TableHead>Items</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Priority</TableHead>
                  <TableHead>Requested</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredTransfers.map((transfer) => (
                  <TableRow key={transfer.id}>
                    <TableCell className="font-medium">{transfer.transfer_number}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <span className="text-sm">{transfer.source_branch?.branch_name}</span>
                        <ArrowLeftRight className="h-3 w-3 text-muted-foreground" />
                        <span className="text-sm">{transfer.destination_branch?.branch_name}</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">{transfer.items_count} items</Badge>
                    </TableCell>
                    <TableCell>{getStatusBadge(transfer.status)}</TableCell>
                    <TableCell>{getPriorityBadge(transfer.priority)}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {format(new Date(transfer.requested_at), 'MMM d, yyyy')}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => openViewDialog(transfer)}
                      >
                        <Eye className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Create Transfer Dialog */}
      <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Create Transfer Request</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Source Branch *</Label>
                <Select
                  value={newTransfer.source_branch_id}
                  onValueChange={handleSourceBranchChange}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select source" />
                  </SelectTrigger>
                  <SelectContent>
                    {branches.map((branch) => (
                      <SelectItem key={branch.id} value={branch.id}>
                        {branch.branch_name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Destination Branch *</Label>
                <Select
                  value={newTransfer.destination_branch_id}
                  onValueChange={(v) => setNewTransfer({ ...newTransfer, destination_branch_id: v })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select destination" />
                  </SelectTrigger>
                  <SelectContent>
                    {branches
                      .filter((b) => b.id !== newTransfer.source_branch_id)
                      .map((branch) => (
                        <SelectItem key={branch.id} value={branch.id}>
                          {branch.branch_name}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <Label>Priority</Label>
              <Select
                value={newTransfer.priority}
                onValueChange={(v) => setNewTransfer({ ...newTransfer, priority: v })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="low">Low</SelectItem>
                  <SelectItem value="normal">Normal</SelectItem>
                  <SelectItem value="high">High</SelectItem>
                  <SelectItem value="urgent">Urgent</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Items to Transfer</Label>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={addTransferItem}
                  disabled={!newTransfer.source_branch_id}
                >
                  <Plus className="mr-1 h-3 w-3" />
                  Add Item
                </Button>
              </div>
              {newItems.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-4">
                  {newTransfer.source_branch_id
                    ? 'Click "Add Item" to select items to transfer'
                    : 'Select a source branch first'}
                </p>
              ) : (
                <div className="space-y-2">
                  {newItems.map((item, index) => (
                    <div key={index} className="flex items-center gap-2 p-2 border rounded-lg">
                      <Select
                        value={item.inventory_item_id}
                        onValueChange={(v) => updateTransferItem(index, 'inventory_item_id', v)}
                      >
                        <SelectTrigger className="flex-1">
                          <SelectValue placeholder="Select item" />
                        </SelectTrigger>
                        <SelectContent>
                          {availableItems.map((invItem) => (
                            <SelectItem key={invItem.id} value={invItem.id}>
                              {invItem.item_name} ({invItem.current_stock} available)
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <Input
                        type="number"
                        min="1"
                        className="w-24"
                        placeholder="Qty"
                        value={item.quantity}
                        onChange={(e) => updateTransferItem(index, 'quantity', parseInt(e.target.value) || 0)}
                      />
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => removeTransferItem(index)}
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-2">
              <Label>Notes (Optional)</Label>
              <Textarea
                placeholder="Add any notes for this transfer..."
                value={newTransfer.notes}
                onChange={(e) => setNewTransfer({ ...newTransfer, notes: e.target.value })}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsCreateDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={createTransfer} disabled={saving}>
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Create Transfer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* View Transfer Dialog */}
      <Dialog open={isViewDialogOpen} onOpenChange={setIsViewDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              Transfer {selectedTransfer?.transfer_number}
              {selectedTransfer && getStatusBadge(selectedTransfer.status)}
            </DialogTitle>
          </DialogHeader>
          {selectedTransfer && (
            <div className="space-y-4 py-4">
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <p className="text-muted-foreground">From</p>
                  <p className="font-medium">{selectedTransfer.source_branch?.branch_name}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">To</p>
                  <p className="font-medium">{selectedTransfer.destination_branch?.branch_name}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Requested</p>
                  <p className="font-medium">
                    {format(new Date(selectedTransfer.requested_at), 'MMM d, yyyy h:mm a')}
                  </p>
                </div>
                <div>
                  <p className="text-muted-foreground">Priority</p>
                  {getPriorityBadge(selectedTransfer.priority)}
                </div>
              </div>

              {selectedTransfer.notes && (
                <div>
                  <p className="text-sm text-muted-foreground">Notes</p>
                  <p className="text-sm">{selectedTransfer.notes}</p>
                </div>
              )}

              <div>
                <p className="text-sm font-medium mb-2">Items</p>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Item</TableHead>
                      <TableHead className="text-right">Requested</TableHead>
                      <TableHead className="text-right">Sent</TableHead>
                      <TableHead className="text-right">Received</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {transferItems.map((item) => (
                      <TableRow key={item.id}>
                        <TableCell>
                          <div>
                            <p className="font-medium">{item.inventory_item?.item_name}</p>
                            <p className="text-xs text-muted-foreground">{item.inventory_item?.item_code}</p>
                          </div>
                        </TableCell>
                        <TableCell className="text-right">{item.quantity_requested}</TableCell>
                        <TableCell className="text-right">{item.quantity_sent || '-'}</TableCell>
                        <TableCell className="text-right">{item.quantity_received || '-'}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>
          )}
          <DialogFooter>
            {selectedTransfer?.status === 'pending' && (
              <>
                <Button
                  variant="destructive"
                  onClick={() => updateTransferStatus(selectedTransfer.id, 'cancelled')}
                  disabled={saving}
                >
                  Cancel Transfer
                </Button>
                <Button
                  onClick={() => updateTransferStatus(selectedTransfer.id, 'approved')}
                  disabled={saving}
                >
                  <CheckCircle className="mr-2 h-4 w-4" />
                  Approve
                </Button>
              </>
            )}
            {selectedTransfer?.status === 'approved' && (
              <Button
                onClick={() => updateTransferStatus(selectedTransfer.id, 'in_transit')}
                disabled={saving}
              >
                <Send className="mr-2 h-4 w-4" />
                Mark as Shipped
              </Button>
            )}
            {selectedTransfer?.status === 'in_transit' && (
              <Button
                onClick={() => updateTransferStatus(selectedTransfer.id, 'received')}
                disabled={saving}
              >
                <PackageCheck className="mr-2 h-4 w-4" />
                Confirm Received
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
