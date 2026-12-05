import { useState } from 'react';
import { llmMutation, anythingLLM, LLMDocument } from '@/lib/anythingllm';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Sparkles, Loader2, Upload } from 'lucide-react';
import { toast } from 'sonner';

type Draft = { title: string; file_name: string; content: string };
export function KnowledgeDraftEditor({ clinicId, workspaceId, disabled, onSaved }: { clinicId: string; workspaceId: string; disabled: boolean; onSaved: () => Promise<unknown> }) {
  const [drafts, setDrafts] = useState<Draft[]>([]), [busy, setBusy] = useState(false), [submitted, setSubmitted] = useState<number[]>([]);
  async function generate() {
    setBusy(true);
    try {
      const result = await llmMutation<{ drafts: Draft[] }>({ action: 'generate_knowledge', clinic_id: clinicId, workspace_id: workspaceId });
      setDrafts(result.drafts); setSubmitted([]);
    } catch (e) { toast.error(e instanceof Error ? e.message : 'Knowledge generation failed'); }
    finally { setBusy(false); }
  }
  async function save(index: number) {
    const draft = drafts[index]; if (!draft) return;
    setBusy(true);
    try {
      const file = new Blob([draft.content], { type: 'text/markdown' });
      const { document } = await llmMutation<{ document: LLMDocument }>({ action: 'prepare_upload', clinic_id: clinicId, workspace_id: workspaceId, title: draft.title, file_name: draft.file_name, mime_type: 'text/markdown', size_bytes: file.size });
      const signed = await anythingLLM<{ path: string; token: string }>({ action: 'signed_upload', clinic_id: clinicId, document_id: document.id });
      const { error } = await supabase.storage.from('anythingllm-knowledge').uploadToSignedUrl(signed.path, signed.token, file, { contentType: 'text/markdown' });
      if (error) throw error;
      await llmMutation({ action: 'complete_upload', clinic_id: clinicId, document_id: document.id });
      setSubmitted(values => [...values, index]); toast.success('Draft submitted for review'); await onSaved();
    } catch (e) { toast.error(e instanceof Error ? e.message : 'Draft submission failed'); }
    finally { setBusy(false); }
  }
  return <section className="space-y-4 border-b border-border pb-5">
    <Button variant="outline" disabled={disabled || busy} onClick={generate}>{busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4" />}Generate knowledge with AI</Button>
    {drafts.map((draft, index) => <div key={draft.file_name} className="space-y-3 border-t border-border pt-4">
      <Label htmlFor={`draft-title-${index}`}>Draft title</Label><Input id={`draft-title-${index}`} value={draft.title} maxLength={200} disabled={busy || submitted.includes(index)} onChange={e => setDrafts(items => items.map((d, i) => i === index ? { ...d, title: e.target.value } : d))} />
      <Label htmlFor={`draft-content-${index}`}>{draft.file_name}</Label><Textarea id={`draft-content-${index}`} value={draft.content} rows={12} maxLength={40000} disabled={busy || submitted.includes(index)} onChange={e => setDrafts(items => items.map((d, i) => i === index ? { ...d, content: e.target.value } : d))} />
      <Button disabled={disabled || busy || submitted.includes(index) || !draft.title.trim() || !draft.content.trim()} onClick={() => save(index)}><Upload className="mr-2 h-4 w-4" />{submitted.includes(index) ? 'Submitted for review' : 'Submit draft for review'}</Button>
    </div>)}
  </section>;
}