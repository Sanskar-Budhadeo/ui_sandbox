import { useState, useEffect } from 'react';
import { useClinic } from '@/hooks/useClinic';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { toast } from 'sonner';
import { AlertTriangle, Package, Calendar, Check, ChevronRight, Bell } from 'lucide-react';
import { format } from 'date-fns';
import { Link } from 'react-router-dom';

interface InventoryAlert {
  id: string;
  alert_type: 'low_stock' | 'out_of_stock' | 'expiry_warning' | 'expired';
  item_name: string;
  message: string;
  current_value: number;
  threshold_value: number;
  alert_status: string;
  created_at: string;
}

export function InventoryAlertsWidget() {
  const { clinic } = useClinic();
  const [alerts, setAlerts] = useState<InventoryAlert[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (clinic?.id) {
      fetchAlerts();
    }
  }, [clinic?.id]);

  const fetchAlerts = async () => {
    if (!clinic?.id) return;

    try {
      const { data, error } = await supabase
        .from('inventory_alerts')
        .select('*')
        .eq('clinic_id', clinic.id)
        .in('alert_status', ['pending', 'sent'])
        .order('created_at', { ascending: false })
        .limit(10);

      if (error) throw error;
      setAlerts((data || []) as InventoryAlert[]);
    } catch (error) {
      console.error('Error fetching alerts:', error);
    } finally {
      setLoading(false);
    }
  };

  const acknowledgeAlert = async (alertId: string) => {
    try {
      const { error } = await supabase
        .from('inventory_alerts')
        .update({ 
          alert_status: 'acknowledged',
          acknowledged_at: new Date().toISOString()
        })
        .eq('id', alertId);

      if (error) throw error;

      setAlerts(prev => prev.filter(a => a.id !== alertId));
      toast.success('Alert acknowledged');
    } catch (error) {
      console.error('Error acknowledging alert:', error);
      toast.error('Failed to acknowledge alert');
    }
  };

  const getAlertIcon = (type: string) => {
    switch (type) {
      case 'out_of_stock':
        return <Package className="h-4 w-4 text-red-500" />;
      case 'low_stock':
        return <AlertTriangle className="h-4 w-4 text-amber-500" />;
      case 'expired':
        return <Calendar className="h-4 w-4 text-red-500" />;
      case 'expiry_warning':
        return <Calendar className="h-4 w-4 text-amber-500" />;
      default:
        return <Bell className="h-4 w-4" />;
    }
  };

  const getAlertBadge = (type: string) => {
    switch (type) {
      case 'out_of_stock':
        return <Badge variant="destructive">Out of Stock</Badge>;
      case 'low_stock':
        return <Badge className="bg-amber-500">Low Stock</Badge>;
      case 'expired':
        return <Badge variant="destructive">Expired</Badge>;
      case 'expiry_warning':
        return <Badge className="bg-amber-500">Expiring Soon</Badge>;
      default:
        return <Badge variant="secondary">Alert</Badge>;
    }
  };

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Bell className="h-5 w-5" />
            Inventory Alerts
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="animate-pulse space-y-3">
            {[1, 2, 3].map(i => (
              <div key={i} className="h-12 bg-muted rounded" />
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="flex items-center gap-2">
          <Bell className="h-5 w-5" />
          Inventory Alerts
          {alerts.length > 0 && (
            <Badge variant="destructive" className="ml-2">{alerts.length}</Badge>
          )}
        </CardTitle>
        <Link to="/clinic-admin/alert-settings">
          <Button variant="ghost" size="sm">
            Settings
            <ChevronRight className="h-4 w-4 ml-1" />
          </Button>
        </Link>
      </CardHeader>
      <CardContent>
        {alerts.length === 0 ? (
          <div className="text-center py-6 text-muted-foreground">
            <Check className="h-8 w-8 mx-auto mb-2 text-green-500" />
            <p>No active alerts</p>
            <p className="text-xs">All inventory levels are normal</p>
          </div>
        ) : (
          <ScrollArea className="h-[280px]">
            <div className="space-y-3">
              {alerts.map((alert) => (
                <div 
                  key={alert.id} 
                  className="flex items-start gap-3 p-3 rounded-lg border bg-card hover:bg-muted/50 transition-colors"
                >
                  <div className="mt-0.5">{getAlertIcon(alert.alert_type)}</div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      {getAlertBadge(alert.alert_type)}
                      <span className="text-xs text-muted-foreground">
                        {format(new Date(alert.created_at), 'dd MMM, HH:mm')}
                      </span>
                    </div>
                    <p className="text-sm font-medium truncate">{alert.item_name}</p>
                    <p className="text-xs text-muted-foreground truncate">{alert.message}</p>
                  </div>
                  <Button 
                    variant="ghost" 
                    size="icon"
                    className="h-8 w-8 flex-shrink-0"
                    onClick={() => acknowledgeAlert(alert.id)}
                    title="Acknowledge"
                  >
                    <Check className="h-4 w-4" />
                  </Button>
                </div>
              ))}
            </div>
          </ScrollArea>
        )}
      </CardContent>
    </Card>
  );
}
