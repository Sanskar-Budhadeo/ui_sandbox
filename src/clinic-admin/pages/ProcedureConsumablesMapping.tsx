import React, { useState, useEffect, useMemo } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { useClinic } from '@/hooks/useClinic';
import { useClinicAdminHeaderActions } from '../hooks/useClinicAdminHeaderActions';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Skeleton } from '@/components/ui/skeleton';
import { 
  Search, 
  Plus, 
  Trash2, 
  Package, 
  ClipboardList,
  ChevronDown,
  ChevronRight,
  Check,
  X,
  Pencil
} from 'lucide-react';
import { AddConsumableMappingDialog } from '../components/AddConsumableMappingDialog';
import { cn } from '@/lib/utils';

interface Procedure {
  id: string;
  procedure_name: string;
  procedure_category: string;
  duration_minutes: number;
}

interface ConsumableMapping {
  id: string;
  procedure_id: string;
  inventory_item_id: string;
  default_quantity: number;
  is_required: boolean;
  notes: string | null;
  inventory_items: {
    id: string;
    item_name: string;
    unit_of_measure: string;
    selling_price: number;
  };
}

interface GroupedProcedure extends Procedure {
  consumables: ConsumableMapping[];
}

export default function ProcedureConsumablesMapping() {
  const { toast } = useToast();
  const { clinic } = useClinic();
  const [loading, setLoading] = useState(true);
  const [procedures, setProcedures] = useState<GroupedProcedure[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [expandedProcedures, setExpandedProcedures] = useState<Set<string>>(new Set());
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selectedProcedure, setSelectedProcedure] = useState<Procedure | null>(null);
  const [editingMapping, setEditingMapping] = useState<ConsumableMapping | null>(null);

  // Get unique categories
  const categories = useMemo(() => {
    const cats = new Set(procedures.map(p => p.procedure_category));
    return Array.from(cats).sort();
  }, [procedures]);

  // Filter procedures
  const filteredProcedures = useMemo(() => {
    return procedures.filter(p => {
      const matchesSearch = p.procedure_name.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesCategory = categoryFilter === 'all' || p.procedure_category === categoryFilter;
      return matchesSearch && matchesCategory;
    });
  }, [procedures, searchTerm, categoryFilter]);

  const fetchData = async () => {
    if (!clinic?.id) return;
    
    try {
      setLoading(true);
      
      // Fetch procedures with their consumable mappings
      const { data: proceduresData, error: proceduresError } = await supabase
        .from('clinic_procedures')
        .select('id, procedure_name, procedure_category, duration_minutes')
        .eq('clinic_id', clinic.id)
        .eq('is_active', true)
        .order('procedure_name');

      if (proceduresError) throw proceduresError;

      // Fetch all consumable mappings
      const { data: mappingsData, error: mappingsError } = await supabase
        .from('procedure_consumables_map')
        .select(`
          id,
          procedure_id,
          inventory_item_id,
          default_quantity,
          is_required,
          notes,
          inventory_items (
            id,
            item_name,
            unit_of_measure,
            selling_price
          )
        `);

      if (mappingsError) throw mappingsError;

      // Group mappings by procedure
      const mappingsByProcedure: Record<string, ConsumableMapping[]> = {};
      (mappingsData || []).forEach(m => {
        if (!mappingsByProcedure[m.procedure_id]) {
          mappingsByProcedure[m.procedure_id] = [];
        }
        mappingsByProcedure[m.procedure_id].push(m as ConsumableMapping);
      });

      // Combine procedures with their consumables
      const grouped: GroupedProcedure[] = (proceduresData || []).map(p => ({
        ...p,
        consumables: mappingsByProcedure[p.id] || []
      }));

      setProcedures(grouped);
    } catch (error: any) {
      toast({
        title: 'Failed to load data',
        description: error.message,
        variant: 'destructive'
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [clinic?.id]);

  const toggleExpanded = (procedureId: string) => {
    const newExpanded = new Set(expandedProcedures);
    if (newExpanded.has(procedureId)) {
      newExpanded.delete(procedureId);
    } else {
      newExpanded.add(procedureId);
    }
    setExpandedProcedures(newExpanded);
  };

  const handleAddConsumable = (procedure: Procedure) => {
    setEditingMapping(null);
    setSelectedProcedure(procedure);
    setDialogOpen(true);
  };

  const handleRemoveMapping = async (mappingId: string) => {
    try {
      const { error } = await supabase
        .from('procedure_consumables_map')
        .delete()
        .eq('id', mappingId);

      if (error) throw error;

      toast({ title: 'Consumable removed' });
      fetchData();
    } catch (error: any) {
      toast({
        title: 'Failed to remove',
        description: error.message,
        variant: 'destructive'
      });
    }
  };

  const handleToggleRequired = async (mappingId: string, is_required: boolean) => {
    try {
      const { error } = await supabase
        .from('procedure_consumables_map')
        .update({ is_required })
        .eq('id', mappingId);

      if (error) throw error;

      toast({ title: `Consumable marked as ${is_required ? 'Mandatory' : 'Optional'}` });
      fetchData();
    } catch (error: any) {
      toast({
        title: 'Failed to update requirement',
        description: error.message,
        variant: 'destructive'
      });
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-12 w-full" />
        <div className="space-y-4">
          {[1, 2, 3].map(i => (
            <Skeleton key={i} className="h-32 w-full" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">

      {/* Filters */}
      <div className="flex items-center gap-4">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search procedures..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10"
          />
        </div>
        <Select value={categoryFilter} onValueChange={setCategoryFilter}>
          <SelectTrigger className="w-48">
            <SelectValue placeholder="All Categories" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Categories</SelectItem>
            {categories.map(cat => (
              <SelectItem key={cat} value={cat}>{cat}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Procedures List */}
      <div className="space-y-4">
        {filteredProcedures.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center">
              <ClipboardList className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <h3 className="font-semibold mb-1">No procedures found</h3>
              <p className="text-sm text-muted-foreground">
                {searchTerm || categoryFilter !== 'all' 
                  ? 'Try adjusting your filters'
                  : 'Add procedures in the doctor portal first'}
              </p>
            </CardContent>
          </Card>
        ) : (
          filteredProcedures.map(procedure => {
            const isExpanded = expandedProcedures.has(procedure.id);
            const hasConsumables = procedure.consumables.length > 0;

            return (
              <Card key={procedure.id} className="overflow-hidden">
                <CardHeader 
                  className="cursor-pointer hover:bg-muted/50 transition-colors py-4"
                  onClick={() => toggleExpanded(procedure.id)}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className={cn(
                        "p-2 rounded-lg",
                        hasConsumables ? "bg-primary/10" : "bg-muted"
                      )}>
                        <ClipboardList className={cn(
                          "h-5 w-5",
                          hasConsumables ? "text-primary" : "text-muted-foreground"
                        )} />
                      </div>
                      <div>
                        <CardTitle className="text-base">{procedure.procedure_name}</CardTitle>
                        <CardDescription className="flex items-center gap-2 mt-0.5">
                          <Badge variant="outline" className="text-xs">
                            {procedure.procedure_category}
                          </Badge>
                          <span className="text-xs">{procedure.duration_minutes} min</span>
                          {hasConsumables && (
                            <Badge variant="secondary" className="text-xs">
                              {procedure.consumables.length} consumable{procedure.consumables.length !== 1 ? 's' : ''}
                            </Badge>
                          )}
                        </CardDescription>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleAddConsumable(procedure);
                        }}
                      >
                        <Plus className="h-4 w-4 mr-1" />
                        Add
                      </Button>
                      {isExpanded ? (
                        <ChevronDown className="h-5 w-5 text-muted-foreground" />
                      ) : (
                        <ChevronRight className="h-5 w-5 text-muted-foreground" />
                      )}
                    </div>
                  </div>
                </CardHeader>

                {isExpanded && (
                  <CardContent className="pt-0 pb-4">
                    {!hasConsumables ? (
                      <div className="text-center py-6 bg-muted/30 rounded-lg">
                        <Package className="h-8 w-8 mx-auto text-muted-foreground mb-2" />
                        <p className="text-sm text-muted-foreground">No consumables mapped</p>
                        <Button
                          variant="link"
                          size="sm"
                          onClick={() => handleAddConsumable(procedure)}
                          className="mt-1"
                        >
                          Add your first consumable
                        </Button>
                      </div>
                    ) : (
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Product</TableHead>
                            <TableHead className="w-24 text-center">Quantity</TableHead>
                            <TableHead className="w-28 text-center">Requirement</TableHead>
                            <TableHead className="w-24 text-right">Unit Price</TableHead>
                            <TableHead className="w-16"></TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {procedure.consumables.map(mapping => (
                            <TableRow key={mapping.id}>
                              <TableCell>
                                <div className="flex items-center gap-2">
                                  <Package className="h-4 w-4 text-muted-foreground" />
                                  <span className="font-medium">
                                    {mapping.inventory_items.item_name}
                                  </span>
                                </div>
                              </TableCell>
                              <TableCell className="text-center">
                                {mapping.default_quantity} {mapping.inventory_items.unit_of_measure}
                              </TableCell>
                              <TableCell className="text-center">
                                <Badge
                                  variant={mapping.is_required !== false ? 'default' : 'outline'}
                                  className="text-xs cursor-pointer select-none hover:opacity-80"
                                  onClick={() => handleToggleRequired(mapping.id, mapping.is_required === false)}
                                  title="Click to toggle Mandatory / Optional"
                                >
                                  {mapping.is_required !== false ? 'Mandatory' : 'Optional'}
                                </Badge>
                              </TableCell>
                              <TableCell className="text-right">
                                ₹{mapping.inventory_items.selling_price.toLocaleString()}
                              </TableCell>
                              <TableCell>
                                <Button variant="ghost" size="icon" className="h-8 w-8" title="Edit consumable" aria-label={`Edit ${mapping.inventory_items.item_name}`} onClick={() => {
                                  setSelectedProcedure(procedure);
                                  setEditingMapping(mapping);
                                  setDialogOpen(true);
                                }}>
                                  <Pencil className="h-4 w-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8 text-destructive hover:text-destructive"
                                  onClick={() => handleRemoveMapping(mapping.id)}
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    )}
                  </CardContent>
                )}
              </Card>
            );
          })
        )}
      </div>

      {/* Add Consumable Dialog */}
      <AddConsumableMappingDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        procedure={selectedProcedure}
        mapping={editingMapping}
        onSuccess={() => {
          fetchData();
          setDialogOpen(false);
          setSelectedProcedure(null);
        }}
      />
    </div>
  );
}
