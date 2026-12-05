import * as XLSX from 'xlsx';

interface ProcedureLike {
  procedure_name: string;
  procedure_category?: string | null;
  treatment_category_id?: string | null;
  duration_minutes?: number | null;
  base_price?: number | null;
  tax_type?: string | null;
  procedure_description?: string | null;
  sessions_required?: number | null;
  machine_used?: string | null;
  is_active?: boolean;
}

interface CategoryLike {
  id: string;
  category_name: string;
  parent_id: string | null;
  level: number;
}

export function exportServicesWorkbook(
  procedures: ProcedureLike[],
  categories: CategoryLike[],
  fileLabel = 'services-and-categories',
) {
  const catById = new Map(categories.map(c => [c.id, c]));
  const nameForCat = (id?: string | null) => (id ? catById.get(id)?.category_name ?? '' : '');
  const parentName = (id?: string | null) => {
    if (!id) return '';
    const c = catById.get(id);
    if (!c) return '';
    if (c.level === 0) return c.category_name;
    return c.parent_id ? catById.get(c.parent_id)?.category_name ?? '' : '';
  };
  const subName = (id?: string | null) => {
    if (!id) return '';
    const c = catById.get(id);
    if (!c) return '';
    return c.level >= 1 ? c.category_name : '';
  };

  const servicesRows = procedures.map(p => ({
    Category: parentName(p.treatment_category_id) || p.procedure_category || '',
    Subcategory: subName(p.treatment_category_id),
    'Service Name': p.procedure_name,
    'Duration (minutes)': p.duration_minutes ?? '',
    'Base Price': p.base_price ?? '',
    'Tax Type': p.tax_type ?? '',
    Description: p.procedure_description ?? '',
    'Sessions Required': p.sessions_required ?? '',
    'Machine Used': p.machine_used ?? '',
    'Is Active': p.is_active ? 'Yes' : 'No',
  }));

  const categoryRows = categories
    .filter(c => c.level <= 1)
    .map(c => ({
      Category: c.level === 0 ? c.category_name : (c.parent_id ? catById.get(c.parent_id)?.category_name ?? '' : ''),
      Subcategory: c.level === 1 ? c.category_name : '',
    }));

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(servicesRows), 'Services');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(categoryRows), 'Categories');

  const date = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  XLSX.writeFile(wb, `${fileLabel}-${date}.xlsx`);
}
