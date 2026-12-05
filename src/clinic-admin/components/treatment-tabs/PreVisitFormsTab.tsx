import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { AiGenerateButton } from '@/components/ui/AiGenerateButton';
import { Plus, Trash2, Loader2, X, Link, ClipboardList } from 'lucide-react';

interface PreVisitFormsTabProps {
  procedure: { id: string; procedure_name: string; procedure_category: string };
  clinicId: string;
}

export function PreVisitFormsTab({ procedure, clinicId }: PreVisitFormsTabProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [linking, setLinking] = useState(false);
  const [selectedTemplateId, setSelectedTemplateId] = useState('');

  const { data: linked = [], isLoading } = useQuery({
    queryKey: ['procedure-intake-forms', procedure.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('intake_form_templates')
        .select('id, form_name, description, form_type, is_active')
        .eq('procedure_id', procedure.id)
        .eq('is_active', true);
      if (error) throw error;
      return data || [];
    },
  });

  const { data: allTemplates = [] } = useQuery({
    queryKey: ['all-intake-forms-unlinked'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('intake_form_templates')
        .select('id, form_name')
        .is('procedure_id', null)
        .eq('is_active', true);
      if (error) throw error;
      return data || [];
    },
    enabled: linking,
  });

  const linkMutation = useMutation({
    mutationFn: async (templateId: string) => {
      const { error } = await supabase
        .from('intake_form_templates')
        .update({ procedure_id: procedure.id })
        .eq('id', templateId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['procedure-intake-forms', procedure.id] });
      queryClient.invalidateQueries({ queryKey: ['all-intake-forms-unlinked'] });
      toast({ title: 'Pre-visit form linked' });
      setLinking(false);
      setSelectedTemplateId('');
    },
    onError: (e: any) => toast({ title: 'Error', description: e.message, variant: 'destructive' }),
  });

  const unlinkMutation = useMutation({
    mutationFn: async (templateId: string) => {
      const { error } = await supabase
        .from('intake_form_templates')
        .update({ procedure_id: null })
        .eq('id', templateId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['procedure-intake-forms', procedure.id] });
      toast({ title: 'Form unlinked' });
    },
  });

  const handleAiGenerated = async (data: Record<string, any>) => {
    try {
      const { error } = await supabase.from('intake_form_templates').insert({
        form_name: data.form_name || `${procedure.procedure_name} Pre-Visit`,
        description: data.description || '',
        form_type: 'pre_visit',
        sections: data.sections || [],
        procedure_id: procedure.id,
        clinic_id: clinicId,
        is_active: true,
      } as any);
      if (error) throw error;
      queryClient.invalidateQueries({ queryKey: ['procedure-intake-forms', procedure.id] });
      toast({ title: 'Pre-visit form created from AI' });
    } catch (e: any) {
      toast({ title: 'Error', description: e.message, variant: 'destructive' });
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold flex items-center gap-2">
          <ClipboardList className="h-4 w-4" /> Pre-Visit Forms
        </h3>
        <div className="flex gap-2">
          <AiGenerateButton
            masterType="intake_form_template"
            context={{ procedure_name: procedure.procedure_name, category: procedure.procedure_category }}
            onGenerated={handleAiGenerated}
            buttonLabel="AI Generate"
            placeholder="e.g. Pre-laser questionnaire..."
          />
          <Button size="sm" variant="outline" onClick={() => setLinking(true)}>
            <Link className="h-3.5 w-3.5 mr-1" /> Link Existing
          </Button>
        </div>
      </div>

      {isLoading ? (
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground mx-auto" />
      ) : linked.length === 0 && !linking ? (
        <p className="text-sm text-muted-foreground text-center py-4">No pre-visit forms linked to this procedure</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Form Name</TableHead>
              <TableHead>Description</TableHead>
              <TableHead>Type</TableHead>
              <TableHead className="w-10"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {linked.map((t: any) => (
              <TableRow key={t.id}>
                <TableCell className="text-sm font-medium">{t.form_name}</TableCell>
                <TableCell className="text-sm text-muted-foreground truncate max-w-[200px]">{t.description || '—'}</TableCell>
                <TableCell><Badge variant="outline" className="text-xs">{t.form_type || 'pre_visit'}</Badge></TableCell>
                <TableCell>
                  <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => unlinkMutation.mutate(t.id)}>
                    <Trash2 className="h-3.5 w-3.5 text-destructive" />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
            {linking && (
              <TableRow>
                <TableCell colSpan={3}>
                  <Select value={selectedTemplateId} onValueChange={setSelectedTemplateId}>
                    <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Select existing form" /></SelectTrigger>
                    <SelectContent>
                      {allTemplates.map((t: any) => (
                        <SelectItem key={t.id} value={t.id}>{t.form_name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </TableCell>
                <TableCell>
                  <div className="flex gap-1">
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => linkMutation.mutate(selectedTemplateId)} disabled={!selectedTemplateId}>
                      <Plus className="h-3.5 w-3.5 text-primary" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setLinking(false)}>
                      <X className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
