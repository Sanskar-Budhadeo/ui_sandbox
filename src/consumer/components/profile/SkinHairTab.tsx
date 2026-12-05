import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import {
  Sparkles,
  Scissors,
  RefreshCw,
  Sun,
  Heart,
  Droplet,
  Layers,
  Waves,
  Leaf,
  AlertCircle,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import type { Profile } from '@/integrations/supabase/types/profile-types';

interface SkinHairTabProps {
  profile: Profile;
  onChange: (data: Partial<Profile>) => void;
  loading?: boolean;
}

// ----- helpers -----
const titleCase = (s?: string | null) =>
  s ? s.replace(/[-_]/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()) : '';

const COMMON_SKIN_CONCERNS = ['acne', 'pigmentation', 'wrinkles', 'dark spots', 'redness', 'dullness'];
const COMMON_HAIR_CONCERNS = ['hair fall', 'dandruff', 'frizz', 'dryness', 'thinning', 'split ends'];
const FITZPATRICK_SHADES = [
  { key: 'very-light', bg: 'hsl(35 60% 92%)' },
  { key: 'light', bg: 'hsl(32 55% 84%)' },
  { key: 'medium-light', bg: 'hsl(28 50% 72%)' },
  { key: 'medium', bg: 'hsl(25 45% 58%)' },
  { key: 'medium-dark', bg: 'hsl(22 40% 42%)' },
  { key: 'dark', bg: 'hsl(20 35% 24%)' },
];

const LEVEL_INDEX: Record<string, number> = { low: 0, medium: 1, high: 2 };
const DENSITY_INDEX: Record<string, number> = { thin: 0, medium: 1, thick: 2 };
const POROSITY_INDEX: Record<string, number> = { low: 0, normal: 1, high: 2 };
const SCALP_INDEX: Record<string, number> = {
  healthy: 0,
  oily: 1,
  dry: 1,
  flaky: 2,
  sensitive: 2,
};
const SCALP_LABELS: Record<string, string> = {
  healthy: 'Healthy',
  oily: 'Oily',
  dry: 'Dry',
  flaky: 'Flaky',
  sensitive: 'Sensitive',
};

// concern severity → semantic scoring color
const CONCERN_SEVERITY: Record<string, 'poor' | 'average' | 'good'> = {
  acne: 'poor',
  'hair fall': 'poor',
  thinning: 'poor',
  pigmentation: 'average',
  'dark spots': 'average',
  redness: 'average',
  dandruff: 'average',
  frizz: 'average',
  dryness: 'average',
  wrinkles: 'average',
  dullness: 'good',
  'split ends': 'good',
};

const severityClasses = (sev: 'poor' | 'average' | 'good') => {
  if (sev === 'poor') return { dot: 'bg-scoring-poor', text: 'text-scoring-poor', bg: 'bg-scoring-poor/10', border: 'border-scoring-poor/20' };
  if (sev === 'average') return { dot: 'bg-scoring-average', text: 'text-scoring-average', bg: 'bg-scoring-average/10', border: 'border-scoring-average/20' };
  return { dot: 'bg-scoring-good', text: 'text-scoring-good', bg: 'bg-scoring-good/10', border: 'border-scoring-good/20' };
};

const scoreColor = (pct: number) =>
  pct >= 85 ? 'text-scoring-excellent'
    : pct >= 70 ? 'text-scoring-good'
    : pct >= 50 ? 'text-scoring-average'
    : pct >= 30 ? 'text-scoring-poor'
    : 'text-muted-foreground';

const scoreBg = (pct: number) =>
  pct >= 85 ? 'bg-scoring-excellent'
    : pct >= 70 ? 'bg-scoring-good'
    : pct >= 50 ? 'bg-scoring-average'
    : pct >= 30 ? 'bg-scoring-poor'
    : 'bg-muted-foreground';

// ----- Vital Row -----
interface VitalRowProps {
  icon: React.ElementType;
  label: string;
  value: number | null; // 0..steps.length-1
  steps: string[];
  iconBg: string;
  iconColor: string;
  barColor: string;
  valueColor: string;
  displayValue?: string;
}

const VitalRow: React.FC<VitalRowProps> = ({
  icon: Icon, label, value, steps, iconBg, iconColor, barColor, valueColor, displayValue,
}) => {
  const pct = value === null ? 0 : ((value + 1) / steps.length) * 100;
  return (
    <div className="flex items-center gap-3">
      <div className={cn('w-9 h-9 rounded-lg flex items-center justify-center shrink-0', iconBg)}>
        <Icon className={cn('h-4 w-4', iconColor)} />
      </div>
      <div className="flex-1 min-w-0">
        <div className="text-xs font-semibold text-foreground">{label}</div>
        <div className="h-1 mt-1.5 rounded-full bg-muted overflow-hidden">
          {value !== null && (
            <div className={cn('h-full rounded-full transition-all', barColor)} style={{ width: `${pct}%` }} />
          )}
        </div>
      </div>
      <span
        className={cn(
          'text-[10px] font-bold uppercase tracking-wide px-2 py-1 rounded-md min-w-[44px] text-center',
          value === null ? 'text-muted-foreground bg-muted' : valueColor,
        )}
      >
        {value === null ? 'N/A' : displayValue ?? steps[value]}
      </span>
    </div>
  );
};

// ----- main component -----
export const SkinHairTab: React.FC<SkinHairTabProps> = ({ profile }) => {
  const navigate = useNavigate();
  const [tab, setTab] = useState<'skin' | 'hair'>('skin');

  const skinFilled = [
    profile.skin_type,
    profile.skin_tone,
    profile.sensitivity_level,
    profile.sun_sensitivity,
    profile.skin_concerns?.length ? 'yes' : null,
  ].filter(Boolean).length;
  const hairFilled = [
    profile.hair_type,
    profile.hair_density,
    profile.hair_porosity,
    profile.scalp_condition,
    profile.hair_concerns?.length ? 'yes' : null,
  ].filter(Boolean).length;

  const skinPct = Math.round((skinFilled / 5) * 100);
  const hairPct = Math.round((hairFilled / 5) * 100);

  const activePct = tab === 'skin' ? skinPct : hairPct;
  const activeDate = tab === 'skin' ? profile.skin_scan_date : profile.hair_scan_date;
  const dominant =
    tab === 'skin'
      ? profile.skin_type ? titleCase(profile.skin_type) : 'Not scanned'
      : profile.hair_type ? titleCase(profile.hair_type) : 'Not scanned';

  return (
    <div className="space-y-3">
      {/* HERO SCORE CARD */}
      <div className="rounded-3xl bg-gradient-to-br from-foreground to-foreground/80 text-background p-5 shadow-sm">
        <div className="flex justify-between items-start mb-4 gap-3">
          <div className="min-w-0">
            <div className="text-[10px] tracking-widest text-background/60 font-semibold">
              {tab === 'skin' ? 'SKIN HEALTH' : 'HAIR HEALTH'}
            </div>
            <div className="text-2xl font-bold mt-0.5 truncate">{dominant}</div>
          </div>
          <div className="text-right shrink-0">
            <div className={cn('text-3xl font-bold leading-none', scoreColor(activePct))}>
              {activePct}
            </div>
            <div className="text-[10px] text-background/60 uppercase tracking-wide mt-1">Score</div>
          </div>
        </div>
        <div className="h-1 bg-background/15 rounded-full overflow-hidden">
          <div
            className={cn('h-full rounded-full transition-all', scoreBg(activePct))}
            style={{ width: `${activePct}%` }}
          />
        </div>
        <div className="flex justify-between items-center text-[11px] text-background/70 mt-3">
          <span>
            {activeDate
              ? `Updated ${new Date(activeDate).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}`
              : 'Not yet scanned'}
          </span>
          <button
            type="button"
            onClick={() => navigate('/scan')}
            className="inline-flex items-center gap-1 font-semibold text-background hover:opacity-80 transition"
          >
            <RefreshCw className="h-3 w-3" />
            Re-scan →
          </button>
        </div>
      </div>

      {/* SUB-TAB TOGGLE */}
      <div className="flex gap-2">
        <button
          onClick={() => setTab('skin')}
          className={cn(
            'flex-1 py-2.5 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-all',
            tab === 'skin'
              ? 'bg-foreground text-background shadow-sm'
              : 'bg-card border border-border text-foreground',
          )}
        >
          <Sparkles className="h-3.5 w-3.5" />
          Skin
          <span className={cn('ml-1 text-[10px] px-1.5 py-0.5 rounded-full', tab === 'skin' ? 'bg-background/20' : 'bg-muted text-muted-foreground')}>
            {skinPct}%
          </span>
        </button>
        <button
          onClick={() => setTab('hair')}
          className={cn(
            'flex-1 py-2.5 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-all',
            tab === 'hair'
              ? 'bg-foreground text-background shadow-sm'
              : 'bg-card border border-border text-foreground',
          )}
        >
          <Scissors className="h-3.5 w-3.5" />
          Hair
          <span className={cn('ml-1 text-[10px] px-1.5 py-0.5 rounded-full', tab === 'hair' ? 'bg-background/20' : 'bg-muted text-muted-foreground')}>
            {hairPct}%
          </span>
        </button>
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={tab}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.2 }}
          className="space-y-3"
        >
          {/* VITALS CARD */}
          <div className="rounded-2xl bg-card border border-border p-4">
            <div className="text-xs font-bold mb-3 text-foreground">Vitals</div>
            <div className="space-y-3.5">
              {tab === 'skin' ? (
                <>
                  <VitalRow
                    icon={Sun}
                    label="Sun Sensitivity"
                    value={profile.sun_sensitivity ? LEVEL_INDEX[profile.sun_sensitivity.toLowerCase()] ?? null : null}
                    steps={['Low', 'Med', 'High']}
                    iconBg="bg-scoring-average/15"
                    iconColor="text-scoring-average"
                    barColor="bg-scoring-average"
                    valueColor="text-scoring-average bg-scoring-average/10"
                  />
                  <VitalRow
                    icon={Heart}
                    label="Sensitivity"
                    value={profile.sensitivity_level ? LEVEL_INDEX[profile.sensitivity_level.toLowerCase()] ?? null : null}
                    steps={['Low', 'Med', 'High']}
                    iconBg="bg-category-skin-light"
                    iconColor="text-category-skin"
                    barColor="bg-category-skin"
                    valueColor="text-category-skin bg-category-skin-light"
                  />
                  <VitalRow
                    icon={Droplet}
                    label="Hydration"
                    value={
                      profile.hydration_level !== null && profile.hydration_level !== undefined
                        ? Math.min(2, Math.max(0, Math.floor((profile.hydration_level / 100) * 3)))
                        : null
                    }
                    steps={['Low', 'Med', 'High']}
                    iconBg="bg-category-cosmetic-light"
                    iconColor="text-category-cosmetic"
                    barColor="bg-category-cosmetic"
                    valueColor="text-category-cosmetic bg-category-cosmetic-light"
                    displayValue={profile.hydration_level !== null && profile.hydration_level !== undefined ? `${profile.hydration_level}%` : undefined}
                  />
                </>
              ) : (
                <>
                  <VitalRow
                    icon={Layers}
                    label="Density"
                    value={profile.hair_density ? DENSITY_INDEX[profile.hair_density.toLowerCase()] ?? null : null}
                    steps={['Thin', 'Med', 'Thick']}
                    iconBg="bg-category-hair-light"
                    iconColor="text-category-hair"
                    barColor="bg-category-hair"
                    valueColor="text-category-hair bg-category-hair-light"
                  />
                  <VitalRow
                    icon={Waves}
                    label="Porosity"
                    value={profile.hair_porosity ? POROSITY_INDEX[profile.hair_porosity.toLowerCase()] ?? null : null}
                    steps={['Low', 'Norm', 'High']}
                    iconBg="bg-category-cosmetic-light"
                    iconColor="text-category-cosmetic"
                    barColor="bg-category-cosmetic"
                    valueColor="text-category-cosmetic bg-category-cosmetic-light"
                  />
                  <VitalRow
                    icon={Leaf}
                    label="Scalp Condition"
                    value={profile.scalp_condition ? SCALP_INDEX[profile.scalp_condition.toLowerCase()] ?? 1 : null}
                    steps={['Healthy', 'OK', 'Care']}
                    iconBg="bg-scoring-excellent/15"
                    iconColor="text-scoring-excellent"
                    barColor="bg-scoring-excellent"
                    valueColor="text-scoring-excellent bg-scoring-excellent/10"
                    displayValue={profile.scalp_condition ? SCALP_LABELS[profile.scalp_condition.toLowerCase()] || titleCase(profile.scalp_condition) : undefined}
                  />
                </>
              )}
            </div>
          </div>

          {/* SKIN TONE CARD (skin only) */}
          {tab === 'skin' && (
            <div className="rounded-2xl bg-card border border-border p-4">
              <div className="flex justify-between items-center mb-2.5">
                <div className="text-xs font-bold">Skin Tone</div>
                <span className="text-[10px] text-muted-foreground uppercase tracking-wide">
                  Fitzpatrick
                </span>
              </div>
              <div className="flex gap-1.5">
                {FITZPATRICK_SHADES.map((s) => {
                  const value = profile.skin_shade || profile.skin_tone;
                  const active = value?.toLowerCase().includes(s.key);
                  return (
                    <div
                      key={s.key}
                      className={cn(
                        'flex-1 aspect-square rounded-lg border transition-all',
                        active ? 'ring-2 ring-foreground ring-offset-2 ring-offset-card border-foreground' : 'border-border',
                      )}
                      style={{ backgroundColor: s.bg }}
                      title={titleCase(s.key)}
                    />
                  );
                })}
              </div>
            </div>
          )}

          {/* CONCERNS CARD */}
          <ConcernsCard
            tab={tab}
            selected={(tab === 'skin' ? profile.skin_concerns : profile.hair_concerns) || []}
            suggestions={tab === 'skin' ? COMMON_SKIN_CONCERNS : COMMON_HAIR_CONCERNS}
          />
        </motion.div>
      </AnimatePresence>
    </div>
  );
};

// ----- Concerns sub-component -----
const ConcernsCard: React.FC<{ tab: 'skin' | 'hair'; selected: string[]; suggestions: string[] }> = ({
  tab, selected, suggestions,
}) => {
  const lower = selected.map((s) => s.toLowerCase());
  const remaining = suggestions.filter((s) => !lower.includes(s.toLowerCase()));

  return (
    <div className="rounded-2xl bg-card border border-border p-4">
      <div className="flex justify-between items-center mb-2.5">
        <div className="text-xs font-bold">Concerns</div>
        <span className="text-[10px] text-muted-foreground">
          {selected.length > 0 ? `${selected.length} active` : 'None recorded'}
        </span>
      </div>

      {selected.length === 0 && remaining.length === 0 ? (
        <div className="flex items-center gap-2 py-3 text-xs text-muted-foreground italic">
          <AlertCircle className="h-3.5 w-3.5" />
          Run a {tab} scan to detect concerns
        </div>
      ) : (
        <div className="flex flex-wrap gap-1.5">
          {selected.map((c) => {
            const sev = CONCERN_SEVERITY[c.toLowerCase()] ?? 'good';
            const cls = severityClasses(sev);
            return (
              <span
                key={c}
                className={cn(
                  'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium border',
                  cls.bg, cls.text, cls.border,
                )}
              >
                <span className={cn('h-1.5 w-1.5 rounded-full', cls.dot)} />
                {titleCase(c)}
              </span>
            );
          })}
          {remaining.map((c) => (
            <span
              key={c}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs text-muted-foreground bg-muted/50 border border-border"
            >
              + {titleCase(c)}
            </span>
          ))}
        </div>
      )}
    </div>
  );
};
