import type { Pin, PinKind, WalkScreen } from './types';
import { PortalChrome, inferActiveNav, inferPortal } from './PortalChrome';
import { ScreenArchetypeFrame, resolveArchetype } from './ScreenArchetypes';

const kindOf = (p: Pin): PinKind => {
  if (p.kind) return p.kind;
  const l = p.label;
  if (/^(save|book|collect|confirm|activate|invite|import|send|get token|apply|complete|export|release|finish|start|check|run|capture|upload|new|add|refund|mark|request|back|download|book anyway|\+ |view \/ edit)/i.test(l) || /& book|& print|save to/i.test(l)) return 'button';
  if (/toggle|whatsapp|overlap|reminders|auto-send|opt-out|auto-assign/i.test(l)) return 'toggle';
  if (/tile|appointment/i.test(l)) return 'tile';
  if (/tab/i.test(l)) return 'tab';
  if (/list|table|card|items|lines|sessions|view|templates|queue|status|invoice|column|services/i.test(l)) return 'list';
  if (/photo|scope|camera/i.test(l)) return 'camera';
  return 'input';
};

function PinBody({ p, k, on }: { p: Pin; k: PinKind; on: boolean }) {
  const mid = p.y + p.h / 2 + 3.5;

  if (k === 'button') {
    return (
      <>
        <rect
          x={p.x}
          y={p.y}
          width={p.w}
          height={p.h}
          rx="6"
          className={on ? 'fill-primary stroke-primary' : 'fill-primary/35'}
          strokeWidth={on ? 1.5 : 0}
        />
        <text x={p.x + p.w / 2} y={mid} textAnchor="middle" className="fill-primary-foreground text-[9.5px] font-semibold">
          {p.label}
        </text>
      </>
    );
  }

  if (k === 'tab') {
    return (
      <>
        <rect
          x={p.x}
          y={p.y}
          width={p.w}
          height={p.h}
          rx="5"
          className={on ? 'fill-primary/15 stroke-primary' : 'fill-muted stroke-border'}
          strokeWidth={on ? 1.8 : 1}
        />
        <text x={p.x + p.w / 2} y={mid} textAnchor="middle" className={on ? 'fill-primary text-[9px] font-semibold' : 'fill-foreground text-[9px]'}>
          {p.label}
        </text>
      </>
    );
  }

  if (k === 'tile') {
    return (
      <>
        <rect
          x={p.x}
          y={p.y}
          width={p.w}
          height={p.h}
          rx="5"
          className={on ? 'fill-primary/15 stroke-primary' : 'fill-card stroke-border'}
          strokeWidth={on ? 2 : 1}
        />
        <rect x={p.x} y={p.y} width="4" height={p.h} rx="2" className="fill-primary" />
        <text x={p.x + 10} y={p.y + 13} className="fill-foreground text-[8.5px] font-semibold">{p.label}</text>
        <text x={p.x + 10} y={p.y + 24} className="fill-muted-foreground text-[7px]">{p.value || '1:00 PM · Follow-up'}</text>
      </>
    );
  }

  const box = (
    <rect
      x={p.x}
      y={p.y}
      width={p.w}
      height={p.h}
      rx="5"
      className={on ? 'fill-primary/10 stroke-primary' : 'fill-muted/70 stroke-border'}
      strokeWidth={on ? 1.8 : 1}
    />
  );

  if (k === 'toggle') {
    return (
      <>
        {box}
        <text x={p.x + 8} y={mid} className="fill-foreground text-[9px]">{p.label}</text>
        <rect x={p.x + p.w - 40} y={p.y + p.h / 2 - 7} width="26" height="14" rx="7" className={on ? 'fill-primary' : 'fill-muted-foreground/40'} />
        <circle cx={p.x + p.w - (on ? 21 : 33)} cy={p.y + p.h / 2} r="5" className="fill-card" />
      </>
    );
  }

  if (k === 'list' || k === 'card') {
    return (
      <>
        {box}
        <rect x={p.x + 6} y={p.y + 6} width="3" height={p.h - 12} rx="1.5" className="fill-primary" />
        <text x={p.x + 15} y={p.y + 14} className="fill-foreground text-[8.5px] font-medium">{p.label}</text>
        <text x={p.x + 15} y={p.y + 24} className="fill-muted-foreground text-[7px]">{p.value || 'Click to select or edit'}</text>
        <rect x={p.x + p.w - 58} y={p.y + 8} width="42" height="14" rx="6" className="fill-primary/15" />
        <text x={p.x + p.w - 37} y={p.y + 18} textAnchor="middle" className="fill-primary text-[7px] font-medium">Open</text>
      </>
    );
  }

  if (k === 'camera') {
    return (
      <>
        {box}
        <circle cx={p.x + 18} cy={p.y + p.h / 2} r="7" className="fill-none stroke-primary" strokeWidth="1.5" />
        <circle cx={p.x + 18} cy={p.y + p.h / 2} r="2.5" className="fill-primary" />
        <text x={p.x + 32} y={mid} className="fill-foreground text-[9px]">{p.label}</text>
      </>
    );
  }

  return (
    <>
      {box}
      <text x={p.x + 8} y={p.y + 11} className="fill-muted-foreground text-[7px] uppercase">{p.label}</text>
      {p.value ? (
        <text x={p.x + 8} y={p.y + 22} className="fill-foreground text-[8.5px]">{p.value}</text>
      ) : (
        <rect x={p.x + 8} y={p.y + 17} width={Math.min(p.w * 0.52, 120)} height="5" rx="2.5" className="fill-muted-foreground/25" />
      )}
      <path d={`M${p.x + p.w - 24} ${p.y + p.h / 2 - 2} l3.5 3.5 l3.5 -3.5`} className="fill-none stroke-muted-foreground" strokeWidth="1.3" />
    </>
  );
}

export function Miniature({
  screen,
  active,
  module = '',
  onPinClick,
}: {
  screen: WalkScreen;
  active: number;
  module?: string;
  onPinClick?: (pinIndex: number) => void;
}) {
  const portal = inferPortal(module, screen.name, screen.portal);
  const activeNav = inferActiveNav(portal, module, screen.name, screen.activeNav);
  const archetype = resolveArchetype(screen);
  const mobile = portal === 'kiosk' || portal === 'patient_app';

  return (
    <svg viewBox="0 0 480 350" className="w-full h-auto rounded-2xl select-none" role="img" aria-label={`${screen.name} interactive screen`}>
      <rect width="480" height="350" rx="16" className="fill-foreground" />
      <rect x="8" y="8" width="464" height="334" rx="12" className="fill-background" />

      <PortalChrome portal={portal} activeNav={activeNav} />

      <g transform={mobile ? 'translate(120 0) scale(0.6 1)' : 'translate(100 0)'}>
        <ScreenArchetypeFrame screen={screen} archetype={archetype} />

        {screen.pins.map((p, i) => {
          const on = i === active;
          const k = kindOf(p);
          return (
            <g
              key={i}
              opacity={on ? 1 : 0.62}
              className={on && onPinClick ? 'cursor-pointer' : onPinClick ? 'cursor-pointer hover:opacity-90' : undefined}
              onClick={onPinClick ? () => onPinClick(i) : undefined}
            >
              {on && (
                <rect
                  x={p.x - 3}
                  y={p.y - 3}
                  width={p.w + 6}
                  height={p.h + 6}
                  rx="8"
                  className="fill-none stroke-primary/45 animate-pulse"
                  strokeWidth="2"
                />
              )}
              <PinBody p={p} k={k} on={on} />
              <circle cx={p.x + p.w - 4} cy={p.y + 4} r="9" className={on ? 'fill-primary' : 'fill-muted-foreground/80'} />
              <text x={p.x + p.w - 4} y={p.y + 7.5} textAnchor="middle" className="fill-primary-foreground text-[9.5px] font-bold">
                {i + 1}
              </text>
            </g>
          );
        })}
      </g>
    </svg>
  );
}
