import { useState, useEffect } from 'react';
import { fetchAllRows } from '@/lib/supabase/fetchAllRows';
import { useTablePagination } from '@/hooks/useTablePagination';
import { DataPagination } from '@/components/ui/data-pagination';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { supabase } from '@/integrations/supabase/client';
import { useClinicAdminAuth } from '../hooks/useClinicAdminAuth';
import { useBranchFilter } from '../hooks/useBranchFilter';
import { Download, AlertTriangle, Package, Clock, DollarSign } from 'lucide-react';
import { format, differenceInDays, addDays } from 'date-fns';
import { MetricCard } from '@/shared/components/metrics';
import { useDrillDown } from '../components/reports/DrillDownProvider';

interface ExpiryItem {
  id: string;
  inventory_item_id?: string;
  item_name: string;
  generic_name: string;
  batch_number: string;
  expiry_date: string;
  current_stock: number;
  unit_cost: number;
  value_at_risk: number;
  days_to_expiry: number;
  category: string;
  branch_name?: string;
}

interface ExpiryBucket {
  label: string;
  items: ExpiryItem[];
  totalValue: number;
  color: string;
}

export default function InventoryExpiryReport() {
  const { clinicId } = useClinicAdminAuth();
  const { selectedBranchId } = useBranchFilter();
  const drill = useDrillDown();
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('30');
  const [buckets, setBuckets] = useState<ExpiryBucket[]>([
    { label: 'Expired', items: [], totalValue: 0, color: 'bg-scoring-critical' },
    { label: '0-30 Days', items: [], totalValue: 0, color: 'bg-scoring-poor' },
    { label: '31-60 Days', items: [], totalValue: 0, color: 'bg-scoring-average' },
    { label: '61-90 Days', items: [], totalValue: 0, color: 'bg-scoring-good' }
  ]);
  const [totalAtRisk, setTotalAtRisk] = useState(0);
  const [totalItems, setTotalItems] = useState(0);

  useEffect(() => {
    if (clinicId) {
      fetchExpiryData();
    }
  }, [clinicId, selectedBranchId]);

  const fetchExpiryData = async () => {
    if (!clinicId) return;
    setLoading(true);

    try {
      const ninetyDaysFromNow = format(addDays(new Date(), 90), 'yyyy-MM-dd');
      
      // Query stock batches with expiry dates
      let query = supabase
        .from('stock_batches')
        .select(`
          id, batch_number, expiry_date, quantity_available, purchase_price, 
          inventory_item:inventory_items!inner(id, item_name, generic_name, item_category, clinic_id),
          branch:clinic_branches(branch_name)
        `)
        .eq('inventory_item.clinic_id', clinicId)
        .gt('quantity_available', 0)
        .lte('expiry_date', ninetyDaysFromNow)
        .order('expiry_date').order('id');

      if (selectedBranchId) {
        query = query.eq('branch_id', selectedBranchId);
      }

      const { data, error } = await fetchAllRows(query);
      if (error) throw error;

      const today = new Date();
      const newBuckets: ExpiryBucket[] = [
        { label: 'Expired', items: [], totalValue: 0, color: 'bg-scoring-critical' },
        { label: '0-30 Days', items: [], totalValue: 0, color: 'bg-scoring-poor' },
        { label: '31-60 Days', items: [], totalValue: 0, color: 'bg-scoring-average' },
        { label: '61-90 Days', items: [], totalValue: 0, color: 'bg-scoring-good' }
      ];

      let totalValue = 0;

      data?.forEach((batch: any) => {
        const expiryDate = new Date(batch.expiry_date);
        const daysToExpiry = differenceInDays(expiryDate, today);
        const valueAtRisk = (batch.quantity_available || 0) * (batch.purchase_price || 0);
        const inventoryItem = batch.inventory_item as any;
        const branch = batch.branch as any;

        const expiryItem: ExpiryItem = {
          id: batch.id,
          inventory_item_id: inventoryItem?.id,
          item_name: inventoryItem?.item_name || 'Unknown',
          generic_name: inventoryItem?.generic_name || '',
          batch_number: batch.batch_number || '-',
          expiry_date: batch.expiry_date,
          current_stock: batch.quantity_available || 0,
          unit_cost: batch.purchase_price || 0,
          value_at_risk: valueAtRisk,
          days_to_expiry: daysToExpiry,
          category: inventoryItem?.item_category || 'General',
          branch_name: branch?.branch_name
        };

        totalValue += valueAtRisk;

        if (daysToExpiry < 0) {
          newBuckets[0].items.push(expiryItem);
          newBuckets[0].totalValue += valueAtRisk;
        } else if (daysToExpiry <= 30) {
          newBuckets[1].items.push(expiryItem);
          newBuckets[1].totalValue += valueAtRisk;
        } else if (daysToExpiry <= 60) {
          newBuckets[2].items.push(expiryItem);
          newBuckets[2].totalValue += valueAtRisk;
        } else {
          newBuckets[3].items.push(expiryItem);
          newBuckets[3].totalValue += valueAtRisk;
        }
      });

      setBuckets(newBuckets);
      setTotalAtRisk(totalValue);
      setTotalItems(data?.length || 0);

    } catch (error) {
      console.error('Error fetching expiry data:', error);
    } finally {
      setLoading(false);
    }
  };

  const getExpiryBadge = (daysToExpiry: number) => {
    if (daysToExpiry < 0) return <Badge variant="destructive">Expired</Badge>;
    if (daysToExpiry <= 30) return <Badge className="bg-scoring-poor/10 text-scoring-poor border-scoring-poor">Critical</Badge>;
    if (daysToExpiry <= 60) return <Badge className="bg-scoring-average/10 text-scoring-average border-scoring-average">Warning</Badge>;
    return <Badge variant="outline">Monitor</Badge>;
  };

  const exportToCSV = () => {
    const allItems = buckets.flatMap(b => b.items);
    if (!allItems.length) return;
    
    const headers = ['Item Name', 'Generic Name', 'Batch', 'Expiry Date', 'Stock', 'Unit Cost', 'Value at Risk', 'Days to Expiry', 'Category', 'Branch'];
    const rows = allItems.map(item => [
      item.item_name,
      item.generic_name,
      item.batch_number,
      item.expiry_date,
      item.current_stock,
      item.unit_cost,
      item.value_at_risk,
      item.days_to_expiry,
      item.category,
      item.branch_name || '-'
    ]);
    const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `inventory_expiry_${format(new Date(), 'yyyy-MM-dd')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const getCurrentItems = () => {
    switch (activeTab) {
      case 'expired': return buckets[0].items;
      case '30': return buckets[1].items;
      case '60': return buckets[2].items;
      case '90': return buckets[3].items;
      default: return buckets.flatMap(b => b.items);
    }
  };

  const pagination = useTablePagination(getCurrentItems(), 25);
  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <p className="text-muted-foreground">Track items expiring in the next 90 days</p>
        <Button variant="outline" onClick={exportToCSV}>
          <Download className="h-4 w-4 mr-2" />
          Export CSV
        </Button>
      </div>

      {/* Summary Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          title="Total Items at Risk"
          value={totalItems}
          icon={Package}
        />
        <MetricCard
          title="Value at Risk"
          value={`₹${totalAtRisk.toLocaleString()}`}
          icon={DollarSign}
        />
        <MetricCard
          title="Expired Items"
          value={buckets[0].items.length}
          icon={AlertTriangle}
          description={`₹${buckets[0].totalValue.toLocaleString()} value`}
        />
        <MetricCard
          title="Critical (0-30 days)"
          value={buckets[1].items.length}
          icon={Clock}
          description={`₹${buckets[1].totalValue.toLocaleString()} value`}
        />
      </div>

      {/* Bucket Cards */}
      <div className="grid gap-4 md:grid-cols-4">
        {buckets.map((bucket, idx) => (
          <Card 
            key={idx} 
            className={`cursor-pointer transition-all hover:ring-2 hover:ring-primary ${activeTab === ['expired', '30', '60', '90'][idx] ? 'ring-2 ring-primary' : ''}`}
            onClick={() => setActiveTab(['expired', '30', '60', '90'][idx])}
          >
            <CardContent className="pt-4">
              <div className="flex items-center gap-3">
                <div className={`p-2 rounded-lg ${bucket.color}/10`}>
                  <Package className={`h-5 w-5 ${bucket.color.replace('bg-', 'text-')}`} />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">{bucket.label}</p>
                  <p className="text-xl font-bold">{bucket.items.length} items</p>
                  <p className="text-xs text-muted-foreground">₹{bucket.totalValue.toLocaleString()}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Items Table */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-scoring-average" />
            {activeTab === 'expired' ? 'Expired Items' : 
             activeTab === '30' ? 'Expiring in 0-30 Days' :
             activeTab === '60' ? 'Expiring in 31-60 Days' : 'Expiring in 61-90 Days'}
          </CardTitle>
          <CardDescription>
            {getCurrentItems().length} items • ₹{getCurrentItems().reduce((sum, i) => sum + i.value_at_risk, 0).toLocaleString()} at risk
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Item Name</TableHead>
                <TableHead>Batch #</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Expiry Date</TableHead>
                <TableHead className="text-right">Stock</TableHead>
                <TableHead className="text-right">Unit Cost</TableHead>
                <TableHead className="text-right">Value at Risk</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {pagination.paginatedData.map(item => (
                <TableRow
                  key={item.id}
                  className="cursor-pointer hover:bg-muted/50"
                  onClick={() => clinicId && item.inventory_item_id && drill.open({
                    kind: 'stock_batches',
                    title: `Batches — ${item.item_name}`,
                    filters: {
                      clinicId,
                      branchId: selectedBranchId || undefined,
                      extra: { inventory_item_id: item.inventory_item_id },
                    },
                  })}
                >
                  <TableCell>
                    <div>
                      <p className="font-medium">{item.item_name}</p>
                      {item.generic_name && <p className="text-xs text-muted-foreground">{item.generic_name}</p>}
                    </div>
                  </TableCell>
                  <TableCell>{item.batch_number}</TableCell>
                  <TableCell><Badge variant="outline">{item.category}</Badge></TableCell>
                  <TableCell>{format(new Date(item.expiry_date), 'dd MMM yyyy')}</TableCell>
                  <TableCell className="text-right">{item.current_stock}</TableCell>
                  <TableCell className="text-right">₹{item.unit_cost.toLocaleString()}</TableCell>
                  <TableCell className="text-right font-semibold">₹{item.value_at_risk.toLocaleString()}</TableCell>
                  <TableCell>{getExpiryBadge(item.days_to_expiry)}</TableCell>
                </TableRow>
              ))}
              {getCurrentItems().length === 0 && (
                <TableRow>
                  <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                    No items in this category
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
          <DataPagination currentPage={pagination.currentPage} totalItems={pagination.totalItems} pageSize={pagination.pageSize} onPageChange={pagination.setCurrentPage} onPageSizeChange={pagination.setPageSize} />
        </CardContent>
      </Card>
    </div>
  );
}
