import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { ScrollArea } from '@/components/ui/scroll-area';
import { toast } from 'sonner';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Download,
  FileText,
  Loader2,
  MessageSquare,
  Save,
  Sparkles,
} from 'lucide-react';
import PromptCoverageTab from '@/admin/components/report-studio/PromptCoverageTab';


type PromptRow = {
  id: string;
  prompt_key: string;
  prompt_title: string | null;
  category: string;
  prompt_type: string | null;
  prompt_content: string | null;
  /** jsonb column — arrives as a parsed object/array, not a string. */
  schema_definition: unknown;
  portal: string | null;
  report_type: string | null;
  edge_function: string | null;
  is_active: boolean | null;
  is_required: boolean | null;
  version: number | null;
  updated_at: string | null;
};

/** Renders a jsonb schema value as pretty JSON text for the editor. */
function schemaToText(value: unknown): string {
  if (value == null) return '';
  if (typeof value === 'string') return value;
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return '';
  }
}

type LayoutSection = { key: string; label: string; order: number; visible: boolean };

type LayoutRow = {
  id: string;
  portal: string;
  report_type: string;
  audience: string | null;
  sections: LayoutSection[];
  settings: Record<string, boolean> | null;
  is_active: boolean | null;
  version: number | null;
};

const PORTAL_LABELS: Record<string, string> = {
  consumer: 'Consumer',
  doctor: 'Doctor / Clinic',
  clinic: 'Clinic',
  gp: 'GP',
  'gp-derma': 'GP Derma',
  kiosk: 'Kiosk',
  dermatoscope: 'Dermatoscope',
  academy: 'Academy',
  shared: 'Shared / Platform',
};

const prettify = (value: string) =>
  value
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());

export default function ReportStudio() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [prompts, setPrompts] = useState<PromptRow[]>([]);
  const [layouts, setLayouts] = useState<LayoutRow[]>([]);
  const [portal, setPortal] = useState<string>('consumer');
  const [reportType, setReportType] = useState<string | null>(null);
  const [audience, setAudience] = useState<'patient' | 'doctor'>('patient');
  const [editorTab, setEditorTab] = useState<string>('prompt');
  const [selectedPromptId, setSelectedPromptId] = useState<string | null>(null);


  // Editable buffers
  const [contentDraft, setContentDraft] = useState('');
  const [schemaDraft, setSchemaDraft] = useState('');
  const [sectionsDraft, setSectionsDraft] = useState<LayoutSection[]>([]);
  const [settingsDraft, setSettingsDraft] = useState<Record<string, boolean>>({});

  const loadData = async () => {
    setLoading(true);
    const [promptRes, layoutRes] = await Promise.all([
      (supabase as any)
        .from('ai_prompts')
        .select(
          'id, prompt_key, prompt_title, category, prompt_type, prompt_content, schema_definition, portal, report_type, edge_function, is_active, is_required, version, updated_at'
        )
        .order('portal', { ascending: true })
        .order('report_type', { ascending: true })
        .order('prompt_key', { ascending: true }),
      (supabase as any).from('report_layouts').select('*').order('report_type', { ascending: true }),
    ]);

    if (promptRes.error) toast.error(`Failed to load prompts: ${promptRes.error.message}`);
    if (layoutRes.error) toast.error(`Failed to load layouts: ${layoutRes.error.message}`);

    setPrompts((promptRes.data ?? []) as PromptRow[]);
    setLayouts(
      ((layoutRes.data ?? []) as any[]).map((row) => ({
        ...row,
        sections: Array.isArray(row.sections) ? (row.sections as LayoutSection[]) : [],
        settings: (row.settings ?? {}) as Record<string, boolean>,
      })) as LayoutRow[]
    );
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  const portals = useMemo(() => {
    const set = new Set<string>();
    prompts.forEach((p) => set.add(p.portal || 'shared'));
    layouts.forEach((l) => set.add(l.portal));
    return Array.from(set).sort();
  }, [prompts, layouts]);

  const reportTypes = useMemo(() => {
    const set = new Set<string>();
    prompts.filter((p) => (p.portal || 'shared') === portal).forEach((p) => set.add(p.report_type || 'other'));
    layouts.filter((l) => l.portal === portal).forEach((l) => set.add(l.report_type));
    return Array.from(set).sort();
  }, [prompts, layouts, portal]);

  useEffect(() => {
    if (reportTypes.length && (!reportType || !reportTypes.includes(reportType))) {
      setReportType(reportTypes[0]);
    }
  }, [reportTypes, reportType]);

  const reportPrompts = useMemo(
    () =>
      prompts.filter(
        (p) => (p.portal || 'shared') === portal && (p.report_type || 'other') === reportType
      ),
    [prompts, portal, reportType]
  );

  useEffect(() => {
    if (reportPrompts.length && !reportPrompts.some((p) => p.id === selectedPromptId)) {
      setSelectedPromptId(reportPrompts[0].id);
    } else if (!reportPrompts.length) {
      setSelectedPromptId(null);
    }
  }, [reportPrompts, selectedPromptId]);

  const selectedPrompt = reportPrompts.find((p) => p.id === selectedPromptId) || null;

  const activeLayout = useMemo(
    () =>
      layouts.find(
        (l) =>
          l.portal === portal &&
          l.report_type === reportType &&
          (l.audience ?? 'patient') === audience
      ) || null,
    [layouts, portal, reportType, audience]
  );

  useEffect(() => {
    setContentDraft(selectedPrompt?.prompt_content ?? '');
    setSchemaDraft(schemaToText(selectedPrompt?.schema_definition));
  }, [selectedPrompt?.id, selectedPrompt?.prompt_content, selectedPrompt?.schema_definition]);

  useEffect(() => {
    setSectionsDraft(
      [...(activeLayout?.sections ?? [])].sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
    );
    setSettingsDraft(activeLayout?.settings ?? {});
  }, [activeLayout?.id, activeLayout?.sections, activeLayout?.settings]);

  const coverage = useMemo(() => {
    const required = prompts.filter((p) => p.is_required);
    const missingSchema = required.filter((p) => !schemaToText(p.schema_definition).trim());
    const missingContent = required.filter((p) => !p.prompt_content?.trim());
    const inactive = required.filter((p) => !p.is_active);

    const issues = required
      .map((prompt) => {
        const labels: string[] = [];
        if (!prompt.prompt_content?.trim()) labels.push('no content');
        if (!schemaToText(prompt.schema_definition).trim()) labels.push('no JSON schema');
        if (!prompt.is_active) labels.push('inactive');
        const tab = !prompt.prompt_content?.trim() ? 'prompt' : 'schema';
        return { prompt, labels, tab };
      })
      .filter((i) => i.labels.length > 0);

    return { required, missingSchema, missingContent, inactive, issues };
  }, [prompts]);

  const jumpToPrompt = (prompt: PromptRow, tab: string) => {
    setPortal(prompt.portal || 'shared');
    setReportType(prompt.report_type || 'other');
    setSelectedPromptId(prompt.id);
    setEditorTab(tab);
  };


  const savePrompt = async () => {
    if (!selectedPrompt) return;

    // schema_definition is a jsonb column — parse the editor text before saving.
    let schemaValue: unknown = null;
    const trimmed = schemaDraft.trim();
    if (trimmed) {
      try {
        schemaValue = JSON.parse(trimmed);
      } catch {
        toast.error('Schema is not valid JSON. Fix the syntax before saving.');
        return;
      }
    }

    setSaving(true);
    const { error } = await (supabase as any)
      .from('ai_prompts')
      .update({
        prompt_content: contentDraft,
        schema_definition: schemaValue,
        version: (selectedPrompt.version ?? 1) + 1,
      })
      .eq('id', selectedPrompt.id);
    setSaving(false);
    if (error) {
      toast.error(`Save failed: ${error.message}`);
      return;
    }
    toast.success('Prompt and schema saved. New version created.');
    loadData();
  };

  const toggleActive = async (checked: boolean) => {
    if (!selectedPrompt) return;
    const { error } = await (supabase as any)
      .from('ai_prompts')
      .update({ is_active: checked })
      .eq('id', selectedPrompt.id);
    if (error) {
      toast.error(`Update failed: ${error.message}`);
      return;
    }
    toast.success(checked ? 'Prompt activated' : 'Prompt deactivated');
    loadData();
  };

  const saveLayout = async () => {
    if (!reportType) return;
    setSaving(true);
    const normalized = sectionsDraft.map((section, index) => ({ ...section, order: index + 1 }));
    const payload = {
      portal,
      report_type: reportType,
      audience,
      sections: normalized,
      settings: settingsDraft,
      is_active: true,
      version: (activeLayout?.version ?? 0) + 1,
    };
    const query = activeLayout
      ? (supabase as any).from('report_layouts').update(payload).eq('id', activeLayout.id)
      : (supabase as any).from('report_layouts').insert(payload);
    const { error } = await query;
    setSaving(false);
    if (error) {
      toast.error(`Layout save failed: ${error.message}`);
      return;
    }
    toast.success('Report layout saved');
    loadData();
  };

  const moveSection = (index: number, delta: number) => {
    const next = [...sectionsDraft];
    const target = index + delta;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    setSectionsDraft(next);
  };

  const schemaIsJson = useMemo(() => {
    if (!schemaDraft.trim()) return null;
    try {
      JSON.parse(schemaDraft);
      return true;
    } catch {
      return false;
    }
  }, [schemaDraft]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="sr-only">AI Prompts &amp; Report Studio</h1>
          <p className="text-sm text-muted-foreground">
            Portal → report → prompt, JSON schema, layout and preview. Everything AI reports use is
            configured here — edge functions have no hardcoded prompts or schemas.
          </p>
        </div>
        <Button variant="outline" onClick={loadData}>
          Refresh
        </Button>
      </div>

      {/* Coverage health */}
      <Card className={coverage.missingSchema.length || coverage.missingContent.length ? 'border-destructive/40' : ''}>
        <CardContent className="space-y-3 py-4 text-sm">
          <div className="flex flex-wrap items-center gap-4">
            {coverage.missingSchema.length === 0 && coverage.missingContent.length === 0 ? (
              <span className="flex items-center gap-2 text-foreground">
                <CheckCircle2 className="h-4 w-4 text-primary" />
                All {coverage.required.length} required prompts have content and a JSON schema.
              </span>
            ) : (
              <span className="flex items-center gap-2 text-destructive">
                <AlertTriangle className="h-4 w-4" />
                {coverage.missingContent.length} prompt(s) missing content, {coverage.missingSchema.length}{' '}
                missing schema — those reports will fail with HTTP 424 until configured.
              </span>
            )}
            {coverage.inactive.length > 0 && (
              <Badge variant="outline">{coverage.inactive.length} required prompt(s) inactive</Badge>
            )}
          </div>

          {(coverage.missingContent.length > 0 ||
            coverage.missingSchema.length > 0 ||
            coverage.inactive.length > 0) && (
            <div className="space-y-1 rounded-md border border-border bg-muted/40 p-3">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Needs attention — click to open and fix
              </p>
              {coverage.issues.map((issue) => (
                <button
                  key={issue.prompt.id}
                  type="button"
                  onClick={() => jumpToPrompt(issue.prompt, issue.tab)}
                  className="flex w-full flex-wrap items-center gap-2 rounded px-2 py-1.5 text-left hover:bg-background"
                >
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-destructive" />
                  <span className="font-mono text-xs">{issue.prompt.prompt_key}</span>
                  <span className="text-xs text-muted-foreground">
                    {PORTAL_LABELS[issue.prompt.portal || 'shared'] ?? issue.prompt.portal ?? 'shared'} ·{' '}
                    {issue.prompt.report_type || 'other'}
                    {issue.prompt.edge_function ? ` · ${issue.prompt.edge_function}` : ''}
                  </span>
                  {issue.labels.map((label) => (
                    <Badge key={label} variant="destructive" className="text-[10px]">
                      {label}
                    </Badge>
                  ))}
                </button>
              ))}
            </div>
          )}
        </CardContent>
      </Card>


      <div className="grid gap-6 lg:grid-cols-[240px_1fr]">
        {/* Level 1 + 2 browser */}
        <div className="space-y-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Portal</CardTitle>
            </CardHeader>
            <CardContent className="space-y-1 pb-4">
              {portals.map((p) => (
                <button
                  key={p}
                  onClick={() => setPortal(p)}
                  className={`w-full rounded-md px-3 py-2 text-left text-sm transition-colors ${
                    p === portal ? 'bg-primary text-primary-foreground' : 'hover:bg-muted'
                  }`}
                >
                  {PORTAL_LABELS[p] ?? prettify(p)}
                </button>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Report type</CardTitle>
            </CardHeader>
            <CardContent className="space-y-1 pb-4">
              {reportTypes.length === 0 && (
                <p className="text-xs text-muted-foreground">No reports mapped to this portal yet.</p>
              )}
              {reportTypes.map((r) => (
                <button
                  key={r}
                  onClick={() => setReportType(r)}
                  className={`w-full rounded-md px-3 py-2 text-left text-sm transition-colors ${
                    r === reportType ? 'bg-accent text-accent-foreground' : 'hover:bg-muted'
                  }`}
                >
                  {prettify(r)}
                </button>
              ))}
            </CardContent>
          </Card>
        </div>

        {/* Level 3 editor */}
        <Card>
          <CardHeader>
            <CardTitle className="flex flex-wrap items-center gap-2 text-base">
              <Sparkles className="h-4 w-4 text-primary" />
              {PORTAL_LABELS[portal] ?? prettify(portal)} · {reportType ? prettify(reportType) : '—'}
              {selectedPrompt?.edge_function && (
                <Badge variant="outline" className="font-mono text-xs">
                  {selectedPrompt.edge_function}
                </Badge>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="prompt" value={editorTab} onValueChange={setEditorTab}>
              <TabsList className="flex-wrap">
                <TabsTrigger value="prompt">Prompt</TabsTrigger>
                <TabsTrigger value="schema">JSON Schema</TabsTrigger>
                <TabsTrigger value="layout">Report Layout</TabsTrigger>
                <TabsTrigger value="preview">Preview</TabsTrigger>
                <TabsTrigger value="coverage">Coverage</TabsTrigger>
              </TabsList>

              {/* COVERAGE */}
              <TabsContent value="coverage" className="pt-4">
                <PromptCoverageTab
                  onSelectKey={(row) => {
                    const match = prompts.find((p) => p.prompt_key === row.prompt_key);
                    if (!match) {
                      toast.info(`${row.prompt_key} has no editable row yet.`);
                      return;
                    }
                    setPortal(match.portal ?? row.portal);
                    setReportType(match.report_type ?? row.report_type);
                    setSelectedPromptId(match.id);
                    setEditorTab('prompt');
                  }}
                />
              </TabsContent>


              {/* PROMPT */}
              <TabsContent value="prompt" className="space-y-4 pt-4">
                {reportPrompts.length > 1 && (
                  <div className="flex flex-wrap gap-2">
                    {reportPrompts.map((p) => (
                      <Button
                        key={p.id}
                        size="sm"
                        variant={p.id === selectedPromptId ? 'default' : 'outline'}
                        onClick={() => setSelectedPromptId(p.id)}
                      >
                        {p.prompt_title || p.prompt_key}
                      </Button>
                    ))}
                  </div>
                )}

                {!selectedPrompt ? (
                  <p className="text-sm text-muted-foreground">No prompt configured for this report.</p>
                ) : (
                  <>
                    <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                      <Badge variant="secondary" className="font-mono">
                        {selectedPrompt.prompt_key}
                      </Badge>
                      <span>category: {selectedPrompt.category}</span>
                      <span>v{selectedPrompt.version ?? 1}</span>
                      {selectedPrompt.is_required && <Badge variant="outline">Required</Badge>}
                      <span className="flex items-center gap-2">
                        <Switch checked={!!selectedPrompt.is_active} onCheckedChange={toggleActive} />
                        Active
                      </span>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="prompt-content">System prompt</Label>
                      <Textarea
                        id="prompt-content"
                        value={contentDraft}
                        onChange={(e) => setContentDraft(e.target.value)}
                        className="min-h-[380px] font-mono text-xs"
                      />
                    </div>
                    <Button onClick={savePrompt} disabled={saving}>
                      {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                      Save prompt
                    </Button>
                  </>
                )}
              </TabsContent>

              {/* SCHEMA */}
              <TabsContent value="schema" className="space-y-4 pt-4">
                {!selectedPrompt ? (
                  <p className="text-sm text-muted-foreground">Select a prompt first.</p>
                ) : (
                  <>
                    <div className="flex flex-wrap items-center gap-3 text-xs">
                      {schemaDraft.trim() ? (
                        schemaIsJson ? (
                          <Badge variant="secondary">Valid JSON</Badge>
                        ) : (
                          <Badge variant="outline">Schema template (not strict JSON)</Badge>
                        )
                      ) : (
                        <Badge variant="destructive">Missing — report will fail with 424</Badge>
                      )}
                      <span className="text-muted-foreground">
                        This text is appended to the system prompt as the required output contract.
                      </span>
                    </div>
                    <Textarea
                      value={schemaDraft}
                      onChange={(e) => setSchemaDraft(e.target.value)}
                      className="min-h-[420px] font-mono text-xs"
                      placeholder='Return STRICT JSON only with this exact structure: { ... }'
                    />
                    <Button onClick={savePrompt} disabled={saving}>
                      {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                      Save schema
                    </Button>
                  </>
                )}
              </TabsContent>

              {/* LAYOUT */}
              <TabsContent value="layout" className="space-y-4 pt-4">
                <p className="text-sm text-muted-foreground">
                  Control which sections appear in this report, their order and their headings.
                  Each audience has its own layout — the patient copy typically hides
                  physician-only sections.
                </p>
                <div className="flex items-center gap-2">
                  {(['patient', 'doctor'] as const).map((aud) => (
                    <Button
                      key={aud}
                      size="sm"
                      variant={audience === aud ? 'default' : 'outline'}
                      onClick={() => setAudience(aud)}
                      className="capitalize"
                    >
                      {aud} copy
                    </Button>
                  ))}
                  {!activeLayout && (
                    <span className="text-xs text-muted-foreground">
                      No layout row yet for this audience — saving creates one.
                    </span>
                  )}
                </div>
                <ScrollArea className="max-h-[420px] pr-2">
                  <div className="space-y-2">
                    {sectionsDraft.map((section, index) => (
                      <div
                        key={section.key}
                        className="flex flex-wrap items-center gap-3 rounded-lg border border-border bg-card p-3"
                      >
                        <span className="w-6 text-xs text-muted-foreground">{index + 1}</span>
                        <Input
                          value={section.label}
                          onChange={(e) => {
                            const next = [...sectionsDraft];
                            next[index] = { ...section, label: e.target.value };
                            setSectionsDraft(next);
                          }}
                          className="h-9 max-w-xs"
                        />
                        <Badge variant="outline" className="font-mono text-xs">
                          {section.key}
                        </Badge>
                        <span className="flex items-center gap-2 text-xs text-muted-foreground">
                          <Switch
                            checked={section.visible}
                            onCheckedChange={(checked) => {
                              const next = [...sectionsDraft];
                              next[index] = { ...section, visible: checked };
                              setSectionsDraft(next);
                            }}
                          />
                          Visible
                        </span>
                        <div className="ml-auto flex gap-1">
                          <Button size="icon" variant="ghost" onClick={() => moveSection(index, -1)}>
                            <ArrowUp className="h-4 w-4" />
                          </Button>
                          <Button size="icon" variant="ghost" onClick={() => moveSection(index, 1)}>
                            <ArrowDown className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    ))}
                    {sectionsDraft.length === 0 && (
                      <p className="text-sm text-muted-foreground">
                        No layout configured for this report yet. Saving will create one.
                      </p>
                    )}
                  </div>
                </ScrollArea>

                <div className="flex flex-wrap gap-6 rounded-lg border border-border p-4">
                  {[
                    { key: 'show_download', label: 'Download / PDF button', icon: Download },
                    { key: 'show_ask_medikno', label: 'Ask Medikno panel', icon: MessageSquare },
                    { key: 'show_confidence', label: 'Show AI confidence scores', icon: FileText },
                  ].map(({ key, label, icon: Icon }) => (
                    <label key={key} className="flex items-center gap-2 text-sm">
                      <Switch
                        checked={!!settingsDraft[key]}
                        onCheckedChange={(checked) =>
                          setSettingsDraft({ ...settingsDraft, [key]: checked })
                        }
                      />
                      <Icon className="h-4 w-4 text-muted-foreground" />
                      {label}
                    </label>
                  ))}
                </div>

                <Button onClick={saveLayout} disabled={saving}>
                  {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                  Save layout
                </Button>
              </TabsContent>

              {/* PREVIEW */}
              <TabsContent value="preview" className="pt-4">
                <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
                  <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
                    <div>
                      <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground">
                        {PORTAL_LABELS[portal] ?? prettify(portal)} report
                      </p>
                      <h2 className="text-xl font-semibold text-foreground">
                        {reportType ? prettify(reportType) : '—'} Analysis Report
                      </h2>
                    </div>
                    <div className="flex gap-2">
                      {settingsDraft.show_download && (
                        <Button size="sm" variant="outline">
                          <Download className="mr-2 h-4 w-4" />
                          Download PDF
                        </Button>
                      )}
                      {settingsDraft.show_ask_medikno && (
                        <Button size="sm">
                          <MessageSquare className="mr-2 h-4 w-4" />
                          Ask Medikno
                        </Button>
                      )}
                    </div>
                  </div>

                  <div className="space-y-3">
                    {sectionsDraft.filter((s) => s.visible).length === 0 && (
                      <p className="text-sm text-muted-foreground">No visible sections configured.</p>
                    )}
                    {sectionsDraft
                      .filter((s) => s.visible)
                      .map((section, index) => (
                        <div key={section.key} className="rounded-xl border border-border/70 bg-muted/40 p-4">
                          <div className="flex items-center justify-between">
                            <h3 className="text-sm font-semibold text-foreground">
                              {index + 1}. {section.label}
                            </h3>
                            <Badge variant="outline" className="font-mono text-[10px]">
                              {section.key}
                            </Badge>
                          </div>
                          <p className="mt-2 text-xs text-muted-foreground">
                            Sample content rendered from the AI JSON output for this section.
                          </p>
                          {settingsDraft.show_confidence && (
                            <p className="mt-1 text-[11px] text-muted-foreground">AI confidence: 0.82</p>
                          )}
                        </div>
                      ))}
                  </div>
                </div>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
