import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Search, Plus, X, Pill, GripVertical } from 'lucide-react';
import { ProtocolMedication } from '@/hooks/useTreatmentProtocols';

interface ProtocolMedicationEditorProps {
  medications: ProtocolMedication[];
  onChange: (medications: ProtocolMedication[]) => void;
}

const FREQUENCIES = [
  'Once daily',
  'Twice daily',
  'Three times daily',
  'Four times daily',
  'Every 4 hours',
  'Every 6 hours',
  'Every 8 hours',
  'Every 12 hours',
  'Once weekly',
  'As needed',
  'At bedtime',
  'Morning only',
  'Evening only',
];

const ROUTES = [
  'Oral',
  'Topical',
  'Subcutaneous',
  'Intramuscular',
  'Intravenous',
  'Intralesional',
  'Sublingual',
  'Inhalation',
  'Ophthalmic',
  'Otic',
  'Nasal',
  'Rectal',
  'Transdermal',
];

const DURATIONS = [
  '3 days',
  '5 days',
  '7 days',
  '10 days',
  '14 days',
  '21 days',
  '1 month',
  '2 months',
  '3 months',
  '6 months',
  'Ongoing',
  'Until resolved',
  'As directed',
];

export function ProtocolMedicationEditor({ medications, onChange }: ProtocolMedicationEditorProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [editingIndex, setEditingIndex] = useState<number | null>(null);

  // Fetch drugs from drug_master
  const { data: drugs = [], isLoading } = useQuery({
    queryKey: ['drug-master-search', searchQuery],
    queryFn: async () => {
      if (!searchQuery || searchQuery.length < 2) return [];
      
      const { data, error } = await supabase
        .from('drug_master')
        .select('id, drug_name, generic_name, strength, drug_form, manufacturer')
        .or(`drug_name.ilike.%${searchQuery}%,generic_name.ilike.%${searchQuery}%`)
        .eq('is_active', true)
        .limit(20);

      if (error) throw error;
      return data || [];
    },
    enabled: searchQuery.length >= 2,
  });

  const addMedication = (drug: typeof drugs[0]) => {
    const newMedication: ProtocolMedication = {
      drug_id: drug.id,
      drug_name: `${drug.drug_name}${drug.strength ? ` ${drug.strength}` : ''}`,
      dosage: '',
      frequency: 'Once daily',
      duration: '7 days',
      route: drug.drug_form?.toLowerCase().includes('cream') || drug.drug_form?.toLowerCase().includes('ointment') 
        ? 'Topical' 
        : 'Oral',
      notes: '',
    };
    onChange([...medications, newMedication]);
    setSearchQuery('');
    setEditingIndex(medications.length);
  };

  const updateMedication = (index: number, field: keyof ProtocolMedication, value: string) => {
    const updated = [...medications];
    updated[index] = { ...updated[index], [field]: value };
    onChange(updated);
  };

  const removeMedication = (index: number) => {
    onChange(medications.filter((_, i) => i !== index));
    if (editingIndex === index) setEditingIndex(null);
  };

  const moveMedication = (index: number, direction: 'up' | 'down') => {
    if (
      (direction === 'up' && index === 0) ||
      (direction === 'down' && index === medications.length - 1)
    ) return;

    const newIndex = direction === 'up' ? index - 1 : index + 1;
    const updated = [...medications];
    [updated[index], updated[newIndex]] = [updated[newIndex], updated[index]];
    onChange(updated);
  };

  return (
    <div className="space-y-4">
      <Label className="text-sm font-medium">Medications</Label>
      
      {/* Search and add drugs */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Search Drug Master to add medications..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="pl-9"
        />
        
        {/* Search results dropdown */}
        {searchQuery.length >= 2 && (
          <Card className="absolute z-popup w-full mt-1 shadow-lg">
            <ScrollArea className="max-h-64">
              {isLoading ? (
                <div className="p-4 text-center text-muted-foreground text-sm">Searching...</div>
              ) : drugs.length === 0 ? (
                <div className="p-4 text-center text-muted-foreground text-sm">No drugs found</div>
              ) : (
                <div className="p-1">
                  {drugs.map((drug) => (
                    <button
                      key={drug.id}
                      onClick={() => addMedication(drug)}
                      className="w-full flex items-center justify-between p-2 hover:bg-muted rounded-md text-left"
                    >
                      <div>
                        <div className="font-medium text-sm">{drug.drug_name}</div>
                        <div className="text-xs text-muted-foreground">
                          {drug.generic_name && `${drug.generic_name} • `}
                          {drug.strength} • {drug.drug_form}
                        </div>
                      </div>
                      <Plus className="h-4 w-4 text-primary" />
                    </button>
                  ))}
                </div>
              )}
            </ScrollArea>
          </Card>
        )}
      </div>

      {/* Selected medications list */}
      {medications.length === 0 ? (
        <div className="border border-dashed rounded-lg p-6 text-center text-muted-foreground">
          <Pill className="h-8 w-8 mx-auto mb-2 opacity-50" />
          <p className="text-sm">No medications added yet</p>
          <p className="text-xs">Search the Drug Master above to add medications</p>
        </div>
      ) : (
        <div className="space-y-3">
          {medications.map((med, index) => (
            <Card key={index} className="relative">
              <CardContent className="p-4">
                <div className="flex items-start gap-3">
                  <div className="flex flex-col items-center gap-1 pt-1">
                    <GripVertical className="h-4 w-4 text-muted-foreground cursor-move" />
                    <Badge variant="outline" className="text-xs">
                      {index + 1}
                    </Badge>
                  </div>
                  
                  <div className="flex-1 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="font-medium">{med.drug_name}</span>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-6 w-6"
                        onClick={() => removeMedication(index)}
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                    
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <Label className="text-xs">Dosage</Label>
                        <Input
                          value={med.dosage}
                          onChange={(e) => updateMedication(index, 'dosage', e.target.value)}
                          placeholder="e.g., 1 tablet, Apply thin layer"
                          className="h-8 text-sm"
                        />
                      </div>
                      
                      <div className="space-y-1">
                        <Label className="text-xs">Frequency</Label>
                        <Select
                          value={med.frequency}
                          onValueChange={(v) => updateMedication(index, 'frequency', v)}
                        >
                          <SelectTrigger className="h-8 text-sm">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {FREQUENCIES.map((f) => (
                              <SelectItem key={f} value={f}>{f}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      
                      <div className="space-y-1">
                        <Label className="text-xs">Duration</Label>
                        <Select
                          value={med.duration}
                          onValueChange={(v) => updateMedication(index, 'duration', v)}
                        >
                          <SelectTrigger className="h-8 text-sm">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {DURATIONS.map((d) => (
                              <SelectItem key={d} value={d}>{d}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      
                      <div className="space-y-1">
                        <Label className="text-xs">Route</Label>
                        <Select
                          value={med.route}
                          onValueChange={(v) => updateMedication(index, 'route', v)}
                        >
                          <SelectTrigger className="h-8 text-sm">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {ROUTES.map((r) => (
                              <SelectItem key={r} value={r}>{r}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                    
                    <div className="space-y-1">
                      <Label className="text-xs">Notes (optional)</Label>
                      <Input
                        value={med.notes || ''}
                        onChange={(e) => updateMedication(index, 'notes', e.target.value)}
                        placeholder="e.g., Take with food, Avoid sun exposure"
                        className="h-8 text-sm"
                      />
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
