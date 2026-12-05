import { useCategoryHierarchy } from '../hooks/useCategoryHierarchy';
import { CategoryTreeManager } from '../components/masters/CategoryTreeManager';
import { useClinic } from '@/hooks/useClinic';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export default function MasterProductCategories() {
  const { clinic } = useClinic();
  const { tree, loading, addCategory, updateCategory, deleteCategory } = useCategoryHierarchy('product_categories');

  // Fetch inventory item counts per category
  const { data: categoryItemCounts = {} } = useQuery({
    queryKey: ['product-category-item-counts', clinic?.id],
    queryFn: async () => {
      if (!clinic?.id) return {};
      const { data, error } = await supabase
        .from('inventory_items')
        .select('product_category_id')
        .eq('clinic_id', clinic.id)
        .eq('is_active', true)
        .not('product_category_id', 'is', null);
      if (error) return {};
      const counts: Record<string, number> = {};
      (data || []).forEach((item: any) => {
        counts[item.product_category_id] = (counts[item.product_category_id] || 0) + 1;
      });
      return counts;
    },
    enabled: !!clinic?.id,
  });

  return (
    <CategoryTreeManager
      title="Product Categories"
      description="Manage the 3-level product hierarchy: Category → Subcategory → Product Type. Item counts show linked inventory items."
      tree={tree}
      loading={loading}
      onAdd={addCategory}
      onUpdate={updateCategory}
      onDelete={deleteCategory}
      levelLabels={['Category', 'Subcategory', 'Product Type']}
      itemCounts={categoryItemCounts}
      tableName="product_categories"
      masterTableName="product_categories"
      entityType="product_category"
    />
  );
}
