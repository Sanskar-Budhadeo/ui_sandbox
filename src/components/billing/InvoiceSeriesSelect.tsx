/**
 * InvoiceSeriesSelect — dropdown of clinic invoice number prefixes (series).
 */
import React, { useEffect, useState } from 'react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Hash } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';

interface SeriesRow {
  id: string;
  prefix: string;
  current_number: number;
  is_default: boolean;
}

interface InvoiceSeriesSelectProps {
  clinicId: string;
  value: string | null;
  onChange: (seriesId: string | null) => void;
  className?: string;
}

export const InvoiceSeriesSelect: React.FC<InvoiceSeriesSelectProps> = ({
  clinicId,
  value,
  onChange,
  className = '',
}) => {
  const [series, setSeries] = useState<SeriesRow[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data } = await supabase
        .from('invoice_number_series')
        .select('id, prefix, current_number, is_default')
        .eq('clinic_id', clinicId)
        .eq('is_active', true)
        .order('is_default', { ascending: false });
      if (cancelled) return;
      setSeries((data as SeriesRow[]) || []);
      setLoaded(true);
      if (!value && data && data.length > 0) {
        const def = data.find((s) => s.is_default) || data[0];
        onChange(def.id);
      }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clinicId]);

  if (loaded && series.length === 0) return null;

  return (
    <Select value={value || ''} onValueChange={(v) => onChange(v || null)}>
      <SelectTrigger className={`h-8 text-xs ${className}`}>
        <Hash className="h-3 w-3 mr-1 text-muted-foreground" />
        <SelectValue placeholder="Invoice series" />
      </SelectTrigger>
      <SelectContent>
        {series.map((s) => (
          <SelectItem key={s.id} value={s.id} className="text-xs">
            {s.prefix} — next #{s.current_number + 1}
            {s.is_default && <span className="ml-1 text-muted-foreground">(default)</span>}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
};
