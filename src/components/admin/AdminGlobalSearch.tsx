import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Search, Building2, Users, Stethoscope, LayoutDashboard } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import { supabase } from '@/integrations/supabase/client';

const PAGES: { label: string; path: string }[] = [
  { label: 'Deployment Dashboard', path: '/admin/deployment' },
  { label: 'Clinic Management', path: '/admin/clinics' },
  { label: 'Clinic Onboarding Checklist', path: '/admin/clinic-onboarding-checklist' },
  { label: 'Clinic Documents', path: '/admin/clinic-documents' },
  { label: 'Tenant Operations (View as clinic)', path: '/admin/tenant-ops' },
  { label: 'Subscriptions & Usage', path: '/admin/subscriptions' },
  { label: 'Platform Health', path: '/admin/platform-health' },
  { label: 'API Key Health', path: '/admin/api-key-health' },
  { label: 'Compliance & Security', path: '/admin/compliance' },
  { label: 'User Management', path: '/admin/users' },
  { label: 'Doctor Management', path: '/admin/doctors' },
  { label: 'GP Applications', path: '/admin/gps' },
  { label: 'Staff Management', path: '/admin/staff' },
  { label: 'Support Tickets', path: '/admin/support-tickets' },
  { label: 'Audit Logs', path: '/admin/audit-logs' },
  { label: 'Report Studio', path: '/admin/report-studio' },
  { label: 'Message Templates', path: '/admin/message-templates' },
  { label: 'Drug Master', path: '/admin/drug-master' },
  { label: 'ICD-10 Codes', path: '/admin/icd-codes' },
  { label: 'HSN Codes', path: '/admin/hsn-codes' },
  { label: 'GST Rates', path: '/admin/gst-rates' },
];

/**
 * Cmd/Ctrl+K global search across clinics, users, doctors and admin pages.
 */
export const AdminGlobalSearch = () => {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [term, setTerm] = useState('');
  const [debounced, setDebounced] = useState('');

  useEffect(() => {
    const id = window.setTimeout(() => setDebounced(term), 250);
    return () => window.clearTimeout(id);
  }, [term]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === 'k' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const { data } = useQuery({
    queryKey: ['admin-global-search', debounced],
    enabled: open && debounced.trim().length >= 2,
    queryFn: async () => {
      const q = debounced.trim();
      const [clinicRes, profileRes, doctorRes] = await Promise.all([
        supabase
          .from('clinics')
          .select('id, clinic_name, clinic_code')
          .or(`clinic_name.ilike.%${q}%,clinic_code.ilike.%${q}%`)
          .limit(6),
        supabase
          .from('profiles')
          .select('id, full_name, email, user_role')
          .or(`full_name.ilike.%${q}%,email.ilike.%${q}%`)
          .limit(6),
        supabase
          .from('doctor_profiles')
          .select('id, user_id, clinic_name, specialization')
          .ilike('clinic_name', `%${q}%`)
          .limit(4),
      ]);
      return {
        clinics: (clinicRes.data || []) as any[],
        profiles: (profileRes.data || []) as any[],
        doctors: (doctorRes.data || []) as any[],
      };
    },
  });

  const go = (path: string) => {
    setOpen(false);
    setTerm('');
    navigate(path);
  };

  const pageMatches = PAGES.filter((p) =>
    p.label.toLowerCase().includes(term.trim().toLowerCase())
  ).slice(0, 6);

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        className="h-8 gap-2 text-muted-foreground"
        onClick={() => setOpen(true)}
      >
        <Search className="h-3.5 w-3.5" />
        <span className="hidden sm:inline text-body-xs">Search</span>
        <kbd className="hidden md:inline rounded border border-border px-1 text-body-xs">⌘K</kbd>
      </Button>

      <CommandDialog open={open} onOpenChange={setOpen}>
        <CommandInput
          placeholder="Search clinics, users, doctors or pages..."
          value={term}
          onValueChange={setTerm}
        />
        <CommandList>
          <CommandEmpty>No matches found.</CommandEmpty>

          {pageMatches.length > 0 && (
            <CommandGroup heading="Pages">
              {pageMatches.map((p) => (
                <CommandItem key={p.path} value={`page-${p.label}`} onSelect={() => go(p.path)}>
                  <LayoutDashboard className="mr-2 h-4 w-4" />
                  {p.label}
                </CommandItem>
              ))}
            </CommandGroup>
          )}

          {(data?.clinics.length ?? 0) > 0 && (
            <CommandGroup heading="Clinics">
              {data!.clinics.map((c) => (
                <CommandItem
                  key={c.id}
                  value={`clinic-${c.id}`}
                  onSelect={() => go(`/admin/clinic-onboarding-checklist?clinic=${c.id}`)}
                >
                  <Building2 className="mr-2 h-4 w-4" />
                  <span className="truncate">{c.clinic_name}</span>
                  {c.clinic_code && (
                    <span className="ml-2 text-body-xs text-muted-foreground">{c.clinic_code}</span>
                  )}
                </CommandItem>
              ))}
            </CommandGroup>
          )}

          {(data?.profiles.length ?? 0) > 0 && (
            <CommandGroup heading="Users">
              {data!.profiles.map((p) => (
                <CommandItem
                  key={p.id}
                  value={`user-${p.id}`}
                  onSelect={() => go(`/admin/users/${p.id}`)}
                >
                  <Users className="mr-2 h-4 w-4" />
                  <span className="truncate">{p.full_name || p.email}</span>
                  <span className="ml-2 text-body-xs text-muted-foreground">{p.user_role}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          )}

          {(data?.doctors.length ?? 0) > 0 && (
            <CommandGroup heading="Doctors">
              {data!.doctors.map((d) => (
                <CommandItem
                  key={d.id}
                  value={`doctor-${d.id}`}
                  onSelect={() => go(`/admin/doctors/${d.id}`)}
                >
                  <Stethoscope className="mr-2 h-4 w-4" />
                  <span className="truncate">{d.clinic_name || 'Doctor'}</span>
                  <span className="ml-2 text-body-xs text-muted-foreground">{d.specialization}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          )}
        </CommandList>
      </CommandDialog>
    </>
  );
};
