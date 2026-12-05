import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Info, Stethoscope, Receipt, ArrowRight, Lock } from 'lucide-react';

interface ProcedureVsServiceExplainerProps {
  /** Compact rendering for dialogs. */
  compact?: boolean;
  className?: string;
}

const CHAIN = [
  'Treatment category',
  'Procedure type',
  'Procedure',
  'Service',
  'Prices & packages',
];

/**
 * Explains the difference between a Procedure (clinical definition) and a
 * Service (bookable / billable line) plus the order they must be loaded in
 * during clinic onboarding.
 */
export function ProcedureVsServiceExplainer({ compact = false, className }: ProcedureVsServiceExplainerProps) {
  return (
    <Card className={className}>
      <CardContent className={compact ? 'space-y-3 p-3' : 'space-y-4 p-4'}>
        <div className="flex items-center gap-2">
          <Info className="h-4 w-4 text-primary" />
          <p className="text-sm font-semibold">Procedure vs Service — what goes where</p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-lg border border-border bg-muted/40 p-3">
            <div className="mb-1.5 flex items-center gap-2">
              <Stethoscope className="h-4 w-4 text-primary" />
              <span className="text-sm font-medium">Procedure</span>
              <Badge variant="secondary" className="text-[10px]">Clinical definition</Badge>
            </div>
            <p className="text-xs text-muted-foreground">
              The treatment the clinic performs: protocol, number of sessions, consumables, consent
              form, machine, contraindications and base price. One record per treatment, regardless
              of how it is sold.
            </p>
          </div>

          <div className="rounded-lg border border-border bg-muted/40 p-3">
            <div className="mb-1.5 flex items-center gap-2">
              <Receipt className="h-4 w-4 text-primary" />
              <span className="text-sm font-medium">Service</span>
              <Badge variant="secondary" className="text-[10px]">Bookable &amp; billable</Badge>
            </div>
            <p className="text-xs text-muted-foreground">
              A line attached to a procedure that staff actually book and bill — consultation,
              session variant, add-on or review. Services are what appear on the calendar, the
              quotation and the invoice.
            </p>
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-medium text-muted-foreground">Fill order</p>
          <div className="flex flex-wrap items-center gap-1.5">
            {CHAIN.map((step, i) => (
              <span key={step} className="flex items-center gap-1.5">
                <Badge variant="outline" className="text-[11px] font-normal">{step}</Badge>
                {i < CHAIN.length - 1 ? (
                  <ArrowRight className="h-3 w-3 text-muted-foreground" />
                ) : null}
              </span>
            ))}
          </div>
          <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
            <Lock className="mt-0.5 h-3 w-3 shrink-0" />
            Each step stays locked until the previous one has records, because every row links to
            its parent by ID. Categories and types come from the global masters — review and tick
            them, then load the clinic&apos;s own procedures and services.
          </p>
        </div>
      </CardContent>
    </Card>
  );
}

export default ProcedureVsServiceExplainer;
