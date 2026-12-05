import React from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { MapPin, RotateCcw, Microscope, ChevronRight } from 'lucide-react';
import { useMobileDetection } from '@/hooks/useMobileDetection';
import { motion, AnimatePresence } from 'framer-motion';
import type { DigitalTwinPin } from '@/hooks/useDigitalTwin';

interface ZonePanelProps {
  zones: { id: string; label: string; color: string }[];
  pins: DigitalTwinPin[];
  selectedZone: string | null;
  selectedZoneLabel: string | undefined;
  onZoneSelect: (zoneId: string | null) => void;
  onPinClick: (pin: DigitalTwinPin) => void;
  onAddPin: () => void;
  onDermascope: () => void;
}

export const ZonePanel: React.FC<ZonePanelProps> = ({
  zones, pins, selectedZone, selectedZoneLabel,
  onZoneSelect, onPinClick, onAddPin, onDermascope,
}) => {
  const { isMobile } = useMobileDetection();

  // Mobile: horizontal chip bar
  if (isMobile && !selectedZone) {
    return (
      <div className="flex gap-2 overflow-x-auto pb-2 px-1 scrollbar-hide">
        {zones.map((zone, i) => {
          const count = pins.filter(p => p.zone_id === zone.id).length;
          return (
            <motion.button
              key={zone.id}
              onClick={() => onZoneSelect(zone.id)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-full border border-border/50 bg-card/80 backdrop-blur-sm shrink-0 hover:shadow-md transition-shadow"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.03 }}
            >
              <div className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: zone.color }} />
              <span className="text-xs font-medium whitespace-nowrap">{zone.label}</span>
              {count > 0 && (
                <Badge variant="secondary" className="text-[10px] h-4 px-1 min-w-[16px]">{count}</Badge>
              )}
            </motion.button>
          );
        })}
      </div>
    );
  }

  return (
    <ScrollArea className="h-full">
      <AnimatePresence mode="wait">
        {!selectedZone ? (
          <motion.div
            className="space-y-1"
            key="zone-list"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, x: -20 }}
          >
            {zones.map((zone, i) => {
              const count = pins.filter(p => p.zone_id === zone.id).length;
              return (
                <motion.button
                  key={zone.id}
                  onClick={() => onZoneSelect(zone.id)}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-accent/40 hover:shadow-sm hover:-translate-y-px transition-all text-left group"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.03 }}
                >
                  <div className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: zone.color }} />
                  <span className="text-sm flex-1">{zone.label}</span>
                  {count > 0 && (
                    <Badge variant="secondary" className="text-xs">{count}</Badge>
                  )}
                  <ChevronRight className="h-3.5 w-3.5 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                </motion.button>
              );
            })}
          </motion.div>
        ) : (
          <motion.div
            className="space-y-3"
            key="zone-detail"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 20 }}
          >
            <Button variant="ghost" size="sm" onClick={() => onZoneSelect(null)} className="mb-1">
              <RotateCcw className="h-3 w-3 mr-1" /> All Zones
            </Button>
            <p className="text-xs text-muted-foreground mb-2">
              Selected: <span className="font-medium text-foreground">{selectedZoneLabel}</span>
            </p>
            {pins.filter(p => p.zone_id === selectedZone).length === 0 ? (
              <div className="text-center py-6 space-y-2">
                <p className="text-sm text-muted-foreground">No pins in this zone</p>
                <div className="flex gap-2 justify-center">
                  <Button size="sm" variant="outline" onClick={onAddPin}>
                    <MapPin className="h-3 w-3 mr-1" /> Add Pin
                  </Button>
                  <Button size="sm" variant="outline" onClick={onDermascope}>
                    <Microscope className="h-3 w-3 mr-1" /> Dermascope
                  </Button>
                </div>
              </div>
            ) : (
              pins.filter(p => p.zone_id === selectedZone).map((pin, i) => (
                <motion.div
                  key={pin.id}
                  className="p-3 rounded-lg border border-border/50 hover:bg-accent/30 hover:shadow-sm cursor-pointer transition-all"
                  onClick={() => onPinClick(pin)}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.05 }}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium">{pin.label}</span>
                    <Badge variant="outline" className="text-xs capitalize">
                      {pin.pin_type.replace('_', ' ')}
                    </Badge>
                  </div>
                  {pin.linked_image_url && (
                    <img
                      src={pin.linked_image_url}
                      alt="Dermascope"
                      className="w-full h-20 rounded mt-2 object-cover border border-border/50 hover:scale-[1.02] transition-transform"
                    />
                  )}
                  {pin.description && (
                    <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{pin.description}</p>
                  )}
                  {pin.severity && (
                    <Badge variant="secondary" className="mt-1 text-xs capitalize">{pin.severity}</Badge>
                  )}
                </motion.div>
              ))
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </ScrollArea>
  );
};
