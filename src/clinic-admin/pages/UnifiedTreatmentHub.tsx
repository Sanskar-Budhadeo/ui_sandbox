import { ProcedureCareMessages } from '@/clinic-admin/components/care/ProcedureCareMessages';
import React, { useState, useEffect, useMemo, useCallback, lazy, Suspense } from 'react';
import { useLookupValues } from '@/hooks/useLookupValues';
import { useSearchParams, Link } from 'react-router-dom';
import { useClinic } from '@/hooks/useClinic';
import { useClinicAdminAuth } from '../hooks/useClinicAdminAuth';
import { useClinicAdminHeaderActions } from '../hooks/useClinicAdminHeaderActions';
import { supabase } from '@/integrations/supabase/client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useToast } from '@/hooks/use-toast';
// useForm, zodResolver, z moved to ProcedureFormPage
import { cn } from '@/lib/utils';
import { useBranchFilter } from '../hooks/useBranchFilter';
import { BranchSelect } from '../components/BranchSelect';
import { useAuth } from '@/contexts/AuthContext';

// DoctorServicesManager removed — Services tab replaced with Promotions
import { BulkUploadDialog } from '@/components/bulk-upload/BulkUploadDialog';
import type { ColumnMapping, ValidationResult } from '@/components/bulk-upload/BulkUploadDialog';
import { toast as sonnerToast } from 'sonner';

import { useCategoryHierarchy } from '../hooks/useCategoryHierarchy';
import { CategoryTreeManager } from '../components/masters/CategoryTreeManager';
import { RxTemplatesTab } from '../components/treatment-tabs/RxTemplatesTab';
import { ConsentFormsTab } from '../components/treatment-tabs/ConsentFormsTab';
import { PreVisitFormsTab } from '../components/treatment-tabs/PreVisitFormsTab';
import { useTablePagination } from '@/hooks/useTablePagination';
import { DataPagination } from '@/components/ui/data-pagination';
import { ProcedureFormPage } from '../components/procedure-form/ProcedureFormPage';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { exportServicesWorkbook } from '../utils/exportServices';
import { ServiceBranchMappingDialog } from '../components/procedure-bulk/ServiceBranchMappingDialog';
import {
  BRANCH_TEMPLATE_COLUMN,
  resolveProcedureBranches,
  applyProcedureBranchAvailability,
  type ClinicBranchRef,
} from '@/lib/services/branchImportHelper';
import { PrintServiceMenuDialog } from '../components/treatment/PrintServiceMenuDialog';
import { AddConsumableMappingDialog, type EditableConsumableMapping } from '../components/AddConsumableMappingDialog';

const LazyTreatmentPackages = lazy(() => import('@/doctor/pages/TreatmentPackages'));

// Wrapper to handle admin context where useDoctorAuth may not resolve
const PackagesTabContent: React.FC = () => {
  return (
    <Card>
      <CardContent className="py-8">
        <Suspense fallback={<div className="flex items-center justify-center py-8"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>}>
          <LazyTreatmentPackages />
        </Suspense>
      </CardContent>
    </Card>
  );
};
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
// Dialog moved to ProcedureFormPage
import {
  Form, FormControl, FormField, FormItem, FormLabel, FormMessage,
} from '@/components/ui/form';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import {
  Search, Plus, Clock, Sparkles, Loader2, Eye, EyeOff, Trash2, Edit,
  ScanLine, Package, Boxes, DollarSign, ClipboardList, X,
  Save, Percent, Orbit, FileSpreadsheet, FileText, ShieldCheck, AlertTriangle, MapPin, Printer, Download,
} from 'lucide-react';
import WorkflowStepsEditor, { renumberSteps } from '@/components/visit-workflow/WorkflowStepsEditor';
import { BUILT_IN_DEFAULTS, sortSteps, type WorkflowStep } from '@/lib/visitWorkflow';

// ─── Types ──────────────────────────────────────────────
interface ClinicProcedureRow {
  id: string;
  doctor_id: string;
  procedure_name: string;
  procedure_description: string | null;
  procedure_category: string;
  procedure_type_id: string | null;
  treatment_category_id: string | null;
  duration_minutes: number;
  base_price: number;
  precautions: any[];
  pre_procedure_instructions: any[];
  post_procedure_instructions: any[];
  patient_instructions: string | null;
  requires_scan: boolean | null;
  scan_type: string | null;
  is_active: boolean;
  follow_up_schedule: any;
  created_at: string;
  updated_at: string;
}

interface DoctorOption {
  user_id: string;
  full_name: string;
}

// ─── Schema ──────────────────────────────────────────────
// Schema moved to ProcedureFormPage component

// ═══════════════════════════════════════════════════════════
// MAIN COMPONENT
// ═══════════════════════════════════════════════════════════
export default function UnifiedTreatmentHub() {
  const { clinicId } = useClinicAdminAuth();
  const { clinic } = useClinic();
  const { user } = useAuth();
  const { selectedBranchId } = useBranchFilter();
  const { setActions, clearActions } = useClinicAdminHeaderActions();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { data: scanTypes = [] } = useLookupValues('scan_type');
  const { data: tierTypes = [] } = useLookupValues('tier_type');

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showBulkUpload, setShowBulkUpload] = useState(false);
  const [showBranchMap, setShowBranchMap] = useState(false);
  const [showPrintMenu, setShowPrintMenu] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [showInactive, setShowInactive] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editingProcedure, setEditingProcedure] = useState<ClinicProcedureRow | null>(null);
  const [searchParams, setSearchParams] = useSearchParams();
  const [activeTopTab, setActiveTopTab] = useState(searchParams.get('tab') || 'procedures');

  // ─── Queries ──────────────────────────────────────────────
  const { data: doctors = [] } = useQuery({
    queryKey: ['clinic-doctors', clinicId],
    queryFn: async () => {
      if (!clinicId) return [];
      const { data, error } = await supabase
        .from('doctor_profiles')
        .select('user_id, profiles!doctor_profiles_user_id_fkey(full_name)')
        .eq('clinic_id', clinicId);
      if (error) throw error;
      return (data || []).map((d: any) => ({
        user_id: d.user_id,
        full_name: d.profiles?.full_name || 'Unknown Doctor',
      })) as DoctorOption[];
    },
    enabled: !!clinicId,
  });

  const { data: procedures = [], isLoading } = useQuery({
    queryKey: ['clinic-admin-procedures', clinicId],
    queryFn: async () => {
      if (!clinicId) return [];
      const doctorIds = doctors.map(d => d.user_id);
      if (doctorIds.length === 0) return [];
      const { data, error } = await supabase
        .from('clinic_procedures')
        .select('*')
        .eq('clinic_id', clinicId)
        .order('procedure_name');
      if (error) throw error;
      return (data || []) as ClinicProcedureRow[];
    },
    enabled: !!clinicId && doctors.length > 0,
  });

  const { data: treatmentCategories = [] } = useQuery({
    queryKey: ['treatment-categories-flat', clinicId],
    enabled: !!clinicId,
    queryFn: async () => {
      if (!clinicId) return [];
      const { data, error } = await supabase
        .from('treatment_categories')
        .select('*')
        .eq('is_active', true).or(`clinic_id.eq.${clinicId},clinic_id.is.null`)
        .order('level')
        .order('display_order');
      if (error) throw error;
      return data || [];
    },
  });

  const { data: clinicBranches = [] } = useQuery({
    queryKey: ['clinic-branches-refs', clinicId],
    enabled: !!clinicId,
    queryFn: async () => {
      if (!clinicId) return [];
      const { data, error } = await supabase
        .from('clinic_branches')
        .select('id, branch_name, branch_code')
        .eq('clinic_id', clinicId)
        .eq('is_active', true)
        .is('deleted_at', null);
      if (error) throw error;
      return (data || []) as ClinicBranchRef[];
    },
  });

  // Fetch service areas - moved to ProcedureFormPage

  // Services count removed — replaced with promotions placeholder

  // ─── Mutations (kept for toggle active) ──────────────────────────────────────────────

  const toggleActiveMutation = useMutation({
    mutationFn: async ({ id, is_active }: { id: string; is_active: boolean }) => {
      const { error } = await supabase.from('clinic_procedures').update({ is_active }).eq('id', id).eq('clinic_id', clinicId || '00000000-0000-0000-0000-000000000000');
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['clinic-admin-procedures'] }),
  });

  const handleTabChange = (value: string) => {
    setActiveTopTab(value);
    setSearchParams(value === 'procedures' ? {} : { tab: value }, { replace: true });
  };

  // ─── Header actions ──────────────────────────────────────
  // Primary "+ Add Procedure" lives in the unified page toolbar to avoid duplicate buttons.
  useEffect(() => {
    clearActions();
    return () => clearActions();
  }, [clearActions]);

  // ─── Filtering ──────────────────────────────────────────────
  const filtered = useMemo(() => {
    // Build a set of all descendant IDs for the selected L1 category
    const getDescendantIds = (parentId: string): Set<string> => {
      const ids = new Set<string>([parentId]);
      treatmentCategories.filter((c: any) => c.parent_id === parentId).forEach((c: any) => {
        getDescendantIds(c.id).forEach(id => ids.add(id));
      });
      return ids;
    };
    const filterIds = categoryFilter !== 'all' ? getDescendantIds(categoryFilter) : null;

    return procedures.filter(p => {
      if (!showInactive && !p.is_active) return false;
      if (searchTerm && !p.procedure_name.toLowerCase().includes(searchTerm.toLowerCase())) return false;
      if (filterIds && p.treatment_category_id && !filterIds.has(p.treatment_category_id)) return false;
      if (filterIds && !p.treatment_category_id) return false;
      return true;
    });
  }, [procedures, searchTerm, categoryFilter, showInactive, treatmentCategories]);

  const procPage = useTablePagination(filtered, 12);

  const selectedProcedure = procedures.find(p => p.id === selectedId) || null;

  // ─── Form helpers ──────────────────────────────────────
  const openForm = (proc: ClinicProcedureRow | null) => {
    setEditingProcedure(proc);
    setShowForm(true);
  };

  const getDoctorName = (doctorId: string) => doctors.find(d => d.user_id === doctorId)?.full_name || 'Unknown';

  // ─── RENDER ──────────────────────────────────────────────
  // Treatment categories for the categories tab
  const { tree: categoryTree, categories: allCategories, loading: categoriesLoading, addCategory, updateCategory, deleteCategory, refetch: refetchCategories } = useCategoryHierarchy('treatment_categories');

  const subcategoryCount = useMemo(() => allCategories.filter((c: any) => c.level === 2).length, [allCategories]);
  const hasNoCategories = allCategories.length === 0;

  // Seed aesthetics catalog
  const seedAestheticsCatalog = useCallback(async () => {
    if (!clinic?.id) return;
    const CATALOG = [
      // Facial Treatments
      { cat: 'Facial Treatments', sub: 'Chemical Peels', treatments: [
        { name: 'Glycolic Peel', code: 'GLYCOLIC_PEEL', price: 2500, duration: 45 },
        { name: 'TCA Peel', code: 'TCA_PEEL', price: 4000, duration: 60 },
        { name: 'Salicylic Peel', code: 'SALICYLIC_PEEL', price: 2000, duration: 30 },
      ]},
      { cat: 'Facial Treatments', sub: 'Laser Resurfacing', treatments: [
        { name: 'CO2 Fractional Laser', code: 'CO2_FRAC', price: 8000, duration: 60 },
        { name: 'Erbium Laser', code: 'ERBIUM_LASER', price: 6000, duration: 45 },
      ]},
      { cat: 'Facial Treatments', sub: 'Microneedling', treatments: [
        { name: 'Derma Roller', code: 'DERMA_ROLLER', price: 3000, duration: 45 },
        { name: 'Dermapen', code: 'DERMAPEN', price: 4000, duration: 45 },
      ]},
      { cat: 'Facial Treatments', sub: 'HydraFacial', treatments: [
        { name: 'Classic HydraFacial', code: 'HYDRA_CLASSIC', price: 3500, duration: 60 },
        { name: 'Deluxe HydraFacial', code: 'HYDRA_DELUXE', price: 5000, duration: 75 },
      ]},
      // Injectable Treatments
      { cat: 'Injectable Treatments', sub: 'Botox', treatments: [
        { name: 'Forehead Lines Botox', code: 'BOTOX_FOREHEAD', price: 8000, duration: 30 },
        { name: "Crow's Feet Botox", code: 'BOTOX_CROWS', price: 6000, duration: 20 },
        { name: 'Jawline Slimming', code: 'BOTOX_JAW', price: 12000, duration: 30 },
      ]},
      { cat: 'Injectable Treatments', sub: 'Fillers', treatments: [
        { name: 'Lip Filler', code: 'FILLER_LIP', price: 15000, duration: 45 },
        { name: 'Cheek Filler', code: 'FILLER_CHEEK', price: 18000, duration: 45 },
        { name: 'Under-eye Filler', code: 'FILLER_UNDEREYE', price: 12000, duration: 30 },
      ]},
      { cat: 'Injectable Treatments', sub: 'PRP Therapy', treatments: [
        { name: 'PRP Facial', code: 'PRP_FACIAL', price: 5000, duration: 60 },
        { name: 'Vampire Facial', code: 'VAMPIRE_FACIAL', price: 8000, duration: 75 },
      ]},
      // Body Treatments
      { cat: 'Body Treatments', sub: 'Body Contouring', treatments: [
        { name: 'CoolSculpting', code: 'COOLSCULPT', price: 15000, duration: 60 },
        { name: 'RF Skin Tightening', code: 'RF_TIGHT', price: 5000, duration: 45 },
      ]},
      { cat: 'Body Treatments', sub: 'Laser Hair Removal', treatments: [
        { name: 'Laser - Full Face', code: 'LHR_FACE', price: 3000, duration: 30 },
        { name: 'Laser - Full Body', code: 'LHR_BODY', price: 12000, duration: 90 },
        { name: 'Laser - Underarms', code: 'LHR_UNDERARM', price: 1500, duration: 15 },
      ]},
      // Hair Treatments
      { cat: 'Hair Treatments', sub: 'PRP Hair', treatments: [
        { name: 'PRP Scalp Session', code: 'PRP_SCALP', price: 4000, duration: 45 },
        { name: 'GFC Hair Treatment', code: 'GFC_HAIR', price: 6000, duration: 45 },
      ]},
      { cat: 'Hair Treatments', sub: 'Scalp Treatments', treatments: [
        { name: 'Scalp Micropigmentation', code: 'SCALP_MICRO', price: 10000, duration: 120 },
        { name: 'Mesotherapy', code: 'MESO_HAIR', price: 3500, duration: 30 },
      ]},
      // Skin Consultation
      { cat: 'Skin Consultation', sub: 'Initial Assessment', treatments: [
        { name: 'New Patient Consultation', code: 'CONSULT_NEW', price: 500, duration: 30 },
        { name: 'Skin Analysis Consultation', code: 'CONSULT_SKIN', price: 800, duration: 45 },
      ]},
      { cat: 'Skin Consultation', sub: 'Follow-up', treatments: [
        { name: 'Follow-up Visit', code: 'CONSULT_FOLLOWUP', price: 300, duration: 15 },
        { name: 'Treatment Review', code: 'CONSULT_REVIEW', price: 500, duration: 20 },
      ]},
    ];

    try {
      // Get existing categories
      const { data: existing } = await supabase.from('treatment_categories' as any).select('*').eq('clinic_id', clinic.id);
      const allCats = (existing as any[]) || [];

      for (const group of CATALOG) {
        // Find or create Level 1
        let cat1 = allCats.find((c: any) => c.category_name === group.cat && c.level === 1);
        if (!cat1) {
          const { data: newCat, error } = await supabase.from('treatment_categories' as any).insert({
            category_name: group.cat, category_code: group.cat.toUpperCase().replace(/\s+/g, '_').slice(0, 20),
            parent_id: null, level: 1, clinic_id: clinic.id, display_order: allCats.filter((c: any) => c.level === 1).length,
          } as any).select().single();
          if (error) continue;
          cat1 = newCat; allCats.push(cat1);
        }

        // Find or create Level 2
        let cat2 = allCats.find((c: any) => c.category_name === group.sub && c.level === 2 && c.parent_id === cat1.id);
        if (!cat2) {
          const { data: newSub, error } = await supabase.from('treatment_categories' as any).insert({
            category_name: group.sub, category_code: group.sub.toUpperCase().replace(/\s+/g, '_').slice(0, 20),
            parent_id: cat1.id, level: 2, clinic_id: clinic.id, display_order: allCats.filter((c: any) => c.parent_id === cat1.id).length,
          } as any).select().single();
          if (error) continue;
          cat2 = newSub; allCats.push(cat2);
        }

        // Create procedures under L2 subcategories instead of L3 categories
        for (const t of group.treatments) {
          // Procedures are created via clinic_procedures, not treatment_categories
          // Skip L3 creation — procedures ARE the 3rd level now
        }
      }

      sonnerToast.success('Aesthetics category catalog seeded');
      refetchCategories();
      queryClient.invalidateQueries({ queryKey: ['treatment-categories-flat', clinicId] });
    } catch (err: any) {
      sonnerToast.error(err.message || 'Failed to seed catalog');
    }
  }, [clinic?.id, refetchCategories, queryClient]);

  const activeProcedures = procedures.filter(p => p.is_active).length;

  const summaryStats = [
    { label: 'Active Procedures', value: activeProcedures, icon: ClipboardList, tab: 'procedures' },
    { label: 'Categories', value: treatmentCategories.filter((c: any) => c.level === 1).length, icon: Boxes, tab: 'categories' },
    { label: 'Subcategories', value: subcategoryCount, icon: Package, tab: 'categories' },
  ];

  return (
    <div className="space-y-4 bg-white dark:bg-background -m-4 sm:-m-6 p-4 sm:p-6 min-h-[calc(100vh-4rem)]">
      {/* ─── Inline Full-Page Form ─── */}
      {showForm ? (
        <ProcedureFormPage
          clinicId={clinicId!}
          doctors={doctors}
          treatmentCategories={treatmentCategories}
          editingProcedure={editingProcedure}
          onClose={() => { setShowForm(false); setEditingProcedure(null); }}
          onSaved={(id, saved) => {
            // Keep the form open so staff see the saved state and can reach Advanced.
            if (saved) setEditingProcedure(saved);
            setSelectedId(id);
          }}
        />
      ) : (
      <>
      {/* Compact Inline Metrics Strip */}
      <div className="bg-white dark:bg-card border border-neutral-200 dark:border-border rounded-xl shadow-[0_1px_2px_rgba(0,0,0,0.03)] overflow-hidden">
        <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-neutral-100 dark:divide-border">
          {summaryStats.map((stat) => {
            const isTabActive = activeTopTab === stat.tab;
            return (
              <button
                key={stat.label}
                type="button"
                onClick={() => handleTabChange(stat.tab)}
                className={cn(
                  "flex items-center gap-3 px-4 py-2.5 text-left transition-all duration-150 relative",
                  isTabActive
                    ? "bg-[#FAF8F4]/70 dark:bg-primary/5"
                    : "hover:bg-neutral-50 dark:hover:bg-muted/40"
                )}
              >
                <div className={cn(
                  "rounded-lg p-1.5 shrink-0 transition-colors",
                  isTabActive ? "bg-neutral-950 text-white" : "bg-neutral-100 text-neutral-600 dark:bg-muted dark:text-muted-foreground"
                )}>
                  <stat.icon className="h-4 w-4" />
                </div>
                <div className="flex items-baseline gap-2 min-w-0">
                  <span className="text-lg font-bold tracking-tight text-neutral-950 dark:text-foreground tabular-nums">{stat.value}</span>
                  <span className="text-xs font-medium text-neutral-500 dark:text-muted-foreground truncate">{stat.label}</span>
                </div>
                {isTabActive && (
                  <span className="hidden sm:block absolute bottom-0 left-4 right-4 h-[2px] rounded-full bg-neutral-950 dark:bg-primary" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Top-level Tabs + Unified Action Bar */}
      <Tabs value={activeTopTab} onValueChange={handleTabChange} className="w-full space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <TabsList className="w-full sm:w-auto justify-start flex-wrap h-auto gap-1 bg-neutral-100 dark:bg-muted/60 border border-neutral-200 dark:border-border p-1 rounded-xl">
            <TabsTrigger
              value="procedures"
              className="rounded-lg text-xs font-medium transition-all duration-150 hover:text-neutral-950 data-[state=active]:bg-neutral-950 data-[state=active]:text-white data-[state=active]:font-semibold data-[state=active]:shadow-sm"
            >
              Procedures
            </TabsTrigger>
            <TabsTrigger
              value="categories"
              className="rounded-lg text-xs font-medium transition-all duration-150 hover:text-neutral-950 data-[state=active]:bg-neutral-950 data-[state=active]:text-white data-[state=active]:font-semibold data-[state=active]:shadow-sm"
            >
              Procedure Categories
            </TabsTrigger>
            <TabsTrigger
              value="packages"
              className="rounded-lg text-xs font-medium transition-all duration-150 hover:text-neutral-950 data-[state=active]:bg-neutral-950 data-[state=active]:text-white data-[state=active]:font-semibold data-[state=active]:shadow-sm"
            >
              Packages
            </TabsTrigger>
          </TabsList>

          {activeTopTab === 'procedures' && (
            <div className="flex flex-wrap items-center gap-1.5 w-full sm:w-auto justify-end">
              <div className="flex flex-wrap items-center gap-1 bg-white dark:bg-muted/40 border border-neutral-200 dark:border-border rounded-lg p-0.5">
                <Button variant="ghost" size="sm" className="h-7 px-2.5 text-xs text-neutral-900 hover:bg-neutral-950 hover:text-white transition-all duration-150" onClick={() => setShowBulkUpload(true)}>
                  <FileSpreadsheet className="h-3.5 w-3.5 mr-1" /> Bulk Upload
                </Button>
                <Button variant="ghost" size="sm" className="h-7 px-2.5 text-xs text-neutral-900 hover:bg-neutral-950 hover:text-white transition-all duration-150" onClick={() => setShowBranchMap(true)}>
                  <MapPin className="h-3.5 w-3.5 mr-1" /> Branch Mapping
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 px-2.5 text-xs text-neutral-900 hover:bg-neutral-950 hover:text-white transition-all duration-150"
                  onClick={() => exportServicesWorkbook(filtered as any, allCategories as any, `services-${clinic?.clinic_name?.toLowerCase().replace(/\s+/g, '-') || 'clinic'}`)}
                >
                  <Download className="h-3.5 w-3.5 mr-1" /> Export
                </Button>
                <Button variant="ghost" size="sm" className="h-7 px-2.5 text-xs text-neutral-900 hover:bg-neutral-950 hover:text-white transition-all duration-150" onClick={() => setShowPrintMenu(true)}>
                  <Printer className="h-3.5 w-3.5 mr-1" /> Print Menu
                </Button>
              </div>
              <Button
                size="sm"
                className="h-8 px-3.5 rounded-lg text-xs font-semibold bg-neutral-950 hover:bg-neutral-800 hover:shadow-md hover:-translate-y-[0.5px] active:translate-y-0 transition-all duration-150 text-white shadow-sm"
                onClick={() => openForm(null)}
              >
                <Plus className="h-3.5 w-3.5 mr-1" /> Add Procedure
              </Button>
            </div>
          )}
        </div>

        {/* ═══ TAB: Procedures ═══ */}
        <TabsContent value="procedures" className="mt-0">
          <div className="rounded-2xl border border-neutral-200 dark:border-border bg-white dark:bg-card shadow-[0_2px_10px_rgba(0,0,0,0.03)] overflow-hidden">
            {/* Search & Filters Bar */}
            <div className="flex flex-wrap items-center gap-2.5 px-4 py-3 bg-white dark:bg-muted/20 border-b border-neutral-200 dark:border-border">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-500" />
                <Input
                  placeholder="Search procedures..."
                  value={searchTerm}
                  onChange={e => setSearchTerm(e.target.value)}
                  className="pl-9 h-9 bg-white dark:bg-background border-neutral-200 dark:border-border rounded-lg text-sm"
                />
              </div>
              <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                <SelectTrigger className="w-full sm:w-[180px] h-9 bg-white dark:bg-background border-neutral-200 dark:border-border rounded-lg text-xs font-medium hover:border-neutral-400 transition-colors">
                  <SelectValue placeholder="Category" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Categories</SelectItem>
                  {treatmentCategories.filter((c: any) => c.level === 1).map((c: any) => <SelectItem key={c.id} value={c.id}>{c.category_name}</SelectItem>)}
                </SelectContent>
              </Select>
              <label className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-white dark:bg-background border border-neutral-200 dark:border-border cursor-pointer hover:border-neutral-400 transition-colors">
                <Switch checked={showInactive} onCheckedChange={setShowInactive} />
                <span className="text-xs font-medium text-neutral-700 dark:text-muted-foreground whitespace-nowrap">Show Inactive</span>
              </label>
              <span className="text-xs font-medium text-neutral-500 dark:text-muted-foreground ml-auto tabular-nums">
                {filtered.length} procedure{filtered.length !== 1 ? 's' : ''}
              </span>
            </div>

            {/* Master-Detail Content */}
            <div className="p-4">
              {isLoading ? (
                <div className="flex items-center justify-center py-16">
                  <Loader2 className="h-6 w-6 animate-spin text-neutral-900" />
                </div>
              ) : filtered.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-14 text-center">
                  <ClipboardList className="h-10 w-10 mb-3 text-neutral-400" />
                  <p className="text-sm font-medium text-neutral-500 mb-3">No procedures found</p>
                  <Button
                    size="sm"
                    className="bg-neutral-950 hover:bg-neutral-800 hover:shadow-md transition-all duration-150 text-white"
                    onClick={() => openForm(null)}
                  >
                    <Plus className="h-4 w-4 mr-1.5" /> Add Procedure
                  </Button>
                </div>
              ) : (
                <div className={cn(
                  "grid gap-5 items-start",
                  selectedProcedure ? "lg:grid-cols-12" : "grid-cols-1"
                )}>
                  {/* Procedure Cards Column */}
                  <div className={cn(selectedProcedure ? "lg:col-span-5 space-y-3" : "space-y-4")}>
                    <div className={cn(
                      "grid gap-3",
                      selectedProcedure ? "grid-cols-1 sm:grid-cols-2 lg:grid-cols-1" : "sm:grid-cols-2 lg:grid-cols-3"
                    )}>
                      {procPage.paginatedData.map(proc => {
                        const resolvedCat = treatmentCategories.find((c: any) => c.id === proc.treatment_category_id)?.category_name || proc.procedure_category?.trim() || 'Uncategorized';
                        const doctorLabel = getDoctorName(proc.doctor_id);
                        const isSelected = selectedId === proc.id;
                        return (
                          <div
                            key={proc.id}
                            role="button"
                            tabIndex={0}
                            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSelectedId(isSelected ? null : proc.id); } }}
                            onClick={() => setSelectedId(isSelected ? null : proc.id)}
                            className={cn(
                              "cursor-pointer rounded-xl border p-4 transition-all duration-150 text-left relative",
                              isSelected
                                ? "border-neutral-950 ring-1 ring-neutral-950/20 bg-neutral-50 dark:bg-primary/5 shadow-sm"
                                : "border-neutral-200 dark:border-border bg-white dark:bg-card shadow-[0_1px_3px_rgba(0,0,0,0.03)] hover:border-neutral-400 hover:shadow-[0_4px_12px_rgba(0,0,0,0.06)] hover:-translate-y-[1px]",
                              !proc.is_active && "opacity-60"
                            )}
                          >
                            <div className="flex items-start justify-between gap-2.5">
                              <h3 className="font-semibold text-[14.5px] text-neutral-950 dark:text-foreground leading-snug truncate">
                                {proc.procedure_name}
                              </h3>
                              <span className={cn(
                                "inline-flex items-center gap-1.5 text-[11px] font-medium px-2 py-0.5 rounded-full shrink-0",
                                proc.is_active
                                  ? "bg-[#ECF4EF] text-[#1B4332] dark:bg-emerald-950/60 dark:text-emerald-300"
                                  : "bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300"
                              )}>
                                <span className={cn("w-1.5 h-1.5 rounded-full", proc.is_active ? "bg-[#2D6A4F]" : "bg-rose-500")} />
                                {proc.is_active ? 'Active' : 'Inactive'}
                              </span>
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5 mt-1 text-xs text-neutral-500 dark:text-muted-foreground">
                              <span className="font-medium text-neutral-700 dark:text-foreground/80">{resolvedCat}</span>
                              {doctorLabel && (
                                <>
                                  <span className="text-neutral-300">·</span>
                                  <span>{doctorLabel}</span>
                                </>
                              )}
                            </div>

                            <div className="flex items-center justify-between gap-2 pt-3 mt-3 border-t border-neutral-100 dark:border-border/50 text-xs">
                              <div className="flex items-center gap-2 text-neutral-600 dark:text-muted-foreground">
                                <span className="inline-flex items-center gap-1.5 tabular-nums font-medium">
                                  <Clock className="h-3.5 w-3.5 text-neutral-400" />{proc.duration_minutes} min
                                </span>
                                {proc.requires_scan && (
                                  <Badge variant="outline" className="text-[10px] px-1.5 py-0 border-neutral-300 text-neutral-700">
                                    <ScanLine className="h-3 w-3 mr-1" />Scan
                                  </Badge>
                                )}
                              </div>
                              <span className="font-bold text-[14px] text-neutral-950 dark:text-primary tabular-nums">
                                {proc.base_price > 0 ? `₹${proc.base_price.toLocaleString()}` : '—'}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                    <DataPagination
                      currentPage={procPage.currentPage}
                      totalItems={procPage.totalItems}
                      pageSize={procPage.pageSize}
                      onPageChange={procPage.setCurrentPage}
                      onPageSizeChange={procPage.setPageSize}
                    />
                  </div>

                  {/* Selected Procedure Detail Column */}
                  {selectedProcedure && (
                    <div className="lg:col-span-7 rounded-xl border border-neutral-200 dark:border-border bg-white dark:bg-card overflow-hidden lg:sticky lg:top-4">
                      <TreatmentDetailPanel
                        procedure={selectedProcedure}
                        clinicId={clinicId!}
                        doctorName={getDoctorName(selectedProcedure.doctor_id)}
                        categoryName={treatmentCategories.find((c: any) => c.id === selectedProcedure.treatment_category_id)?.category_name || selectedProcedure.procedure_category?.trim() || 'Uncategorized'}
                        onEdit={() => openForm(selectedProcedure)}
                        onToggleActive={() => toggleActiveMutation.mutate({ id: selectedProcedure.id, is_active: !selectedProcedure.is_active })}
                      />
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </TabsContent>


        {/* ═══ TAB: Treatment Categories ═══ */}
        <TabsContent value="categories" className="mt-0 space-y-4">
          <DuplicateCategoryCleanup
            categories={allCategories}
            clinicId={clinicId}
            onCleaned={refetchCategories}
          />
          <CategoryTreeManager
            title="Treatment & Service Categories"
            description="Manage the 2-level hierarchy: Category → Subcategory. Procedures/Services are the 3rd level."
            tree={categoryTree}
            loading={categoriesLoading}
            onAdd={addCategory}
            onUpdate={updateCategory}
            onDelete={deleteCategory}
            levelLabels={['Category', 'Subcategory']}
            showSeedButton={hasNoCategories}
            onSeedCatalog={seedAestheticsCatalog}
            tableName="treatment_categories"
            masterTableName="treatment_categories"
          />
        </TabsContent>

        {/* ═══ TAB: Packages ═══ */}
        <TabsContent value="packages" className="mt-0">
          <PackagesTabContent />
        </TabsContent>

      </Tabs>
      </>
      )}

      {clinicId && <ServiceBranchMappingDialog open={showBranchMap} onClose={() => setShowBranchMap(false)} clinicId={clinicId} onDone={() => queryClient.invalidateQueries({ queryKey: ['procedure-branch-availability'] })} />}
      {/* Bulk Upload Dialog */}
      {clinicId && (
        <BulkUploadDialog
          open={showBulkUpload}
          onClose={() => setShowBulkUpload(false)}
          entityType="procedure"
          clinicId={clinicId}
          branchId={selectedBranchId || null}
          onComplete={() => {
            queryClient.invalidateQueries({ queryKey: ['clinic-admin-procedures'] });
            queryClient.invalidateQueries({ queryKey: ['treatment-categories-flat', clinicId] });
          }}
          enableSmartCategoryMapping
          categoryTableName="treatment_categories"
          categoryColumns={{ category: 'Category', subcategory: 'Subcategory' }}
          templateColumns={[
            { templateColumn: 'Procedure Name', required: true, description: 'Name of the procedure' },
            { templateColumn: 'Category', required: true, description: 'Parent treatment category e.g. Skin, Hair, Body' },
            { templateColumn: 'Subcategory', required: false, description: 'Child category e.g. Fractional CO2' },
            { templateColumn: 'Duration (minutes)', required: true, description: 'Duration in minutes' },
            { templateColumn: 'Base Price', required: false, description: 'Price in INR' },
            { templateColumn: 'Discount Type', required: false, description: '"percentage" or "amount"' },
            { templateColumn: 'Discount Value', required: false, description: 'e.g. 10' },
            { templateColumn: 'Tax Type', required: false, description: 'e.g. GST_18, GST_12' },
            { templateColumn: 'Description', required: false },
            { templateColumn: 'Sessions Required', required: false, description: 'e.g. 1, 3, 6' },
            { templateColumn: 'Machine Used', required: false, description: 'e.g. CO2 Laser' },
            { templateColumn: 'Before/After Required', required: false, description: '"yes" or "no"' },
            { templateColumn: 'Analysis Type', required: false, description: 'skin_facial, hair, targeted_skin, body, none' },
            { templateColumn: 'Contraindications', required: false, description: 'Semicolon-separated list' },
            { templateColumn: 'Requires Scan', required: false, description: 'Yes or No' },
            { templateColumn: 'Patient Instructions', required: false },
            BRANCH_TEMPLATE_COLUMN,
          ]}
          validateRow={(row, idx) => {
            if (!row['Procedure Name']?.trim()) return { row: idx, status: 'error', message: 'Name required', data: row };
            if (!row['Category']?.trim()) return { row: idx, status: 'error', message: 'Category required', data: row };
            const dur = parseInt(row['Duration (minutes)']);
            if (!dur || dur < 5) return { row: idx, status: 'error', message: 'Duration must be ≥ 5 min', data: row };
            const branchRes = resolveProcedureBranches(row['Branches'], clinicBranches);
            if (branchRes.unknownTokens.length > 0) {
              return { row: idx, status: 'error', message: `Unknown branch(es): ${branchRes.unknownTokens.join(', ')}`, data: row };
            }
            const dt = row['Discount Type']?.toString().trim().toLowerCase();
            if (dt && dt !== 'percentage' && dt !== 'amount') return { row: idx, status: 'warning', message: 'Discount Type should be "percentage" or "amount"', data: row };
            return { row: idx, status: 'valid', data: row };
          }}
          checkDuplicates={async (rows) => {
            const doctorIds = doctors.map(d => d.user_id);
            if (doctorIds.length === 0) return [];
            const { data: existing } = await supabase
              .from('clinic_procedures')
              .select('id, procedure_name')
              .eq('clinic_id', clinicId)
              .eq('is_active', true);
            if (!existing || existing.length === 0) return [];
            const duplicates: import('@/components/bulk-upload/BulkUploadDialog').DuplicateMatch[] = [];
            for (const row of rows) {
              const name = row['Procedure Name']?.toString().trim().toLowerCase();
              if (!name) continue;
              const match = existing.find((e: any) => e.procedure_name.toLowerCase() === name);
              if (match) {
                duplicates.push({ extractedValue: row['Procedure Name']?.toString().trim(), matchedId: match.id, matchedName: match.procedure_name, matchScore: 100, matchField: 'procedure_name' });
              }
            }
            return duplicates;
          }}
          importData={async (rows) => {
            let success = 0, failed = 0;
            const defaultDoctor = doctors[0]?.user_id;
            if (!defaultDoctor) throw new Error('No doctor found for this clinic.');

            const { data: existingCats } = await supabase
              .from('treatment_categories')
              .select('*')
              .or(`clinic_id.eq.${clinicId},clinic_id.is.null`)
              .eq('is_active', true);
            const catCache = [...(existingCats || [])];

            const resolveCategory = async (catName: string, subName: string | null): Promise<string | null> => {
              const catLower = catName.toLowerCase().trim();
              let parent = catCache.find(c => c.category_name.toLowerCase() === catLower && !c.parent_id);
              if (!parent) {
                const code = catLower.replace(/\s+/g, '_').toUpperCase().slice(0, 20);
                const { data } = await supabase.from('treatment_categories').insert({ clinic_id: clinicId, category_name: catName.trim(), category_code: code, parent_id: null, level: 0, display_order: catCache.filter(c => !c.parent_id).length }).select().single();
                if (!data) return null;
                parent = data;
                catCache.push(data);
              }
              if (!subName?.trim()) return parent.id;
              const subLower = subName.toLowerCase().trim();
              let sub = catCache.find(c => c.category_name.toLowerCase() === subLower && c.parent_id === parent!.id);
              if (!sub) {
                const code = subLower.replace(/\s+/g, '_').toUpperCase().slice(0, 20);
                const { data } = await supabase.from('treatment_categories').insert({ clinic_id: clinicId, category_name: subName.trim(), category_code: code, parent_id: parent.id, level: 1, display_order: catCache.filter(c => c.parent_id === parent!.id).length }).select().single();
                if (!data) return parent.id;
                sub = data;
                catCache.push(data);
              }
              return sub.id;
            };

            for (const row of rows) {
              try {
                const categoryName = row['Category']?.trim();
                const subcategoryName = row['Subcategory']?.trim() || null;
                const treatmentCategoryId = row.__category_id
                  || row.__subcategory_id
                  || (categoryName ? await resolveCategory(categoryName, subcategoryName) : null);
                const discountType = row['Discount Type']?.toString().trim().toLowerCase() || null;
                const discountValue = parseFloat(row['Discount Value']) || 0;
                const branchRes = resolveProcedureBranches(row['Branches'], clinicBranches);

                const { data: proc } = await supabase.from('clinic_procedures').insert({
                  clinic_id: clinicId,
                  procedure_name: row['Procedure Name'].trim(),
                  procedure_category: categoryName || 'Other',
                  treatment_category_id: treatmentCategoryId,
                  duration_minutes: parseInt(row['Duration (minutes)']) || 30,
                  base_price: parseFloat(row['Base Price']) || 0,
                  discount_type: discountType && ['percentage', 'amount'].includes(discountType) ? discountType : null,
                  discount_value: discountValue,
                  tax_type: row['Tax Type']?.toString().trim() || null,
                  procedure_description: row['Description'] || null,
                  requires_scan: row['Requires Scan']?.toLowerCase() === 'yes',
                  patient_instructions: row['Patient Instructions'] || null,
                  sessions_required: parseInt(row['Sessions Required']) || 1,
                  machine_used: row['Machine Used']?.trim() || null,
                  before_after_required: row['Before/After Required']?.toLowerCase() === 'yes',
                  analysis_type: row['Analysis Type']?.trim() || null,
                  contraindications: row['Contraindications']?.trim() ? row['Contraindications'].split(';').map((s: string) => s.trim()).filter(Boolean) : [],
                  doctor_id: defaultDoctor,
                  branch_availability_mode: branchRes.mode,
                  is_active: true,
                }).select('id').single();

                if (proc?.id) {
                  await supabase.from('procedure_doctor_assignments').insert({
                    procedure_id: proc.id,
                    doctor_id: defaultDoctor,
                    is_primary: true,
                  });
                  await applyProcedureBranchAvailability(supabase, clinicId, proc.id, branchRes.mode, branchRes.branchIds);
                }
                success++;
              } catch { failed++; }
            }
            return { success, failed };
          }}
        />
      )}

      <PrintServiceMenuDialog
        open={showPrintMenu}
        onOpenChange={setShowPrintMenu}
        procedures={filtered as any}
        categories={allCategories as any}
        clinicName={clinic?.clinic_name}
      />
    </div>
  );
}

// ═══════════════════════════════════════════════════════════
// DETAIL PANEL with Tabs
// ═══════════════════════════════════════════════════════════
function TreatmentDetailPanel({
  procedure, clinicId, doctorName, categoryName, onEdit, onToggleActive,
}: {
  procedure: ClinicProcedureRow;
  clinicId: string;
  doctorName: string;
  categoryName: string;
  onEdit: () => void;
  onToggleActive: () => void;
}) {
  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-4 bg-white dark:bg-muted/20 border-b border-neutral-200 dark:border-border">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h2 className="text-base font-bold text-neutral-950 dark:text-foreground truncate">{procedure.procedure_name}</h2>
            <span className={cn(
              "text-[10px] font-semibold px-2 py-0.5 rounded-full shrink-0",
              procedure.is_active
                ? "bg-[#E8F0EC] text-[#1B4332] dark:bg-emerald-950/60 dark:text-emerald-300"
                : "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300"
            )}>
              {procedure.is_active ? 'Active' : 'Inactive'}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2 mt-1 text-xs text-neutral-500 dark:text-muted-foreground">
            <span className="font-medium text-neutral-700 dark:text-foreground/80">{categoryName}</span>
            {doctorName && (
              <>
                <span>·</span>
                <span>{doctorName}</span>
              </>
            )}
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5 shrink-0">
          <Button variant="outline" size="sm" className="h-8 text-xs border-neutral-300 bg-white text-neutral-900 hover:bg-neutral-950 hover:text-white hover:border-neutral-950 hover:shadow-sm transition-all duration-150" onClick={onToggleActive}>
            {procedure.is_active ? <><EyeOff className="h-3.5 w-3.5 mr-1" />Deactivate</> : <><Eye className="h-3.5 w-3.5 mr-1" />Activate</>}
          </Button>
          <Button variant="outline" size="sm" className="h-8 text-xs border-neutral-300 bg-white text-neutral-900 hover:bg-neutral-950 hover:text-white hover:border-neutral-950 hover:shadow-sm transition-all duration-150" asChild>
            <Link to={`/clinic-admin/treatments/${procedure.id}/360`}><Orbit className="h-3.5 w-3.5 mr-1" /> 360° view</Link>
          </Button>
          <Button size="sm" className="h-8 text-xs bg-neutral-950 hover:bg-neutral-800 hover:shadow-md hover:-translate-y-[0.5px] active:translate-y-0 transition-all duration-150 text-white" onClick={onEdit}>
            <Edit className="h-3.5 w-3.5 mr-1" /> Edit
          </Button>
        </div>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="details" className="flex-1 flex flex-col overflow-hidden">
        <div className="px-4 pt-3 pb-1 border-b border-neutral-100 dark:border-border/50 overflow-x-auto no-scrollbar">
          <TabsList className="w-max lg:w-full lg:flex-wrap justify-start h-auto gap-1 bg-neutral-100 dark:bg-muted/50 p-1 rounded-lg">
            <TabsTrigger value="details" className="text-xs rounded-md transition-all duration-150 hover:text-neutral-950 data-[state=active]:bg-neutral-950 data-[state=active]:text-white">Details</TabsTrigger>
            <TabsTrigger value="pricing" className="text-xs rounded-md transition-all duration-150 hover:text-neutral-950 data-[state=active]:bg-neutral-950 data-[state=active]:text-white">Pricing</TabsTrigger>
            <TabsTrigger value="services" className="text-xs rounded-md transition-all duration-150 hover:text-neutral-950 data-[state=active]:bg-neutral-950 data-[state=active]:text-white">Services</TabsTrigger>
            <TabsTrigger value="consumables" className="text-xs rounded-md transition-all duration-150 hover:text-neutral-950 data-[state=active]:bg-neutral-950 data-[state=active]:text-white">Consumables</TabsTrigger>
            <TabsTrigger value="resources" className="text-xs rounded-md transition-all duration-150 hover:text-neutral-950 data-[state=active]:bg-neutral-950 data-[state=active]:text-white">Resources</TabsTrigger>
            <TabsTrigger value="rx-templates" className="text-xs rounded-md transition-all duration-150 hover:text-neutral-950 data-[state=active]:bg-neutral-950 data-[state=active]:text-white">Rx Templates</TabsTrigger>
            <TabsTrigger value="consent" className="text-xs rounded-md transition-all duration-150 hover:text-neutral-950 data-[state=active]:bg-neutral-950 data-[state=active]:text-white">Consent Forms</TabsTrigger>
            <TabsTrigger value="pre-visit" className="text-xs rounded-md transition-all duration-150 hover:text-neutral-950 data-[state=active]:bg-neutral-950 data-[state=active]:text-white">Pre-Visit Forms</TabsTrigger>
            <TabsTrigger value="postcare" className="text-xs rounded-md transition-all duration-150 hover:text-neutral-950 data-[state=active]:bg-neutral-950 data-[state=active]:text-white">Pre & Post Care</TabsTrigger>
            <TabsTrigger value="workflow" className="text-xs rounded-md transition-all duration-150 hover:text-neutral-950 data-[state=active]:bg-neutral-950 data-[state=active]:text-white">Workflow</TabsTrigger>
          </TabsList>
        </div>

        <ScrollArea className="flex-1 min-h-0 p-4">
          <TabsContent value="details" className="mt-0">
            <DetailsTab procedure={procedure} />
          </TabsContent>
          <TabsContent value="pricing" className="mt-0">
            <PricingTab procedure={procedure} clinicId={clinicId} />
          </TabsContent>
          <TabsContent value="services" className="mt-0">
            <ServicesTab procedure={procedure} />
          </TabsContent>
          <TabsContent value="consumables" className="mt-0">
            <ConsumablesTab procedure={procedure} />
          </TabsContent>
          <TabsContent value="resources" className="mt-0">
            <ResourcesTab procedure={procedure} clinicId={clinicId} />
          </TabsContent>
          <TabsContent value="rx-templates" className="mt-0">
            <RxTemplatesTab procedure={procedure} clinicId={clinicId} />
          </TabsContent>
          <TabsContent value="consent" className="mt-0">
            <ConsentFormsTab procedure={procedure} clinicId={clinicId} />
          </TabsContent>
          <TabsContent value="pre-visit" className="mt-0">
            <PreVisitFormsTab procedure={procedure} clinicId={clinicId} />
          </TabsContent>
          <TabsContent value="postcare" className="mt-0">
            <PostCareTab procedure={procedure} clinicId={clinicId} />
          </TabsContent>
          <TabsContent value="workflow" className="mt-0">
            <WorkflowTab procedure={procedure} />
          </TabsContent>
        </ScrollArea>
      </Tabs>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════
// TAB: Details
// ═══════════════════════════════════════════════════════════
function DetailsTab({ procedure }: { procedure: ClinicProcedureRow }) {
  const { data: scanTypes = [] } = useLookupValues('scan_type');
  const renderList = (items: any[], label: string) => {
    const strings = (items || []).map((p: any) => typeof p === 'string' ? p : p?.text || '').filter(Boolean);
    if (strings.length === 0) return null;
    return (
      <div>
        <Label className="text-xs font-medium text-muted-foreground">{label}</Label>
        <ul className="mt-1 space-y-1">
          {strings.map((s: string, i: number) => (
            <li key={i} className="text-sm flex items-start gap-2">
              <span className="text-muted-foreground mt-0.5">•</span>{s}
            </li>
          ))}
        </ul>
      </div>
    );
  };

  return (
    <div className="space-y-4 bg-white dark:bg-background -m-4 sm:-m-6 p-4 sm:p-6 min-h-[calc(100vh-4rem)]">
      <div className="grid grid-cols-2 gap-4">
        <InfoField label="Duration" value={`${procedure.duration_minutes} minutes`} />
        <InfoField label="Base Price" value={`₹${procedure.base_price}`} />
        <InfoField label="Scan Required" value={procedure.requires_scan ? (scanTypes.find(s => s.value_code === procedure.scan_type)?.value_label || 'Yes') : 'No'} />
        <InfoField label="Status" value={procedure.is_active ? 'Active' : 'Inactive'} />
      </div>

      {procedure.procedure_description && (
        <div>
          <Label className="text-xs font-medium text-muted-foreground">Description</Label>
          <p className="text-sm mt-1">{procedure.procedure_description}</p>
        </div>
      )}

      {procedure.patient_instructions && (
        <div>
          <Label className="text-xs font-medium text-muted-foreground">Patient Instructions</Label>
          <p className="text-sm mt-1 whitespace-pre-wrap">{procedure.patient_instructions}</p>
        </div>
      )}

      {renderList(procedure.precautions, 'Precautions')}
      {renderList(procedure.pre_procedure_instructions, 'Pre-Procedure Instructions')}
      {renderList(procedure.post_procedure_instructions, 'Post-Procedure Instructions')}
    </div>
  );
}

function InfoField({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <Label className="text-xs font-medium text-muted-foreground">{label}</Label>
      <p className="text-sm font-medium mt-0.5">{value}</p>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════
// TAB: Pricing
// ═══════════════════════════════════════════════════════════
function PricingTab({ procedure, clinicId }: { procedure: ClinicProcedureRow; clinicId: string }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { data: tierTypes = [] } = useLookupValues('tier_type');
  const [adding, setAdding] = useState(false);
  const [newTier, setNewTier] = useState({ tier_type: 'member', tier_name: '', price: procedure.base_price ? String(procedure.base_price) : '', discount_percent: '' });

  // Branch overrides state
  const [editingBranchId, setEditingBranchId] = useState<string | null>(null);
  const [branchOverridePrice, setBranchOverridePrice] = useState('');
  const [branchOverrideReason, setBranchOverrideReason] = useState('');

  const { data: tiers = [], isLoading } = useQuery({
    queryKey: ['pricing-tiers', procedure.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('pricing_tiers' as any)
        .select('*')
        .eq('clinic_id', clinicId)
        .eq('ref_type', 'procedure')
        .eq('ref_id', procedure.id);
      if (error) throw error;
      return data || [];
    },
  });

  // Fetch branches
  const { data: branches = [] } = useQuery({
    queryKey: ['clinic-branches', clinicId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('clinic_branches')
        .select('id, branch_name, branch_code')
        .eq('clinic_id', clinicId)
        .eq('is_active', true)
        .order('branch_name');
      if (error) throw error;
      return data || [];
    },
  });

  // Fetch branch price overrides
  const { data: branchOverrides = [] } = useQuery({
    queryKey: ['branch-overrides', procedure.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('branch_price_overrides')
        .select('*')
        .eq('procedure_id', procedure.id)
        .eq('clinic_id', clinicId)
        .eq('is_active', true);
      if (error) throw error;
      return data || [];
    },
  });

  // Fetch clinic settings for tax display
  const { data: clinicSettings } = useQuery({
    queryKey: ['clinic-settings-tax', clinicId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('clinic_settings' as any)
        .select('setting_key, setting_value')
        .eq('clinic_id', clinicId)
        .in('setting_key', ['procedure_tax_rate', 'product_tax_rate', 'consultation_tax_rate']);
      if (error) throw error;
      const map: Record<string, string> = {};
      ((data as any[]) || []).forEach((s: any) => { map[s.setting_key] = s.setting_value; });
      return map;
    },
  });

  const taxType = (procedure as any).tax_type || 'none';
  const taxRate = clinicSettings ? (() => {
    if (taxType === 'procedure') return clinicSettings['procedure_tax_rate'];
    if (taxType === 'product') return clinicSettings['product_tax_rate'];
    if (taxType === 'consultation') return clinicSettings['consultation_tax_rate'];
    return null;
  })() : null;

  const addTierMutation = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from('pricing_tiers' as any).insert({
        clinic_id: clinicId,
        ref_type: 'procedure',
        ref_id: procedure.id,
        tier_type: newTier.tier_type,
        tier_name: newTier.tier_name || newTier.tier_type,
        price: newTier.price ? parseFloat(newTier.price) : null,
        discount_percent: newTier.discount_percent ? parseFloat(newTier.discount_percent) : null,
        is_active: true,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['pricing-tiers', procedure.id] });
      toast({ title: 'Pricing tier added' });
      setAdding(false);
      setNewTier({ tier_type: 'member', tier_name: '', price: procedure.base_price ? String(procedure.base_price) : '', discount_percent: '' });
    },
    onError: (e: any) => toast({ title: 'Error', description: e.message, variant: 'destructive' }),
  });

  const deleteTierMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('pricing_tiers' as any).delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['pricing-tiers', procedure.id] });
      toast({ title: 'Tier removed' });
    },
  });

  // Branch override mutations
  const upsertOverrideMutation = useMutation({
    mutationFn: async ({ branchId, price, reason }: { branchId: string; price: number; reason: string }) => {
      const existing = branchOverrides.find((o: any) => o.branch_id === branchId);
      if (existing) {
        const { error } = await supabase
          .from('branch_price_overrides')
          .update({ override_price: price, override_reason: reason || null, updated_at: new Date().toISOString() })
          .eq('id', existing.id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('branch_price_overrides')
          .insert({
            clinic_id: clinicId,
            branch_id: branchId,
            procedure_id: procedure.id,
            override_price: price,
            override_reason: reason || null,
            is_active: true,
          });
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['branch-overrides', procedure.id] });
      toast({ title: 'Branch price saved' });
      setEditingBranchId(null);
      setBranchOverridePrice('');
      setBranchOverrideReason('');
    },
    onError: (e: any) => toast({ title: 'Error', description: e.message, variant: 'destructive' }),
  });

  const deleteOverrideMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('branch_price_overrides')
        .delete()
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['branch-overrides', procedure.id] });
      toast({ title: 'Branch override removed' });
    },
  });

  const startEditBranch = (branchId: string) => {
    const existing = branchOverrides.find((o: any) => o.branch_id === branchId);
    setEditingBranchId(branchId);
    setBranchOverridePrice(existing ? String(existing.override_price) : '');
    setBranchOverrideReason(existing ? (existing.override_reason || '') : '');
  };

  return (
    <div className="space-y-4">
      {/* Base price with tax info */}
      <Card>
        <CardContent className="p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium">Base Price</p>
              <p className="text-xs text-muted-foreground">Default price for this procedure</p>
            </div>
            <div className="text-right">
              <p className="text-lg font-semibold">₹{procedure.base_price}</p>
              {taxType !== 'none' && taxRate && (
                <p className="text-xs text-muted-foreground">+ GST {taxRate}% ({taxType})</p>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Pricing tiers */}
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold">Pricing Tiers</h3>
        <Button size="sm" variant="outline" onClick={() => setAdding(true)}>
          <Plus className="h-3.5 w-3.5 mr-1" /> Add Tier
        </Button>
      </div>

      {isLoading ? (
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground mx-auto" />
      ) : tiers.length === 0 && !adding ? (
        <p className="text-sm text-muted-foreground text-center py-4">No pricing tiers configured</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Type</TableHead>
              <TableHead>Name</TableHead>
              <TableHead>Price</TableHead>
              <TableHead>Discount</TableHead>
              <TableHead className="w-10"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {(tiers as any[]).map((tier: any) => (
              <TableRow key={tier.id}>
                <TableCell><Badge variant="outline" className="text-xs">{tier.tier_type}</Badge></TableCell>
                <TableCell className="text-sm">{tier.tier_name}</TableCell>
                <TableCell className="text-sm">{tier.price != null ? `₹${tier.price}` : '-'}</TableCell>
                <TableCell className="text-sm">{tier.discount_percent != null ? `${tier.discount_percent}%` : '-'}</TableCell>
                <TableCell>
                  <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => deleteTierMutation.mutate(tier.id)}>
                    <Trash2 className="h-3.5 w-3.5 text-destructive" />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
            {adding && (
              <TableRow>
                <TableCell>
                  <Select value={newTier.tier_type} onValueChange={v => setNewTier({ ...newTier, tier_type: v })}>
                    <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {tierTypes.filter(t => t.value_code !== 'base').map(t => <SelectItem key={t.value_code} value={t.value_code}>{t.value_label}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </TableCell>
                <TableCell>
                  <Input className="h-8 text-xs" placeholder="Tier name" value={newTier.tier_name} onChange={e => setNewTier({ ...newTier, tier_name: e.target.value })} />
                </TableCell>
                <TableCell>
                  <Input className="h-8 text-xs" type="number" placeholder="Price" value={newTier.price} onChange={e => setNewTier({ ...newTier, price: e.target.value })} />
                </TableCell>
                <TableCell>
                  <Input className="h-8 text-xs" type="number" placeholder="%" value={newTier.discount_percent} onChange={e => setNewTier({ ...newTier, discount_percent: e.target.value })} />
                </TableCell>
                <TableCell>
                  <div className="flex gap-1">
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => addTierMutation.mutate()} disabled={addTierMutation.isPending}>
                      <Plus className="h-3.5 w-3.5 text-primary" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setAdding(false)}>
                      <X className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      )}

      {/* Branch-Wise Pricing */}
      {branches.length > 0 && (
        <>
          <Separator />
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <MapPin className="h-4 w-4 text-muted-foreground" />
              <h3 className="text-sm font-semibold">Branch-Wise Pricing</h3>
            </div>
            <p className="text-xs text-muted-foreground">Override base price per branch</p>
          </div>

          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Branch</TableHead>
                <TableHead>Price</TableHead>
                <TableHead>Reason</TableHead>
                <TableHead className="w-24">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {branches.map((branch: any) => {
                const override = branchOverrides.find((o: any) => o.branch_id === branch.id);
                const isEditing = editingBranchId === branch.id;

                if (isEditing) {
                  return (
                    <TableRow key={branch.id}>
                      <TableCell className="text-sm font-medium">{branch.branch_name}</TableCell>
                      <TableCell>
                        <Input
                          className="h-8 text-xs w-28"
                          type="number"
                          placeholder="Override price"
                          value={branchOverridePrice}
                          onChange={e => setBranchOverridePrice(e.target.value)}
                        />
                      </TableCell>
                      <TableCell>
                        <Input
                          className="h-8 text-xs"
                          placeholder="Reason (optional)"
                          value={branchOverrideReason}
                          onChange={e => setBranchOverrideReason(e.target.value)}
                        />
                      </TableCell>
                      <TableCell>
                        <div className="flex gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7"
                            disabled={!branchOverridePrice || upsertOverrideMutation.isPending}
                            onClick={() => upsertOverrideMutation.mutate({
                              branchId: branch.id,
                              price: parseFloat(branchOverridePrice),
                              reason: branchOverrideReason,
                            })}
                          >
                            <Save className="h-3.5 w-3.5 text-primary" />
                          </Button>
                          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setEditingBranchId(null)}>
                            <X className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                }

                return (
                  <TableRow key={branch.id}>
                    <TableCell className="text-sm font-medium">{branch.branch_name}</TableCell>
                    <TableCell className="text-sm">
                      {override ? (
                        <span className="font-semibold">₹{override.override_price}</span>
                      ) : (
                        <span className="text-muted-foreground italic">Base (₹{procedure.base_price})</span>
                      )}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">{override?.override_reason || '-'}</TableCell>
                    <TableCell>
                      <div className="flex gap-1">
                        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => startEditBranch(branch.id)}>
                          <Edit className="h-3.5 w-3.5" />
                        </Button>
                        {override && (
                          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => deleteOverrideMutation.mutate(override.id)}>
                            <Trash2 className="h-3.5 w-3.5 text-destructive" />
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════
// TAB: Services
// ═══════════════════════════════════════════════════════════
function ServicesTab({ procedure }: { procedure: ClinicProcedureRow }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [adding, setAdding] = useState(false);
  const [newService, setNewService] = useState({ service_name: '', service_price: '' });

  const { data: services = [], isLoading } = useQuery({
    queryKey: ['procedure-services', procedure.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('procedure_services')
        .select('id, service_name, service_price, default_price, duration_minutes')
        .eq('procedure_id', procedure.id);
      if (error) throw error;
      return data || [];
    },
  });

  const addMutation = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from('procedure_services').insert({
        procedure_id: procedure.id,
        clinic_id: (procedure as any).clinic_id,
        service_name: newService.service_name,
        service_price: newService.service_price ? parseFloat(newService.service_price) : 0,
        default_price: newService.service_price ? parseFloat(newService.service_price) : 0,
      } as any);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['procedure-services', procedure.id] });
      toast({ title: 'Service added' });
      setAdding(false);
      setNewService({ service_name: '', service_price: '' });
    },
    onError: (e: any) => toast({ title: 'Error', description: e.message, variant: 'destructive' }),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('procedure_services').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['procedure-services', procedure.id] });
      toast({ title: 'Service removed' });
    },
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold">Sub-Services</h3>
        <Button size="sm" variant="outline" onClick={() => setAdding(true)}>
          <Plus className="h-3.5 w-3.5 mr-1" /> Add Service
        </Button>
      </div>

      {isLoading ? (
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground mx-auto" />
      ) : services.length === 0 && !adding ? (
        <p className="text-sm text-muted-foreground text-center py-4">No sub-services configured</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Service Name</TableHead>
              <TableHead>Price</TableHead>
              <TableHead className="w-10"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {services.map((svc: any) => (
              <TableRow key={svc.id}>
                <TableCell className="text-sm">{svc.service_name}</TableCell>
                <TableCell className="text-sm">₹{svc.service_price || svc.default_price || 0}</TableCell>
                <TableCell>
                  <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => deleteMutation.mutate(svc.id)}>
                    <Trash2 className="h-3.5 w-3.5 text-destructive" />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
            {adding && (
              <TableRow>
                <TableCell>
                  <Input className="h-8 text-xs" placeholder="Service name" value={newService.service_name} onChange={e => setNewService({ ...newService, service_name: e.target.value })} />
                </TableCell>
                <TableCell>
                  <Input className="h-8 text-xs" type="number" placeholder="Price" value={newService.service_price} onChange={e => setNewService({ ...newService, service_price: e.target.value })} />
                </TableCell>
                <TableCell>
                  <div className="flex gap-1">
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => addMutation.mutate()} disabled={!newService.service_name}>
                      <Plus className="h-3.5 w-3.5 text-primary" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setAdding(false)}>
                      <X className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════
// TAB: Consumables
// ═══════════════════════════════════════════════════════════
function ConsumablesTab({ procedure }: { procedure: ClinicProcedureRow }) {
  const { clinicId } = useClinicAdminAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [adding, setAdding] = useState(false);
  const [newItemId, setNewItemId] = useState('');
  const [newQty, setNewQty] = useState('1');
  const [editingMapping, setEditingMapping] = useState<EditableConsumableMapping | null>(null);

  const { data: mappings = [], isLoading } = useQuery({
    queryKey: ['procedure-consumables', procedure.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('procedure_consumables_map')
        .select(`id, procedure_id, inventory_item_id, default_quantity, is_required, notes, inventory_items (id, item_name, unit_of_measure)`)
        .eq('procedure_id', procedure.id);
      if (error) throw error;
      return data || [];
    },
  });

  const { data: inventoryItems = [] } = useQuery({
    queryKey: ['inventory-items-list', clinicId],
    queryFn: async () => {
      if (!clinicId) return [];
      const { data, error } = await supabase
        .from('inventory_items')
        .select('id, item_name, unit_of_measure')
        .eq('clinic_id', clinicId)
        .eq('is_active', true)
        .order('item_name');
      if (error) throw error;
      return data || [];
    },
    enabled: adding,
  });

  const addMutation = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from('procedure_consumables_map').insert({
        procedure_id: procedure.id,
        inventory_item_id: newItemId,
        default_quantity: parseFloat(newQty) || 1,
        is_required: true,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['procedure-consumables', procedure.id] });
      toast({ title: 'Consumable mapped' });
      setAdding(false);
      setNewItemId('');
      setNewQty('1');
    },
    onError: (e: any) => toast({ title: 'Error', description: e.message, variant: 'destructive' }),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('procedure_consumables_map').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['procedure-consumables', procedure.id] });
      toast({ title: 'Consumable removed' });
    },
  });

  const usedIds = mappings.map((m: any) => m.inventory_item_id);
  const availableItems = inventoryItems.filter((i: any) => !usedIds.includes(i.id));

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold">Consumable Mapping</h3>
        <Button size="sm" variant="outline" onClick={() => setAdding(true)}>
          <Plus className="h-3.5 w-3.5 mr-1" /> Add Consumable
        </Button>
      </div>

      {isLoading ? (
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground mx-auto" />
      ) : mappings.length === 0 && !adding ? (
        <p className="text-sm text-muted-foreground text-center py-4">No consumables mapped</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Item</TableHead>
              <TableHead>Quantity</TableHead>
              <TableHead>Unit</TableHead>
              <TableHead>Required</TableHead>
              <TableHead className="w-10"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {mappings.map((m: any) => (
              <TableRow key={m.id}>
                <TableCell className="text-sm">{m.inventory_items?.item_name || 'Unknown'}</TableCell>
                <TableCell className="text-sm">{m.default_quantity}</TableCell>
                <TableCell className="text-sm">{m.inventory_items?.unit_of_measure || '-'}</TableCell>
                <TableCell><Badge variant={m.is_required ? 'default' : 'secondary'} className="text-xs">{m.is_required ? 'Required' : 'Optional'}</Badge></TableCell>
                <TableCell>
                  <Button variant="ghost" size="icon" className="h-7 w-7" title="Edit consumable" aria-label={`Edit ${m.inventory_items?.item_name || 'consumable'}`} onClick={() => setEditingMapping(m)}>
                    <Edit className="h-3.5 w-3.5" />
                  </Button>
                  <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => deleteMutation.mutate(m.id)}>
                    <Trash2 className="h-3.5 w-3.5 text-destructive" />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
            {adding && (
              <TableRow>
                <TableCell colSpan={2}>
                  <Select value={newItemId} onValueChange={setNewItemId}>
                    <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Select inventory item" /></SelectTrigger>
                    <SelectContent>
                      {availableItems.map((item: any) => (
                        <SelectItem key={item.id} value={item.id}>{item.item_name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </TableCell>
                <TableCell>
                  <Input className="h-8 text-xs w-20" type="number" value={newQty} onChange={e => setNewQty(e.target.value)} />
                </TableCell>
                <TableCell />
                <TableCell>
                  <div className="flex gap-1">
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => addMutation.mutate()} disabled={!newItemId}>
                      <Plus className="h-3.5 w-3.5 text-primary" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setAdding(false)}>
                      <X className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      )}
      <AddConsumableMappingDialog
        open={!!editingMapping}
        onOpenChange={(open) => { if (!open) setEditingMapping(null); }}
        procedure={procedure}
        mapping={editingMapping}
        onSuccess={() => {
          queryClient.invalidateQueries({ queryKey: ['procedure-consumables', procedure.id] });
          setEditingMapping(null);
        }}
      />
    </div>
  );
}

// ═══════════════════════════════════════════════════════════
// TAB: Resources
// ═══════════════════════════════════════════════════════════
function ResourcesTab({ procedure, clinicId }: { procedure: ClinicProcedureRow; clinicId: string }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [adding, setAdding] = useState(false);
  const [newResourceId, setNewResourceId] = useState('');
  const [newDuration, setNewDuration] = useState('');
  const [newRequired, setNewRequired] = useState(true);

  const { data: mappings = [], isLoading } = useQuery({
    queryKey: ['procedure-resources', procedure.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('procedure_resources')
        .select(`id, procedure_id, resource_id, is_required, usage_duration_minutes, notes, clinic_resources!procedure_resources_resource_id_fkey (id, resource_name, resource_type)`)
        .eq('procedure_id', procedure.id)
        .eq('clinic_id', clinicId);
      if (error) throw error;
      return data || [];
    },
  });

  const { data: resources = [] } = useQuery({
    queryKey: ['clinic-resources-list', clinicId],
    queryFn: async () => {
      const { data, error } = await (supabase
        .from('clinic_resources') as any)
        .select('id, resource_name, resource_type')
        .eq('clinic_id', clinicId)
        .eq('is_active', true)
        .order('resource_name');
      if (error) throw error;
      return data || [];
    },
    enabled: adding,
  });

  const addMutation = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from('procedure_resources').insert({
        procedure_id: procedure.id,
        resource_id: newResourceId,
        is_required: newRequired,
        usage_duration_minutes: newDuration ? parseInt(newDuration) : null,
        clinic_id: clinicId,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['procedure-resources', procedure.id] });
      toast({ title: 'Resource requirement added' });
      setAdding(false);
      setNewResourceId('');
      setNewDuration('');
    },
    onError: (e: any) => toast({ title: 'Error', description: e.message, variant: 'destructive' }),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('procedure_resources').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['procedure-resources', procedure.id] });
      toast({ title: 'Resource removed' });
    },
  });

  const usedIds = mappings.map((m: any) => m.resource_id);
  const availableResources = resources.filter((r: any) => !usedIds.includes(r.id));

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold">Resource Requirements</h3>
        <Button size="sm" variant="outline" onClick={() => setAdding(true)}>
          <Plus className="h-3.5 w-3.5 mr-1" /> Add Resource
        </Button>
      </div>

      {isLoading ? (
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground mx-auto" />
      ) : mappings.length === 0 && !adding ? (
        <p className="text-sm text-muted-foreground text-center py-4">No resource requirements configured</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Resource</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Duration</TableHead>
              <TableHead>Required</TableHead>
              <TableHead className="w-10"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {mappings.map((m: any) => (
              <TableRow key={m.id}>
                <TableCell className="text-sm">{m.clinic_resources?.resource_name || 'Unknown'}</TableCell>
                <TableCell><Badge variant="outline" className="text-xs">{m.clinic_resources?.resource_type || '-'}</Badge></TableCell>
                <TableCell className="text-sm">{m.usage_duration_minutes ? `${m.usage_duration_minutes} min` : '-'}</TableCell>
                <TableCell><Badge variant={m.is_required ? 'default' : 'secondary'} className="text-xs">{m.is_required ? 'Required' : 'Optional'}</Badge></TableCell>
                <TableCell>
                  <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => deleteMutation.mutate(m.id)}>
                    <Trash2 className="h-3.5 w-3.5 text-destructive" />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
            {adding && (
              <TableRow>
                <TableCell colSpan={2}>
                  <Select value={newResourceId} onValueChange={setNewResourceId}>
                    <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Select resource" /></SelectTrigger>
                    <SelectContent>
                      {availableResources.map((r: any) => (
                        <SelectItem key={r.id} value={r.id}>{r.resource_name} ({r.resource_type})</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </TableCell>
                <TableCell>
                  <Input className="h-8 text-xs w-20" type="number" placeholder="Min" value={newDuration} onChange={e => setNewDuration(e.target.value)} />
                </TableCell>
                <TableCell>
                  <Switch checked={newRequired} onCheckedChange={setNewRequired} className="scale-75" />
                </TableCell>
                <TableCell>
                  <div className="flex gap-1">
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => addMutation.mutate()} disabled={!newResourceId}>
                      <Plus className="h-3.5 w-3.5 text-primary" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setAdding(false)}>
                      <X className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════
// TAB: Post-Care
// ═══════════════════════════════════════════════════════════
function PostCareTab({ procedure, clinicId }: { procedure: ClinicProcedureRow; clinicId: string }) {
  const renderList = (items: any[], label: string) => {
    const strings = (items || []).map((p: any) => typeof p === 'string' ? p : p?.text || '').filter(Boolean);
    if (strings.length === 0) return null;
    return (
      <div>
        <Label className="text-xs font-medium text-muted-foreground">{label}</Label>
        <ul className="mt-1 space-y-1">
          {strings.map((s: string, i: number) => (<li key={i} className="text-sm flex items-start gap-2"><span className="text-muted-foreground mt-0.5">•</span>{s}</li>))}
        </ul>
      </div>
    );
  };
  return (
    <div className="space-y-4 bg-white dark:bg-background -m-4 sm:-m-6 p-4 sm:p-6 min-h-[calc(100vh-4rem)]">
      {renderList(procedure.pre_procedure_instructions, 'Pre-Care Instructions')}
      {renderList(procedure.post_procedure_instructions, 'Post-Care Instructions')}
      <Separator />
      {clinicId ? <ProcedureCareMessages clinicId={clinicId} procedureId={procedure.id} procedureName={procedure.procedure_name} /> : <p className="text-sm text-muted-foreground">Select a clinic to set care messages.</p>}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════
// Duplicate Category Cleanup
// ═══════════════════════════════════════════════════════════
function DuplicateCategoryCleanup({ categories, clinicId, onCleaned }: { categories: any[]; clinicId: string | null; onCleaned: () => void }) {
  const [cleaning, setCleaning] = useState(false);
  const [duplicates, setDuplicates] = useState<{ name: string; ids: string[]; toDelete: string }[]>([]);

  const detectDuplicates = () => {
    const level1 = categories.filter((c: any) => c.level === 1);
    const normalize = (name: string) => name.toLowerCase().trim().replace(/s$/, '');
    const groups = new Map<string, typeof level1>();
    
    level1.forEach(c => {
      const key = normalize(c.category_name);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push(c);
    });

    const dupes: typeof duplicates = [];
    groups.forEach((items, key) => {
      if (items.length <= 1) return;
      // Find the one with fewer children (prefer deleting the empty one)
      const withChildren = items.map(item => ({
        ...item,
        childCount: categories.filter((c: any) => c.parent_id === item.id).length,
      }));
      withChildren.sort((a, b) => a.childCount - b.childCount);
      // Delete the one with fewest children (if it has 0)
      if (withChildren[0].childCount === 0) {
        dupes.push({
          name: items[0].category_name,
          ids: items.map(i => i.id),
          toDelete: withChildren[0].id,
        });
      }
    });
    setDuplicates(dupes);
  };

  const cleanDuplicates = async () => {
    if (duplicates.length === 0) return;
    setCleaning(true);
    try {
      for (const dup of duplicates) {
        await supabase.from('treatment_categories' as any).delete().eq('id', dup.toDelete);
      }
      sonnerToast.success(`Removed ${duplicates.length} duplicate categor${duplicates.length === 1 ? 'y' : 'ies'}`);
      setDuplicates([]);
      onCleaned();
    } catch (e: any) {
      sonnerToast.error(e.message || 'Cleanup failed');
    } finally {
      setCleaning(false);
    }
  };

  if (duplicates.length === 0) {
    return (
      <div className="flex items-center gap-2">
        <Button size="sm" variant="outline" onClick={detectDuplicates}>
          <AlertTriangle className="h-3.5 w-3.5 mr-1" /> Check for Duplicate Categories
        </Button>
      </div>
    );
  }

  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-sm font-medium flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-500" />
              {duplicates.length} duplicate Level-1 categor{duplicates.length === 1 ? 'y' : 'ies'} found
            </p>
            <ul className="mt-2 space-y-1">
              {duplicates.map(d => (
                <li key={d.toDelete} className="text-xs text-muted-foreground">
                  "{d.name}" — will remove empty duplicate
                </li>
              ))}
            </ul>
          </div>
          <div className="flex gap-2 shrink-0">
            <Button size="sm" variant="outline" onClick={() => setDuplicates([])}>Dismiss</Button>
            <Button size="sm" variant="destructive" onClick={cleanDuplicates} disabled={cleaning}>
              {cleaning ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" /> : <Trash2 className="h-3.5 w-3.5 mr-1" />}
              Clean Up
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

// ═══════════════════════════════════════════════════════════
// TAB: Workflow (per-procedure visit workflow override)
// ═══════════════════════════════════════════════════════════
function WorkflowTab({ procedure }: { procedure: ClinicProcedureRow }) {
  const qc = useQueryClient();
  const stored = (procedure as any).visit_workflow_steps as WorkflowStep[] | null | undefined;
  const isOverride = Array.isArray(stored) && stored.length > 0;
  const seed = (isOverride ? stored! : BUILT_IN_DEFAULTS.procedure).map(s => ({ ...s }));
  const [draft, setDraft] = React.useState<WorkflowStep[]>(sortSteps(seed));
  const [editing, setEditing] = React.useState(false);
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    const next = (isOverride ? stored! : BUILT_IN_DEFAULTS.procedure).map(s => ({ ...s }));
    setDraft(sortSteps(next));
    setEditing(false);
  }, [procedure.id]); // reset when switching procedure

  const save = async () => {
    setSaving(true);
    try {
      const payload = renumberSteps(draft);
      const { error } = await supabase
        .from('clinic_procedures')
        .update({ visit_workflow_steps: payload as any })
        .eq('id', procedure.id);
      if (error) throw error;
      sonnerToast.success('Workflow override saved');
      qc.invalidateQueries({ queryKey: ['clinic-procedures'] });
      qc.invalidateQueries({ queryKey: ['visit-workflow-def'] });
      setEditing(false);
    } catch (e: any) {
      sonnerToast.error(e.message || 'Failed to save');
    } finally {
      setSaving(false);
    }
  };

  const clearOverride = async () => {
    setSaving(true);
    try {
      const { error } = await supabase
        .from('clinic_procedures')
        .update({ visit_workflow_steps: null })
        .eq('id', procedure.id);
      if (error) throw error;
      sonnerToast.success('Override cleared — will inherit clinic default');
      qc.invalidateQueries({ queryKey: ['clinic-procedures'] });
      qc.invalidateQueries({ queryKey: ['visit-workflow-def'] });
      setEditing(false);
    } catch (e: any) {
      sonnerToast.error(e.message || 'Failed');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-3">
        <div>
          <CardTitle className="flex items-center gap-2 text-base">
            Visit Workflow
            {isOverride
              ? <Badge>Procedure override</Badge>
              : <Badge variant="secondary">Inherits clinic default</Badge>}
          </CardTitle>
          <CardDescription>
            Steps shown in the Start-Visit drawer when an appointment of this procedure begins.
          </CardDescription>
        </div>
        <div className="flex items-center gap-2">
          {!editing && (
            <Button size="sm" variant="outline" onClick={() => setEditing(true)}>
              <Edit className="h-3.5 w-3.5 mr-1" /> {isOverride ? 'Edit override' : 'Override for this procedure'}
            </Button>
          )}
          {isOverride && !editing && (
            <Button size="sm" variant="ghost" onClick={clearOverride} disabled={saving}>
              <Trash2 className="h-3.5 w-3.5 mr-1" /> Clear override
            </Button>
          )}
          {editing && (
            <>
              <Button size="sm" variant="ghost" onClick={() => { setEditing(false); setDraft(sortSteps((isOverride ? stored! : BUILT_IN_DEFAULTS.procedure).map(s => ({ ...s })))); }} disabled={saving}>
                Cancel
              </Button>
              <Button size="sm" onClick={save} disabled={saving}>
                {saving ? <Loader2 className="h-3.5 w-3.5 mr-1 animate-spin" /> : <Save className="h-3.5 w-3.5 mr-1" />}
                Save
              </Button>
            </>
          )}
        </div>
      </CardHeader>
      <CardContent>
        {editing ? (
          <WorkflowStepsEditor value={draft} onChange={setDraft} resetBucket="procedure" />
        ) : (
          <ol className="space-y-2 list-decimal pl-5">
            {draft.map((s, i) => (
              <li key={i} className="text-sm">
                <span className="font-medium">{s.label}</span>{' '}
                <span className="text-xs text-muted-foreground">→ {s.target}</span>{' '}
                {s.mandatory
                  ? <Badge variant="default" className="ml-1 text-[10px]">Required</Badge>
                  : <Badge variant="outline" className="ml-1 text-[10px]">Optional</Badge>}
              </li>
            ))}
          </ol>
        )}
      </CardContent>
    </Card>
  );
}
