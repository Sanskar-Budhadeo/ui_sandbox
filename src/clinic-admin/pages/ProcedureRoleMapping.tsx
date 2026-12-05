import React, { useMemo, useState } from 'react';
import { useClinicAdminAuth } from '../hooks/useClinicAdminAuth';
import { supabase } from '@/integrations/supabase/client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useToast } from '@/hooks/use-toast';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import { Search, Shield, Loader2, AlertTriangle } from 'lucide-react';
import { EXECUTOR_ROLE_OPTIONS } from '../components/procedure-form/ProcedureFormPage';

interface ProcedureRow {
  id: string;
  procedure_name: string;
  procedure_category: string | null;
  allowed_executor_roles: string[] | null;
}

export default function ProcedureRoleMapping({ clinicId: propClinicId }: { clinicId?: string } = {}) {
  const { clinicId: authClinicId } = useClinicAdminAuth();
  const clinicId = propClinicId || authClinicId;
  const { toast } = useToast();
  const qc = useQueryClient();
  const [search, setSearch] = useState('');

  const { data: procedures = [], isLoading } = useQuery({
    queryKey: ['procedure-role-mapping', clinicId],
    enabled: !!clinicId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('clinic_procedures')
        .select('id, procedure_name, procedure_category, allowed_executor_roles')
        .eq('clinic_id', clinicId!)
        .eq('is_active', true)
        .order('procedure_name');
      if (error) throw error;
      return (data || []) as ProcedureRow[];
    },
  });

  const updateRoles = useMutation({
    mutationFn: async ({ id, roles }: { id: string; roles: string[] }) => {
      const { error } = await supabase
        .from('clinic_procedures')
        .update({ allowed_executor_roles: roles })
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['procedure-role-mapping', clinicId] });
      toast({ title: 'Allowed roles updated' });
    },
    onError: (e: any) => {
      toast({ title: 'Update failed', description: e.message, variant: 'destructive' });
    },
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return procedures;
    return procedures.filter(p =>
      p.procedure_name.toLowerCase().includes(q) ||
      (p.procedure_category || '').toLowerCase().includes(q)
    );
  }, [procedures, search]);

  const toggleRole = (proc: ProcedureRow, roleKey: string) => {
    const current = proc.allowed_executor_roles || [];
    const next = current.includes(roleKey)
      ? current.filter(r => r !== roleKey)
      : [...current, roleKey];
    updateRoles.mutate({ id: proc.id, roles: next });
  };

  return (
    <div className="space-y-4">
      <Card className="card-minimal">
        <CardContent className="p-4 space-y-3">
          <div className="flex items-start gap-3">
            <Shield className="h-5 w-5 text-primary mt-0.5" />
            <div className="flex-1">
              <h3 className="font-semibold text-base">Procedure Role Mapping</h3>
              <p className="text-sm text-muted-foreground">
                Anyone with an active staff record in an allowed role can start the procedure.
                Toggle role chips below or edit roles inside the procedure form.
              </p>
            </div>
          </div>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search procedure or category…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
        </CardContent>
      </Card>

      <Card className="card-minimal">
        <CardContent className="p-0">
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="py-12 text-center text-sm text-muted-foreground">
              No procedures found.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[28%]">Procedure</TableHead>
                  <TableHead className="w-[18%]">Category</TableHead>
                  <TableHead>Allowed Roles (click to toggle)</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((p) => {
                  const roles = p.allowed_executor_roles || [];
                  const empty = roles.length === 0;
                  return (
                    <TableRow key={p.id}>
                      <TableCell className="font-medium">{p.procedure_name}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className="text-xs">
                          {p.procedure_category || '—'}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {empty && (
                          <div className="flex items-center gap-2 mb-2 text-xs text-scoring-poor">
                            <AlertTriangle className="h-3.5 w-3.5" />
                            No roles assigned — nobody can perform this procedure.
                          </div>
                        )}
                        <div className="flex flex-wrap gap-1.5">
                          {EXECUTOR_ROLE_OPTIONS.map(opt => {
                            const selected = roles.includes(opt.key);
                            return (
                              <button
                                key={opt.key}
                                type="button"
                                onClick={() => toggleRole(p, opt.key)}
                                disabled={updateRoles.isPending}
                                className={`px-2 py-0.5 rounded-md border text-xs transition-all ${
                                  selected
                                    ? `${opt.badgeClass} border-transparent shadow-sm`
                                    : 'border-border bg-background text-muted-foreground hover:border-muted-foreground/40'
                                }`}
                              >
                                {opt.label}
                              </button>
                            );
                          })}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
