import { useState, useEffect, useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useClinic } from '@/hooks/useClinic';
import { toast } from 'sonner';

export interface CategoryNode {
  id: string;
  clinic_id: string | null;
  category_name: string;
  category_code: string;
  parent_id: string | null;
  level: number;
  description: string | null;
  icon_name: string | null;
  display_order: number;
  is_active: boolean;
  children?: CategoryNode[];
}

type TableName = 'product_categories' | 'treatment_categories';

export const useCategoryHierarchy = (tableName: TableName) => {
  const { clinic } = useClinic();
  const queryClient = useQueryClient();
  const [categories, setCategories] = useState<CategoryNode[]>([]);
  const [loading, setLoading] = useState(true);

  const invalidateCategoryQueries = useCallback(() => {
    if (tableName === 'treatment_categories') {
      queryClient.invalidateQueries({ queryKey: ['treatment-categories'] });
      queryClient.invalidateQueries({ queryKey: ['treatment-categories-flat'] });
    }
  }, [queryClient, tableName]);

  const fetchCategories = useCallback(async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from(tableName as any)
        .select('*')
        .order('display_order');

      if (error) throw error;
      setCategories((data as unknown as CategoryNode[]) || []);
    } catch (err: any) {
      console.error(`Error fetching ${tableName}:`, err);
      toast.error(`Failed to load categories`);
    } finally {
      setLoading(false);
    }
  }, [tableName]);

  useEffect(() => { fetchCategories(); }, [fetchCategories]);

  const buildTree = useCallback((items: CategoryNode[]): CategoryNode[] => {
    const map = new Map<string, CategoryNode>();
    const roots: CategoryNode[] = [];
    
    items.forEach(item => map.set(item.id, { ...item, children: [] }));
    items.forEach(item => {
      const node = map.get(item.id)!;
      if (item.parent_id && map.has(item.parent_id)) {
        map.get(item.parent_id)!.children!.push(node);
      } else {
        roots.push(node);
      }
    });
    return roots;
  }, []);

  const tree = buildTree(categories);

  const addCategory = async (data: { category_name: string; category_code: string; parent_id: string | null; level: number; description?: string; icon_name?: string; base_price?: number; duration_minutes?: number; tax_type?: string; is_billable?: boolean }) => {
    try {
      const targetClinicId = clinic?.id || null;
      const { data: inserted, error } = await supabase
        .from(tableName as any)
        .insert({
          ...data,
          clinic_id: targetClinicId,
          display_order: categories.filter(c => c.parent_id === data.parent_id).length,
        } as any)
        .select('id')
        .single();
      if (error) throw error;
      toast.success('Category added');
      // Auto-generate embedding
      const insertedRecord = inserted as any;
      if (insertedRecord?.id) {
        supabase.functions.invoke('generate-embeddings', {
          body: { table_name: tableName, record_id: insertedRecord.id },
        }).catch(console.error);
      }
      fetchCategories();
      invalidateCategoryQueries();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const updateCategory = async (id: string, data: Partial<CategoryNode>) => {
    try {
      const { error } = await supabase
        .from(tableName as any)
        .update(data as any)
        .eq('id', id);
      if (error) throw error;
      toast.success('Category updated');
      // Re-generate embedding
      supabase.functions.invoke('generate-embeddings', {
        body: { table_name: tableName, record_id: id },
      }).catch(console.error);
      fetchCategories();
      invalidateCategoryQueries();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const deleteCategory = async (id: string) => {
    try {
      const { error } = await supabase
        .from(tableName as any)
        .delete()
        .eq('id', id);
      if (error) throw error;
      toast.success('Category deleted');
      fetchCategories();
      invalidateCategoryQueries();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  return { categories, tree, loading, addCategory, updateCategory, deleteCategory, refetch: fetchCategories };
};
