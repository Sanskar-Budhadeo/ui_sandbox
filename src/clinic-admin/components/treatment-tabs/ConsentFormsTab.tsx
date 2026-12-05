import { linkClinicConsent } from '@/lib/linkClinicConsent';
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { AiGenerateButton } from '@/components/ui/AiGenerateButton';
import { Plus, Trash2, Loader2, X, Link, ShieldCheck, UserCheck, Stethoscope, Eye as EyeIcon } from 'lucide-react';
import { ConsentTemplateCreateDialog } from './ConsentTemplateCreateDialog';
import { MasterBulkImportButton } from '@/components/bulk-upload';

interface ConsentFormsTabProps {
  procedure: { id: string; procedure_name: string; procedure_category: string; doctor_id: string };
  clinicId: string;
}

export function ConsentFormsTab({ procedure, clinicId }: ConsentFormsTabProps) {
  const { toast } = useToast();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [linking, setLinking] = useState(false);
  const [selectedTemplateId, setSelectedTemplateId] = useState('');
  const [showCreate, setShowCreate] = useState(false);

  const { data: linked = [], isLoading } = useQuery({
    queryKey: ['procedure-consent-templates', procedure.id, clinicId],
    queryFn: async () => {
      if (!clinicId) return [];
      const { data, error } = await supabase
        .from('consent_templates')
        .select('id, template_name, template_description, requires_witness, is_active, signature_requirements')
        .eq('procedure_id', procedure.id).eq('clinic_id', clinicId)
        .eq('is_active', true);
      if (error) throw error;
      return data || [];
    },
  });

  const { data: allTemplates = [] } = useQuery({
    queryKey: ['all-consent-templates-unlinked', clinicId],
    queryFn: async () => {
      if (!clinicId) return [];
      const { data, error } = await supabase
        .from('consent_templates')
        .select('id, template_name')
        .or(clinicId ? `clinic_id.eq.${clinicId},clinic_id.is.null` : 'clinic_id.is.null')
        .is('procedure_id', null)
        .eq('is_active', true);
      if (error) throw error;
      return data || [];
    },
    enabled: linking && !!clinicId,
  });

  const linkMutation = useMutation({
    mutationFn: async (templateId: string) => {
      await linkClinicConsent(clinicId, procedure.id, procedure.doctor_id, templateId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['procedure-consent-templates', procedure.id, clinicId] });
      queryClient.invalidateQueries({ queryKey: ['all-consent-templates-unlinked'] });
      toast({ title: 'Consent form linked' });
      setLinking(false);
      setSelectedTemplateId('');
    },
    onError: (e: any) => toast({ title: 'Error', description: e.message, variant: 'destructive' }),
  });

  const unlinkMutation = useMutation({
    mutationFn: async (templateId: string) => {
      const { data, error } = await supabase
        .from('consent_templates')
        .update({ procedure_id: null })
        .eq('id', templateId).eq('clinic_id', clinicId).eq('procedure_id', procedure.id)
        .select('id');
      if (error) throw error;
      // KAN-65: access rules can silently skip the change; never fake success.
      if (!data || data.length === 0) {
        throw new Error("This form couldn't be removed — it may be a built-in form or you lack permission. Ask the clinic owner.");
      }
    },
    onSuccess: (_d, templateId) => {
      queryClient.setQueryData(['procedure-consent-templates', procedure.id, clinicId], (old: any[] | undefined) =>
        (old || []).filter((t) => t.id !== templateId));
      queryClient.invalidateQueries({ queryKey: ['procedure-consent-templates', procedure.id, clinicId] });
      queryClient.invalidateQueries({ queryKey: ['consent-templates'] });
      toast({ title: 'Consent form removed from this service' });
    },
    onError: (e: any) => toast({ title: 'Could not remove', description: e.message, variant: 'destructive' }),
  });

  const handleAiGenerated = async (data: Record<string, any>) => {
    try {
      const { error } = await (supabase.from('consent_templates') as any).insert({
        template_name: data.template_name || `${procedure.procedure_name} Consent`,
        template_description: data.template_description || '',
        template_content: data.template_content || { sections: [] },
        required_fields: data.required_fields || [],
        requires_witness: data.requires_witness || false,
        signature_requirements: data.signature_requirements || { patient: true, doctor: false, witness: false },
        procedure_id: procedure.id,
        doctor_id: procedure.doctor_id,
        clinic_id: clinicId,
        is_active: true,
      });
      if (error) throw error;
      queryClient.invalidateQueries({ queryKey: ['procedure-consent-templates', procedure.id, clinicId] });
      toast({ title: 'Consent form created from AI' });
    } catch (e: any) {
      toast({ title: 'Error', description: e.message, variant: 'destructive' });
    }
  };

  const renderSignatureBadges = (sigReq: any) => {
    if (!sigReq) return <Badge variant="secondary" className="text-xs">Patient</Badge>;
    const badges: React.ReactNode[] = [];
    if (sigReq.patient) badges.push(<Badge key="p" variant="outline" className="text-xs gap-1"><UserCheck className="h-3 w-3" />Patient</Badge>);
    if (sigReq.doctor) badges.push(<Badge key="d" variant="outline" className="text-xs gap-1"><Stethoscope className="h-3 w-3" />Doctor</Badge>);
    if (sigReq.witness) badges.push(<Badge key="w" variant="outline" className="text-xs gap-1"><EyeIcon className="h-3 w-3" />Witness</Badge>);
    return badges.length ? <div className="flex gap-1 flex-wrap">{badges}</div> : <span className="text-xs text-muted-foreground">None</span>;
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold flex items-center gap-2">
          <ShieldCheck className="h-4 w-4" /> Consent Forms
        </h3>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={() => setShowCreate(true)}>
            <Plus className="h-3.5 w-3.5 mr-1" /> Create New
          </Button>
          <AiGenerateButton
            masterType="consent_template"
            context={{ procedure_name: procedure.procedure_name, category: procedure.procedure_category }}
            onGenerated={handleAiGenerated}
            buttonLabel="AI Generate"
            placeholder="e.g. Laser treatment consent form..."
          />
          <Button size="sm" variant="outline" onClick={() => setLinking(true)}>
            <Link className="h-3.5 w-3.5 mr-1" /> Link Existing
          </Button>
          <MasterBulkImportButton
            entity="consent_template"
            clinicId={clinicId}
            doctorId={procedure.doctor_id}
            onComplete={() => queryClient.invalidateQueries({ queryKey: ['all-consent-templates-unlinked'] })}
            label="Bulk Import"
          />
        </div>
      </div>

      {isLoading ? (
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground mx-auto" />
      ) : linked.length === 0 && !linking ? (
        <p className="text-sm text-muted-foreground text-center py-4">No consent forms linked to this procedure</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Template Name</TableHead>
              <TableHead>Description</TableHead>
              <TableHead>Signatures Required</TableHead>
              <TableHead className="w-10"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {linked.map((t: any) => (
              <TableRow key={t.id}>
                <TableCell className="text-sm font-medium">{t.template_name}</TableCell>
                <TableCell className="text-sm text-muted-foreground truncate max-w-[200px]">{t.template_description || '—'}</TableCell>
                <TableCell>{renderSignatureBadges(t.signature_requirements)}</TableCell>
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
                    <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Select existing consent form" /></SelectTrigger>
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

      <ConsentTemplateCreateDialog
        open={showCreate}
        onClose={() => setShowCreate(false)}
        procedureId={procedure.id}
        doctorId={procedure.doctor_id}
        clinicId={clinicId}
      />
    </div>
  );
}
