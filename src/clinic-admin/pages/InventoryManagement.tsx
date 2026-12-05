import { useState, useEffect, useMemo, useRef } from 'react';
import { loadInventory } from '@/lib/inventory/loadInventory';
import { useTablePagination } from '@/hooks/useTablePagination';
import { DataPagination } from '@/components/ui/data-pagination';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { useAuth } from '@/contexts/AuthContext';
import { useClinic } from '@/hooks/useClinic';
import { useClinicSettings } from '@/hooks/useClinicSettings';
import { useUnitsOfMeasure } from '@/hooks/useInventoryMasterData';
import { useBrandsLookup, useProductCategoriesLookup, useStorageLocationsLookup, useDrugMasterSearch } from '@/hooks/useInventoryMasters';
import { useGSTRates } from '@/hooks/useGSTRates';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { useClinicAdminHeaderActions } from '../hooks/useClinicAdminHeaderActions';
import { useBranchFilter } from '../hooks/useBranchFilter';
import { StockAdjustmentDialog, WriteoffsTab, ProductJourneyDialog } from '../components/inventory';
import { BulkStockAdjustmentDialog } from '../components/inventory/BulkStockAdjustmentDialog';
import { ProductDetailDialog } from '../components/inventory/ProductDetailDialog';
import { toast } from 'sonner';
import { useQuery } from '@tanstack/react-query';
import { Package, Plus, AlertTriangle, Calendar, Search, Truck, FileText, MoreHorizontal, Pencil, Trash2, Copy, FileSpreadsheet, ExternalLink, Link2, History } from 'lucide-react';
import { AiGenerateButton } from '@/components/ui/AiGenerateButton';
import { format, addDays, isBefore } from 'date-fns';
import { BulkUploadDialog, ColumnMapping, ValidationResult } from '@/components/bulk-upload/BulkUploadDialog';
import { useNavigate } from 'react-router-dom';
import { ExportDataButton } from '@/shared/components/tables';

type InventoryItemType = {
  id: string;
  type_code: string;
  type_name: string;
  display_order: number;
  is_active: boolean;
};
type InventoryItem = any;
type StockBatch = any;
type Vendor = any;

export default function InventoryManagement() {
  const { user } = useAuth();
  const { clinic } = useClinic();
  const { defaultInventoryGst, defaultMinStockLevel, defaultMaxStockLevel } = useClinicSettings();
  const { unitList } = useUnitsOfMeasure();
  const { setActions, clearActions } = useClinicAdminHeaderActions();
  const { selectedBranchId } = useBranchFilter();
  const navigate = useNavigate();
  const { rates: gstRates } = useGSTRates();
  const [activeTab, setActiveTab] = useState('items');
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [productSearchTerm, setProductSearchTerm] = useState('');
  const [batches, setBatches] = useState<StockBatch[]>([]);
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const loadSequence = useRef(0);
  const [searchTerm, setSearchTerm] = useState('');
  const [showAddItem, setShowAddItem] = useState(false);
  const [showAddVendor, setShowAddVendor] = useState(false);
  const [showAddStock, setShowAddStock] = useState(false);
  const [showAdjustStock, setShowAdjustStock] = useState(false);
  const [selectedItemForAdjustment, setSelectedItemForAdjustment] = useState<any>(null);
  const [showBulkUpload, setShowBulkUpload] = useState(false);
  const [showBulkAdjust, setShowBulkAdjust] = useState(false);
  const [showJourney, setShowJourney] = useState(false);
  const [selectedItemForJourney, setSelectedItemForJourney] = useState<any>(null);
  const [showFilters, setShowFilters] = useState(false);
  const [showDetail, setShowDetail] = useState(false);
  const [selectedItemForDetail, setSelectedItemForDetail] = useState<any>(null);
  const [filterUsageType, setFilterUsageType] = useState<string>('all');
  const [filterCategoryType, setFilterCategoryType] = useState<string>('all');
  const [filterBrand, setFilterBrand] = useState<string>('all');
  const [filterLowStock, setFilterLowStock] = useState(false);

  // Master data lookups
  const { data: brands = [] } = useBrandsLookup();
  const { data: productCategories = [] } = useProductCategoriesLookup();
  const { data: storageLocations = [] } = useStorageLocationsLookup(selectedBranchId);
  const [drugSearchTerm, setDrugSearchTerm] = useState('');
  const { data: drugMasterResults = [] } = useDrugMasterSearch(drugSearchTerm);

  // Fetch inventory item types from master table
  const { data: itemTypes = [] } = useQuery({
    queryKey: ['inventory-item-types'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('inventory_item_types')
        .select('*')
        .eq('is_active', true)
        .order('display_order');
      if (error) throw error;
      return data as InventoryItemType[];
    }
  });

  // Product master catalog for "select existing product" in Add Item
  const productCatalog = useMemo(() => items.filter(item => item.is_active), [items]);

  const getDefaultNewItem = () => ({
    item_name: '',
    item_code: '',
    sku: '',
    item_type: 'medicine',
    product_type: 'both', // 'consumable' | 'retail' | 'both'
    pack_size: 1,
    unit_of_measure: 'unit',
    min_stock_level: defaultMinStockLevel,
    max_stock_level: defaultMaxStockLevel,
    mrp: 0,
    selling_price: 0,
    purchase_price: 0,
    hsn_code: '',
    gst_percent: defaultInventoryGst,
    brand_id: '',
    product_category_id: '',
    storage_location_id: '',
    drug_master_id: '',
    generic_name: '',
    strength: '',
    manufacturer: '',
    description: '',
    product_image_url: '',
    barcode: '',
    conversion_factor: 1,
    secondary_unit: '',
    discount_type: 'none',
    discount_value: 0,
  });

  const [newItem, setNewItem] = useState(getDefaultNewItem());

  const [newVendor, setNewVendor] = useState({
    vendor_name: '',
    contact_person: '',
    phone: '',
    email: '',
    address: '',
    gst_number: ''
  });

  const [newStock, setNewStock] = useState({
    inventory_item_id: '',
    batch_number: '',
    lot_number: '',
    manufacture_date: '',
    expiry_date: '',
    quantity_received: 0,
    quantity_available: 0,
    purchase_price: 0,
    remark: '',
  });

  // Bulk upload config
  const inventoryTemplateColumns: ColumnMapping[] = [
    { templateColumn: 'item_name', required: true, description: 'Item name' },
    { templateColumn: 'item_code', required: false, description: 'Unique item code' },
    { templateColumn: 'item_type', required: false, description: 'medicine/consumable/equipment/cosmetic' },
    { templateColumn: 'unit_of_measure', required: false, description: 'unit/ml/mg/tablet etc.' },
    { templateColumn: 'mrp', required: false, description: 'Maximum retail price' },
    { templateColumn: 'selling_price', required: false, description: 'Selling price' },
    { templateColumn: 'hsn_code', required: false, description: 'HSN code' },
    { templateColumn: 'gst_percent', required: false, description: 'GST percentage' },
    { templateColumn: 'discount_type', required: false, description: 'percent or amount' },
    { templateColumn: 'discount_value', required: false, description: 'e.g., 10 (for 10% or ₹10)' },
    { templateColumn: 'min_stock_level', required: false, description: 'Minimum stock level' },
    { templateColumn: 'max_stock_level', required: false, description: 'Maximum stock level' },
  ];

  const validateInventoryRow = (row: Record<string, any>, rowIndex: number): ValidationResult => {
    if (!row.item_name || String(row.item_name).trim() === '') {
      return { row: rowIndex, status: 'error', message: 'Item name is required', data: row };
    }
    return { row: rowIndex, status: 'valid', data: row };
  };

  const checkInventoryDuplicates = async (rows: Record<string, any>[]) => {
    if (!clinic?.id) return [];

    const payload = rows.map((r, i) => ({
      rowIndex: i,
      item_name: String(r.item_name || '').trim(),
      item_code: r.item_code ? String(r.item_code).trim() : null,
      generic_name: r.generic_name ? String(r.generic_name).trim() : null,
      strength: r.strength ? String(r.strength).trim() : null,
    })).filter(r => r.item_name);

    if (payload.length === 0) return [];

    try {
      const { data, error } = await supabase.functions.invoke('inventory-dedup-check', {
        body: { clinic_id: clinic.id, rows: payload },
      });
      if (error) throw error;

      const matchesByRow: Record<number, any[]> = (data as any)?.matches || {};
      const flat: any[] = [];
      const seen = new Set<string>();
      for (const row of payload) {
        const candidates = matchesByRow[row.rowIndex] || [];
        for (const c of candidates) {
          if (seen.has(c.id)) continue;
          seen.add(c.id);
          flat.push({
            extractedValue: row.item_name,
            matchedId: c.id,
            matchedName: c.item_name,
            matchScore: Math.round((c.similarity ?? 0) * 100),
            matchField: c.match_type || 'item_name',
          });
        }
      }
      return flat;
    } catch (e) {
      console.error('Smart dedup failed, falling back to exact match', e);
      const names = payload.map(r => r.item_name.toLowerCase());
      const codes = payload.map(r => (r.item_code || '').toLowerCase()).filter(Boolean);
      const { data: existing } = await supabase
        .from('inventory_items')
        .select('id, item_name, item_code')
        .eq('clinic_id', clinic.id);
      return ((existing as any[]) || []).filter(item =>
        names.includes(item.item_name?.toLowerCase()) ||
        (item.item_code && codes.includes(item.item_code?.toLowerCase()))
      ).map(item => ({
        extractedValue: item.item_name,
        matchedId: item.id,
        matchedName: item.item_name,
        matchScore: 100,
        matchField: 'exact',
      }));
    }
  };

  const importInventoryData = async (validRows: Record<string, any>[]) => {
    if (!clinic?.id) return { success: 0, failed: 0 };
    let success = 0, failed = 0;
    
    for (const row of validRows) {
      try {
        const dType = String(row.discount_type || '').trim().toLowerCase();
        const { error } = await supabase.from('inventory_items').insert({
          clinic_id: clinic.id,
          branch_id: selectedBranchId || null,
          item_name: String(row.item_name).trim(),
          item_code: row.item_code ? String(row.item_code).trim() : null,
          item_category: row.item_type || 'medicine',
          unit_of_measure: row.unit_of_measure || 'unit',
          mrp: parseFloat(row.mrp) || 0,
          selling_price: parseFloat(row.selling_price) || 0,
          hsn_code: row.hsn_code ? String(row.hsn_code).trim() : null,
          gst_percent: parseFloat(row.gst_percent) || defaultInventoryGst,
          discount_type: dType === 'percent' || dType === 'amount' ? dType : null,
          discount_value: row.discount_value ? parseFloat(String(row.discount_value)) : null,
          minimum_stock: parseInt(row.min_stock_level) || defaultMinStockLevel,
          current_stock: 0,
        } as any);
        if (error) throw error;
        success++;
      } catch { failed++; }
    }
    return { success, failed };
  };

  // Handle selecting an existing product from the master catalog
  const handleProductSelect = (product: any) => {
    setNewItem(prev => ({
      ...prev,
      item_name: product.item_name,
      item_code: product.item_code || '',
      item_type: product.item_category || 'medicine',
      unit_of_measure: product.unit_of_measure || 'unit',
      hsn_code: product.hsn_code || '',
      generic_name: product.generic_name || '',
      strength: product.strength || '',
      manufacturer: product.manufacturer || '',
      brand_id: product.brand_id || '',
      product_category_id: product.product_category_id || '',
      drug_master_id: product.drug_master_id || '',
      description: product.description || '',
      barcode: product.barcode || '',
    }));
    setProductSearchTerm('');
  };

  const filteredProductCatalog = productSearchTerm.length >= 2
    ? productCatalog.filter((p: any) =>
        p.item_name?.toLowerCase().includes(productSearchTerm.toLowerCase()) ||
        (p.item_code || '').toLowerCase().includes(productSearchTerm.toLowerCase()) ||
        (p.generic_name || '').toLowerCase().includes(productSearchTerm.toLowerCase())
      ).slice(0, 10)
    : [];

  // Handle drug master selection - auto-fill fields
  const handleDrugMasterSelect = (drug: any) => {
    setNewItem(prev => ({
      ...prev,
      drug_master_id: drug.id,
      item_name: drug.drug_name,
      generic_name: drug.generic_name || '',
      strength: drug.strength || '',
      hsn_code: drug.hsn_code || '',
      manufacturer: drug.manufacturer || '',
      item_type: 'medicine',
    }));
    setDrugSearchTerm('');
  };

  useEffect(() => {
    setActions(
      <div className="flex gap-2">
        <ExportDataButton
          data={items}
          filename={`inventory-${format(new Date(), 'yyyy-MM-dd')}`}
          columns={[
            { key: 'item_name', label: 'Item Name' },
            { key: 'item_type', label: 'Type' },
            { key: 'sku', label: 'SKU' },
            { key: 'hsn_code', label: 'HSN' },
            { key: 'manufacturer', label: 'Manufacturer' },
            { key: 'unit_of_measure', label: 'Unit' },
            { key: 'reorder_level', label: 'Reorder Level' },
            { key: 'cost_price', label: 'Cost Price' },
            { key: 'selling_price', label: 'Selling Price' },
            { key: 'is_active', label: 'Active' },
          ]}
        />
        <Button variant="outline" onClick={() => setShowBulkUpload(true)}>
          <FileSpreadsheet className="h-4 w-4 mr-2" />
          Bulk Upload
        </Button>
        <Button variant="outline" onClick={() => setShowBulkAdjust(true)}>
          <FileSpreadsheet className="h-4 w-4 mr-2" />
          Bulk Stock Adjust
        </Button>
        <Dialog open={showAddStock} onOpenChange={setShowAddStock}>
          <DialogTrigger asChild>
            <Button variant="outline">
              <Plus className="h-4 w-4 mr-2" />
              Add Stock
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add Stock</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label>Item *</Label>
                <Select
                  value={newStock.inventory_item_id}
                  onValueChange={(v) => setNewStock({ ...newStock, inventory_item_id: v })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select item" />
                  </SelectTrigger>
                  <SelectContent>
                    {items.map((item: any) => (
                      <SelectItem key={item.id} value={item.id}>
                        {item.item_name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Batch Number *</Label>
                  <Input
                    value={newStock.batch_number}
                    onChange={(e) => setNewStock({ ...newStock, batch_number: e.target.value })}
                  />
                </div>
                <div>
                  <Label>Quantity *</Label>
                  <Input
                    type="number"
                    value={newStock.quantity_received}
                    onChange={(e) => setNewStock({ ...newStock, quantity_received: parseInt(e.target.value) || 0 })}
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Mfg Date</Label>
                  <Input
                    type="date"
                    value={newStock.manufacture_date}
                    onChange={(e) => setNewStock({ ...newStock, manufacture_date: e.target.value })}
                  />
                </div>
                <div>
                  <Label>Expiry Date</Label>
                  <Input
                    type="date"
                    value={newStock.expiry_date}
                    onChange={(e) => setNewStock({ ...newStock, expiry_date: e.target.value })}
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Lot Number</Label>
                  <Input
                    value={newStock.lot_number}
                    onChange={(e) => setNewStock({ ...newStock, lot_number: e.target.value })}
                    placeholder="Manufacturer lot code"
                  />
                </div>
                <div>
                  <Label>Purchase Price per Unit</Label>
                  <Input
                    type="number"
                    value={newStock.purchase_price}
                    onChange={(e) => setNewStock({ ...newStock, purchase_price: parseFloat(e.target.value) || 0 })}
                  />
                </div>
              </div>
              <div>
                <Label>Remark</Label>
                <Input
                  value={newStock.remark}
                  onChange={(e) => setNewStock({ ...newStock, remark: e.target.value })}
                  placeholder="Optional note about this stock entry"
                />
              </div>
              <Button onClick={handleAddStock} className="w-full">Add Stock</Button>
            </div>
          </DialogContent>
        </Dialog>

        <Dialog open={showAddItem} onOpenChange={setShowAddItem}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="h-4 w-4 mr-2" />
              Add Item
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Add Inventory Item</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 max-h-[70vh] overflow-y-auto pr-1">
              <AiGenerateButton
                masterType="inventory_item"
                placeholder="e.g., Tretinoin Cream 0.025%"
                onGenerated={(data) => setNewItem(prev => ({
                  ...prev,
                  item_name: data.item_name || prev.item_name,
                  item_code: data.item_code || prev.item_code,
                  item_type: data.item_type || prev.item_type,
                  unit_of_measure: data.unit_of_measure || prev.unit_of_measure,
                  hsn_code: data.hsn_code || prev.hsn_code,
                  gst_percent: data.gst_percent ?? prev.gst_percent,
                  mrp: data.mrp ?? prev.mrp,
                  selling_price: data.selling_price ?? prev.selling_price,
                  min_stock_level: data.min_stock_level ?? prev.min_stock_level,
                  max_stock_level: data.max_stock_level ?? prev.max_stock_level,
                }))}
              />

              {/* Select Existing Product from Master Catalog */}
              <div className="border border-dashed border-accent-foreground/20 rounded-lg p-3 bg-accent/30">
                <Label className="text-sm font-medium flex items-center gap-1 mb-2">
                  <Package className="h-3.5 w-3.5" />
                  Select Existing Product (from Catalog)
                </Label>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Search product name, code, or generic name..."
                    value={productSearchTerm}
                    onChange={(e) => setProductSearchTerm(e.target.value)}
                    className="pl-9"
                  />
                </div>
                {filteredProductCatalog.length > 0 && (
                  <div className="mt-2 border rounded-md max-h-40 overflow-y-auto bg-background">
                    {filteredProductCatalog.map((product: any) => (
                      <button
                        key={product.id}
                        onClick={() => handleProductSelect(product)}
                        className="w-full text-left px-3 py-2 hover:bg-muted/50 text-sm border-b last:border-b-0 flex items-center justify-between"
                      >
                        <div>
                          <span className="font-medium">{product.item_name}</span>
                          {product.item_code && <span className="text-muted-foreground ml-2">[{product.item_code}]</span>}
                          {product.generic_name && <span className="text-muted-foreground ml-2">({product.generic_name})</span>}
                        </div>
                        <Badge variant="outline" className="text-[10px] capitalize">{product.item_category}</Badge>
                      </button>
                    ))}
                  </div>
                )}
                {productSearchTerm.length >= 2 && filteredProductCatalog.length === 0 && (
                  <p className="text-xs text-muted-foreground mt-2">No matching products. Fill the form below to create a new one.</p>
                )}
              </div>

              {/* Drug Master Search - Link to global catalog */}
              <div className="border border-dashed border-primary/30 rounded-lg p-3 bg-primary/5">
                <div className="flex items-center justify-between mb-2">
                  <Label className="text-sm font-medium flex items-center gap-1">
                    <Link2 className="h-3.5 w-3.5" />
                    Link to Drug Master (Global Catalog)
                  </Label>
                </div>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Search drug name or generic name..."
                    value={drugSearchTerm}
                    onChange={(e) => setDrugSearchTerm(e.target.value)}
                    className="pl-9"
                  />
                </div>
                {drugMasterResults.length > 0 && drugSearchTerm.length >= 2 && (
                  <div className="mt-2 border rounded-md max-h-40 overflow-y-auto">
                    {drugMasterResults.map((drug) => (
                      <button
                        key={drug.id}
                        onClick={() => handleDrugMasterSelect(drug)}
                        className="w-full text-left px-3 py-2 hover:bg-muted/50 text-sm border-b last:border-b-0 flex items-center justify-between"
                      >
                        <div>
                          <span className="font-medium">{drug.drug_name}</span>
                          {drug.generic_name && (
                            <span className="text-muted-foreground ml-2">({drug.generic_name})</span>
                          )}
                          {drug.strength && (
                            <span className="text-muted-foreground ml-1">• {drug.strength}</span>
                          )}
                        </div>
                        {drug.drug_form && (
                          <Badge variant="outline" className="text-xs">{drug.drug_form}</Badge>
                        )}
                      </button>
                    ))}
                  </div>
                )}
                {newItem.drug_master_id && (
                  <div className="mt-2 flex items-center gap-2">
                    <Badge variant="secondary" className="text-xs">
                      ✓ Linked to Drug Master
                    </Badge>
                    <Button variant="ghost" size="sm" className="h-5 text-xs" onClick={() => setNewItem(prev => ({ ...prev, drug_master_id: '' }))}>
                      Unlink
                    </Button>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Item Name *</Label>
                  <Input
                    value={newItem.item_name}
                    onChange={(e) => setNewItem({ ...newItem, item_name: e.target.value })}
                  />
                </div>
                <div>
                  <Label>Item Code</Label>
                  <Input
                    value={newItem.item_code}
                    onChange={(e) => setNewItem({ ...newItem, item_code: e.target.value })}
                  />
                </div>
              </div>

              {/* Master-driven dropdowns */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <div className="flex items-center justify-between">
                    <Label>Product Category</Label>
                    <Button variant="link" size="sm" className="h-auto p-0 text-xs" onClick={() => navigate('/clinic-admin/master/product-categories')}>
                      <ExternalLink className="h-3 w-3 mr-1" />Manage
                    </Button>
                  </div>
                  <Select
                    value={newItem.product_category_id}
                    onValueChange={(v) => setNewItem({ ...newItem, product_category_id: v })}
                  >
                    <SelectTrigger><SelectValue placeholder="Select category" /></SelectTrigger>
                    <SelectContent>
                      {productCategories.map((cat) => (
                        <SelectItem key={cat.id} value={cat.id}>
                          {'—'.repeat(cat.level)} {cat.category_name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <div className="flex items-center justify-between">
                    <Label>Brand / Manufacturer</Label>
                    <Button variant="link" size="sm" className="h-auto p-0 text-xs" onClick={() => navigate('/clinic-admin/master/brands')}>
                      <ExternalLink className="h-3 w-3 mr-1" />Manage
                    </Button>
                  </div>
                  <Select
                    value={newItem.brand_id}
                    onValueChange={(v) => setNewItem({ ...newItem, brand_id: v })}
                  >
                    <SelectTrigger><SelectValue placeholder="Select brand" /></SelectTrigger>
                    <SelectContent>
                      {brands.map((brand) => (
                        <SelectItem key={brand.id} value={brand.id}>
                          {brand.brand_name} {brand.manufacturer_name ? `(${brand.manufacturer_name})` : ''}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div>
                  <Label>Category Type</Label>
                  <Select
                    value={newItem.item_type}
                    onValueChange={(v) => setNewItem({ ...newItem, item_type: v })}
                  >
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {itemTypes.map((type) => (
                        <SelectItem key={type.type_code} value={type.type_code}>
                          {type.type_name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Usage Type *</Label>
                  <Select
                    value={newItem.product_type}
                    onValueChange={(v) => setNewItem({ ...newItem, product_type: v })}
                  >
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="consumable">Consumable (services only)</SelectItem>
                      <SelectItem value="retail">Retail (sold only)</SelectItem>
                      <SelectItem value="both">Both</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>SKU Number</Label>
                  <Input
                    value={newItem.sku}
                    onChange={(e) => setNewItem({ ...newItem, sku: e.target.value })}
                    placeholder="SKU code"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Measurement (number)</Label>
                  <Input
                    type="number"
                    value={newItem.pack_size}
                    onChange={(e) => setNewItem({ ...newItem, pack_size: parseFloat(e.target.value) || 0 })}
                    placeholder="e.g., 100"
                  />
                </div>
                <div>
                  <Label>Unit</Label>
                  <Select
                    value={newItem.unit_of_measure}
                    onValueChange={(v) => setNewItem({ ...newItem, unit_of_measure: v })}
                  >
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {unitList.map((unit) => (
                        <SelectItem key={unit.code} value={unit.code}>
                          {unit.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <div className="flex items-center justify-between">
                    <Label>Storage Location</Label>
                    <Button variant="link" size="sm" className="h-auto p-0 text-xs" onClick={() => navigate('/clinic-admin/master/storage-locations')}>
                      <ExternalLink className="h-3 w-3 mr-1" />Manage
                    </Button>
                  </div>
                  <Select
                    value={newItem.storage_location_id}
                    onValueChange={(v) => setNewItem({ ...newItem, storage_location_id: v })}
                  >
                    <SelectTrigger><SelectValue placeholder="Select location" /></SelectTrigger>
                    <SelectContent>
                      {storageLocations.map((loc) => (
                        <SelectItem key={loc.id} value={loc.id}>
                          {loc.location_name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>HSN Code</Label>
                  <Input
                    value={newItem.hsn_code}
                    onChange={(e) => setNewItem({ ...newItem, hsn_code: e.target.value })}
                  />
                </div>
              </div>

              {/* Medicine-specific fields */}
              {(newItem.item_type === 'medicine' || newItem.drug_master_id) && (
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>Generic Name</Label>
                    <Input
                      value={newItem.generic_name}
                      onChange={(e) => setNewItem({ ...newItem, generic_name: e.target.value })}
                    />
                  </div>
                  <div>
                    <Label>Strength</Label>
                    <Input
                      value={newItem.strength}
                      onChange={(e) => setNewItem({ ...newItem, strength: e.target.value })}
                      placeholder="e.g., 500mg"
                    />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <Label>MRP (₹)</Label>
                  <Input
                    type="number"
                    value={newItem.mrp}
                    onChange={(e) => setNewItem({ ...newItem, mrp: parseFloat(e.target.value) || 0 })}
                  />
                </div>
                <div>
                  <Label>Selling Price (₹)</Label>
                  <Input
                    type="number"
                    value={newItem.selling_price}
                    onChange={(e) => setNewItem({ ...newItem, selling_price: parseFloat(e.target.value) || 0 })}
                  />
                </div>
                <div>
                  <Label>Cost (₹)</Label>
                  <Input
                    type="number"
                    value={newItem.purchase_price}
                    onChange={(e) => setNewItem({ ...newItem, purchase_price: parseFloat(e.target.value) || 0 })}
                    placeholder="Cost price"
                  />
                </div>
                <div>
                  <Label>GST %</Label>
                  <Select
                    value={newItem.gst_percent?.toString() || ''}
                    onValueChange={(v) => {
                      const selectedRate = gstRates.find(r => r.rate_percent.toString() === v);
                      setNewItem({
                        ...newItem,
                        gst_percent: parseFloat(v) || 0,
                        hsn_code: selectedRate?.hsn_code || newItem.hsn_code,
                      });
                    }}
                  >
                    <SelectTrigger><SelectValue placeholder="GST" /></SelectTrigger>
                    <SelectContent>
                      {gstRates.map((rate) => (
                        <SelectItem key={rate.id} value={rate.rate_percent.toString()}>
                          {rate.rate_percent}%
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Discount Type</Label>
                  <Select
                    value={newItem.discount_type}
                    onValueChange={(v) => setNewItem({ ...newItem, discount_type: v, discount_value: v === 'none' ? 0 : newItem.discount_value })}
                  >
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">No Discount</SelectItem>
                      <SelectItem value="percent">Percentage (%)</SelectItem>
                      <SelectItem value="amount">Fixed Amount (₹)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                {newItem.discount_type !== 'none' && (
                  <div>
                    <Label>Discount Value {newItem.discount_type === 'percent' ? '(%)' : '(₹)'}</Label>
                    <Input
                      type="number"
                      value={newItem.discount_value}
                      onChange={(e) => {
                        const val = parseFloat(e.target.value) || 0;
                        const effectivePrice = newItem.discount_type === 'percent'
                          ? newItem.mrp * (1 - val / 100)
                          : newItem.mrp - val;
                        setNewItem({ ...newItem, discount_value: val, selling_price: Math.max(0, Math.round(effectivePrice * 100) / 100) });
                      }}
                      min={0}
                      max={newItem.discount_type === 'percent' ? 100 : newItem.mrp}
                    />
                    {newItem.discount_value > 0 && (
                      <p className="text-xs text-muted-foreground mt-1">
                        Effective price: ₹{newItem.selling_price}
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* Description */}
              <div>
                <Label>Description</Label>
                <textarea
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring min-h-[60px]"
                  value={newItem.description}
                  onChange={(e) => setNewItem({ ...newItem, description: e.target.value })}
                  placeholder="Product description..."
                />
              </div>

              {/* Barcode & Image */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Barcode / QR Code</Label>
                  <Input
                    value={newItem.barcode}
                    onChange={(e) => setNewItem({ ...newItem, barcode: e.target.value })}
                    placeholder="Scan or enter barcode"
                  />
                </div>
                <div>
                  <Label>Product Image URL</Label>
                  <Input
                    value={newItem.product_image_url}
                    onChange={(e) => setNewItem({ ...newItem, product_image_url: e.target.value })}
                    placeholder="https://..."
                  />
                </div>
              </div>

              {/* Conversion Units */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Conversion Factor</Label>
                  <Input
                    type="number"
                    value={newItem.conversion_factor}
                    onChange={(e) => setNewItem({ ...newItem, conversion_factor: parseFloat(e.target.value) || 1 })}
                    placeholder="e.g., 10 tablets per strip"
                  />
                </div>
                <div>
                  <Label>Secondary Unit</Label>
                  <Input
                    value={newItem.secondary_unit}
                    onChange={(e) => setNewItem({ ...newItem, secondary_unit: e.target.value })}
                    placeholder="e.g., strip, box"
                  />
                </div>
              </div>

              <Button onClick={handleAddItem} className="w-full">Add Item</Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    );
    return () => clearActions();
  }, [setActions, clearActions, showAddStock, showAddItem, newStock, newItem, items, showBulkUpload, brands, productCategories, storageLocations, drugMasterResults, drugSearchTerm, productSearchTerm, filteredProductCatalog]);

  useEffect(() => {
    setItems([]); setBatches([]); setVendors([]);
    if (clinic?.id) {
      fetchInventoryData();
    }
    return () => { loadSequence.current += 1; };
  }, [clinic?.id, selectedBranchId]);

  const fetchInventoryData = async () => {
    if (!clinic?.id) return;
    const sequence = ++loadSequence.current;
    setLoading(true);
    setLoadError(false);
    try {
      const data = await loadInventory(clinic.id, selectedBranchId);
      if (sequence !== loadSequence.current) return;
      setItems(data.items); setBatches(data.batches); setVendors(data.vendors);
    } catch (error) {
      if (sequence !== loadSequence.current) return;
      setLoadError(true);
      console.error('Error fetching inventory:', error);
      toast.error('Failed to load inventory data');
    } finally {
      if (sequence === loadSequence.current) setLoading(false);
    }
  };

  const handleAddItem = async () => {
    if (!clinic?.id || !newItem.item_name) {
      toast.error('Please fill required fields');
      return;
    }

    try {
      const insertData: any = {
        clinic_id: clinic.id,
        item_name: newItem.item_name,
        item_code: newItem.item_code || null,
        sku: newItem.sku || null,
        item_category: newItem.item_type,
        product_type: newItem.product_type || 'both',
        pack_size: newItem.pack_size || null,
        unit_of_measure: newItem.unit_of_measure,
        minimum_stock: newItem.min_stock_level,
        mrp: newItem.mrp,
        selling_price: newItem.selling_price,
        purchase_price: newItem.purchase_price || 0,
        discount_type: newItem.discount_type || 'none',
        discount_value: newItem.discount_value || 0,
        hsn_code: newItem.hsn_code || null,
        gst_percent: newItem.gst_percent,
        current_stock: 0,
        branch_id: selectedBranchId || null,
      };

      // Add master FK fields
      if (newItem.brand_id) insertData.brand_id = newItem.brand_id;
      if (newItem.product_category_id) insertData.product_category_id = newItem.product_category_id;
      if (newItem.storage_location_id) insertData.storage_location_id = newItem.storage_location_id;
      if (newItem.drug_master_id) insertData.drug_master_id = newItem.drug_master_id;
      if (newItem.generic_name) insertData.generic_name = newItem.generic_name;
      if (newItem.strength) insertData.strength = newItem.strength;
      if (newItem.description) insertData.description = newItem.description;
      if (newItem.product_image_url) insertData.product_image_url = newItem.product_image_url;
      if (newItem.barcode) insertData.barcode = newItem.barcode;
      if (newItem.conversion_factor !== 1) insertData.conversion_factor = newItem.conversion_factor;
      if (newItem.secondary_unit) insertData.secondary_unit = newItem.secondary_unit;

      const { error } = await supabase.from('inventory_items').insert(insertData);

      if (error) throw error;
      toast.success('Item added successfully');
      setShowAddItem(false);
      setNewItem(getDefaultNewItem());
      fetchInventoryData();
    } catch (error: any) {
      toast.error(error.message || 'Failed to add item');
    }
  };

  const handleAddStock = async () => {
    if (!clinic?.id || !newStock.inventory_item_id || newStock.quantity_received <= 0) {
      toast.error('Please fill required fields');
      return;
    }

    try {
      const { error: batchError } = await supabase.from('stock_batches').insert({
        inventory_item_id: newStock.inventory_item_id,
        batch_number: newStock.batch_number,
        lot_number: newStock.lot_number || null,
        manufacture_date: newStock.manufacture_date || null,
        expiry_date: newStock.expiry_date || null,
        quantity_received: newStock.quantity_received,
        quantity_available: newStock.quantity_received,
        purchase_price: newStock.purchase_price,
        remark: newStock.remark || null,
      } as any);

      if (batchError) throw batchError;

      toast.success('Stock added successfully');
      setShowAddStock(false);
      setNewStock({
        inventory_item_id: '',
        batch_number: '',
        lot_number: '',
        manufacture_date: '',
        expiry_date: '',
        quantity_received: 0,
        quantity_available: 0,
        purchase_price: 0,
        remark: '',
      });
      fetchInventoryData();
    } catch (error: any) {
      toast.error(error.message || 'Failed to add stock');
    }
  };

  const handleCloneItem = async (item: any) => {
    if (!clinic?.id) return;
    try {
      const { id, created_at, updated_at, ...cloneData } = item;
      const { error } = await supabase.from('inventory_items').insert({
        ...cloneData,
        item_name: `${item.item_name} - Copy`,
        item_code: item.item_code ? `${item.item_code}-COPY` : null,
        current_stock: 0
      });
      if (error) throw error;
      toast.success('Item cloned successfully');
      fetchInventoryData();
    } catch (error: any) {
      toast.error(error.message || 'Failed to clone item');
    }
  };

  const handleDeleteItem = async (itemId: string) => {
    try {
      const { error } = await supabase.from('inventory_items').update({ is_active: false }).eq('id', itemId);
      if (error) throw error;
      toast.success('Item deleted');
      fetchInventoryData();
    } catch (error: any) {
      toast.error(error.message || 'Failed to delete item');
    }
  };

  const getLowStockItems = () => items.filter((item: any) => 
    item.current_stock <= (item.minimum_stock || 10)
  );
  
  const getExpiringBatches = () => batches.filter((batch: any) => {
    if (!batch.expiry_date) return false;
    return isBefore(new Date(batch.expiry_date), addDays(new Date(), 30));
  });

  const activeFilterCount =
    (filterUsageType !== 'all' ? 1 : 0) +
    (filterCategoryType !== 'all' ? 1 : 0) +
    (filterBrand !== 'all' ? 1 : 0) +
    (filterLowStock ? 1 : 0);

  const resetFilters = () => {
    setFilterUsageType('all');
    setFilterCategoryType('all');
    setFilterBrand('all');
    setFilterLowStock(false);
  };

  const filteredItems = useMemo(() => items.filter((item: any) => {
    const term = searchTerm.toLowerCase();
    const matchesSearch =
      item.item_name?.toLowerCase().includes(term) ||
      item.item_code?.toLowerCase().includes(term) ||
      item.sku?.toLowerCase().includes(term);
    if (!matchesSearch) return false;
    if (filterUsageType !== 'all' && (item.product_type || 'both') !== filterUsageType) return false;
    if (filterCategoryType !== 'all' && item.item_category !== filterCategoryType) return false;
    if (filterBrand !== 'all' && item.brand_id !== filterBrand) return false;
    if (filterLowStock && !(item.current_stock <= (item.minimum_stock || 10))) return false;
    return true;
  }), [items, searchTerm, filterUsageType, filterCategoryType, filterBrand, filterLowStock]);
  const itemPagination = useTablePagination(filteredItems, 25);
  const batchPagination = useTablePagination(batches, 25);
  const vendorPagination = useTablePagination(vendors, 25);
  const itemById = useMemo(() => new Map(items.map(item => [item.id, item])), [items]);

  // Helper to get brand/category name for display
  const getBrandName = (brandId: string | null) => brands.find(b => b.id === brandId)?.brand_name;
  const getCategoryName = (catId: string | null) => productCategories.find(c => c.id === catId)?.category_name;

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {loadError && <div role="alert" className="flex items-center gap-3 text-destructive">
        <span>Inventory could not be loaded.</span>
        <Button variant="outline" onClick={fetchInventoryData}>Retry</Button>
      </div>}

      {/* Alerts */}
      <div className="grid gap-4 md:grid-cols-2">
        {getLowStockItems().length > 0 && (
          <Card className="border-amber-500/50 bg-amber-500/5">
            <CardContent className="pt-4">
              <div className="flex items-center gap-2 text-amber-600">
                <AlertTriangle className="h-5 w-5" />
                <span className="font-medium">{getLowStockItems().length} items low on stock</span>
              </div>
            </CardContent>
          </Card>
        )}
        {getExpiringBatches().length > 0 && (
          <Card className="border-red-500/50 bg-red-500/5">
            <CardContent className="pt-4">
              <div className="flex items-center gap-2 text-red-600">
                <Calendar className="h-5 w-5" />
                <span className="font-medium">{getExpiringBatches().length} batches expiring soon</span>
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Toxin Reconstitution & Cold Chain Log Callout Banner */}
      <Card className="border-sky-500/30 bg-gradient-to-r from-sky-500/10 via-background to-sky-500/5 overflow-hidden">
        <CardContent className="p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-full bg-sky-500/20 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
              <Package className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-semibold text-sm">Neurotoxin Reconstitution & Cold Chain Log</h3>
                <Badge variant="outline" className="text-[10px] text-sky-600 border-sky-500/40">72-Hour Shelf Life Monitor</Badge>
              </div>
              <p className="text-xs text-muted-foreground">
                Track opened Botox/Dysport vials, saline dilution calculations, batch barcode logs, and unit yield decrementing.
              </p>
            </div>
          </div>
          <Button
            size="sm"
            className="shrink-0 bg-sky-600 hover:bg-sky-700 text-white gap-1.5 text-xs h-8"
            onClick={() => navigate('/clinic-admin/inventory/toxin-reconstitution')}
          >
            <span>Open Toxin Reconstitution Hub</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </Button>
        </CardContent>
      </Card>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="items">
            <Package className="h-4 w-4 mr-2" />
            Items ({items.length})
          </TabsTrigger>
          <TabsTrigger value="batches">
            <FileText className="h-4 w-4 mr-2" />
            Batches ({batches.length})
          </TabsTrigger>
          <TabsTrigger value="writeoffs">
            <Trash2 className="h-4 w-4 mr-2" />
            Writeoffs
          </TabsTrigger>
          <TabsTrigger value="vendors">
            <Truck className="h-4 w-4 mr-2" />
            Vendors ({vendors.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="items" className="space-y-4">
          <div className="flex items-center gap-2 flex-wrap">
            <div className="relative max-w-sm flex-1 min-w-[220px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by name, code, SKU..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-9"
              />
            </div>
            <Dialog open={showFilters} onOpenChange={setShowFilters}>
              <DialogTrigger asChild>
                <Button variant="outline" size="sm">
                  <FileText className="h-4 w-4 mr-2" />
                  Filter {activeFilterCount > 0 && (
                    <Badge variant="secondary" className="ml-2 h-5 px-1.5">{activeFilterCount}</Badge>
                  )}
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Filter Products</DialogTitle>
                </DialogHeader>
                <div className="space-y-4">
                  <div>
                    <Label>Usage Type</Label>
                    <Select value={filterUsageType} onValueChange={setFilterUsageType}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All</SelectItem>
                        <SelectItem value="consumable">Consumable</SelectItem>
                        <SelectItem value="retail">Retail</SelectItem>
                        <SelectItem value="both">Both</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>Category Type</Label>
                    <Select value={filterCategoryType} onValueChange={setFilterCategoryType}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All</SelectItem>
                        {itemTypes.map((type) => (
                          <SelectItem key={type.type_code} value={type.type_code}>{type.type_name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>Brand</Label>
                    <Select value={filterBrand} onValueChange={setFilterBrand}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Brands</SelectItem>
                        {brands.map((brand) => (
                          <SelectItem key={brand.id} value={brand.id}>{brand.brand_name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <label className="flex items-center gap-2 text-sm cursor-pointer">
                    <input
                      type="checkbox"
                      checked={filterLowStock}
                      onChange={(e) => setFilterLowStock(e.target.checked)}
                      className="h-4 w-4"
                    />
                    Show only low stock items
                  </label>
                  <div className="flex justify-between pt-2 border-t">
                    <Button variant="ghost" onClick={resetFilters}>Reset All</Button>
                    <Button onClick={() => setShowFilters(false)}>Apply</Button>
                  </div>
                </div>
              </DialogContent>
            </Dialog>
            {activeFilterCount > 0 && (
              <Button variant="ghost" size="sm" onClick={resetFilters}>Clear filters</Button>
            )}
          </div>

          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Code</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Brand</TableHead>
                <TableHead className="text-right">Stock</TableHead>
                <TableHead className="text-right">MRP / Sell</TableHead>
                <TableHead className="text-right">GST %</TableHead>
                <TableHead className="text-right">CGST %</TableHead>
                <TableHead className="text-right">SGST %</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="w-[50px]"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {itemPagination.paginatedData.map((item: any) => (
                <TableRow key={item.id}>
                  <TableCell>
                    <div>
                      <button
                        className="font-medium text-left hover:underline"
                        onClick={() => { setSelectedItemForDetail(item); setShowDetail(true); }}
                      >{item.item_name}</button>
                      {item.drug_master_id && (
                        <Badge variant="outline" className="ml-2 text-[10px] px-1 py-0">Drug Master</Badge>
                      )}
                    </div>
                    {item.generic_name && (
                      <span className="text-xs text-muted-foreground">{item.generic_name}</span>
                    )}
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    <div>{item.item_code || '-'}</div>
                    {item.sku && <div className="text-[10px]">SKU: {item.sku}</div>}
                    {item.product_type && (
                      <Badge variant="outline" className="mt-1 text-[10px] capitalize px-1 py-0">
                        {item.product_type}
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell>
                    {item.product_category_id ? (
                      <Badge 
                        variant="outline" 
                        className="cursor-pointer text-xs" 
                        onClick={() => navigate('/clinic-admin/master/product-categories')}
                      >
                      {getCategoryName(item.product_category_id) || item.item_category}
                    </Badge>
                  ) : (
                    <Badge variant="outline" className="text-xs">{item.item_category}</Badge>
                    )}
                  </TableCell>
                  <TableCell>
                    {item.brand_id ? (
                      <Badge 
                        variant="secondary" 
                        className="cursor-pointer text-xs"
                        onClick={() => navigate('/clinic-admin/master/brands')}
                      >
                        {getBrandName(item.brand_id) || 'Brand'}
                      </Badge>
                    ) : (
                      <span className="text-xs text-muted-foreground">{item.manufacturer || '-'}</span>
                    )}
                  </TableCell>
                  <TableCell className="text-right">{item.current_stock || 0}</TableCell>
                  <TableCell className="text-right">
                    <div className="text-xs">
                      {(() => {
                        const mrp = item.mrp || 0;
                        const sell = item.selling_price || mrp;
                        const dType = item.discount_type;
                        const dVal = item.discount_value || 0;
                        let effectivePrice = sell;
                        let hasDiscount = false;
                        if (dType && dVal > 0) {
                          hasDiscount = true;
                          effectivePrice = dType === 'percent'
                            ? sell * (1 - dVal / 100)
                            : Math.max(sell - dVal, 0);
                        }
                        return (
                          <>
                            {hasDiscount ? (
                              <>
                                <div className="line-through text-muted-foreground">₹{mrp}</div>
                                <div className="font-semibold text-foreground">₹{effectivePrice.toFixed(0)}</div>
                                <div className="text-scoring-good text-[10px]">
                                  {dType === 'percent' ? `${dVal}% off` : `₹${dVal} off`}
                                </div>
                              </>
                            ) : (
                              <>
                                <div>₹{mrp}</div>
                                {sell !== mrp && sell > 0 && (
                                  <div className="text-muted-foreground">Sell: ₹{sell}</div>
                                )}
                              </>
                            )}
                          </>
                        );
                      })()}
                    </div>
                  </TableCell>
                  <TableCell className="text-right text-xs">{item.gst_percent != null ? `${item.gst_percent}%` : '-'}</TableCell>
                  <TableCell className="text-right text-xs">{item.gst_percent != null ? `${(item.gst_percent / 2).toFixed(1)}%` : '-'}</TableCell>
                  <TableCell className="text-right text-xs">{item.gst_percent != null ? `${(item.gst_percent / 2).toFixed(1)}%` : '-'}</TableCell>
                  <TableCell>
                    {item.current_stock <= (item.minimum_stock || 10) ? (
                      <Badge variant="destructive">Low Stock</Badge>
                    ) : (
                      <Badge variant="outline">OK</Badge>
                    )}
                  </TableCell>
                  <TableCell>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button aria-label="More options" variant="ghost" size="icon" className="h-8 w-8">
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => {
                          setSelectedItemForDetail(item);
                          setShowDetail(true);
                        }}>
                          <Package className="h-4 w-4 mr-2" />
                          Open Details
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => {
                          setSelectedItemForAdjustment(item);
                          setShowAdjustStock(true);
                        }}>
                          <Pencil className="h-4 w-4 mr-2" />
                          Adjust Stock
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => {
                          setSelectedItemForJourney(item);
                          setShowJourney(true);
                        }}>
                          <History className="h-4 w-4 mr-2" />
                          View Journey
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => handleCloneItem(item)}>
                          <Copy className="h-4 w-4 mr-2" />
                          Clone Item
                        </DropdownMenuItem>
                        <DropdownMenuItem 
                          onClick={() => handleDeleteItem(item.id)}
                          className="text-red-600"
                        >
                          <Trash2 className="h-4 w-4 mr-2" />
                          Delete Item
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <DataPagination currentPage={itemPagination.currentPage} totalItems={itemPagination.totalItems} pageSize={itemPagination.pageSize} onPageChange={itemPagination.setCurrentPage} onPageSizeChange={itemPagination.setPageSize} />
        </TabsContent>

        <TabsContent value="batches">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Batch #</TableHead>
                <TableHead>Item</TableHead>
                <TableHead>Expiry</TableHead>
                <TableHead className="text-right">Available</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {batchPagination.paginatedData.map((batch: any) => {
                const item = itemById.get(batch.inventory_item_id);
                const isExpiring = batch.expiry_date && isBefore(new Date(batch.expiry_date), addDays(new Date(), 30));
                return (
                  <TableRow key={batch.id}>
                    <TableCell className="font-medium">{batch.batch_number}</TableCell>
                    <TableCell>{item?.item_name || 'Unknown'}</TableCell>
                    <TableCell>
                      {batch.expiry_date ? format(new Date(batch.expiry_date), 'MMM d, yyyy') : '-'}
                    </TableCell>
                    <TableCell className="text-right">{batch.quantity_available}</TableCell>
                    <TableCell>
                      {isExpiring ? (
                        <Badge variant="destructive">Expiring Soon</Badge>
                      ) : (
                        <Badge variant="outline">OK</Badge>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
          <DataPagination currentPage={batchPagination.currentPage} totalItems={batchPagination.totalItems} pageSize={batchPagination.pageSize} onPageChange={batchPagination.setCurrentPage} onPageSizeChange={batchPagination.setPageSize} />
        </TabsContent>

        <TabsContent value="writeoffs">
          <WriteoffsTab 
            items={items} 
            batches={batches} 
            onRefresh={fetchInventoryData} 
          />
        </TabsContent>

        <TabsContent value="vendors">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Vendor Name</TableHead>
                <TableHead>Contact Person</TableHead>
                <TableHead>Phone</TableHead>
                <TableHead>Email</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {vendorPagination.paginatedData.map((vendor: any) => (
                <TableRow key={vendor.id}>
                  <TableCell className="font-medium">{vendor.vendor_name}</TableCell>
                  <TableCell>{vendor.contact_person || '-'}</TableCell>
                  <TableCell>{vendor.phone || '-'}</TableCell>
                  <TableCell>{vendor.email || '-'}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <DataPagination currentPage={vendorPagination.currentPage} totalItems={vendorPagination.totalItems} pageSize={vendorPagination.pageSize} onPageChange={vendorPagination.setCurrentPage} onPageSizeChange={vendorPagination.setPageSize} />
        </TabsContent>
      </Tabs>

      {/* Product Detail Dialog */}
      <ProductDetailDialog
        open={showDetail}
        onOpenChange={setShowDetail}
        item={selectedItemForDetail}
        onRefresh={fetchInventoryData}
      />

      {/* Product Journey Dialog */}
      <ProductJourneyDialog
        open={showJourney}
        onOpenChange={setShowJourney}
        inventoryItemId={selectedItemForJourney?.id || null}
        itemName={selectedItemForJourney?.item_name || ''}
        currentStock={selectedItemForJourney?.current_stock || 0}
      />

      {/* Stock Adjustment Dialog */}
      <StockAdjustmentDialog
        open={showAdjustStock}
        onOpenChange={setShowAdjustStock}
        inventoryItem={selectedItemForAdjustment}
        onSuccess={fetchInventoryData}
      />

      {/* Bulk Upload Dialog */}
      {clinic?.id && (
        <BulkUploadDialog
          open={showBulkUpload}
          onClose={() => setShowBulkUpload(false)}
          entityType="inventory"
          clinicId={clinic.id}
          onComplete={() => { fetchInventoryData(); setShowBulkUpload(false); }}
          templateColumns={inventoryTemplateColumns}
          validateRow={validateInventoryRow}
          checkDuplicates={checkInventoryDuplicates}
          importData={importInventoryData}
        />
      )}

      <BulkStockAdjustmentDialog
        open={showBulkAdjust}
        onOpenChange={setShowBulkAdjust}
        clinicId={clinic?.id || null}
      />
    </div>
  );
}
