import { useClinic } from '@/hooks/useClinic';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { useEffect, useState } from 'react';
import {
  Stethoscope, Pill, ClipboardList, FolderTree,
  Sparkles, CheckCircle2, AlertCircle, ChevronDown, ChevronUp,
} from 'lucide-react';

interface MasterCount {
  key: string;
  label: string;
  count: number;
}

interface GroupStatus {
  group: string;
  icon: React.ElementType;
  masters: MasterCount[];
}

interface MastersOverviewCardProps {
  onOpenWizard: () => void;
  onNavigateToTab: (group: string, tab: string) => void;
  compact?: boolean;
}

export function MastersOverviewCard({ onOpenWizard, onNavigateToTab, compact = false }: MastersOverviewCardProps) {
  const { clinic } = useClinic();

  const { data: counts, isLoading } = useQuery({
    queryKey: ['masters-overview-counts', clinic?.id],
    queryFn: async () => {
      if (!clinic?.id) return null;

      const q = (table: string, filterClinic = true) => {
        const query = (supabase.from as any)(table).select('id', { count: 'exact', head: true });
        return filterClinic ? query.eq('clinic_id', clinic.id) : query;
      };

      const [procedures, treatCats, serviceAreas, labTests, medications, brands, devices, resources, pricingTiers, prodCats, storage] = await Promise.all([
        q('clinic_procedures').eq('is_active', true),
        q('treatment_categories', false),
        q('service_areas'),
        q('lab_test_catalog'),
        q('medications'),
        q('brands'),
        q('device_master'),
        q('clinic_resources'),
        q('pricing_tiers'),
        q('product_categories', false),
        q('storage_locations'),
      ]);

      return {
        procedures: procedures.count ?? 0,
        treatCats: treatCats.count ?? 0,
        serviceAreas: serviceAreas.count ?? 0,
        labTests: labTests.count ?? 0,
        medicines: medications.count ?? 0,
        brands: brands.count ?? 0,
        devices: devices.count ?? 0,
        resources: resources.count ?? 0,
        pricingTiers: pricingTiers.count ?? 0,
        prodCats: prodCats.count ?? 0,
        storage: storage.count ?? 0,
      };
    },
    enabled: !!clinic?.id,
  });

  const [showDetails, setShowDetails] = useState(false);

  useEffect(() => {
    if (!counts) return;
    const total = 11;
    const configured = Object.values(counts).filter((n: any) => n > 0).length;
    if (configured === 0) setShowDetails(true);
    void total;
  }, [counts]);

  if (isLoading || !counts) return null;

  const groups: GroupStatus[] = [
    {
      group: 'Clinical',
      icon: Stethoscope,
      masters: [
        { key: 'procedures', label: 'Procedures', count: counts.procedures },
        { key: 'treatcats', label: 'Treatment Categories', count: counts.treatCats },
        { key: 'areas', label: 'Service Areas', count: counts.serviceAreas },
        { key: 'lab', label: 'Lab Tests', count: counts.labTests },
      ],
    },
    {
      group: 'Pharmacy',
      icon: Pill,
      masters: [
        { key: 'medicines', label: 'Medicines', count: counts.medicines },
        { key: 'brands', label: 'Brands', count: counts.brands },
      ],
    },
    {
      group: 'Operations',
      icon: ClipboardList,
      masters: [
        { key: 'resources', label: 'Resources', count: counts.resources },
        { key: 'devices', label: 'Devices', count: counts.devices },
      ],
    },
    {
      group: 'Catalog',
      icon: FolderTree,
      masters: [
        { key: 'categories', label: 'Product Categories', count: counts.prodCats },
        { key: 'storage', label: 'Storage Locations', count: counts.storage },
        { key: 'pricing', label: 'Pricing Tiers', count: counts.pricingTiers },
      ],
    },
  ];

  const totalMasters = groups.reduce((sum, g) => sum + g.masters.length, 0);
  const configuredMasters = groups.reduce(
    (sum, g) => sum + g.masters.filter(m => m.count > 0).length,
    0
  );
  const progressPct = Math.round((configuredMasters / totalMasters) * 100);


  const headerRow = (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-3 min-w-0 flex-1">
        <Progress
          value={progressPct}
          className={
            compact
              ? 'h-2 w-28 sm:w-44 shrink-0 bg-stone-200 [&>div]:bg-emerald-600'
              : 'h-2 flex-1 max-w-[240px]'
          }
        />
        <p className="text-xs text-stone-600 whitespace-nowrap">
          <span className="font-semibold text-slate-900">{configuredMasters}/{totalMasters}</span> master categories configured · {progressPct}%
        </p>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setShowDetails(v => !v)}
          className={compact ? 'gap-1 text-xs h-8 px-2.5 text-stone-700 hover:bg-stone-100' : 'gap-1 text-xs'}
        >
          {showDetails ? 'Hide details' : 'Show details'}
          {showDetails ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
        </Button>
        <Button
          size="sm"
          onClick={onOpenWizard}
          className={compact ? 'gap-1.5 h-8 px-3 text-xs bg-slate-900 text-white hover:bg-slate-800' : 'gap-1.5'}
        >
          <Sparkles className="h-3.5 w-3.5" />
          Quick Setup Wizard
        </Button>
      </div>
    </div>
  );

  const detailsGrid = showDetails && (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 pt-2">
      {groups.map(({ group, icon: Icon, masters }) => {
        const configured = masters.filter(m => m.count > 0).length;
        const allDone = configured === masters.length;
        return (
          <div
            key={group}
            className="border border-stone-200 bg-white rounded-xl p-3 space-y-2 hover:border-stone-300 transition-colors"
          >
            <div className="flex items-center gap-2">
              <Icon className="h-4 w-4 text-stone-600" />
              <span className="text-sm font-medium text-slate-900">{group}</span>
              {allDone ? (
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 ml-auto" />
              ) : (
                <Badge variant="secondary" className="ml-auto text-[10px] px-1.5 bg-stone-100 text-stone-700 border border-stone-200">
                  {configured}/{masters.length}
                </Badge>
              )}
            </div>
            <div className="space-y-1">
              {masters.map(m => (
                <button
                  key={m.key}
                  type="button"
                  onClick={() => onNavigateToTab(group, m.key)}
                  className="flex items-center justify-between w-full text-xs hover:text-emerald-700 transition-colors"
                >
                  <span className="text-stone-600">{m.label}</span>
                  {m.count > 0 ? (
                    <Badge variant="outline" className="text-[10px] h-4 px-1.5 border-stone-200 text-stone-700">{m.count}</Badge>
                  ) : (
                    <AlertCircle className="h-3 w-3 text-amber-500" />
                  )}
                </button>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );

  if (compact) {
    return (
      <div className="rounded-xl border border-stone-200 bg-[#FCFCFB] px-3.5 py-2.5 space-y-2 shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
        {headerRow}
        {detailsGrid}
      </div>
    );
  }

  return (
    <Card variant="elevated" className="mb-3">
      <CardContent className="p-3 space-y-2">
        {headerRow}
        {detailsGrid}
      </CardContent>
    </Card>
  );
}
