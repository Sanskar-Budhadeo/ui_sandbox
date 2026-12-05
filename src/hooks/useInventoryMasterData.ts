import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useClinic } from '@/hooks/useClinic';

export interface InventoryCategory {
  id: string;
  category_code: string;
  category_name: string;
  description: string | null;
  display_order: number;
  is_active: boolean;
}

export interface UnitOfMeasure {
  id: string;
  unit_code: string;
  unit_name: string;
  unit_symbol: string | null;
  display_order: number;
  is_active: boolean;
}

// Default categories if not configured in database
const DEFAULT_CATEGORIES: { code: string; label: string }[] = [
  { code: 'medicine', label: 'Medicine' },
  { code: 'consumable', label: 'Consumable' },
  { code: 'equipment', label: 'Equipment' },
  { code: 'cosmetic', label: 'Cosmetic' },
];

// Default units if not configured in database
const DEFAULT_UNITS: { code: string; label: string }[] = [
  { code: 'units', label: 'Units' },
  { code: 'tablets', label: 'Tablets' },
  { code: 'bottles', label: 'Bottles' },
  { code: 'tubes', label: 'Tubes' },
  { code: 'vials', label: 'Vials' },
  { code: 'ml', label: 'ML' },
  { code: 'grams', label: 'Grams' },
];

export const useInventoryCategories = () => {
  const { clinic } = useClinic();
  const [categories, setCategories] = useState<InventoryCategory[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    const fetchCategories = async () => {
      try {
        // Try to fetch from inventory_categories table (may not exist)
        const { data, error: fetchError } = await supabase
          .from('inventory_categories' as any)
          .select('*')
          .eq('is_active', true)
          .order('display_order');

        if (fetchError) {
          console.warn('Inventory categories not configured, using defaults');
          setCategories([]);
        } else {
          setCategories((data as unknown as InventoryCategory[]) || []);
        }
      } catch (err) {
        console.warn('Error fetching inventory categories:', err);
        setCategories([]);
      } finally {
        setIsLoading(false);
      }
    };

    fetchCategories();
  }, [clinic?.id]);

  // Return categories from DB or defaults
  const categoryList = categories.length > 0 
    ? categories.map(c => ({ code: c.category_code, label: c.category_name }))
    : DEFAULT_CATEGORIES;

  return {
    categories,
    categoryList,
    isLoading,
    error,
  };
};

export const useUnitsOfMeasure = () => {
  const [units, setUnits] = useState<UnitOfMeasure[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    const fetchUnits = async () => {
      try {
        // Try to fetch from units_of_measure table (may not exist)
        const { data, error: fetchError } = await supabase
          .from('units_of_measure' as any)
          .select('*')
          .eq('is_active', true)
          .order('display_order');

        if (fetchError) {
          console.warn('Units of measure not configured, using defaults');
          setUnits([]);
        } else {
          setUnits((data as unknown as UnitOfMeasure[]) || []);
        }
      } catch (err) {
        console.warn('Error fetching units of measure:', err);
        setUnits([]);
      } finally {
        setIsLoading(false);
      }
    };

    fetchUnits();
  }, []);

  // Return units from DB or defaults
  const unitList = units.length > 0 
    ? units.map(u => ({ code: u.unit_code, label: u.unit_name }))
    : DEFAULT_UNITS;

  return {
    units,
    unitList,
    isLoading,
    error,
  };
};
