import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Loader2, Sparkles } from 'lucide-react';

interface Props {
  open: boolean;
  onClose: () => void;
  procedureId: string;
  doctorId: string;
  clinicId: string;
}

const sectionsToText = (tc: any): string => {
  const sections = tc?.sections;
  if (!Array.isArray(sections)) return typeof tc === 'string' ? tc : '';
  return sections
    .map((s: any) => `## ${s.title || ''}\n${s.content || ''}`)
    .join('\n\n')
    .trim();
};

export function ConsentTemplateCreateDialog({ open, onClose, procedureId, doctorId, clinicId }: Props) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [content, setContent] = useState('');
  const [sigPatient, setSigPatient] = useState(true);
  const [sigDoctor, setSigDoctor] = useState(false);
  const [sigWitness, setSigWitness] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [templateChoice, setTemplateChoice] = useState('');

  // Fetch context for AI (procedure name, doctor name, clinic name)
  const { data: ctx } = useQuery({
    queryKey: ['consent-ai-context', procedureId, doctorId, clinicId],
    enabled: open,
    queryFn: async () => {
      const [proc, doc, clinic] = await Promise.all([
        (supabase.from('procedures' as any) as any).select('procedure_name').eq('id', procedureId).maybeSingle(),
        (supabase.from('doctor_profiles' as any) as any).select('full_name').eq('id', doctorId).maybeSingle(),
        (supabase.from('clinics' as any) as any).select('clinic_name').eq('id', clinicId).maybeSingle(),
      ]);
      return {
        procedureName: (proc.data as any)?.procedure_name || '',
        doctorName: (doc.data as any)?.full_name || '',
        clinicName: (clinic.data as any)?.clinic_name || '',
      };
    },
  });

  // Existing templates in this clinic (to clone from)
  const { data: existingTemplates = [] } = useQuery({
    queryKey: ['consent-templates-for-clinic', clinicId],
    enabled: open,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('consent_templates')
        .select('id, template_name, template_description, template_content, requires_witness, signature_requirements')
        .eq('clinic_id', clinicId)
        .eq('is_active', true)
        .order('template_name');
      if (error) throw error;
      return data || [];
    },
  });

  const applyGenerated = (data: any) => {
    if (data?.template_name) setName(data.template_name);
    if (data?.template_description) setDescription(data.template_description);
    setContent(sectionsToText(data?.template_content));
    const sig = data?.signature_requirements || {};
    setSigPatient(sig.patient ?? true);
    setSigDoctor(sig.doctor ?? false);
    setSigWitness(sig.witness ?? false);
  };

  const handleGenerateAI = async () => {
    setAiLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('ai-generate-consent', {
        body: {
          procedureName: ctx?.procedureName,
          doctorName: ctx?.doctorName,
          clinicName: ctx?.clinicName,
        },
      });
      if (error) throw error;
      if (data?.fallback) {
        toast({ title: 'AI unavailable', description: data.error || 'Please try again later.', variant: 'destructive' });
        return;
      }
      if (data?.data) {
        applyGenerated(data.data);
        toast({ title: 'Consent draft generated', description: 'Review and edit before saving.' });
      }
    } catch (e: any) {
      toast({ title: 'AI error', description: e.message, variant: 'destructive' });
    } finally {
      setAiLoading(false);
    }
  };

  const handlePickTemplate = (id: string) => {
    setTemplateChoice(id);
    const t = (existingTemplates as any[]).find((x) => x.id === id);
    if (!t) return;
    setName(t.template_name ? `${t.template_name} (Copy)` : '');
    setDescription(t.template_description || '');
    setContent(sectionsToText(t.template_content));
    const sig = t.signature_requirements || {};
    setSigPatient(sig.patient ?? true);
    setSigDoctor(sig.doctor ?? false);
    setSigWitness(sig.witness ?? false);
    toast({ title: 'Template loaded', description: 'Edit as needed before saving.' });
  };

  const createMutation = useMutation({
    mutationFn: async () => {
      // Preserve section structure if content uses "## Title" headings
      const lines = content.split('\n');
      const sections: { id: string; title: string; content: string; requiresAcknowledgment: boolean }[] = [];
      let current: { title: string; body: string[] } | null = null;
      for (const line of lines) {
        const m = line.match(/^##\s+(.+)$/);
        if (m) {
          if (current) sections.push({ id: String(sections.length + 1), title: current.title, content: current.body.join('\n').trim(), requiresAcknowledgment: true });
          current = { title: m[1].trim(), body: [] };
        } else if (current) {
          current.body.push(line);
        }
      }
      if (current) sections.push({ id: String(sections.length + 1), title: current.title, content: current.body.join('\n').trim(), requiresAcknowledgment: true });
      const template_content = sections.length > 0
        ? { sections }
        : { sections: [{ id: '1', title: 'Consent', content, requiresAcknowledgment: true }] };

      const { error } = await (supabase.from('consent_templates') as any).insert({
        template_name: name,
        template_description: description || null,
        template_content,
        required_fields: ['patient_name', 'signature'],
        requires_witness: sigWitness,
        signature_requirements: { patient: sigPatient, doctor: sigDoctor, witness: sigWitness },
        procedure_id: procedureId,
        doctor_id: doctorId,
        clinic_id: clinicId,
        is_active: true,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['procedure-consent-templates', procedureId] });
      toast({ title: 'Consent template created' });
      resetAndClose();
    },
    onError: (e: any) => toast({ title: 'Error', description: e.message, variant: 'destructive' }),
  });

  const resetAndClose = () => {
    setName(''); setDescription(''); setContent('');
    setSigPatient(true); setSigDoctor(false); setSigWitness(false);
    setTemplateChoice('');
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !v && resetAndClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Create Consent Template</DialogTitle>
        </DialogHeader>

        <div className="flex flex-col sm:flex-row gap-2 pb-3 border-b">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleGenerateAI}
            disabled={aiLoading}
            className="gap-2"
          >
            {aiLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            Generate with AI
          </Button>
          <Select value={templateChoice} onValueChange={handlePickTemplate}>
            <SelectTrigger className="h-9 sm:w-[260px]">
              <SelectValue placeholder="Use from existing template..." />
            </SelectTrigger>
            <SelectContent>
              {(existingTemplates as any[]).length === 0 ? (
                <div className="px-2 py-1.5 text-sm text-muted-foreground">No templates available</div>
              ) : (
                (existingTemplates as any[]).map((t) => (
                  <SelectItem key={t.id} value={t.id}>{t.template_name}</SelectItem>
                ))
              )}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-4">
          <div className="space-y-1">
            <Label className="text-sm">Template Name *</Label>
            <Input value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Laser Treatment Consent" />
          </div>
          <div className="space-y-1">
            <Label className="text-sm">Description</Label>
            <Input value={description} onChange={e => setDescription(e.target.value)} placeholder="Brief description..." />
          </div>
          <div className="space-y-1">
            <Label className="text-sm">Consent Content *</Label>
            <Textarea
              value={content}
              onChange={e => setContent(e.target.value)}
              placeholder="Enter the full consent text. Use '## Section Title' on its own line to split into sections..."
              rows={10}
            />
          </div>
          <div className="space-y-2">
            <Label className="text-sm font-medium">Signature Requirements</Label>
            <div className="flex flex-wrap gap-4">
              <label className="flex items-center gap-2 text-sm">
                <Checkbox checked={sigPatient} onCheckedChange={(v) => setSigPatient(!!v)} />
                Patient
              </label>
              <label className="flex items-center gap-2 text-sm">
                <Checkbox checked={sigDoctor} onCheckedChange={(v) => setSigDoctor(!!v)} />
                Doctor
              </label>
              <label className="flex items-center gap-2 text-sm">
                <Checkbox checked={sigWitness} onCheckedChange={(v) => setSigWitness(!!v)} />
                Witness
              </label>
            </div>
            <p className="text-xs text-muted-foreground">Select who needs to sign this consent form</p>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={resetAndClose}>Cancel</Button>
          <Button onClick={() => createMutation.mutate()} disabled={!name.trim() || !content.trim() || createMutation.isPending || aiLoading}>
            {createMutation.isPending && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
            Create Template
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
