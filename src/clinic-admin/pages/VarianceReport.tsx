import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useClinicAdminAuth } from '../hooks/useClinicAdminAuth';
import { useBranchFilter } from '../hooks/useBranchFilter';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Search, TrendingUp, TrendingDown, AlertTriangle, DollarSign } from 'lucide-react';
import { format } from 'date-fns';
import { useDrillDown } from '../components/reports/DrillDownProvider';

interface CashRegister {
  id: string;
  register_date: string;
  status: string;
  opening_balance: number;
  expected_closing_balance: number;
  counted_cash: number | null;
  counted_card: number | null;
  counted_upi: number | null;
  total_counted: number | null;
  cash_variance: number | null;
  variance_notes: string | null;
  opened_by: string | null;
  closed_by: string | null;
  opened_at: string | null;
  closed_at: string | null;
}

const VarianceReport = () => {
  const { clinicId } = useClinicAdminAuth();
  const { selectedBranchId } = useBranchFilter();
  const drill = useDrillDown();
  const [registers, setRegisters] = useState<CashRegister[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [stats, setStats] = useState({
    totalVariance: 0,
    overages: 0,
    shortages: 0,
    perfectDays: 0
  });

  useEffect(() => {
    if (clinicId) fetchRegisters();
  }, [clinicId, selectedBranchId]);

  const fetchRegisters = async () => {
    if (!clinicId) return;
    setLoading(true);
    
    let query = supabase
      .from('cash_registers')
      .select('*')
      .eq('clinic_id', clinicId)
      .eq('status', 'closed')
      .not('cash_variance', 'is', null)
      .order('register_date', { ascending: false })
      .limit(100);
    if (selectedBranchId) query = query.eq('branch_id', selectedBranchId);
    const { data, error } = await query;

    if (!error && data) {
      setRegisters(data);
      
      // Calculate stats
      const totalVariance = data.reduce((sum, r) => sum + (r.cash_variance || 0), 0);
      const overages = data.filter(r => (r.cash_variance || 0) > 0).length;
      const shortages = data.filter(r => (r.cash_variance || 0) < 0).length;
      const perfectDays = data.filter(r => r.cash_variance === 0).length;
      
      setStats({ totalVariance, overages, shortages, perfectDays });
    }
    setLoading(false);
  };

  const getVarianceBadge = (variance: number | null) => {
    if (variance === null) return null;
    if (variance === 0) return <Badge variant="outline">Perfect</Badge>;
    if (variance > 0) return <Badge className="bg-green-500">+₹{variance.toFixed(2)}</Badge>;
    return <Badge variant="destructive">₹{variance.toFixed(2)}</Badge>;
  };

  const filteredRegisters = registers.filter(r =>
    format(new Date(r.register_date), 'dd MMM yyyy').toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-4">

      {/* Summary Cards */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Net Variance</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className={`text-2xl font-bold ${stats.totalVariance >= 0 ? 'text-green-600' : 'text-red-600'}`}>
              {stats.totalVariance >= 0 ? '+' : ''}₹{stats.totalVariance.toFixed(2)}
            </div>
            <p className="text-xs text-muted-foreground">Last 100 closures</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Overages</CardTitle>
            <TrendingUp className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">{stats.overages}</div>
            <p className="text-xs text-muted-foreground">Days with extra cash</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Shortages</CardTitle>
            <TrendingDown className="h-4 w-4 text-red-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-600">{stats.shortages}</div>
            <p className="text-xs text-muted-foreground">Days with missing cash</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Perfect Days</CardTitle>
            <AlertTriangle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.perfectDays}</div>
            <p className="text-xs text-muted-foreground">Zero variance</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-4">
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by date..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
              />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
            </div>
          ) : filteredRegisters.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <AlertTriangle className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>No closed registers with variance data found.</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Opening</TableHead>
                  <TableHead>Expected Close</TableHead>
                  <TableHead>Counted Cash</TableHead>
                  <TableHead>Counted Card</TableHead>
                  <TableHead>Counted UPI</TableHead>
                  <TableHead>Total Counted</TableHead>
                  <TableHead>Variance</TableHead>
                  <TableHead>Notes</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredRegisters.map((register) => (
                  <TableRow
                    key={register.id}
                    className={`cursor-pointer hover:bg-muted/50 ${(register.cash_variance || 0) < -100 ? 'bg-red-50' : ''}`}
                    onClick={() => clinicId && drill.open({
                      kind: 'payments',
                      title: `Payments on ${format(new Date(register.register_date), 'dd MMM yyyy')}`,
                      filters: {
                        clinicId,
                        branchId: selectedBranchId || undefined,
                        date: register.register_date,
                      },
                    })}
                  >
                    <TableCell className="font-medium">
                      {format(new Date(register.register_date), 'dd MMM yyyy')}
                    </TableCell>
                    <TableCell>₹{register.opening_balance?.toLocaleString()}</TableCell>
                    <TableCell>₹{register.expected_closing_balance?.toLocaleString()}</TableCell>
                    <TableCell>₹{register.counted_cash?.toLocaleString() || '-'}</TableCell>
                    <TableCell>₹{register.counted_card?.toLocaleString() || '-'}</TableCell>
                    <TableCell>₹{register.counted_upi?.toLocaleString() || '-'}</TableCell>
                    <TableCell className="font-medium">
                      ₹{register.total_counted?.toLocaleString() || '-'}
                    </TableCell>
                    <TableCell>{getVarianceBadge(register.cash_variance)}</TableCell>
                    <TableCell className="max-w-xs truncate">
                      {register.variance_notes || '-'}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default VarianceReport;
