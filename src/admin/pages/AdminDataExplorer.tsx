/**
 * Data Explorer (super admin)
 *
 * Read-only browser for any table in the platform database. Masters, clinics,
 * patients and uploaded documents sit side by side in one grouped picker, so a
 * platform admin can verify what actually landed in the database without
 * opening the SQL editor.
 */
import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Database, Loader2, RefreshCw, Search, Table2 } from 'lucide-react';

interface TableEntry {
  table: string;
  label: string;
}

const TABLE_GROUPS: { group: string; tables: TableEntry[] }[] = [
  {
    group: 'Clinics & network',
    tables: [
      { table: 'clinics', label: 'Clinics' },
      { table: 'clinic_branches', label: 'Branches' },
      { table: 'clinic_admins', label: 'Clinic admins' },
      { table: 'clinic_subscriptions', label: 'Subscriptions' },
      { table: 'clinic_entitlements', label: 'Entitlements' },
      { table: 'clinic_integrations', label: 'Integrations' },
      { table: 'clinic_settings_audit', label: 'Settings audit' },
      { table: 'departments', label: 'Departments' },
      { table: 'branch_staff', label: 'Branch staff' },
    ],
  },
  {
    group: 'People',
    tables: [
      { table: 'profiles', label: 'Profiles (patients & users)' },
      { table: 'clinic_patient_relationships', label: 'Patient ↔ clinic links' },
      { table: 'doctor_profiles', label: 'Doctors' },
      { table: 'doctor_patient_relationships', label: 'Doctor ↔ patient links' },
      { table: 'admin_users', label: 'Platform admins' },
      { table: 'staff_profiles', label: 'Staff profiles' },
    ],
  },
  {
    group: 'Clinical records',
    tables: [
      { table: 'appointments', label: 'Appointments' },
      { table: 'consultation_notes', label: 'Consultation notes' },
      { table: 'derma_case_sheets', label: 'Derma case sheets' },
      { table: 'prescriptions', label: 'Prescriptions' },
      { table: 'lab_orders', label: 'Lab orders' },
      { table: 'analysis_results', label: 'AI analysis results' },
    ],
  },
  {
    group: 'Documents & uploads',
    tables: [
      { table: 'patient_documents', label: 'Patient documents & scans' },
      { table: 'clinic_document_templates', label: 'Clinic document templates' },
      { table: 'consent_templates', label: 'Consent templates' },
      { table: 'prescription_templates', label: 'Prescription templates' },
      { table: 'historical_import_jobs', label: 'Historical import jobs' },
    ],
  },
  {
    group: 'Clinic masters',
    tables: [
      { table: 'clinic_procedures', label: 'Procedures' },
      { table: 'treatment_packages', label: 'Treatment packages' },
      { table: 'appointment_types', label: 'Appointment types' },
      { table: 'appointment_templates', label: 'Appointment templates' },
      { table: 'clinic_tax_rates', label: 'Tax rates' },
      { table: 'expense_categories', label: 'Expense categories' },
      { table: 'financial_accounts', label: 'Financial accounts' },
      { table: 'commission_rules', label: 'Commission rules' },
      { table: 'lab_test_catalog', label: 'Lab test catalogue' },
      { table: 'clinic_role_access', label: 'Role access' },
      { table: 'lookup_values', label: 'Lookup values' },
    ],
  },
  {
    group: 'Global masters',
    tables: [
      { table: 'drug_master', label: 'Drug master' },
      { table: 'drug_brands', label: 'Drug brands' },
      { table: 'drug_categories', label: 'Drug categories' },
      { table: 'diseases', label: 'Diseases / ICD' },
      { table: 'appointment_statuses', label: 'Appointment statuses' },
      { table: 'brands', label: 'Brands' },
      { table: 'diagnosis_treatment_protocols', label: 'Treatment protocols' },
      { table: 'ai_prompts', label: 'AI prompts' },
    ],
  },
  {
    group: 'Billing & inventory',
    tables: [
      { table: 'invoices', label: 'Invoices' },
      { table: 'payments', label: 'Payments' },
      { table: 'inventory_items', label: 'Inventory items' },
      { table: 'purchase_orders', label: 'Purchase orders' },
      { table: 'goods_received_notes', label: 'Goods received notes' },
    ],
  },
];

const ALL_TABLES = TABLE_GROUPS.flatMap((g) => g.tables);
const HIDE_KEYS = new Set(['search_vector', 'embedding']);
const PAGE_SIZES = ['50', '100', '250', '500'];

const cellText = (value: any): string => {
  if (value === null || value === undefined) return '';
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
};

export default function AdminDataExplorer() {
  const [tableName, setTableName] = useState('clinics');
  const [customTable, setCustomTable] = useState('');
  const [rowSearch, setRowSearch] = useState('');
  const [tableSearch, setTableSearch] = useState('');
  const [limit, setLimit] = useState('100');

  const groups = useMemo(() => {
    const q = tableSearch.trim().toLowerCase();
    if (!q) return TABLE_GROUPS;
    return TABLE_GROUPS.map((g) => ({
      ...g,
      tables: g.tables.filter(
        (t) => t.label.toLowerCase().includes(q) || t.table.toLowerCase().includes(q),
      ),
    })).filter((g) => g.tables.length > 0);
  }, [tableSearch]);

  const { data, isFetching, error, refetch } = useQuery({
    queryKey: ['admin-data-explorer', tableName, limit],
    queryFn: async () => {
      const client = supabase.from(tableName as any) as any;
      const attempt = async (orderColumn?: string) => {
        let q = client.select('*').limit(Number(limit));
        if (orderColumn) q = q.order(orderColumn, { ascending: false });
        return await q;
      };
      let res = await attempt('created_at');
      if (res.error) res = await attempt();
      if (res.error) throw new Error(res.error.message);
      return (res.data ?? []) as Record<string, any>[];
    },
  });

  const rows = data ?? [];

  const columns = useMemo(() => {
    const keys: string[] = [];
    rows.slice(0, 30).forEach((row) => {
      Object.keys(row).forEach((k) => {
        if (!HIDE_KEYS.has(k) && !keys.includes(k)) keys.push(k);
      });
    });
    // Keep the most identifying columns first.
    const preferred = ['name', 'full_name', 'title', 'label', 'document_name', 'code', 'clinic_id'];
    return [
      ...preferred.filter((k) => keys.includes(k)),
      ...keys.filter((k) => !preferred.includes(k)),
    ];
  }, [rows]);

  const filteredRows = useMemo(() => {
    const q = rowSearch.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((row) =>
      Object.entries(row).some(([k, v]) => !HIDE_KEYS.has(k) && cellText(v).toLowerCase().includes(q)),
    );
  }, [rows, rowSearch]);

  const activeLabel = ALL_TABLES.find((t) => t.table === tableName)?.label ?? tableName;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="sr-only">Data Explorer</h1>
          <p className="text-body-sm text-muted-foreground">
            Read-only view of every table — masters, clinics, patients and uploaded documents side by side.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isFetching}>
          {isFetching ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-2 h-4 w-4" />}
          Refresh
        </Button>
      </div>

      <div className="grid gap-4 lg:grid-cols-[280px_1fr]">
        <Card className="card-minimal">
          <CardHeader className="pb-3">
            <CardTitle className="text-body-sm">Tables</CardTitle>
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                value={tableSearch}
                onChange={(e) => setTableSearch(e.target.value)}
                placeholder="Find a table…"
                className="h-9 pl-8"
              />
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <ScrollArea className="h-[420px] pr-2">
              <div className="space-y-4">
                {groups.map((g) => (
                  <div key={g.group} className="space-y-1">
                    <p className="text-body-xs uppercase tracking-[0.15em] text-muted-foreground">{g.group}</p>
                    {g.tables.map((t) => (
                      <button
                        key={t.table}
                        onClick={() => setTableName(t.table)}
                        className={`w-full rounded-md px-2 py-1.5 text-left text-body-sm transition-colors ${
                          tableName === t.table
                            ? 'bg-primary text-primary-foreground'
                            : 'hover:bg-muted text-foreground'
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                ))}
                {groups.length === 0 && (
                  <p className="text-body-xs text-muted-foreground">No table matches that search.</p>
                )}
              </div>
            </ScrollArea>

            <div className="space-y-2 border-t border-border pt-3">
              <p className="text-body-xs text-muted-foreground">Open any other table by name</p>
              <div className="flex gap-2">
                <Input
                  value={customTable}
                  onChange={(e) => setCustomTable(e.target.value)}
                  placeholder="table_name"
                  className="h-9"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && customTable.trim()) setTableName(customTable.trim());
                  }}
                />
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => customTable.trim() && setTableName(customTable.trim())}
                >
                  Open
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="card-minimal">
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <CardTitle className="flex items-center gap-2 text-body-md">
                <Table2 className="h-4 w-4 text-primary" />
                {activeLabel}
                <Badge variant="secondary" className="font-mono text-body-xs">{tableName}</Badge>
              </CardTitle>
              <div className="flex items-center gap-2">
                <div className="relative">
                  <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    value={rowSearch}
                    onChange={(e) => setRowSearch(e.target.value)}
                    placeholder="Search rows…"
                    className="h-9 w-56 pl-8"
                  />
                </div>
                <Select value={limit} onValueChange={setLimit}>
                  <SelectTrigger className="h-9 w-24"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {PAGE_SIZES.map((s) => (
                      <SelectItem key={s} value={s}>{s} rows</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <p className="text-body-xs text-muted-foreground">
              {isFetching
                ? 'Loading…'
                : `${filteredRows.length} of ${rows.length} loaded row(s) · newest first`}
            </p>
          </CardHeader>
          <CardContent>
            {error ? (
              <div className="rounded-md border border-destructive/40 bg-destructive/5 p-4 text-body-sm text-destructive">
                {(error as Error).message}
              </div>
            ) : rows.length === 0 && !isFetching ? (
              <p className="py-10 text-center text-body-sm text-muted-foreground">
                No rows visible in this table.
              </p>
            ) : (
              <ScrollArea className="h-[520px] w-full">
                <div className="min-w-full">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        {columns.map((c) => (
                          <TableHead key={c} className="whitespace-nowrap text-body-xs">{c}</TableHead>
                        ))}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredRows.map((row, i) => (
                        <TableRow key={row.id ?? i}>
                          {columns.map((c) => {
                            const text = cellText(row[c]);
                            return (
                              <TableCell key={c} className="max-w-[280px] align-top text-body-xs">
                                <span className="line-clamp-3 break-words" title={text}>
                                  {text || <span className="text-muted-foreground">—</span>}
                                </span>
                              </TableCell>
                            );
                          })}
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </ScrollArea>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
