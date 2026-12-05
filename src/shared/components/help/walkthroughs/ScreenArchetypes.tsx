import type { ScreenArchetype, WalkScreen } from './types';

const DIALOG_RE = /quick book|edit visit|booking|quick collect|package sale|consent|treatment plan|template rx|manual rx|registration|refund|import|invoice/i;

export function resolveArchetype(screen: WalkScreen): ScreenArchetype {
  if (screen.archetype) return screen.archetype;
  if (/kiosk|patient app/i.test(screen.name)) return 'mobile';
  if (screen.chrome === 'calendar') return 'calendar';
  if (screen.chrome === 'tabs') return 'tabs';
  if (screen.chrome === 'table') return 'table';
  if (/quick book|booking/i.test(screen.name)) return 'booking_sheet';
  if (/quick collect/i.test(screen.name)) return 'collect_sheet';
  if (/edit visit/i.test(screen.name)) return 'edit_visit';
  if (/manual rx|template rx/i.test(screen.name)) return 'rx_dialog';
  if (/dermasheet/i.test(screen.name)) return 'dermasheet';
  return 'form';
}

export function ScreenArchetypeFrame({ screen, archetype }: { screen: WalkScreen; archetype: ScreenArchetype }) {
  if (archetype === 'mobile') return null;

  // Background dimmed calendar when a right-side Sheet (BookingSheet / QuickCollectSheet) is open
  if (archetype === 'booking_sheet' || archetype === 'collect_sheet') {
    return (
      <g>
        {/* Dimmed calendar background on left */}
        <rect x="2" y="36" width="370" height="306" className="fill-muted/60" />
        {[110, 160, 210, 260].map((y) => (
          <line key={y} x1="8" x2="110" y1={y} y2={y} className="stroke-border/60" />
        ))}
        <rect x="12" y="116" width="84" height="32" rx="4" className="fill-primary/15 stroke-primary/30" />
        <rect x="12" y="168" width="84" height="32" rx="4" className="fill-card stroke-border" />
        {/* Dim overlay */}
        <rect x="2" y="36" width="370" height="306" className="fill-foreground/20" />
        {/* Right-side Slide-over Sheet */}
        <rect x="96" y="36" width="276" height="306" rx="8" className="fill-card stroke-border" strokeWidth="1.2" />
        <line x1="96" x2="372" y1="68" y2="68" className="stroke-border" />
        <text x="110" y="54" className="fill-foreground text-[11px] font-semibold">{screen.name}</text>
        <text x="110" y="64" className="fill-muted-foreground text-[7.5px]">
          {screen.subtitle || (archetype === 'booking_sheet' ? 'Wed, Nov 25 · Pick an available time slot' : 'Pending & partial invoices')}
        </text>
        <text x="358" y="54" textAnchor="end" className="fill-muted-foreground text-[10px]">✕</text>
      </g>
    );
  }

  // Centered Dialogs (Edit Visit / Rx Dialog / Form Dialog)
  if (archetype === 'rx_dialog' || archetype === 'edit_visit' || (archetype === 'form' && DIALOG_RE.test(screen.name))) {
    const tabs = screen.tabs || (archetype === 'rx_dialog' ? ['Saved', 'Template', 'AI Generate', 'Voice', 'Manual'] : undefined);
    const activeTab = screen.activeTab ?? 0;
    return (
      <g>
        <rect x="2" y="36" width="370" height="306" className="fill-foreground/15" />
        <rect x="24" y="42" width="328" height="294" rx="10" className="fill-card stroke-border" strokeWidth="1.2" />
        <text x="38" y="59" className="fill-foreground text-[11.5px] font-semibold">{screen.name}</text>
        {screen.subtitle && <text x="38" y="69" className="fill-muted-foreground text-[7.5px]">{screen.subtitle}</text>}
        <text x="340" y="59" textAnchor="end" className="fill-muted-foreground text-[10px]">✕</text>
        <line x1="24" x2="352" y1="73" y2="73" className="stroke-border" />
        {tabs && (
          <g>
            <rect x="36" y="79" width="304" height="20" rx="6" className="fill-muted" />
            {tabs.map((t, i) => {
              const tw = 304 / tabs.length;
              const tx = 36 + i * tw;
              const isAct = i === activeTab;
              return (
                <g key={t}>
                  {isAct && <rect x={tx + 2} y="81" width={tw - 4} height="16" rx="4" className="fill-card stroke-border" />}
                  <text x={tx + tw / 2} y="92" textAnchor="middle" className={isAct ? 'fill-foreground text-[7.5px] font-semibold' : 'fill-muted-foreground text-[7.5px]'}>
                    {t}
                  </text>
                </g>
              );
            })}
          </g>
        )}
      </g>
    );
  }

  // Real Calendar Scheduler Grid
  if (archetype === 'calendar') {
    return (
      <g>
        {/* Page title + toolbar */}
        <text x="16" y="54" className="fill-foreground text-[11.5px] font-semibold">{screen.name}</text>
        <rect x="16" y="62" width="344" height="24" rx="6" className="fill-muted/70 stroke-border" />
        {['Day', 'Week', 'Provider', 'Room'].map((t, i) => (
          <g key={t}>
            {i === 2 && <rect x={20 + i * 42} y="65" width="40" height="18" rx="4" className="fill-card stroke-border" />}
            <text x={40 + i * 42} y="77" textAnchor="middle" className={i === 2 ? 'fill-primary text-[7.5px] font-semibold' : 'fill-muted-foreground text-[7.5px]'}>{t}</text>
          </g>
        ))}
        {/* Column headers */}
        <rect x="16" y="90" width="344" height="20" className="fill-muted/40" />
        {['9:00', '10:00', '11:00', '12:00'].map((t, i) => (
          <g key={t}>
            <text x="18" y={125 + i * 50} className="fill-muted-foreground text-[7px]">{t}</text>
            <line x1="44" x2="360" y1={122 + i * 50} y2={122 + i * 50} className="stroke-border" />
          </g>
        ))}
        {['Dr. Maya', 'Dr. Mehta', 'Room 1'].map((col, i) => (
          <g key={col}>
            <line x1={44 + i * 105} x2={44 + i * 105} y1="90" y2="332" className="stroke-border" />
            <text x={96 + i * 105} y="103" textAnchor="middle" className="fill-foreground text-[8px] font-medium">{col}</text>
          </g>
        ))}
        {/* Ambient background appointment cards */}
        <rect x="152" y="126" width="96" height="40" rx="5" className="fill-muted stroke-border" />
        <text x="158" y="138" className="fill-foreground text-[7.5px] font-medium">Ananya R. · 10:00</text>
        <text x="158" y="149" className="fill-muted-foreground text-[6.5px]">Chemical Peel</text>
        <rect x="257" y="176" width="96" height="40" rx="5" className="fill-muted stroke-border" />
        <text x="263" y="188" className="fill-foreground text-[7.5px] font-medium">Rohan K. · 11:00</text>
        <text x="263" y="199" className="fill-muted-foreground text-[6.5px]">Consultation Room 1</text>
      </g>
    );
  }

  // Real DermaSheet Layout
  if (archetype === 'dermasheet') {
    const tabs = screen.tabs || ['Notes & SOAP', 'Photos', 'Diagnosis', 'Rx', 'Plan'];
    const activeTab = screen.activeTab ?? 0;
    return (
      <g>
        {/* Patient Banner */}
        <rect x="14" y="42" width="348" height="28" rx="6" className="fill-muted/70 stroke-border" />
        <circle cx="28" cy="56" r="8" className="fill-primary/20" />
        <text x="42" y="54" className="fill-foreground text-[9px] font-semibold">Priya Sharma · 29F</text>
        <text x="42" y="64" className="fill-muted-foreground text-[7px]">ID: MK-1042 · Follow-up Consultation</text>
        {/* Clinical Tab Bar */}
        <rect x="14" y="74" width="348" height="20" rx="5" className="fill-muted" />
        {tabs.map((t, i) => {
          const tw = 348 / tabs.length;
          const tx = 14 + i * tw;
          const isAct = i === activeTab;
          return (
            <g key={t}>
              {isAct && <rect x={tx + 2} y="76" width={tw - 4} height="16" rx="4" className="fill-card stroke-border" />}
              <text x={tx + tw / 2} y="87" textAnchor="middle" className={isAct ? 'fill-primary text-[7.5px] font-semibold' : 'fill-muted-foreground text-[7.5px]'}>
                {t}
              </text>
            </g>
          );
        })}
        {/* Right side PatientDocumentsPanel preview */}
        <rect x="256" y="100" width="106" height="196" rx="6" className="fill-muted/35 stroke-border" />
        <text x="264" y="114" className="fill-muted-foreground text-[7.5px] font-semibold uppercase">History & Docs</text>
        <rect x="264" y="122" width="90" height="24" rx="4" className="fill-card stroke-border" />
        <text x="270" y="136" className="fill-foreground text-[7px]">Prev Rx · Nov 12</text>
        <rect x="264" y="152" width="90" height="24" rx="4" className="fill-card stroke-border" />
        <text x="270" y="166" className="fill-foreground text-[7px]">AI Skin Report</text>
      </g>
    );
  }

  // Tabs / Table / Standard Page
  return (
    <g>
      <text x="16" y="56" className="fill-foreground text-[12px] font-semibold">{screen.name}</text>
      {archetype === 'tabs' && screen.tabs?.map((t, i) => (
        <g key={t}>
          <rect x={16 + i * 64} y="66" width="58" height="18" rx="9" className={i === (screen.activeTab ?? 0) ? 'fill-primary/20 stroke-primary/40' : 'fill-muted'} />
          <text x={45 + i * 64} y="78" textAnchor="middle" className="fill-foreground text-[7.5px]">{t}</text>
        </g>
      ))}
      {archetype === 'table' && (
        <g>
          <rect x="16" y="66" width="344" height="20" rx="4" className="fill-muted" />
          {['Patient / Item', 'Status', 'Date', 'Action'].map((t, i) => (
            <text key={t} x={24 + i * 86} y="79" className="fill-muted-foreground text-[7.5px] uppercase">{t}</text>
          ))}
          <text x="16" y="332" className="fill-muted-foreground text-[7px]">Showing 1–10 · ‹ 1 2 3 ›</text>
        </g>
      )}
    </g>
  );
}
