import React, { useState } from 'react';
import { SCALP_ZONES, type DigitalTwinPin } from '@/hooks/useDigitalTwin';
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from '@/components/ui/tooltip';

interface ScalpZoneDiagramProps {
  pins: DigitalTwinPin[];
  selectedZone: string | null;
  onZoneClick: (zoneId: string) => void;
  onPinClick?: (pin: DigitalTwinPin) => void;
  onAddPin?: (zoneId: string, x: number, y: number) => void;
  referenceImageUrl?: string | null;
  imageOpacity?: number;
}

const SCALP_PATHS: Record<string, { path: string; cx: number; cy: number }> = {
  frontal:        { path: 'M 100 50 Q 150 20 200 50 L 195 110 Q 150 95 105 110 Z', cx: 150, cy: 75 },
  vertex:         { path: 'M 105 110 Q 150 95 195 110 Q 195 175 150 185 Q 105 175 105 110 Z', cx: 150, cy: 145 },
  parietal_left:  { path: 'M 50 80 Q 60 50 100 50 L 105 175 Q 60 165 50 80 Z', cx: 78, cy: 120 },
  parietal_right: { path: 'M 250 80 Q 240 50 200 50 L 195 175 Q 240 165 250 80 Z', cx: 222, cy: 120 },
  occipital:      { path: 'M 105 175 Q 150 185 195 175 Q 210 240 150 260 Q 90 240 105 175 Z', cx: 150, cy: 215 },
  temporal:       { path: 'M 50 80 L 55 160 Q 70 180 90 190 L 105 175 Q 60 165 50 80 Z M 250 80 L 245 160 Q 230 180 210 190 L 195 175 Q 240 165 250 80 Z', cx: 150, cy: 270 },
};

export const ScalpZoneDiagram: React.FC<ScalpZoneDiagramProps> = ({
  pins,
  selectedZone,
  onZoneClick,
  onPinClick,
  onAddPin,
  referenceImageUrl,
  imageOpacity = 0.5,
}) => {
  const [hoveredZone, setHoveredZone] = useState<string | null>(null);

  const getZoneColor = (zoneId: string) => {
    const zone = SCALP_ZONES.find(z => z.id === zoneId);
    return zone?.color || '#6b7280';
  };

  const zonePinCounts = pins.reduce((acc, pin) => {
    acc[pin.zone_id] = (acc[pin.zone_id] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  const hasPhoto = !!referenceImageUrl;

  return (
    <TooltipProvider>
      <div className="relative w-full max-w-[300px] mx-auto">
        <svg viewBox="0 0 300 300" className="w-full h-auto">
          <defs>
            <clipPath id="scalp-clip">
              <ellipse cx="150" cy="150" rx="120" ry="130" />
            </clipPath>
          </defs>

          {/* Scalp outline */}
          <ellipse
            cx="150" cy="150" rx="120" ry="130"
            fill="none"
            stroke="hsl(var(--border))"
            strokeWidth="1.5"
            opacity="0.5"
          />

          {/* Reference photo clipped to scalp shape */}
          {referenceImageUrl && (
            <image
              href={referenceImageUrl}
              x="30" y="20" width="240" height="260"
              clipPath="url(#scalp-clip)"
              preserveAspectRatio="xMidYMid slice"
              opacity={imageOpacity}
            />
          )}

          {Object.entries(SCALP_PATHS).map(([zoneId, { path, cx, cy }]) => {
            const isSelected = selectedZone === zoneId;
            const isHovered = hoveredZone === zoneId;
            const color = getZoneColor(zoneId);
            const pinCount = zonePinCounts[zoneId] || 0;

            const baseFillOpacity = hasPhoto ? 0.05 : 0.1;
            const fillOpacity = isSelected ? 0.45 : isHovered ? 0.3 : baseFillOpacity;

            return (
              <Tooltip key={zoneId}>
                <TooltipTrigger asChild>
                  <g>
                    <path
                      d={path}
                      fill={color}
                      fillOpacity={fillOpacity}
                      stroke={color}
                      strokeWidth={isSelected ? 2 : 1}
                      strokeOpacity={isSelected ? 1 : hasPhoto ? 0.7 : 0.5}
                      className="cursor-pointer transition-all duration-200"
                      onClick={() => onZoneClick(zoneId)}
                      onMouseEnter={() => setHoveredZone(zoneId)}
                      onMouseLeave={() => setHoveredZone(null)}
                    />
                    {pinCount > 0 && (
                      <>
                        <circle cx={cx} cy={cy} r="10" fill={color} opacity="0.9" />
                        <text x={cx} y={cy + 4} textAnchor="middle" fill="white" fontSize="10" fontWeight="bold">
                          {pinCount}
                        </text>
                      </>
                    )}
                  </g>
                </TooltipTrigger>
                <TooltipContent>
                  <p className="font-medium">{SCALP_ZONES.find(z => z.id === zoneId)?.label}</p>
                  {pinCount > 0 && <p className="text-xs text-muted-foreground">{pinCount} pin(s)</p>}
                </TooltipContent>
              </Tooltip>
            );
          })}

          {selectedZone && pins
            .filter(p => p.zone_id === selectedZone)
            .map((pin) => (
              <Tooltip key={pin.id}>
                <TooltipTrigger asChild>
                  <circle
                    cx={Number(pin.x)}
                    cy={Number(pin.y)}
                    r="5"
                    fill={getZoneColor(pin.zone_id)}
                    stroke="white"
                    strokeWidth="1.5"
                    className="cursor-pointer animate-pulse"
                    onClick={(e) => { e.stopPropagation(); onPinClick?.(pin); }}
                  />
                </TooltipTrigger>
                <TooltipContent>
                  <p className="font-medium">{pin.label}</p>
                  <p className="text-xs text-muted-foreground capitalize">{pin.pin_type.replace('_', ' ')}</p>
                </TooltipContent>
              </Tooltip>
            ))}
        </svg>
      </div>
    </TooltipProvider>
  );
};
