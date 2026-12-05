/**
 * Super admin → Clinic Documents.
 *
 * One place to see every clinic's uploaded documents (consent forms,
 * letterheads, prescription formats, questionnaires) and swap a template by
 * dragging a new file in. The uploader itself is the shared
 * `DocumentTemplateUploader`, so versioning, approval and activation behave
 * exactly like they do inside the clinic portal.
 */
import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import {
  Building2,
  ClipboardList,
  FileSignature,
  FileText,
  Loader2,
  Search,
  Stamp,
  UploadCloud,
} from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { supabase } from '@/integrations/supabase/client';
import { DocumentTemplateUploader } from '@/components/templates/DocumentTemplateUploader';
import { BulkDocumentTemplateImport } from '@/components/templates/BulkDocumentTemplateImport';
import type { ClinicDocumentCategory } from '@/hooks/useClinicDocumentTemplates';

interface ClinicRow {
  id: string;
  clinic_name: string;
  address: string | null;
}

const CATEGORY_TABS: { value: ClinicDocumentCategory; label: string; icon: typeof FileText; procedures?: boolean }[] = [
  { value: 'consent', label: 'Consent forms', icon: FileSignature, procedures: true },
  { value: 'letterhead', label: 'Letterhead', icon: Stamp },
  { value: 'prescription_format', label: 'Prescription format', icon: FileText },
  { value: 'questionnaire', label: 'Questionnaires', icon: ClipboardList, procedures: true },
  { value: 'other', label: 'Other', icon: FileText },
];

export default function AdminClinicDocuments() {
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState('');
  const selectedClinicId = params.get('clinic');

  const { data: clinics = [], isLoading } = useQuery({
    queryKey: ['adminClinicsForDocuments'],
    queryFn: async (): Promise<ClinicRow[]> => {
      const { data, error } = await supabase
        .from('clinics')
        .select('id, clinic_name, address')
        .order('clinic_name');
      if (error) throw error;
      return (data ?? []) as ClinicRow[];
    },
  });

  /** File counts per clinic so an empty clinic is obvious at a glance. */
  const { data: counts = {} } = useQuery({
    queryKey: ['adminClinicDocumentCounts'],
    queryFn: async (): Promise<Record<string, number>> => {
      const { data, error } = await (supabase.from('clinic_document_templates' as any) as any)
        .select('clinic_id')
        .eq('is_active', true);
      if (error) throw error;
      const tally: Record<string, number> = {};
      for (const row of (data ?? []) as { clinic_id: string }[]) {
        tally[row.clinic_id] = (tally[row.clinic_id] ?? 0) + 1;
      }
      return tally;
    },
  });

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return clinics;
    return clinics.filter(
      (c) =>
        c.clinic_name?.toLowerCase().includes(term) || (c.address ?? '').toLowerCase().includes(term),
    );
  }, [clinics, search]);

  const selected = clinics.find((c) => c.id === selectedClinicId) ?? null;

  const selectClinic = (id: string) => {
    const next = new URLSearchParams(params);
    next.set('clinic', id);
    setParams(next, { replace: true });
  };

  return (
    <div className="space-y-4">
      <p className="text-body-sm text-muted-foreground">
        Review what every clinic has uploaded and swap a template by dragging a new file onto the
        upload area. New uploads become a new version, so the previous file stays available.
      </p>

      <div className="grid gap-4 lg:grid-cols-[300px_1fr]">
        <Card className="card-minimal">
          <CardContent className="p-3">
            <div className="relative mb-2">
              <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search clinics"
                className="h-10 pl-8"
              />
            </div>

            {isLoading ? (
              <div className="flex h-32 items-center justify-center">
                <Loader2 className="h-5 w-5 animate-spin text-primary" />
              </div>
            ) : (
              <ScrollArea className="h-[60vh] pr-2">
                <div className="space-y-1">
                  {filtered.map((clinic) => (
                    <Button
                      key={clinic.id}
                      variant={clinic.id === selectedClinicId ? 'default' : 'ghost'}
                      className="w-full justify-between gap-2"
                      onClick={() => selectClinic(clinic.id)}
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <Building2 className="h-4 w-4 shrink-0" />
                        <span className="truncate text-body-sm">{clinic.clinic_name}</span>
                      </span>
                      <Badge variant="secondary" className="shrink-0 text-body-xs">
                        {counts[clinic.id] ?? 0}
                      </Badge>
                    </Button>
                  ))}
                  {!filtered.length && (
                    <p className="p-3 text-body-sm text-muted-foreground">No clinics match.</p>
                  )}
                </div>
              </ScrollArea>
            )}
          </CardContent>
        </Card>

        <div>
          {!selected ? (
            <Card className="card-minimal">
              <CardContent className="flex h-48 items-center justify-center p-6 text-center text-body-sm text-muted-foreground">
                Select a clinic to see and replace its uploaded documents.
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              <div>
                <h2 className="text-heading-sm">{selected.clinic_name}</h2>
                <p className="text-body-xs text-muted-foreground">
                  {selected.address ?? 'Address not set'} · {counts[selected.id] ?? 0} active file(s)
                </p>
              </div>

              <Tabs defaultValue="consent">
                <TabsList className="flex w-full flex-wrap justify-start gap-1">
                  {CATEGORY_TABS.map(({ value, label, icon: Icon }) => (
                    <TabsTrigger key={value} value={value} className="gap-1.5">
                      <Icon className="h-4 w-4" /> {label}
                    </TabsTrigger>
                  ))}
                  <TabsTrigger value="bulk" className="gap-1.5">
                    <UploadCloud className="h-4 w-4" /> Bulk import
                  </TabsTrigger>
                </TabsList>

                {CATEGORY_TABS.map(({ value, procedures }) => (
                  <TabsContent key={value} value={value} className="pt-4">
                    <DocumentTemplateUploader
                      clinicId={selected.id}
                      category={value}
                      allowProcedureLink={procedures}
                      canApprove
                    />
                  </TabsContent>
                ))}
                <TabsContent value="bulk" className="pt-4">
                  <BulkDocumentTemplateImport clinicId={selected.id} canApprove />
                </TabsContent>
              </Tabs>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
