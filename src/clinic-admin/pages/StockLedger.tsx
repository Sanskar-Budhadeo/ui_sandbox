import { useState, useEffect, useRef } from 'react';
import { fetchAllRows } from '@/lib/supabase/fetchAllRows';
import { useTablePagination } from '@/hooks/useTablePagination';
import { DataPagination } from '@/components/ui/data-pagination';
import { supabase } from '@/integrations/supabase/client';
import { useClinicAdminAuth } from '../hooks/useClinicAdminAuth';
import { useClinicAdminHeaderActions } from '../hooks/useClinicAdminHeaderActions';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { FileText, Download, Search, ArrowUpCircle, ArrowDownCircle, RefreshCw, Loader2 } from 'lucide-react';
import { format, subDays } from 'date-fns';
import * as XLSX from 'xlsx';
import { stockMovement, stockMovementTotals } from '@/lib/inventory/stockMovement';

interface LedgerEntry {
  id: string;
  transaction_type: string;
  quantity: number;
  reference_type: string | null;
  reference_id: string | null;
  notes: string | null;
  adjustment_notes: string | null;
  created_at: string;
  unit_price: number | null;
  batch_number: string | null;
  invoice_id: string | null;
  inventory_items?: {
    item_name: string;
    item_code: string | null;
  };
  invoices?: {
    invoice_number: string;
  } | null;
}

const StockLedger = () => {
  const { clinicId } = useClinicAdminAuth();
  const { setActions, clearActions } = useClinicAdminHeaderActions();
  const [entries, setEntries] = useState<LedgerEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [dateFrom, setDateFrom] = useState(format(subDays(new Date(), 30), 'yyyy-MM-dd'));
  const [dateTo, setDateTo] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [itemFilter, setItemFilter] = useState('all');
  const [items, setItems] = useState<{ id: string; item_name: string }[]>([]);
  const loadSequence = useRef(0);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    if (clinicId) {
      fetchItems();
    }
  }, [clinicId]);

  useEffect(() => {
    if (clinicId) {
      fetchLedger();
    }
    return () => { loadSequence.current += 1; };
  }, [clinicId, dateFrom, dateTo, typeFilter, itemFilter]);

  const fetchItems = async () => {
    if (!clinicId) return;
    const { data } = await fetchAllRows(supabase
      .from('inventory_items')
      .select('id, item_name')
      .eq('clinic_id', clinicId)
      .eq('is_active', true)
      .order('item_name').order('id'));
    setItems(data || []);
  };

  const fetchLedger = async () => {
    if (!clinicId) return;
    const sequence = ++loadSequence.current;
    setLoading(true);
    setLoadError(false);

    let query = supabase
      .from('stock_transactions')
      .select(`
        id,
        transaction_type,
        quantity,
        reference_type,
        reference_id,
        notes,
        adjustment_notes,
        created_at,
        unit_price,
        batch_number,
        invoice_id,
        inventory_items!inner (item_name, item_code, clinic_id)
      `)
      .eq('inventory_items.clinic_id', clinicId)
      .gte('created_at', `${dateFrom}T00:00:00`)
      .lte('created_at', `${dateTo}T23:59:59`)
      .order('created_at', { ascending: false }).order('id');

    if (typeFilter !== 'all') {
      query = query.eq('transaction_type', typeFilter);
    }

    if (itemFilter !== 'all') {
      query = query.eq('inventory_item_id', itemFilter);
    }

    const { data, error } = await fetchAllRows(query);
    if (sequence !== loadSequence.current) return;
    setLoadError(!!error);

    if (!error) setEntries((data as any) || []);
    setLoading(false);
  };

  const getTransactionIcon = (type: string) => {
    if (stockMovement(type, 1) > 0) {
      return <ArrowUpCircle className="h-4 w-4 text-scoring-excellent" />;
    }
    return <ArrowDownCircle className="h-4 w-4 text-destructive" />;
  };

  const getTransactionLabel = (type: string) => {
    const labels: Record<string, string> = {
      'purchase': 'Purchase',
      'grn': 'GRN Receipt',
      'sale': 'Sale',
      'consumption': 'Consumption',
      'adjustment_in': 'Adjustment (+)',
      'adjustment_out': 'Adjustment (-)',
      'transfer_in': 'Transfer In',
      'transfer_out': 'Transfer Out',
      'writeoff': 'Write-off',
      'return': 'Return'
    };
    return labels[type] || type;
  };

  const exportToExcel = () => {
    const exportData = filteredEntries.map(e => ({
      'Date': format(new Date(e.created_at), 'dd MMM yyyy HH:mm'),
      'Item': e.inventory_items?.item_name || '-',
      'Item Code': e.inventory_items?.item_code || '-',
      'Transaction Type': getTransactionLabel(e.transaction_type),
      'Quantity': stockMovement(e.transaction_type, e.quantity),
      'Invoice #': e.invoices?.invoice_number || '-',
      'Batch': e.batch_number || '-',
      'Unit Price': e.unit_price != null ? e.unit_price : '-',
      'Reference': e.reference_type || '-',
      'Notes': e.notes || e.adjustment_notes || '-'
    }));

    const ws = XLSX.utils.json_to_sheet(exportData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Stock Ledger');
    XLSX.writeFile(wb, `Stock_Ledger_${dateFrom}_to_${dateTo}.xlsx`);
  };

  const filteredEntries = entries.filter(e =>
    e.inventory_items?.item_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    e.inventory_items?.item_code?.toLowerCase().includes(searchQuery.toLowerCase())
  );
  const pagination = useTablePagination(filteredEntries, 25);

  const { totalIn, totalOut } = stockMovementTotals(filteredEntries);

  // Set header actions
  useEffect(() => {
    setActions(
      <Button onClick={exportToExcel} disabled={filteredEntries.length === 0}>
        <Download className="h-4 w-4 mr-2" /> Export Excel
      </Button>
    );
    return () => clearActions();
  }, [setActions, clearActions, filteredEntries.length]);

  return (
    <div className="space-y-3">

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Total Stock In</p>
                <p className="text-2xl font-bold text-scoring-excellent">+{totalIn.toLocaleString()}</p>
              </div>
              <ArrowUpCircle className="h-8 w-8 text-scoring-excellent" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Total Stock Out</p>
                <p className="text-2xl font-bold text-destructive">{totalOut.toLocaleString()}</p>
              </div>
              <ArrowDownCircle className="h-8 w-8 text-destructive" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Net Movement</p>
                <p className={`text-2xl font-bold ${totalIn - totalOut >= 0 ? 'text-scoring-excellent' : 'text-destructive'}`}>
                  {totalIn - totalOut >= 0 ? '+' : ''}{(totalIn - totalOut).toLocaleString()}
                </p>
              </div>
              <RefreshCw className="h-8 w-8 text-muted-foreground" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Filters</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
            <div className="space-y-2">
              <Label>From Date</Label>
              <Input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label>To Date</Label>
              <Input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label>Transaction Type</Label>
              <Select value={typeFilter} onValueChange={setTypeFilter}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Types</SelectItem>
                  <SelectItem value="purchase">Purchase</SelectItem>
                  <SelectItem value="grn">GRN Receipt</SelectItem>
                  <SelectItem value="sale">Sale</SelectItem>
                  <SelectItem value="consumption">Consumption</SelectItem>
                  <SelectItem value="adjustment_in">Adjustment (+)</SelectItem>
                  <SelectItem value="adjustment_out">Adjustment (-)</SelectItem>
                  <SelectItem value="transfer_in">Transfer In</SelectItem>
                  <SelectItem value="transfer_out">Transfer Out</SelectItem>
                  <SelectItem value="writeoff">Write-off</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Item</Label>
              <Select value={itemFilter} onValueChange={setItemFilter}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Items</SelectItem>
                  {items.map(item => (
                    <SelectItem key={item.id} value={item.id}>{item.item_name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Search</Label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search items..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9"
                />
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Ledger Table */}
      <Card>
        <CardContent className="pt-6">
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          ) : filteredEntries.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <FileText className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>No transactions found for the selected filters.</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date & Time</TableHead>
                  <TableHead>Item</TableHead>
                  <TableHead>Code</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead className="text-right">Quantity</TableHead>
                  <TableHead>Invoice #</TableHead>
                  <TableHead>Batch</TableHead>
                  <TableHead className="text-right">Unit Price</TableHead>
                  <TableHead>Reference</TableHead>
                  <TableHead>Notes</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pagination.paginatedData.map((entry) => {
                  const movement = stockMovement(entry.transaction_type, entry.quantity);
                  const isOut = movement < 0;
                  
                  return (
                    <TableRow key={entry.id}>
                      <TableCell className="text-muted-foreground">
                        {format(new Date(entry.created_at), 'dd MMM yyyy HH:mm')}
                      </TableCell>
                      <TableCell className="font-medium">
                        {entry.inventory_items?.item_name}
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {entry.inventory_items?.item_code || '-'}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          {getTransactionIcon(entry.transaction_type)}
                          <span>{getTransactionLabel(entry.transaction_type)}</span>
                        </div>
                      </TableCell>
                      <TableCell className={`text-right font-medium ${isOut ? 'text-destructive' : 'text-scoring-excellent'}`}>
                        {movement > 0 ? '+' : ''}{movement}
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {entry.invoices?.invoice_number || '-'}
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {entry.batch_number || '-'}
                      </TableCell>
                      <TableCell className="text-right text-muted-foreground">
                        {entry.unit_price != null ? `₹${entry.unit_price.toLocaleString()}` : '-'}
                      </TableCell>
                      <TableCell className="text-muted-foreground capitalize">
                        {entry.reference_type?.replace('_', ' ') || '-'}
                      </TableCell>
                      <TableCell className="text-muted-foreground max-w-xs truncate">
                        {entry.notes || entry.adjustment_notes || '-'}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
          {loadError && <div role="alert" className="text-destructive">Stock ledger could not be loaded. <Button variant="outline" onClick={fetchLedger}>Retry</Button></div>}
          <DataPagination currentPage={pagination.currentPage} totalItems={pagination.totalItems} pageSize={pagination.pageSize} onPageChange={pagination.setCurrentPage} onPageSizeChange={pagination.setPageSize} />
        </CardContent>
      </Card>
    </div>
  );
};

export default StockLedger;
