/**
 * Unified Catalog Search Hook
 * Fetches procedures, services, products, lab tests, pricing tiers,
 * service areas, and branch overrides for any billing portal.
 */
import { filterProceduresForBranch } from '@/lib/branchServiceFilter';
import { useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { fetchAllRows, fetchAllRowsIn } from '@/lib/supabase/fetchAllRows';
import {
  CatalogProcedure,
  CatalogService,
  CatalogProduct,
  CatalogLabTest,
  PricingTier,
  ServiceArea,
  CatalogOption,
  LAB_CATEGORIES,
} from './types';

export interface UseCatalogSearchOptions {
  clinicId: string | null;
  branchId?: string | null;
  /** Auto-fetch on mount. Set false to defer. */
  autoFetch?: boolean;
}

export function useCatalogSearch({ clinicId, branchId, autoFetch = true }: UseCatalogSearchOptions) {
  const [procedures, setProcedures] = useState<CatalogProcedure[]>([]);
  const [services, setServices] = useState<CatalogService[]>([]);
  const [products, setProducts] = useState<CatalogProduct[]>([]);
  const [labTests, setLabTests] = useState<CatalogLabTest[]>([]);
  const [pricingTiers, setPricingTiers] = useState<PricingTier[]>([]);
  const [serviceAreas, setServiceAreas] = useState<ServiceArea[]>([]);
  const [branchOverrides, setBranchOverrides] = useState<Record<string, number>>({});
  const [productBranchOverrides, setProductBranchOverrides] = useState<Record<string, number>>({});
  const [packages, setPackages] = useState<any[]>([]);
  const [voucherTemplates, setVoucherTemplates] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestVersion = useRef(0);
  const clearCatalog = useCallback(() => {
    setProcedures([]); setServices([]); setProducts([]); setLabTests([]);
    setPricingTiers([]); setServiceAreas([]); setPackages([]); setVoucherTemplates([]);
    setBranchOverrides({}); setProductBranchOverrides({});
  }, []);

  const fetchCatalog = useCallback(async () => {
    const version = ++requestVersion.current;
    const isCurrent = () => version === requestVersion.current;
    clearCatalog();
    setError(null);
    if (!clinicId) { setError('Clinic context is missing. Reopen billing from your clinic portal.'); setLoading(false); return; }
    setLoading(true);
    try {
      // Clinic ownership, not a second doctor-roster read, defines the billing catalog.
      const procQuery = supabase.from('clinic_procedures')
        .select('id, procedure_name, procedure_category, base_price, tax_type, discount_type, discount_value, doctor_id, hsn_code, price_editable')
        .eq('clinic_id', clinicId).eq('is_active', true).order('procedure_name');

      const [procRes, prodRes, tierRes, areaRes, labRes, pkgRes, vtRes] = await Promise.all([
        procQuery,
        (() => {
          let q = supabase
            .from('inventory_items')
            .select('id, item_name, item_category, selling_price, mrp, current_stock, gst_percent, hsn_code, discount_type, discount_value, barcode, sku')
            .eq('clinic_id', clinicId)
            .eq('is_active', true)
            .order('item_name');
          if (branchId) q = q.or(`branch_id.eq.${branchId},branch_id.is.null`);
          return q;
        })(),
        supabase
          .from('pricing_tiers')
          .select('id, ref_id, ref_type, tier_name, tier_type, price, discount_percent, is_active')
          .eq('clinic_id', clinicId)
          .eq('is_active', true),
        supabase
          .from('service_areas')
          .select('id, area_name, area_code, price_multiplier')
          .eq('is_active', true)
          .eq('clinic_id', clinicId)
          .order('display_order'),
        supabase
          .from('lab_test_catalog')
          .select('id, test_name, test_code, price, discount_type, discount_value, category, sample_type')
          .eq('clinic_id', clinicId)
          .eq('is_active', true)
          .order('test_name'),
        supabase
          .from('treatment_packages' as any)
          .select('id, package_name, selling_price, included_procedures, total_sessions, is_active, tax_enabled, tax_phase, tax_mode')
          .eq('clinic_id', clinicId)
          .eq('is_active', true)
          .order('package_name'),
        (() => {
          let q = supabase
            .from('voucher_templates' as any)
            .select('id, name, offer_price, actual_price, duration_days, template_type, branch_id')
            .eq('clinic_id', clinicId)
            .eq('is_active', true)
            .order('name');
          if (branchId) q = q.or(`branch_id.eq.${branchId},branch_id.is.null`);
          return q;
        })(),
      ].map(query => fetchAllRows(query.order('id'))));
      if (!isCurrent()) return;
      for (const result of [procRes, prodRes, tierRes, areaRes, labRes, pkgRes, vtRes]) {
        if (result.error) throw result.error;
      }

      const rawProcs: CatalogProcedure[] = await filterProceduresForBranch((procRes.data as unknown as CatalogProcedure[]) || [], branchId);
      if (!isCurrent()) return;
      // Deduplicate procedures by name (multiple doctors may share the same catalog)
      const procs = Array.from(
        new Map(rawProcs.map(p => [p.procedure_name?.trim().toLowerCase() || p.id, p])).values()
      );
      setProcedures(procs);
      // Enrich products with medications pricing from pharmacy masters
      let medQ = supabase
        .from('medications')
        .select('id, name, selling_price, mrp, gst_percent, branch_id')
        .eq('clinic_id', clinicId)
        .eq('is_active', true);
      if (branchId) medQ = medQ.or(`branch_id.eq.${branchId},branch_id.is.null`);
      const { data: medsData, error: medsError } = await fetchAllRows(medQ.order('id'));
      if (!isCurrent()) return;
      if (medsError) throw medsError;

      const medMap = new Map((medsData || []).map(m => [(m.name || '').trim().toLowerCase(), m]));
      const existingProductNames = new Set(
        ((prodRes.data as unknown as CatalogProduct[]) || []).map(p => (p.item_name || '').trim().toLowerCase())
      );

      const enrichedProducts: CatalogProduct[] = ((prodRes.data as unknown as CatalogProduct[]) || []).map(p => {
        const med = medMap.get((p.item_name || '').trim().toLowerCase());
        const sellingPrice = Number(p.selling_price || 0) || Number(med?.selling_price || 0) || Number(p.mrp || 0) || Number(med?.mrp || 0);
        return {
          ...p,
          selling_price: sellingPrice,
          mrp: p.mrp || med?.mrp || sellingPrice,
          gst_percent: p.gst_percent ?? med?.gst_percent ?? 5,
        };
      });

      // Also add any active medications not present in inventory_items
      for (const med of (medsData || [])) {
        const norm = (med.name || '').trim().toLowerCase();
        if (norm && !existingProductNames.has(norm)) {
          const sp = Number(med.selling_price || med.mrp || 0);
          enrichedProducts.push({
            id: med.id,
            item_name: med.name,
            item_category: 'medicine',
            selling_price: sp,
            mrp: Number(med.mrp || sp) || 0,
            current_stock: 0,
            gst_percent: med.gst_percent != null ? Number(med.gst_percent) : 5,
            hsn_code: null,
            discount_type: null,
            discount_value: null,
            barcode: null,
            sku: null,
          });
          existingProductNames.add(norm);
        }
      }

      setProducts(enrichedProducts);
      setPricingTiers((tierRes.data as unknown as PricingTier[]) || []);
      setServiceAreas((areaRes.data as unknown as ServiceArea[]) || []);
      setLabTests((labRes.data as unknown as CatalogLabTest[]) || []);
      setPackages((pkgRes.data as any[]) || []);
      setVoucherTemplates((vtRes.data as any[]) || []);

      // Fetch procedure_services
      const procIds = procs.map(p => p.id);
      if (procIds.length > 0) {
        const { data: svcData, error: svcError } = await fetchAllRowsIn(ids => supabase
          .from('procedure_services').select('id, service_name, default_price, procedure_id')
          .in('procedure_id', ids).order('service_name').order('id'), procIds);
        if (!isCurrent()) return;
        if (svcError) throw svcError;
        const procMap = new Map(procs.map(p => [p.id, p]));
        // Dedupe services by service_name and ensure price fallback to parent procedure base_price
        const rawSvcs = ((svcData as unknown as CatalogService[]) || []).map(s => {
          const parent = procMap.get(s.procedure_id);
          const basePrice = parent?.base_price ?? null;
          const effectiveDefault = (s.default_price && s.default_price > 0) ? s.default_price : basePrice;
          return {
            ...s,
            base_price: basePrice,
            default_price: effectiveDefault,
          };
        });
        const dedupedSvcs = Array.from(
          new Map(rawSvcs.map(s => [s.service_name?.trim().toLowerCase() || s.id, s])).values()
        );
        setServices(dedupedSvcs);
      } else {
        setServices([]);
      }

      // Branch overrides
      if (branchId) {
        const [procOverridesRes, prodOverridesRes] = await Promise.all([
          supabase
            .from('branch_price_overrides')
            .select('procedure_id, override_price')
            .eq('branch_id', branchId)
            .eq('clinic_id', clinicId)
            .eq('is_active', true),
          supabase
            .from('branch_product_price_overrides')
            .select('inventory_item_id, override_price')
            .eq('branch_id', branchId)
            .eq('clinic_id', clinicId)
            .eq('is_active', true),
        ].map(query => fetchAllRows(query.order('id'))));
        if (!isCurrent()) return;
        if (procOverridesRes.error) throw procOverridesRes.error;
        if (prodOverridesRes.error) throw prodOverridesRes.error;

        const map: Record<string, number> = {};
        (procOverridesRes.data || []).forEach((o: any) => { map[o.procedure_id] = Number(o.override_price); });
        setBranchOverrides(map);

        const prodMap: Record<string, number> = {};
        (prodOverridesRes.data || []).forEach((o: any) => { prodMap[o.inventory_item_id] = Number(o.override_price); });
        setProductBranchOverrides(prodMap);
      } else {
        setBranchOverrides({});
        setProductBranchOverrides({});
      }
    } catch (err) {
      if (isCurrent()) {
        clearCatalog();
        setError(err instanceof Error ? err.message : 'Could not load the billing catalog. Please retry.');
      }
    } finally {
      if (isCurrent()) setLoading(false);
    }
  }, [clinicId, branchId, clearCatalog]);

  useEffect(() => {
    clearCatalog();
    if (autoFetch) void fetchCatalog();
    return () => { requestVersion.current++; };
  }, [fetchCatalog, autoFetch, clearCatalog]);

  // ─── Dropdown options by item type ───────────────────────────
  const getItemOptions = useCallback((type: string): CatalogOption[] => {
    switch (type) {
      case 'consultation':
        return procedures
          .filter(p => p.procedure_category === 'consultation')
          .map(p => {
            let discountInfo = '';
            if (p.discount_type === 'percentage' && p.discount_value) discountInfo = ` (-${p.discount_value}%)`;
            else if (p.discount_type === 'amount' && p.discount_value) discountInfo = ` (-₹${p.discount_value})`;
            return { id: p.id, label: p.procedure_name, detail: `₹${p.base_price}${discountInfo}` };
          });
      case 'procedure':
        return procedures
          .filter(p => p.procedure_category !== 'consultation' && !LAB_CATEGORIES.includes(p.procedure_category))
          .map(p => {
            let discountInfo = '';
            if (p.discount_type === 'percentage' && p.discount_value) discountInfo = ` (-${p.discount_value}%)`;
            else if (p.discount_type === 'amount' && p.discount_value) discountInfo = ` (-₹${p.discount_value})`;
            return { id: p.id, label: p.procedure_name, detail: `₹${p.base_price}${discountInfo}` };
          });
      case 'lab_test':
        if (labTests.length > 0) {
          return labTests.map(t => {
            const price = t.price || 0;
            let discountInfo = '';
            if (t.discount_type === 'percent' && t.discount_value) discountInfo = ` (-${t.discount_value}%)`;
            else if (t.discount_type === 'amount' && t.discount_value) discountInfo = ` (-₹${t.discount_value})`;
            return { id: t.id, label: t.test_name, detail: `₹${price}${discountInfo}` };
          });
        }
        return procedures
          .filter(p => LAB_CATEGORIES.includes(p.procedure_category))
          .map(p => ({ id: p.id, label: p.procedure_name, detail: `₹${p.base_price}` }));
      case 'service': {
        // Hide services whose name duplicates a procedure already in the picker —
        // those rows are exactly the "everything shown twice" reported by users.
        const procNames = new Set(
          procedures.map(p => p.procedure_name?.trim().toLowerCase()).filter(Boolean)
        );
        return services
          .filter(s => !procNames.has((s.service_name || '').trim().toLowerCase()))
          .map(s => ({ id: s.id, label: s.service_name, detail: `₹${s.default_price || s.base_price || 0}` }));
      }
      case 'product':
        return products
          .filter(p => p.item_category !== 'medicine')
          .map(p => {
            let discountInfo = '';
            if (p.discount_type === 'percentage' && p.discount_value) discountInfo = ` (-${p.discount_value}%)`;
            else if (p.discount_type === 'amount' && p.discount_value) discountInfo = ` (-₹${p.discount_value})`;
            return {
              id: p.id,
              label: p.item_name,
              detail: `₹${p.selling_price}${discountInfo} (${p.current_stock ?? 0})`,
              codes: [p.barcode, p.sku].filter(Boolean) as string[],
            };
          });
      case 'medicine':
        return products
          .filter(p => p.item_category === 'medicine')
          .map(p => {
            let discountInfo = '';
            if (p.discount_type === 'percentage' && p.discount_value) discountInfo = ` (-${p.discount_value}%)`;
            else if (p.discount_type === 'amount' && p.discount_value) discountInfo = ` (-₹${p.discount_value})`;
            return {
              id: p.id,
              label: p.item_name,
              detail: `₹${p.selling_price}${discountInfo} (${p.current_stock ?? 0})`,
              codes: [p.barcode, p.sku].filter(Boolean) as string[],
            };
          });
      case 'voucher':
        return voucherTemplates.map((v: any) => ({
          id: v.id,
          label: v.name,
          detail: `₹${v.offer_price} · ${v.duration_days ?? 365}d`,
        }));
      default:
        return [];
    }
  }, [procedures, services, products, labTests, voucherTemplates]);

  /** Find a catalog entity by id */
  const findProcedure = useCallback((id: string) => procedures.find(p => p.id === id) || null, [procedures]);
  const findService = useCallback((id: string) => services.find(s => s.id === id) || null, [services]);
  const findProduct = useCallback((id: string) => products.find(p => p.id === id) || null, [products]);
  const findLabTest = useCallback((id: string) => labTests.find(t => t.id === id) || null, [labTests]);
  const findPackage = useCallback((id: string) => packages.find(p => p.id === id) || null, [packages]);
  const findVoucherTemplate = useCallback((id: string) => voucherTemplates.find((v: any) => v.id === id) || null, [voucherTemplates]);

  return {
    // Data
    procedures,
    services,
    products,
    labTests,
    packages,
    voucherTemplates,
    pricingTiers,
    serviceAreas,
    branchOverrides,
    productBranchOverrides,
    loading,
    error,

    // Actions
    fetchCatalog,
    getItemOptions,

    // Finders
    findProcedure,
    findService,
    findProduct,
    findLabTest,
    findPackage,
    findVoucherTemplate,
  };
}
