import React, { useEffect, useMemo, useState } from 'react';
import { Label } from '@/components/ui/label';
import { Check, ChevronsUpDown, Stethoscope, Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { supabase } from '@/integrations/supabase/client';
import { fetchClinicServices } from '@/lib/fetchClinicServices';

export type ServiceKind = 'consultation' | 'procedure';

export interface ServiceOption {
  id: string;                  // 'consultation' | 'follow_up' | <procedure-uuid>
  label: string;
  kind: ServiceKind;
  duration: number;            // minutes
  price?: number | null;
  category?: string | null;    // procedure category, if any
  procedure_id?: string | null;
}

interface ServiceSelectorProps {
  value: string;
  onChange: (service: ServiceOption) => void;
  doctorId?: string;
  clinicId?: string | null;
  branchId?: string | null;
  defaultConsultationDuration?: number;
  defaultConsultationPrice?: number | null;
  label?: string;
  error?: string;
  /** When provided and non-empty, hides consultations and restricts procedures to these IDs. */
  allowedProcedureIds?: string[];
  /**
   * Follow-up consultation is only a valid service once the patient has an
   * earlier visit (issue #23). Defaults to true for backwards compatibility.
   */
  allowFollowUp?: boolean;
}


const buildConsultationOptions = (
  duration: number,
  price?: number | null,
  allowFollowUp = true,
): ServiceOption[] => {
  const options: ServiceOption[] = [
    {
      id: 'consultation',
      label: 'New Consultation',
      kind: 'consultation',
      duration,
      price: price ?? null,
    },
  ];
  if (allowFollowUp) {
    options.push({
      id: 'follow_up',
      label: 'Follow-up Consultation',
      kind: 'consultation',
      duration,
      price: price ?? null,
    });
  }
  return options;
};

export const ServiceSelector: React.FC<ServiceSelectorProps> = ({
  value,
  onChange,
  doctorId,
  clinicId,
  branchId,
  defaultConsultationDuration = 30,
  defaultConsultationPrice = null,
  label = 'Service',
  error,
  allowedProcedureIds,
  allowFollowUp = true,
}) => {
  const restrictToPackage = !!(allowedProcedureIds && allowedProcedureIds.length > 0);

  const [open, setOpen] = useState(false);
  const [procedures, setProcedures] = useState<ServiceOption[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let isCancelled = false;
    const fetchProcedures = async () => {
      setLoading(true);
      try {
        const data = await fetchClinicServices(
          doctorId,
          'id, procedure_name, procedure_category, duration_minutes, base_price',
          clinicId,
          branchId,
          restrictToPackage
        );
        if (isCancelled) return;

        const opts: ServiceOption[] = (data || [])
          .filter((p: any) => restrictToPackage ? allowedProcedureIds!.includes(p.id) : (p.is_active !== false))
          .map((p: any) => ({
            id: p.id,
            label: p.procedure_name,
            kind: 'procedure',
            duration: p.duration_minutes || 30,
            price: p.base_price ?? null,
            category: p.procedure_category ?? null,
            procedure_id: p.id,
          }));
        setProcedures(opts);
      } catch (err) {
        console.error('[ServiceSelector] fetchProcedures failed', err);
        if (!isCancelled) setProcedures([]);
      } finally {
        if (!isCancelled) setLoading(false);
      }
    };
    fetchProcedures();
    return () => { isCancelled = true; };
  }, [doctorId, clinicId, branchId, restrictToPackage, JSON.stringify(allowedProcedureIds || [])]);

  const consultations = useMemo(
    () => (restrictToPackage
      ? []
      : buildConsultationOptions(defaultConsultationDuration, defaultConsultationPrice, allowFollowUp)),
    [defaultConsultationDuration, defaultConsultationPrice, restrictToPackage, allowFollowUp],
  );

  const all = useMemo(
    () => [...consultations, ...procedures],
    [consultations, procedures],
  );


  const selected = all.find(o => o.id === value) || null;

  const formatMeta = (o: ServiceOption) => {
    const parts: string[] = [`${o.duration} min`];
    if (o.price != null && o.price > 0) parts.push(`₹${Number(o.price).toLocaleString('en-IN')}`);
    return parts.join(' · ');
  };

  const derivedBadge = (() => {
    if (!selected) return null;
    if (selected.kind === 'procedure') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-category-cosmetic-light text-category-cosmetic">
          <Sparkles className="h-3 w-3" /> Procedure
          {selected.category && <span className="opacity-70">· {selected.category}</span>}
        </span>
      );
    }
    const isFollowUp = selected.id === 'follow_up';
    return (
      <span className={cn(
        'inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium',
        isFollowUp ? 'bg-category-hair-light text-category-hair' : 'bg-category-medicine-light text-category-medicine',
      )}>
        <Stethoscope className="h-3 w-3" /> {isFollowUp ? 'Follow-up' : 'Consultation'}
      </span>
    );
  })();

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <Label>{label} <span className="text-destructive">*</span></Label>
        {derivedBadge && (
          <span className="shrink-0 text-[10px] text-muted-foreground inline-flex items-center gap-1.5">
            Detected as {derivedBadge}
          </span>
        )}
      </div>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="outline"
            role="combobox"
            aria-expanded={open}
            className={cn(
              'w-full justify-between font-normal',
              !selected && 'text-muted-foreground',
              error && 'border-destructive',
            )}
          >
            <span className="flex items-center gap-2 truncate">
              {selected ? (
                <>
                  {selected.kind === 'consultation'
                    ? <Stethoscope className="h-4 w-4 text-category-medicine shrink-0" />
                    : <Sparkles className="h-4 w-4 text-category-cosmetic shrink-0" />}
                  <span className="truncate">{selected.label}</span>
                  <span className="text-xs text-muted-foreground shrink-0">· {formatMeta(selected)}</span>
                </>
              ) : (
                <span>{loading ? 'Loading services…' : 'Select consultation or procedure'}</span>
              )}
            </span>
            <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start">
          <Command className="[&_[cmdk-group-heading]]:text-[10px] [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-wider [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:text-muted-foreground [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5">
            <CommandInput placeholder="Search service…" />
            <CommandList>
              <CommandEmpty>No services found.</CommandEmpty>
              {consultations.length > 0 && (
                <CommandGroup heading="Consultations">
                  {consultations.map(o => (
                    <CommandItem
                      key={o.id}
                      value={`${o.label} ${o.id}`}
                      onSelect={() => { onChange(o); setOpen(false); }}
                    >
                      <Stethoscope className="mr-2 h-4 w-4 text-category-medicine" />
                      <span className="flex-1">{o.label}</span>
                      <span className="text-xs text-muted-foreground">{formatMeta(o)}</span>
                      <Check className={cn('ml-2 h-4 w-4', value === o.id ? 'opacity-100' : 'opacity-0')} />
                    </CommandItem>
                  ))}
                </CommandGroup>
              )}

              {procedures.length > 0 ? (
                <CommandGroup heading="Procedures">
                  {procedures.map(o => (
                    <CommandItem
                      key={o.id}
                      value={`${o.label} ${o.category || ''} ${o.id}`}
                      onSelect={() => { onChange(o); setOpen(false); }}
                    >
                      <Sparkles className="mr-2 h-4 w-4 text-category-cosmetic" />
                      <div className="flex-1 min-w-0">
                        <div className="truncate">{o.label}</div>
                        {o.category && (
                          <div className="text-[10px] text-muted-foreground truncate">{o.category}</div>
                        )}
                      </div>
                      <span className="text-xs text-muted-foreground">{formatMeta(o)}</span>
                      <Check className={cn('ml-2 h-4 w-4', value === o.id ? 'opacity-100' : 'opacity-0')} />
                    </CommandItem>
                  ))}
                </CommandGroup>
              ) : (
                !loading && doctorId && (
                  <div className="px-3 py-3 text-xs text-muted-foreground border-t">
                    {restrictToPackage ? (
                      <p className="font-medium text-foreground">No bookable procedures left in this package.</p>
                    ) : (
                      <>
                        <p className="font-medium text-foreground mb-1">No procedures mapped to this doctor.</p>
                        <p>Add procedures in <span className="font-medium">Clinic Admin → Procedures</span> to make them bookable here.</p>
                      </>
                    )}
                  </div>
                )
              )}

            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
      {!error && (
        <p className="text-[11px] text-muted-foreground">
          Pick a consultation or procedure — appointment type, duration and price are set automatically.
        </p>
      )}
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
};
