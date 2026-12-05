import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { FileText, Clock, Calendar } from 'lucide-react';
import { useTreatmentTemplates, TreatmentTemplate } from '@/hooks/useTreatmentTemplates';
import { OwnershipBadge, getOwnershipLevel } from '@/components/shared/OwnershipBadge';

interface TemplateSelectorProps {
  doctorId: string;
  procedureTypeId: string;
  onSelectTemplate: (template: TreatmentTemplate) => void;
}

export const TemplateSelector = ({
  doctorId,
  procedureTypeId,
  onSelectTemplate,
}: TemplateSelectorProps) => {
  const { templates, isLoading } = useTreatmentTemplates(doctorId);

  const relevantTemplates = templates?.filter(
    (t) => t.procedure_type_id === procedureTypeId
  );

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-8">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!relevantTemplates || relevantTemplates.length === 0) {
    return (
      <div className="text-center py-8 text-muted-foreground">
        <FileText className="h-12 w-12 mx-auto mb-3 opacity-50" />
        <p className="text-sm">No templates available for this procedure type</p>
        <p className="text-xs mt-1">Configure manually or create a template later</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-medium">Available Templates</h3>
        <Badge variant="secondary" className="text-xs">
          {relevantTemplates.length} {relevantTemplates.length === 1 ? 'template' : 'templates'}
        </Badge>
      </div>

      <div className="space-y-2">
        {relevantTemplates.map((template) => (
          <Card 
            key={template.id}
            className="cursor-pointer hover:border-primary transition-colors"
            onClick={() => onSelectTemplate(template)}
          >
            <CardContent className="p-4">
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-2">
                    <h4 className="font-medium">{template.template_name}</h4>
                    {template.is_default && (
                      <Badge variant="default" className="text-xs">Default</Badge>
                    )}
                    <OwnershipBadge level={getOwnershipLevel(template)} />
                  </div>
                  
                  {template.template_description && (
                    <p className="text-sm text-muted-foreground mb-3">
                      {template.template_description}
                    </p>
                  )}

                  <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
                    <div className="flex items-center gap-1">
                      <Calendar className="h-3 w-3" />
                      <span>{template.default_sessions} sessions</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      <span>
                        {template.default_frequency === 'weekly' && 'Weekly'}
                        {template.default_frequency === 'biweekly' && 'Bi-weekly'}
                        {template.default_frequency === 'monthly' && 'Monthly'}
                      </span>
                    </div>
                    {template.usage_count > 0 && (
                      <Badge variant="outline" className="text-xs">
                        Used {template.usage_count}x
                      </Badge>
                    )}
                  </div>
                </div>

                <Button size="sm" variant="ghost">
                  Use Template
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
};

export default TemplateSelector;
