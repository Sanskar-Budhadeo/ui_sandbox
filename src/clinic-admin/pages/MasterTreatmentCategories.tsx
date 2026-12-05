import { useCategoryHierarchy } from '../hooks/useCategoryHierarchy';
import { CategoryTreeManager } from '../components/masters/CategoryTreeManager';

export default function MasterTreatmentCategories() {
  const { tree, loading, addCategory, updateCategory, deleteCategory } = useCategoryHierarchy('treatment_categories');

  return (
    <CategoryTreeManager
      title="Treatment & Service Categories"
      description="Manage the 2-level treatment hierarchy: Category → Subcategory. Procedures/Services are the 3rd level."
      tree={tree}
      loading={loading}
      onAdd={addCategory}
      onUpdate={updateCategory}
      onDelete={deleteCategory}
      levelLabels={['Category', 'Subcategory']}
      tableName="treatment_categories"
      masterTableName="treatment_categories"
    />
  );
}
