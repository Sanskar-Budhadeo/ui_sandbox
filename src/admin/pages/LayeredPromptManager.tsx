import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { Loader2, Save, Layers } from "lucide-react";

type Layer = "master" | "universal" | "organ" | "scan" | "disease";

interface PromptRow {
  id: string;
  prompt_key: string;
  prompt_title: string | null;
  prompt_content: string;
  layer: Layer;
  region_key: string | null;
  subcategory_key: string | null;
  disease_key: string | null;
  version: number;
  is_active: boolean;
}

interface RegionRow { key: string; label: string; scan_type: string; organ_prompt_key: string | null; sort_order: number; is_active: boolean }
interface SubRow { key: string; label: string; region_key: string; scan_prompt_key: string | null; sort_order: number; is_active: boolean }
interface DiseaseRow { key: string; label: string; icd10: string | null; disease_prompt_key: string | null; triggers: string[]; sort_order: number; is_active: boolean }

const LAYERS: Layer[] = ["master", "universal", "organ", "scan", "disease"];

export default function LayeredPromptManager() {
  const [prompts, setPrompts] = useState<PromptRow[]>([]);
  const [regions, setRegions] = useState<RegionRow[]>([]);
  const [subs, setSubs] = useState<SubRow[]>([]);
  const [diseases, setDiseases] = useState<DiseaseRow[]>([]);
  const [layer, setLayer] = useState<Layer>("master");
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    const [p, r, s, d] = await Promise.all([
      supabase.from("ai_prompts").select("id,prompt_key,prompt_title,prompt_content,layer,region_key,subcategory_key,disease_key,version,is_active").in("layer", LAYERS).order("layer").order("prompt_key"),
      supabase.from("scan_regions").select("*").order("sort_order"),
      supabase.from("scan_subcategories").select("*").order("region_key").order("sort_order"),
      supabase.from("diseases").select("*").order("sort_order"),
    ]);
    setPrompts((p.data ?? []) as PromptRow[]);
    setRegions((r.data ?? []) as RegionRow[]);
    setSubs((s.data ?? []) as SubRow[]);
    setDiseases(((d.data ?? []) as any[]).map((x) => ({ ...x, triggers: Array.isArray(x.triggers) ? x.triggers : [] })));
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const filteredPrompts = useMemo(() => prompts.filter((p) => p.layer === layer), [prompts, layer]);
  const selected = useMemo(() => filteredPrompts.find((p) => p.prompt_key === selectedKey) ?? null, [filteredPrompts, selectedKey]);

  useEffect(() => {
    if (!filteredPrompts.length) { setSelectedKey(null); setDraft(""); return; }
    if (!selectedKey || !filteredPrompts.find((p) => p.prompt_key === selectedKey)) {
      setSelectedKey(filteredPrompts[0].prompt_key);
      setDraft(filteredPrompts[0].prompt_content ?? "");
    }
  }, [filteredPrompts]); // eslint-disable-line

  useEffect(() => { if (selected) setDraft(selected.prompt_content ?? ""); }, [selected?.id]); // eslint-disable-line

  const save = async () => {
    if (!selected) return;
    setSaving(true);
    const { error } = await supabase
      .from("ai_prompts")
      .update({ prompt_content: draft, version: (selected.version ?? 1) + 1 })
      .eq("id", selected.id);
    setSaving(false);
    if (error) { toast.error(error.message); return; }
    toast.success(`Saved ${selected.prompt_key} (v${(selected.version ?? 1) + 1})`);
    load();
  };

  return (
    <div className="space-y-4 max-w-[1400px] mx-auto">
      <div className="flex items-center gap-2">
        <Layers className="w-5 h-5 text-primary" />
        <h1 className="sr-only">Layered AI Prompts</h1>
        <Badge variant="outline">Master + Universal + Organ + Scan + Disease</Badge>
      </div>

      <Tabs defaultValue="prompts">
        <TabsList>
          <TabsTrigger value="prompts">Prompt Blocks</TabsTrigger>
          <TabsTrigger value="regions">Regions ({regions.length})</TabsTrigger>
          <TabsTrigger value="subs">Sub-categories ({subs.length})</TabsTrigger>
          <TabsTrigger value="diseases">Diseases ({diseases.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="prompts">
          <div className="grid grid-cols-1 lg:grid-cols-[300px,1fr] gap-4">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">Layer</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <Select value={layer} onValueChange={(v) => setLayer(v as Layer)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {LAYERS.map((l) => <SelectItem key={l} value={l}>{l}</SelectItem>)}
                  </SelectContent>
                </Select>
                <div className="max-h-[65vh] overflow-y-auto border rounded-md divide-y">
                  {loading ? (
                    <div className="p-4 text-center text-sm text-muted-foreground"><Loader2 className="w-4 h-4 animate-spin inline" /></div>
                  ) : filteredPrompts.length === 0 ? (
                    <div className="p-4 text-center text-xs text-muted-foreground">No prompts</div>
                  ) : filteredPrompts.map((p) => (
                    <button
                      key={p.id}
                      onClick={() => setSelectedKey(p.prompt_key)}
                      className={`w-full text-left p-2 text-xs hover:bg-muted ${selectedKey === p.prompt_key ? "bg-primary/10" : ""}`}
                    >
                      <div className="font-medium">{p.prompt_title || p.prompt_key}</div>
                      <div className="text-muted-foreground truncate">{p.prompt_key} · v{p.version}</div>
                    </button>
                  ))}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2 flex-row items-center justify-between">
                <CardTitle className="text-sm">{selected?.prompt_title || selected?.prompt_key || "Select a prompt"}</CardTitle>
                <Button size="sm" onClick={save} disabled={!selected || saving}>
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  <span className="ml-1">Save</span>
                </Button>
              </CardHeader>
              <CardContent className="space-y-2">
                {selected && (
                  <div className="flex flex-wrap gap-2 text-xs">
                    <Badge variant="secondary">{selected.layer}</Badge>
                    {selected.region_key && <Badge variant="outline">region: {selected.region_key}</Badge>}
                    {selected.subcategory_key && <Badge variant="outline">sub: {selected.subcategory_key}</Badge>}
                    {selected.disease_key && <Badge variant="outline">disease: {selected.disease_key}</Badge>}
                    <Badge variant="outline">v{selected.version}</Badge>
                  </div>
                )}
                <Textarea
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  className="min-h-[60vh] font-mono text-xs"
                  disabled={!selected}
                />
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="regions">
          <TaxonomyList
            rows={regions.map((r) => ({ key: r.key, label: r.label, meta: `${r.scan_type} · ${r.organ_prompt_key ?? "—"}`, active: r.is_active }))}
          />
        </TabsContent>
        <TabsContent value="subs">
          <TaxonomyList
            rows={subs.map((s) => ({ key: `${s.region_key}/${s.key}`, label: s.label, meta: `${s.region_key} · ${s.scan_prompt_key ?? "—"}`, active: s.is_active }))}
          />
        </TabsContent>
        <TabsContent value="diseases">
          <TaxonomyList
            rows={diseases.map((d) => ({ key: d.key, label: `${d.label}${d.icd10 ? ` (${d.icd10})` : ""}`, meta: `triggers: ${d.triggers.join(", ") || "—"}`, active: d.is_active }))}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function TaxonomyList({ rows }: { rows: { key: string; label: string; meta: string; active: boolean }[] }) {
  return (
    <Card>
      <CardContent className="p-0">
        <div className="divide-y">
          {rows.map((r) => (
            <div key={r.key} className="p-3 flex items-center justify-between text-sm">
              <div>
                <div className="font-medium">{r.label}</div>
                <div className="text-xs text-muted-foreground">{r.key} · {r.meta}</div>
              </div>
              <Badge variant={r.active ? "default" : "outline"}>{r.active ? "active" : "inactive"}</Badge>
            </div>
          ))}
          {rows.length === 0 && <div className="p-6 text-center text-sm text-muted-foreground">Empty</div>}
        </div>
      </CardContent>
    </Card>
  );
}
