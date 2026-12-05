import { useState, useEffect, useCallback } from 'react';
import { useClinic } from '@/hooks/useClinic';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Plus, Trash2, Loader2, Boxes, Wrench } from 'lucide-react';

interface Procedure {
  id: string;
  procedure_name: string;
  procedure_category: string;
}

interface Resource {
  id: string;
  resource_name: string;
  resource_type: string;
}

interface ProcedureResource {
  id: string;
  procedure_id: string;
  resource_id: string;
  is_required: boolean;
  usage_duration_minutes: number | null;
  notes: string | null;
  resource?: Resource;
}

export default function ResourceRequirementsMapping() {
  const { clinic } = useClinic();
  const { toast } = useToast();
  const [procedures, setProcedures] = useState<Procedure[]>([]);
  const [resources, setResources] = useState<Resource[]>([]);
  const [selectedProcedure, setSelectedProcedure] = useState<string>('');
  const [mappings, setMappings] = useState<ProcedureResource[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  // New mapping form
  const [newResourceId, setNewResourceId] = useState('');
  const [newIsRequired, setNewIsRequired] = useState(true);
  const [newDuration, setNewDuration] = useState<number | ''>('');

  const fetchProcedures = useCallback(async () => {
    if (!clinic?.id) return;
    const { data } = await (supabase
      .from('clinic_procedures' as any)
      .select('id, procedure_name, procedure_category')
      .eq('clinic_id', clinic.id)
      .eq('is_active', true)
      .order('procedure_name'));
    setProcedures((data || []) as unknown as Procedure[]);
  }, [clinic?.id]);

  const fetchResources = useCallback(async () => {
    if (!clinic?.id) return;
    const { data } = await (supabase
      .from('clinic_resources' as any)
      .select('id, resource_name, resource_type')
      .eq('clinic_id', clinic.id)
      .eq('is_active', true)
      .order('resource_name'));
    setResources((data || []) as unknown as Resource[]);
  }, [clinic?.id]);

  const fetchMappings = useCallback(async () => {
    if (!selectedProcedure || !clinic?.id) {
      setMappings([]);
      return;
    }
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('procedure_resources')
        .select(`
          id, procedure_id, resource_id, is_required, usage_duration_minutes, notes,
          clinic_resources!procedure_resources_resource_id_fkey (id, resource_name, resource_type)
        `)
        .eq('procedure_id', selectedProcedure)
        .eq('clinic_id', clinic.id);

      if (error) throw error;
      setMappings((data || []).map((d: any) => ({
        ...d,
        resource: d.clinic_resources,
      })));
    } catch (err) {
      console.error('Error fetching mappings:', err);
    } finally {
      setLoading(false);
    }
  }, [selectedProcedure, clinic?.id]);

  useEffect(() => { fetchProcedures(); fetchResources(); }, [fetchProcedures, fetchResources]);
  useEffect(() => { fetchMappings(); }, [fetchMappings]);

  const handleAdd = async () => {
    if (!newResourceId || !selectedProcedure || !clinic?.id) return;
    setSaving(true);
    try {
      const { error } = await supabase.from('procedure_resources').insert({
        procedure_id: selectedProcedure,
        resource_id: newResourceId,
        is_required: newIsRequired,
        usage_duration_minutes: newDuration || null,
        clinic_id: clinic.id,
      });
      if (error) throw error;
      toast({ title: 'Resource requirement added' });
      setNewResourceId('');
      setNewDuration('');
      fetchMappings();
    } catch (err: any) {
      toast({ title: 'Error', description: err.message, variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      const { error } = await supabase.from('procedure_resources').delete().eq('id', id);
      if (error) throw error;
      toast({ title: 'Resource requirement removed' });
      fetchMappings();
    } catch (err: any) {
      toast({ title: 'Error', description: err.message, variant: 'destructive' });
    }
  };

  const usedResourceIds = mappings.map(m => m.resource_id);
  const availableResources = resources.filter(r => !usedResourceIds.includes(r.id));

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Boxes className="h-5 w-5" />
            Resource Requirements
          </CardTitle>
          <CardDescription>
            Map which rooms, equipment, and devices are needed for each procedure
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Procedure selector */}
          <div className="space-y-2">
            <Label>Select Procedure</Label>
            <Select value={selectedProcedure} onValueChange={setSelectedProcedure}>
              <SelectTrigger className="max-w-md">
                <SelectValue placeholder="Choose a procedure..." />
              </SelectTrigger>
              <SelectContent>
                {procedures.map(p => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.procedure_name}
                    <span className="text-muted-foreground ml-2">({p.procedure_category})</span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {selectedProcedure && (
            <>
              {/* Add new mapping */}
              <div className="flex items-end gap-3 p-4 rounded-lg border bg-muted/30">
                <div className="flex-1 space-y-1">
                  <Label className="text-xs">Resource</Label>
                  <Select value={newResourceId} onValueChange={setNewResourceId}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select resource..." />
                    </SelectTrigger>
                    <SelectContent>
                      {availableResources.map(r => (
                        <SelectItem key={r.id} value={r.id}>
                          {r.resource_name} ({r.resource_type})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="w-32 space-y-1">
                  <Label className="text-xs">Duration (min)</Label>
                  <Input
                    type="number"
                    placeholder="Optional"
                    value={newDuration}
                    onChange={e => setNewDuration(e.target.value ? parseInt(e.target.value) : '')}
                  />
                </div>
                <div className="flex items-center gap-2">
                  <Switch checked={newIsRequired} onCheckedChange={setNewIsRequired} />
                  <Label className="text-xs">Required</Label>
                </div>
                <Button onClick={handleAdd} disabled={!newResourceId || saving} size="sm">
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4 mr-1" />}
                  Add
                </Button>
              </div>

              {/* Current mappings */}
              {loading ? (
                <div className="flex justify-center py-8">
                  <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                </div>
              ) : mappings.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <Wrench className="h-10 w-10 mx-auto mb-2 opacity-40" />
                  <p>No resource requirements mapped yet</p>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Resource</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Duration</TableHead>
                      <TableHead>Required</TableHead>
                      <TableHead className="w-16" />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {mappings.map(m => (
                      <TableRow key={m.id}>
                        <TableCell className="font-medium">{m.resource?.resource_name}</TableCell>
                        <TableCell>
                          <Badge variant="outline">{m.resource?.resource_type}</Badge>
                        </TableCell>
                        <TableCell>{m.usage_duration_minutes ? `${m.usage_duration_minutes} min` : '—'}</TableCell>
                        <TableCell>
                          <Badge variant={m.is_required ? 'default' : 'secondary'}>
                            {m.is_required ? 'Required' : 'Optional'}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <Button variant="ghost" size="icon-sm" onClick={() => handleDelete(m.id)}>
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
