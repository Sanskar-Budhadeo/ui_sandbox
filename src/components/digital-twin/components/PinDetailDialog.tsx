import React from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Trash2 } from 'lucide-react';
import type { DigitalTwinPin } from '@/hooks/useDigitalTwin';

interface PinDetailDialogProps {
  pin: DigitalTwinPin | null;
  onClose: () => void;
  onDelete: (pin: DigitalTwinPin) => void;
  isDeleting: boolean;
  zones: { id: string; label: string }[];
}

export const PinDetailDialog: React.FC<PinDetailDialogProps> = ({
  pin, onClose, onDelete, isDeleting, zones,
}) => {
  return (
    <Dialog open={!!pin} onOpenChange={() => onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{pin?.label}</DialogTitle>
        </DialogHeader>
        {pin && (
          <div className="space-y-3">
            <div className="flex gap-2">
              <Badge variant="outline" className="capitalize">{pin.pin_type.replace('_', ' ')}</Badge>
              {pin.severity && <Badge variant="secondary" className="capitalize">{pin.severity}</Badge>}
            </div>
            <p className="text-sm text-muted-foreground">{pin.description || 'No description'}</p>
            <div className="text-xs text-muted-foreground">
              Zone: {zones.find(z => z.id === pin.zone_id)?.label} •
              Position: ({Number(pin.x).toFixed(2)}, {Number(pin.y).toFixed(2)}, {Number(pin.z).toFixed(2)})
            </div>
            {pin.linked_image_url && (
              <div>
                <p className="text-xs font-medium mb-1">Dermascope Image</p>
                <img src={pin.linked_image_url} alt="Dermascope capture" className="rounded-lg max-h-64 w-full object-cover border border-border" />
              </div>
            )}
          </div>
        )}
        <DialogFooter>
          <Button
            variant="destructive"
            size="sm"
            onClick={() => pin && onDelete(pin)}
            disabled={isDeleting}
          >
            <Trash2 className="h-4 w-4 mr-1" /> Delete Pin
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
