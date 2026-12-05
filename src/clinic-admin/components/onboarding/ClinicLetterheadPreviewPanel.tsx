/**
 * Clinic-scoped read-only preview of the branding actually stored for the
 * selected clinic (logo, identity, prescription header/footer) rendered on the
 * clinic's ACTIVE letterhead artwork with its saved print margins, with test print.
 */
import { useQuery } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { LetterheadPreview } from './LetterheadPreview';
import { fetchActiveLetterhead } from '@/utils/clinicLetterhead';

interface Props {
  clinicId: string | null;
}

export function ClinicLetterheadPreviewPanel({ clinicId }: Props) {
  const { data, isLoading } = useQuery({
    queryKey: ['clinicLetterheadPreview', clinicId],
    enabled: !!clinicId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('clinics')
        .select(
          'clinic_name, address, phone, email, gstin, clinic_logo_url, prescription_header_html, prescription_footer_html',
        )
        .eq('id', clinicId!)
        .maybeSingle();
      if (error) throw error;
      return data as any;
    },
  });

  const { data: letterhead } = useQuery({
    queryKey: ['clinicActiveLetterhead', clinicId],
    enabled: !!clinicId,
    queryFn: () => fetchActiveLetterhead(clinicId),
  });

  if (!clinicId) return <p className="py-4 text-sm text-muted-foreground">Select a clinic first.</p>;

  if (isLoading) {
    return (
      <div className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading clinic branding…
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <p className="text-body-xs text-muted-foreground">
        {letterhead?.url
          ? `Rendered on the active letterhead${letterhead.fileName ? ` (${letterhead.fileName})` : ''} using its saved print margins.`
          : 'No active image letterhead uploaded — showing the text header/footer fallback.'}
      </p>
      <LetterheadPreview
        data={{
          clinicName: data?.clinic_name,
          logoUrl: data?.clinic_logo_url,
          address: data?.address,
          phone: data?.phone,
          email: data?.email,
          gstin: data?.gstin,
          headerHtml: data?.prescription_header_html,
          footerHtml: data?.prescription_footer_html,
        }}
        artworkUrl={letterhead?.url ?? null}
        margins={letterhead?.margins ?? null}
      />
    </div>
  );
}

