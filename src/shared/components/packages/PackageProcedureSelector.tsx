import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Trash2, Search, ChevronDown, ChevronRight } from 'lucide-react';
import { Switch } from '@/components/ui/switch';
import { supabase } from '@/integrations/supabase/client';
import type { ClinicProcedure } from '@/hooks/useProcedures';

export interface IncludedService {
  service_id: string;
  service_name: string;
  default_price: number;
  price: number;
  is_included: boolean;
  sessions: number;
  total: number;
}

export type SessionFrequency = 'weekly' | 'biweekly' | 'monthly' | 'custom';

export interface IncludedProcedure {
  procedure_id: string;
  procedure_name: string;
  sessions: number;
  price_per_session: number;
  total: number;
  session_frequency?: SessionFrequency;
  custom_interval_days?: number;
  services?: IncludedService[];
}

const FREQUENCY_OPTIONS: { value: SessionFrequency; label: string; days: number }[] = [
  { value: 'weekly', label: 'Weekly', days: 7 },
  { value: 'biweekly', label: 'Bi-weekly', days: 14 },
  { value: 'monthly', label: 'Monthly', days: 30 },
  { value: 'custom', label: 'Custom', days: 0 },
];

export function getIntervalDays(frequency?: SessionFrequency, customDays?: number): number {
  if (!frequency) return 7;
  const opt = FREQUENCY_OPTIONS.find(f => f.value === frequency);
  if (frequency === 'custom') return customDays || 7;
  return opt?.days || 7;
}

export function calculateSuggestedValidity(procedures: IncludedProcedure[]): number {
  if (procedures.length === 0) return 365;
  let maxDays = 0;
  for (const p of procedures) {
    const interval = getIntervalDays(p.session_frequency, p.custom_interval_days);
    const totalDays = (p.sessions - 1) * interval;
    if (totalDays > maxDays) maxDays = totalDays;
  }
  // Add 30 days buffer
  return Math.max(maxDays + 30, 30);
}

interface PackageProcedureSelectorProps {
  availableProcedures: ClinicProcedure[];
  selectedProcedures: IncludedProcedure[];
  onProceduresChange: (procedures: IncludedProcedure[]) => void;
  isLoading?: boolean;
}

export function PackageProcedureSelector({
  availableProcedures,
  selectedProcedures,
  onProceduresChange,
  isLoading,
}: PackageProcedureSelectorProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [expandedProcedures, setExpandedProcedures] = useState<Set<string>>(new Set());

  // Filter out already-selected procedures
  const selectableProcedures = availableProcedures.filter(
    (p) => p.is_active && !selectedProcedures.some((sp) => sp.procedure_id === p.id)
  );

  const filteredProcedures = selectableProcedures.filter((p) =>
    p.procedure_name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const fetchServicesForProcedure = async (procedureId: string): Promise<IncludedService[]> => {
    const { data, error } = await supabase
      .from('procedure_services')
      .select('*')
      .eq('procedure_id', procedureId)
      .order('display_order', { ascending: true });

    if (error || !data || data.length === 0) return [];

    return data.map((s) => ({
      service_id: s.id,
      service_name: s.service_name,
      default_price: s.default_price || 0,
      price: s.default_price || 0,
      is_included: s.is_included ?? true,
      sessions: 1,
      total: s.default_price || 0,
    }));
  };

  const recalcProcedureTotal = (proc: IncludedProcedure): IncludedProcedure => {
    if (proc.services && proc.services.length > 0) {
      const serviceTotal = proc.services
        .filter((s) => s.is_included)
        .reduce((sum, s) => sum + s.price * s.sessions, 0);
      return { ...proc, total: serviceTotal, price_per_session: serviceTotal / (proc.sessions || 1), sessions: proc.services.filter(s => s.is_included).reduce((sum, s) => sum + s.sessions, 0) || 1 };
    }
    return { ...proc, total: proc.sessions * proc.price_per_session };
  };

  const handleAddProcedure = async (procedureId: string) => {
    const procedure = availableProcedures.find((p) => p.id === procedureId);
    if (!procedure) return;

    const services = await fetchServicesForProcedure(procedureId);

    let newProcedure: IncludedProcedure;
    if (services.length > 0) {
      const serviceTotal = services.filter(s => s.is_included).reduce((sum, s) => sum + s.price * s.sessions, 0);
      const totalSessions = services.filter(s => s.is_included).reduce((sum, s) => sum + s.sessions, 0) || 1;
      newProcedure = {
        procedure_id: procedure.id,
        procedure_name: procedure.procedure_name,
        sessions: totalSessions,
        price_per_session: serviceTotal / totalSessions,
        total: serviceTotal,
        session_frequency: 'weekly',
        services,
      };
      setExpandedProcedures((prev) => new Set([...prev, procedure.id]));
    } else {
      newProcedure = {
        procedure_id: procedure.id,
        procedure_name: procedure.procedure_name,
        sessions: 1,
        price_per_session: procedure.base_price || 0,
        total: procedure.base_price || 0,
        session_frequency: 'weekly',
      };
    }

    onProceduresChange([...selectedProcedures, newProcedure]);
    setSearchTerm('');
  };

  const handleRemoveProcedure = (procedureId: string) => {
    setExpandedProcedures((prev) => {
      const next = new Set(prev);
      next.delete(procedureId);
      return next;
    });
    onProceduresChange(selectedProcedures.filter((p) => p.procedure_id !== procedureId));
  };

  const handleUpdateProcedure = (
    procedureId: string,
    field: 'sessions' | 'price_per_session' | 'session_frequency' | 'custom_interval_days',
    value: number | string
  ) => {
    onProceduresChange(
      selectedProcedures.map((p) => {
        if (p.procedure_id !== procedureId) return p;
        const updated = { ...p, [field]: value };
        return recalcProcedureTotal(updated);
      })
    );
  };

  const handleUpdateService = (
    procedureId: string,
    serviceId: string,
    field: 'price' | 'sessions' | 'is_included',
    value: number | boolean
  ) => {
    onProceduresChange(
      selectedProcedures.map((p) => {
        if (p.procedure_id !== procedureId || !p.services) return p;
        const updatedServices = p.services.map((s) => {
          if (s.service_id !== serviceId) return s;
          const updated = { ...s, [field]: value };
          updated.total = updated.price * updated.sessions;
          return updated;
        });
        const updatedProc = { ...p, services: updatedServices };
        return recalcProcedureTotal(updatedProc);
      })
    );
  };

  const toggleExpanded = (procedureId: string) => {
    setExpandedProcedures((prev) => {
      const next = new Set(prev);
      if (next.has(procedureId)) next.delete(procedureId);
      else next.add(procedureId);
      return next;
    });
  };

  const grandTotal = selectedProcedures.reduce((sum, p) => sum + p.total, 0);
  const totalSessions = selectedProcedures.reduce((sum, p) => sum + p.sessions, 0);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <Label className="text-sm font-semibold">Included Procedures</Label>
      </div>

      {/* Procedure selector dropdown */}
      {selectableProcedures.length > 0 && (
        <div className="relative">
          <Select onValueChange={handleAddProcedure}>
            <SelectTrigger className="w-full">
              <SelectValue placeholder="+ Add a procedure..." />
            </SelectTrigger>
            <SelectContent>
              <div className="px-2 py-1.5">
                <div className="relative">
                  <Search className="absolute left-2 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
                  <Input
                    placeholder="Search procedures..."
                    value={searchTerm}
                    onChange={(e) => {
                      e.stopPropagation();
                      setSearchTerm(e.target.value);
                    }}
                    className="h-8 pl-8 text-sm"
                    onKeyDown={(e) => e.stopPropagation()}
                  />
                </div>
              </div>
              {filteredProcedures.length === 0 ? (
                <div className="px-2 py-3 text-center text-sm text-muted-foreground">
                  No procedures found
                </div>
              ) : (
                filteredProcedures.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    <div className="flex items-center justify-between w-full gap-4">
                      <span>{p.procedure_name}</span>
                      <span className="text-muted-foreground text-xs">
                        ₹{(p.base_price || 0).toLocaleString()}
                      </span>
                    </div>
                  </SelectItem>
                ))
              )}
            </SelectContent>
          </Select>
        </div>
      )}

      {/* Selected procedures */}
      {selectedProcedures.length > 0 && (
        <div className="border rounded-md overflow-hidden">
          {/* Header */}
          <div className="grid grid-cols-[1fr_70px_90px_100px_90px_32px] gap-1 px-3 py-2 bg-muted text-xs font-medium text-muted-foreground">
            <span>Procedure / Service</span>
            <span className="text-center">Sessions</span>
            <span className="text-center">Frequency</span>
            <span className="text-right">Price</span>
            <span className="text-right">Total</span>
            <span />
          </div>

          {/* Rows */}
          {selectedProcedures.map((proc) => {
            const hasServices = proc.services && proc.services.length > 0;
            const isExpanded = expandedProcedures.has(proc.procedure_id);

            return (
              <div key={proc.procedure_id} className="border-t">
                {/* Procedure row */}
                <div className="grid grid-cols-[1fr_70px_90px_100px_90px_32px] gap-1 px-3 py-1.5 items-center">
                  <div className="flex items-center gap-1">
                    {hasServices ? (
                      <button
                        type="button"
                        onClick={() => toggleExpanded(proc.procedure_id)}
                        className="p-0.5 hover:bg-muted rounded"
                      >
                        {isExpanded ? (
                          <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
                        ) : (
                          <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
                        )}
                      </button>
                    ) : (
                      <span className="w-5" />
                    )}
                    <span className="text-sm font-medium truncate" title={proc.procedure_name}>
                      {proc.procedure_name}
                    </span>
                  </div>

                  {hasServices ? (
                    <>
                      <span className="text-center text-sm text-muted-foreground">{proc.sessions}</span>
                      <Select
                        value={proc.session_frequency || 'weekly'}
                        onValueChange={(v) => handleUpdateProcedure(proc.procedure_id, 'session_frequency', v)}
                      >
                        <SelectTrigger className="h-7 text-xs px-1">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {FREQUENCY_OPTIONS.map(f => (
                            <SelectItem key={f.value} value={f.value}>{f.label}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <span className="text-right text-sm text-muted-foreground">—</span>
                    </>
                  ) : (
                    <>
                      <Input
                        type="number"
                        min={1}
                        value={proc.sessions}
                        onChange={(e) =>
                          handleUpdateProcedure(proc.procedure_id, 'sessions', parseInt(e.target.value) || 1)
                        }
                        className="h-7 text-center text-sm px-1"
                      />
                      <Select
                        value={proc.session_frequency || 'weekly'}
                        onValueChange={(v) => handleUpdateProcedure(proc.procedure_id, 'session_frequency', v)}
                      >
                        <SelectTrigger className="h-7 text-xs px-1">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {FREQUENCY_OPTIONS.map(f => (
                            <SelectItem key={f.value} value={f.value}>{f.label}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <Input
                        type="number"
                        min={0}
                        value={proc.price_per_session}
                        onChange={(e) =>
                          handleUpdateProcedure(proc.procedure_id, 'price_per_session', parseFloat(e.target.value) || 0)
                        }
                        className="h-7 text-right text-sm px-1"
                      />
                    </>
                  )}

                  <span className="text-sm font-medium text-right">
                    ₹{proc.total.toLocaleString()}
                  </span>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    onClick={() => handleRemoveProcedure(proc.procedure_id)}
                  >
                    <Trash2 className="h-3.5 w-3.5 text-destructive" />
                  </Button>
                </div>

                {/* Custom interval input */}
                {proc.session_frequency === 'custom' && (
                  <div className="px-3 pb-1.5 flex items-center gap-2 pl-10">
                    <Label className="text-xs text-muted-foreground whitespace-nowrap">Every</Label>
                    <Input
                      type="number"
                      min={1}
                      max={90}
                      value={proc.custom_interval_days || 7}
                      onChange={(e) =>
                        handleUpdateProcedure(proc.procedure_id, 'custom_interval_days', parseInt(e.target.value) || 7)
                      }
                      className="h-6 w-16 text-xs text-center"
                    />
                    <span className="text-xs text-muted-foreground">days</span>
                  </div>
                )}

                {/* Service sub-rows */}
                {hasServices && isExpanded && (
                  <div className="bg-muted/30">
                    {proc.services!.map((svc) => (
                      <div
                        key={svc.service_id}
                        className="grid grid-cols-[1fr_70px_90px_100px_90px_32px] gap-1 px-3 py-1 items-center border-t border-dashed"
                      >
                        <div className="flex items-center gap-2 pl-6">
                          <Switch
                            checked={svc.is_included}
                            onCheckedChange={(checked) =>
                              handleUpdateService(proc.procedure_id, svc.service_id, 'is_included', checked)
                            }
                            className="scale-75"
                          />
                          <span className={`text-xs truncate ${!svc.is_included ? 'text-muted-foreground line-through' : ''}`}>
                            {svc.service_name}
                          </span>
                        </div>
                        <Input
                          type="number"
                          min={1}
                          value={svc.sessions}
                          onChange={(e) =>
                            handleUpdateService(proc.procedure_id, svc.service_id, 'sessions', parseInt(e.target.value) || 1)
                          }
                          className="h-6 text-center text-xs px-1"
                          disabled={!svc.is_included}
                        />
                        <span />
                        <Input
                          type="number"
                          min={0}
                          value={svc.price}
                          onChange={(e) =>
                            handleUpdateService(proc.procedure_id, svc.service_id, 'price', parseFloat(e.target.value) || 0)
                          }
                          className="h-6 text-right text-xs px-1"
                          disabled={!svc.is_included}
                        />
                        <span className={`text-xs text-right ${!svc.is_included ? 'text-muted-foreground' : ''}`}>
                          {svc.is_included ? `₹${svc.total.toLocaleString()}` : '—'}
                        </span>
                        <span />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}

          {/* Footer totals */}
          <div className="grid grid-cols-[1fr_70px_90px_100px_90px_32px] gap-1 px-3 py-2 border-t bg-muted/50 items-center">
            <span className="text-sm font-semibold">Package Total</span>
            <span className="text-center text-sm font-medium">{totalSessions}</span>
            <span />
            <span />
            <span className="text-right text-sm font-bold">₹{grandTotal.toLocaleString()}</span>
            <span />
          </div>
        </div>
      )}

      {selectedProcedures.length === 0 && (
        <p className="text-xs text-muted-foreground text-center py-3 border rounded-md border-dashed">
          No procedures added. Select from the dropdown above.
        </p>
      )}
    </div>
  );
}
