import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

interface InventoryItem {
  id: string;
  item_name: string;
  current_stock: number;
  unit_of_measure: string;
  selling_price: number;
  mrp?: number;
  item_category: string;
  reorder_level: number | null;
  minimum_stock: number | null;
}

export type StockStatus = 'ok' | 'low' | 'critical' | 'out';

export function getStockStatus(item: InventoryItem): StockStatus {
  if (item.current_stock <= 0) return 'out';
  const threshold = item.reorder_level || item.minimum_stock || 5;
  if (item.current_stock <= threshold * 0.5) return 'critical';
  if (item.current_stock <= threshold) return 'low';
  return 'ok';
}

interface UsedConsumable {
  id: string;
  inventory_item_id: string;
  quantity_used: number;
  unit_cost: number;
  mrp: number;
  charged_price: number;
  total_cost: number;
  item_name?: string;
}

interface UseAppointmentConsumablesProps {
  appointmentId: string;
  branchId?: string;
}

export function useAppointmentConsumables({
  appointmentId,
  branchId
}: UseAppointmentConsumablesProps) {
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [inventoryItems, setInventoryItems] = useState<InventoryItem[]>([]);
  const [usedConsumables, setUsedConsumables] = useState<UsedConsumable[]>([]);
  const [saving, setSaving] = useState(false);

  // Fetch available inventory items
  const fetchInventory = useCallback(async () => {
    try {
      // Scope stock to the appointment's clinic so other clinics' items never appear.
      const { data: appt } = await supabase.from('appointments').select('clinic_id').eq('id', appointmentId).maybeSingle();
      const apptClinicId = (appt as any)?.clinic_id as string | undefined;
      if (!apptClinicId) { setInventoryItems([]); return; }
      let query = supabase
        .from('inventory_items')
        .select('id, item_name, current_stock, unit_of_measure, selling_price, mrp, item_category, reorder_level, minimum_stock')
        .eq('clinic_id', apptClinicId)
        .gte('current_stock', 0)
        .order('item_name');

      if (branchId && branchId !== 'all') {
        query = query.or(`branch_id.eq.${branchId},branch_id.is.null`);
      }

      const { data, error } = await query;
      if (error) throw error;

      // Enrich inventory items with medication prices if selling_price is missing
      const items = data || [];
      const unpricedNames = items.filter(i => !(Number(i.selling_price) > 0)).map(i => i.item_name);
      if (unpricedNames.length > 0) {
        const { data: meds } = await supabase
          .from('medications')
          .select('inventory_item_id, name, selling_price, mrp')
          .eq('clinic_id', apptClinicId)
          .in('name', unpricedNames);
        const medByName = new Map((meds || []).map(m => [m.name.trim().toLowerCase(), m]));
        const enriched = items.map(item => {
          const med = medByName.get((item.item_name || '').trim().toLowerCase());
          const sp = Number(item.selling_price) || Number(med?.selling_price) || Number(item.mrp) || Number(med?.mrp) || 0;
          return {
            ...item,
            selling_price: sp,
            mrp: item.mrp || med?.mrp || sp,
          };
        });
        setInventoryItems(enriched);
      } else {
        setInventoryItems(items);
      }
    } catch (error) {
      console.error('Error fetching inventory:', error);
    }
  }, [branchId, appointmentId]);

  // Fetch already used consumables for this appointment
  const fetchUsedConsumables = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from('appointment_consumables')
        .select(`
          id,
          inventory_item_id,
          quantity_used,
          unit_cost,
          mrp,
          charged_price,
          total_cost,
          inventory_items (
            item_name
          )
        `)
        .eq('appointment_id', appointmentId);

      if (error) throw error;

      const mapped = (data || []).map(item => ({
        id: item.id,
        inventory_item_id: item.inventory_item_id,
        quantity_used: item.quantity_used,
        unit_cost: Number(item.unit_cost),
        mrp: Number(item.mrp || item.unit_cost),
        charged_price: Number(item.charged_price || item.unit_cost),
        total_cost: Number(item.total_cost),
        item_name: (item.inventory_items as any)?.item_name
      }));

      setUsedConsumables(mapped);
    } catch (error) {
      console.error('Error fetching used consumables:', error);
    }
  }, [appointmentId]);

  // Add consumable usage
  const addConsumable = useCallback(async (
    inventoryItemId: string, 
    quantity: number = 1,
    chargedPrice?: number
  ) => {
    setSaving(true);
    try {
      const item = inventoryItems.find(i => i.id === inventoryItemId);
      if (!item) throw new Error('Item not found');

      if (item.current_stock < quantity) {
        toast({
          title: 'Insufficient stock',
          description: `Only ${item.current_stock} ${item.unit_of_measure} available`,
          variant: 'destructive'
        });
        return false;
      }

      let itemPrice = Number(item.selling_price) || 0;
      let itemMrp = Number(item.mrp) || itemPrice;
      if (itemPrice <= 0) {
        const { data: med } = await supabase
          .from('medications')
          .select('selling_price, mrp')
          .or(`inventory_item_id.eq.${inventoryItemId},name.ilike.${item.item_name}`)
          .limit(1)
          .maybeSingle();
        if (med) {
          itemPrice = Number(med.selling_price || med.mrp || 0);
          itemMrp = Number(med.mrp || itemPrice);
        }
      }

      const mrpValue = itemMrp || itemPrice;
      const chargedPriceValue = chargedPrice ?? itemPrice;

      const { data: insertData, error } = await supabase
        .from('appointment_consumables')
        .insert({
          appointment_id: appointmentId,
          inventory_item_id: inventoryItemId,
          quantity_used: quantity,
          unit_cost: itemPrice,
          mrp: mrpValue,
          charged_price: chargedPriceValue
        })
        .select('id')
        .single();

      if (error) throw error;

      // Only change status to 'amended' if the appointment was already 'completed'
      // For other statuses, keep the status unchanged - balance calculation handles additional charges
      if (chargedPriceValue > 0) {
        // First check if the appointment is completed
        const { data: aptData } = await supabase
          .from('appointments')
          .select('status')
          .eq('id', appointmentId)
          .single();
        
        if (aptData?.status === 'completed') {
          await supabase
            .from('appointments')
            .update({ status: 'amended', payment_status: 'pending' })
            .eq('id', appointmentId);
        }
        // For non-completed appointments, no status change - balance calculation handles it
      }

      // Audit logging
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        await supabase.from('audit_logs').insert([{
          user_id: user.id,
          action_type: 'consumable_added',
          entity_type: 'appointment_consumables',
          entity_id: insertData?.id,
          new_values: {
            inventory_item_id: inventoryItemId,
            quantity_used: quantity,
            item_name: item.item_name,
            unit_cost: item.selling_price,
            mrp: mrpValue,
            charged_price: chargedPriceValue
          },
          metadata: {
            appointment_id: appointmentId,
            source: 'consumables_dialog'
          }
        }]);
      }

      // Refresh data
      await Promise.all([fetchInventory(), fetchUsedConsumables()]);

      toast({ title: `${item.item_name} added` });
      return true;
    } catch (error: any) {
      toast({
        title: 'Failed to add consumable',
        description: error.message,
        variant: 'destructive'
      });
      return false;
    } finally {
      setSaving(false);
    }
  }, [appointmentId, inventoryItems, fetchInventory, fetchUsedConsumables, toast]);

  // Remove consumable usage
  const removeConsumable = useCallback(async (consumableId: string) => {
    setSaving(true);
    try {
      // Capture details before delete for audit
      const item = usedConsumables.find(c => c.id === consumableId);

      const { error } = await supabase
        .from('appointment_consumables')
        .delete()
        .eq('id', consumableId);

      if (error) throw error;

      // Audit logging
      const { data: { user } } = await supabase.auth.getUser();
      if (user && item) {
        await supabase.from('audit_logs').insert([{
          user_id: user.id,
          action_type: 'consumable_removed',
          entity_type: 'appointment_consumables',
          entity_id: consumableId,
          old_values: {
            inventory_item_id: item.inventory_item_id,
            quantity_used: item.quantity_used,
            item_name: item.item_name,
            total_cost: item.total_cost
          },
          metadata: {
            appointment_id: appointmentId,
            source: 'consumables_dialog'
          }
        }]);
      }

      await Promise.all([fetchInventory(), fetchUsedConsumables()]);
      toast({ title: 'Consumable removed' });
      return true;
    } catch (error: any) {
      toast({
        title: 'Failed to remove consumable',
        description: error.message,
        variant: 'destructive'
      });
      return false;
    } finally {
      setSaving(false);
    }
  }, [appointmentId, usedConsumables, fetchInventory, fetchUsedConsumables, toast]);

  // Update consumable quantity and/or charged price
  const updateConsumable = useCallback(async (
    consumableId: string, 
    newQuantity: number,
    newChargedPrice?: number
  ) => {
    setSaving(true);
    try {
      const item = usedConsumables.find(c => c.id === consumableId);
      if (!item) throw new Error('Consumable not found');
      
      if (newQuantity <= 0) {
        toast({
          title: 'Invalid quantity',
          description: 'Quantity must be greater than 0',
          variant: 'destructive'
        });
        return false;
      }

      const oldQuantity = item.quantity_used;
      const oldTotalCost = item.total_cost;
      const oldChargedPrice = item.charged_price;
      const updatedChargedPrice = newChargedPrice ?? item.charged_price;

      const { error } = await supabase
        .from('appointment_consumables')
        .update({ 
          quantity_used: newQuantity,
          charged_price: updatedChargedPrice
        })
        .eq('id', consumableId);

      if (error) throw error;

      // Audit logging for update
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        await supabase.from('audit_logs').insert([{
          user_id: user.id,
          action_type: 'consumable_updated',
          entity_type: 'appointment_consumables',
          entity_id: consumableId,
          old_values: {
            quantity_used: oldQuantity,
            charged_price: oldChargedPrice,
            total_cost: oldTotalCost,
            item_name: item.item_name
          },
          new_values: {
            quantity_used: newQuantity,
            charged_price: updatedChargedPrice,
            total_cost: newQuantity * updatedChargedPrice,
            item_name: item.item_name
          },
          metadata: {
            appointment_id: appointmentId,
            inventory_item_id: item.inventory_item_id,
            source: 'consumables_dialog'
          }
        }]);
      }

      await fetchUsedConsumables();
      toast({ title: 'Updated successfully' });
      return true;
    } catch (error: any) {
      toast({
        title: 'Failed to update',
        description: error.message,
        variant: 'destructive'
      });
      return false;
    } finally {
      setSaving(false);
    }
  }, [appointmentId, usedConsumables, fetchUsedConsumables, toast]);

  // Backward-compatible alias
  const updateConsumableQuantity = useCallback(
    (consumableId: string, newQuantity: number) => updateConsumable(consumableId, newQuantity),
    [updateConsumable]
  );

  // Get total consumables cost
  const totalConsumablesCost = usedConsumables.reduce(
    (sum, item) => sum + item.total_cost, 
    0
  );

  // Auto-add consumables from procedure mapping
  const autoAddFromProcedureMap = useCallback(async (procedureId: string) => {
    setSaving(true);
    try {
      // Get mapped consumables for this procedure
      const { data: mappings, error: mappingsError } = await supabase
        .from('procedure_consumables_map')
        .select(`
          inventory_item_id,
          default_quantity,
          is_required,
          inventory_items (
            selling_price,
            mrp
          )
        `)
        .eq('procedure_id', procedureId);

      if (mappingsError) throw mappingsError;
      if (!mappings || mappings.length === 0) return 0;

      // Check which items are already added to avoid duplicates
      const existingItemIds = new Set(usedConsumables.map(c => c.inventory_item_id));
      const newMappings = mappings.filter(m => !existingItemIds.has(m.inventory_item_id));

      if (newMappings.length === 0) return 0;

      // Fetch any missing medication prices for unpriced consumables
      const unpricedItemIds = newMappings
        .filter(m => !(Number((m.inventory_items as any)?.selling_price) > 0))
        .map(m => m.inventory_item_id);

      let medPrices: Record<string, { price: number; mrp: number }> = {};
      if (unpricedItemIds.length > 0) {
        const { data: meds } = await supabase
          .from('medications')
          .select('inventory_item_id, selling_price, mrp')
          .in('inventory_item_id', unpricedItemIds);
        (meds || []).forEach(md => {
          if (md.inventory_item_id) {
            medPrices[md.inventory_item_id] = {
              price: Number(md.selling_price || md.mrp || 0),
              mrp: Number(md.mrp || md.selling_price || 0),
            };
          }
        });
      }

      // Insert each as appointment_consumable
      const inserts = newMappings.map(m => {
        const invItem = m.inventory_items as any;
        const medFallback = medPrices[m.inventory_item_id];
        const sellingPrice = Number(invItem?.selling_price) || medFallback?.price || Number(invItem?.mrp) || 0;
        const mrpValue = Number(invItem?.mrp) || medFallback?.mrp || sellingPrice;
        return {
          appointment_id: appointmentId,
          inventory_item_id: m.inventory_item_id,
          quantity_used: m.default_quantity,
          unit_cost: sellingPrice,
          mrp: mrpValue,
          charged_price: sellingPrice,
          is_auto_added: true
        };
      });

      const { error } = await supabase
        .from('appointment_consumables')
        .insert(inserts);

      if (error) throw error;

      await Promise.all([fetchInventory(), fetchUsedConsumables()]);
      
      toast({ title: `${newMappings.length} consumable${newMappings.length !== 1 ? 's' : ''} auto-added` });
      return newMappings.length;
    } catch (error: any) {
      toast({
        title: 'Failed to auto-add consumables',
        description: error.message,
        variant: 'destructive'
      });
      return 0;
    } finally {
      setSaving(false);
    }
  }, [appointmentId, usedConsumables, fetchInventory, fetchUsedConsumables, toast]);

  // Initial fetch
  useEffect(() => {
    const load = async () => {
      setLoading(true);
      await Promise.all([fetchInventory(), fetchUsedConsumables()]);
      setLoading(false);
    };
    load();
  }, [fetchInventory, fetchUsedConsumables]);

  return {
    loading,
    saving,
    inventoryItems,
    usedConsumables,
    totalConsumablesCost,
    addConsumable,
    removeConsumable,
    updateConsumable,
    updateConsumableQuantity,
    autoAddFromProcedureMap,
    refetch: () => Promise.all([fetchInventory(), fetchUsedConsumables()])
  };
}
