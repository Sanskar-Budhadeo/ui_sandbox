import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { AlertTriangle, Building2, Plus, CheckCircle2 } from 'lucide-react';

export interface VendorMatch {
  vendorId: string;
  vendorName: string;
  gstNumber?: string;
  email?: string;
  matchScore: number;
  matchReason: string;
}

interface VendorMatchPopupProps {
  open: boolean;
  onClose: () => void;
  extractedVendor: {
    name: string;
    gstNumber?: string;
    email?: string;
    address?: string;
  };
  matches: VendorMatch[];
  onSelectExisting: (vendorId: string) => void;
  onCreateNew: () => void;
}

export function VendorMatchPopup({
  open,
  onClose,
  extractedVendor,
  matches,
  onSelectExisting,
  onCreateNew
}: VendorMatchPopupProps) {
  const [selectedOption, setSelectedOption] = useState<string>('');

  const handleConfirm = () => {
    if (selectedOption === 'new') {
      onCreateNew();
    } else if (selectedOption) {
      onSelectExisting(selectedOption);
    }
    onClose();
  };

  const getMatchBadgeVariant = (score: number) => {
    if (score >= 95) return 'default';
    if (score >= 80) return 'secondary';
    return 'outline';
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-scoring-average" />
            Possible Vendor Matches Found
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="p-4 bg-muted rounded-lg">
            <p className="text-sm text-muted-foreground mb-1">Extracted from document:</p>
            <p className="font-medium">{extractedVendor.name}</p>
            {extractedVendor.gstNumber && (
              <p className="text-sm">GST: {extractedVendor.gstNumber}</p>
            )}
            {extractedVendor.email && (
              <p className="text-sm">Email: {extractedVendor.email}</p>
            )}
          </div>

          <RadioGroup value={selectedOption} onValueChange={setSelectedOption}>
            {matches.map((match) => (
              <div
                key={match.vendorId}
                className={`flex items-start space-x-3 p-4 border rounded-lg transition-colors cursor-pointer ${
                  selectedOption === match.vendorId ? 'border-primary bg-primary/5' : 'hover:bg-muted/50'
                }`}
                onClick={() => setSelectedOption(match.vendorId)}
              >
                <RadioGroupItem value={match.vendorId} id={match.vendorId} className="mt-1" />
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <Building2 className="h-4 w-4 text-muted-foreground" />
                    <Label htmlFor={match.vendorId} className="font-medium cursor-pointer">
                      {match.vendorName}
                    </Label>
                    <Badge variant={getMatchBadgeVariant(match.matchScore)}>
                      {match.matchScore}% match
                    </Badge>
                  </div>
                  <p className="text-sm text-muted-foreground mt-1">
                    {match.matchReason}
                  </p>
                  {match.gstNumber && (
                    <p className="text-xs text-muted-foreground">GST: {match.gstNumber}</p>
                  )}
                </div>
              </div>
            ))}

            <div
              className={`flex items-start space-x-3 p-4 border rounded-lg transition-colors cursor-pointer ${
                selectedOption === 'new' ? 'border-primary bg-primary/5' : 'hover:bg-muted/50'
              }`}
              onClick={() => setSelectedOption('new')}
            >
              <RadioGroupItem value="new" id="new" className="mt-1" />
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <Plus className="h-4 w-4 text-muted-foreground" />
                  <Label htmlFor="new" className="font-medium cursor-pointer">
                    Create new vendor
                  </Label>
                </div>
                <p className="text-sm text-muted-foreground mt-1">
                  Add "{extractedVendor.name}" as a new vendor
                </p>
              </div>
            </div>
          </RadioGroup>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={handleConfirm} disabled={!selectedOption}>
            <CheckCircle2 className="h-4 w-4 mr-2" />
            Confirm Selection
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
