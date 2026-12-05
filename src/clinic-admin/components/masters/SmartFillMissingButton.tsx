import { useState } from 'react';
import { Sparkles, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';

/** Bulk AI fill of blank master details (never overwrites entered values). */
export function SmartFillMissingButton({ clinicId, kind, onDone }: { clinicId?: string; kind: 'medicine' | 'lab'; onDone?: () => void }) {
  const [busy, setBusy] = useState(false);
  const run = async () => {
    if (!clinicId || busy) return;
    setBusy(true);
    let total = 0;
    try {
      for (let i = 0; i < 40; i++) {
        const { data, error } = await supabase.functions.invoke('smart-fill-masters', { body: { clinic_id: clinicId, kind } });
        if (error || data?.error) throw new Error(data?.error || 'Smart fill failed');
        total += data.updated || 0;
        if (!data.remaining) break;
        toast.loading(`Smart filling… ${data.remaining} left`, { id: 'smart-fill' });
      }
      toast.success(total ? `Smart filled ${total} ${kind === 'lab' ? 'lab tests' : 'medicines'} — please review` : 'Nothing missing to fill', { id: 'smart-fill' });
      onDone?.();
    } catch (e: any) {
      toast.error(e.message || 'Smart fill failed', { id: 'smart-fill' });
    } finally { setBusy(false); }
  };
  return (
    <Button variant="outline" size="sm" onClick={run} disabled={!clinicId || busy}>
      {busy ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <Sparkles className="h-4 w-4 mr-1" />}Smart fill missing
    </Button>
  );
}
