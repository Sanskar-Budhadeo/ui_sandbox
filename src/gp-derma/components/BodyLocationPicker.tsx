import React, { useState } from 'react';
import { cn } from '@/lib/utils';

interface Region {
  id: string;
  label: string;
  // SVG path or simple shape via JSX
  shape: React.ReactNode;
}

interface BodyLocationPickerProps {
  value: string;
  onChange: (location: string) => void;
}

/**
 * Body region picker — front & back schematic.
 * GP taps a region; the human-readable label populates the lesion location field.
 * Multi-select: tapped regions accumulate into a comma-separated string.
 */
export const BodyLocationPicker: React.FC<BodyLocationPickerProps> = ({ value, onChange }) => {
  const [view, setView] = useState<'front' | 'back'>('front');

  // Parse current value into a Set for toggle support
  const selected = new Set(
    value
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
  );

  const toggle = (label: string) => {
    const next = new Set(selected);
    if (next.has(label)) next.delete(label);
    else next.add(label);
    onChange(Array.from(next).join(', '));
  };

  const isOn = (label: string) => selected.has(label);

  const fill = (label: string) =>
    isOn(label) ? 'hsl(var(--primary))' : 'hsl(var(--muted))';
  const stroke = 'hsl(var(--border))';

  // Common region props
  const region = (label: string) => ({
    onClick: () => toggle(label),
    style: {
      fill: fill(label),
      stroke,
      strokeWidth: 1,
      cursor: 'pointer',
      transition: 'fill 0.15s',
    } as React.CSSProperties,
  });

  return (
    <div className="space-y-3">
      {/* Toggle front / back */}
      <div className="flex items-center justify-center gap-1 p-1 bg-muted rounded-lg w-fit mx-auto">
        {(['front', 'back'] as const).map((side) => (
          <button
            key={side}
            type="button"
            onClick={() => setView(side)}
            className={cn(
              'px-4 py-1.5 text-xs font-medium rounded-md transition-all',
              view === side
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            {side === 'front' ? 'Front' : 'Back'}
          </button>
        ))}
      </div>

      {/* Body SVG */}
      <div className="flex justify-center">
        <svg
          viewBox="0 0 200 380"
          width="180"
          height="340"
          xmlns="http://www.w3.org/2000/svg"
          className="select-none"
        >
          {view === 'front' ? (
            <g>
              {/* Head */}
              <ellipse cx="100" cy="30" rx="22" ry="26" {...region('Face')} />
              <ellipse cx="100" cy="15" rx="18" ry="10" {...region('Scalp')} />
              {/* Neck */}
              <rect x="90" y="55" width="20" height="14" rx="3" {...region('Neck')} />
              {/* Torso - chest */}
              <path
                d="M 65 72 Q 60 80 60 105 L 75 130 L 125 130 L 140 105 Q 140 80 135 72 Z"
                {...region('Chest')}
              />
              {/* Abdomen */}
              <path
                d="M 75 130 L 125 130 L 128 175 Q 100 185 72 175 Z"
                {...region('Abdomen')}
              />
              {/* Shoulders */}
              <ellipse cx="55" cy="80" rx="12" ry="10" {...region('Left shoulder')} />
              <ellipse cx="145" cy="80" rx="12" ry="10" {...region('Right shoulder')} />
              {/* Upper arms */}
              <rect x="42" y="88" width="16" height="50" rx="8" {...region('Left upper arm')} />
              <rect x="142" y="88" width="16" height="50" rx="8" {...region('Right upper arm')} />
              {/* Forearms */}
              <rect x="38" y="140" width="16" height="55" rx="8" {...region('Left forearm')} />
              <rect x="146" y="140" width="16" height="55" rx="8" {...region('Right forearm')} />
              {/* Hands */}
              <ellipse cx="46" cy="205" rx="10" ry="12" {...region('Left hand')} />
              <ellipse cx="154" cy="205" rx="10" ry="12" {...region('Right hand')} />
              {/* Thighs */}
              <rect x="72" y="186" width="22" height="70" rx="10" {...region('Left thigh')} />
              <rect x="106" y="186" width="22" height="70" rx="10" {...region('Right thigh')} />
              {/* Knees */}
              <ellipse cx="83" cy="262" rx="11" ry="8" {...region('Left knee')} />
              <ellipse cx="117" cy="262" rx="11" ry="8" {...region('Right knee')} />
              {/* Lower legs */}
              <rect x="74" y="270" width="18" height="70" rx="8" {...region('Left lower leg')} />
              <rect x="108" y="270" width="18" height="70" rx="8" {...region('Right lower leg')} />
              {/* Feet */}
              <ellipse cx="83" cy="350" rx="12" ry="10" {...region('Left foot')} />
              <ellipse cx="117" cy="350" rx="12" ry="10" {...region('Right foot')} />
            </g>
          ) : (
            <g>
              {/* Head back */}
              <ellipse cx="100" cy="25" rx="22" ry="26" {...region('Back of head')} />
              {/* Neck back */}
              <rect x="90" y="55" width="20" height="14" rx="3" {...region('Posterior neck')} />
              {/* Upper back */}
              <path
                d="M 65 72 Q 60 80 60 105 L 75 130 L 125 130 L 140 105 Q 140 80 135 72 Z"
                {...region('Upper back')}
              />
              {/* Lower back */}
              <path
                d="M 75 130 L 125 130 L 128 175 Q 100 185 72 175 Z"
                {...region('Lower back')}
              />
              {/* Shoulders */}
              <ellipse cx="55" cy="80" rx="12" ry="10" {...region('Left shoulder (back)')} />
              <ellipse cx="145" cy="80" rx="12" ry="10" {...region('Right shoulder (back)')} />
              {/* Arms */}
              <rect x="42" y="88" width="16" height="50" rx="8" {...region('Left upper arm (back)')} />
              <rect x="142" y="88" width="16" height="50" rx="8" {...region('Right upper arm (back)')} />
              <rect x="38" y="140" width="16" height="55" rx="8" {...region('Left forearm (back)')} />
              <rect x="146" y="140" width="16" height="55" rx="8" {...region('Right forearm (back)')} />
              <ellipse cx="46" cy="205" rx="10" ry="12" {...region('Left hand (back)')} />
              <ellipse cx="154" cy="205" rx="10" ry="12" {...region('Right hand (back)')} />
              {/* Buttocks */}
              <ellipse cx="85" cy="190" rx="14" ry="10" {...region('Left buttock')} />
              <ellipse cx="115" cy="190" rx="14" ry="10" {...region('Right buttock')} />
              {/* Thighs back */}
              <rect x="72" y="200" width="22" height="60" rx="10" {...region('Left thigh (back)')} />
              <rect x="106" y="200" width="22" height="60" rx="10" {...region('Right thigh (back)')} />
              {/* Calves */}
              <ellipse cx="83" cy="295" rx="12" ry="35" {...region('Left calf')} />
              <ellipse cx="117" cy="295" rx="12" ry="35" {...region('Right calf')} />
              {/* Heels */}
              <ellipse cx="83" cy="350" rx="12" ry="10" {...region('Left heel')} />
              <ellipse cx="117" cy="350" rx="12" ry="10" {...region('Right heel')} />
            </g>
          )}
        </svg>
      </div>

      {/* Selected chips */}
      {selected.size > 0 && (
        <div className="flex flex-wrap gap-1.5 justify-center">
          {Array.from(selected).map((label) => (
            <button
              key={label}
              type="button"
              onClick={() => toggle(label)}
              className="text-xs px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 transition-colors"
            >
              {label} ×
            </button>
          ))}
        </div>
      )}
      {selected.size === 0 && (
        <p className="text-xs text-muted-foreground text-center">
          Tap a region on the body to mark the lesion location.
        </p>
      )}
    </div>
  );
};

export default BodyLocationPicker;
