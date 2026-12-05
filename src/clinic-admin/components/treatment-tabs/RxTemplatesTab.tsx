import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { AiGenerateButton } from '@/components/ui/AiGenerateButton';
import { Plus, Trash2, Loader2, X, Link, FileText } from 'lucide-react';

interface RxTemplatesTabProps {
  procedure: { id: string; procedure_name: string; procedure_category: string };
  clinicId: string;
}

export function RxTemplatesTab({ procedure, clinicId }: RxTemplatesTabProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [linking, setLinking] = useState(false);
  const [selectedTemplateId, setSelectedTemplateId] = useState('');

  // Linked templates
  const { data: linked = [], isLoading } = useQuery({
    queryKey: ['procedure-rx-templates', procedure.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('prescription_templates')
        .select('id, template_name, medications, is_active')
        .eq('procedure_id', procedure.id);
      if (error) throw error;
      return data || [];
    },
  });

  // All clinic templates (for linking)
  const { data: allTemplates = [] } = useQuery({
    queryKey: ['all-rx-templates-clinic'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('prescription_templates')
        .select('id, template_name')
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
        .from('prescription_templates')
        .update({ procedure_id: procedure.id })
        .eq('id', templateId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['procedure-rx-templates', procedure.id] });
      queryClient.invalidateQueries({ queryKey: ['all-rx-templates-clinic'] });
      toast({ title: 'Template linked' });
      setLinking(false);
      setSelectedTemplateId('');
    },
    onError: (e: any) => toast({ title: 'Error', description: e.message, variant: 'destructive' }),
  });

  const unlinkMutation = useMutation({
    mutationFn: async (templateId: string) => {
      const { error } = await supabase
        .from('prescription_templates')
        .update({ procedure_id: null })
        .eq('id', templateId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['procedure-rx-templates', procedure.id] });
      toast({ title: 'Template unlinked' });
    },
  });

  const handleAiGenerated = async (data: Record<string, any>) => {
    try {
      const { error } = await supabase.from('prescription_templates').insert({
        template_name: data.template_name || `${procedure.procedure_name} Rx`,
        medications: data.medications || [],
        instructions: data.instructions || '',
        follow_up_instructions: data.follow_up_instructions || '',
        special_notes: data.special_notes || '',
        procedure_id: procedure.id,
        is_active: true,
      } as any);
      if (error) throw error;
      queryClient.invalidateQueries({ queryKey: ['procedure-rx-templates', procedure.id] });
      toast({ title: 'Rx Template created from AI' });
    } catch (e: any) {
      toast({ title: 'Error', description: e.message, variant: 'destructive' });
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold flex items-center gap-2">
          <FileText className="h-4 w-4" /> Prescription Templates
        </h3>
        <div className="flex gap-2">
          <AiGenerateButton
            masterType="prescription_template"
            context={{ procedure_name: procedure.procedure_name, category: procedure.procedure_category }}
            onGenerated={handleAiGenerated}
            buttonLabel="AI Generate Rx"
            placeholder="e.g. Post-laser care prescription..."
          />
          <Button size="sm" variant="outline" onClick={() => setLinking(true)}>
            <Link className="h-3.5 w-3.5 mr-1" /> Link Existing
          </Button>
        </div>
      </div>

      {isLoading ? (
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground mx-auto" />
      ) : linked.length === 0 && !linking ? (
        <p className="text-sm text-muted-foreground text-center py-4">No prescription templates linked to this procedure</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Template Name</TableHead>
              <TableHead>Medications</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-10"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {linked.map((t: any) => {
              const meds = Array.isArray(t.medications) ? t.medications : [];
              return (
                <TableRow key={t.id}>
                  <TableCell className="text-sm font-medium">{t.template_name}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">{meds.length} medication{meds.length !== 1 ? 's' : ''}</TableCell>
                  <TableCell><Badge variant={t.is_active ? 'default' : 'secondary'} className="text-xs">{t.is_active ? 'Active' : 'Inactive'}</Badge></TableCell>
                  <TableCell>
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => unlinkMutation.mutate(t.id)}>
                      <Trash2 className="h-3.5 w-3.5 text-destructive" />
                    </Button>
                  </TableCell>
                </TableRow>
              );
            })}
            {linking && (
              <TableRow>
                <TableCell colSpan={3}>
                  <Select value={selectedTemplateId} onValueChange={setSelectedTemplateId}>
                    <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Select existing template" /></SelectTrigger>
                    <SelectContent>
                      {allTemplates.map((t: any) => (
                        <SelectItem key={t.id} value={t.id}>{t.template_name}</SelectItem>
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
