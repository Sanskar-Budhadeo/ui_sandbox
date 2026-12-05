import { useEffect, useState } from 'react';
import { format } from 'date-fns';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import type { PlannedSlot, RoomOption } from '@/lib/booking/serviceRoomBooking';

interface Props {
  open: boolean;
  slots: PlannedSlot[];
  rooms: RoomOption[];
  busyRoomIds: Set<string>;
  onCancel: () => void;
  onConfirm: (choice: Record<string, string | null>) => void;
}

/** Asks which room to use for services with no mapped room (or a busy one). */
export function ServiceRoomPickerDialog({ open, slots, rooms, busyRoomIds, onCancel, onConfirm }: Props) {
  const [choice, setChoice] = useState<Record<string, string>>({});
  const [dialogContainer, setDialogContainer] = useState<HTMLDivElement | null>(null);

  useEffect(() => {
    if (open) setChoice({});
  }, [open]);

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) onCancel(); }}>
      <DialogContent
        ref={setDialogContainer}
        elevated
        overlayClassName="!z-[210]"
        className="max-w-md !z-[211] overflow-visible"
        onPointerDownOutside={(e) => e.preventDefault()}
        onInteractOutside={(e) => e.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle>Choose a room</DialogTitle>
          <DialogDescription>These services have no free room set. Pick one so the room is blocked for the visit.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          {slots.map((s) => {
            const mappedBusy = s.mappedRoomId && busyRoomIds.has(s.mappedRoomId);
            return (
              <div key={s.service.procedureId} className="space-y-1.5 rounded-lg border p-3">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium">{s.service.name}</span>
                  <span className="text-muted-foreground">{format(s.start, 'h:mm a')} – {format(s.end, 'h:mm a')}</span>
                </div>
                {mappedBusy && <p className="text-xs text-destructive">Its usual room is already booked at this time.</p>}
                <Select value={choice[s.service.procedureId] || ''} onValueChange={(v) => setChoice((p) => ({ ...p, [s.service.procedureId]: v }))}>
                  <SelectTrigger className="h-10"><SelectValue placeholder="Select room" /></SelectTrigger>
                  <SelectContent container={dialogContainer} className="z-[250]" collisionPadding={8}>
                    {rooms.map((r) => (
                      <SelectItem key={r.id} value={r.id}>{r.name}{busyRoomIds.has(r.id) ? ' (busy)' : ''}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            );
          })}
          {rooms.length === 0 && <p className="text-sm text-muted-foreground">No rooms are set up for this branch.</p>}
        </div>
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => onConfirm({})}>Skip room</Button>
          <Button onClick={() => onConfirm(choice)} disabled={slots.some((s) => !choice[s.service.procedureId])}>Book room</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
