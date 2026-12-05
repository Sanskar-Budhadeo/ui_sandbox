import React, { useState } from 'react';
import { FACIAL_ZONES, type DigitalTwinPin } from '@/hooks/useDigitalTwin';
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from '@/components/ui/tooltip';

interface FacialZoneDiagramProps {
  pins: DigitalTwinPin[];
  selectedZone: string | null;
  onZoneClick: (zoneId: string) => void;
  onPinClick?: (pin: DigitalTwinPin) => void;
  onAddPin?: (zoneId: string, x: number, y: number) => void;
  referenceImageUrl?: string | null;
  imageOpacity?: number;
}

const ZONE_PATHS: Record<string, { path: string; cx: number; cy: number }> = {
  forehead:         { path: 'M 80 60 Q 150 30 220 60 L 220 100 Q 150 80 80 100 Z', cx: 150, cy: 75 },
  glabella:         { path: 'M 125 100 Q 150 90 175 100 L 175 125 Q 150 115 125 125 Z', cx: 150, cy: 110 },
  temple_left:      { path: 'M 55 70 Q 55 50 80 60 L 80 120 Q 55 110 55 70 Z', cx: 67, cy: 90 },
  temple_right:     { path: 'M 245 70 Q 245 50 220 60 L 220 120 Q 245 110 245 70 Z', cx: 233, cy: 90 },
  periorbital_left: { path: 'M 85 110 Q 115 100 130 115 Q 115 135 85 130 Z', cx: 107, cy: 118 },
  periorbital_right:{ path: 'M 215 110 Q 185 100 170 115 Q 185 135 215 130 Z', cx: 193, cy: 118 },
  nasal_bridge:     { path: 'M 138 125 L 162 125 L 160 170 L 140 170 Z', cx: 150, cy: 148 },
  nasal_tip:        { path: 'M 132 170 Q 150 195 168 170 Q 160 180 140 180 Z', cx: 150, cy: 180 },
  malar_left:       { path: 'M 60 130 Q 85 125 120 145 Q 100 185 65 175 Z', cx: 85, cy: 155 },
  malar_right:      { path: 'M 240 130 Q 215 125 180 145 Q 200 185 235 175 Z', cx: 215, cy: 155 },
  nasolabial_left:  { path: 'M 115 185 Q 130 175 135 200 L 125 225 Q 110 210 115 185 Z', cx: 123, cy: 200 },
  nasolabial_right: { path: 'M 185 185 Q 170 175 165 200 L 175 225 Q 190 210 185 185 Z', cx: 177, cy: 200 },
  perioral:         { path: 'M 120 225 Q 150 215 180 225 Q 180 255 150 260 Q 120 255 120 225 Z', cx: 150, cy: 240 },
  mentum:           { path: 'M 115 260 Q 150 265 185 260 Q 185 310 150 320 Q 115 310 115 260 Z', cx: 150, cy: 290 },
};

export const FacialZoneDiagram: React.FC<FacialZoneDiagramProps> = ({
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
    const zone = FACIAL_ZONES.find(z => z.id === zoneId);
    return zone?.color || '#6b7280';
  };

  const zonePinCounts = pins.reduce((acc, pin) => {
    acc[pin.zone_id] = (acc[pin.zone_id] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  const handleSvgClick = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!selectedZone || !onAddPin) return;
    const svg = e.currentTarget;
    const rect = svg.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 300;
    const y = ((e.clientY - rect.top) / rect.height) * 400;
    onAddPin(selectedZone, x, y);
  };

  const hasPhoto = !!referenceImageUrl;

  return (
    <TooltipProvider>
      <div className="relative w-full max-w-[300px] mx-auto">
        <svg
          viewBox="0 0 300 400"
          className="w-full h-auto"
          onClick={handleSvgClick}
        >
          <defs>
            <clipPath id="face-clip">
              <ellipse cx="150" cy="190" rx="110" ry="145" />
            </clipPath>
          </defs>

          {/* Face outline */}
          <ellipse
            cx="150" cy="190" rx="110" ry="145"
            fill="none"
            stroke="hsl(var(--border))"
            strokeWidth="1.5"
            opacity="0.5"
          />

          {/* Reference photo clipped to face shape */}
          {referenceImageUrl && (
            <image
              href={referenceImageUrl}
              x="40" y="45" width="220" height="290"
              clipPath="url(#face-clip)"
              preserveAspectRatio="xMidYMid slice"
              opacity={imageOpacity}
            />
          )}

          {/* Zones */}
          {Object.entries(ZONE_PATHS).map(([zoneId, { path, cx, cy }]) => {
            const isSelected = selectedZone === zoneId;
            const isHovered = hoveredZone === zoneId;
            const color = getZoneColor(zoneId);
            const pinCount = zonePinCounts[zoneId] || 0;

            // When photo is visible, reduce default zone opacity so photo shows through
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
                      onClick={(e) => { e.stopPropagation(); onZoneClick(zoneId); }}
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
                  <p className="font-medium">{FACIAL_ZONES.find(z => z.id === zoneId)?.label}</p>
                  {pinCount > 0 && <p className="text-xs text-muted-foreground">{pinCount} pin(s)</p>}
                </TooltipContent>
              </Tooltip>
            );
          })}

          {/* Individual pins in selected zone */}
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
