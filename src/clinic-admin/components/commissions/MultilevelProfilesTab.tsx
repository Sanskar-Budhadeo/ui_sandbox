import { useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Plus, Pencil, Trash2, Loader2, Layers } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useToast } from '@/hooks/use-toast';
import { useClinicAdminAuth } from '../../hooks/useClinicAdminAuth';
import ProfileLevelDialog, { LevelFormValues } from './ProfileLevelDialog';

export default function MultilevelProfilesTab() {
  const { clinicId } = useClinicAdminAuth();
  const { toast } = useToast();
  const qc = useQueryClient();

  const [selectedProfileId, setSelectedProfileId] = useState<string>('');
  const [profileDialogOpen, setProfileDialogOpen] = useState(false);
  const [newProfileName, setNewProfileName] = useState('');
  const [levelDialogOpen, setLevelDialogOpen] = useState(false);
  const [editingLevel, setEditingLevel] = useState<LevelFormValues | undefined>();

  const { data: profiles = [] } = useQuery({
    queryKey: ['commission-profiles', clinicId],
    queryFn: async () => {
      if (!clinicId) return [];
      const { data, error } = await supabase
        .from('commission_profiles')
        .select('*')
        .eq('clinic_id', clinicId)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data || [];
    },
    enabled: !!clinicId,
  });

  const { data: levels = [], isLoading: levelsLoading } = useQuery({
    queryKey: ['commission-profile-levels', selectedProfileId],
    queryFn: async () => {
      if (!selectedProfileId) return [];
      const { data, error } = await supabase
        .from('commission_profile_levels')
        .select('*')
        .eq('profile_id', selectedProfileId)
        .order('level_number');
      if (error) throw error;
      return data || [];
    },
    enabled: !!selectedProfileId,
  });

  const createProfile = useMutation({
    mutationFn: async () => {
      if (!clinicId || !newProfileName.trim()) throw new Error('Name required');
      const { data, error } = await supabase
        .from('commission_profiles')
        .insert({ clinic_id: clinicId, profile_name: newProfileName.trim() })
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      toast({ title: 'Profile created' });
      setProfileDialogOpen(false);
      setNewProfileName('');
      setSelectedProfileId(data.id);
      qc.invalidateQueries({ queryKey: ['commission-profiles'] });
    },
    onError: (e: any) => toast({ title: 'Failed', description: e.message, variant: 'destructive' }),
  });

  const deleteProfile = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('commission_profiles').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast({ title: 'Profile deleted' });
      setSelectedProfileId('');
      qc.invalidateQueries({ queryKey: ['commission-profiles'] });
    },
  });

  const saveLevel = useMutation({
    mutationFn: async (values: LevelFormValues) => {
      // Overlap check
      const overlap = levels.find(
        (l: any) =>
          l.id !== values.id &&
          !(values.end_amount < Number(l.start_amount) || values.start_amount > Number(l.end_amount))
      );
      if (overlap) throw new Error(`Range overlaps with "${overlap.level_name}" (${overlap.start_amount}–${overlap.end_amount})`);

      const payload = {
        profile_id: selectedProfileId,
        level_name: values.level_name,
        level_number: values.level_number,
        commission_percent: values.commission_percent,
        start_amount: values.start_amount,
        end_amount: values.end_amount,
      };
      if (values.id) {
        const { error } = await supabase.from('commission_profile_levels').update(payload).eq('id', values.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('commission_profile_levels').insert(payload);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      toast({ title: 'Level saved' });
      setLevelDialogOpen(false);
      setEditingLevel(undefined);
      qc.invalidateQueries({ queryKey: ['commission-profile-levels', selectedProfileId] });
    },
    onError: (e: any) => toast({ title: 'Failed', description: e.message, variant: 'destructive' }),
  });

  const deleteLevel = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('commission_profile_levels').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast({ title: 'Level deleted' });
      qc.invalidateQueries({ queryKey: ['commission-profile-levels', selectedProfileId] });
    },
  });

  return (
    <div className="space-y-4">
      <div className="flex items-end gap-3">
        <div className="flex-1 max-w-md">
          <label className="text-sm font-medium">Select Profile</label>
          <Select value={selectedProfileId} onValueChange={setSelectedProfileId}>
            <SelectTrigger>
              <SelectValue placeholder={profiles.length ? 'Choose a profile' : 'No profiles yet'} />
            </SelectTrigger>
            <SelectContent>
              {profiles.map((p: any) => (
                <SelectItem key={p.id} value={p.id}>{p.profile_name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <Button onClick={() => setProfileDialogOpen(true)}>
          <Plus className="h-4 w-4 mr-2" /> Add Profile
        </Button>
        {selectedProfileId && (
          <Button
            variant="outline"
            className="text-destructive"
            onClick={() => {
              if (confirm('Delete this profile and all its levels?')) deleteProfile.mutate(selectedProfileId);
            }}
          >
            <Trash2 className="h-4 w-4 mr-2" /> Delete Profile
          </Button>
        )}
      </div>

      {selectedProfileId ? (
        <Card>
          <CardContent className="pt-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold">Levels</h3>
              <Button size="sm" onClick={() => { setEditingLevel(undefined); setLevelDialogOpen(true); }}>
                <Plus className="h-4 w-4 mr-2" /> Add Level
              </Button>
            </div>
            {levelsLoading ? (
              <div className="flex justify-center py-8"><Loader2 className="h-6 w-6 animate-spin" /></div>
            ) : levels.length === 0 ? (
              <p className="text-center py-8 text-muted-foreground">No levels added yet. Click "Add Level" to start.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>#</TableHead>
                    <TableHead>Name</TableHead>
                    <TableHead>Sales Range (₹)</TableHead>
                    <TableHead>Commission %</TableHead>
                    <TableHead className="w-24"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {levels.map((l: any) => (
                    <TableRow key={l.id}>
                      <TableCell className="font-medium">{l.level_number}</TableCell>
                      <TableCell>{l.level_name}</TableCell>
                      <TableCell>{Number(l.start_amount).toLocaleString()} – {Number(l.end_amount).toLocaleString()}</TableCell>
                      <TableCell className="font-semibold">{l.commission_percent}%</TableCell>
                      <TableCell>
                        <div className="flex gap-1">
                          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => {
                            setEditingLevel({
                              id: l.id,
                              level_name: l.level_name,
                              level_number: l.level_number,
                              commission_percent: Number(l.commission_percent),
                              start_amount: Number(l.start_amount),
                              end_amount: Number(l.end_amount),
                            });
                            setLevelDialogOpen(true);
                          }}>
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => deleteLevel.mutate(l.id)}>
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            <Layers className="h-10 w-10 mx-auto mb-3" />
            <p>Create or select a profile to manage its levels.</p>
          </CardContent>
        </Card>
      )}

      {/* Add Profile dialog */}
      <Dialog open={profileDialogOpen} onOpenChange={setProfileDialogOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Add Profile</DialogTitle></DialogHeader>
          <div>
            <label className="text-sm font-medium">Profile Name</label>
            <Input
              placeholder="e.g. Multilevel Profile 1"
              value={newProfileName}
              onChange={(e) => setNewProfileName(e.target.value)}
              autoFocus
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setProfileDialogOpen(false)}>Cancel</Button>
            <Button onClick={() => createProfile.mutate()} disabled={!newProfileName.trim() || createProfile.isPending}>
              {createProfile.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ProfileLevelDialog
        open={levelDialogOpen}
        onOpenChange={setLevelDialogOpen}
        initial={editingLevel}
        saving={saveLevel.isPending}
        onSubmit={(v) => saveLevel.mutate(v)}
      />
    </div>
  );
}
