import { useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useClinic } from '@/hooks/useClinic';
import { PrescriptionTemplates } from '@/shared/components/clinical-masters/PrescriptionTemplates';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { useBranchFilter } from '../hooks/useBranchFilter';
import { BranchSelect } from '../components/BranchSelect';
import { Building2, GitBranch, Users, Upload, Sparkles, Loader2 } from 'lucide-react';
import { BulkUploadDialog } from '@/components/bulk-upload';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

export default function MasterRxTemplates() {
  const { user } = useAuth();
  const { clinic } = useClinic();
  const { selectedBranchId, branches } = useBranchFilter();
  const [viewLevel, setViewLevel] = useState<string>('clinic');
  const [showBulkUpload, setShowBulkUpload] = useState(false);
  const [showAiDialog, setShowAiDialog] = useState(false);
  const [aiDiagnosis, setAiDiagnosis] = useState('');
  const [aiGenerating, setAiGenerating] = useState(false);
  const queryClient = useQueryClient();

  const handleAiGenerateRx = async () => {
    if (!aiDiagnosis.trim() || !user?.id || !clinic?.id) return;
    setAiGenerating(true);
    try {
      const { data, error } = await supabase.functions.invoke('ai-generate-master-data', {
        body: {
          master_type: 'prescription_template',
          hint: aiDiagnosis.trim(),
          context: { clinic_id: clinic.id, specialty: 'dermatology' },
        },
      });
      if (error) throw error;
      if (!data?.data) throw new Error('No data returned');

      const d = data.data;
      const medications = (d.medications || []).map((m: any) => ({
        name: m.name || m.drug_name || '',
        dosage: m.dosage || '',
        frequency: m.frequency || '',
        duration: m.duration || '',
        instructions: m.instructions || '',
        route: m.route || 'oral',
      }));

      const { error: insertError } = await supabase.from('prescription_templates').insert({
        template_name: d.template_name || `Rx - ${aiDiagnosis.trim()}`,
        default_condition_name: d.condition || aiDiagnosis.trim(),
        condition_keywords: d.condition_keywords || [aiDiagnosis.trim().toLowerCase()],
        medications: medications.length > 0 ? medications : null,
        instructions: d.instructions || null,
        follow_up_instructions: d.follow_up_instructions || null,
        special_notes: d.special_notes || null,
        clinic_id: clinic.id,
        doctor_id: user.id,
        is_active: true,
        is_default_for_condition: true,
      });
      if (insertError) throw insertError;

      toast.success(`Rx template created for "${aiDiagnosis.trim()}" with ${medications.length} medications`);
      queryClient.invalidateQueries({ queryKey: ['prescription-templates'] });
      setShowAiDialog(false);
      setAiDiagnosis('');
    } catch (err: any) {
      toast.error(err.message || 'Failed to generate Rx template');
    } finally {
      setAiGenerating(false);
    }
  };

  return (
    <Card className="border-stone-200 shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <CardTitle>Prescription Templates</CardTitle>
            <CardDescription>Manage clinic-wide prescription templates available to all doctors</CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              className="gap-1.5 border-dashed border-emerald-600/50 text-emerald-700 hover:bg-emerald-50"
              onClick={() => setShowAiDialog(true)}
            >
              <Sparkles className="h-4 w-4" /> AI Generate from Diagnosis
            </Button>
            <Button size="sm" variant="outline" className="border-stone-200 bg-white" onClick={() => setShowBulkUpload(true)}>
              <Upload className="h-4 w-4 mr-1" /> Bulk Upload
            </Button>
            <BranchSelect value={selectedBranchId} onChange={() => {}} />
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <Tabs value={viewLevel} onValueChange={setViewLevel}>
          <TabsList>
            <TabsTrigger value="clinic" className="gap-1">
              <Building2 className="h-3.5 w-3.5" />
              Clinic-wide
            </TabsTrigger>
            {branches.map((branch) => (
              <TabsTrigger key={branch.id} value={`branch-${branch.id}`} className="gap-1">
                <GitBranch className="h-3.5 w-3.5" />
                {branch.branch_name}
              </TabsTrigger>
            ))}
            <TabsTrigger value="all" className="gap-1">
              <Users className="h-3.5 w-3.5" />
              All Levels
            </TabsTrigger>
          </TabsList>
        </Tabs>

        {user?.id && (
          <PrescriptionTemplates 
            doctorId={user.id} 
            clinicId={clinic?.id} 
            branchId={viewLevel.startsWith('branch-') ? viewLevel.replace('branch-', '') : (viewLevel === 'clinic' ? undefined : selectedBranchId)} 
          />
        )}
      </CardContent>

      {/* AI Generate Rx Template Dialog */}
      <Dialog open={showAiDialog} onOpenChange={setShowAiDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-primary" />
              AI Generate Rx Template
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Diagnosis / Condition</Label>
              <Input
                placeholder="e.g. Acne Vulgaris, Melasma, Alopecia Areata..."
                value={aiDiagnosis}
                onChange={(e) => setAiDiagnosis(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleAiGenerateRx(); } }}
              />
              <p className="text-xs text-muted-foreground mt-1">
                AI will generate a complete Rx template with medications, dosages, and instructions for this condition.
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAiDialog(false)}>Cancel</Button>
            <Button onClick={handleAiGenerateRx} disabled={aiGenerating || !aiDiagnosis.trim()} className="gap-1.5">
              {aiGenerating ? <><Loader2 className="h-4 w-4 animate-spin" /> Generating...</> : <><Sparkles className="h-4 w-4" /> Generate Template</>}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {clinic?.id && user?.id && (
        <BulkUploadDialog
          open={showBulkUpload}
          onClose={() => setShowBulkUpload(false)}
          entityType="rx_template"
          clinicId={clinic.id}
          branchId={selectedBranchId || null}
          onComplete={() => queryClient.invalidateQueries({ queryKey: ['prescription-templates'] })}
          templateColumns={[
            { templateColumn: 'Template Name', required: true, description: 'Name for this Rx template' },
            { templateColumn: 'Condition', required: false, description: 'e.g. Acne Vulgaris' },
            { templateColumn: 'Medicines', required: false, description: 'Comma-separated medicine names' },
            { templateColumn: 'Instructions', required: false, description: 'General Rx instructions' },
            { templateColumn: 'Follow-up Instructions', required: false },
            { templateColumn: 'Special Notes', required: false },
          ]}
          validateRow={(row, idx) => {
            if (!row['Template Name']?.trim()) return { row: idx, status: 'error', message: 'Template name required', data: row };
            return { row: idx, status: 'valid', data: row };
          }}
          importData={async (rows) => {
            let success = 0, failed = 0;
            for (const row of rows) {
              try {
                const medNames = (row['Medicines'] || '').split(',').map((m: string) => m.trim()).filter(Boolean);
                const medications = medNames.map((name: string) => ({ name, dosage: '', frequency: '', duration: '', instructions: '' }));
                await supabase.from('prescription_templates').insert({
                  template_name: row['Template Name'].trim(),
                  default_condition_name: row['Condition'] || null,
                  medications: medications.length > 0 ? medications : null,
                  instructions: row['Instructions'] || null,
                  follow_up_instructions: row['Follow-up Instructions'] || null,
                  special_notes: row['Special Notes'] || null,
                  clinic_id: clinic!.id,
                  doctor_id: user!.id,
                  is_active: true,
                });
                success++;
              } catch { failed++; }
            }
            return { success, failed };
          }}
        />
      )}
    </Card>
  );
}
