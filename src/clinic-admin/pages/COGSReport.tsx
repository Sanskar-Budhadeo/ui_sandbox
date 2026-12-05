import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useClinicAdminAuth } from '../hooks/useClinicAdminAuth';
import { useBranchFilter } from '../hooks/useBranchFilter';
import { useClinicAdminHeaderActions } from '../hooks/useClinicAdminHeaderActions';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { DollarSign, Download, TrendingUp, Package, Loader2 } from 'lucide-react';
import { format, startOfMonth, endOfMonth, subMonths } from 'date-fns';
import * as XLSX from 'xlsx';

import { useDrillDown } from '../components/reports/DrillDownProvider';

interface COGSItem {
  inventory_item_id: string;
  item_name: string;
  item_code: string | null;
  quantity_sold: number;
  unit_cost: number;
  total_cost: number;
}

const COGSReport = () => {
  const { clinicId } = useClinicAdminAuth();
  const { selectedBranchId } = useBranchFilter();
  const drill = useDrillDown();
  const [loading, setLoading] = useState(true);
  const [dateFrom, setDateFrom] = useState(format(startOfMonth(new Date()), 'yyyy-MM-dd'));
  const [dateTo, setDateTo] = useState(format(endOfMonth(new Date()), 'yyyy-MM-dd'));
  const [cogsData, setCogsData] = useState<COGSItem[]>([]);
  const [openingInventory, setOpeningInventory] = useState(0);
  const [closingInventory, setClosingInventory] = useState(0);
  const [purchases, setPurchases] = useState(0);

  useEffect(() => {
    if (clinicId) {
      fetchCOGSData();
    }
  }, [clinicId, dateFrom, dateTo, selectedBranchId]);

  const fetchCOGSData = async () => {
    if (!clinicId) return;
    setLoading(true);

    // Fetch consumption/sales transactions with item details
    let txQuery = supabase
      .from('stock_transactions')
      .select(`
        quantity,
        inventory_item_id,
        created_at,
        branch_id,
        inventory_items!inner (
          item_name,
          item_code,
          purchase_price,
          clinic_id
        )
      `)
      .eq('inventory_items.clinic_id', clinicId)
      .in('transaction_type', ['sale', 'consumption'])
      .gte('created_at', `${dateFrom}T00:00:00`)
      .lte('created_at', `${dateTo}T23:59:59`);

    if (selectedBranchId) {
      txQuery = txQuery.eq('branch_id', selectedBranchId);
    }

    const { data: transactions, error } = await txQuery;

    if (error) {
      console.error('Error fetching COGS data:', error);
      setLoading(false);
      return;
    }

    // Aggregate by item
    const itemMap = new Map<string, COGSItem>();
    
    (transactions || []).forEach((tx: any) => {
      const key = tx.inventory_item_id;
      const existing = itemMap.get(key);
      const unitCost = tx.inventory_items?.purchase_price || 0;
      
      if (existing) {
        existing.quantity_sold += tx.quantity;
        existing.total_cost += tx.quantity * unitCost;
      } else {
        itemMap.set(key, {
          inventory_item_id: key,
          item_name: tx.inventory_items?.item_name || 'Unknown',
          item_code: tx.inventory_items?.item_code || null,
          quantity_sold: tx.quantity,
          unit_cost: unitCost,
          total_cost: tx.quantity * unitCost
        });
      }
    });

    setCogsData(Array.from(itemMap.values()).sort((a, b) => b.total_cost - a.total_cost));

    // Fetch purchases in period
    let purchaseQuery = supabase
      .from('stock_transactions')
      .select(`
        quantity,
        branch_id,
        inventory_items!inner (purchase_price, clinic_id)
      `)
      .eq('inventory_items.clinic_id', clinicId)
      .in('transaction_type', ['purchase', 'grn'])
      .gte('created_at', `${dateFrom}T00:00:00`)
      .lte('created_at', `${dateTo}T23:59:59`);

    if (selectedBranchId) {
      purchaseQuery = purchaseQuery.eq('branch_id', selectedBranchId);
    }

    const { data: purchaseData } = await purchaseQuery;

    const totalPurchases = (purchaseData || []).reduce(
      (sum: number, tx: any) => sum + (tx.quantity * (tx.inventory_items?.purchase_price || 0)), 
      0
    );
    setPurchases(totalPurchases);

    // Calculate inventory values (simplified - using current stock * purchase price)
    const { data: inventoryData } = await supabase
      .from('inventory_items')
      .select('current_stock, purchase_price')
      .eq('clinic_id', clinicId)
      .eq('is_active', true);

    const currentInventoryValue = (inventoryData || []).reduce(
      (sum, item) => sum + ((item.current_stock || 0) * (item.purchase_price || 0)),
      0
    );

    // Simplified: opening = closing + COGS - purchases
    const totalCOGS = Array.from(itemMap.values()).reduce((sum, item) => sum + item.total_cost, 0);
    setClosingInventory(currentInventoryValue);
    setOpeningInventory(currentInventoryValue + totalCOGS - totalPurchases);

    setLoading(false);
  };

  const totalCOGS = cogsData.reduce((sum, item) => sum + item.total_cost, 0);
  const calculatedCOGS = openingInventory + purchases - closingInventory;

  const exportToExcel = () => {
    const summaryData = [
      { 'Metric': 'Opening Inventory', 'Value': openingInventory },
      { 'Metric': '(+) Purchases', 'Value': purchases },
      { 'Metric': '(-) Closing Inventory', 'Value': closingInventory },
      { 'Metric': '= Cost of Goods Sold', 'Value': calculatedCOGS },
    ];

    const detailData = cogsData.map(item => ({
      'Item Name': item.item_name,
      'Item Code': item.item_code || '-',
      'Quantity Sold/Used': item.quantity_sold,
      'Unit Cost': item.unit_cost,
      'Total Cost': item.total_cost
    }));

    const wb = XLSX.utils.book_new();
    const wsSummary = XLSX.utils.json_to_sheet(summaryData);
    const wsDetail = XLSX.utils.json_to_sheet(detailData);
    XLSX.utils.book_append_sheet(wb, wsSummary, 'Summary');
    XLSX.utils.book_append_sheet(wb, wsDetail, 'Details');
    XLSX.writeFile(wb, `COGS_Report_${dateFrom}_to_${dateTo}.xlsx`);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <p className="text-muted-foreground">Track inventory costs associated with sales and procedures</p>
        <Button onClick={exportToExcel} disabled={loading}>
          <Download className="h-4 w-4 mr-2" /> Export Excel
        </Button>
      </div>

      {/* Date Range */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex items-center gap-4">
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
            <div className="flex gap-2 mt-7">
              <Button 
                variant="outline" 
                size="sm"
                onClick={() => {
                  setDateFrom(format(startOfMonth(new Date()), 'yyyy-MM-dd'));
                  setDateTo(format(endOfMonth(new Date()), 'yyyy-MM-dd'));
                }}
              >
                This Month
              </Button>
              <Button 
                variant="outline" 
                size="sm"
                onClick={() => {
                  const lastMonth = subMonths(new Date(), 1);
                  setDateFrom(format(startOfMonth(lastMonth), 'yyyy-MM-dd'));
                  setDateTo(format(endOfMonth(lastMonth), 'yyyy-MM-dd'));
                }}
              >
                Last Month
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {loading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      ) : (
        <>
          {/* COGS Formula Cards */}
          <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
            <Card>
              <CardContent className="pt-6">
                <p className="text-sm text-muted-foreground">Opening Inventory</p>
                <p className="text-xl font-bold">₹{openingInventory.toLocaleString()}</p>
              </CardContent>
            </Card>
            <Card className="flex items-center justify-center">
              <CardContent className="text-2xl font-bold text-muted-foreground">+</CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6">
                <p className="text-sm text-muted-foreground">Purchases</p>
                <p className="text-xl font-bold text-scoring-excellent">₹{purchases.toLocaleString()}</p>
              </CardContent>
            </Card>
            <Card className="flex items-center justify-center">
              <CardContent className="text-2xl font-bold text-muted-foreground">−</CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6">
                <p className="text-sm text-muted-foreground">Closing Inventory</p>
                <p className="text-xl font-bold">₹{closingInventory.toLocaleString()}</p>
              </CardContent>
            </Card>
          </div>

          <Card className="border-2 border-primary">
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Cost of Goods Sold</p>
                  <p className="text-3xl font-bold">₹{calculatedCOGS.toLocaleString()}</p>
                </div>
                <DollarSign className="h-12 w-12 text-primary" />
              </div>
            </CardContent>
          </Card>

          {/* Breakdown by Item */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Package className="h-5 w-5" />
                COGS Breakdown by Item
              </CardTitle>
            </CardHeader>
            <CardContent>
              {cogsData.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <Package className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p>No sales or consumption recorded in this period.</p>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Item</TableHead>
                      <TableHead>Code</TableHead>
                      <TableHead className="text-right">Qty Sold/Used</TableHead>
                      <TableHead className="text-right">Unit Cost</TableHead>
                      <TableHead className="text-right">Total Cost</TableHead>
                      <TableHead className="text-right">% of COGS</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {cogsData.map((item, idx) => (
                      <TableRow
                        key={idx}
                        className="cursor-pointer hover:bg-muted/50"
                        onClick={() => clinicId && drill.open({
                          kind: 'stock_transactions',
                          title: `COGS detail — ${item.item_name}`,
                          filters: {
                            clinicId,
                            branchId: selectedBranchId || undefined,
                            dateFrom, dateTo,
                            extra: { inventory_item_id: item.inventory_item_id, transaction_types: ['sale', 'consumption'] },
                          },
                        })}
                      >
                        <TableCell className="font-medium">{item.item_name}</TableCell>
                        <TableCell className="text-muted-foreground">{item.item_code || '-'}</TableCell>
                        <TableCell className="text-right">{item.quantity_sold}</TableCell>
                        <TableCell className="text-right">₹{item.unit_cost.toLocaleString()}</TableCell>
                        <TableCell className="text-right font-medium">₹{item.total_cost.toLocaleString()}</TableCell>
                        <TableCell className="text-right text-muted-foreground">
                          {totalCOGS > 0 ? ((item.total_cost / totalCOGS) * 100).toFixed(1) : 0}%
                        </TableCell>
                      </TableRow>
                    ))}
                    <TableRow className="bg-muted/50 font-bold">
                      <TableCell colSpan={4}>Total</TableCell>
                      <TableCell className="text-right">₹{totalCOGS.toLocaleString()}</TableCell>
                      <TableCell className="text-right">100%</TableCell>
                    </TableRow>
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
};

export default COGSReport;
