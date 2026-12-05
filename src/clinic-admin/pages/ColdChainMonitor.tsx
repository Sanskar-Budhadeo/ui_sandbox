import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Thermometer, AlertTriangle, Plus, Loader2, CheckCircle, Wifi, WifiOff, Bell } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useClinicAdminAuth } from '../hooks/useClinicAdminAuth';
import { useBranchFilter } from '../hooks/useBranchFilter';
import { useToast } from '@/hooks/use-toast';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { MasterBulkImportButton } from '@/components/bulk-upload';
import { format, formatDistanceToNow } from 'date-fns';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine } from 'recharts';

export default function ColdChainMonitor() {
  const { clinicId } = useClinicAdminAuth();
  const { selectedBranchId } = useBranchFilter();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [addDeviceOpen, setAddDeviceOpen] = useState(false);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string | null>(null);
  const [deviceForm, setDeviceForm] = useState({
    device_name: '',
    device_serial: '',
    location_description: '',
    min_temp: '2',
    max_temp: '8',
  });

  // Fetch devices
  const { data: devices = [], isLoading } = useQuery({
    queryKey: ['cold-chain-devices', clinicId, selectedBranchId],
    queryFn: async () => {
      if (!clinicId) return [];
      let query = supabase
        .from('cold_chain_devices')
        .select('*')
        .eq('clinic_id', clinicId)
        .order('device_name');
      if (selectedBranchId) query = query.eq('branch_id', selectedBranchId);
      const { data, error } = await query;
      if (error) throw error;
      return data || [];
    },
    enabled: !!clinicId,
  });

  // Fetch readings for selected device (last 24h)
  const { data: readings = [] } = useQuery({
    queryKey: ['cold-chain-readings', selectedDeviceId],
    queryFn: async () => {
      if (!selectedDeviceId) return [];
      const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      const { data, error } = await supabase
        .from('cold_chain_readings')
        .select('*')
        .eq('device_id', selectedDeviceId)
        .gte('recorded_at', since)
        .order('recorded_at', { ascending: true });
      if (error) throw error;
      return data || [];
    },
    enabled: !!selectedDeviceId,
    refetchInterval: 30000,
  });

  // Fetch recent alerts
  const { data: alerts = [] } = useQuery({
    queryKey: ['cold-chain-alerts', clinicId],
    queryFn: async () => {
      if (!clinicId) return [];
      const deviceIds = devices.map(d => d.id);
      if (!deviceIds.length) return [];
      const { data, error } = await supabase
        .from('cold_chain_alerts')
        .select('*, cold_chain_devices(device_name)')
        .in('device_id', deviceIds)
        .order('created_at', { ascending: false })
        .limit(20);
      if (error) throw error;
      return data || [];
    },
    enabled: !!clinicId && devices.length > 0,
  });

  const addDevice = useMutation({
    mutationFn: async () => {
      if (!clinicId) throw new Error('No clinic');
      const { error } = await supabase.from('cold_chain_devices').insert({
        clinic_id: clinicId,
        branch_id: selectedBranchId || null,
        device_name: deviceForm.device_name,
        device_serial: deviceForm.device_serial || null,
        location_description: deviceForm.location_description || null,
        min_temp: parseFloat(deviceForm.min_temp),
        max_temp: parseFloat(deviceForm.max_temp),
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast({ title: 'Device added' });
      setAddDeviceOpen(false);
      setDeviceForm({ device_name: '', device_serial: '', location_description: '', min_temp: '2', max_temp: '8' });
      queryClient.invalidateQueries({ queryKey: ['cold-chain-devices'] });
    },
    onError: (err: any) => toast({ title: 'Failed', description: err.message, variant: 'destructive' }),
  });

  const acknowledgeAlert = useMutation({
    mutationFn: async (alertId: string) => {
      const { data: { user } } = await supabase.auth.getUser();
      const { error } = await supabase.from('cold_chain_alerts')
        .update({ acknowledged_by: user?.id, acknowledged_at: new Date().toISOString() })
        .eq('id', alertId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cold-chain-alerts'] });
      toast({ title: 'Alert acknowledged' });
    },
  });

  const getDeviceStatus = (device: any) => {
    if (!device.last_reading_at) return 'offline';
    const lastReading = new Date(device.last_reading_at);
    const minutesAgo = (Date.now() - lastReading.getTime()) / (1000 * 60);
    if (minutesAgo > 30) return 'offline';
    if (device.last_temperature != null && (device.last_temperature < device.min_temp || device.last_temperature > device.max_temp)) return 'breach';
    return 'normal';
  };

  const selectedDevice = devices.find((d: any) => d.id === selectedDeviceId);

  const chartData = readings.map((r: any) => ({
    time: format(new Date(r.recorded_at), 'HH:mm'),
    temperature: Number(r.temperature),
    humidity: r.humidity ? Number(r.humidity) : null,
  }));

  if (!clinicId) return <div className="text-center py-12 text-muted-foreground">Loading...</div>;

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <Thermometer className="h-8 w-8 text-primary" />
              <div>
                <p className="text-2xl font-bold">{devices.length}</p>
                <p className="text-sm text-muted-foreground">Total Devices</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <CheckCircle className="h-8 w-8 text-scoring-excellent" />
              <div>
                <p className="text-2xl font-bold">{devices.filter((d: any) => getDeviceStatus(d) === 'normal').length}</p>
                <p className="text-sm text-muted-foreground">Normal</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <AlertTriangle className="h-8 w-8 text-scoring-poor" />
              <div>
                <p className="text-2xl font-bold">{devices.filter((d: any) => getDeviceStatus(d) === 'breach').length}</p>
                <p className="text-sm text-muted-foreground">Breaches</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <WifiOff className="h-8 w-8 text-muted-foreground" />
              <div>
                <p className="text-2xl font-bold">{devices.filter((d: any) => getDeviceStatus(d) === 'offline').length}</p>
                <p className="text-sm text-muted-foreground">Offline</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Device List */}
        <Card className="lg:col-span-1">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
            <CardTitle className="text-lg">Devices</CardTitle>
            <div className="flex items-center gap-2">
              <MasterBulkImportButton
                entity="cold_chain_device"
                clinicId={clinicId}
                branchId={selectedBranchId ?? null}
                onComplete={() => queryClient.invalidateQueries({ queryKey: ['cold-chain-devices'] })}
                label="Import"
              />
              <Button size="sm" onClick={() => setAddDeviceOpen(true)}>
                <Plus className="h-4 w-4 mr-1" /> Add
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-2">
            {isLoading ? (
              <div className="flex justify-center py-8"><Loader2 className="h-6 w-6 animate-spin" /></div>
            ) : devices.length === 0 ? (
              <p className="text-center py-8 text-muted-foreground text-sm">No devices registered</p>
            ) : (
              devices.map((device: any) => {
                const status = getDeviceStatus(device);
                return (
                  <div
                    key={device.id}
                    onClick={() => setSelectedDeviceId(device.id)}
                    className={`p-3 rounded-lg border cursor-pointer transition-colors ${
                      selectedDeviceId === device.id ? 'border-primary bg-primary/5' : 'hover:bg-muted/50'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-sm">{device.device_name}</span>
                      {status === 'normal' && <Badge className="bg-scoring-excellent text-white">OK</Badge>}
                      {status === 'breach' && <Badge variant="destructive">BREACH</Badge>}
                      {status === 'offline' && <Badge variant="secondary">Offline</Badge>}
                    </div>
                    <div className="flex items-center gap-2 mt-1">
                      {device.last_temperature != null && (
                        <span className={`text-lg font-bold ${
                          status === 'breach' ? 'text-destructive' : 'text-foreground'
                        }`}>
                          {Number(device.last_temperature).toFixed(1)}°C
                        </span>
                      )}
                      <span className="text-xs text-muted-foreground">
                        Range: {device.min_temp}–{device.max_temp}°C
                      </span>
                    </div>
                    {device.last_reading_at && (
                      <p className="text-xs text-muted-foreground mt-1">
                        {formatDistanceToNow(new Date(device.last_reading_at), { addSuffix: true })}
                      </p>
                    )}
                    {device.location_description && (
                      <p className="text-xs text-muted-foreground">{device.location_description}</p>
                    )}
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>

        {/* Temperature Chart */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-lg">
              {selectedDevice ? `${selectedDevice.device_name} — 24h Temperature` : 'Select a device'}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {!selectedDevice ? (
              <div className="flex items-center justify-center h-[300px] text-muted-foreground">
                Select a device to view temperature chart
              </div>
            ) : chartData.length === 0 ? (
              <div className="flex items-center justify-center h-[300px] text-muted-foreground">
                No readings in the last 24 hours
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                  <XAxis dataKey="time" className="text-xs" stroke="hsl(var(--muted-foreground))" />
                  <YAxis domain={['auto', 'auto']} className="text-xs" stroke="hsl(var(--muted-foreground))" />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'hsl(var(--card))',
                      border: '1px solid hsl(var(--border))',
                      borderRadius: '8px',
                    }}
                  />
                  <ReferenceLine y={selectedDevice.min_temp} stroke="hsl(var(--destructive))" strokeDasharray="5 5" label="Min" />
                  <ReferenceLine y={selectedDevice.max_temp} stroke="hsl(var(--destructive))" strokeDasharray="5 5" label="Max" />
                  <Line type="monotone" dataKey="temperature" stroke="hsl(var(--primary))" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recent Alerts */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Bell className="h-5 w-5" />
            Recent Alerts
          </CardTitle>
        </CardHeader>
        <CardContent>
          {alerts.length === 0 ? (
            <p className="text-center py-6 text-muted-foreground">No alerts</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Device</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Temp</TableHead>
                  <TableHead>Time</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {alerts.map((alert: any) => (
                  <TableRow key={alert.id}>
                    <TableCell className="font-medium">{(alert.cold_chain_devices as any)?.device_name}</TableCell>
                    <TableCell>
                      <Badge variant={alert.alert_type === 'temperature_breach' ? 'destructive' : 'secondary'}>
                        {alert.alert_type.replace('_', ' ')}
                      </Badge>
                    </TableCell>
                    <TableCell>{alert.temperature != null ? `${Number(alert.temperature).toFixed(1)}°C` : '-'}</TableCell>
                    <TableCell>{format(new Date(alert.created_at), 'dd MMM HH:mm')}</TableCell>
                    <TableCell>
                      {alert.acknowledged_at ? (
                        <Badge variant="outline" className="text-scoring-excellent">Acknowledged</Badge>
                      ) : (
                        <Badge variant="destructive">Unacknowledged</Badge>
                      )}
                    </TableCell>
                    <TableCell>
                      {!alert.acknowledged_at && (
                        <Button size="sm" variant="outline" onClick={() => acknowledgeAlert.mutate(alert.id)}>
                          Acknowledge
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Add Device Dialog */}
      <Dialog open={addDeviceOpen} onOpenChange={setAddDeviceOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Register IoT Temperature Sensor</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium">Device Name</label>
              <Input placeholder="e.g., Fridge A - Main Clinic" value={deviceForm.device_name} onChange={(e) => setDeviceForm(prev => ({ ...prev, device_name: e.target.value }))} />
            </div>
            <div>
              <label className="text-sm font-medium">Serial Number</label>
              <Input placeholder="Optional" value={deviceForm.device_serial} onChange={(e) => setDeviceForm(prev => ({ ...prev, device_serial: e.target.value }))} />
            </div>
            <div>
              <label className="text-sm font-medium">Location</label>
              <Input placeholder="e.g., Storage Room B" value={deviceForm.location_description} onChange={(e) => setDeviceForm(prev => ({ ...prev, location_description: e.target.value }))} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-sm font-medium">Min Temp (°C)</label>
                <Input type="number" step="0.5" value={deviceForm.min_temp} onChange={(e) => setDeviceForm(prev => ({ ...prev, min_temp: e.target.value }))} />
              </div>
              <div>
                <label className="text-sm font-medium">Max Temp (°C)</label>
                <Input type="number" step="0.5" value={deviceForm.max_temp} onChange={(e) => setDeviceForm(prev => ({ ...prev, max_temp: e.target.value }))} />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddDeviceOpen(false)}>Cancel</Button>
            <Button onClick={() => addDevice.mutate()} disabled={addDevice.isPending || !deviceForm.device_name}>
              {addDevice.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
              Add Device
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
