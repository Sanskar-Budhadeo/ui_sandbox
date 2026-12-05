import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { DoorOpen, Plus, Trash2, Loader2, BedDouble, AlertCircle } from 'lucide-react';
import { toast } from 'sonner';
import { SharedRoomsControl } from './SharedRoomsControl';

export interface BranchRoomsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  branch: {
    id: string;
    branch_name: string;
    clinic_id?: string | null;
  } | null;
  clinicId?: string;
}

const COMMON_ROOM_TYPES = [
  'Consultation Room',
  'Procedure Room',
  'Treatment Room',
  'Examination Room',
  'Laser Suite',
  'OT / Minor Surgery',
  'Recovery Bay',
  'Waiting Room',
  'Other',
];

export const BranchRoomsDialog: React.FC<BranchRoomsDialogProps> = ({
  open,
  onOpenChange,
  branch,
  clinicId: explicitClinicId,
}) => {
  const queryClient = useQueryClient();
  const [showAddForm, setShowAddForm] = useState(false);
  const [roomName, setRoomName] = useState('');
  const [roomType, setRoomType] = useState('Consultation Room');
  const [capacity, setCapacity] = useState('1');
  const [description, setDescription] = useState('');
  const [sharedRoom, setSharedRoom] = useState(false);

  const branchId = branch?.id;
  const effectiveClinicId = explicitClinicId || branch?.clinic_id;
  const validScope = !!effectiveClinicId && (!branch?.clinic_id || branch.clinic_id === effectiveClinicId);

  // Fetch rooms for this branch
  const {
    data: rooms = [],
    isLoading,
    refetch,
  } = useQuery({
    queryKey: ['branch-rooms', branchId, effectiveClinicId],
    queryFn: async () => {
      if (!branchId || !validScope || !effectiveClinicId) return [];
      const { data, error } = await supabase
        .from('clinic_resources')
        .select('*')
        .or(`branch_id.eq.${branchId},branch_id.is.null`)
        .eq('clinic_id', effectiveClinicId)
        .eq('resource_type', 'room')
        .eq('is_active', true)
        .is('deleted_at', null)
        .order('created_at', { ascending: true });

      if (error) throw error;
      return data || [];
    },
    enabled: !!branchId && validScope && open,
  });

  // Create room mutation
  const createRoomMutation = useMutation({
    mutationFn: async () => {
      if (!branchId) throw new Error('Branch ID is required');
      if (!roomName.trim()) throw new Error('Room name is required');

      const finalClinicId = effectiveClinicId;
      if (!finalClinicId || !validScope) {
        throw new Error('Could not identify clinic for this branch');
      }

      const { data, error } = await supabase
        .from('clinic_resources')
        .insert({
          clinic_id: finalClinicId,
          branch_id: sharedRoom ? null : branchId,
          resource_name: roomName.trim(),
          resource_type: 'room',
          capacity: parseInt(capacity, 10) || 1,
          hourly_cost: 0,
          is_available: true,
          description: description.trim() || roomType,
        })
        .select()
        .single();

      if (error) {
        if (error.message.includes('unique') || error.code === '23505') {
          throw new Error(`A room named "${roomName.trim()}" already exists in this branch.`);
        }
        throw error;
      }
      return data;
    },
    onSuccess: () => {
      toast.success('Room added successfully');
      setRoomName('');
      setDescription('');
      setCapacity('1');
      setShowAddForm(false);
      queryClient.invalidateQueries({ queryKey: ['branch-rooms', branchId] });
      queryClient.invalidateQueries({ queryKey: ['clinic-resources'] });
      queryClient.invalidateQueries({ queryKey: ['wizard-branches'] });
      queryClient.invalidateQueries({ queryKey: ['clinic-branches'] });
    },
    onError: (err: any) => {
      toast.error(err.message || 'Failed to add room');
    },
  });

  // Toggle room availability
  const toggleAvailableMutation = useMutation({
    mutationFn: async ({ id, is_available }: { id: string; is_available: boolean }) => {
      if (!effectiveClinicId || !branchId || !validScope) throw new Error('Select the clinic and branch');
      const { error } = await supabase
        .from('clinic_resources')
        .update({ is_available })
        .eq('id', id).eq('clinic_id', effectiveClinicId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['branch-rooms', branchId] });
      queryClient.invalidateQueries({ queryKey: ['clinic-resources'] });
    },
    onError: (err: any) => {
      toast.error(err.message || 'Failed to update room status');
    },
  });

  // Delete room mutation
  const deleteRoomMutation = useMutation({
    mutationFn: async (id: string) => {
      if (!effectiveClinicId || !branchId || !validScope) throw new Error('Select the clinic and branch');
      const { error } = await supabase
        .from('clinic_resources')
        .delete()
        .eq('id', id).eq('clinic_id', effectiveClinicId).eq('branch_id', branchId);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success('Room deleted');
      queryClient.invalidateQueries({ queryKey: ['branch-rooms', branchId] });
      queryClient.invalidateQueries({ queryKey: ['clinic-resources'] });
      queryClient.invalidateQueries({ queryKey: ['wizard-branches'] });
      queryClient.invalidateQueries({ queryKey: ['clinic-branches'] });
    },
    onError: (err: any) => {
      toast.error(err.message || 'Failed to delete room');
    },
  });

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    createRoomMutation.mutate();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <div className="h-9 w-9 rounded-lg bg-primary/10 flex items-center justify-center text-primary">
              <DoorOpen className="h-5 w-5" />
            </div>
            <div>
              <DialogTitle>Branch Rooms & Service Areas</DialogTitle>
              <DialogDescription>
                Rooms for <span className="font-semibold text-foreground">{branch?.branch_name}</span>
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {effectiveClinicId && validScope && <SharedRoomsControl clinicId={effectiveClinicId} onChanged={() => { refetch(); queryClient.invalidateQueries({ queryKey: ['clinic-resources'] }); }} />}
          {/* Header Action / Add Toggle */}
          <div className="flex items-center justify-between border-b pb-3">
            <div className="text-sm font-medium">
              Configured Rooms ({rooms.length})
            </div>
            {!showAddForm && (
              <Button
                size="sm"
                onClick={async () => { if (effectiveClinicId) { const { data } = await supabase.from('clinics').select('shared_rooms_default').eq('id', effectiveClinicId).single(); setSharedRoom(data?.shared_rooms_default ?? false); } setShowAddForm(true); }}
                className="h-8 gap-1.5"
              >
                <Plus className="h-4 w-4" /> Add Room
              </Button>
            )}
          </div>

          {/* Add Room Form */}
          {showAddForm && (
            <form
              onSubmit={handleCreate}
              className="p-4 rounded-lg border bg-muted/30 space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  New Room Details
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-6 text-xs text-muted-foreground"
                  onClick={() => setShowAddForm(false)}
                >
                  Cancel
                </Button>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="room_name" className="text-xs">
                  Room Name / Number *
                </Label>
                <Input
                  id="room_name"
                  value={roomName}
                  onChange={(e) => setRoomName(e.target.value)}
                  placeholder="e.g., Consultation Room 1, OPD-A, Laser Suite"
                  className="h-9 text-sm"
                  autoFocus
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="room_type" className="text-xs">
                    Room Type
                  </Label>
                  <Select value={roomType} onValueChange={setRoomType}>
                    <SelectTrigger id="room_type" className="h-9 text-sm">
                      <SelectValue placeholder="Select type" />
                    </SelectTrigger>
                    <SelectContent>
                      {COMMON_ROOM_TYPES.map((t) => (
                        <SelectItem key={t} value={t}>
                          {t}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="capacity" className="text-xs">
                    Capacity (Persons)
                  </Label>
                  <Input
                    id="capacity"
                    type="number"
                    min="1"
                    value={capacity}
                    onChange={(e) => setCapacity(e.target.value)}
                    className="h-9 text-sm"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="description" className="text-xs">
                  Notes / Description (Optional)
                </Label>
                <Input
                  id="description"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="e.g. Equipped with exam table and dermatoscope"
                  className="h-9 text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Label className="flex items-center gap-2 mr-auto"><Switch checked={sharedRoom} onCheckedChange={setSharedRoom} />All branches</Label>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setShowAddForm(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={createRoomMutation.isPending || !roomName.trim()}
                >
                  {createRoomMutation.isPending && (
                    <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                  )}
                  Save Room
                </Button>
              </div>
            </form>
          )}

          {/* Rooms List */}
          {isLoading ? (
            <div className="py-8 flex justify-center text-muted-foreground">
              <Loader2 className="h-6 w-6 animate-spin" />
            </div>
          ) : rooms.length === 0 ? (
            <div className="text-center py-8 border border-dashed rounded-lg">
              <BedDouble className="h-10 w-10 text-muted-foreground/40 mx-auto mb-2" />
              <p className="text-sm font-medium text-muted-foreground">
                No rooms added for this branch yet
              </p>
              <p className="text-xs text-muted-foreground/70 mt-1 max-w-xs mx-auto">
                Add consultation or procedure rooms so doctors and staff can book appointments by room.
              </p>
              {!showAddForm && (
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-3 gap-1.5"
                  onClick={() => setShowAddForm(true)}
                >
                  <Plus className="h-3.5 w-3.5" /> Add First Room
                </Button>
              )}
            </div>
          ) : (
            <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
              {rooms.map((room) => (
                <div
                  key={room.id}
                  className="flex items-center justify-between p-3 rounded-lg border bg-card hover:bg-accent/40 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <div className="h-8 w-8 rounded bg-primary/10 flex items-center justify-center text-primary shrink-0">
                      <DoorOpen className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-sm text-foreground">
                          {room.resource_name}
                        </span>
                        {!room.branch_id && <Badge variant="outline">Shared</Badge>}
                        <Badge
                          variant={room.is_available ? 'default' : 'secondary'}
                          className="text-[10px] h-4 px-1.5"
                        >
                          {room.is_available ? 'Available' : 'Unavailable'}
                        </Badge>
                      </div>
                      <div className="flex items-center gap-2 text-xs text-muted-foreground mt-0.5">
                        {room.description && <span>{room.description}</span>}
                        {room.capacity > 1 && (
                          <span className="text-[11px] bg-muted px-1.5 py-0.5 rounded">
                            Cap: {room.capacity}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <Switch checked={!room.branch_id} aria-label={`Share ${room.resource_name} across all branches`} onCheckedChange={async checked => {
                      if (!effectiveClinicId || !branchId) return;
                      const { error } = await supabase.rpc('manage_clinic_room', { p_clinic_id: effectiveClinicId, p_action: 'scope', p_room_id: room.id, p_branch_id: checked ? undefined : branchId });
                      if (error) toast.error(error.message); else { refetch(); queryClient.invalidateQueries({ queryKey: ['clinic-resources'] }); }
                    }} />
                    <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <Switch
                        checked={room.is_available ?? true}
                        onCheckedChange={(checked) =>
                          toggleAvailableMutation.mutate({ id: room.id, is_available: checked })
                        }
                        aria-label="Toggle availability"
                      />
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-destructive hover:bg-destructive/10"
                      onClick={() => {
                        if (window.confirm(`Delete room "${room.resource_name}"?`)) {
                          deleteRoomMutation.mutate(room.id);
                        }
                      }}
                      disabled={deleteRoomMutation.isPending}
                      title="Delete room"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="flex items-start gap-2 p-2.5 rounded bg-blue-50/80 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900 text-xs text-blue-800 dark:text-blue-300">
            <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
            <span>
              Rooms created here are immediately available for appointment bookings, resource scheduling, and doctor consultations across all portals.
            </span>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
