import type { Session, User } from '@supabase/supabase-js';
import {
  createInitialMockTables,
  DEMO_BRANCH_2_ID,
  DEMO_BRANCH_ID,
  DEMO_CLINIC_ID,
  DEMO_DOCTOR_2_USER_ID,
  DEMO_PATIENTS,
  DEMO_STAFF_USER_ID,
  DEMO_USER_ID,
} from './mockData';

const SANDBOX_URL = 'https://sandbox.local';
const SANDBOX_KEY = 'sandbox-anon-key';
const todayAt = (hour: number, minute = 0) => {
  const d = new Date();
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
};
const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();

const DEMO_USER: User = {
  id: DEMO_USER_ID,
  app_metadata: { provider: 'email', providers: ['email'] },
  user_metadata: {
    full_name: 'Dr. Alex Morgan',
    name: 'Dr. Alex Morgan',
    avatar_url: null,
  },
  aud: 'authenticated',
  confirmation_sent_at: undefined,
  recovery_sent_at: undefined,
  email_change_sent_at: undefined,
  new_email: undefined,
  invited_at: undefined,
  action_link: undefined,
  email: 'demo@sandbox.local',
  phone: '+919000000001',
  created_at: new Date(Date.now() - 180 * 86400_000).toISOString(),
  confirmed_at: new Date(Date.now() - 180 * 86400_000).toISOString(),
  email_confirmed_at: new Date(Date.now() - 180 * 86400_000).toISOString(),
  phone_confirmed_at: new Date(Date.now() - 180 * 86400_000).toISOString(),
  last_sign_in_at: new Date().toISOString(),
  role: 'authenticated',
  updated_at: new Date().toISOString(),
  identities: [],
  factors: [],
};

const createDemoSession = (): Session => ({
  access_token: 'sandbox-demo-access-token',
  refresh_token: 'sandbox-demo-refresh-token',
  expires_in: 86400,
  expires_at: Math.floor(Date.now() / 1000) + 86400,
  token_type: 'bearer',
  user: DEMO_USER,
});

function seedDemoDeviceSessions() {
  if (typeof window === 'undefined') return;
  try {
    if (!localStorage.getItem('kiosk_session')) {
      localStorage.setItem(
        'kiosk_session',
        JSON.stringify({
          kioskId: 'kiosk-demo-1',
          deviceCode: 'KSK-MAIN-01',
          deviceName: 'Reception Check-In Tablet',
          clinicId: DEMO_CLINIC_ID,
          branchId: DEMO_BRANCH_ID,
          doctorId: DEMO_USER_ID,
          staffId: DEMO_STAFF_USER_ID,
          staffUserId: DEMO_USER_ID,
          staffName: 'Dr. Alex Morgan',
          staffRole: 'branch_admin',
          sessionStart: new Date().toISOString(),
        })
      );
    }
    if (!localStorage.getItem('medikno.activePractitioner')) {
      localStorage.setItem(
        'medikno.activePractitioner',
        JSON.stringify({
          userId: DEMO_USER_ID,
          name: 'Dr. Alex Morgan',
          role: 'doctor',
          licenseNumber: 'MCI-DEMO-1001',
          unlockedAt: new Date().toISOString(),
        })
      );
      localStorage.setItem('medikno.practitionerLastActivity', String(Date.now()));
    }
  } catch {
    // ignore storage errors in restricted contexts
  }
}

function isPortalPathname(): boolean {
  if (typeof window === 'undefined') return true;
  const rawPath = window.location.pathname || '/';
  const hash = window.location.hash || '';
  const path = rawPath === '/' && hash.startsWith('#/') ? hash.slice(1) : rawPath;
  return /^\/(admin|clinic-admin|doctor|staff|gp|gp-derma|academy|kiosk|dermatoscope|portal-login|attendance|whatsapp-hub|chat-hub|team-hub)(\/|$)/.test(
    path
  );
}

type FilterOp =
  | { type: 'eq'; col: string; val: any }
  | { type: 'neq'; col: string; val: any }
  | { type: 'gt'; col: string; val: any }
  | { type: 'gte'; col: string; val: any }
  | { type: 'lt'; col: string; val: any }
  | { type: 'lte'; col: string; val: any }
  | { type: 'like'; col: string; val: string }
  | { type: 'ilike'; col: string; val: string }
  | { type: 'is'; col: string; val: any }
  | { type: 'in'; col: string; val: any[] }
  | { type: 'not'; col: string; op: string; val: any }
  | { type: 'contains'; col: string; val: any }
  | { type: 'or'; expr: string };

function getColValue(row: any, col: string): any {
  if (!row || typeof row !== 'object') return undefined;
  if (col in row) return row[col];
  if (col.includes('.')) {
    return col.split('.').reduce((acc, part) => (acc && typeof acc === 'object' ? acc[part] : undefined), row);
  }
  return undefined;
}

function likeMatch(haystack: unknown, pattern: string, caseInsensitive: boolean): boolean {
  if (haystack == null) return false;
  const src = String(haystack);
  const escaped = pattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/%/g, '.*').replace(/_/g, '.');
  return new RegExp(`^${escaped}$`, caseInsensitive ? 'i' : '').test(src);
}

function matchesFilter(row: any, f: FilterOp): boolean {
  const val = 'col' in f ? getColValue(row, f.col) : undefined;
  switch (f.type) {
    case 'eq':
      // Ignore dotted relation filters when relation isn't hydrated on the row
      if (f.col.includes('.') && val === undefined) return true;
      return val === f.val;
    case 'neq':
      return val !== f.val;
    case 'gt':
      return val != null && val > f.val;
    case 'gte':
      return val != null && val >= f.val;
    case 'lt':
      return val != null && val < f.val;
    case 'lte':
      return val != null && val <= f.val;
    case 'like':
      return likeMatch(val, f.val, false);
    case 'ilike':
      return likeMatch(val, f.val, true);
    case 'is':
      return f.val === null ? val == null : val === f.val;
    case 'in':
      return Array.isArray(f.val) && f.val.includes(val);
    case 'contains':
      if (Array.isArray(val) && Array.isArray(f.val)) {
        return f.val.every((x) => val.includes(x));
      }
      return true;
    case 'not':
      if (f.op === 'is' && f.val === null) return val != null;
      if (f.op === 'eq') return val !== f.val;
      if (f.op === 'in' && Array.isArray(f.val)) return !f.val.includes(val);
      return true;
    case 'or': {
      const parts = f.expr.split(',');
      return parts.some((part) => {
        const m = part.trim().match(/^([^.]+)\.(eq|neq|is|ilike|like)\.(.+)$/);
        if (!m) return true;
        const [, col, op, raw] = m;
        const v = getColValue(row, col);
        if (op === 'is') return raw === 'null' ? v == null : String(v) === raw;
        if (op === 'eq') return String(v) === raw;
        if (op === 'neq') return String(v) !== raw;
        if (op === 'ilike') return likeMatch(v, raw, true);
        if (op === 'like') return likeMatch(v, raw, false);
        return true;
      });
    }
  }
}

export function createMockSupabaseClient() {
  seedDemoDeviceSessions();

  const tables = createInitialMockTables();
  const storageFiles = new Map<string, Blob | string>();
  const shouldStartAtWebLogin =
    typeof window !== 'undefined' &&
    (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') &&
    (window.location.pathname === '/' || window.location.pathname === '/portal-login');

  let currentSession: Session | null = shouldStartAtWebLogin ? null : createDemoSession();
  const authListeners = new Set<(event: string, session: Session | null) => void>();

  const notifyAuth = (event: string, session: Session | null) => {
    for (const cb of authListeners) {
      try {
        cb(event, session);
      } catch {
        // ignore listener errors
      }
    }
  };

  const getTable = (name: string): any[] => {
    if (!tables[name]) tables[name] = [];
    return tables[name];
  };

  const hydrateRow = (table: string, row: any) => {
    if (!row || typeof row !== 'object') return row;
    const out = { ...row };
    if (out.patient_id && !out.patient && !out.profiles) {
      const pat = getTable('profiles').find((p) => p.id === out.patient_id);
      if (pat) {
        out.patient = pat;
        out.profiles = pat;
      }
    }
    if (out.doctor_id && !out.doctor) {
      const doc = getTable('profiles').find((p) => p.id === out.doctor_id);
      if (doc) out.doctor = doc;
    }
    if (out.clinic_id && !out.clinic && !out.clinics) {
      const cl = getTable('clinics').find((c) => c.id === out.clinic_id);
      if (cl) {
        out.clinic = cl;
        out.clinics = cl;
      }
    }
    if (out.branch_id && !out.branch && !out.clinic_branches) {
      const br = getTable('clinic_branches').find((b) => b.id === out.branch_id);
      if (br) {
        out.branch = br;
        out.clinic_branches = br;
      }
    }
    if (table === 'reports' && out.scan_id && !out.scans) {
      out.scans = getTable('scans').find((s) => s.id === out.scan_id) || null;
    }
    if (table === 'scans' && !out.reports) {
      out.reports = getTable('reports').filter((r) => r.scan_id === out.id);
    }
    if (table === 'procedure_sessions' && out.booking_id && !out.procedure_bookings) {
      const booking = getTable('procedure_bookings').find((b) => b.id === out.booking_id);
      if (booking) {
        const proc = getTable('clinic_procedures').find((p) => p.id === booking.procedure_id) || null;
        const pat = getTable('profiles').find((p) => p.id === booking.patient_id) || null;
        const br = getTable('clinic_branches').find((b) => b.id === booking.branch_id) || null;
        out.procedure_bookings = {
          ...booking,
          clinic_procedures: proc,
          profiles: pat,
          clinic_branches: br,
        };
      }
    }
    if (out.procedure_id && !out.clinic_procedures) {
      out.clinic_procedures = getTable('clinic_procedures').find((p) => p.id === out.procedure_id) || null;
    }
    if (out.vendor_id && !out.vendors) {
      out.vendors = getTable('vendors').find((v) => v.id === out.vendor_id) || null;
    }
    if (out.invoice_id && !out.invoices) {
      out.invoices = getTable('invoices').find((inv) => inv.id === out.invoice_id) || null;
    }
    if (out.appointment_id && !out.appointments) {
      out.appointments = getTable('appointments').find((a) => a.id === out.appointment_id) || null;
    }
    if (out.course_id && !out.academy_courses) {
      out.academy_courses = getTable('academy_courses').find((c) => c.id === out.course_id) || null;
    }
    if (out.student_id && !out.academy_students) {
      out.academy_students = getTable('academy_students').find((s) => s.id === out.student_id) || null;
    }
    if (out.subject_id && !out.clinical_trial_subjects) {
      out.clinical_trial_subjects = getTable('clinical_trial_subjects').find((s) => s.id === out.subject_id) || null;
    }
    if (out.package_id && !out.treatment_packages) {
      out.treatment_packages = getTable('treatment_packages').find((p) => p.id === out.package_id) || null;
    }
    if (out.template_id && table === 'patient_consents' && !out.consent_templates) {
      out.consent_templates = getTable('consent_templates').find((t) => t.id === out.template_id) || null;
    }
    if (out.staff_id && !out.staff_members) {
      out.staff_members = getTable('staff_members').find((s) => s.id === out.staff_id) || null;
    }
    if (out.inventory_item_id && !out.inventory_items) {
      out.inventory_items = getTable('inventory_items').find((i) => i.id === out.inventory_item_id) || null;
    }
    if (out.expense_category_id && !out.expense_categories) {
      out.expense_categories = getTable('expense_categories').find((c) => c.id === out.expense_category_id) || null;
    }
    if (out.campaign_id && !out.marketing_campaigns) {
      out.marketing_campaigns = getTable('marketing_campaigns').find((c) => c.id === out.campaign_id) || null;
    }
    if (out.purchase_order_id && !out.purchase_orders) {
      out.purchase_orders = getTable('purchase_orders').find((po) => po.id === out.purchase_order_id) || null;
    }
    if (out.case_id && !out.clinical_trial_cases) {
      out.clinical_trial_cases = getTable('clinical_trial_cases').find((c) => c.id === out.case_id) || null;
    }
    return out;
  };

  const makeQueryBuilder = (tableName: string) => {
    const state: {
      op: 'select' | 'insert' | 'update' | 'upsert' | 'delete';
      payload: any;
      selectCols: string | null;
      countMode: string | null;
      headOnly: boolean;
      filters: FilterOp[];
      orders: Array<{ col: string; ascending: boolean }>;
      limitCount: number | null;
      rangeFrom: number | null;
      rangeTo: number | null;
      singleMode: 'none' | 'single' | 'maybeSingle';
    } = {
      op: 'select',
      payload: null,
      selectCols: '*',
      countMode: null,
      headOnly: false,
      filters: [],
      orders: [],
      limitCount: null,
      rangeFrom: null,
      rangeTo: null,
      singleMode: 'none',
    };

    const execute = async () => {
      const rows = getTable(tableName);

      // On consumer routes, return empty admin_users for the demo user so consumer ProtectedRoute works
      if (tableName === 'admin_users' && !isPortalPathname() && state.op === 'select') {
        const checkingSelf = state.filters.some((f) => f.type === 'eq' && f.col === 'user_id' && f.val === DEMO_USER_ID);
        if (checkingSelf) {
          return {
            data: state.singleMode === 'none' ? [] : null,
            error: null,
            count: 0,
            status: 200,
            statusText: 'OK',
          };
        }
      }

      if (state.op === 'insert') {
        const items = (Array.isArray(state.payload) ? state.payload : [state.payload]).map((item) => ({
          id: item?.id || crypto.randomUUID?.() || `mock-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          created_at: item?.created_at || new Date().toISOString(),
          updated_at: item?.updated_at || new Date().toISOString(),
          ...item,
        }));
        rows.push(...items);
        if (state.singleMode === 'single' || state.singleMode === 'maybeSingle') {
          return { data: items[0] ?? null, error: null, count: items.length, status: 201, statusText: 'Created' };
        }
        return { data: items, error: null, count: items.length, status: 201, statusText: 'Created' };
      }

      if (state.op === 'upsert') {
        const items = (Array.isArray(state.payload) ? state.payload : [state.payload]).map((item) => {
          const existingIdx = item?.id ? rows.findIndex((r) => r.id === item.id) : -1;
          const record = {
            id: item?.id || crypto.randomUUID?.() || `mock-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
            created_at: item?.created_at || new Date().toISOString(),
            updated_at: new Date().toISOString(),
            ...item,
          };
          if (existingIdx >= 0) {
            rows[existingIdx] = { ...rows[existingIdx], ...record };
            return rows[existingIdx];
          }
          rows.push(record);
          return record;
        });
        if (state.singleMode === 'single' || state.singleMode === 'maybeSingle') {
          return { data: items[0] ?? null, error: null, count: items.length, status: 200, statusText: 'OK' };
        }
        return { data: items, error: null, count: items.length, status: 200, statusText: 'OK' };
      }

      if (state.op === 'update') {
        const updated: any[] = [];
        for (let i = 0; i < rows.length; i++) {
          if (state.filters.every((f) => matchesFilter(rows[i], f))) {
            rows[i] = { ...rows[i], ...state.payload, updated_at: new Date().toISOString() };
            updated.push(rows[i]);
          }
        }
        if (state.singleMode === 'single' || state.singleMode === 'maybeSingle') {
          return { data: updated[0] ?? null, error: null, count: updated.length, status: 200, statusText: 'OK' };
        }
        return { data: updated, error: null, count: updated.length, status: 200, statusText: 'OK' };
      }

      if (state.op === 'delete') {
        const deleted: any[] = [];
        const remaining: any[] = [];
        for (const r of rows) {
          if (state.filters.every((f) => matchesFilter(r, f))) deleted.push(r);
          else remaining.push(r);
        }
        tables[tableName] = remaining;
        return { data: deleted, error: null, count: deleted.length, status: 200, statusText: 'OK' };
      }

      // SELECT
      let result = rows.filter((r) => state.filters.every((f) => matchesFilter(r, f))).map((r) => hydrateRow(tableName, r));
      for (const ord of state.orders) {
        result.sort((a, b) => {
          const av = getColValue(a, ord.col);
          const bv = getColValue(b, ord.col);
          if (av === bv) return 0;
          if (av == null) return 1;
          if (bv == null) return -1;
          const cmp = av < bv ? -1 : 1;
          return ord.ascending ? cmp : -cmp;
        });
      }

      const totalCount = result.length;

      if (state.rangeFrom != null && state.rangeTo != null) {
        result = result.slice(state.rangeFrom, state.rangeTo + 1);
      } else if (state.limitCount != null) {
        result = result.slice(0, state.limitCount);
      }

      if (state.headOnly) {
        return { data: null, error: null, count: totalCount, status: 200, statusText: 'OK' };
      }

      if (state.singleMode === 'single') {
        if (result.length === 0) {
          return {
            data: null,
            error: { code: 'PGRST116', message: 'The result contains 0 rows', details: '', hint: '' },
            count: 0,
            status: 406,
            statusText: 'Not Acceptable',
          };
        }
        return { data: result[0], error: null, count: totalCount, status: 200, statusText: 'OK' };
      }

      if (state.singleMode === 'maybeSingle') {
        return { data: result[0] ?? null, error: null, count: totalCount, status: 200, statusText: 'OK' };
      }

      return {
        data: result,
        error: null,
        count: state.countMode ? totalCount : null,
        status: 200,
        statusText: 'OK',
      };
    };

    const builder: any = {
      select(cols = '*', opts?: { count?: string; head?: boolean }) {
        state.selectCols = cols;
        if (opts?.count) state.countMode = opts.count;
        if (opts?.head) state.headOnly = true;
        return builder;
      },
      insert(values: any) {
        state.op = 'insert';
        state.payload = values;
        return builder;
      },
      update(values: any) {
        state.op = 'update';
        state.payload = values;
        return builder;
      },
      upsert(values: any) {
        state.op = 'upsert';
        state.payload = values;
        return builder;
      },
      delete() {
        state.op = 'delete';
        return builder;
      },
      eq(col: string, val: any) {
        state.filters.push({ type: 'eq', col, val });
        return builder;
      },
      neq(col: string, val: any) {
        state.filters.push({ type: 'neq', col, val });
        return builder;
      },
      gt(col: string, val: any) {
        state.filters.push({ type: 'gt', col, val });
        return builder;
      },
      gte(col: string, val: any) {
        state.filters.push({ type: 'gte', col, val });
        return builder;
      },
      lt(col: string, val: any) {
        state.filters.push({ type: 'lt', col, val });
        return builder;
      },
      lte(col: string, val: any) {
        state.filters.push({ type: 'lte', col, val });
        return builder;
      },
      like(col: string, val: string) {
        state.filters.push({ type: 'like', col, val });
        return builder;
      },
      ilike(col: string, val: string) {
        state.filters.push({ type: 'ilike', col, val });
        return builder;
      },
      is(col: string, val: any) {
        state.filters.push({ type: 'is', col, val });
        return builder;
      },
      in(col: string, val: any[]) {
        state.filters.push({ type: 'in', col, val: Array.isArray(val) ? val : [] });
        return builder;
      },
      contains(col: string, val: any) {
        state.filters.push({ type: 'contains', col, val });
        return builder;
      },
      containedBy() {
        return builder;
      },
      overlaps() {
        return builder;
      },
      textSearch() {
        return builder;
      },
      filter(col: string, op: string, val: any) {
        if (op === 'eq') state.filters.push({ type: 'eq', col, val });
        else if (op === 'neq') state.filters.push({ type: 'neq', col, val });
        else if (op === 'ilike') state.filters.push({ type: 'ilike', col, val: String(val) });
        return builder;
      },
      match(obj: Record<string, any>) {
        Object.entries(obj || {}).forEach(([col, val]) => state.filters.push({ type: 'eq', col, val }));
        return builder;
      },
      not(col: string, op: string, val: any) {
        state.filters.push({ type: 'not', col, op, val });
        return builder;
      },
      or(expr: string) {
        state.filters.push({ type: 'or', expr });
        return builder;
      },
      order(col: string, opts?: { ascending?: boolean }) {
        state.orders.push({ col, ascending: opts?.ascending !== false });
        return builder;
      },
      limit(count: number) {
        state.limitCount = count;
        return builder;
      },
      range(from: number, to: number) {
        state.rangeFrom = from;
        state.rangeTo = to;
        return builder;
      },
      single() {
        state.singleMode = 'single';
        return builder;
      },
      maybeSingle() {
        state.singleMode = 'maybeSingle';
        return builder;
      },
      returns() {
        return builder;
      },
      abortSignal() {
        return builder;
      },
      throwOnError() {
        return builder;
      },
      csv() {
        return Promise.resolve({ data: '', error: null });
      },
      then(onfulfilled?: (value: any) => any, onrejected?: (reason: any) => any) {
        return execute().then(onfulfilled, onrejected);
      },
      catch(onrejected?: (reason: any) => any) {
        return execute().catch(onrejected);
      },
      finally(onfinally?: () => void) {
        return execute().finally(onfinally);
      },
    };

    return builder;
  };

  const handleRpc = async (fnName: string, args: Record<string, any> = {}) => {
    const portalRoute = isPortalPathname();
    const clinics = getTable('clinics');
    const clinic = clinics[0];
    const branches = getTable('clinic_branches');
    const profiles = getTable('profiles');
    const appointments = getTable('appointments');
    const doctors = getTable('doctor_profiles');
    const staff = getTable('branch_staff');
    const invoices = getTable('invoices');

    switch (fnName) {
      case 'is_admin':
      case 'is_super_admin':
      case 'is_doctor':
      case 'is_staff':
      case 'is_gp':
      case 'is_developer':
        return { data: portalRoute, error: null };
      case 'get_admin_role':
        return { data: portalRoute ? 'super_admin' : null, error: null };
      case 'get_staff_role':
        return { data: portalRoute ? 'branch_admin' : null, error: null };
      case 'is_clinic_member':
      case 'tenant_login_allowed':
        return { data: true, error: null };
      case 'current_user_clinic_id':
        return { data: DEMO_CLINIC_ID, error: null };

      case 'get_clinic_bootstrap':
        return {
          data: {
            clinic,
            licenseTier: getTable('license_tiers')[0] || null,
            clinicAdmins: getTable('clinic_admins'),
            clinicDoctors: doctors.map((d) => {
              const p = profiles.find((pr) => pr.id === d.user_id);
              return {
                ...d,
                is_clinic_owner: d.user_id === DEMO_USER_ID,
                full_name: p?.full_name || 'Dr. Alex Morgan',
                email: p?.email || 'demo@sandbox.local',
                phone: p?.phone || d.phone,
                avatar_url: p?.avatar_url || null,
              };
            }),
            isClinicOwner: true,
            isClinicAdmin: true,
          },
          error: null,
        };

      case 'get_clinic_action_permissions':
        return {
          data: {
            billing_view: true,
            billing_create: true,
            billing_edit: true,
            billing_delete: true,
            expense_create: true,
          },
          error: null,
        };

      case 'get_calendar_providers':
        return {
          data: doctors.map((d) => {
            const p = profiles.find((pr) => pr.id === d.user_id);
            return {
              id: d.user_id,
              doctor_profile_id: d.id,
              full_name: p?.full_name || 'Dr. Alex Morgan',
              avatar_url: p?.avatar_url || null,
              specialization: d.specialization,
            };
          }),
          error: null,
        };

      case 'get_calendar_branch_staff':
        return {
          data: staff.map((s) => ({
            id: s.id,
            user_id: s.user_id,
            full_name: s.full_name,
            staff_role: s.staff_role,
            branch_id: s.branch_id,
          })),
          error: null,
        };

      case 'get_calendar_appointments':
        return {
          data: appointments.map((apt) => {
            const pat = profiles.find((p) => p.id === apt.patient_id);
            const doc = profiles.find((p) => p.id === apt.doctor_id);
            const br = branches.find((b) => b.id === apt.branch_id);
            return {
              ...apt,
              patient: pat
                ? {
                    id: pat.id,
                    full_name: pat.full_name,
                    phone: pat.phone,
                    email: pat.email,
                    clinic_patient_id: pat.clinic_patient_id,
                    patient_code: pat.patient_code,
                    previous_visits: 2,
                  }
                : null,
              doctor: doc ? { id: doc.id, full_name: doc.full_name } : null,
              branch: br ? { id: br.id, branch_name: br.branch_name, branch_code: br.branch_code } : null,
              services: [
                {
                  service_name: apt.appointment_type === 'procedure' ? 'Glycolic Chemical Peel' : 'Dermatology Consultation',
                  service_category: apt.appointment_type === 'procedure' ? 'Aesthetics' : 'Consultation',
                  price: apt.appointment_type === 'procedure' ? 3500 : 1200,
                },
              ],
            };
          }),
          error: null,
        };

      case 'get_clinic_day_activities':
        return {
          data: {
            appointments: appointments.map((apt) => {
              const pat = profiles.find((p) => p.id === apt.patient_id);
              const doc = profiles.find((p) => p.id === apt.doctor_id);
              const inv = invoices.find((i) => i.appointment_id === apt.id);
              return {
                ...apt,
                patient_name: pat?.full_name || 'Demo Patient',
                patient_code: pat?.patient_code || null,
                clinic_patient_id: pat?.clinic_patient_id || null,
                doctor_name: doc?.full_name || 'Dr. Alex Morgan',
                invoice_id: inv?.id || null,
                payment_status: inv?.payment_status || null,
              };
            }),
            procedure_sessions: [],
            scan_sessions: [],
          },
          error: null,
        };

      case 'get_calendar_day_enrichment':
        return { data: [], error: null };

      case 'get_clinic_patient_registry_page': {
        const search = String(args?.p_search || '').trim().toLowerCase();
        const limit = Number(args?.p_limit ?? 25);
        const offset = Number(args?.p_offset ?? 0);
        const rels = getTable('clinic_patient_relationships');
        const allRows = rels
          .map((rel) => {
            const p = DEMO_PATIENTS.find((pt) => pt.id === rel.patient_id);
            if (!p) return null;
            return {
              ...rel,
              ...p,
              id: rel.id,
              patient_id: p.id,
              profile_clinic_patient_id: p.clinic_patient_id,
              registered_by_doctor_name: 'Dr. Alex Morgan',
            };
          })
          .filter(Boolean) as any[];
        const filtered = search
          ? allRows.filter(
              (r) =>
                r.full_name.toLowerCase().includes(search) ||
                (r.phone || '').toLowerCase().includes(search) ||
                (r.clinic_patient_id || '').toLowerCase().includes(search)
            )
          : allRows;
        return {
          data: { total: filtered.length, rows: filtered.slice(offset, offset + limit) },
          error: null,
        };
      }

      case 'get_clinic_patient_registry_stats':
        return {
          data: {
            total: DEMO_PATIENTS.length,
            new_this_month: 2,
            consented: DEMO_PATIENTS.length,
            with_address: DEMO_PATIENTS.length,
            with_docs: 3,
            temporary: 0,
          },
          error: null,
        };

      case 'search_clinic_patients': {
        const q = String(args?.p_query || '').trim().toLowerCase();
        const limit = Number(args?.p_limit ?? 50);
        const matches = DEMO_PATIENTS.filter(
          (p) =>
            !q ||
            p.full_name.toLowerCase().includes(q) ||
            p.phone.includes(q) ||
            p.clinic_patient_id.toLowerCase().includes(q)
        ).slice(0, limit);
        return { data: matches, error: null };
      }

      case 'get_clinic_doctor_patients_page': {
        const rels = getTable('clinic_patient_relationships');
        const rows = DEMO_PATIENTS.map((p, idx) => ({
          id: rels[idx]?.id || `rel-${p.id}`,
          clinic_patient_id: p.clinic_patient_id,
          patient_code: p.patient_code,
          consent_given: true,
          created_at: rels[idx]?.created_at || new Date().toISOString(),
          sessionsCount: 2,
          patient: {
            id: p.id,
            full_name: p.full_name,
            email: p.email,
            phone: p.phone,
            birth_date: p.birth_date,
            gender: p.gender,
            medical_conditions: p.medical_conditions,
            allergies: p.allergies,
          },
        }));
        return {
          data: {
            total: rows.length,
            all_count: rows.length,
            active_count: rows.length,
            rows,
          },
          error: null,
        };
      }

      case 'get_clinic_segment_customers':
        return { data: DEMO_PATIENTS, error: null };

      case 'get_platform_analytics':
        return {
          data: {
            stats: {
              totalUsers: 142,
              totalDoctors: 14,
              totalClinics: 6,
              totalScans: 486,
              totalAppointments: 312,
              totalRevenue: 485000,
              activeSubscriptions: 18,
              totalPatients: 118,
            },
            breakdown: [
              { name: 'Skin Analysis', value: 210 },
              { name: 'Hair Analysis', value: 124 },
              { name: 'Facial Scan', value: 98 },
              { name: 'Medicine / Cosmetic', value: 54 },
            ],
            userGrowth: [
              { month: '2026-07', new: 18 },
              { month: '2026-08', new: 24 },
              { month: '2026-09', new: 29 },
              { month: '2026-10', new: 34 },
              { month: '2026-11', new: 37 },
            ],
            topDoctors: [
              { name: 'Dr. Alex Morgan', patients: 64 },
              { name: 'Dr. Maya Patel', patients: 48 },
            ],
            recentActivity: [
              {
                id: 'act-1',
                type: 'appointment',
                created_at: todayAt(10, 0),
                user_name: 'Aarav Verma',
              },
              {
                id: 'act-2',
                type: 'scan',
                created_at: daysAgo(1),
                user_name: 'Priya Nair',
              },
            ],
          },
          error: null,
        };

      case 'get_clinic_metrics':
        return {
          data: {
            clinicId: args?.p_clinic_id || DEMO_CLINIC_ID,
            branchId: args?.p_branch_id || null,
            patients: DEMO_PATIENTS.length,
            appointmentsToday: appointments.length,
            appointments30d: 84,
            openInvoices: 2,
            outstandingAmount: 9300,
            revenue30d: 186500,
            activeBranches: branches.length,
            activeStaff: staff.length,
            lowStockItems: 1,
            expiringBatches: 0,
            refreshedAt: new Date().toISOString(),
          },
          error: null,
        };

      case 'get_doctor_metrics':
        return {
          data: {
            doctorId: args?.p_doctor_id || DEMO_USER_ID,
            clinicId: DEMO_CLINIC_ID,
            activePatients: DEMO_PATIENTS.length,
            sessions30d: 42,
            activeSessions: 3,
            appointmentsToday: appointments.length,
            appointments30d: 58,
            pendingApprovals: 2,
            revenue30d: 112000,
            refreshedAt: new Date().toISOString(),
          },
          error: null,
        };

      case 'get_admin_user_stats':
        return {
          data: { total: profiles.length, doctors: doctors.length, patients: DEMO_PATIENTS.length, staff: staff.length },
          error: null,
        };

      case 'get_deployment_kpis':
        return { data: { clinics: 6, active_clinics: 6, onboarding: 1 }, error: null };

      case 'list_clinic_practitioners':
        return {
          data: [
            {
              user_id: DEMO_USER_ID,
              full_name: 'Dr. Alex Morgan',
              email: 'demo@sandbox.local',
              role: 'doctor',
              specialization: 'Dermatology',
              license_number: 'MCI-DEMO-1001',
              has_pin: true,
            },
            {
              user_id: DEMO_DOCTOR_2_USER_ID,
              full_name: 'Dr. Maya Patel',
              email: 'maya.patel@example.com',
              role: 'doctor',
              specialization: 'Trichology',
              license_number: 'MCI-DEMO-1002',
              has_pin: true,
            },
          ],
          error: null,
        };

      case 'verify_practitioner_pin':
      case 'set_practitioner_pin':
      case 'change_practitioner_pin':
      case 'reset_practitioner_pin_with_otp':
        return { data: { ok: true }, error: null };

      case 'get_task_board_members':
        return {
          data: staff.map((s) => ({ id: s.id, user_id: s.user_id, full_name: s.full_name, staff_role: s.staff_role })),
          error: null,
        };

      case 'get_my_attendance_context':
        return {
          data: [
            {
              clinic_id: DEMO_CLINIC_ID,
              clinic_name: clinic?.clinic_name,
              branch_id: DEMO_BRANCH_ID,
              branch_name: branches[0]?.branch_name || 'Main Flagship Branch',
              mode: 'app',
              radius_m: 150,
              require_location: false,
              today: { clock_in: null, clock_out: null },
            },
          ],
          error: null,
        };

      case 'next_invoice_number':
        return { data: `INV-2026-0${104 + invoices.length}`, error: null };

      case 'get_low_stock_count':
        return { data: 1, error: null };

      case 'patient_segment_counts':
        return { data: { total: DEMO_PATIENTS.length, vip: 2, new: 1, inactive: 0 }, error: null };

      case 'get_clinic_invoice_print_settings':
        return {
          data: {
            show_logo: true,
            show_gst: true,
            footer_text: 'Thank you for visiting Aurora Skin & Wellness Clinic.',
            paper_size: 'A4',
          },
          error: null,
        };

      case 'get_pharmacy_billing_config':
        return {
          data: { separate_gstin: false, default_gst_rate: 12, auto_deduct_stock: true },
          error: null,
        };

      case 'get_clinic_report_auto_send':
        return {
          data: { enabled: true, channel: 'whatsapp', delay_minutes: 15 },
          error: null,
        };

      case 'get_clinic_storage_overview':
        return {
          data: { used_mb: 128, quota_mb: 5120, file_count: 42 },
          error: null,
        };

      case 'get_clinic_onboarding_counts':
        return {
          data: [
            { item_id: 'branches', row_count: branches.length, global_count: 1 },
            { item_id: 'doctors', row_count: doctors.length, global_count: 1 },
            { item_id: 'staff', row_count: staff.length, global_count: 1 },
            { item_id: 'procedures', row_count: getTable('clinic_procedures').length, global_count: 4 },
            { item_id: 'inventory', row_count: getTable('inventory_items').length, global_count: 3 },
            { item_id: 'patients', row_count: DEMO_PATIENTS.length, global_count: 5 },
          ],
          error: null,
        };

      case 'get_embedding_coverage':
        return {
          data: [
            { table_name: 'clinic_procedures', total_rows: 4, indexed_rows: 4, missing_rows: 0, last_indexed_at: new Date().toISOString() },
            { table_name: 'medications', total_rows: 2, indexed_rows: 2, missing_rows: 0, last_indexed_at: new Date().toISOString() },
            { table_name: 'education_content', total_rows: 2, indexed_rows: 2, missing_rows: 0, last_indexed_at: new Date().toISOString() },
          ],
          error: null,
        };

      case 'get_today_attendance_qr':
        return {
          data: {
            token: 'SANDBOX-QR-TODAY',
            qr_data: 'SANDBOX-QR-TODAY',
            branch_id: DEMO_BRANCH_ID,
            expires_at: new Date(Date.now() + 86400_000).toISOString(),
          },
          error: null,
        };

      case 'patient_documents_ocr_page':
        return {
          data: { rows: getTable('patient_documents'), total: getTable('patient_documents').length },
          error: null,
        };

      case 'patient_ocr_overview':
        return { data: { total_documents: 4, completed: 3, pending: 1, failed: 0 }, error: null };

      case 'list_clinic_care':
        return {
          data: { items: getTable('procedure_care_messages'), total: getTable('procedure_care_messages').length },
          error: null,
        };

      case 'search_prescribable_medications':
        return {
          data: getTable('drug_master').map((d, i) => ({
            id: d.id,
            brand_name: d.brand_name || d.name || `Medication #${i + 1}`,
            generic_name: d.generic_name || 'Niacinamide / Adapalene',
            current_stock: 25 + i * 10,
            default_dosage: '1 application',
            default_frequency: 'Once daily',
            default_duration: '4 weeks',
            default_instructions: 'Apply as directed',
            default_timing: 'After meals / Night',
            dosage_form: 'Gel / Tablet',
          })),
          error: null,
        };

      case 'get_pharmacy_entity_status':
        return { data: { enabled: true, entity_name: 'Aurora Pharmacy', gstin: '27AAAAA0000A1Z5' }, error: null };

      case 'patient_cleanup_status':
        return { data: { status: 'idle', processed: 0, total: 0 }, error: null };

      case 'package_visit_extra_due':
        return { data: 0, error: null };

      case 'get_historical_reconcile_summary':
        return {
          data: {
            undated_notes: 0,
            historical_notes: 0,
            archived_total: 0,
            archived_restorable: 0,
            deleted_appointments_restorable: 0,
          },
          error: null,
        };

      case 'list_historical_undated_notes':
        return { data: [], error: null };

      case 'set_historical_note_dates':
        return { data: Array.isArray(args?.p_items) ? args.p_items.length : 0, error: null };

      case 'queue_historical_reconcile':
        return { data: { ok: true, success: true }, error: null };

      case 'find_duplicate_patients':
      case 'check_practice_patient_duplicate':
      case 'get_analytics_refresh_status':
      case 'refresh_analytics_views':
      case 'admin_slow_queries':
        return { data: [], error: null };

      default:
        return { data: { ok: true, success: true }, error: null };
    }
  };

  const handleEdgeFunction = async (fnName: string, options?: any) => {
    const body = options?.body || {};
    switch (fnName) {
      case 'clinic-whatsapp-bot': {
        const action = body?.action;
        if (action === 'inquiries') {
          return {
            data: {
              total: 1,
              inquiries: [
                {
                  id: 'inq-demo-1',
                  phone: '+91 90000 00011',
                  status: 'bot',
                  patient_name: 'Aarav Verma',
                  last_message: 'Hi, I would like to confirm my follow-up appointment.',
                  last_inbound_at: new Date().toISOString(),
                  treatment_key: 'consultation',
                  stage: 'booking',
                  inquiry: 'Follow-up booking',
                },
              ],
            },
            error: null,
          };
        }
        if (action === 'get_receptionist') {
          return {
            data: {
              receptionist: {},
              doctors: [
                { id: DEMO_USER_ID, roster_id: 'roster-1', name: 'Dr. Alex Morgan', email: 'demo@sandbox.local' },
              ],
            },
            error: null,
          };
        }
        if (action === 'receptionist') {
          return {
            data: {
              receptionist: body?.receptionist || {
                reply_length: 'short',
                use_emojis: true,
                show_welcome_menu: true,
                slot_mode: 'show_slots',
                max_slots_shown: 4,
                allowed_doctor_ids: [],
                links: {},
              },
            },
            error: null,
          };
        }
        return {
          data: { success: true, ok: true, inquiries: [], total: 0, conversations: [], messages: [] },
          error: null,
        };
      }
      case 'github-env-sync':
        return { data: { configured: false, runs: [], pullRequest: null }, error: null };
      case 'api-key-health':
        return { data: { status: 'sandbox', keys: [] }, error: null };
      case 'ai-model-health-check':
        return { data: { ok: true, models: [] }, error: null };
      case 'ask-medikno':
      case 'consumer-medikno-assistant':
      case 'medikno-assistant':
      case 'user-guide-assistant':
      case 'support-chat':
      case 'diet-coach':
        return {
          data: {
            reply: 'This is a simulated offline sandbox response. No live AI backend is connected.',
            message: 'This is a simulated offline sandbox response. No live AI backend is connected.',
          },
          error: null,
        };
      case 'check-subscription':
        return { data: { subscribed: true, plan: 'Pro Health', status: 'active' }, error: null };
      default:
        return { data: { success: true, ok: true, sandbox: true }, error: null };
    }
  };

  const client: any = {
    supabaseUrl: SANDBOX_URL,
    supabaseKey: SANDBOX_KEY,

    from(tableName: string) {
      return makeQueryBuilder(tableName);
    },

    rpc(fnName: string, args?: Record<string, any>) {
      return handleRpc(fnName, args);
    },

    functions: {
      invoke: handleEdgeFunction,
    },

    storage: {
      from(bucket: string) {
        return {
          async upload(path: string, fileBody: any) {
            storageFiles.set(`${bucket}/${path}`, fileBody);
            return { data: { path, id: path, fullPath: `${bucket}/${path}` }, error: null };
          },
          async update(path: string, fileBody: any) {
            storageFiles.set(`${bucket}/${path}`, fileBody);
            return { data: { path, id: path, fullPath: `${bucket}/${path}` }, error: null };
          },
          getPublicUrl(path: string) {
            return { data: { publicUrl: path.startsWith('/') ? path : '/placeholder.svg' } };
          },
          async createSignedUrl(path: string) {
            return { data: { signedUrl: path.startsWith('/') ? path : '/placeholder.svg' }, error: null };
          },
          async createSignedUrls(paths: string[]) {
            return {
              data: (paths || []).map((p) => ({ path: p, signedUrl: '/placeholder.svg', error: null })),
              error: null,
            };
          },
          async download(path: string) {
            const stored = storageFiles.get(`${bucket}/${path}`);
            const blob = stored instanceof Blob ? stored : new Blob(['Sandbox mock file'], { type: 'text/plain' });
            return { data: blob, error: null };
          },
          async list() {
            return { data: [], error: null };
          },
          async remove() {
            return { data: [], error: null };
          },
        };
      },
    },

    auth: {
      async getSession() {
        return { data: { session: currentSession }, error: null };
      },
      async getUser() {
        return { data: { user: currentSession?.user ?? null }, error: null };
      },
      async refreshSession() {
        if (!currentSession) currentSession = createDemoSession();
        return { data: { session: currentSession, user: currentSession.user }, error: null };
      },
      async setSession() {
        currentSession = createDemoSession();
        notifyAuth('SIGNED_IN', currentSession);
        return { data: { session: currentSession, user: currentSession.user }, error: null };
      },
      async signInWithPassword() {
        currentSession = createDemoSession();
        notifyAuth('SIGNED_IN', currentSession);
        return { data: { user: currentSession.user, session: currentSession }, error: null };
      },
      async signInWithOtp() {
        return { data: { user: null, session: null, messageId: 'sandbox-otp' }, error: null };
      },
      async verifyOtp() {
        currentSession = createDemoSession();
        notifyAuth('SIGNED_IN', currentSession);
        return { data: { user: currentSession.user, session: currentSession }, error: null };
      },
      async signInWithOAuth() {
        currentSession = createDemoSession();
        notifyAuth('SIGNED_IN', currentSession);
        return { data: { provider: 'google', url: window.location.origin }, error: null };
      },
      async signUp() {
        currentSession = createDemoSession();
        notifyAuth('SIGNED_IN', currentSession);
        return { data: { user: currentSession.user, session: currentSession }, error: null };
      },
      async signOut() {
        currentSession = null;
        notifyAuth('SIGNED_OUT', null);
        return { error: null };
      },
      async updateUser(attrs: any) {
        if (currentSession) {
          currentSession = {
            ...currentSession,
            user: {
              ...currentSession.user,
              user_metadata: {
                ...currentSession.user.user_metadata,
                ...(attrs?.data || {}),
              },
            },
          };
        }
        return { data: { user: currentSession?.user ?? null }, error: null };
      },
      async resetPasswordForEmail() {
        return { data: {}, error: null };
      },
      async exchangeCodeForSession() {
        currentSession = createDemoSession();
        notifyAuth('SIGNED_IN', currentSession);
        return { data: { session: currentSession, user: currentSession.user }, error: null };
      },
      onAuthStateChange(callback: (event: string, session: Session | null) => void) {
        authListeners.add(callback);
        queueMicrotask(() => {
          if (authListeners.has(callback)) {
            callback('INITIAL_SESSION', currentSession);
          }
        });
        return {
          data: {
            subscription: {
              id: `sub-${Math.random().toString(36).slice(2)}`,
              callback,
              unsubscribe: () => {
                authListeners.delete(callback);
              },
            },
          },
        };
      },
      startAutoRefresh() {},
      stopAutoRefresh() {},
      mfa: {
        listFactors: async () => ({ data: { totp: [], phone: [], all: [] }, error: null }),
        getAuthenticatorAssuranceLevel: async () => ({
          data: { currentLevel: 'aal1', nextLevel: 'aal1', currentAuthenticationMethods: [] },
          error: null,
        }),
      },
    },

    channel(_name: string) {
      const ch: any = {
        on() {
          return ch;
        },
        subscribe(cb?: (status: string) => void) {
          if (cb) queueMicrotask(() => cb('SUBSCRIBED'));
          return ch;
        },
        unsubscribe: async () => 'ok',
        send: async () => 'ok',
        track: async () => 'ok',
        untrack: async () => 'ok',
      };
      return ch;
    },
    removeChannel: async () => 'ok',
    removeAllChannels: async () => [],
    getChannels: () => [],
  };

  return client;
}
