import { Loader2 } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Progress } from '@/components/ui/progress';

interface BulkProgressDialogProps {
  open: boolean;
  title: string;
  /** 0–100; omit for an indeterminate bar. */
  progress?: number;
  label?: string;
}

/** Non-dismissible popup shown while any bulk import / bulk change is saving. */
export function BulkProgressDialog({ open, title, progress, label }: BulkProgressDialogProps) {
  const pct = typeof progress === 'number' ? Math.max(0, Math.min(100, Math.round(progress))) : undefined;
  return (
    <Dialog open={open}>
      <DialogContent
        className="max-w-sm [&>button]:hidden"
        onInteractOutside={(e) => e.preventDefault()}
        onEscapeKeyDown={(e) => e.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Loader2 className="h-5 w-5 animate-spin text-primary" />
            {title}
          </DialogTitle>
          <DialogDescription>Please don't close or refresh this window.</DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          {pct === undefined ? (
            <div className="h-2.5 w-full rounded-full bg-muted overflow-hidden">
              <div className="h-full w-1/3 bg-primary animate-pulse rounded-full" />
            </div>
          ) : (
            <Progress value={pct} className="h-2.5" />
          )}
          <p className="text-xs text-muted-foreground text-center">
            {pct !== undefined ? `${pct}%` : 'Processing…'}{label ? ` · ${label}` : ''}
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
