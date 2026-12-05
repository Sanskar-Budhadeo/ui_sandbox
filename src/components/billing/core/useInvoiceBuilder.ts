/**
 * Unified Invoice Builder Hook
 * Manages line items, tax calculation, discounts, and totals.
 * Single source of truth for all billing portals.
 */
import { useState, useCallback, useMemo } from 'react';
import { packageLineTax, type PackageTaxMode } from '@/lib/billing/packageLineTax';
import { useClinicSettings } from '@/hooks/useClinicSettings';
import { useBillingSettings } from '@/components/billing/nonGst/useBillingSettings';
import {
  BillingLineItem,
  BillingItemType,
  InvoiceTotals,
  InvoiceItemInsertPayload,
  CatalogProcedure,
  CatalogService,
  CatalogProduct,
  CatalogLabTest,
  PricingTier,
  ServiceArea,
  LAB_CATEGORIES,
} from './types';
import { splitItemsByEntity, isPharmacyItemType, type EntitySplitResult } from '@/lib/billing/dualGstinBilling';

let _uid = 0;
const nextUid = () => `item-${++_uid}-${Date.now()}`;

export type InvoiceDiscountType = 'percent' | 'amount';

export interface UseInvoiceBuilderOptions {
  /** Pre-populate with items (appointment services, etc.) */
  initialItems?: BillingLineItem[];
  /** Branch price overrides: procedureId → price */
  branchOverrides?: Record<string, number>;
  /** Branch product price overrides: inventoryItemId → price */
  productBranchOverrides?: Record<string, number>;
  /** Pricing tiers */
  pricingTiers?: PricingTier[];
  /** Service areas */
  serviceAreas?: ServiceArea[];
  /** Catalog procedures for price resolution fallback */
  procedures?: CatalogProcedure[];
  /** When true, IGST applies (interstate) instead of CGST/SGST split */
  isInterstate?: boolean;
}

export function useInvoiceBuilder(options: UseInvoiceBuilderOptions = {}) {
  const {
    procedureTaxPercent,
    productTaxPercent,
    consultationTaxPercent,
    getTaxRate,
    isNoGst,
  } = useBillingSettings();

  const [items, setItems] = useState<BillingLineItem[]>(options.initialItems || []);
  const [invoiceDiscountPercent, setInvoiceDiscountPercent] = useState(0);
  const [invoiceDiscountType, setInvoiceDiscountType] = useState<InvoiceDiscountType>('percent');
  const [invoiceDiscountValue, setInvoiceDiscountValue] = useState(0);
  const [postTaxDiscountValue, setPostTaxDiscountValue] = useState(0);
  const [finalAmountOverride, setFinalAmountOverride] = useState<number | null>(null);
  const [selectedServiceAreaId, setSelectedServiceAreaId] = useState('');
  const [couponDiscountAmount, setCouponDiscountAmount] = useState(0);
  const [appliedCouponId, setAppliedCouponId] = useState<string | null>(null);
  const [appliedCouponCode, setAppliedCouponCode] = useState<string | null>(null);

  const branchOverrides = options.branchOverrides || {};
  const productBranchOverrides = options.productBranchOverrides || {};
  const pricingTiers = options.pricingTiers || [];
  const serviceAreas = options.serviceAreas || [];
  const isInterstate = !!options.isInterstate;

  // ─── Tax resolution ──────────────────────────────────────────
  const resolveTaxRate = useCallback((
    itemType: string,
    product?: CatalogProduct | null,
    procedure?: CatalogProcedure | null
  ): number => {
    if (isNoGst) return 0;
    if (itemType === 'product' || itemType === 'medicine' || itemType === 'consumable') {
      return product?.gst_percent ?? productTaxPercent;
    }
    if (procedure?.tax_type) {
      return getTaxRate(procedure.tax_type as 'procedure' | 'product' | 'consultation');
    }
    if (itemType === 'consultation') return consultationTaxPercent;
    return procedureTaxPercent;
  }, [procedureTaxPercent, productTaxPercent, consultationTaxPercent, getTaxRate, isNoGst]);

  // ─── Pricing helpers ─────────────────────────────────────────
  const resolveTierPrice = useCallback((refId: string, basePrice: number): { price: number; tierName?: string } => {
    const tier = pricingTiers.find(t => t.ref_id === refId);
    if (!tier) return { price: basePrice };
    if (tier.price !== null && tier.price !== undefined) return { price: tier.price, tierName: tier.tier_name };
    if (tier.discount_percent !== null && tier.discount_percent !== undefined) {
      return { price: Math.round(basePrice * (1 - tier.discount_percent / 100)), tierName: tier.tier_name };
    }
    return { price: basePrice };
  }, [pricingTiers]);

  const applyAreaMultiplier = useCallback((price: number): number => {
    if (!selectedServiceAreaId) return price;
    const area = serviceAreas.find(a => a.id === selectedServiceAreaId);
    if (!area || area.price_multiplier === 1) return price;
    return Math.round(price * area.price_multiplier);
  }, [selectedServiceAreaId, serviceAreas]);

  // ─── Item-level total recalculation ──────────────────────────
  const recalcItemTotal = useCallback((item: BillingLineItem): number => {
    const sub = item.quantity * item.unit_price;
    const disc = sub * (item.discount_percent / 100);
    const afterDisc = sub - disc;
    return afterDisc + afterDisc * (item.tax_percent / 100);
  }, []);

  // ─── Item management ─────────────────────────────────────────
  const addItem = useCallback((defaultType: BillingItemType = 'consultation') => {
    const newItem: BillingLineItem = {
      uid: nextUid(),
      item_type: defaultType,
      item_name: '',
      quantity: 1,
      unit_price: 0,
      discount_percent: 0,
      tax_percent: resolveTaxRate(defaultType),
      total_amount: 0,
    };
    setItems(prev => [...prev, newItem]);
    return newItem.uid;
  }, [resolveTaxRate]);

  const removeItem = useCallback((uid: string) => {
    setItems(prev => prev.filter(i => i.uid !== uid));
  }, []);

  /** Apply the sold package's own tax setting to a line (runs after the line's catalog price/tax are set). */
  const applyPackageTax = useCallback((uid: string, mode: PackageTaxMode) => {
    setItems(prev => prev.map(item => {
      if (item.uid !== uid) return item;
      const updated = { ...item, ...packageLineTax(Number(item.unit_price) || 0, Number(item.tax_percent) || 0, mode) };
      updated.total_amount = recalcItemTotal(updated);
      return updated;
    }));
  }, [recalcItemTotal]);

  const updateItemField = useCallback((uid: string, field: keyof BillingLineItem, value: any) => {
    setItems(prev => prev.map(item => {
      if (item.uid !== uid) return item;
      const updated = { ...item, [field]: value };
      updated.total_amount = recalcItemTotal(updated);
      return updated;
    }));
  }, [recalcItemTotal]);

  const changeItemType = useCallback((uid: string, newType: BillingItemType) => {
    setItems(prev => prev.map(item => {
      if (item.uid !== uid) return item;
      return {
        ...item,
        item_type: newType,
        item_name: '',
        ref_id: undefined,
        inventory_item_id: undefined,
        unit_price: 0,
        original_price: undefined,
        tier_name: undefined,
        stock_warning: undefined,
        total_amount: 0,
        tax_percent: resolveTaxRate(newType),
      };
    }));
  }, [resolveTaxRate]);

  const selectProcedureItem = useCallback((uid: string, proc: CatalogProcedure, itemType: BillingItemType) => {
    setItems(prev => prev.map(item => {
      if (item.uid !== uid) return item;
      const catalogBase = proc.base_price || 0;
      const effectiveBase = branchOverrides[proc.id] ?? catalogBase;
      const { price: tierPrice, tierName } = resolveTierPrice(proc.id, effectiveBase);
      const finalPrice = applyAreaMultiplier(tierPrice);
      const taxRate = resolveTaxRate(itemType, null, proc);

      // Apply procedure-level discount
      let discountPercent = 0;
      if (proc.discount_type === 'percentage' && proc.discount_value) {
        discountPercent = proc.discount_value;
      } else if (proc.discount_type === 'amount' && proc.discount_value && finalPrice > 0) {
        discountPercent = Math.round((proc.discount_value / finalPrice) * 100 * 100) / 100;
      }

      const updated: BillingLineItem = {
        ...item,
        ref_id: proc.id,
        item_name: proc.procedure_name,
        unit_price: finalPrice,
        original_price: finalPrice !== catalogBase ? catalogBase : undefined,
        discount_percent: discountPercent,
        tier_name: tierName,
        tax_percent: taxRate,
        hsn_code: proc.hsn_code || undefined,
        price_editable: (proc as any).price_editable !== false,
        stock_warning: undefined,
      };
      updated.total_amount = recalcItemTotal(updated);
      return updated;
    }));
  }, [branchOverrides, resolveTierPrice, applyAreaMultiplier, resolveTaxRate, recalcItemTotal]);

  const selectServiceItem = useCallback((uid: string, svc: CatalogService) => {
    setItems(prev => prev.map(item => {
      if (item.uid !== uid) return item;
      const matchedProc = options.procedures?.find(p => p.id === svc.procedure_id);
      const price = svc.default_price || svc.base_price || (svc as any).price || matchedProc?.base_price || 0;
      const finalPrice = applyAreaMultiplier(price);
      const updated: BillingLineItem = {
        ...item,
        ref_id: svc.id,
        item_name: svc.service_name,
        unit_price: finalPrice,
        original_price: finalPrice !== price ? price : undefined,
        tax_percent: resolveTaxRate('service'),
        price_editable: (matchedProc as any)?.price_editable !== false,
        stock_warning: undefined,
      };
      updated.total_amount = recalcItemTotal(updated);
      return updated;
    }));
  }, [applyAreaMultiplier, resolveTaxRate, recalcItemTotal, options.procedures]);

  const selectProductItem = useCallback((uid: string, prod: CatalogProduct) => {
    setItems(prev => prev.map(item => {
      if (item.uid !== uid) return item;
      const catalogPrice = prod.selling_price || prod.mrp || 0;
      const effectivePrice = productBranchOverrides[prod.id] ?? catalogPrice;

      // Apply product-level discount (same pattern as procedures)
      let discountPercent = 0;
      if (prod.discount_type === 'percentage' && prod.discount_value) {
        discountPercent = prod.discount_value;
      } else if (prod.discount_type === 'amount' && prod.discount_value && effectivePrice > 0) {
        discountPercent = Math.round((prod.discount_value / effectivePrice) * 100 * 100) / 100;
      }

      const resolvedType = prod.item_category === 'medicine' ? 'medicine' : (item.item_type || 'product');
      const updated: BillingLineItem = {
        ...item,
        item_type: resolvedType,
        ref_id: prod.id,
        inventory_item_id: prod.id,
        item_name: prod.item_name,
        unit_price: effectivePrice,
        original_price: (discountPercent > 0 || effectivePrice !== catalogPrice) ? prod.mrp || catalogPrice : undefined,
        discount_percent: discountPercent,
        tax_percent: resolveTaxRate(resolvedType, prod),
        hsn_code: prod.hsn_code || undefined,
        stock_warning: (prod.current_stock !== null && prod.current_stock < 1) ? 'Out of stock' : undefined,
      };
      updated.total_amount = recalcItemTotal(updated);
      return updated;
    }));
  }, [productBranchOverrides, resolveTaxRate, recalcItemTotal]);

  const selectLabTestItem = useCallback((uid: string, test: CatalogLabTest) => {
    setItems(prev => prev.map(item => {
      if (item.uid !== uid) return item;
      const catalogPrice = test.price || 0;
      let discountPercent = 0;
      if (test.discount_type === 'percent' && test.discount_value) {
        discountPercent = test.discount_value;
      } else if (test.discount_type === 'amount' && test.discount_value) {
        discountPercent = catalogPrice > 0 ? Math.round((test.discount_value / catalogPrice) * 100 * 100) / 100 : 0;
      }
      const updated: BillingLineItem = {
        ...item,
        ref_id: test.id,
        item_name: test.test_name,
        unit_price: catalogPrice,
        original_price: discountPercent > 0 ? catalogPrice : undefined,
        discount_percent: discountPercent,
        tax_percent: resolveTaxRate('lab_test'),
        stock_warning: undefined,
      };
      updated.total_amount = recalcItemTotal(updated);
      return updated;
    }));
  }, [resolveTaxRate, recalcItemTotal]);

  /** Voucher templates are sold via invoice → mint vouchers on payment.
   *  Sale-time tax is intentionally NOT computed here (see TODO(voucher-tax)
   *  in mint_vouchers_for_invoice). The template carries the tax config. */
  const selectVoucherTemplateItem = useCallback((uid: string, tpl: { id: string; name: string; offer_price: number; actual_price?: number }) => {
    setItems(prev => prev.map(item => {
      if (item.uid !== uid) return item;
      const price = Number(tpl.offer_price) || 0;
      const updated: BillingLineItem = {
        ...item,
        ref_id: tpl.id,
        item_name: tpl.name,
        unit_price: price,
        original_price: tpl.actual_price && tpl.actual_price !== price ? Number(tpl.actual_price) : undefined,
        discount_percent: 0,
        tax_percent: 0,
        stock_warning: undefined,
      };
      updated.total_amount = recalcItemTotal(updated);
      return updated;
    }));
  }, [recalcItemTotal]);

  /** Bulk-set items (e.g. from appointment pre-population) */
  const setItemsBulk = useCallback((newItems: BillingLineItem[]) => {
    setItems(newItems.map(i => ({ ...i, uid: i.uid || nextUid() })));
  }, []);

  // ─── GST-Compliant Totals ────────────────────────────────────
  const totals: InvoiceTotals = useMemo(() => {
    const subtotal = items.reduce((s, i) => s + i.quantity * i.unit_price, 0);
    const itemDiscounts = items.reduce((s, i) => s + i.quantity * i.unit_price * (i.discount_percent / 100), 0);
    
    // Additional discount applies on taxable amount (subtotal - item discounts), NOT on raw subtotal
    const subtotalAfterItemDisc = subtotal - itemDiscounts;
    const baseInvoiceDiscount = invoiceDiscountType === 'percent'
      ? subtotalAfterItemDisc * (invoiceDiscountValue / 100)
      : Math.min(invoiceDiscountValue, subtotalAfterItemDisc);
    const cappedCoupon = Math.min(couponDiscountAmount, Math.max(subtotalAfterItemDisc - baseInvoiceDiscount, 0));
    const invoiceDiscount = baseInvoiceDiscount + cappedCoupon;
    const totalDiscount = itemDiscounts + invoiceDiscount;

    // GST-compliant: proportional invoice-level discount distribution
    const taxAmount = items.reduce((s, i) => {
      const itemSub = i.quantity * i.unit_price;
      const itemDisc = itemSub * (i.discount_percent / 100);
      const itemAfterDisc = itemSub - itemDisc;
      const itemInvoiceDisc = subtotalAfterItemDisc > 0
        ? (itemAfterDisc / subtotalAfterItemDisc) * invoiceDiscount
        : 0;
      const taxableBase = Math.max(itemAfterDisc - itemInvoiceDisc, 0);
      return s + taxableBase * (i.tax_percent / 100);
    }, 0);

    const afterDiscount = Math.max(subtotal - totalDiscount, 0);
    const grandTotalBeforePostDisc = Math.round((afterDiscount + taxAmount) * 100) / 100;

    // When finalAmountOverride is set, reverse-calculate GST-compliant values
    // instead of applying a flat post-tax discount
    let finalTaxAmount = taxAmount;
    let finalTaxableAmount = afterDiscount;
    let finalTotalDiscount = totalDiscount;
    let finalInvoiceDiscount = invoiceDiscount;
    let reverseDiscount = 0;
    let postTaxDiscount = 0;
    let total = grandTotalBeforePostDisc;

    let finalCgst = finalTaxAmount / 2;
    let finalSgst = finalTaxAmount / 2;

    if (finalAmountOverride !== null && finalAmountOverride >= 0 && subtotal > 0) {
      // Per-item proportional reverse calculation for mixed tax rates
      const itemContributions = items.map(i => {
        const itemSub = i.quantity * i.unit_price;
        const itemDisc = itemSub * (i.discount_percent / 100);
        const itemAfterDisc = itemSub - itemDisc;
        const itemInvDisc = subtotalAfterItemDisc > 0
          ? (itemAfterDisc / subtotalAfterItemDisc) * invoiceDiscount : 0;
        const itemTaxable = Math.max(itemAfterDisc - itemInvDisc, 0);
        const itemTax = itemTaxable * (i.tax_percent / 100);
        const itemTotal = itemTaxable + itemTax;
        return { itemTaxable, itemTax, itemTotal, taxRate: i.tax_percent / 100 };
      });

      const grandTotal = itemContributions.reduce((s, c) => s + c.itemTotal, 0);

      // Distribute final amount proportionally, reverse-calc per item
      let totalCgst = 0, totalSgst = 0, totalEffectiveTaxable = 0;
      itemContributions.forEach(c => {
        const share = grandTotal > 0 ? (c.itemTotal / grandTotal) * finalAmountOverride : 0;
        const effTaxable = c.taxRate > 0 ? share / (1 + c.taxRate) : share;
        const effTax = effTaxable * c.taxRate;
        totalCgst += effTax / 2;
        totalSgst += effTax / 2;
        totalEffectiveTaxable += effTaxable;
      });

      reverseDiscount = Math.max(subtotalAfterItemDisc - invoiceDiscount - totalEffectiveTaxable, 0);
      finalTaxAmount = totalCgst + totalSgst;
      finalCgst = totalCgst;
      finalSgst = totalSgst;
      finalTaxableAmount = totalEffectiveTaxable;
      finalInvoiceDiscount = invoiceDiscount + reverseDiscount;
      finalTotalDiscount = itemDiscounts + finalInvoiceDiscount;
      postTaxDiscount = 0;
      total = finalAmountOverride;
    } else if (postTaxDiscountValue > 0) {
      postTaxDiscount = Math.min(postTaxDiscountValue, grandTotalBeforePostDisc);
      total = Math.max(grandTotalBeforePostDisc - postTaxDiscount, 0);
      // Also compute per-item CGST/SGST for non-override case
      let cg = 0, sg = 0;
      items.forEach(i => {
        const itemSub = i.quantity * i.unit_price;
        const itemDisc = itemSub * (i.discount_percent / 100);
        const itemAfterDisc = itemSub - itemDisc;
        const itemInvDisc = subtotalAfterItemDisc > 0
          ? (itemAfterDisc / subtotalAfterItemDisc) * invoiceDiscount : 0;
        const taxableBase = Math.max(itemAfterDisc - itemInvDisc, 0);
        const itemTax = taxableBase * (i.tax_percent / 100);
        cg += itemTax / 2;
        sg += itemTax / 2;
      });
      finalCgst = cg;
      finalSgst = sg;
    } else {
      // Normal case: compute per-item CGST/SGST
      let cg = 0, sg = 0;
      items.forEach(i => {
        const itemSub = i.quantity * i.unit_price;
        const itemDisc = itemSub * (i.discount_percent / 100);
        const itemAfterDisc = itemSub - itemDisc;
        const itemInvDisc = subtotalAfterItemDisc > 0
          ? (itemAfterDisc / subtotalAfterItemDisc) * invoiceDiscount : 0;
        const taxableBase = Math.max(itemAfterDisc - itemInvDisc, 0);
        const itemTax = taxableBase * (i.tax_percent / 100);
        cg += itemTax / 2;
        sg += itemTax / 2;
      });
      finalCgst = cg;
      finalSgst = sg;
    }

    const igstVal = isInterstate ? finalTaxAmount : 0;
    const cgstVal = isInterstate ? 0 : finalCgst;
    const sgstVal = isInterstate ? 0 : finalSgst;

    return {
      subtotal: Math.round(subtotal * 100) / 100,
      itemDiscounts: Math.round(itemDiscounts * 100) / 100,
      invoiceDiscount: Math.round(finalInvoiceDiscount * 100) / 100,
      totalDiscount: Math.round(finalTotalDiscount * 100) / 100,
      taxableAmount: Math.round(finalTaxableAmount * 100) / 100,
      taxAmount: Math.round(finalTaxAmount * 100) / 100,
      cgst: Math.round(cgstVal * 100) / 100,
      sgst: Math.round(sgstVal * 100) / 100,
      igst: Math.round(igstVal * 100) / 100,
      isInterstate,
      grandTotalBeforePostDisc,
      postTaxDiscount: Math.round(postTaxDiscount * 100) / 100,
      reverseDiscount: Math.round(reverseDiscount * 100) / 100,
      total: Math.round(total * 100) / 100,
    };
  }, [items, invoiceDiscountType, invoiceDiscountValue, postTaxDiscountValue, finalAmountOverride, isInterstate, couponDiscountAmount]);

  // ─── Build DB-ready invoice_items payloads ───────────────────
  const buildInvoiceItemPayloads = useCallback((invoiceId: string): InvoiceItemInsertPayload[] => {
    const { subtotal, itemDiscounts, invoiceDiscount } = totals;
    const subtotalAfterItemDisc = subtotal - itemDiscounts;

    return items.map(item => {
      const itemSub = item.quantity * item.unit_price;
      const itemDisc = itemSub * (item.discount_percent / 100);
      const itemAfterDisc = itemSub - itemDisc;
      const itemInvoiceDisc = subtotalAfterItemDisc > 0
        ? (itemAfterDisc / subtotalAfterItemDisc) * invoiceDiscount
        : 0;
      const combinedDisc = itemDisc + itemInvoiceDisc;
      const taxableBase = Math.max(itemSub - combinedDisc, 0);
      const itemTax = taxableBase * (item.tax_percent / 100);
      const itemTotal = taxableBase + itemTax;

      return {
        invoice_id: invoiceId,
        item_type: item.item_type,
        item_name: item.item_name,
        item_description: item.item_description || null,
        quantity: item.quantity,
        unit_price: item.unit_price,
        discount_percent: item.discount_percent,
        discount_amount: Math.round(combinedDisc * 100) / 100,
        tax_percent: item.tax_percent,
        tax_amount: Math.round(itemTax * 100) / 100,
        cgst_amount: isInterstate ? 0 : Math.round((itemTax / 2) * 100) / 100,
        sgst_amount: isInterstate ? 0 : Math.round((itemTax / 2) * 100) / 100,
        igst_amount: isInterstate ? Math.round(itemTax * 100) / 100 : 0,
        total_amount: Math.round(itemTotal * 100) / 100,
        ref_id: item.ref_id || null,
        ref_type: item.item_type === 'voucher' ? 'voucher_template' : item.item_type,
        inventory_item_id: item.inventory_item_id || null,
        hsn_code: item.hsn_code || null,
        sold_by: item.sold_by || null,
      };
    });
  }, [items, totals, isInterstate]);

  // ─── Dual GSTIN Entity Splitting ───────────────────────────
  const entitySplit = useMemo<EntitySplitResult>(() => {
    return splitItemsByEntity(items, invoiceDiscountPercent, isInterstate);
  }, [items, invoiceDiscountPercent, isInterstate]);

  // ─── Validation helpers ──────────────────────────────────────
  const hasStockIssue = useMemo(() => items.some(i => !!i.stock_warning), [items]);
  const hasUnselectedItems = useMemo(() => items.some(i => !i.ref_id && !i.item_name?.trim()), [items]);
  const isValid = useMemo(() => items.length > 0 && !hasStockIssue && !hasUnselectedItems, [items, hasStockIssue, hasUnselectedItems]);

  return {
    // State
    items,
    invoiceDiscountPercent,
    invoiceDiscountType,
    invoiceDiscountValue,
    postTaxDiscountValue,
    finalAmountOverride,
    selectedServiceAreaId,
    couponDiscountAmount,
    appliedCouponId,
    appliedCouponCode,
    totals,
    entitySplit,
    hasPharmacyItems: entitySplit.hasPharmacy,
    hasClinicalItems: entitySplit.hasClinical,

    // Setters
    setInvoiceDiscountPercent,
    setInvoiceDiscountType,
    setInvoiceDiscountValue,
    setPostTaxDiscountValue,
    setFinalAmountOverride,
    setSelectedServiceAreaId,
    setItemsBulk,
    applyCoupon: (id: string | null, code: string | null, amount: number) => {
      setAppliedCouponId(id);
      setAppliedCouponCode(code);
      setCouponDiscountAmount(amount);
    },
    clearCoupon: () => {
      setAppliedCouponId(null);
      setAppliedCouponCode(null);
      setCouponDiscountAmount(0);
    },

    // Item management
    addItem,
    removeItem,
    updateItemField,
    applyPackageTax,
    changeItemType,
    selectProcedureItem,
    selectServiceItem,
    selectProductItem,
    selectLabTestItem,
    selectVoucherTemplateItem,

    // Tax helpers (exposed for external use)
    resolveTaxRate,
    resolveTierPrice,
    applyAreaMultiplier,

    // DB payload builders
    buildInvoiceItemPayloads,

    // Validation
    hasStockIssue,
    hasUnselectedItems,
    isValid,
  };
}
