import { useState } from 'react';
import { Sparkles, Loader2, Wand2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';

interface ClinicContext {
  clinic_name?: string | null;
  address?: string | null;
  phone?: string | null;
  email?: string | null;
  gstin?: string | null;
  logo_url?: string | null;
}

interface Props {
  clinic?: ClinicContext;
  currentHeader?: string;
  currentFooter?: string;
  disabled?: boolean;
  /** Called with the generated blocks so the caller can fill its form fields. */
  onGenerated: (result: { header_html: string; footer_html: string }) => void;
}

const EXAMPLES = [
  'Clinic name big and bold in the centre, address and phone below it in small grey text, thin line under the header. Footer: doctor name, degree and registration number on the left, "This is a digitally generated prescription" on the right.',
  'Left side logo, right side clinic name with GSTIN below. Footer with clinic timings and a note that reports are advisory only.',
  'Minimal single-line header with clinic name and phone; footer with address in one line and page centred.',
];

/**
 * Lets a non-technical user describe the header/footer they want in plain words
 * and turns it into print-ready HTML they can save.
 */
export function AiLetterheadHtmlAssistant({
  clinic,
  currentHeader,
  currentFooter,
  disabled,
  onGenerated,
}: Props) {
  const [instruction, setInstruction] = useState('');
  const [loading, setLoading] = useState(false);

  const generate = async () => {
    if (!instruction.trim()) {
      toast.error('Describe what you want in the header and footer first.');
      return;
    }
    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('generate-letterhead-html', {
        body: {
          instruction: instruction.trim(),
          clinic,
          current_header: currentHeader || undefined,
          current_footer: currentFooter || undefined,
        },
      });
      if (error) throw error;
      if (!data?.header_html && !data?.footer_html) throw new Error('AI returned nothing usable.');
      onGenerated({ header_html: data.header_html ?? '', footer_html: data.footer_html ?? '' });
      toast.success('Header & footer HTML generated — review the preview, then save.');
    } catch (e) {
      console.error('generate-letterhead-html failed:', e);
      toast.error(`Could not generate: ${(e as Error).message}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="rounded-xl border border-border bg-muted/40 p-3 space-y-2.5">
      <div className="flex items-center gap-2">
        <Sparkles className="h-4 w-4 text-primary" />
        <Label className="text-xs font-medium">Write it in plain words — AI builds the HTML</Label>
        <Badge variant="outline" className="ml-auto text-[10px]">
          No coding needed
        </Badge>
      </div>

      <Textarea
        rows={3}
        value={instruction}
        disabled={disabled || loading}
        placeholder="e.g. Clinic name centred and bold, address and phone in small grey text below, thin line under it. Footer: doctor name with degree on the left and 'Not valid for medico-legal purposes' on the right."
        onChange={(e) => setInstruction(e.target.value)}
      />

      <div className="flex flex-wrap gap-1.5">
        {EXAMPLES.map((ex, i) => (
          <button
            key={i}
            type="button"
            disabled={disabled || loading}
            onClick={() => setInstruction(ex)}
            className="rounded-full border border-border bg-background px-2.5 py-1 text-[11px] text-muted-foreground hover:text-foreground disabled:opacity-50"
          >
            Example {i + 1}
          </button>
        ))}
      </div>

      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] text-muted-foreground">
          Clinic name, address, phone, email and GSTIN are filled in from this clinic's profile.
        </p>
        <Button size="sm" onClick={generate} disabled={disabled || loading}>
          {loading ? (
            <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
          ) : (
            <Wand2 className="mr-1.5 h-4 w-4" />
          )}
          Generate HTML
        </Button>
      </div>
    </div>
  );
}
