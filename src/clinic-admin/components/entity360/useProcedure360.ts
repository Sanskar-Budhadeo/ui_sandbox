import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { fetchAllRows, fetchAllRowsIn } from '@/lib/supabase/fetchAllRows';
import { loadClinicDoctors } from '@/lib/clinicDoctors';
import { format, subMonths, startOfMonth } from 'date-fns';

/** Everything one treatment touches across the masters, scoped to the current clinic. */
export function useProcedure360(clinicId: string | null | undefined, procedureId: string | undefined) {
  return useQuery({
    queryKey: ['procedure-360', clinicId, procedureId],
    enabled: !!clinicId && !!procedureId,
    staleTime: 60_000,
    queryFn: async () => {
      const { data: proc, error } = await supabase.from('clinic_procedures').select('*')
        .eq('id', procedureId!).eq('clinic_id', clinicId!).maybeSingle();
      if (error) throw error;
      if (!proc) return null;
      const since = format(startOfMonth(subMonths(new Date(), 5)), 'yyyy-MM-dd');
      const sb: any = supabase;

      const [branchesR, availR, overridesR, consR, resR, assignR, staffR, pkgR, bookingsR, doctors] = await Promise.all([
        supabase.from('clinic_branches').select('id, branch_name, tax_mode, is_active').eq('clinic_id', clinicId!).is('deleted_at', null).order('branch_name'),
        supabase.from('clinic_procedure_branches').select('branch_id, is_active').eq('procedure_id', procedureId!).eq('clinic_id', clinicId!),
        supabase.from('branch_price_overrides').select('branch_id, override_price, override_cost_price, override_reason').eq('procedure_id', procedureId!).eq('clinic_id', clinicId!).eq('is_active', true),
        supabase.from('procedure_consumables_map').select('id, inventory_item_id, default_quantity, is_required, notes').eq('procedure_id', procedureId!),
        sb.from('procedure_resources').select('id, resource_id, is_required, usage_duration_minutes, clinic_resources!procedure_resources_resource_id_fkey(resource_name, resource_type, branch_id)').eq('procedure_id', procedureId!),
        supabase.from('procedure_doctor_assignments').select('doctor_id, is_primary').eq('procedure_id', procedureId!),
        fetchAllRows(supabase.from('branch_staff').select('id, full_name, staff_role, branch_id, is_active').eq('clinic_id', clinicId!).eq('is_active', true).order('id')),
        fetchAllRows(supabase.from('treatment_packages').select('id, package_name, selling_price, mrp, total_sessions, validity_days, is_active, included_procedures').eq('clinic_id', clinicId!).is('deleted_at', null).order('id')),
        fetchAllRows(supabase.from('procedure_bookings').select('id, branch_id, booking_status, total_sessions, completed_sessions').eq('procedure_id', procedureId!).eq('clinic_id', clinicId!).order('id')),
        loadClinicDoctors(clinicId),
      ]);
      for (const r of [branchesR, availR, overridesR, consR, resR, assignR, staffR, pkgR, bookingsR] as any[]) if (r.error) throw r.error;

      const itemIds = (consR.data || []).map((c: any) => c.inventory_item_id);
      const [invR, itemsR, sessR] = await Promise.all([
        fetchAllRowsIn((ids) => supabase.from('inventory_items').select('id, item_name, unit_of_measure, purchase_price, landed_cost, current_stock').in('id', ids).eq('clinic_id', clinicId!), itemIds),
        fetchAllRows(sb.from('invoice_items').select('total_amount, quantity, sold_by, therapist_id, invoices!inner(clinic_id, branch_id, invoice_date, status)')
          .eq('item_id', procedureId!).eq('invoices.clinic_id', clinicId!).gte('invoices.invoice_date', since).order('id')),
        fetchAllRowsIn((ids) => supabase.from('procedure_sessions').select('id, booking_id, status, completed_at, scheduled_date, therapist_id, therapist_name, completed_by').in('booking_id', ids).order('id'), (bookingsR.data || []).map((b: any) => b.id)),
      ]);
      for (const r of [invR, itemsR, sessR]) if (r.error) throw r.error;

      const branches = branchesR.data || [];
      const branchName = new Map(branches.map((b: any) => [b.id, b.branch_name]));
      const doctorName = new Map<string, string>();
      doctors.forEach((d) => { doctorName.set(d.id, d.full_name); doctorName.set(d.user_id, d.full_name); });
      const staffName = new Map((staffR.data || []).map((s: any) => [s.id, s.full_name]));
      const nameOf = (id?: string | null) => (id && (doctorName.get(id) || staffName.get(id))) || null;

      const mode = (proc as any).branch_availability_mode;
      const availIds = new Set((availR.data || []).filter((a: any) => a.is_active !== false).map((a: any) => a.branch_id));
      const overrides = new Map((overridesR.data || []).map((o: any) => [o.branch_id, o]));
      const basePrice = Number((proc as any).base_price) || 0;
      const branchRows = branches.map((b: any) => {
        const o: any = overrides.get(b.id);
        const offered = mode === 'selected_branches' ? availIds.has(b.id) : true;
        return { id: b.id, name: b.branch_name, offered, price: o?.override_price ?? basePrice, overridden: !!o, reason: o?.override_reason, taxMode: b.tax_mode };
      });

      const invMap = new Map((invR.data || []).map((i: any) => [i.id, i]));
      const consumables = (consR.data || []).map((c: any) => {
        const it: any = invMap.get(c.inventory_item_id);
        const unitCost = Number(it?.landed_cost ?? it?.purchase_price) || 0;
        const qty = Number(c.default_quantity) || 1;
        return { id: c.id, name: it?.item_name || 'Item', unit: it?.unit_of_measure || '', qty, unitCost, cost: unitCost * qty, required: c.is_required, stock: it?.current_stock };
      });
      const bomCost = consumables.reduce((s, c) => s + c.cost, 0);

      const allowedRoles: string[] = (proc as any).allowed_executor_roles || [];
      const eligibleStaff = (staffR.data || []).filter((s: any) => allowedRoles.includes(s.staff_role));

      const packages = (pkgR.data || []).filter((p: any) => {
        const inc = Array.isArray(p.included_procedures) ? p.included_procedures : [];
        return inc.some((i: any) => i?.procedure_id === procedureId || i?.id === procedureId);
      }).map((p: any) => {
        const inc = (p.included_procedures || []).find((i: any) => i?.procedure_id === procedureId || i?.id === procedureId);
        return { ...p, sessionsOfThis: Number(inc?.sessions) || null };
      });

      // Performance (last 6 months)
      const billed = (itemsR.data || []).filter((i: any) => !['cancelled', 'void', 'draft'].includes(String(i.invoices?.status || '').toLowerCase()));
      const months = Array.from({ length: 6 }, (_, i) => format(subMonths(new Date(), 5 - i), 'yyyy-MM'));
      const trend = months.map((m) => ({ month: format(new Date(m + '-01'), 'MMM'), key: m, revenue: 0, sold: 0, sessions: 0 }));
      billed.forEach((i: any) => { const t = trend.find((x) => x.key === String(i.invoices?.invoice_date || '').slice(0, 7)); if (t) { t.revenue += Number(i.total_amount) || 0; t.sold += Number(i.quantity) || 1; } });
      const sessions = sessR.data || [];
      const done = sessions.filter((s: any) => s.status === 'completed');
      done.forEach((s: any) => { const t = trend.find((x) => x.key === String(s.completed_at || s.scheduled_date || '').slice(0, 7)); if (t) t.sessions += 1; });

      const tally = (rows: any[], key: (r: any) => string | null, val: (r: any) => number = () => 1) => {
        const m = new Map<string, number>();
        rows.forEach((r) => { const k = key(r); if (k) m.set(k, (m.get(k) || 0) + val(r)); });
        return [...m.entries()].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value).slice(0, 8);
      };

      return {
        proc: proc as any,
        branchRows,
        consumables, bomCost, margin: basePrice ? ((basePrice - bomCost) / basePrice) * 100 : 0,
        resources: (resR.data || []).map((r: any) => ({ id: r.id, name: r.clinic_resources?.resource_name || 'Resource', type: r.clinic_resources?.resource_type, branch: branchName.get(r.clinic_resources?.branch_id) || 'All branches', minutes: r.usage_duration_minutes, required: r.is_required })),
        doctors: (assignR.data || []).map((a: any) => ({ name: doctorName.get(a.doctor_id) || 'Doctor', primary: a.is_primary })),
        ownerDoctor: doctorName.get((proc as any).doctor_id) || null,
        allowedRoles, eligibleStaff: eligibleStaff.map((s: any) => ({ ...s, branch: branchName.get(s.branch_id) || '—' })),
        packages,
        trend,
        revenueByBranch: tally(billed, (i) => branchName.get(i.invoices?.branch_id) || 'Unassigned', (i) => Number(i.total_amount) || 0),
        topPerformers: tally(done, (s) => s.therapist_name || nameOf(s.therapist_id) || nameOf(s.completed_by)),
        topSellers: tally(billed, (i) => nameOf(i.sold_by), (i) => Number(i.total_amount) || 0),
        kpis: {
          revenue: billed.reduce((s: number, i: any) => s + (Number(i.total_amount) || 0), 0),
          sold: billed.reduce((s: number, i: any) => s + (Number(i.quantity) || 1), 0),
          sessionsDone: done.length,
          activeCourses: (bookingsR.data || []).filter((b: any) => !['completed', 'cancelled'].includes(b.booking_status)).length,
        },
      };
    },
  });
}
