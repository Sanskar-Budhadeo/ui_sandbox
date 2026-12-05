import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { Receipt, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';

type MasterType = 'procedure' | 'lab' | 'product';

interface Props {
  masterType: MasterType;
  masterId: string;
  masterName: string;
  gstPercent: number | null | undefined;
}

export const BackfillTaxButton: React.FC<Props> = ({ masterType, masterId, masterName, gstPercent }) => {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  const run = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('backfill-master-tax', {
        body: { master_type: masterType, master_id: masterId },
      });
      if (error) throw error;
      const updated = data?.items_updated ?? 0;
      const invoices = data?.invoices_updated ?? 0;
      if (updated === 0) {
        toast.info('No historical lines to update');
      } else {
        toast.success(`Updated ${updated} line(s) across ${invoices} invoice(s)`);
      }
      setOpen(false);
    } catch (e: any) {
      toast.error(e?.message || 'Backfill failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger asChild>
        <Button variant="ghost" size="icon" className="h-7 w-7" title="Apply tax to past invoices">
          <Receipt className="h-3.5 w-3.5" />
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Apply tax to past invoices</AlertDialogTitle>
          <AlertDialogDescription>
            Recalculate tax on existing zero-tax invoice lines for <strong>{masterName}</strong> using <strong>reverse-GST</strong> from the current rate ({gstPercent ?? 0}%).
            <br /><br />
            Line totals and patient-paid amounts will <strong>NOT</strong> change — only the tax split inside each line.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={loading}>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={(e) => { e.preventDefault(); run(); }} disabled={loading || !gstPercent}>
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Apply'}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
