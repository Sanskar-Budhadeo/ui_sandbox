import React from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { PIN_TYPES } from '@/hooks/useDigitalTwin';

export interface NewPinState {
  label: string;
  pin_type: string;
  description: string;
  severity: string;
}

interface AddPinDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  zoneLabel: string | undefined;
  newPin: NewPinState;
  onNewPinChange: (pin: NewPinState) => void;
  onSubmit: () => void;
  isSubmitting: boolean;
}

export const AddPinDialog: React.FC<AddPinDialogProps> = ({
  open, onOpenChange, zoneLabel, newPin, onNewPinChange, onSubmit, isSubmitting,
}) => {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add Pin to {zoneLabel}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <Label>Label</Label>
            <Input
              value={newPin.label}
              onChange={(e) => onNewPinChange({ ...newPin, label: e.target.value })}
              placeholder="e.g., Acne lesion cluster"
            />
          </div>
          <div>
            <Label>Pin Type</Label>
            <Select value={newPin.pin_type} onValueChange={(v) => onNewPinChange({ ...newPin, pin_type: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {PIN_TYPES.map(t => (
                  <SelectItem key={t.value} value={t.value}>
                    <div className="flex items-center gap-2">
                      <div className="w-2 h-2 rounded-full" style={{ backgroundColor: t.color }} />
                      {t.label}
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Severity</Label>
            <Select value={newPin.severity} onValueChange={(v) => onNewPinChange({ ...newPin, severity: v })}>
              <SelectTrigger><SelectValue placeholder="Optional" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="mild">Mild</SelectItem>
                <SelectItem value="moderate">Moderate</SelectItem>
                <SelectItem value="severe">Severe</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Description</Label>
            <Textarea
              value={newPin.description}
              onChange={(e) => onNewPinChange({ ...newPin, description: e.target.value })}
              placeholder="Clinical notes..."
              rows={3}
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={onSubmit} disabled={!newPin.label || isSubmitting}>
            Add Pin
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
