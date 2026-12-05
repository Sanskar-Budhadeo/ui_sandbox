import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { BookOpen, Send, X } from 'lucide-react';

interface MatchedContent {
  id: string;
  title: string;
  category: string;
  summary: string | null;
}

interface EducationAutoTriggerProps {
  clinicId?: string;
  patientId: string;
  patientPhone?: string;
  caseSheetId?: string;
  primaryDiagnosis?: string;
  proceduresPlanned?: string;
}

export const useEducationAutoTrigger = ({
  clinicId,
  patientId,
  caseSheetId,
  primaryDiagnosis,
  proceduresPlanned,
}: EducationAutoTriggerProps) => {
  const [matched, setMatched] = useState<MatchedContent[]>([]);
  const [dismissed, setDismissed] = useState(false);
  const [sending, setSending] = useState<string | null>(null);

  useEffect(() => {
    if (!clinicId || (!primaryDiagnosis && !proceduresPlanned)) return;

    const terms = [
      ...(primaryDiagnosis?.split(',').map(s => s.trim().toLowerCase()) || []),
      ...(proceduresPlanned?.split(',').map(s => s.trim().toLowerCase()) || []),
    ].filter(Boolean);

    if (terms.length === 0) return;

    (async () => {
      const { data } = await supabase
        .from('education_content')
        .select('id, title, category, summary, trigger_conditions')
        .eq('clinic_id', clinicId)
        .eq('is_active', true);

      if (!data) return;

      const matches = data.filter(item => {
        const triggers = (item.trigger_conditions as string[]) || [];
        return triggers.some(tc => terms.some(term => 
          term.includes(tc.toLowerCase()) || tc.toLowerCase().includes(term)
        ));
      });

      if (matches.length > 0) {
        setMatched(matches.map(m => ({ id: m.id, title: m.title, category: m.category, summary: m.summary })));
      }
    })();
  }, [clinicId, primaryDiagnosis, proceduresPlanned]);

  const sendContent = async (contentId: string) => {
    setSending(contentId);
    try {
      const { error } = await supabase.functions.invoke('send-education-whatsapp', {
        body: { content_id: contentId, patient_id: patientId, case_sheet_id: caseSheetId, triggered_by: 'auto_diagnosis' },
      });
      if (error) throw error;
      toast.success('Education content sent to patient');
      setMatched(prev => prev.filter(m => m.id !== contentId));
    } catch (err: any) {
      toast.error(err.message || 'Failed to send');
    } finally {
      setSending(null);
    }
  };

  return { matched, dismissed, setDismissed, sendContent, sending };
};

export const EducationAutoTriggerBanner: React.FC<{
  matched: MatchedContent[];
  onSend: (id: string) => void;
  onDismiss: () => void;
  sending: string | null;
}> = ({ matched, onSend, onDismiss, sending }) => {
  if (matched.length === 0) return null;

  return (
    <div className="bg-primary/5 border border-primary/20 rounded-md p-3 space-y-2">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm font-medium">
          <BookOpen className="h-4 w-4 text-primary" />
          Education content available for this diagnosis
        </div>
        <Button aria-label="Close" variant="ghost" size="icon" className="h-6 w-6" onClick={onDismiss}><X className="h-3.5 w-3.5" /></Button>
      </div>
      {matched.map(m => (
        <div key={m.id} className="flex items-center justify-between bg-background rounded px-3 py-2">
          <div>
            <p className="text-sm font-medium">{m.title}</p>
            <p className="text-xs text-muted-foreground">{m.category}</p>
          </div>
          <Button size="sm" variant="outline" onClick={() => onSend(m.id)} disabled={sending === m.id}>
            <Send className="h-3.5 w-3.5 mr-1" />
            {sending === m.id ? 'Sending...' : 'Send'}
          </Button>
        </div>
      ))}
    </div>
  );
};
