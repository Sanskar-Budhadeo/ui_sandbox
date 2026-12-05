import React, { useMemo, useRef, useState } from 'react';

interface BodyDiagramProps {
  selectedRegion: string | null;
  onRegionSelect: (region: string) => void;
  compact?: boolean;
}

type View = 'front' | 'back';

interface Hotspot {
  id: string;
  x: number;
  y: number;
  rx: number;
  ry: number;
  label: string;
}

const FRONT: Hotspot[] = [
  { id: 'scalp', x: 50, y: 5, rx: 7, ry: 4, label: 'Scalp' },
  { id: 'face', x: 50, y: 12, rx: 7.5, ry: 6, label: 'Face' },
  { id: 'ears', x: 41, y: 12, rx: 2.5, ry: 3, label: 'Ear' },
  { id: 'ears', x: 59, y: 12, rx: 2.5, ry: 3, label: 'Ear' },
  { id: 'neck', x: 50, y: 21, rx: 5, ry: 3.5, label: 'Neck' },
  { id: 'axilla', x: 41, y: 29, rx: 3.5, ry: 3, label: 'Armpit' },
  { id: 'axilla', x: 59, y: 29, rx: 3.5, ry: 3, label: 'Armpit' },
  { id: 'chest', x: 50, y: 33, rx: 8.5, ry: 5, label: 'Chest' },
  { id: 'inframammary', x: 50, y: 41, rx: 8.5, ry: 3, label: 'Under breast' },
  { id: 'abdomen', x: 50, y: 50, rx: 8, ry: 6, label: 'Abdomen' },
  { id: 'arms', x: 34, y: 42, rx: 4.5, ry: 9, label: 'Arm' },
  { id: 'arms', x: 66, y: 42, rx: 4.5, ry: 9, label: 'Arm' },
  { id: 'hands', x: 28, y: 58, rx: 4.5, ry: 4, label: 'Hand' },
  { id: 'hands', x: 72, y: 58, rx: 4.5, ry: 4, label: 'Hand' },
  { id: 'groin', x: 50, y: 60, rx: 6, ry: 4, label: 'Groin' },
  { id: 'legs', x: 45, y: 76, rx: 5, ry: 10, label: 'Leg' },
  { id: 'legs', x: 55, y: 76, rx: 5, ry: 10, label: 'Leg' },
  { id: 'feet', x: 45, y: 92, rx: 4.5, ry: 3.5, label: 'Foot' },
  { id: 'feet', x: 55, y: 92, rx: 4.5, ry: 3.5, label: 'Foot' },
];

const BACK: Hotspot[] = [
  { id: 'scalp', x: 50, y: 10, rx: 8, ry: 8, label: 'Scalp' },
  { id: 'ears', x: 41, y: 13, rx: 2.5, ry: 3, label: 'Ear' },
  { id: 'ears', x: 59, y: 13, rx: 2.5, ry: 3, label: 'Ear' },
  { id: 'neck', x: 50, y: 21, rx: 5, ry: 3.5, label: 'Nape' },
  { id: 'back', x: 50, y: 37, rx: 9, ry: 9, label: 'Back' },
  { id: 'back', x: 50, y: 51, rx: 8, ry: 5, label: 'Lower back' },
  { id: 'arms', x: 34, y: 42, rx: 4.5, ry: 9, label: 'Arm' },
  { id: 'arms', x: 66, y: 42, rx: 4.5, ry: 9, label: 'Arm' },
  { id: 'hands', x: 28, y: 58, rx: 4.5, ry: 4, label: 'Hand' },
  { id: 'hands', x: 72, y: 58, rx: 4.5, ry: 4, label: 'Hand' },
  { id: 'groin', x: 50, y: 62, rx: 6, ry: 4, label: 'Perianal' },
  { id: 'legs', x: 45, y: 76, rx: 5, ry: 10, label: 'Leg' },
  { id: 'legs', x: 55, y: 76, rx: 5, ry: 10, label: 'Leg' },
  { id: 'feet', x: 45, y: 92, rx: 4.5, ry: 3.5, label: 'Heel' },
  { id: 'feet', x: 55, y: 92, rx: 4.5, ry: 3.5, label: 'Heel' },
];

export const BodyDiagram = ({ selectedRegion, onRegionSelect, compact = false }: BodyDiagramProps) => {
  const [view, setView] = useState<View>('front');
  const [focusIndex, setFocusIndex] = useState(0);
  const [hovered, setHovered] = useState<number | null>(null);
  const groupRefs = useRef<(SVGGElement | null)[]>([]);

  const regions = view === 'front' ? FRONT : BACK;

  const selectedLabel = useMemo(
    () => regions.find((r) => r.id === selectedRegion)?.label ?? null,
    [regions, selectedRegion],
  );

  const focusHotspot = (index: number) => {
    const next = (index + regions.length) % regions.length;
    setFocusIndex(next);
    groupRefs.current[next]?.focus();
  };

  const handleKeyDown = (event: React.KeyboardEvent<SVGGElement>, index: number, id: string) => {
    switch (event.key) {
      case 'Enter':
      case ' ':
        event.preventDefault();
        onRegionSelect(id);
        break;
      case 'ArrowRight':
      case 'ArrowDown':
        event.preventDefault();
        focusHotspot(index + 1);
        break;
      case 'ArrowLeft':
      case 'ArrowUp':
        event.preventDefault();
        focusHotspot(index - 1);
        break;
      case 'Home':
        event.preventDefault();
        focusHotspot(0);
        break;
      case 'End':
        event.preventDefault();
        focusHotspot(regions.length - 1);
        break;
      default:
        break;
    }
  };

  const switchView = (v: View) => {
    setView(v);
    setFocusIndex(0);
    setHovered(null);
  };

  return (
    <div className="w-full flex flex-col items-center gap-4">
      {/* Front / Back toggle */}
      <div
        role="tablist"
        aria-label="Body diagram side"
        className="inline-flex rounded-full bg-muted p-1"
      >
        {(['front', 'back'] as View[]).map((v) => (
          <button
            key={v}
            type="button"
            role="tab"
            aria-selected={view === v}
            aria-label={`Show ${v} of body`}
            onClick={() => switchView(v)}
            className={`px-6 py-2 rounded-full text-sm font-semibold capitalize transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background ${
              view === v ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground'
            }`}
          >
            {v}
          </button>
        ))}
      </div>

      <div className="relative w-full flex justify-center rounded-2xl border border-border bg-card p-4">
        <svg
          viewBox="18 -3 64 106"
          role="group"
          aria-label={`${view} view body map. Use arrow keys to move between body areas and Enter to select.`}
          className={compact ? 'h-[52vh] max-h-[440px] w-auto' : 'h-[60vh] max-h-[560px] w-auto'}
        >
          {/* Body silhouette */}
          <g fill="hsl(var(--muted))" stroke="hsl(var(--border))" strokeWidth="0.6" aria-hidden="true">
            <ellipse cx="50" cy="12" rx="8.5" ry="10.5" />
            <rect x="45" y="20" width="10" height="8" rx="2" />
            <path d="M40 28 Q50 25 60 28 L62 46 Q50 49 38 46 Z" />
            <rect x="41" y="46" width="18" height="16" rx="3" />
            {/* arms */}
            <path d="M40 29 L31 46 L27 57 L32 58 L36 47 L42 34 Z" />
            <path d="M60 29 L69 46 L73 57 L68 58 L64 47 L58 34 Z" />
            <circle cx="28.5" cy="59" r="4" />
            <circle cx="71.5" cy="59" r="4" />
            {/* legs */}
            <path d="M43 62 L41 88 L48 88 L49 62 Z" />
            <path d="M57 62 L59 88 L52 88 L51 62 Z" />
            <ellipse cx="45" cy="91" rx="4" ry="3" />
            <ellipse cx="55" cy="91" rx="4" ry="3" />
          </g>

          {/* Interactive hotspots — diagram is the only selector */}
          {regions.map((region, idx) => {
            const active = selectedRegion === region.id;
            const isHovered = hovered === idx;
            return (
              <g
                key={`${region.id}-${idx}`}
                ref={(el) => {
                  groupRefs.current[idx] = el;
                }}
                role="button"
                tabIndex={idx === focusIndex ? 0 : -1}
                aria-pressed={active}
                aria-label={`${region.label}, ${view} view${active ? ' (selected)' : ''}`}
                className="cursor-pointer outline-none [&:focus-visible_.hotspot-focus]:opacity-100"
                onClick={() => onRegionSelect(region.id)}
                onKeyDown={(e) => handleKeyDown(e, idx, region.id)}
                onFocus={() => setFocusIndex(idx)}
                onMouseEnter={() => setHovered(idx)}
                onMouseLeave={() => setHovered(null)}
              >
                {/* Large focus ring for keyboard users */}
                <ellipse
                  className="hotspot-focus opacity-0 transition-opacity pointer-events-none"
                  cx={region.x}
                  cy={region.y}
                  rx={region.rx + 1.8}
                  ry={region.ry + 1.8}
                  fill="none"
                  stroke="hsl(var(--ring))"
                  strokeWidth={1.4}
                  strokeDasharray="2 1.4"
                />
                <ellipse
                  cx={region.x}
                  cy={region.y}
                  rx={region.rx}
                  ry={region.ry}
                  fill="hsl(var(--primary))"
                  fillOpacity={active ? 0.6 : isHovered ? 0.28 : 0.1}
                  stroke="hsl(var(--primary))"
                  strokeWidth={active ? 1.2 : 0.5}
                  strokeOpacity={active ? 1 : 0.4}
                  className="transition-all"
                />
                {(active || isHovered) && (
                  <text
                    x={region.x}
                    y={region.y}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    className={`font-semibold pointer-events-none ${
                      active ? 'fill-primary-foreground' : 'fill-foreground'
                    }`}
                    style={{ fontSize: 2.8 }}
                  >
                    {region.label}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>

      <p aria-live="polite" className="text-xs text-muted-foreground min-h-[1rem]">
        {selectedLabel ? `Selected: ${selectedLabel}` : 'No area selected yet'}
      </p>
    </div>
  );
};
