import type { PortalKind } from './types';

const SIDEBAR_MENUS: Record<Exclude<PortalKind, 'kiosk' | 'patient_app'>, string[]> = {
  clinic_admin: [
    'Appointments',
    'Queue & walk-ins',
    'Patients',
    'Billing & invoices',
    'Treatments',
    'Inventory',
    'Reports',
    'Settings',
  ],
  doctor: [
    'Today',
    'Follow-ups',
    'Patients',
    'Case Sheet',
    'Reports',
    'Settings',
  ],
  staff: [
    'Front Desk',
    'Calendar',
    'Follow-ups',
    'Patients',
    'DermaSheet',
    'Billing',
    'Pharmacy',
    'WhatsApp Hub',
  ],
};

export function inferPortal(moduleName: string, screenName: string, explicit?: PortalKind): PortalKind {
  if (explicit) return explicit;
  if (/kiosk/i.test(screenName) || /kiosk/i.test(moduleName)) return 'kiosk';
  if (/patient app/i.test(screenName) || /patient app/i.test(moduleName)) return 'patient_app';
  if (/doctor|dermasheet|manual rx|template rx|analysis|dermatoscope|voice|video consult|photo annotation/i.test(moduleName + ' ' + screenName)) return 'doctor';
  if (/therapist|session/i.test(moduleName + ' ' + screenName)) return 'staff';
  return 'clinic_admin';
}

export function inferActiveNav(portal: PortalKind, moduleName: string, screenName: string, explicit?: string): string {
  if (explicit) return explicit;
  const s = `${moduleName} ${screenName}`.toLowerCase();
  if (portal === 'doctor') {
    if (s.includes('follow')) return 'Follow-ups';
    if (s.includes('dermasheet') || s.includes('rx') || s.includes('treatment') || s.includes('voice') || s.includes('annotation')) return 'Case Sheet';
    if (s.includes('patient')) return 'Patients';
    if (s.includes('report') || s.includes('analysis')) return 'Reports';
    if (s.includes('setting')) return 'Settings';
    return 'Today';
  }
  if (portal === 'staff') {
    if (s.includes('calendar') || s.includes('book') || s.includes('visit') || s.includes('queue')) return 'Calendar';
    if (s.includes('bill') || s.includes('collect') || s.includes('invoice')) return 'Billing';
    if (s.includes('pharm') || s.includes('dispens')) return 'Pharmacy';
    if (s.includes('dermasheet')) return 'DermaSheet';
    if (s.includes('patient')) return 'Patients';
    return 'Front Desk';
  }
  if (s.includes('billing') || s.includes('invoice') || s.includes('collect') || s.includes('refund') || s.includes('wallet') || s.includes('insurance') || s.includes('discount')) return 'Billing & invoices';
  if (s.includes('package') || s.includes('procedure') || s.includes('consent') || s.includes('counselling')) return 'Treatments';
  if (s.includes('inventory') || s.includes('cold chain') || s.includes('dispens') || s.includes('toxin')) return 'Inventory';
  if (s.includes('report') || s.includes('sales') || s.includes('ceo')) return 'Reports';
  if (s.includes('setting') || s.includes('whatsapp') || s.includes('print') || s.includes('room') || s.includes('team')) return 'Settings';
  if (s.includes('patient') || s.includes('registration') || s.includes('import') || s.includes('merge')) return 'Patients';
  if (s.includes('queue')) return 'Queue & walk-ins';
  return 'Appointments';
}

export function PortalChrome({ portal, activeNav }: { portal: PortalKind; activeNav: string }) {
  if (portal === 'kiosk' || portal === 'patient_app') {
    return (
      <g>
        <rect x="8" y="8" width="464" height="334" rx="12" className="fill-foreground/90" />
        <rect x="112" y="14" width="256" height="322" rx="22" className="fill-card stroke-border" strokeWidth="1.5" />
        <rect x="112" y="14" width="256" height="40" rx="22" className="fill-foreground" />
        <rect x="112" y="38" width="256" height="16" className="fill-foreground" />
        <text x="240" y="38" textAnchor="middle" className="fill-primary text-[11px] font-bold">
          {portal === 'kiosk' ? 'Medikno Self Check-in Kiosk' : 'Medikno Patient Portal'}
        </text>
      </g>
    );
  }

  const menu = SIDEBAR_MENUS[portal];
  const portalLabel = portal === 'doctor' ? 'Doctor Portal' : portal === 'staff' ? 'Staff Portal' : 'Clinic Admin';

  return (
    <g>
      {/* Left Sidebar */}
      <rect x="8" y="8" width="94" height="334" rx="12" className="fill-foreground" />
      <text x="18" y="27" className="fill-primary text-[11px] font-bold">Medikno</text>
      <text x="18" y="38" className="fill-background/55 text-[7px] uppercase tracking-wider">{portalLabel}</text>
      {menu.map((item, i) => {
        const active = item === activeNav;
        const y = 48 + i * 24;
        return (
          <g key={item}>
            {active && <rect x="13" y={y} width="84" height="20" rx="6" className="fill-primary/25" />}
            <rect x="19" y={y + 6} width="7" height="7" rx="2" className={active ? 'fill-primary' : 'fill-background/35'} />
            <text x="31" y={y + 13} className={active ? 'fill-primary text-[8.5px] font-semibold' : 'fill-background/70 text-[8.5px]'}>
              {item}
            </text>
          </g>
        );
      })}

      {/* Top Header */}
      <rect x="102" y="8" width="370" height="28" rx="4" className="fill-card" />
      <line x1="102" x2="472" y1="36" y2="36" className="stroke-border" />
      <rect x="110" y="14" width="142" height="16" rx="8" className="fill-muted" />
      <text x="120" y="25" className="fill-muted-foreground text-[7.5px]">Search patient, ID, phone…</text>
      <rect x="336" y="14" width="96" height="16" rx="8" className="fill-muted" />
      <text x="345" y="25" className="fill-foreground text-[7.5px]">Main Branch ▾</text>
      <circle cx="452" cy="22" r="8" className="fill-primary/25" />
      <text x="452" y="25" textAnchor="middle" className="fill-primary text-[7.5px] font-bold">DR</text>
    </g>
  );
}
