import React from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { CreditCard } from 'lucide-react';

interface Props { patientId: string; appointmentId?: string | null; }

const PrepaidCardsTab: React.FC<Props> = () => {
  return (
    <div className="space-y-4">
      <h3 className="text-lg font-semibold text-foreground">Prepaid Cards</h3>
      <Card>
        <CardContent className="p-8 text-center">
          <CreditCard className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
          <p className="text-muted-foreground text-sm">No prepaid cards associated with this patient.</p>
          <p className="text-xs text-muted-foreground/70 mt-1">Use the Wallet tab for stored-value balances.</p>
        </CardContent>
      </Card>
    </div>
  );
};

export default PrepaidCardsTab;
