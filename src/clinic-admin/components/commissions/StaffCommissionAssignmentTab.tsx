import { useMemo } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Loader2, Users } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useToast } from '@/hooks/use-toast';
import { useClinicAdminAuth } from '../../hooks/useClinicAdminAuth';

const NONE = '__none__';

export default function StaffCommissionAssignmentTab() {
  const { clinicId } = useClinicAdminAuth();
  const { toast } = useToast();
  const qc = useQueryClient();

  const { data: staff = [], isLoading } = useQuery({
    queryKey: ['staff-for-commission', clinicId],
    queryFn: async () => {
      if (!clinicId) return [];
      const { data, error } = await supabase
        .from('staff_members')
        .select('id, full_name, role, employee_code')
        .eq('clinic_id', clinicId)
        .order('full_name');
      if (error) throw error;
      return data || [];
    },
    enabled: !!clinicId,
  });

  const { data: rules = [] } = useQuery({
    queryKey: ['commission-rules-active', clinicId],
    queryFn: async () => {
      if (!clinicId) return [];
      const { data, error } = await supabase
        .from('commission_rules')
        .select('id, rule_name')
        .eq('clinic_id', clinicId)
        .eq('is_active', true)
        .order('rule_name');
      if (error) throw error;
      return data || [];
    },
    enabled: !!clinicId,
  });

  const { data: profiles = [] } = useQuery({
    queryKey: ['commission-profiles-active', clinicId],
    queryFn: async () => {
      if (!clinicId) return [];
      const { data, error } = await supabase
        .from('commission_profiles')
        .select('id, profile_name')
        .eq('clinic_id', clinicId)
        .eq('is_active', true)
        .order('profile_name');
      if (error) throw error;
      return data || [];
    },
    enabled: !!clinicId,
  });

  const { data: assignments = [] } = useQuery({
    queryKey: ['staff-commission-assignments', clinicId],
    queryFn: async () => {
      if (!clinicId) return [];
      const { data, error } = await supabase
        .from('staff_commission_assignments')
        .select('*')
        .eq('clinic_id', clinicId)
        .eq('is_active', true);
      if (error) throw error;
      return data || [];
    },
    enabled: !!clinicId,
  });

  const byStaff = useMemo(() => {
    const map: Record<string, any> = {};
    assignments.forEach((a: any) => { map[a.staff_id] = a; });
    return map;
  }, [assignments]);

  const upsert = useMutation({
    mutationFn: async (vars: { staffId: string; type: 'flat' | 'multilevel' | null; targetId: string | null }) => {
      if (!clinicId) throw new Error('No clinic');
      const existing = byStaff[vars.staffId];

      if (vars.type === null) {
        if (existing) {
          const { error } = await supabase.from('staff_commission_assignments').update({ is_active: false }).eq('id', existing.id);
          if (error) throw error;
        }
        return;
      }

      const payload = {
        clinic_id: clinicId,
        staff_id: vars.staffId,
        assignment_type: vars.type,
        commission_rule_id: vars.type === 'flat' ? vars.targetId : null,
        profile_id: vars.type === 'multilevel' ? vars.targetId : null,
        is_active: true,
      };

      if (existing) {
        const { error } = await supabase.from('staff_commission_assignments').update(payload).eq('id', existing.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('staff_commission_assignments').insert(payload);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      toast({ title: 'Assignment saved' });
      qc.invalidateQueries({ queryKey: ['staff-commission-assignments'] });
    },
    onError: (e: any) => toast({ title: 'Failed', description: e.message, variant: 'destructive' }),
  });

  if (isLoading) return <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin" /></div>;

  if (!staff.length) {
    return (
      <Card>
        <CardContent className="py-12 text-center text-muted-foreground">
          <Users className="h-10 w-10 mx-auto mb-3" />
          <p>No staff members in this clinic yet.</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardContent className="pt-6">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Staff</TableHead>
              <TableHead>Role</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Rule / Profile</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {staff.map((s: any) => {
              const a = byStaff[s.id];
              const type = (a?.assignment_type ?? '') as '' | 'flat' | 'multilevel';
              const targetId = a?.commission_rule_id || a?.profile_id || '';
              return (
                <TableRow key={s.id}>
                  <TableCell>
                    <div className="font-medium">{s.full_name}</div>
                    <div className="text-xs text-muted-foreground">{s.employee_code || ''}</div>
                  </TableCell>
                  <TableCell><Badge variant="outline">{s.role}</Badge></TableCell>
                  <TableCell>
                    <Select
                      value={type || NONE}
                      onValueChange={(v) => {
                        if (v === NONE) upsert.mutate({ staffId: s.id, type: null, targetId: null });
                        else upsert.mutate({ staffId: s.id, type: v as 'flat' | 'multilevel', targetId: null });
                      }}
                    >
                      <SelectTrigger className="w-36"><SelectValue placeholder="None" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value={NONE}>None</SelectItem>
                        <SelectItem value="flat">Flat</SelectItem>
                        <SelectItem value="multilevel">Multilevel</SelectItem>
                      </SelectContent>
                    </Select>
                  </TableCell>
                  <TableCell>
                    {type === 'flat' && (
                      <Select
                        value={targetId || ''}
                        onValueChange={(v) => upsert.mutate({ staffId: s.id, type: 'flat', targetId: v })}
                      >
                        <SelectTrigger className="w-64"><SelectValue placeholder="Pick a rule" /></SelectTrigger>
                        <SelectContent>
                          {rules.map((r: any) => <SelectItem key={r.id} value={r.id}>{r.rule_name}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    )}
                    {type === 'multilevel' && (
                      <Select
                        value={targetId || ''}
                        onValueChange={(v) => upsert.mutate({ staffId: s.id, type: 'multilevel', targetId: v })}
                      >
                        <SelectTrigger className="w-64"><SelectValue placeholder="Pick a profile" /></SelectTrigger>
                        <SelectContent>
                          {profiles.map((p: any) => <SelectItem key={p.id} value={p.id}>{p.profile_name}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    )}
                    {!type && <span className="text-muted-foreground text-sm">—</span>}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
