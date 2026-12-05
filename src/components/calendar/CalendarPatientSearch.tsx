import React, { useEffect, useLayoutEffect, useRef, useState, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { Search, X, User, Phone, CalendarCheck, ExternalLink, Loader2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { SchedulerAppointment } from './types';
import { usePatientSearch } from '@/shared/hooks/usePatientSearch';

interface Match {
  id: string;
  full_name: string | null;
  phone: string | null;
}

interface Props {
  appointments: SchedulerAppointment[];
  onJumpToAppointment?: (apt: SchedulerAppointment) => void;
  onBookNew?: (prefillName: string) => void;
  onTermChange?: (term: string) => void;
  className?: string;
}


export const CalendarPatientSearch: React.FC<Props> = ({
  appointments,
  onJumpToAppointment,
  onBookNew,
  onTermChange,
  className,
}) => {
  const navigate = useNavigate();
  const [term, setTerm] = useState('');
  const [open, setOpen] = useState(false);
  // Shared patient search (name, phone, Patient ID) — same results in every portal
  const { results, loading } = usePatientSearch(term);
  const wrapRef = useRef<HTMLDivElement>(null);
  const inputWrapRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [panelPos, setPanelPos] = useState<{ top: number; left: number; width: number } | null>(null);

  const updatePanelPos = useCallback(() => {
    const el = inputWrapRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    setPanelPos({ top: r.bottom + 8, left: r.left, width: r.width });
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    updatePanelPos();
    const handler = () => updatePanelPos();
    window.addEventListener('resize', handler);
    window.addEventListener('scroll', handler, true);
    return () => {
      window.removeEventListener('resize', handler);
      window.removeEventListener('scroll', handler, true);
    };
  }, [open, updatePanelPos]);

  // Click outside to close (consider both the input wrapper and the portal panel)
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      const target = e.target as Node;
      const insideInput = wrapRef.current?.contains(target);
      const insidePanel = panelRef.current?.contains(target);
      if (!insideInput && !insidePanel) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);


  const apptForPatient = (patientId: string) =>
    appointments.find((a) => a.patientId === patientId);

  const basePath = () =>
    window.location.pathname.includes('/clinic-admin')
      ? '/clinic-admin'
      : window.location.pathname.includes('/staff')
        ? '/staff'
        : '/doctor';

  const openProfile = (id: string) => {
    navigate(`${basePath()}/patient-profile/${id}`);
    setOpen(false);
  };

  // Jump to the appointment. If the host screen can focus it on the grid we let
  // it; otherwise we fall back to opening the patient profile scoped to that
  // appointment so the click always does something.
  const jumpTo = (apt: SchedulerAppointment) => {
    setOpen(false);
    setTerm('');
    onTermChange?.('');
    if (onJumpToAppointment) {
      onJumpToAppointment(apt);
      return;
    }
    navigate(`${basePath()}/patient-profile/${apt.patientId}?appointmentId=${apt.id}`);
  };

  const handleSelect = (m: Match) => {
    const apt = apptForPatient(m.id);
    if (apt) {
      jumpTo(apt);
    } else {
      openProfile(m.id);
    }
  };


  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && results[0]) {
      e.preventDefault();
      handleSelect(results[0]);
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  };

  const panel = open && term.trim().length >= 2 && panelPos ? (
    <div
      ref={panelRef}
      style={{
        position: 'fixed',
        top: panelPos.top,
        left: panelPos.left,
        width: panelPos.width,
        maxHeight: 'min(70vh, 600px)',
        zIndex: 100,
      }}
      className="bg-popover border rounded-lg shadow-lg overflow-hidden flex flex-col"
    >
      <div className="overflow-y-auto">
        {loading && (
          <div className="px-3 py-4 text-xs text-muted-foreground flex items-center gap-2">
            <Loader2 className="w-3.5 h-3.5 animate-spin" /> Searching…
          </div>
        )}
        {!loading && results.length === 0 && (
          <div className="px-3 py-4 text-xs text-muted-foreground space-y-2">
            <div>No patients match "{term}"</div>
            {onBookNew && (
              <Button
                size="sm"
                variant="outline"
                className="w-full"
                onClick={() => { onBookNew(term); setOpen(false); }}
              >
                Book new appointment
              </Button>
            )}
          </div>
        )}
        {!loading && results.map((m) => {
          const apt = apptForPatient(m.id);
          return (
            <div key={m.id} className="border-b last:border-b-0 hover:bg-muted/40">
              <button
                onClick={() => handleSelect(m)}
                className="w-full text-left px-3 py-2 flex items-center gap-2"
              >
                <User className="w-4 h-4 text-muted-foreground shrink-0" />
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium text-foreground truncate">
                    {m.full_name || 'Unnamed'}
                    {(m as any).patient_code && <span className="ml-2 text-[10px] font-mono text-primary">{(m as any).patient_code}</span>}
                  </div>
                  {m.phone && (
                    <div className="text-xs text-muted-foreground flex items-center gap-1">
                      <Phone className="w-3 h-3" /> {m.phone}
                    </div>
                  )}
                </div>
                {apt && (
                  <span className="text-[10px] uppercase tracking-wide text-scoring-excellent font-semibold shrink-0">
                    Today
                  </span>
                )}
              </button>
              <div className="flex gap-1 px-3 pb-2">
                {apt && (
                  <Button
                    size="sm"
                    variant="secondary"
                    className="h-7 text-xs gap-1 flex-1"
                    onClick={() => jumpTo(apt)}
                  >
                    <CalendarCheck className="w-3 h-3" /> Jump to appointment
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="outline"
                  className="h-7 text-xs gap-1 flex-1"
                  onClick={() => openProfile(m.id)}
                >
                  <ExternalLink className="w-3 h-3" /> Open profile
                </Button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  ) : null;

  return (
    <div ref={wrapRef} className={cn('relative', className)}>
      <div ref={inputWrapRef} className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
        <Input
          value={term}
          onChange={(e) => {
            const v = e.target.value;
            setTerm(v);
            setOpen(true);
            onTermChange?.(v);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={handleKeyDown}
          placeholder="Search name or phone…"
          className="pl-9 pr-8 h-9 rounded-full bg-muted/50 border-border/30"
        />
        {term && (
          <button
            onClick={() => { setTerm(''); onTermChange?.(''); }}
            className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-full hover:bg-muted"
            aria-label="Clear search"
          >
            <X className="w-3.5 h-3.5 text-muted-foreground" />
          </button>
        )}
      </div>
      {panel && createPortal(panel, document.body)}
    </div>
  );
};

export default CalendarPatientSearch;
