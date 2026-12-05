/**
 * DermaSheet → Ops → Templates.
 * Clinic-uploaded consent forms, prescription formats and questionnaires,
 * ready to open, print or hand to the patient during the visit.
 */
import { useMemo, useState } from 'react';
import {
  ClipboardList,
  Download,
  Eye,
  FileSignature,
  FileText,
  Printer,
  Search,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  useClinicDocumentTemplates,
  type ClinicDocumentCategory,
} from '@/hooks/useClinicDocumentTemplates';

interface ClinicTemplatesTabProps {
  clinicId?: string | null;
  /** Highlight templates linked to the procedure being performed. */
  procedureId?: string | null;
}

const CATEGORIES: { value: ClinicDocumentCategory; label: string; icon: typeof FileText }[] = [
  { value: 'consent', label: 'Consent forms', icon: FileSignature },
  { value: 'questionnaire', label: 'Questionnaires', icon: ClipboardList },
  { value: 'prescription_format', label: 'Rx formats', icon: FileText },
];

export function ClinicTemplatesTab({ clinicId, procedureId }: ClinicTemplatesTabProps) {
  const [search, setSearch] = useState('');
  const { templates, isLoading, getSignedUrl } = useClinicDocumentTemplates({
    clinicId,
    approvedOnly: true,
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return templates.filter(
      (t) => !q || t.template_name.toLowerCase().includes(q) || t.file_name.toLowerCase().includes(q)
    );
  }, [templates, search]);

  const open = async (path: string, mode: 'view' | 'download' | 'print', fileName?: string) => {
    const url = await getSignedUrl(path);
    if (!url) return;
    if (mode === 'download' && fileName) {
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      a.click();
      return;
    }
    const win = window.open(url, '_blank', 'noopener,noreferrer');
    if (mode === 'print' && win) {
      win.addEventListener('load', () => win.print());
    }
  };

  const renderList = (category: ClinicDocumentCategory) => {
    const items = filtered.filter((t) => t.category === category);
    if (items.length === 0) {
      return (
        <p className="py-6 text-center text-body-sm text-muted-foreground">
          No templates uploaded for this clinic yet. A clinic admin can add them in
          Settings → Document Templates.
        </p>
      );
    }
    return (
      <div className="space-y-2">
        {items.map((t) => {
          const linked = !!procedureId && t.procedure_ids?.includes(procedureId);
          return (
            <Card key={t.id} className="card-minimal">
              <CardContent className="flex flex-wrap items-center gap-3 p-3">
                <FileText className="h-5 w-5 shrink-0 text-primary" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-body-sm font-medium">
                    {t.template_name}
                    {linked ? (
                      <Badge className="ml-2 text-[10px]">For this procedure</Badge>
                    ) : null}
                  </p>
                  <p className="truncate text-body-xs text-muted-foreground">
                    {t.file_name} · v{t.version} · {t.language.toUpperCase()}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <Button variant="ghost" size="icon" onClick={() => open(t.file_path, 'view')}>
                    <Eye className="h-4 w-4" />
                  </Button>
                  <Button variant="ghost" size="icon" onClick={() => open(t.file_path, 'print')}>
                    <Printer className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => open(t.file_path, 'download', t.file_name)}
                  >
                    <Download className="h-4 w-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    );
  };

  return (
    <div className="space-y-3">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          className="h-10 pl-9"
          placeholder="Search clinic templates…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {isLoading ? (
        <p className="text-body-sm text-muted-foreground">Loading templates…</p>
      ) : (
        <Tabs defaultValue="consent">
          <TabsList className="w-full">
            {CATEGORIES.map((c) => (
              <TabsTrigger key={c.value} value={c.value} className="flex-1 gap-1.5">
                <c.icon className="h-4 w-4" />
                <span className="truncate">{c.label}</span>
              </TabsTrigger>
            ))}
          </TabsList>
          {CATEGORIES.map((c) => (
            <TabsContent key={c.value} value={c.value} className="pt-3">
              {renderList(c.value)}
            </TabsContent>
          ))}
        </Tabs>
      )}
    </div>
  );
}
