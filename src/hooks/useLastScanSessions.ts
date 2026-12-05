import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export interface ScanSessionImage {
  key: string;
  url: string;
}

export interface ScanSession {
  id: string;
  createdAt: string;
  sessionType: 'facial' | 'hair';
  images: ScanSessionImage[];
}

/**
 * Loads the patient's most recent completed scan sessions (facial + hair)
 * so the Start Visit drawer can show a Before/After comparison on follow-ups.
 */
export function useLastScanSessions(patientId?: string | null, limit = 5) {
  return useQuery({
    queryKey: ['last-scan-sessions', patientId, limit],
    enabled: !!patientId,
    queryFn: async (): Promise<ScanSession[]> => {
      if (!patientId) return [];

      const [{ data: facial }, { data: hair }] = await Promise.all([
        supabase
          .from('comprehensive_facial_analysis')
          .select(
            'id, created_at, primary_image_url, forehead_image_url, left_cheek_image_url, right_cheek_image_url, chin_image_url'
          )
          .eq('patient_id', patientId)
          .order('created_at', { ascending: false })
          .limit(limit),
        supabase
          .from('comprehensive_hair_analysis')
          .select(
            'id, created_at, frontal_image_url, crown_image_url, left_side_image_url, right_side_image_url'
          )
          .eq('patient_id', patientId)
          .order('created_at', { ascending: false })
          .limit(limit),
      ]);

      const sessions: ScanSession[] = [];

      (facial || []).forEach((f: any) => {
        const images: ScanSessionImage[] = [];
        if (f.primary_image_url) images.push({ key: 'front', url: f.primary_image_url });
        if (f.forehead_image_url) images.push({ key: 'forehead', url: f.forehead_image_url });
        if (f.left_cheek_image_url) images.push({ key: 'left', url: f.left_cheek_image_url });
        if (f.right_cheek_image_url) images.push({ key: 'right', url: f.right_cheek_image_url });
        if (f.chin_image_url) images.push({ key: 'chin', url: f.chin_image_url });
        if (images.length > 0) {
          sessions.push({ id: f.id, createdAt: f.created_at, sessionType: 'facial', images });
        }
      });

      (hair || []).forEach((h: any) => {
        const images: ScanSessionImage[] = [];
        if (h.frontal_image_url) images.push({ key: 'frontal', url: h.frontal_image_url });
        if (h.crown_image_url) images.push({ key: 'crown', url: h.crown_image_url });
        if (h.left_side_image_url) images.push({ key: 'left', url: h.left_side_image_url });
        if (h.right_side_image_url) images.push({ key: 'right', url: h.right_side_image_url });
        if (images.length > 0) {
          sessions.push({ id: h.id, createdAt: h.created_at, sessionType: 'hair', images });
        }
      });

      sessions.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      return sessions.slice(0, limit);
    },
    staleTime: 60_000,
  });
}
