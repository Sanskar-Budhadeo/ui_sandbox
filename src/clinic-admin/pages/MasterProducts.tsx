import { useState, useRef, useMemo } from 'react';
import { fetchAllRows } from '@/lib/supabase/fetchAllRows';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { useTablePagination } from '@/hooks/useTablePagination';
import { DataPagination } from '@/components/ui/data-pagination';
import { useClinic } from '@/hooks/useClinic';
import { supabase } from '@/integrations/supabase/client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useBrandsLookup, useProductCategoriesLookup, useDrugMasterSearch } from '@/hooks/useInventoryMasters';
import { useGSTRates } from '@/hooks/useGSTRates';
import { useUnitsOfMeasure } from '@/hooks/useInventoryMasterData';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Checkbox } from '@/components/ui/checkbox';
import { toast } from 'sonner';
import { validateNonNegativeAmounts } from '@/lib/pricing/nonNegativePricing';
import { Plus, Search, MoreHorizontal, Pencil, Trash2, Package, Link2, Upload, ImagePlus, Sparkles, Loader2, X, ChevronDown, ChevronUp, Beaker, GitMerge } from 'lucide-react';
import { BulkUploadDialog, ColumnMapping, DuplicateMatch } from '@/components/bulk-upload';
import { AutoFixCategoriesDialog } from '@/clinic-admin/components/masters/AutoFixCategoriesDialog';
import { MergeDuplicateProductsDialog } from '@/clinic-admin/components/inventory/MergeDuplicateProductsDialog';
import { Wand2 } from 'lucide-react';
import { BackfillTaxButton } from '@/clinic-admin/components/BackfillTaxButton';

interface ProductMaster {
  id: string;
  item_name: string;
  item_code: string | null;
  item_category: string;
  unit_of_measure: string | null;
  hsn_code: string | null;
  generic_name: string | null;
  strength: string | null;
  manufacturer: string | null;
  description: string | null;
  barcode: string | null;
  brand_id: string | null;
  product_category_id: string | null;
  drug_master_id: string | null;
  product_image_url: string | null;
  is_active: boolean;
  mrp: number | null;
  selling_price: number | null;
  purchase_price: number | null;
  discount_type: string | null;
  discount_value: number | null;
  gst_percent: number | null;
  price_tax_mode?: string | null;
  sku: string | null;
  volume_value: number | null;
  volume_unit: string | null;
  weight_value: number | null;
  weight_unit: string | null;
  sub_category: string | null;
  product_type: string | null;
  landed_cost: number | null;
  margin_percent: number | null;
  reorder_level: number | null;
  minimum_stock: number | null;
  maximum_stock: number | null;
  shelf_life_days: number | null;
  storage_conditions: string | null;
  pack_size: number | null;
  conversion_factor: number | null;
  secondary_unit: string | null;
}

const emptyForm: Record<string, string> = {
  item_name: '', item_code: '', sku: '', barcode: '', description: '',
  item_category: 'consumable', unit_of_measure: 'unit',
  product_category_id: '', sub_category_id: '', product_type_id: '', brand_id: '',
  hsn_code: '', generic_name: '', strength: '', manufacturer: '',
  volume_value: '', volume_unit: '', weight_value: '', weight_unit: '',
  pack_size: '', conversion_factor: '', secondary_unit: '',
  shelf_life_days: '', storage_conditions: '',
  purchase_price: '', landed_cost: '', mrp: '', selling_price: '',
  discount_type: '', discount_value: '', gst_percent: '18', price_tax_mode: '',
  reorder_level: '', minimum_stock: '', maximum_stock: '',
  drug_master_id: '', product_image_url: '',
};

const VOLUME_UNITS = ['ml', 'L', 'fl oz', 'cc'];
const WEIGHT_UNITS = ['g', 'kg', 'mg', 'oz', 'lb'];

/**
 * Silently determine item_category for a new product. The DB column is NOT NULL
 * and is read by billing/medicines/inventory reports, so we always populate it,
 * but it's no longer exposed in the UI.
 */
function deriveItemCategory(form: { generic_name?: string; drug_master_id?: string }, current?: string | null): string {
  if (current) return current; // never override on edit
  if ((form.generic_name && form.generic_name.trim()) || form.drug_master_id) return 'medicine';
  return 'consumable';
}

/**
 * Import handler for the "Map Missing Categories" Excel flow.
 * - Resolves each row to an existing inventory_items record by Item Code or Item Name.
 * - For rows where the user supplied real Category text, uses the AI pair-mapped result (row.__category_id).
 * - For rows where Category is blank or generic ("medicine", "cosmetic", ...), falls back to per-product
 *   AI classification using the actual product name as the primary signal.
 */
async function importCategoryMappingRows(
  rows: Record<string, any>[],
  clinicId: string,
): Promise<{ success: number; failed: number }> {
  let success = 0, failed = 0;

  type Resolved = {
    productId: string;
    itemName: string;
    genericName: string | null;
    manufacturer: string | null;
    currentSub: string | null;
    categoryId: string | null;
    subcategoryName: string | null;
  };
  const resolved: Resolved[] = [];
  const needsAIClassify: Resolved[] = [];

  for (const row of rows) {
    const itemCode = row['Item Code']?.toString().trim();
    const itemName = row['Item Name']?.toString().trim();
    const aiCatId = row.__category_id || null;
    const aiSubName = row.__subcategory_name || (row['Subcategory']?.toString().trim() || null);
    const rawSub = (row['Subcategory']?.toString().trim() || '');

    if (!itemCode && !itemName) { failed++; continue; }

    let query = supabase.from('inventory_items')
      .select('id, item_name, generic_name, manufacturer, sub_category')
      .eq('clinic_id', clinicId).eq('is_active', true);
    if (itemCode) query = query.eq('item_code', itemCode);
    else query = query.ilike('item_name', itemName);
    const { data: matches, error: findErr } = await query.limit(1);
    if (findErr || !matches || matches.length === 0) { failed++; continue; }
    const m: any = matches[0];

    const r: Resolved = {
      productId: m.id,
      itemName: m.item_name,
      genericName: m.generic_name || null,
      manufacturer: m.manufacturer || null,
      currentSub: m.sub_category || null,
      categoryId: aiCatId,
      subcategoryName: aiSubName,
    };
    resolved.push(r);

    // No real subcategory provided & AI pair-mapper produced nothing → fall back to name-based AI classify
    if (!aiCatId && !rawSub) {
      needsAIClassify.push(r);
    }
  }

  if (needsAIClassify.length > 0) {
    try {
      const { data, error } = await supabase.functions.invoke('ai-map-categories', {
        body: {
          clinic_id: clinicId,
          table: 'product_categories',
          mode: 'classify_products',
          products: needsAIClassify.map(r => ({
            product_id: r.productId,
            item_name: r.itemName,
            generic_name: r.genericName,
          })),
        },
      });
      if (!error && !data?.error) {
        const byId = new Map<string, any>();
        (data?.results || []).forEach((x: any) => byId.set(x.product_id, x));
        needsAIClassify.forEach(r => {
          const c = byId.get(r.productId);
          // Prefer derived parent_category_id from new edge fn shape
          const catId = c?.parent_category_id || c?.category_id || null;
          if (catId) {
            r.categoryId = catId;
            if (c?.subcategory_name) r.subcategoryName = c.subcategory_name;
          }
        });
      } else {
        console.error('classify_products failed', error || data?.error);
      }
    } catch (e) {
      console.error('classify_products invocation failed', e);
    }
  }

  for (const r of resolved) {
    if (!r.categoryId && !r.subcategoryName) { failed++; continue; }
    const updatePayload: any = {};
    if (r.categoryId) updatePayload.product_category_id = r.categoryId;
    if (r.subcategoryName) updatePayload.sub_category = r.subcategoryName;
    const { error: updErr } = await supabase
      .from('inventory_items')
      .update(updatePayload)
      .eq('id', r.productId).eq('clinic_id', clinicId).select('id').single();
    if (updErr) { failed++; continue; }
    success++;
  }
  return { success, failed };
}

export default function MasterProducts() {
  const { clinic } = useClinic();
  const queryClient = useQueryClient();
  const { data: brands = [] } = useBrandsLookup();
  const { data: productCategories = [] } = useProductCategoriesLookup();
  const { unitList } = useUnitsOfMeasure();
  const [searchTerm, setSearchTerm] = useState('');
  const { rates: gstRates } = useGSTRates();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [drugSearchTerm, setDrugSearchTerm] = useState('');
  const [showBulkUpload, setShowBulkUpload] = useState(false);
  const [showCategoryMappingUpload, setShowCategoryMappingUpload] = useState(false);
  const [showAutoFix, setShowAutoFix] = useState(false);
  const [showMergeDupes, setShowMergeDupes] = useState(false);
  const [imageUploading, setImageUploading] = useState(false);
  const [aiImageLoading, setAiImageLoading] = useState(false);
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({
    basic: true, classification: true, specs: false, pricing: true, stock: false, procedures: false,
  });
  const [linkedProcedures, setLinkedProcedures] = useState<{ procedure_id: string; default_quantity: number; is_required: boolean }[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { data: drugMasterResults = [] } = useDrugMasterSearch(drugSearchTerm);

  // Cascade categories
  const topCategories = useMemo(() => productCategories.filter((c: any) => c.level === 0 || !c.parent_id), [productCategories]);
  const subCategories = useMemo(() => {
    if (!form.product_category_id) return [];
    return productCategories.filter((c: any) => c.parent_id === form.product_category_id);
  }, [productCategories, form.product_category_id]);
  const productTypes = useMemo(() => {
    if (!form.sub_category_id) return [];
    return productCategories.filter((c: any) => c.parent_id === form.sub_category_id);
  }, [productCategories, form.sub_category_id]);

  const toggleSection = (key: string) => setExpandedSections(prev => ({ ...prev, [key]: !prev[key] }));

  const productTemplateColumns: ColumnMapping[] = [
    { templateColumn: 'Item Name', required: true, description: 'Product/item name' },
    { templateColumn: 'Item Code', required: false, description: 'Unique product code' },
    { templateColumn: 'SKU', required: false, description: 'Stock keeping unit' },
    { templateColumn: 'Product Subcategory', required: false, description: 'Sub-category — parent category derived automatically (AI-mapped)' },
    { templateColumn: 'Unit', required: false, description: 'unit/ml/mg/tablet etc.' },
    { templateColumn: 'HSN Code', required: false, description: 'HSN/SAC code' },
    { templateColumn: 'Generic Name', required: false },
    { templateColumn: 'Strength', required: false, description: 'e.g. 500mg' },
    { templateColumn: 'Manufacturer', required: false },
    { templateColumn: 'Description', required: false },
    { templateColumn: 'Barcode', required: false },
    { templateColumn: 'MRP', required: false, description: 'Maximum retail price' },
    { templateColumn: 'Selling Price', required: false, description: 'Your selling price' },
    { templateColumn: 'Purchase Price', required: false, description: 'Your purchase/cost price' },
    { templateColumn: 'Landed Cost', required: false, description: 'Total cost incl. freight & duties' },
    { templateColumn: 'Discount Type', required: false, description: 'percent or amount' },
    { templateColumn: 'Discount Value', required: false, description: 'e.g., 10 (for 10% or ₹10)' },
    { templateColumn: 'GST %', required: false, description: 'e.g., 12 or 18' },
    { templateColumn: 'Volume', required: false, description: 'e.g. 100' },
    { templateColumn: 'Volume Unit', required: false, description: 'ml/L/oz' },
    { templateColumn: 'Weight', required: false, description: 'e.g. 50' },
    { templateColumn: 'Weight Unit', required: false, description: 'g/kg/mg' },
    { templateColumn: 'Pack Size', required: false, description: 'Units per pack' },
    { templateColumn: 'Reorder Level', required: false },
    { templateColumn: 'Min Stock', required: false },
    { templateColumn: 'Max Stock', required: false },
    { templateColumn: 'Shelf Life Days', required: false },
    { templateColumn: 'Storage Conditions', required: false },
    { templateColumn: 'Opening Stock', required: false, description: 'Starting on-hand qty. Leave blank for 0. To add stock later use GRN or Stock Adjustment.' },
    { templateColumn: 'Batch No', required: false, description: 'Optional. Used only when Opening Stock > 0' },
    { templateColumn: 'Expiry Date', required: false, description: 'YYYY-MM-DD. Used only when Opening Stock > 0' },
    { templateColumn: 'Branch Code', required: false, description: 'Branch to receive Opening Stock. Defaults to first active branch.' },
  ];

  const categoryMappingTemplateColumns: ColumnMapping[] = [
    { templateColumn: 'Item Name', required: false, description: 'Existing product name (used to match)' },
    { templateColumn: 'Item Code', required: false, description: 'Existing product code (preferred match)' },
    { templateColumn: 'Subcategory', required: false, description: 'Sub-category — parent category derived automatically' },
  ];

  const { data: itemTypes = [] } = useQuery({
    queryKey: ['inventory-item-types'],
    queryFn: async () => {
      const { data, error } = await supabase.from('inventory_item_types').select('*').eq('is_active', true).order('display_order');
      if (error) throw error;
      return data as any[];
    },
  });

  const { data: procedures = [] } = useQuery({
    queryKey: ['clinic-procedures-for-mapping', clinic?.id],
    queryFn: async () => {
      if (!clinic?.id) return [];
      const { data, error } = await supabase.from('clinic_procedures' as any).select('id, procedure_name').eq('clinic_id', clinic.id).eq('is_active', true).order('procedure_name');
      if (error) throw error;
      return (data || []) as unknown as { id: string; procedure_name: string }[];
    },
    enabled: !!clinic?.id,
  });

  const { data: products = [], isLoading } = useQuery({
    queryKey: ['master-products', clinic?.id],
    queryFn: async () => {
      if (!clinic?.id) return [];
      const { data, error } = await fetchAllRows(supabase
        .from('inventory_items')
        .select('id, item_name, item_code, item_category, unit_of_measure, hsn_code, generic_name, strength, manufacturer, description, barcode, brand_id, product_category_id, drug_master_id, product_image_url, is_active, mrp, selling_price, purchase_price, discount_type, discount_value, gst_percent, price_tax_mode, sku, volume_value, volume_unit, weight_value, weight_unit, sub_category, product_type, landed_cost, margin_percent, reorder_level, minimum_stock, maximum_stock, shelf_life_days, storage_conditions, pack_size, conversion_factor, secondary_unit')
        .eq('clinic_id', clinic.id)
        .eq('is_active', true)
        .order('item_name').order('id'));
      if (error) throw error;
      return (data || []) as ProductMaster[];
    },
    enabled: !!clinic?.id,
  });

  const saveMutation = useMutation({
    mutationFn: async (payload: Record<string, any>) => {
      if (!clinic?.id) throw new Error('No clinic');
      const priceErr = validateNonNegativeAmounts([
        { label: 'Purchase Price', value: payload.purchase_price },
        { label: 'Landed Cost', value: payload.landed_cost },
        { label: 'MRP', value: payload.mrp },
        { label: 'Selling Price', value: payload.selling_price },
        { label: 'GST %', value: payload.gst_percent, maxPercent: true },
        { label: 'Discount', value: payload.discount_value, maxPercent: payload.discount_type === 'percentage' },
      ]);
      if (priceErr) throw new Error(priceErr);
      // Resolve subcategory selection -> derive parent category id and names.
      // The user only picks a Subcategory; parent category is derived from the
      // hierarchy. On edit we keep the existing item_category untouched; on
      // insert we silently default it (medicine if generic_name/drug link exists,
      // else consumable) so billing/medicines/inventory continue to work.
      const subId = payload.sub_category_id || null;
      const subRow = subId ? productCategories.find((c: any) => c.id === subId) : null;
      const parentRow = subRow?.parent_id ? productCategories.find((c: any) => c.id === subRow.parent_id) : null;
      const resolvedCatId = parentRow?.id || payload.product_category_id || null;
      const resolvedSubName = subRow?.category_name || null;

      const insert: any = {
        clinic_id: clinic.id,
        item_name: payload.item_name,
        item_code: payload.item_code || null,
        sku: payload.sku || null,
        item_category: deriveItemCategory(
          { generic_name: payload.generic_name, drug_master_id: payload.drug_master_id },
          payload.id ? payload.item_category : null,
        ),
        unit_of_measure: payload.unit_of_measure,
        hsn_code: payload.hsn_code || null,
        generic_name: payload.generic_name || null,
        strength: payload.strength || null,
        manufacturer: payload.manufacturer || null,
        description: payload.description || null,
        barcode: payload.barcode || null,
        brand_id: payload.brand_id || null,
        product_category_id: resolvedCatId,
        drug_master_id: payload.drug_master_id || null,
        product_image_url: payload.product_image_url || null,
        sub_category: resolvedSubName,
        product_type: payload.product_type_id ? (productCategories.find((c: any) => c.id === payload.product_type_id)?.category_name || null) : null,
        volume_value: payload.volume_value ? parseFloat(payload.volume_value) : null,
        volume_unit: payload.volume_unit || null,
        weight_value: payload.weight_value ? parseFloat(payload.weight_value) : null,
        weight_unit: payload.weight_unit || null,
        pack_size: payload.pack_size ? parseInt(payload.pack_size) : null,
        conversion_factor: payload.conversion_factor ? parseFloat(payload.conversion_factor) : null,
        secondary_unit: payload.secondary_unit || null,
        shelf_life_days: payload.shelf_life_days ? parseInt(payload.shelf_life_days) : null,
        storage_conditions: payload.storage_conditions || null,
        purchase_price: payload.purchase_price ? parseFloat(payload.purchase_price) : null,
        landed_cost: payload.landed_cost ? parseFloat(payload.landed_cost) : null,
        ...(() => {
          const gstP = payload.gst_percent ? parseFloat(payload.gst_percent) : null;
          let mrpV: number | null = payload.mrp ? parseFloat(payload.mrp) : null;
          let spV: number | null = payload.selling_price ? parseFloat(payload.selling_price) : null;
          if (gstP != null && gstP >= 0) {
            if (mrpV && mrpV > 0 && (!spV || spV <= 0)) spV = +(mrpV / (1 + gstP / 100)).toFixed(2);
            else if (spV && spV > 0 && (!mrpV || mrpV <= 0)) mrpV = +(spV * (1 + gstP / 100)).toFixed(2);
          }
          return { mrp: mrpV, selling_price: spV, gst_percent: gstP };
        })(),
        price_tax_mode: payload.price_tax_mode || null,
        discount_type: payload.discount_type || null,
        discount_value: payload.discount_value ? parseFloat(payload.discount_value) : null,
        reorder_level: payload.reorder_level ? parseInt(payload.reorder_level) : null,
        minimum_stock: payload.minimum_stock ? parseInt(payload.minimum_stock) : null,
        maximum_stock: payload.maximum_stock ? parseInt(payload.maximum_stock) : null,
      };

      let itemId = payload.id;
      if (itemId) {
        const { error } = await supabase.from('inventory_items').update(insert).eq('id', itemId).eq('clinic_id', clinic.id).select('id').single();
        if (error) throw error;
      } else {
        insert.current_stock = 0;
        insert.mrp = insert.mrp || 0;
        insert.selling_price = insert.selling_price || 0;
        const { data, error } = await supabase.from('inventory_items').insert(insert).select('id').single();
        if (error) throw error;
        itemId = data.id;
      }

      if (itemId) {
        const { error: mappingError } = await supabase.rpc('replace_clinic_product_mappings', {
          p_clinic_id: clinic.id, p_item_id: itemId,
          p_rows: linkedProcedures.map(lp => ({ procedure_id: lp.procedure_id, quantity_per_session: lp.default_quantity, is_required: lp.is_required })),
        });
        if (mappingError) throw mappingError;
      }
    },
    onSuccess: () => {
      toast.success(editingId ? 'Product updated' : 'Product created');
      queryClient.invalidateQueries({ queryKey: ['master-products'] });
      handleClose();
    },
    onError: (e: any) => toast.error(e.message || 'Failed to save'),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      if (!clinic?.id) throw new Error("Select a clinic");
      const { error } = await supabase.from('inventory_items').update({ is_active: false }).eq('id', id).eq('clinic_id', clinic.id).select('id').single();
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success('Product deleted');
      queryClient.invalidateQueries({ queryKey: ['master-products'] });
    },
  });

  const handleClose = () => {
    setDialogOpen(false);
    setEditingId(null);
    setForm({ ...emptyForm });
    setDrugSearchTerm('');
    setLinkedProcedures([]);
    setExpandedSections({ basic: true, classification: true, specs: false, pricing: true, stock: false, procedures: false });
  };

  const handleEdit = async (p: ProductMaster) => {
    setEditingId(p.id);
    // Try to resolve the existing sub_category text back to a category row id
    // so the single Sub-Category combobox can pre-select it.
    const matchedSubRow = p.sub_category
      ? productCategories.find((c: any) =>
          c.parent_id && c.category_name?.toLowerCase() === p.sub_category!.toLowerCase()
            && (!p.product_category_id || c.parent_id === p.product_category_id)
        )
      : null;

    setForm({
      item_name: p.item_name, item_code: p.item_code || '', sku: p.sku || '',
      barcode: p.barcode || '', description: p.description || '',
      item_category: p.item_category, unit_of_measure: p.unit_of_measure || 'unit',
      product_category_id: p.product_category_id || '',
      sub_category_id: matchedSubRow?.id || '',
      product_type_id: '',
      brand_id: p.brand_id || '',
      hsn_code: p.hsn_code || '', generic_name: p.generic_name || '',
      strength: p.strength || '', manufacturer: p.manufacturer || '',
      volume_value: p.volume_value?.toString() || '', volume_unit: p.volume_unit || '',
      weight_value: p.weight_value?.toString() || '', weight_unit: p.weight_unit || '',
      pack_size: p.pack_size?.toString() || '', conversion_factor: p.conversion_factor?.toString() || '',
      secondary_unit: p.secondary_unit || '',
      shelf_life_days: p.shelf_life_days?.toString() || '', storage_conditions: p.storage_conditions || '',
      purchase_price: p.purchase_price?.toString() || '', landed_cost: p.landed_cost?.toString() || '',
      mrp: p.mrp?.toString() || '', selling_price: p.selling_price?.toString() || '',
      discount_type: p.discount_type || '', discount_value: p.discount_value?.toString() || '',
      gst_percent: p.gst_percent?.toString() || '',
      price_tax_mode: p.price_tax_mode || '',
      reorder_level: p.reorder_level?.toString() || '', minimum_stock: p.minimum_stock?.toString() || '',
      maximum_stock: p.maximum_stock?.toString() || '',
      drug_master_id: p.drug_master_id || '', product_image_url: p.product_image_url || '',
    });

    // Load existing procedure mappings
    const { data: mappings } = await supabase.from('procedure_consumables').select('procedure_id, default_quantity, is_required').eq('inventory_item_id', p.id);
    if (mappings) setLinkedProcedures(mappings.map((m: any) => ({ procedure_id: m.procedure_id, default_quantity: m.default_quantity || 1, is_required: m.is_required ?? false })));

    setDialogOpen(true);
  };

  const handleDrugMasterSelect = (drug: any) => {
    setForm(prev => ({
      ...prev, drug_master_id: drug.id, item_name: drug.drug_name,
      generic_name: drug.generic_name || '', strength: drug.strength || '',
      hsn_code: drug.hsn_code || '', manufacturer: drug.manufacturer || '',
      item_category: 'medicine',
    }));
    setDrugSearchTerm('');
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) { toast.error('Image must be less than 5MB'); return; }
    setImageUploading(true);
    try {
      const ext = file.name.split('.').pop() || 'jpg';
      const path = `${clinic?.id}/${Date.now()}.${ext}`;
      const { error: uploadError } = await supabase.storage.from('product-images').upload(path, file, { upsert: true });
      if (uploadError) throw uploadError;
      const { data: urlData } = supabase.storage.from('product-images').getPublicUrl(path);
      setForm(prev => ({ ...prev, product_image_url: urlData.publicUrl }));
      toast.success('Image uploaded');
    } catch (err: any) { toast.error(err.message || 'Failed to upload image'); }
    finally { setImageUploading(false); if (fileInputRef.current) fileInputRef.current.value = ''; }
  };

  const handleAiImageSearch = async () => {
    if (!form.item_name.trim()) { toast.error('Enter a product name first'); return; }
    setAiImageLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('search-product-image', { body: { product_name: form.item_name, category: form.item_category } });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      const base64 = data?.image_base64;
      if (!base64) throw new Error('No image generated');
      const base64Data = base64.replace(/^data:image\/\w+;base64,/, '');
      const byteCharacters = atob(base64Data);
      const byteNumbers = new Array(byteCharacters.length);
      for (let i = 0; i < byteCharacters.length; i++) byteNumbers[i] = byteCharacters.charCodeAt(i);
      const blob = new Blob([new Uint8Array(byteNumbers)], { type: 'image/png' });
      const path = `${clinic?.id}/ai-${Date.now()}.png`;
      const { error: uploadError } = await supabase.storage.from('product-images').upload(path, blob, { upsert: true, contentType: 'image/png' });
      if (uploadError) throw uploadError;
      const { data: urlData } = supabase.storage.from('product-images').getPublicUrl(path);
      setForm(prev => ({ ...prev, product_image_url: urlData.publicUrl }));
      toast.success('AI image generated & uploaded');
    } catch (err: any) { toast.error(err.message || 'Failed to generate image'); }
    finally { setAiImageLoading(false); }
  };

  const addProcedureMapping = (procId: string) => {
    if (linkedProcedures.find(lp => lp.procedure_id === procId)) return;
    setLinkedProcedures(prev => [...prev, { procedure_id: procId, default_quantity: 1, is_required: false }]);
  };

  const removeProcedureMapping = (procId: string) => {
    setLinkedProcedures(prev => prev.filter(lp => lp.procedure_id !== procId));
  };

  const updateProcedureMapping = (procId: string, field: string, value: any) => {
    setLinkedProcedures(prev => prev.map(lp => lp.procedure_id === procId ? { ...lp, [field]: value } : lp));
  };

  const getBrandName = (id: string | null) => brands.find(b => b.id === id)?.brand_name;
  const getCategoryName = (id: string | null) => productCategories.find((c: any) => c.id === id)?.category_name;

  const computedMargin = useMemo(() => {
    const sp = parseFloat(form.selling_price);
    const pp = parseFloat(form.purchase_price);
    if (sp > 0 && pp > 0) return (((sp - pp) / sp) * 100).toFixed(1);
    return null;
  }, [form.selling_price, form.purchase_price]);

  const filtered = products.filter(p =>
    p.item_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (p.item_code || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
    (p.generic_name || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
    (p.sku || '').toLowerCase().includes(searchTerm.toLowerCase())
  );
  const { paginatedData: paginatedProducts, currentPage, pageSize, totalItems, setCurrentPage, setPageSize: handlePageSizeChange } = useTablePagination(filtered);

  const SectionHeader = ({ title, sectionKey, icon }: { title: string; sectionKey: string; icon?: React.ReactNode }) => (
    <button type="button" onClick={() => toggleSection(sectionKey)}
      className="w-full flex items-center justify-between py-2 px-3 rounded-md bg-muted/50 hover:bg-muted text-sm font-semibold">
      <span className="flex items-center gap-2">{icon}{title}</span>
      {expandedSections[sectionKey] ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
    </button>
  );

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <CardTitle className="text-lg flex items-center gap-2">
              <Package className="h-5 w-5" /> Product Master
            </CardTitle>
            <CardDescription>Define your product catalog with full classification, pricing & MIS parameters.</CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant="outline" onClick={() => setShowBulkUpload(true)}>
              <Upload className="h-4 w-4 mr-1" /> Bulk Upload
            </Button>
            <Button size="sm" variant="outline" onClick={() => setShowMergeDupes(true)}>
              <GitMerge className="h-4 w-4 mr-1" /> Find &amp; Merge Duplicates
            </Button>
            <Button size="sm" variant="outline" onClick={() => setShowCategoryMappingUpload(true)} className="border-dashed border-primary/50 text-primary hover:bg-primary/5">
              <Sparkles className="h-4 w-4 mr-1" /> Map Missing Categories
            </Button>
            <Button size="sm" variant="outline" onClick={() => setShowAutoFix(true)} className="border-dashed border-primary/50 text-primary hover:bg-primary/5 relative">
              <Wand2 className="h-4 w-4 mr-1" /> Auto-Fix Missing Categories
              {(() => {
                const missing = products.filter(p => !p.product_category_id || !p.sub_category).length;
                return missing > 0 ? (
                  <Badge variant="secondary" className="ml-2 h-5 px-1.5 text-xs">{missing}</Badge>
                ) : null;
              })()}
            </Button>
            <Dialog open={dialogOpen} onOpenChange={(v) => { if (!v) handleClose(); else setDialogOpen(true); }}>
              <DialogTrigger asChild>
                <Button size="sm"><Plus className="h-4 w-4 mr-1" /> Add Product</Button>
              </DialogTrigger>
              <DialogContent className="max-w-3xl max-h-[90vh]">
                <DialogHeader>
                  <DialogTitle>{editingId ? 'Edit Product' : 'Add Product'}</DialogTitle>
                </DialogHeader>
                <div className="space-y-3 max-h-[68vh] overflow-y-auto pr-1">

                  {/* Product Image */}
                  <div className="border rounded-lg p-3 bg-muted/30">
                    <Label className="text-sm font-medium flex items-center gap-1 mb-2">
                      <ImagePlus className="h-3.5 w-3.5" /> Product Image
                    </Label>
                    <div className="flex items-start gap-4">
                      {form.product_image_url ? (
                        <div className="relative w-16 h-16 rounded-lg overflow-hidden border bg-background flex-shrink-0">
                          <img src={form.product_image_url} alt="Product" className="w-full h-full object-cover" />
                          <button type="button" onClick={() => setForm(prev => ({ ...prev, product_image_url: '' }))}
                            className="absolute top-0.5 right-0.5 bg-destructive text-destructive-foreground rounded-full p-0.5">
                            <X className="h-3 w-3" />
                          </button>
                        </div>
                      ) : (
                        <div className="w-16 h-16 rounded-lg border-2 border-dashed border-muted-foreground/30 flex items-center justify-center bg-background flex-shrink-0">
                          <ImagePlus className="h-5 w-5 text-muted-foreground/50" />
                        </div>
                      )}
                      <div className="flex flex-col gap-1.5 flex-1">
                        <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />
                        <Button type="button" variant="outline" size="sm" onClick={() => fileInputRef.current?.click()} disabled={imageUploading} className="gap-1.5">
                          {imageUploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
                          {imageUploading ? 'Uploading...' : 'Upload'}
                        </Button>
                        <Button type="button" variant="outline" size="sm" onClick={handleAiImageSearch}
                          disabled={aiImageLoading || !form.item_name.trim()} className="gap-1.5 border-dashed border-primary/50 text-primary hover:bg-primary/5">
                          {aiImageLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                          {aiImageLoading ? 'Generating...' : 'AI Generate'}
                        </Button>
                      </div>
                    </div>
                  </div>

                  {/* Drug Master Link */}
                  <div className="border border-dashed border-primary/30 rounded-lg p-3 bg-primary/5">
                    <Label className="text-sm font-medium flex items-center gap-1 mb-2">
                      <Link2 className="h-3.5 w-3.5" /> Link to Drug Master
                    </Label>
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <Input placeholder="Search drug name or generic name..." value={drugSearchTerm}
                        onChange={(e) => setDrugSearchTerm(e.target.value)} className="pl-9" />
                    </div>
                    {drugMasterResults.length > 0 && drugSearchTerm.length >= 2 && (
                      <div className="mt-2 border rounded-md max-h-32 overflow-y-auto">
                        {drugMasterResults.map((drug) => (
                          <button key={drug.id} onClick={() => handleDrugMasterSelect(drug)}
                            className="w-full text-left px-3 py-1.5 hover:bg-muted/50 text-sm border-b last:border-b-0">
                            <span className="font-medium">{drug.drug_name}</span>
                            {drug.generic_name && <span className="text-muted-foreground ml-2">({drug.generic_name})</span>}
                          </button>
                        ))}
                      </div>
                    )}
                    {form.drug_master_id && (
                      <div className="mt-2 flex items-center gap-2">
                        <Badge variant="secondary" className="text-xs">✓ Linked</Badge>
                        <Button variant="ghost" size="sm" className="h-5 text-xs"
                          onClick={() => setForm(prev => ({ ...prev, drug_master_id: '' }))}>Unlink</Button>
                      </div>
                    )}
                  </div>

                  {/* SECTION: Basic Info */}
                  <SectionHeader title="Basic Info" sectionKey="basic" />
                  {expandedSections.basic && (
                    <div className="space-y-3 pl-1">
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                        <div><Label className="text-xs">Item Name *</Label><Input value={form.item_name} onChange={e => setForm({ ...form, item_name: e.target.value })} /></div>
                        <div><Label className="text-xs">Item Code</Label><Input value={form.item_code} onChange={e => setForm({ ...form, item_code: e.target.value })} /></div>
                        <div><Label className="text-xs">SKU</Label><Input value={form.sku} onChange={e => setForm({ ...form, sku: e.target.value })} placeholder="Stock keeping unit" /></div>
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div><Label className="text-xs">Barcode</Label><Input value={form.barcode} onChange={e => setForm({ ...form, barcode: e.target.value })} /></div>
                        <div><Label className="text-xs">Description</Label><Input value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} /></div>
                      </div>
                    </div>
                  )}

                  {/* SECTION: Classification */}
                  <SectionHeader title="Classification" sectionKey="classification" />
                  {expandedSections.classification && (
                    <div className="space-y-3 pl-1">
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <Label className="text-xs">Sub-Category</Label>
                          <Select
                            value={form.sub_category_id}
                            onValueChange={v => {
                              const sub = productCategories.find((c: any) => c.id === v);
                              setForm({
                                ...form,
                                sub_category_id: v,
                                product_category_id: sub?.parent_id || '',
                                product_type_id: '',
                              });
                            }}
                          >
                            <SelectTrigger><SelectValue placeholder="Select sub-category" /></SelectTrigger>
                            <SelectContent className="max-h-72">
                              {topCategories.map((parent: any) => {
                                const subs = productCategories.filter((c: any) => c.parent_id === parent.id);
                                if (subs.length === 0) return null;
                                return (
                                  <div key={parent.id}>
                                    <div className="px-2 py-1 text-[10px] font-semibold uppercase text-muted-foreground bg-muted/50">
                                      {parent.category_name}
                                    </div>
                                    {subs.map((s: any) => (
                                      <SelectItem key={s.id} value={s.id} className="text-xs">
                                        {s.category_name}
                                      </SelectItem>
                                    ))}
                                  </div>
                                );
                              })}
                            </SelectContent>
                          </Select>
                          {form.product_category_id && (
                            <p className="text-[10px] text-muted-foreground mt-1">
                              Category: <span className="font-medium text-foreground">{getCategoryName(form.product_category_id)}</span>
                            </p>
                          )}
                        </div>
                        <div>
                          <Label className="text-xs">Brand</Label>
                          <Select value={form.brand_id} onValueChange={v => setForm({ ...form, brand_id: v })}>
                            <SelectTrigger><SelectValue placeholder="Select brand" /></SelectTrigger>
                            <SelectContent>{brands.map(b => <SelectItem key={b.id} value={b.id}>{b.brand_name}</SelectItem>)}</SelectContent>
                          </Select>
                        </div>
                      </div>
                      {(form.generic_name || form.drug_master_id) && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                          <div><Label className="text-xs">Generic Name</Label><Input value={form.generic_name} onChange={e => setForm({ ...form, generic_name: e.target.value })} /></div>
                          <div><Label className="text-xs">Strength</Label><Input value={form.strength} onChange={e => setForm({ ...form, strength: e.target.value })} placeholder="e.g. 500mg" /></div>
                          <div><Label className="text-xs">Manufacturer</Label><Input value={form.manufacturer} onChange={e => setForm({ ...form, manufacturer: e.target.value })} /></div>
                        </div>
                      )}
                      {!form.generic_name && !form.drug_master_id && (
                        <div>
                          <Label className="text-xs">Generic Name <span className="text-muted-foreground">(fill if this is a medicine)</span></Label>
                          <Input value={form.generic_name} onChange={e => setForm({ ...form, generic_name: e.target.value })} placeholder="Optional — only for medicines" />
                        </div>
                      )}
                    </div>
                  )}

                  {/* SECTION: Specifications */}
                  <SectionHeader title="Specifications (Volume, Weight, Shelf Life)" sectionKey="specs" />
                  {expandedSections.specs && (
                    <div className="space-y-3 pl-1">
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                        <div><Label className="text-xs">Unit</Label>
                          <Select value={form.unit_of_measure} onValueChange={v => setForm({ ...form, unit_of_measure: v })}>
                            <SelectTrigger><SelectValue /></SelectTrigger>
                            <SelectContent>{unitList.map(u => <SelectItem key={u.code} value={u.code}>{u.label}</SelectItem>)}</SelectContent>
                          </Select>
                        </div>
                        <div><Label className="text-xs">Pack Size</Label><Input type="number" value={form.pack_size} onChange={e => setForm({ ...form, pack_size: e.target.value })} placeholder="e.g. 10" /></div>
                        <div><Label className="text-xs">Conversion Factor</Label><Input type="number" value={form.conversion_factor} onChange={e => setForm({ ...form, conversion_factor: e.target.value })} /></div>
                        <div><Label className="text-xs">Secondary Unit</Label><Input value={form.secondary_unit} onChange={e => setForm({ ...form, secondary_unit: e.target.value })} placeholder="e.g. strip" /></div>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                        <div><Label className="text-xs">Volume</Label><Input type="number" value={form.volume_value} onChange={e => setForm({ ...form, volume_value: e.target.value })} placeholder="100" /></div>
                        <div><Label className="text-xs">Vol. Unit</Label>
                          <Select value={form.volume_unit} onValueChange={v => setForm({ ...form, volume_unit: v })}>
                            <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
                            <SelectContent>{VOLUME_UNITS.map(u => <SelectItem key={u} value={u}>{u}</SelectItem>)}</SelectContent>
                          </Select>
                        </div>
                        <div><Label className="text-xs">Weight</Label><Input type="number" value={form.weight_value} onChange={e => setForm({ ...form, weight_value: e.target.value })} placeholder="50" /></div>
                        <div><Label className="text-xs">Wt. Unit</Label>
                          <Select value={form.weight_unit} onValueChange={v => setForm({ ...form, weight_unit: v })}>
                            <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
                            <SelectContent>{WEIGHT_UNITS.map(u => <SelectItem key={u} value={u}>{u}</SelectItem>)}</SelectContent>
                          </Select>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div><Label className="text-xs">Shelf Life (days)</Label><Input type="number" value={form.shelf_life_days} onChange={e => setForm({ ...form, shelf_life_days: e.target.value })} /></div>
                        <div><Label className="text-xs">Storage Conditions</Label><Input value={form.storage_conditions} onChange={e => setForm({ ...form, storage_conditions: e.target.value })} placeholder="e.g. Cool & dry place" /></div>
                      </div>
                    </div>
                  )}

                  {/* SECTION: Pricing & Tax */}
                  <SectionHeader title="Pricing & Tax" sectionKey="pricing" />
                  {expandedSections.pricing && (
                    <div className="space-y-3 pl-1">
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                        <div><Label className="text-xs">Purchase Price (₹)</Label><Input type="number" value={form.purchase_price} onChange={e => setForm({ ...form, purchase_price: e.target.value })} placeholder="0.00" /></div>
                        <div><Label className="text-xs">Landed Cost (₹)</Label><Input type="number" value={form.landed_cost} onChange={e => setForm({ ...form, landed_cost: e.target.value })} placeholder="0.00" /></div>
                        <div>
                          <Label className="text-xs">MRP / Gross (₹)</Label>
                          <Input
                            type="number"
                            value={form.mrp}
                            onChange={e => setForm({ ...form, mrp: e.target.value })}
                            onBlur={() => {
                              const mrp = parseFloat(form.mrp);
                              const sp = parseFloat(form.selling_price);
                              const gst = parseFloat(form.gst_percent);
                              if (mrp > 0 && (!sp || sp <= 0) && gst >= 0) {
                                setForm(f => ({ ...f, selling_price: (mrp / (1 + gst / 100)).toFixed(2) }));
                              }
                            }}
                            placeholder="0.00"
                          />
                          <div className="text-[10px] text-muted-foreground mt-0.5">Tax-inclusive price</div>
                        </div>
                        <div>
                          <Label className="text-xs">Selling Price (₹)</Label>
                          <Input
                            type="number"
                            value={form.selling_price}
                            onChange={e => setForm({ ...form, selling_price: e.target.value })}
                            onBlur={() => {
                              const mrp = parseFloat(form.mrp);
                              const sp = parseFloat(form.selling_price);
                              const gst = parseFloat(form.gst_percent);
                              if (sp > 0 && (!mrp || mrp <= 0) && gst >= 0) {
                                setForm(f => ({ ...f, mrp: (sp * (1 + gst / 100)).toFixed(2) }));
                              }
                            }}
                            placeholder="0.00"
                          />
                          <div className="text-[10px] text-muted-foreground mt-0.5">Taxable value (pre-tax)</div>
                        </div>
                      </div>
                      {(() => {
                        const mrp = parseFloat(form.mrp);
                        const sp = parseFloat(form.selling_price);
                        const gst = parseFloat(form.gst_percent);
                        if (!(mrp > 0) || !(gst >= 0)) return null;
                        const taxable = mrp / (1 + gst / 100);
                        const tax = mrp - taxable;
                        const mismatch = sp > 0 && Math.abs(sp - taxable) > 0.05;
                        return (
                          <div className="flex items-center gap-2 flex-wrap text-xs px-1">
                            <span className="text-muted-foreground">
                              MRP ₹{mrp.toFixed(2)} = Taxable ₹{taxable.toFixed(2)} + GST {gst}% ₹{tax.toFixed(2)}
                            </span>
                            {mismatch && (
                              <>
                                <span className="text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded">
                                  Selling Price doesn't match — expected ₹{taxable.toFixed(2)}
                                </span>
                                <button
                                  type="button"
                                  className="text-blue-700 underline"
                                  onClick={() => setForm(f => ({ ...f, selling_price: taxable.toFixed(2) }))}
                                >
                                  Auto-fix
                                </button>
                              </>
                            )}
                          </div>
                        );
                      })()}
                      {computedMargin && (
                        <div className="text-xs text-muted-foreground px-1">
                          Margin: <span className="font-medium text-foreground">{computedMargin}%</span>
                        </div>
                      )}
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                        <div>
                          <Label className="text-xs">GST %</Label>
                          <Select value={form.gst_percent?.toString() || ''} onValueChange={v => {
                            const selectedRate = gstRates.find(r => r.rate_percent.toString() === v);
                            setForm({ ...form, gst_percent: v, hsn_code: selectedRate?.hsn_code || form.hsn_code });
                          }}>
                            <SelectTrigger><SelectValue placeholder="Select GST" /></SelectTrigger>
                            <SelectContent>{gstRates.map(rate => <SelectItem key={rate.id} value={rate.rate_percent.toString()}>{rate.rate_percent}% - {rate.description || rate.rate_code}</SelectItem>)}</SelectContent>
                          </Select>
                        </div>
                        <div>
                          <Label className="text-xs">Price GST</Label>
                          <Select value={form.price_tax_mode || 'default'} onValueChange={v => setForm({ ...form, price_tax_mode: v === 'default' ? '' : v })}>
                  <SelectTrigger className=""><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="default">Clinic default</SelectItem>
                    <SelectItem value="exclusive">Exclusive (GST added on top)</SelectItem>
                    <SelectItem value="inclusive">Inclusive (price includes GST)</SelectItem>
                    <SelectItem value="none">No GST</SelectItem>
                  </SelectContent>
                </Select>
                        </div>
                        <div><Label className="text-xs">HSN Code</Label><Input value={form.hsn_code} onChange={e => setForm({ ...form, hsn_code: e.target.value })} /></div>
                        <div>
                          <Label className="text-xs">Discount Type</Label>
                          <Select value={form.discount_type} onValueChange={v => setForm({ ...form, discount_type: v })}>
                            <SelectTrigger><SelectValue placeholder="None" /></SelectTrigger>
                            <SelectContent>
                              <SelectItem value="percent">Percent</SelectItem>
                              <SelectItem value="amount">Amount</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <div><Label className="text-xs">Discount Value</Label><Input type="number" value={form.discount_value} onChange={e => setForm({ ...form, discount_value: e.target.value })} placeholder="0" /></div>
                      </div>
                    </div>
                  )}

                  {/* SECTION: Stock Parameters */}
                  <SectionHeader title="Stock Parameters" sectionKey="stock" />
                  {expandedSections.stock && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pl-1">
                      <div><Label className="text-xs">Reorder Level</Label><Input type="number" value={form.reorder_level} onChange={e => setForm({ ...form, reorder_level: e.target.value })} /></div>
                      <div><Label className="text-xs">Minimum Stock</Label><Input type="number" value={form.minimum_stock} onChange={e => setForm({ ...form, minimum_stock: e.target.value })} /></div>
                      <div><Label className="text-xs">Maximum Stock</Label><Input type="number" value={form.maximum_stock} onChange={e => setForm({ ...form, maximum_stock: e.target.value })} /></div>
                    </div>
                  )}

                  {/* SECTION: Procedure Consumable Mapping */}
                  <SectionHeader title="Procedure Consumable Mapping" sectionKey="procedures" icon={<Beaker className="h-4 w-4" />} />
                  {expandedSections.procedures && (
                    <div className="space-y-3 pl-1">
                      <div>
                        <Label className="text-xs">Link to Procedure</Label>
                        <Select value="" onValueChange={v => addProcedureMapping(v)}>
                          <SelectTrigger><SelectValue placeholder="Select procedure to link" /></SelectTrigger>
                          <SelectContent>
                            {procedures.filter(p => !linkedProcedures.find(lp => lp.procedure_id === p.id)).map(p => (
                              <SelectItem key={p.id} value={p.id}>{p.procedure_name}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      {linkedProcedures.length > 0 && (
                        <div className="border rounded-md">
                          <Table>
                            <TableHeader>
                              <TableRow>
                                <TableHead className="text-xs">Procedure</TableHead>
                                <TableHead className="text-xs w-24">Qty</TableHead>
                                <TableHead className="text-xs w-20">Required</TableHead>
                                <TableHead className="w-10"></TableHead>
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              {linkedProcedures.map(lp => {
                                const proc = procedures.find(p => p.id === lp.procedure_id);
                                return (
                                  <TableRow key={lp.procedure_id}>
                                    <TableCell className="text-xs">{proc?.procedure_name || lp.procedure_id}</TableCell>
                                    <TableCell><Input type="number" className="h-7 text-xs" defaultValue={lp.default_quantity} onBlur={e => updateProcedureMapping(lp.procedure_id, 'default_quantity', parseFloat(e.target.value) || 1)} /></TableCell>
                                    <TableCell>
                                      <Checkbox checked={lp.is_required} onCheckedChange={v => updateProcedureMapping(lp.procedure_id, 'is_required', !!v)} />
                                    </TableCell>
                                    <TableCell><Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => removeProcedureMapping(lp.procedure_id)}><X className="h-3 w-3" /></Button></TableCell>
                                  </TableRow>
                                );
                              })}
                            </TableBody>
                          </Table>
                        </div>
                      )}
                    </div>
                  )}

                </div>
                <DialogFooter>
                  <Button variant="outline" onClick={handleClose}>Cancel</Button>
                  <Button onClick={() => saveMutation.mutate({ ...form, id: editingId || undefined })}
                    disabled={!form.item_name || saveMutation.isPending}>
                    {saveMutation.isPending ? 'Saving...' : editingId ? 'Update' : 'Create'}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="relative max-w-sm mb-4">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Search products..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="pl-9" />
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <div className="animate-pulse text-muted-foreground text-sm">Loading…</div>
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground">
            <Package className="h-10 w-10 mx-auto mb-2 opacity-40" />
            <p className="text-sm">No products yet. Add your first product to the catalog.</p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Image</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Code / SKU</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Brand</TableHead>
                  <TableHead>Purchase ₹</TableHead>
                  <TableHead>MRP ₹</TableHead>
                  <TableHead>Selling ₹</TableHead>
                  <TableHead>Margin</TableHead>
                  <TableHead>GST %</TableHead>
                  <TableHead>Volume</TableHead>
                  <TableHead>Stock Params</TableHead>
                  <TableHead className="w-[50px]"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginatedProducts.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell>
                      {p.product_image_url ? (
                        <img src={p.product_image_url} alt={p.item_name} className="w-10 h-10 rounded object-cover border" />
                      ) : (
                        <div className="w-10 h-10 rounded border bg-muted flex items-center justify-center">
                          <Package className="h-4 w-4 text-muted-foreground/40" />
                        </div>
                      )}
                    </TableCell>
                    <TableCell>
                      <div>
                        <span className="font-medium">{p.item_name}</span>
                        {p.drug_master_id && <Badge variant="outline" className="ml-2 text-[10px] px-1 py-0">Drug</Badge>}
                      </div>
                      {p.generic_name && <span className="text-xs text-muted-foreground">{p.generic_name}{p.strength ? ` • ${p.strength}` : ''}</span>}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      <div>{p.item_code || '-'}</div>
                      {p.sku && <div className="text-[10px]">SKU: {p.sku}</div>}
                    </TableCell>
                    <TableCell className="text-xs">
                      <div>{getCategoryName(p.product_category_id) || '-'}</div>
                      {p.sub_category && <div className="text-[10px] text-muted-foreground">{p.sub_category}</div>}
                    </TableCell>
                    <TableCell className="text-xs">{getBrandName(p.brand_id) || '-'}</TableCell>
                    <TableCell className="text-sm">{p.purchase_price ? `₹${p.purchase_price}` : '-'}</TableCell>
                    <TableCell className="text-sm">{p.mrp ? `₹${p.mrp}` : '-'}</TableCell>
                    <TableCell className="text-sm">{p.selling_price ? `₹${p.selling_price}` : '-'}</TableCell>
                    <TableCell className="text-xs">
                      {p.margin_percent != null ? (
                        <Badge variant={p.margin_percent >= 30 ? 'default' : 'secondary'} className="text-[10px]">{p.margin_percent}%</Badge>
                      ) : '-'}
                    </TableCell>
                    <TableCell className="text-xs">
                      <TooltipProvider>
                        <Tooltip>
                          <TooltipTrigger>
                            {p.gst_percent != null ? `${p.gst_percent}%` : '-'}
                          </TooltipTrigger>
                          <TooltipContent>
                            {p.gst_percent != null ? `CGST: ${(p.gst_percent / 2).toFixed(1)}% | SGST: ${(p.gst_percent / 2).toFixed(1)}%` : 'No GST'}
                            {p.hsn_code && ` | HSN: ${p.hsn_code}`}
                          </TooltipContent>
                        </Tooltip>
                      </TooltipProvider>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {p.volume_value ? `${p.volume_value}${p.volume_unit || ''}` : p.weight_value ? `${p.weight_value}${p.weight_unit || ''}` : '-'}
                    </TableCell>
                    <TableCell>
                      {(p.reorder_level || p.minimum_stock || p.maximum_stock) ? (
                        <TooltipProvider>
                          <Tooltip>
                            <TooltipTrigger><Badge variant="outline" className="text-[10px]">✓</Badge></TooltipTrigger>
                            <TooltipContent>
                              ROL: {p.reorder_level ?? '-'} | Min: {p.minimum_stock ?? '-'} | Max: {p.maximum_stock ?? '-'}
                            </TooltipContent>
                          </Tooltip>
                        </TooltipProvider>
                      ) : <span className="text-muted-foreground text-xs">-</span>}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center justify-end gap-1">
                        <BackfillTaxButton
                          masterType="product"
                          masterId={p.id}
                          masterName={p.item_name}
                          gstPercent={p.gst_percent}
                        />
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button aria-label="More options" variant="ghost" size="icon" className="h-8 w-8"><MoreHorizontal className="h-4 w-4" /></Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => handleEdit(p)}><Pencil className="h-4 w-4 mr-2" /> Edit</DropdownMenuItem>
                            <DropdownMenuItem onClick={() => deleteMutation.mutate(p.id)} className="text-destructive"><Trash2 className="h-4 w-4 mr-2" /> Delete</DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            </div>
            <DataPagination currentPage={currentPage} totalItems={totalItems} pageSize={pageSize} onPageChange={setCurrentPage} onPageSizeChange={handlePageSizeChange} />
          </>
        )}
      </CardContent>

      {clinic?.id && (
        <BulkUploadDialog
          open={showBulkUpload}
          onClose={() => setShowBulkUpload(false)}
          entityType="product"
          clinicId={clinic.id}
          branchId={null}
          onComplete={() => {
            queryClient.invalidateQueries({ queryKey: ['master-products'] });
            queryClient.invalidateQueries({ queryKey: ['product-categories-lookup'] });
          }}
          templateColumns={productTemplateColumns}
          enableSmartCategoryMapping
          categoryTableName="product_categories"
          categoryColumns={{ category: '', subcategory: 'Product Subcategory' }}
          validateRow={(row, idx) => {
            if (!row['Item Name']?.toString().trim()) return { row: idx, status: 'error', message: 'Item Name is required', data: row };
            return { row: idx, status: 'valid', data: row };
          }}
          checkDuplicates={async (rows): Promise<DuplicateMatch[]> => {
            if (!clinic?.id) return [];
            const names = rows.map(r => String(r['Item Name'] || '').trim().toLowerCase()).filter(Boolean);
            const codes = rows.map(r => String(r['Item Code'] || '').trim().toLowerCase()).filter(Boolean);
            if (names.length === 0 && codes.length === 0) return [];
            const { data: existing } = await supabase
              .from('inventory_items')
              .select('id, item_name, item_code')
              .eq('clinic_id', clinic.id);
            const matches: DuplicateMatch[] = [];
            const seen = new Set<string>();
            (existing || []).forEach((item: any) => {
              const n = (item.item_name || '').toLowerCase();
              const c = (item.item_code || '').toLowerCase();
              const hitName = n && names.includes(n);
              const hitCode = c && codes.includes(c);
              if ((hitName || hitCode) && !seen.has(item.id)) {
                seen.add(item.id);
                matches.push({
                  extractedValue: item.item_name,
                  matchedId: item.id,
                  matchedName: item.item_name,
                  matchScore: 100,
                  matchField: hitCode ? 'item_code' : 'item_name',
                });
              }
            });
            return matches;
          }}
          importData={async (rows) => {
            let success = 0, failed = 0;
            // Fetch active branches once for Branch Code resolution + fallback
            const { data: branchList } = await supabase
              .from('clinic_branches')
              .select('id, branch_code')
              .eq('clinic_id', clinic.id)
              .eq('is_active', true)
              .order('branch_name');
            const branchByCode: Record<string, string> = {};
            (branchList || []).forEach((b: any) => {
              if (b.branch_code) branchByCode[String(b.branch_code).toLowerCase()] = b.id;
            });
            const defaultBranchId = (branchList || [])[0]?.id || null;

            for (const row of rows) {
              try {
                const dType = String(row['Discount Type'] || '').trim().toLowerCase();
                const genericName = row['Generic Name'] ? String(row['Generic Name']).trim() : null;
                const itemCategoryDefault = genericName ? 'medicine' : 'consumable';
                const itemCode = row['Item Code'] ? String(row['Item Code']).trim() : null;
                const openingStock = row['Opening Stock'] ? parseFloat(String(row['Opening Stock'])) : 0;

                const payload: any = {
                  clinic_id: clinic.id,
                  item_name: String(row['Item Name']).trim(),
                  item_code: itemCode,
                  sku: row['SKU'] ? String(row['SKU']).trim() : null,
                  item_category: itemCategoryDefault,
                  product_category_id: row.__category_id || null,
                  sub_category: row.__subcategory_name || (row['Product Subcategory'] ? String(row['Product Subcategory']).trim() : null),
                  unit_of_measure: row['Unit'] ? String(row['Unit']).trim() : 'unit',
                  hsn_code: row['HSN Code'] ? String(row['HSN Code']).trim() : null,
                  generic_name: genericName,
                  strength: row['Strength'] ? String(row['Strength']).trim() : null,
                  manufacturer: row['Manufacturer'] ? String(row['Manufacturer']).trim() : null,
                  description: row['Description'] ? String(row['Description']).trim() : null,
                  barcode: row['Barcode'] ? String(row['Barcode']).trim() : null,
                  discount_type: dType === 'percent' || dType === 'amount' ? dType : null,
                  discount_value: row['Discount Value'] ? parseFloat(String(row['Discount Value'])) : null,
                  ...(() => {
                    const gstP = row['GST %'] ? parseFloat(String(row['GST %'])) : 18;
                    let mrpV = row['MRP'] ? parseFloat(String(row['MRP'])) : 0;
                    let spV = row['Selling Price'] ? parseFloat(String(row['Selling Price'])) : 0;
                    if (mrpV > 0 && !(spV > 0)) spV = +(mrpV / (1 + gstP / 100)).toFixed(2);
                    else if (spV > 0 && !(mrpV > 0)) mrpV = +(spV * (1 + gstP / 100)).toFixed(2);
                    return { mrp: mrpV, selling_price: spV, gst_percent: gstP };
                  })(),
                  purchase_price: row['Purchase Price'] ? parseFloat(String(row['Purchase Price'])) : null,
                  landed_cost: row['Landed Cost'] ? parseFloat(String(row['Landed Cost'])) : null,
                  volume_value: row['Volume'] ? parseFloat(String(row['Volume'])) : null,
                  volume_unit: row['Volume Unit'] ? String(row['Volume Unit']).trim() : null,
                  weight_value: row['Weight'] ? parseFloat(String(row['Weight'])) : null,
                  weight_unit: row['Weight Unit'] ? String(row['Weight Unit']).trim() : null,
                  pack_size: row['Pack Size'] ? parseInt(String(row['Pack Size'])) : null,
                  reorder_level: row['Reorder Level'] ? parseInt(String(row['Reorder Level'])) : null,
                  minimum_stock: row['Min Stock'] ? parseInt(String(row['Min Stock'])) : null,
                  maximum_stock: row['Max Stock'] ? parseInt(String(row['Max Stock'])) : null,
                  shelf_life_days: row['Shelf Life Days'] ? parseInt(String(row['Shelf Life Days'])) : null,
                  storage_conditions: row['Storage Conditions'] ? String(row['Storage Conditions']).trim() : null,
                  is_active: true,
                };

                // Upsert by (clinic_id, item_code) when item_code is present; otherwise plain insert
                let itemId: string | null = null;
                if (itemCode) {
                  // Check if exists
                  const { data: existing } = await supabase
                    .from('inventory_items')
                    .select('id')
                    .eq('clinic_id', clinic.id)
                    .ilike('item_code', itemCode)
                    .maybeSingle();
                  if (existing?.id) {
                    itemId = existing.id;
                    const { error: updErr } = await supabase
                      .from('inventory_items')
                      .update(payload)
                      .eq('id', existing.id).eq('clinic_id', clinic.id).select('id').single();
                    if (updErr) throw updErr;
                  } else {
                    const { data: ins, error: insErr } = await supabase
                      .from('inventory_items')
                      .insert({ ...payload, current_stock: 0 })
                      .select('id')
                      .single();
                    if (insErr) throw insErr;
                    itemId = ins.id;
                  }
                } else {
                  const { data: ins, error: insErr } = await supabase
                    .from('inventory_items')
                    .insert({ ...payload, current_stock: 0 })
                    .select('id')
                    .single();
                  if (insErr) throw insErr;
                  itemId = ins.id;
                }

                // Opening stock: create batch + transaction, bump current_stock
                if (itemId && openingStock > 0) {
                  const branchCodeRaw = row['Branch Code'] ? String(row['Branch Code']).trim().toLowerCase() : '';
                  const branchId = (branchCodeRaw && branchByCode[branchCodeRaw]) || defaultBranchId;
                  if (branchId) {
                    const expiry = row['Expiry Date'] ? String(row['Expiry Date']).trim() : null;
                    const batchNo = row['Batch No'] ? String(row['Batch No']).trim() : `OPEN-${Date.now()}`;
                    const { data: batchIns } = await supabase
                      .from('stock_batches')
                      .insert({
                        inventory_item_id: itemId,
                        branch_id: branchId,
                        batch_number: batchNo,
                        expiry_date: expiry,
                        quantity_received: openingStock,
                        quantity_available: openingStock,
                        purchase_price: payload.purchase_price,
                        is_active: true,
                      })
                      .select('id')
                      .single();

                    const { data: itemNow } = await supabase
                      .from('inventory_items')
                      .select('current_stock')
                      .eq('id', itemId).eq('clinic_id', clinic.id)
                      .single();
                    const before = Number(itemNow?.current_stock || 0);
                    const after = before + openingStock;

                    await supabase.from('stock_transactions').insert({
                      clinic_id: clinic.id,
                      inventory_item_id: itemId,
                      batch_id: batchIns?.id || null,
                      branch_id: branchId,
                      transaction_type: 'opening_stock',
                      transaction_date: new Date().toISOString(),
                      quantity: openingStock,
                      unit_price: payload.purchase_price || 0,
                      total_amount: (payload.purchase_price || 0) * openingStock,
                      reference_type: 'bulk_upload',
                      stock_before: before,
                      stock_after: after,
                      notes: 'Opening stock from product bulk upload',
                      batch_number: batchNo,
                    });


                  }
                }

                success++;
              } catch (e) { console.error('Import row failed', e); failed++; }
            }
            return { success, failed };
          }}
        />
      )}


      {clinic?.id && (
        <BulkUploadDialog
          open={showCategoryMappingUpload}
          onClose={() => setShowCategoryMappingUpload(false)}
          entityType="product"
          clinicId={clinic.id}
          onComplete={() => {
            queryClient.invalidateQueries({ queryKey: ['master-products'] });
            queryClient.invalidateQueries({ queryKey: ['product-categories-lookup'] });
          }}
          templateColumns={categoryMappingTemplateColumns}
          enableSmartCategoryMapping
          categoryTableName="product_categories"
          categoryColumns={{ category: '', subcategory: 'Subcategory' }}
          validateRow={(row, idx) => {
            const itemName = row['Item Name']?.toString().trim();
            const itemCode = row['Item Code']?.toString().trim();
            const sub = row['Subcategory']?.toString().trim();
            if (!itemName && !itemCode) {
              return { row: idx, status: 'error', message: 'Item Name or Item Code is required to identify the product', data: row };
            }
            if (!sub) {
              return { row: idx, status: 'warning', message: 'No subcategory provided — AI will classify by product name', data: row };
            }
            return { row: idx, status: 'valid', data: row };
          }}
          importData={(rows) => importCategoryMappingRows(rows, clinic.id)}
        />
      )}

      {clinic?.id && (
        <AutoFixCategoriesDialog
          open={showAutoFix}
          onOpenChange={setShowAutoFix}
          clinicId={clinic.id}
        />
      )}

      {clinic?.id && (
        <MergeDuplicateProductsDialog
          open={showMergeDupes}
          onOpenChange={setShowMergeDupes}
          clinicId={clinic.id}
          onMerged={() => queryClient.invalidateQueries({ queryKey: ['master-products'] })}
        />
      )}
    </Card>
  );
}
