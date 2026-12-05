import { LucideIcon, Plus, Upload, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface MasterEmptyStateProps {
  icon: LucideIcon;
  title: string;
  description: string;
  onAdd?: () => void;
  onBulkUpload?: () => void;
  onAiGenerate?: () => void;
  addLabel?: string;
}

export function MasterEmptyState({
  icon: Icon,
  title,
  description,
  onAdd,
  onBulkUpload,
  onAiGenerate,
  addLabel = 'Add First Item',
}: MasterEmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-4 text-center">
      <div className="h-14 w-14 rounded-full bg-muted flex items-center justify-center mb-4">
        <Icon className="h-7 w-7 text-muted-foreground" />
      </div>
      <h3 className="text-base font-semibold mb-1">{title}</h3>
      <p className="text-sm text-muted-foreground max-w-md mb-6">{description}</p>
      <div className="flex flex-wrap gap-2 justify-center">
        {onAdd && (
          <Button onClick={onAdd} size="sm" className="gap-1.5">
            <Plus className="h-3.5 w-3.5" />
            {addLabel}
          </Button>
        )}
        {onBulkUpload && (
          <Button onClick={onBulkUpload} variant="outline" size="sm" className="gap-1.5">
            <Upload className="h-3.5 w-3.5" />
            Bulk Upload
          </Button>
        )}
        {onAiGenerate && (
          <Button
            onClick={onAiGenerate}
            variant="outline"
            size="sm"
            className="gap-1.5 border-dashed border-primary/50 text-primary hover:bg-primary/5"
          >
            <Sparkles className="h-3.5 w-3.5" />
            AI Generate
          </Button>
        )}
      </div>
    </div>
  );
}
