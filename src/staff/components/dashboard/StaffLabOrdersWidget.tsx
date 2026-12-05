import React, { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { FlaskConical, Clock, User, Calendar, Loader2 } from 'lucide-react';
import { format } from 'date-fns';
import { toast } from 'sonner';

interface LabOrder {
  id: string;
  order_number: string;
  test_name: string;
  priority: string;
  status: string;
  ordered_at: string;
  patient?: { full_name: string };
  doctor?: { full_name: string };
}

interface StaffLabOrdersWidgetProps {
  branchId: string;
  clinicId: string;
  canMarkCollected?: boolean;
}

export const StaffLabOrdersWidget: React.FC<StaffLabOrdersWidgetProps> = ({
  branchId,
  clinicId,
  canMarkCollected = true,
}) => {
  const [orders, setOrders] = useState<LabOrder[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadOrders();
    const interval = setInterval(loadOrders, 30000);
    return () => clearInterval(interval);
  }, [branchId, clinicId]);

  const loadOrders = async () => {
    if (!clinicId) { setOrders([]); setLoading(false); return; }
    try {
      const { data, error } = await supabase
        .from('lab_test_orders')
        .select(`
          id, order_number, test_name, priority, status, ordered_at,
          patient:profiles!lab_test_orders_patient_id_fkey(full_name),
          doctor:profiles!lab_test_orders_doctor_id_fkey(full_name)
        `)
        .eq('branch_id', branchId).eq('clinic_id', clinicId)
        .in('status', ['pending', 'collected', 'in_progress'])
        .order('ordered_at', { ascending: true })
        .limit(20);

      if (error) throw error;
      setOrders(data || []);
    } catch (error) {
      console.error('Error loading lab orders:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleMarkCollected = async (orderId: string) => {
    if (!clinicId) return;
    try {
      const { error } = await supabase
        .from('lab_test_orders')
        .update({ status: 'collected', collected_at: new Date().toISOString() })
        .eq('id', orderId).eq('clinic_id', clinicId).eq('branch_id', branchId);

      if (error) throw error;
      toast.success('Sample marked as collected');
      loadOrders();
    } catch (error: any) {
      toast.error(error.message || 'Failed to update');
    }
  };

  const getPriorityStyle = (priority: string) => {
    const styles: Record<string, string> = {
      routine: 'bg-muted text-muted-foreground',
      urgent: 'bg-amber-100 text-amber-700',
      stat: 'bg-red-100 text-red-700',
    };
    return styles[priority] || 'bg-muted text-muted-foreground';
  };

  const getStatusStyle = (status: string) => {
    const styles: Record<string, string> = {
      pending: 'bg-amber-100 text-amber-700',
      collected: 'bg-blue-100 text-blue-700',
      in_progress: 'bg-purple-100 text-purple-700',
    };
    return styles[status] || 'bg-muted text-muted-foreground';
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <FlaskConical className="h-5 w-5" />
          Pending Lab Orders
          {orders.length > 0 && (
            <Badge variant="secondary" className="ml-1">{orders.length}</Badge>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
          </div>
        ) : orders.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <FlaskConical className="h-8 w-8 mx-auto mb-2 opacity-40" />
            <p className="text-sm">No pending lab orders</p>
          </div>
        ) : (
          <ScrollArea className="max-h-[400px]">
            <div className="space-y-2">
              {orders.map(order => (
                <div
                  key={order.id}
                  className="flex items-center justify-between p-3 rounded-lg border bg-card hover:shadow-sm transition-shadow"
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-medium text-sm truncate">{order.test_name}</span>
                      <Badge className={getPriorityStyle(order.priority)}>{order.priority}</Badge>
                      <Badge className={getStatusStyle(order.status)}>{order.status.replace('_', ' ')}</Badge>
                    </div>
                    <div className="flex items-center gap-3 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <User className="h-3 w-3" />
                        {order.patient?.full_name || 'Unknown'}
                      </span>
                      <span className="flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {format(new Date(order.ordered_at), 'h:mm a')}
                      </span>
                    </div>
                  </div>
                  {canMarkCollected && order.status === 'pending' && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 text-xs ml-2"
                      onClick={() => handleMarkCollected(order.id)}
                    >
                      Mark Collected
                    </Button>
                  )}
                </div>
              ))}
            </div>
          </ScrollArea>
        )}
      </CardContent>
    </Card>
  );
};
