import { useClinic } from '@/hooks/useClinic';
import React, { useState, useEffect, useRef } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Loader2, Search, Eye, Printer, Receipt, Calendar, Filter, CreditCard } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { format, isWithinInterval, startOfDay, endOfDay } from 'date-fns';
import { DateRange } from 'react-day-picker';
import { InvoiceViewDialog } from '@/components/calendar/InvoiceViewDialog';
import { useClinicBranding } from '@/hooks/useClinicBranding';
import { QuickCollectSheet } from '@/components/billing/QuickCollectSheet';
import { DateRangePicker } from '@/components/history/DateRangePicker';
import { useTableSort } from '@/hooks/useTableSort';
import { SortableTableHead } from '@/components/ui/sortable-table-head';
import { useTablePagination } from '@/hooks/useTablePagination';
import { DataPagination } from '@/components/ui/data-pagination';

interface Invoice {
  id: string;
  clinic_id?: string | null;
  invoice_number: string;
  invoice_date: string;
  subtotal: number;
  discount_amount: number | null;
  discount_percent: number | null;
  tax_amount: number;
  total_amount: number;
  status: string;
  paid_amount: number | null;
  patient?: { full_name: string; phone?: string; email?: string };
  doctor?: { full_name: string };
  invoice_items?: any[];
  payments?: any[];
}

interface PatientBillingHistoryProps {
  patientId: string;
  limit?: number;
  showViewAll?: boolean;
  onViewAll?: () => void;
}

export const PatientBillingHistory: React.FC<PatientBillingHistoryProps> = ({
  patientId,
  limit,
  showViewAll = false,
  onViewAll
}) => {
  const { clinic } = useClinic();
  const clinicId = clinic?.id;
  const request = useRef(0);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);
  const [collectBalanceInvoiceId, setCollectBalanceInvoiceId] = useState<string | null>(null);
  const [dateRange, setDateRange] = useState<DateRange | undefined>();

  useEffect(() => {
    setInvoices([]);
    setSelectedInvoice(null);
    setCollectBalanceInvoiceId(null);
    fetchInvoices();
    return () => { request.current += 1; };
  }, [patientId, statusFilter, clinicId, limit]);

  const fetchInvoices = async () => {
    const version = ++request.current;
    if (!clinicId) { setInvoices([]); setLoading(false); return; }
    try {
      setLoading(true);
      let query = supabase
        .from('invoices')
        .select(`
          *,
          invoice_items(*),
          payments(*)
        `)
        .eq('patient_id', patientId).eq('clinic_id', clinicId)
        .order('invoice_date', { ascending: false });

      if (statusFilter !== 'all') {
        query = query.eq('status', statusFilter);
      }

      if (limit) {
        query = query.limit(limit);
      }

      const { data, error } = await query;

      if (error) throw error;
      
      // Fetch patient and doctor details separately
      const invoicesWithDetails = await Promise.all((data || []).map(async (inv) => {
        const [patientRes, doctorRes] = await Promise.all([
          supabase.from('profiles').select('full_name, phone, email').eq('id', inv.patient_id).single(),
          inv.doctor_id ? supabase.from('profiles').select('full_name').eq('id', inv.doctor_id).single() : null
        ]);
        return {
          ...inv,
          patient: patientRes.data,
          doctor: doctorRes?.data
        };
      }));
      
      if (version === request.current) setInvoices(invoicesWithDetails as Invoice[]);
    } catch (error) {
      console.error('Error fetching invoices:', error);
    } finally {
      if (version === request.current) setLoading(false);
    }
  };

  const getBalanceAmount = (invoice: Invoice) => {
    return invoice.total_amount - (invoice.paid_amount || 0);
  };

  const filteredInvoices = invoices.filter(invoice => {
    if (searchQuery && !invoice.invoice_number?.toLowerCase().includes(searchQuery.toLowerCase())) return false;
    if (dateRange?.from) {
      const invDate = new Date(invoice.invoice_date);
      const start = startOfDay(dateRange.from);
      const end = dateRange.to ? endOfDay(dateRange.to) : endOfDay(dateRange.from);
      if (!isWithinInterval(invDate, { start, end })) return false;
    }
    return true;
  });

  const { sortedData, sortColumn, sortDirection, handleSort } = useTableSort(
    filteredInvoices.map(inv => ({ ...inv, balance: getBalanceAmount(inv) })),
    'invoice_date',
    'desc'
  );

  const { paginatedData, currentPage, pageSize, totalItems, setCurrentPage, setPageSize } = useTablePagination(sortedData);

  const handleViewInvoice = async (invoice: Invoice) => {
    if (!clinicId || invoice.clinic_id !== clinicId) return;
    const formattedInvoice = {
      ...invoice,
      items: (invoice.invoice_items || []).map((item: any) => ({
        item_type: item.item_type || 'service',
        item_name: item.item_name,
        quantity: item.quantity || 1,
        unit_price: item.unit_price || 0,
        tax_percent: item.tax_percent ?? 0,
        tax_amount: item.tax_amount || 0,
        total_amount: item.total_amount || item.unit_price || 0
      })),
      payments: invoice.payments || []
    };
    setSelectedInvoice(formattedInvoice as any);
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'paid':
        return <Badge className="bg-green-100 text-green-800">Paid</Badge>;
      case 'partially_paid':
        return <Badge className="bg-amber-100 text-amber-800">Partial</Badge>;
      case 'pending':
        return <Badge className="bg-gray-100 text-gray-800">Pending</Badge>;
      case 'cancelled':
        return <Badge className="bg-red-100 text-red-800">Cancelled</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="flex flex-wrap gap-3 items-center">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search invoice #..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9"
          />
        </div>
        <DateRangePicker date={dateRange} setDate={setDateRange} className="min-w-[220px]" />
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-[140px]">
            <Filter className="h-4 w-4 mr-2" />
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            <SelectItem value="paid">Paid</SelectItem>
            <SelectItem value="partially_paid">Partial</SelectItem>
            <SelectItem value="pending">Pending</SelectItem>
            <SelectItem value="cancelled">Cancelled</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Invoice Table */}
      {sortedData.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Receipt className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
            <p className="text-lg font-medium text-foreground">No invoices found</p>
            <p className="text-sm text-muted-foreground mt-1">
              {searchQuery || dateRange ? 'Try different filters' : 'No billing history for this patient'}
            </p>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <SortableTableHead column="invoice_number" sortColumn={sortColumn} sortDirection={sortDirection} onSort={handleSort}>Invoice #</SortableTableHead>
                <SortableTableHead column="invoice_date" sortColumn={sortColumn} sortDirection={sortDirection} onSort={handleSort}>Date</SortableTableHead>
                <TableHead>Services</TableHead>
                <SortableTableHead column="total_amount" sortColumn={sortColumn} sortDirection={sortDirection} onSort={handleSort} className="text-right">Amount</SortableTableHead>
                <SortableTableHead column="balance" sortColumn={sortColumn} sortDirection={sortDirection} onSort={handleSort} className="text-right">Balance</SortableTableHead>
                <SortableTableHead column="status" sortColumn={sortColumn} sortDirection={sortDirection} onSort={handleSort}>Status</SortableTableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginatedData.map((invoice) => {
                const balance = invoice.balance;
                return (
                  <TableRow key={invoice.id}>
                    <TableCell className="font-medium">{invoice.invoice_number}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <Calendar className="h-3.5 w-3.5" />
                        {format(new Date(invoice.invoice_date), 'dd MMM yyyy')}
                      </div>
                    </TableCell>
                    <TableCell>
                      <span className="text-sm">
                        {invoice.invoice_items?.length || 0} item(s)
                      </span>
                    </TableCell>
                    <TableCell className="text-right font-semibold">
                      ₹{invoice.total_amount.toFixed(2)}
                    </TableCell>
                    <TableCell className="text-right">
                      {balance > 0 ? (
                        <span className="font-semibold text-amber-600">₹{balance.toFixed(2)}</span>
                      ) : (
                        <span className="text-muted-foreground">-</span>
                      )}
                    </TableCell>
                    <TableCell>{getStatusBadge(invoice.status)}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        {balance > 0 && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setCollectBalanceInvoiceId(invoice.id)}
                            className="text-amber-600 border-amber-300 hover:bg-amber-50"
                          >
                            <CreditCard className="h-4 w-4 mr-1" />
                            Collect
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleViewInvoice(invoice)}
                        >
                          <Eye className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </Card>
      )}

      {sortedData.length > 0 && (
        <DataPagination
          currentPage={currentPage}
          totalItems={totalItems}
          pageSize={pageSize}
          onPageChange={setCurrentPage}
          onPageSizeChange={setPageSize}
        />
      )}

      {showViewAll && invoices.length > 0 && (
        <div className="text-center">
          <Button variant="outline" onClick={onViewAll}>
            View All Invoices
          </Button>
        </div>
      )}

      {/* Invoice View Dialog */}
      {selectedInvoice && (
        <PatientInvoiceView
          invoice={selectedInvoice}
          onClose={() => setSelectedInvoice(null)}
        />
      )}

      {/* Collect Balance Modal */}
      {collectBalanceInvoiceId && (
        <QuickCollectSheet
          open={!!collectBalanceInvoiceId}
          clinicId={invoices.find(i => i.id === collectBalanceInvoiceId)?.clinic_id || undefined}
          patientId={patientId}
          onOpenChange={(o) => { if (!o) setCollectBalanceInvoiceId(null); }}
          invoiceId={collectBalanceInvoiceId}
          onCollected={() => {
            setCollectBalanceInvoiceId(null);
            fetchInvoices();
          }}
        />
      )}
    </div>
  );
};

const PatientInvoiceView: React.FC<{ invoice: any; onClose: () => void }> = ({ invoice, onClose }) => {
  const { branding } = useClinicBranding(invoice?.clinic_id);
  return (
    <InvoiceViewDialog
      open={!!invoice}
      onClose={onClose}
      invoice={invoice}
      clinic={branding}
    />
  );
};
