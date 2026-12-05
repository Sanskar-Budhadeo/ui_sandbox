import React, { useState } from 'react';
import { useProcedures } from '@/hooks/useProcedures';
import { Input } from '@/components/ui/input';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Search, Clock, FileText, Sparkles } from 'lucide-react';
import { TemplateSelector } from './TemplateSelector';
import { TreatmentTemplate } from '@/hooks/useTreatmentTemplates';
import { useClinic } from '@/hooks/useClinic';

interface SelectProcedureStepProps {
  selectedProcedureId: string | null;
  onSelectProcedure: (procedureId: string) => void;
  onSelectTemplate?: (template: TreatmentTemplate) => void;
  doctorId?: string;
  clinicId?: string;
}

export const SelectProcedureStep: React.FC<SelectProcedureStepProps> = ({
  selectedProcedureId,
  onSelectProcedure,
  onSelectTemplate,
  doctorId,
  clinicId,
}) => {
  const { clinic, loading: clinicLoading } = useClinic();
  const { procedures, isLoading: proceduresLoading } = useProcedures(doctorId, clinicId || clinic?.id);
  const isLoading = (!clinicId && clinicLoading) || proceduresLoading;
  const [searchTerm, setSearchTerm] = useState('');
  const [showTemplates, setShowTemplates] = useState(false);

  const activeProcedures = procedures.filter(p => p.is_active);
  const filteredProcedures = activeProcedures.filter(proc => {
    const catName = (proc as any).treatment_categories?.category_name || proc.procedure_category;
    return proc.procedure_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      catName.toLowerCase().includes(searchTerm.toLowerCase());
  });

  const selectedProcedure = activeProcedures.find(p => p.id === selectedProcedureId);

  const handleTemplateSelect = (template: TreatmentTemplate) => {
    if (onSelectTemplate) {
      onSelectTemplate(template);
      setShowTemplates(false);
    }
  };

  const getCategoryColor = (category: string) => {
    switch (category) {
      case 'Surgical': return 'bg-red-100 text-red-800';
      case 'Cosmetic': return 'bg-purple-100 text-purple-800';
      case 'Therapeutic': return 'bg-blue-100 text-blue-800';
      case 'Diagnostic': return 'bg-green-100 text-green-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  return (
    <div className="space-y-3">
      <div>
        <h3 className="text-base font-semibold mb-1">Select Procedure</h3>
        <p className="text-xs text-muted-foreground">
          {showTemplates ? 'Choose a template to auto-configure' : 'Choose the procedure to book'}
        </p>
      </div>

      {selectedProcedureId && !showTemplates && (
        <Card className="p-3 bg-primary/5 border-primary/20">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium">{selectedProcedure?.procedure_name}</p>
              <p className="text-xs text-muted-foreground">Selected procedure</p>
            </div>
            {doctorId && onSelectTemplate && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => setShowTemplates(true)}
                className="text-xs"
              >
                <Sparkles className="w-3 h-3 mr-1" />
                Use Template
              </Button>
            )}
          </div>
        </Card>
      )}

      {showTemplates && selectedProcedureId && doctorId && selectedProcedure?.procedure_type_id ? (
        <div className="space-y-3">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setShowTemplates(false)}
            className="text-xs"
          >
            ← Back to manual configuration
          </Button>
          <TemplateSelector
            doctorId={doctorId}
            procedureTypeId={selectedProcedure.procedure_type_id}
            onSelectTemplate={handleTemplateSelect}
          />
        </div>
      ) : (
        <>
          <div className="relative">
            <Search className="absolute left-2.5 top-2.5 w-3.5 h-3.5 text-muted-foreground" />
            <Input
              placeholder="Search procedures..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9 h-9 text-sm"
            />
          </div>

          {isLoading ? (
            <div className="text-center py-6 text-xs text-muted-foreground">Loading procedures...</div>
          ) : filteredProcedures.length === 0 ? (
            <Card className="p-6 text-center">
              <p className="text-xs text-muted-foreground">No active procedures found</p>
            </Card>
          ) : (
            <div className="grid gap-2 md:grid-cols-2 max-h-96 overflow-y-auto">
              {filteredProcedures.map(procedure => (
                <Card
                  key={procedure.id}
                  className={`p-3 cursor-pointer transition-all hover:shadow-md ${
                    selectedProcedureId === procedure.id ? 'ring-2 ring-primary' : ''
                  }`}
                  onClick={() => onSelectProcedure(procedure.id)}
                >
                  <div className="space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <h4 className="font-medium text-sm text-foreground">{procedure.procedure_name}</h4>
                      <Badge className={`${getCategoryColor((procedure as any).treatment_categories?.category_name || procedure.procedure_category)} text-xs`}>
                        {(procedure as any).treatment_categories?.category_name || procedure.procedure_category}
                      </Badge>
                    </div>

                    <p className="text-xs text-muted-foreground line-clamp-2">
                      {procedure.procedure_description || 'No description'}
                    </p>

                    <div className="flex items-center gap-3 text-xs text-muted-foreground">
                      <div className="flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {procedure.duration_minutes} min
                      </div>
                      <div className="flex items-center gap-1">
                        <FileText className="w-3 h-3" />
                        {procedure.pre_procedure_instructions?.length || 0} + {procedure.post_procedure_instructions?.length || 0} steps
                      </div>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
};
export default SelectProcedureStep;
