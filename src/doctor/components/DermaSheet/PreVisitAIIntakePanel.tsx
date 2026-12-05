import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import ReactMarkdown from 'react-markdown';
import { supabase } from '@/integrations/supabase/client';
import { Badge } from '@/components/ui/badge';
import { Sparkles, MessageSquare, SkipForward, Eye } from 'lucide-react';

interface QA {
  question: string;
  answer: string;
  skipped?: boolean;
  answered_at?: string;
}

interface Props {
  appointmentId: string | null | undefined;
}

export const PreVisitAIIntakePanel = ({ appointmentId }: Props) => {
  const [showAnswers, setShowAnswers] = useState(false);
  const { data: intake, isLoading } = useQuery({
    queryKey: ['appointment-previsit-intake', appointmentId],
    queryFn: async () => {
      if (!appointmentId) return null;
      const { data, error } = await supabase
        .from('appointment_previsit_intake')
        .select('id, reason, qa, summary, structured, created_at')
        .eq('appointment_id', appointmentId)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    enabled: !!appointmentId,
    staleTime: 60_000,
  });

  if (isLoading || !intake) return null;

  const qa: QA[] = Array.isArray(intake.qa) ? (intake.qa as unknown as QA[]) : [];
  if (!qa.length && !intake.summary) return null;

  const skippedCount = qa.filter((q) => q.skipped).length;
  const answeredCount = qa.length - skippedCount;

  return (
    <div className="card-elevated rounded-2xl border border-border/50 bg-card p-4 my-4">
      <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
        <div className="flex items-center gap-2">
          <div className="h-9 w-9 rounded-xl bg-primary/10 flex items-center justify-center">
            <Sparkles className="h-4 w-4 text-primary" />
          </div>
          <div>
            <p className="text-sm font-semibold text-foreground">AI Pre-Visit Intake</p>
            <p className="text-xs text-muted-foreground">
              Patient's responses captured before the visit
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <Button variant="ghost" size="icon" title="View intake questions and answers" aria-label="View pre-visit questions and answers" aria-expanded={showAnswers} onClick={() => setShowAnswers(value => !value)}><Eye className="h-4 w-4" /></Button>
          {intake.reason && (
            <Badge variant="outline" className="text-xs">
              {intake.reason}
            </Badge>
          )}
          <Badge variant="secondary" className="text-xs">
            {answeredCount} answered
          </Badge>
          {skippedCount > 0 && (
            <Badge variant="outline" className="text-xs text-muted-foreground">
              {skippedCount} skipped
            </Badge>
          )}
        </div>
      </div>

      {intake.summary && (
        <div className="mb-4 rounded-xl bg-muted/40 p-3 border border-border/40">
          <div className="flex items-center gap-1.5 mb-1.5">
            <Sparkles className="h-3 w-3 text-category-skin" />
            <p className="text-xs font-semibold text-foreground">Summary</p>
          </div>
          <div className="prose prose-sm max-w-none text-foreground prose-p:text-sm prose-li:text-sm prose-headings:text-sm prose-headings:font-semibold">
            <ReactMarkdown>{intake.summary}</ReactMarkdown>
          </div>
        </div>
      )}

      {showAnswers && qa.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center gap-1.5">
            <MessageSquare className="h-3.5 w-3.5 text-muted-foreground" />
            <p className="text-xs font-semibold text-foreground">Q&amp;A</p>
          </div>
          <ol className="space-y-2.5">
            {qa.map((q, idx) => (
              <li key={idx} className="rounded-xl border border-border/40 p-3 bg-card">
                <p className="text-xs font-medium text-muted-foreground mb-1">
                  Q{idx + 1}. {q.question}
                </p>
                {q.skipped ? (
                  <span className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full bg-muted text-muted-foreground">
                    <SkipForward className="h-3 w-3" /> Skipped by patient
                  </span>
                ) : q.answer ? (
                  <p className="text-sm text-foreground whitespace-pre-wrap">{q.answer}</p>
                ) : (
                  <span className="inline-flex items-center text-[11px] px-2 py-0.5 rounded-full bg-muted text-muted-foreground">
                    No answer
                  </span>
                )}
              </li>
            ))}
          </ol>
        </div>
      )}

      {intake.structured && Object.keys(intake.structured as object).length > 0 && (
        <details className="mt-3">
          <summary className="text-xs text-muted-foreground cursor-pointer hover:text-foreground">
            Show structured data
          </summary>
          <pre className="mt-2 text-[11px] bg-muted/40 rounded-xl p-3 overflow-x-auto text-foreground">
            {JSON.stringify(intake.structured, null, 2)}
          </pre>
        </details>
      )}
    </div>
  );
};
