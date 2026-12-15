import type { LucideIcon } from 'lucide-react';
import {
  Activity,
  Boxes,
  Calculator,
  ClipboardList,
  DollarSign,
  FileInput,
  FileSignature,
  FileText,
  FlaskConical,
  FolderTree,
  Gift,
  Heart,
  Layers,
  Link2,
  ListTree,
  MapPin,
  Monitor,
  Package,
  Pill,
  Shield,
  Stethoscope,
  Tag,
  TestTube,
  Warehouse,
} from 'lucide-react';

export interface MasterTabItem {
  value: string;
  label: string;
  icon: LucideIcon;
}

export interface MasterGroupDefinition {
  group: 'Clinical' | 'Pharmacy' | 'Operations' | 'Catalog';
  tabs: MasterTabItem[];
}

export interface MasterGroupMeta {
  id: 'Clinical' | 'Pharmacy' | 'Operations' | 'Catalog';
  label: string;
  icon: LucideIcon;
  description: string;
}

export interface MasterCatalogItem {
  group: 'Clinical' | 'Pharmacy' | 'Operations' | 'Catalog';
  value: string;
  label: string;
  icon: LucideIcon;
  summary: string;
  keywords: string[];
}

export const MASTER_GROUPS: MasterGroupDefinition[] = [
  {
    group: 'Clinical',
    tabs: [
      { value: 'procedures', label: 'Procedures', icon: Stethoscope },
      { value: 'packages', label: 'Packages', icon: Gift },
      { value: 'package-consent', label: 'Package Consents', icon: FileSignature },
      { value: 'installments', label: 'Installment Plans', icon: Calculator },
      { value: 'treatcats', label: 'Treatment Categories', icon: ListTree },
      { value: 'role-mapping', label: 'Role Mapping', icon: Shield },
      { value: 'areas', label: 'Service Areas', icon: MapPin },
      { value: 'lab', label: 'Lab Tests', icon: Activity },
      { value: 'lab-categories', label: 'Lab Categories', icon: FlaskConical },
      { value: 'sample-types', label: 'Sample Types', icon: TestTube },
      { value: 'assessments', label: 'Assessments', icon: Layers },
      { value: 'postcare', label: 'Post-Care', icon: Heart },
    ],
  },
  {
    group: 'Pharmacy',
    tabs: [
      { value: 'medicines', label: 'Medicines', icon: Pill },
      { value: 'rx', label: 'Rx Templates', icon: FileText },
      { value: 'rx-dropdowns', label: 'Rx Dropdowns', icon: ListTree },
      { value: 'brands', label: 'Brands', icon: Tag },
    ],
  },
  {
    group: 'Operations',
    tabs: [
      { value: 'booking', label: 'Booking', icon: ClipboardList },
      { value: 'resources', label: 'Resources', icon: Boxes },
      { value: 'devices', label: 'Devices', icon: Monitor },
      { value: 'consumables', label: 'Consumables', icon: Link2 },
      { value: 'intake', label: 'Intake Forms', icon: FileInput },
    ],
  },
  {
    group: 'Catalog',
    tabs: [
      { value: 'products', label: 'Products', icon: Package },
      { value: 'categories', label: 'Product Categories', icon: FolderTree },
      { value: 'storage', label: 'Storage', icon: Warehouse },
      { value: 'pricing', label: 'Pricing Tiers', icon: DollarSign },
    ],
  },
];

export const MASTER_GROUP_META: Record<MasterGroupDefinition['group'], MasterGroupMeta> = {
  Clinical: {
    id: 'Clinical',
    label: 'Clinical',
    icon: Stethoscope,
    description: 'Procedures, treatment packages, lab diagnostics, assessments, and post-care.',
  },
  Pharmacy: {
    id: 'Pharmacy',
    label: 'Pharmacy',
    icon: Pill,
    description: 'Generic & brand medicines, clinic formulary, Rx templates, and dropdowns.',
  },
  Operations: {
    id: 'Operations',
    label: 'Operations',
    icon: ClipboardList,
    description: 'Booking templates, rooms & resources, clinical devices, consumables, and intake forms.',
  },
  Catalog: {
    id: 'Catalog',
    label: 'Catalog',
    icon: Package,
    description: 'Retail/stock products, product taxonomy, storage locations, and pricing tiers.',
  },
};

export const MASTERS_CATALOG: MasterCatalogItem[] = [
  // Clinical
  {
    group: 'Clinical',
    value: 'procedures',
    label: 'Procedures',
    icon: Stethoscope,
    summary: 'Manage clinical procedures, base pricing, durations, branch mapping, and scan rules.',
    keywords: ['services', 'treatments', 'pricing', 'duplicates', 'standard masters', 'branch'],
  },
  {
    group: 'Clinical',
    value: 'packages',
    label: 'Packages',
    icon: Gift,
    summary: 'Bundle procedures into multi-session treatment packages with controlled pricing.',
    keywords: ['bundles', 'sessions', 'deals', 'membership'],
  },
  {
    group: 'Clinical',
    value: 'package-consent',
    label: 'Package Consents',
    icon: FileSignature,
    summary: 'Configure consent forms and clinical terms linked to treatment packages.',
    keywords: ['consent', 'terms', 'signatures', 'agreements'],
  },
  {
    group: 'Clinical',
    value: 'installments',
    label: 'Installment Plans',
    icon: Calculator,
    summary: 'Set up split-payment schedules and installment templates for clinic packages.',
    keywords: ['emi', 'split payment', 'billing', 'installments'],
  },
  {
    group: 'Clinical',
    value: 'treatcats',
    label: 'Treatment Categories',
    icon: ListTree,
    summary: 'Organize procedures into structured clinical categories for search and billing.',
    keywords: ['categories', 'taxonomy', 'groups'],
  },
  {
    group: 'Clinical',
    value: 'role-mapping',
    label: 'Role Mapping',
    icon: Shield,
    summary: 'Control which doctor, therapist, or nurse roles can execute each procedure.',
    keywords: ['permissions', 'therapist', 'staff', 'doctor', 'roles'],
  },
  {
    group: 'Clinical',
    value: 'areas',
    label: 'Service Areas',
    icon: MapPin,
    summary: 'Define anatomical zones and treatment areas linked to clinical procedures.',
    keywords: ['zones', 'face', 'scalp', 'body areas'],
  },
  {
    group: 'Clinical',
    value: 'lab',
    label: 'Lab Tests',
    icon: Activity,
    summary: 'Manage diagnostic lab tests, test codes, turnaround hours, and pricing.',
    keywords: ['diagnostics', 'pathology', 'blood', 'tests'],
  },
  {
    group: 'Clinical',
    value: 'lab-categories',
    label: 'Lab Categories',
    icon: FlaskConical,
    summary: 'Organize diagnostic panels by laboratory department and specialty.',
    keywords: ['pathology', 'departments', 'panels'],
  },
  {
    group: 'Clinical',
    value: 'sample-types',
    label: 'Sample Types',
    icon: TestTube,
    summary: 'Configure biological sample types and specimen handling rules for lab tests.',
    keywords: ['specimen', 'serum', 'blood', 'swab'],
  },
  {
    group: 'Clinical',
    value: 'assessments',
    label: 'Assessments',
    icon: Layers,
    summary: 'Create structured consultation assessment types and scoring checklists.',
    keywords: ['evaluation', 'checklists', 'consultation'],
  },
  {
    group: 'Clinical',
    value: 'postcare',
    label: 'Post-Care',
    icon: Heart,
    summary: 'Configure post-procedure recovery guides, precautions, and follow-up instructions.',
    keywords: ['aftercare', 'recovery', 'instructions', 'care'],
  },
  // Pharmacy
  {
    group: 'Pharmacy',
    value: 'medicines',
    label: 'Medicines',
    icon: Pill,
    summary: 'Manage generic drugs, brands, clinic formulary stock, and drug interactions.',
    keywords: ['drugs', 'generics', 'formulary', 'interactions', 'rx'],
  },
  {
    group: 'Pharmacy',
    value: 'rx',
    label: 'Rx Templates',
    icon: FileText,
    summary: 'Manage clinic-wide and AI-assisted prescription templates by condition.',
    keywords: ['prescriptions', 'templates', 'protocols', 'diagnosis'],
  },
  {
    group: 'Pharmacy',
    value: 'rx-dropdowns',
    label: 'Rx Dropdowns',
    icon: ListTree,
    summary: 'Customize dosage, frequency, duration, route, and timing dropdown lists.',
    keywords: ['dosage', 'frequency', 'timing', 'options'],
  },
  {
    group: 'Pharmacy',
    value: 'brands',
    label: 'Brands',
    icon: Tag,
    summary: 'Maintain pharmaceutical and clinical product brand records across your formulary.',
    keywords: ['manufacturers', 'labels', 'pharma'],
  },
  // Operations
  {
    group: 'Operations',
    value: 'booking',
    label: 'Booking',
    icon: ClipboardList,
    summary: 'Configure standardized appointment booking templates and visit defaults.',
    keywords: ['appointments', 'scheduling', 'visit templates'],
  },
  {
    group: 'Operations',
    value: 'resources',
    label: 'Resources',
    icon: Boxes,
    summary: 'Manage shared procedure rooms, machines, capacities, and branch availability.',
    keywords: ['rooms', 'equipment', 'capacity', 'machines'],
  },
  {
    group: 'Operations',
    value: 'devices',
    label: 'Devices',
    icon: Monitor,
    summary: 'Track clinical lasers, diagnostic hardware, and device assignments.',
    keywords: ['lasers', 'hardware', 'machines'],
  },
  {
    group: 'Operations',
    value: 'consumables',
    label: 'Consumables',
    icon: Link2,
    summary: 'Map procedural consumables and stock deduction rules per treatment.',
    keywords: ['materials', 'stock deduction', 'mapping'],
  },
  {
    group: 'Operations',
    value: 'intake',
    label: 'Intake Forms',
    icon: FileInput,
    summary: 'Customize pre-visit patient questionnaires and digital intake form templates.',
    keywords: ['questionnaires', 'forms', 'patient intake'],
  },
  // Catalog
  {
    group: 'Catalog',
    value: 'products',
    label: 'Products',
    icon: Package,
    summary: 'Manage inventory products, SKUs, HSN/GST rates, MRP, and branch mappings.',
    keywords: ['inventory', 'skincare', 'retail', 'mrp', 'gst', 'sku'],
  },
  {
    group: 'Catalog',
    value: 'categories',
    label: 'Product Categories',
    icon: FolderTree,
    summary: 'Organize products into hierarchical categories, subcategories, and types.',
    keywords: ['taxonomy', 'subcategories', 'hierarchy'],
  },
  {
    group: 'Catalog',
    value: 'storage',
    label: 'Storage',
    icon: Warehouse,
    summary: 'Configure pharmacy shelves, store rooms, and physical storage bins.',
    keywords: ['shelves', 'bins', 'warehouse', 'store'],
  },
  {
    group: 'Catalog',
    value: 'pricing',
    label: 'Pricing Tiers',
    icon: DollarSign,
    summary: 'Define VIP, member, and tiered discount pricing rules for your catalog.',
    keywords: ['tiers', 'discounts', 'vip', 'rates'],
  },
];

export const MASTERS_CATALOG_MAP = new Map<string, MasterCatalogItem>(
  MASTERS_CATALOG.map((item) => [`${item.group}/${item.value}`, item]),
);

export const MASTER_TAB_TO_ITEM = new Map<string, MasterCatalogItem>(
  MASTERS_CATALOG.map((item) => [item.value, item]),
);

export function getMasterItemMeta(group: string, tab: string): MasterCatalogItem | undefined {
  return MASTERS_CATALOG_MAP.get(`${group}/${tab}`) ?? MASTER_TAB_TO_ITEM.get(tab);
}
