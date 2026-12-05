import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent } from '@/components/ui/card';
import { SegmentIcon } from './IconPicker';
import { fetchSegmentCount } from '@/hooks/useSegmentCustomerCount';

export default function PinnedSegmentsStrip({ clinicId }: { clinicId: string }) {
  const navigate = useNavigate();
  const { data: pinned = [] } = useQuery({
    queryKey: ['pinned-segments', clinicId],
    enabled: !!clinicId,
    queryFn: async () => {
      const { data } = await supabase
        .from('patient_segments')
        .select('id, name, dashboard_icon, filter_json')
        .eq('clinic_id', clinicId)
        .eq('pinned_to_dashboard', true)
        .order('name');
      return data || [];
    },
  });

  const { data: counts = {} } = useQuery({
    queryKey: ['pinned-segments-counts', clinicId, pinned.map((p: any) => p.id).join(',')],
    enabled: pinned.length > 0,
    queryFn: async () => {
      const out: Record<string, number> = {};
      await Promise.all(
        pinned.map(async (s: any) => {
          try { out[s.id] = await fetchSegmentCount(clinicId, s.filter_json || {}); }
          catch { out[s.id] = 0; }
        })
      );
      return out;
    },
  });

  if (!pinned.length) return null;

  return (
    <div>
      <h3 className="text-sm font-semibold text-muted-foreground mb-2">Pinned Segments</h3>
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3">
        {pinned.map((s: any) => (
          <Card
            key={s.id}
            className="cursor-pointer hover:shadow-md transition-shadow"
            onClick={() => navigate('/clinic-admin/marketing/segments')}
          >
            <CardContent className="p-3 flex items-center gap-3">
              <div className="h-9 w-9 rounded-md bg-primary/10 flex items-center justify-center">
                <SegmentIcon name={s.dashboard_icon} className="h-4 w-4 text-primary" />
              </div>
              <div className="min-w-0">
                <p className="text-xs text-muted-foreground truncate">{s.name}</p>
                <p className="text-lg font-bold">{(counts[s.id] ?? '…').toLocaleString?.() ?? counts[s.id] ?? '…'}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
