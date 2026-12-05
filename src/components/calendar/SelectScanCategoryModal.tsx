import React from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { User, Scissors, Scan } from 'lucide-react';
import type { ScanCategory } from './utils/scanCategory';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelect: (category: ScanCategory) => void;
  patientName?: string;
}

const OPTIONS: { id: ScanCategory; title: string; description: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'face', title: 'Face Profile Analysis', description: 'Multi-zone facial skin analysis', icon: User },
  { id: 'hair', title: 'Hair Profile Analysis', description: 'Scalp and hair health assessment', icon: Scissors },
  { id: 'skin_area', title: 'Targeted Skin Areas', description: 'Specific lesions, body zones', icon: Scan },
];

export const SelectScanCategoryModal: React.FC<Props> = ({ open, onOpenChange, onSelect, patientName }) => {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Choose AI Scan Type</DialogTitle>
          <DialogDescription>
            {patientName ? `Select the scan category for ${patientName}.` : 'Select the scan category to perform.'}
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-3 mt-2">
          {OPTIONS.map(opt => {
            const Icon = opt.icon;
            return (
              <Button
                key={opt.id}
                variant="outline"
                className="h-auto justify-start gap-3 py-4 px-4"
                onClick={() => onSelect(opt.id)}
              >
                <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                  <Icon className="w-5 h-5 text-primary" />
                </div>
                <div className="text-left">
                  <div className="font-medium text-foreground">{opt.title}</div>
                  <div className="text-xs text-muted-foreground">{opt.description}</div>
                </div>
              </Button>
            );
          })}
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default SelectScanCategoryModal;
