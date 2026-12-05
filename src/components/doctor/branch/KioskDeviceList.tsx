import { Card } from '@/components/ui/card';
import { Monitor, Building2, Copy, Calendar } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { format } from 'date-fns';

interface KioskDevice {
  id: string;
  device_name: string;
  device_code: string;
  location?: string;
  status: string;
  last_login?: string;
  clinic_branches?: {
    branch_name: string;
  };
  created_at: string;
}

interface KioskDeviceListProps {
  devices: KioskDevice[];
  isLoading: boolean;
}

export const KioskDeviceList = ({ devices, isLoading }: KioskDeviceListProps) => {
  const copyDeviceCode = (code: string) => {
    navigator.clipboard.writeText(code);
    toast.success('Device code copied to clipboard');
  };

  if (isLoading) {
    return <div>Loading devices...</div>;
  }

  if (devices.length === 0) {
    return (
      <Card className="p-12 text-center">
        <Monitor className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
        <h3 className="text-lg font-semibold mb-2">No kiosk devices yet</h3>
        <p className="text-muted-foreground">
          Add kiosk devices to enable self-service for patients
        </p>
      </Card>
    );
  }

  return (
    <div className="grid gap-4 md:grid-cols-2">
      {devices.map((device) => (
        <Card key={device.id} className="p-6">
          <div className="flex items-start justify-between mb-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-primary/10">
                <Monitor className="h-5 w-5 text-primary" />
              </div>
              <div>
                <h3 className="font-semibold">{device.device_name}</h3>
                <p className="text-sm text-muted-foreground">{device.location}</p>
              </div>
            </div>
            <Badge variant={device.status === 'active' ? "default" : "secondary"}>
              {device.status}
            </Badge>
          </div>
          
          <div className="space-y-2 text-sm">
            {device.clinic_branches && (
              <div className="flex items-center gap-2 text-muted-foreground">
                <Building2 className="h-4 w-4" />
                <span>{device.clinic_branches.branch_name}</span>
              </div>
            )}
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Device Code:</span>
              <div className="flex items-center gap-2">
                <code className="px-2 py-1 bg-muted rounded text-xs font-mono">
                  {device.device_code}
                </code>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => copyDeviceCode(device.device_code)}
                >
                  <Copy className="h-3 w-3" />
                </Button>
              </div>
            </div>
            {device.last_login && (
              <div className="flex items-center gap-2 text-muted-foreground">
                <Calendar className="h-4 w-4" />
                <span>Last login: {format(new Date(device.last_login), 'PPp')}</span>
              </div>
            )}
          </div>
        </Card>
      ))}
    </div>
  );
};
