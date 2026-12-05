import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Send, Sparkles, Loader2, MousePointerClick, Search, X } from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { supabase } from '@/integrations/supabase/client';
import { WALKTHROUGHS } from './data';
import { Miniature } from './Miniature';

interface SectionDef {
  id: string;
  label: string;
  order: string[];
}

const SECTIONS: SectionDef[] = [
  {
    id: 'front-desk',
    label: '1. Front Desk & Kiosk',
    order: [
      'register-patient',
      'quick-book',
      'room-overlap',
      'edit-visit',
      'shuffle',
      'checkin-queue',
      'followups',
      'kiosk-checkin',
      'tv-display',
      'edit-patient-name',
    ],
  },
  {
    id: 'doctor',
    label: '2. Doctor & Clinical',
    order: [
      'dermasheet',
      'voice-scribe',
      'rx',
      'quick-rx',
      'treatment-plan',
      'consent',
      'ai-report',
      'annotation',
      'dermatoscope',
      'teleconsult',
      'lab-order',
      'therapist',
      'toxin',
    ],
  },
  {
    id: 'billing',
    label: '3. Billing & Packages',
    order: [
      'invoice',
      'quick-collect',
      'package',
      'counselling',
      'refund',
      'discount-approval',
      'wallet',
      'insurance',
    ],
  },
  {
    id: 'pharmacy',
    label: '4. Pharmacy & Inventory',
    order: ['dispensing', 'inventory', 'cold-chain'],
  },
  {
    id: 'settings',
    label: '5. Setup & Settings',
    order: [
      'setup-clinic',
      'setup-rooms',
      'setup-services',
      'setup-staff',
      'print-settings',
      'reminders-settings',
      'whatsapp-hub',
      'bot-optout',
    ],
  },
  {
    id: 'reports-data',
    label: '6. Reports, Marketing & Data',
    order: [
      'daily-sales',
      'ceo-dashboard',
      'marketing',
      'nps',
      'patient-import',
      'historical-upload',
      'merge-patients',
    ],
  },
  {
    id: 'team-portals',
    label: '7. Team & Portals',
    order: ['task-reminder', 'team-chat', 'gp-referral', 'academy', 'consumer-app', 'super-admin'],
  },
];

function Walkthroughs({ role }: { role: string }) {
  const roleMap = useMemo(() => {
    const allowed = WALKTHROUGHS.filter((w) => role === 'admin' || w.roles.includes(role));
    return new Map(allowed.map((w) => [w.id, w]));
  }, [role]);

  const sections = useMemo(
    () =>
      SECTIONS.map((sec) => ({
        ...sec,
        items: sec.order.map((id) => roleMap.get(id)).filter((x): x is NonNullable<typeof x> => Boolean(x)),
      })).filter((sec) => sec.items.length > 0),
    [roleMap],
  );

  const defaultSection = useMemo(() => {
    if (role === 'doctor') return sections.find((s) => s.id === 'doctor')?.id || sections[0]?.id || 'front-desk';
    return sections[0]?.id || 'front-desk';
  }, [role, sections]);

  const [activeSectionId, setActiveSectionId] = useState<string>(defaultSection);
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string>(() => {
    const sec = sections.find((s) => s.id === defaultSection) ?? sections[0];
    return sec?.items[0]?.id ?? '';
  });
  const [step, setStep] = useState(0);
  const navigate = useNavigate();

  const currentSection = sections.find((s) => s.id === activeSectionId) ?? sections[0];

  const visibleItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return currentSection?.items ?? [];
    return sections
      .flatMap((s) => s.items)
      .filter((w) => w.title.toLowerCase().includes(q) || w.module.toLowerCase().includes(q));
  }, [currentSection, search, sections]);

  const w = visibleItems.find((x) => x.id === selectedId) ?? visibleItems[0];

  const handleSelectSection = (secId: string) => {
    setActiveSectionId(secId);
    setSearch('');
    const sec = sections.find((s) => s.id === secId);
    if (sec?.items[0]) {
      setSelectedId(sec.items[0].id);
      setStep(0);
    }
  };

  const handleSelectWalkthrough = (id: string) => {
    setSelectedId(id);
    setStep(0);
  };

  const safeStep = w ? Math.min(step, w.steps.length - 1) : 0;
  const s = w?.steps[safeStep];

  const handlePinClick = (pinIndex: number) => {
    if (!w || !s) return;
    if (pinIndex === s.pin && safeStep < w.steps.length - 1) {
      setStep(safeStep + 1);
      return;
    }
    const targetStep = w.steps.findIndex((st) => st.screen === s.screen && st.pin === pinIndex);
    if (targetStep !== -1) setStep(targetStep);
  };

  return (
    <div className="flex flex-col gap-3">
      {/* Section Tabs + Search bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2.5">
        <div className="flex flex-wrap gap-1.5">
          {sections.map((sec) => {
            const active = !search.trim() && currentSection?.id === sec.id;
            return (
              <button
                key={sec.id}
                onClick={() => handleSelectSection(sec.id)}
                className={cn(
                  'px-2.5 py-1 rounded-full text-xs font-medium transition-colors',
                  active
                    ? 'bg-primary text-primary-foreground shadow-sm'
                    : 'bg-muted/70 text-muted-foreground hover:bg-muted hover:text-foreground',
                )}
              >
                {sec.label}
                <span className={cn('ml-1.5 text-[10px]', active ? 'opacity-80' : 'opacity-60')}>
                  {sec.items.length}
                </span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-52">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search any guide…"
            className="pl-8 pr-7 h-8 text-xs bg-muted/30"
          />
          {search && (
            <button onClick={() => setSearch('')} className="absolute right-2.5 top-1/2 -translate-y-1/2">
              <X className="h-3.5 w-3.5 text-muted-foreground hover:text-foreground" />
            </button>
          )}
        </div>
      </div>

      {!w || !s ? (
        <div className="text-center py-12 text-muted-foreground">
          <p className="text-sm">No matching walkthroughs found.</p>
        </div>
      ) : (
        <div className="grid md:grid-cols-[230px_1fr] gap-4 h-[calc(100vh-245px)] min-h-[430px] max-h-[560px]">
          {/* Section-ordered numbered topic list */}
          <div className="space-y-1 overflow-y-auto pr-2 border-r border-border/60 h-full">
            <div className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              {search.trim() ? `Search results (${visibleItems.length})` : currentSection?.label}
            </div>
            {visibleItems.map((x, idx) => {
              const active = x.id === w.id;
              return (
                <button
                  key={x.id}
                  onClick={() => handleSelectWalkthrough(x.id)}
                  className={cn(
                    'w-full text-left rounded-lg px-2.5 py-2 text-xs transition-colors flex items-start gap-2',
                    active ? 'bg-primary text-primary-foreground shadow-sm' : 'hover:bg-muted',
                  )}
                >
                  <span
                    className={cn(
                      'shrink-0 w-5 h-5 rounded-full text-[10px] font-semibold flex items-center justify-center mt-0.5',
                      active ? 'bg-primary-foreground/20 text-primary-foreground' : 'bg-muted text-muted-foreground',
                    )}
                  >
                    {idx + 1}
                  </span>
                  <span className="font-medium leading-snug">{x.title}</span>
                </button>
              );
            })}
          </div>

          {/* Interactive SVG + Step instructions side by side */}
          <div className="grid lg:grid-cols-[1.25fr_0.75fr] gap-4 h-full overflow-hidden items-start">
            <div className="flex flex-col gap-2 h-full justify-start">
              <div className="rounded-2xl border border-border bg-muted/20 p-1.5 shadow-sm">
                <Miniature screen={w.screens[s.screen]} active={s.pin} module={w.module} onPinClick={handlePinClick} />
              </div>
              <div className="flex items-center justify-between px-1 text-xs text-muted-foreground">
                <span className="flex items-center gap-1.5">
                  <MousePointerClick className="h-3.5 w-3.5 text-primary shrink-0" />
                  {safeStep < w.steps.length - 1
                    ? 'Click the highlighted area on the screen (or Next) to continue.'
                    : 'Walkthrough complete — click any numbered badge to review.'}
                </span>
                <div className="flex items-center gap-1 shrink-0">
                  {w.steps.map((_, i) => (
                    <button
                      key={i}
                      aria-label={`Go to step ${i + 1}`}
                      onClick={() => setStep(i)}
                      className={cn(
                        'h-1.5 rounded-full transition-all',
                        i === safeStep ? 'w-4 bg-primary' : 'w-1.5 bg-muted-foreground/30 hover:bg-muted-foreground/60',
                      )}
                    />
                  ))}
                </div>
              </div>
            </div>

            <div className="flex flex-col h-full overflow-y-auto pr-1 rounded-xl border border-border bg-card p-3.5">
              <div className="flex items-center justify-between gap-2">
                <Badge variant="secondary" className="w-fit">
                  Step {safeStep + 1} of {w.steps.length}
                </Badge>
                <span className="text-[11px] text-muted-foreground font-medium">{w.module}</span>
              </div>

              <h3 className="text-base font-semibold mt-2.5">{s.title}</h3>
              <p className="mt-1.5 text-sm text-foreground/90 leading-relaxed">{s.click}</p>
              {s.tip && (
                <p className="mt-2 text-xs text-muted-foreground bg-muted/60 rounded-lg px-2.5 py-2 border border-border/50">
                  Tip: {s.tip}
                </p>
              )}

              <div className="mt-3 pt-2.5 border-t border-border/60 flex flex-wrap gap-2">
                <Button variant="outline" size="sm" disabled={safeStep === 0} onClick={() => setStep(safeStep - 1)}>
                  <ChevronLeft className="h-4 w-4 mr-1" />Back
                </Button>
                <Button size="sm" disabled={safeStep === w.steps.length - 1} onClick={() => setStep(safeStep + 1)}>
                  Next<ChevronRight className="h-4 w-4 ml-1" />
                </Button>
                {w.route && (
                  <Button variant="ghost" size="sm" onClick={() => navigate(w.route!)}>
                    Try it on screen
                  </Button>
                )}
              </div>

              <ol className="mt-3 space-y-1 text-xs border-t border-border/40 pt-2.5">
                {w.steps.map((x, i) => (
                  <li key={i}>
                    <button
                      onClick={() => setStep(i)}
                      className={cn(
                        'text-left w-full rounded-md px-2 py-1 transition-colors',
                        i === safeStep
                          ? 'text-primary font-semibold bg-primary/10'
                          : 'text-muted-foreground hover:text-foreground hover:bg-muted/50',
                      )}
                    >
                      {i + 1}. {x.title}
                    </button>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function AskAI({ role }: { role: string }) {
  const [q, setQ] = useState('');
  const [answer, setAnswer] = useState('');
  const [loading, setLoading] = useState(false);
  const ask = async () => {
    if (!q.trim()) return;
    setLoading(true);
    setAnswer('');
    const { data, error } = await supabase.functions.invoke('user-guide-assistant', { body: { question: q, role } });
    setAnswer(error ? 'Could not get an answer right now. Please try again.' : data?.answer || data?.error || 'No answer.');
    setLoading(false);
  };
  return (
    <div className="max-w-2xl space-y-3 h-[calc(100vh-220px)] min-h-[380px] overflow-y-auto">
      <p className="text-sm text-muted-foreground">Ask how to do anything in Medikno, e.g. "How do I reschedule a visit?"</p>
      <div className="flex gap-2">
        <Input value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && ask()} placeholder="How do I…" className="h-10" />
        <Button onClick={ask} disabled={loading}>{loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}</Button>
      </div>
      {answer && <div className="rounded-2xl border border-border bg-card p-4 text-sm whitespace-pre-wrap">{answer}</div>}
    </div>
  );
}

export function InteractiveGuide({ role, reference }: { role: string; reference: React.ReactNode }) {
  return (
    <Tabs defaultValue="walk" className="p-3 sm:p-4">
      <TabsList className="no-print">
        <TabsTrigger value="walk">Step-by-step</TabsTrigger>
        <TabsTrigger value="ref">Feature reference</TabsTrigger>
        <TabsTrigger value="ai"><Sparkles className="h-4 w-4 mr-1" />Ask AI</TabsTrigger>
      </TabsList>
      <TabsContent value="walk" className="pt-3 mt-0"><Walkthroughs role={role} /></TabsContent>
      <TabsContent value="ref" className="pt-3 mt-0">{reference}</TabsContent>
      <TabsContent value="ai" className="pt-3 mt-0"><AskAI role={role} /></TabsContent>
    </Tabs>
  );
}
