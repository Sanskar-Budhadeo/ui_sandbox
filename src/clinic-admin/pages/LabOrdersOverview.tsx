import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useClinic } from '@/hooks/useClinic';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { FlaskConical, Clock, CheckCircle, AlertCircle, Plus, Search } from 'lucide-react';
import { format } from 'date-fns';
import { LabTestBookingDialog } from '@/components/lab/LabTestBookingDialog';
import { useAuth } from '@/contexts/AuthContext';
import { useTablePagination } from '@/hooks/useTablePagination';
import { DataPagination } from '@/components/ui/data-pagination';
import { LabOrderDetailDialog } from '../components/LabOrderDetailDialog';
import { QuickLabReportUpload } from '../components/lab/QuickLabReportUpload';
import { Upload } from 'lucide-react';

export default function LabOrdersOverview() {
  const { clinic } = useClinic();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [statusFilter, setStatusFilter] = useState('all');
  const [uploadOrder, setUploadOrder] = useState<any | null>(null);
  const [showBooking, setShowBooking] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedOrder, setSelectedOrder] = useState<any>(null);

  const { data: orders = [], isLoading } = useQuery({
    queryKey: ['lab-orders-overview', clinic?.id, statusFilter],
    queryFn: async () => {
      if (!clinic?.id) return [];
      let query = supabase
        .from('lab_test_orders')
        .select(`
          *,
          patient:profiles!lab_test_orders_patient_id_fkey(full_name),
          doctor:profiles!lab_test_orders_doctor_id_fkey(full_name)
        `)
        .eq('clinic_id', clinic.id)
        .order('created_at', { ascending: false })
        .limit(100);

      if (statusFilter !== 'all') {
        query = query.eq('status', statusFilter);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data || [];
    },
    enabled: !!clinic?.id,
    staleTime: 30_000,
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
  });

  const statusCounts = orders.reduce((acc: Record<string, number>, o: any) => {
    acc[o.status] = (acc[o.status] || 0) + 1;
    return acc;
  }, {});

  const filteredOrders = orders.filter((o: any) => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return (
      o.test_name?.toLowerCase().includes(q) ||
      o.patient?.full_name?.toLowerCase().includes(q) ||
      o.doctor?.full_name?.toLowerCase().includes(q)
    );
  });

  const {
    paginatedData,
    currentPage,
    pageSize,
    totalItems,
    setCurrentPage,
    setPageSize,
  } = useTablePagination(filteredOrders);

  const handleBookingSuccess = () => {
    queryClient.invalidateQueries({ queryKey: ['lab-orders-overview'] });
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Card key={i}>
              <CardContent className="p-4 text-center space-y-2">
                <Skeleton className="h-5 w-5 mx-auto rounded-full" />
                <Skeleton className="h-8 w-12 mx-auto" />
                <Skeleton className="h-3 w-16 mx-auto" />
              </CardContent>
            </Card>
          ))}
        </div>
        <div className="flex items-center gap-3">
          <Skeleton className="h-9 w-[180px]" />
        </div>
        <Card>
          <CardHeader className="pb-3">
            <Skeleton className="h-5 w-32" />
          </CardHeader>
          <CardContent className="p-0">
            <div className="space-y-0">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="flex items-center gap-4 px-4 py-3 border-b last:border-b-0">
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="h-5 w-16 rounded-full" />
                  <Skeleton className="h-3 w-28" />
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4 text-center">
            <FlaskConical className="h-5 w-5 mx-auto mb-1 text-primary" />
            <p className="text-2xl font-bold">{orders.length}</p>
            <p className="text-xs text-muted-foreground">Total Orders</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <Clock className="h-5 w-5 mx-auto mb-1 text-scoring-average" />
            <p className="text-2xl font-bold">{statusCounts['pending'] || 0}</p>
            <p className="text-xs text-muted-foreground">Pending</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <AlertCircle className="h-5 w-5 mx-auto mb-1 text-category-cosmetic" />
            <p className="text-2xl font-bold">{statusCounts['in_progress'] || statusCounts['sample_collected'] || 0}</p>
            <p className="text-xs text-muted-foreground">In Progress</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <CheckCircle className="h-5 w-5 mx-auto mb-1 text-scoring-excellent" />
            <p className="text-2xl font-bold">{statusCounts['completed'] || 0}</p>
            <p className="text-xs text-muted-foreground">Completed</p>
          </CardContent>
        </Card>
      </div>

      {/* Search + Filter + Create Button */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-3 flex-wrap">
          <div className="relative w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search tests, patients..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9"
            />
          </div>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-[180px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All</SelectItem>
              <SelectItem value="pending">Pending</SelectItem>
              <SelectItem value="sample_collected">Sample Collected</SelectItem>
              <SelectItem value="in_progress">In Progress</SelectItem>
              <SelectItem value="completed">Completed</SelectItem>
              <SelectItem value="cancelled">Cancelled</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <Button onClick={() => setShowBooking(true)} size="sm">
          <Plus className="h-4 w-4 mr-1" />
          New Lab Order
        </Button>
      </div>

      {/* Orders Table */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Lab Orders ({filteredOrders.length})</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/30">
                  <th className="text-left px-4 py-3 font-medium">Test</th>
                  <th className="text-left px-4 py-3 font-medium">Patient</th>
                  <th className="text-left px-4 py-3 font-medium">Ordered By</th>
                  <th className="text-left px-4 py-3 font-medium">Status</th>
                  <th className="text-left px-4 py-3 font-medium">Date</th>
                  <th className="text-right px-4 py-3 font-medium">Report</th>
                </tr>
              </thead>
              <tbody>
                {paginatedData.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="text-center py-8 text-muted-foreground">
                      No lab orders found
                    </td>
                  </tr>
                ) : (
                  paginatedData.map((order: any) => (
                    <tr
                      key={order.id}
                      className="border-b hover:bg-muted/20 transition-colors cursor-pointer"
                      onClick={() => navigate(`/clinic-admin/lab-orders/${order.id}`)}
                    >
                      <td className="px-4 py-3 font-medium">{order.test_name || '—'}</td>
                      <td className="px-4 py-3">{order.patient?.full_name || '—'}</td>
                      <td className="px-4 py-3 text-muted-foreground">{order.doctor?.full_name || '—'}</td>
                      <td className="px-4 py-3">
                        <Badge
                          variant={
                            order.status === 'completed' ? 'default'
                            : order.status === 'cancelled' ? 'destructive'
                            : 'secondary'
                          }
                          className="text-xs capitalize"
                        >
                          {order.status?.replace(/_/g, ' ')}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground text-xs">
                        {format(new Date(order.created_at), 'dd MMM yyyy HH:mm')}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {order.status !== 'cancelled' && (
                          <Button size="sm" variant={order.status === 'completed' ? 'outline' : 'default'} className="h-8"
                            onClick={(e) => { e.stopPropagation(); setUploadOrder(order); }}>
                            <Upload className="h-3.5 w-3.5 mr-1" />{order.status === 'completed' ? 'Reports' : 'Upload'}
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <DataPagination
            currentPage={currentPage}
            totalItems={totalItems}
            pageSize={pageSize}
            onPageChange={setCurrentPage}
            onPageSizeChange={setPageSize}
          />
        </CardContent>
      </Card>

      <QuickLabReportUpload order={uploadOrder} onClose={() => setUploadOrder(null)}
        onSaved={() => queryClient.invalidateQueries({ queryKey: ['lab-orders-overview'] })} />

      {/* Lab Test Booking Dialog */}
      <LabTestBookingDialog
        open={showBooking}
        onOpenChange={setShowBooking}
        doctorId={user?.id}
        clinicId={clinic?.id}
        onSuccess={handleBookingSuccess}
      />

      {/* Lab Order Detail Dialog */}
      <LabOrderDetailDialog
        order={selectedOrder}
        open={!!selectedOrder}
        onOpenChange={(open) => { if (!open) setSelectedOrder(null); }}
        onUpdated={handleBookingSuccess}
      />
    </div>
  );
}
