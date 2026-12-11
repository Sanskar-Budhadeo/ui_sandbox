import React, { useMemo, useState } from 'react';
import { format, formatDistanceToNow } from 'date-fns';
import {
  Activity,
  ArrowUpDown,
  Brain,
  Eye,
  FileText,
  Heart,
  LayoutGrid,
  LayoutList,
  RotateCcw,
  Sparkles,
  User,
  Zap,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { PrescriptionButton } from '@/components/doctor/PrescriptionButton';

export interface ModernReportItem {
  id: string;
  patient_id: string;
  patient_name: string;
  patient_email: string;
  report_type: 'facial' | 'hair' | 'skin';
  created_at: string;
  session_id?: string;
  session_type?: string;
  analysis_summary: string;
  confidence_score?: number;
  overall_health_score?: number;
  treatment_plan_id?: string;
}

interface ModernDoctorReportsViewProps {
  filteredReports: ModernReportItem[];
  reportCounts: { all: number; facial: number; hair: number; skin: number };
  selectedReportType: string;
  onSelectReportType: (type: string) => void;
  searchTerm: string;
  onViewReport: (report: ModernReportItem) => void;
  onViewPatient: (patientId: string) => void;
  onManagePatients: () => void;
  onSwitchToClassic: () => void;
  userId?: string;
  onReload: () => void;
}

type SortKey = 'newest' | 'score' | 'patient';
type LayoutMode = 'table' | 'grid';

const TYPE_META = {
  facial: {
    label: 'Facial',
    icon: Brain,
    badge: 'bg-stone-100 text-stone-800 border-stone-300',
    iconBg: 'bg-stone-100 text-stone-700',
    accent: 'border-stone-900',
    bar: 'bg-stone-900',
    thumb: '/dummy-reports/facial-scan.svg',
  },
  hair: {
    label: 'Hair',
    icon: Heart,
    badge: 'bg-stone-100 text-stone-800 border-stone-300',
    iconBg: 'bg-stone-100 text-stone-700',
    accent: 'border-stone-900',
    bar: 'bg-stone-900',
    thumb: '/dummy-reports/hair-scan.svg',
  },
  skin: {
    label: 'Skin',
    icon: Zap,
    badge: 'bg-stone-100 text-stone-800 border-stone-300',
    iconBg: 'bg-stone-100 text-stone-700',
    accent: 'border-stone-900',
    bar: 'bg-stone-900',
    thumb: '/dummy-reports/skin-scan.svg',
  },
} as const;

function getInitials(name: string) {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');
}

function getScoreValue(report: ModernReportItem): number | null {
  if (typeof report.confidence_score === 'number') return report.confidence_score;
  if (typeof report.overall_health_score === 'number') return report.overall_health_score;
  return null;
}

function getScoreBarClass(score: number): string {
  if (score >= 75) return 'bg-emerald-600';
  if (score >= 50) return 'bg-amber-500';
  return 'bg-rose-600';
}

function getScoreTextClass(score: number): string {
  if (score >= 75) return 'text-emerald-700';
  if (score >= 50) return 'text-amber-700';
  return 'text-rose-700';
}

function splitSummary(summary: string): { title: string; subtitle: string } {
  const dashIdx = summary.indexOf(' — ');
  if (dashIdx !== -1) {
    return {
      title: summary.slice(dashIdx + 3),
      subtitle: summary.slice(0, dashIdx),
    };
  }
  const hyphenIdx = summary.indexOf(' - ');
  if (hyphenIdx !== -1) {
    return {
      title: summary.slice(hyphenIdx + 3),
      subtitle: summary.slice(0, hyphenIdx),
    };
  }
  return { title: summary, subtitle: 'Clinical Analysis' };
}

export const ModernDoctorReportsView: React.FC<ModernDoctorReportsViewProps> = ({
  filteredReports,
  reportCounts,
  selectedReportType,
  onSelectReportType,
  searchTerm,
  onViewReport,
  onViewPatient,
  onManagePatients,
  onSwitchToClassic,
  userId,
  onReload,
}) => {
  const [sortBy, setSortBy] = useState<SortKey>('newest');
  const [layoutMode, setLayoutMode] = useState<LayoutMode>('table');

  const sortedReports = useMemo(() => {
    const copy = [...filteredReports];
    if (sortBy === 'patient') {
      copy.sort((a, b) => a.patient_name.localeCompare(b.patient_name));
    } else if (sortBy === 'score') {
      copy.sort((a, b) => (getScoreValue(b) ?? -1) - (getScoreValue(a) ?? -1));
    } else {
      copy.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    }
    return copy;
  }, [filteredReports, sortBy]);

  const filterCards = [
    {
      key: 'all',
      label: 'All Reports',
      count: reportCounts.all,
      icon: FileText,
      activeRing: 'ring-2 ring-slate-900 bg-slate-900 text-white',
      idle: 'bg-white hover:bg-slate-50 text-slate-900 border-slate-200',
      subIdle: 'text-slate-500',
      iconIdle: 'bg-slate-100 text-slate-700',
    },
    {
      key: 'facial',
      label: 'Facial Scans',
      count: reportCounts.facial,
      icon: Brain,
      activeRing: 'ring-2 ring-slate-900 bg-slate-900 text-white',
      idle: 'bg-white hover:bg-slate-50 text-slate-900 border-slate-200',
      subIdle: 'text-slate-500',
      iconIdle: 'bg-slate-100 text-slate-700',
    },
    {
      key: 'hair',
      label: 'Hair Trichoscopy',
      count: reportCounts.hair,
      icon: Heart,
      activeRing: 'ring-2 ring-slate-900 bg-slate-900 text-white',
      idle: 'bg-white hover:bg-slate-50 text-slate-900 border-slate-200',
      subIdle: 'text-slate-500',
      iconIdle: 'bg-slate-100 text-slate-700',
    },
    {
      key: 'skin',
      label: 'Targeted Skin',
      count: reportCounts.skin,
      icon: Zap,
      activeRing: 'ring-2 ring-slate-900 bg-slate-900 text-white',
      idle: 'bg-white hover:bg-slate-50 text-slate-900 border-slate-200',
      subIdle: 'text-slate-500',
      iconIdle: 'bg-slate-100 text-slate-700',
    },
  ];

  return (
    <div className="h-full flex flex-col space-y-3 overflow-hidden bg-[#FCFCFB] p-3 sm:p-4 rounded-2xl">
      {/* Top KPI Filter Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 flex-shrink-0">
        {filterCards.map((card) => {
          const Icon = card.icon;
          const isActive = selectedReportType === card.key;
          return (
            <button
              key={card.key}
              type="button"
              onClick={() => onSelectReportType(card.key)}
              className={`text-left rounded-xl border px-3.5 py-2.5 transition-all duration-150 hover:-translate-y-[1px] hover:shadow-sm flex items-center justify-between ${
                isActive ? `${card.activeRing} border-transparent shadow-sm` : card.idle
              }`}
            >
              <div>
                <p className={`text-xs font-medium ${isActive ? 'text-white/80' : card.subIdle}`}>
                  {card.label}
                </p>
                <p className="text-xl font-bold tracking-tight mt-0.5">{card.count}</p>
              </div>
              <div
                className={`w-9 h-9 rounded-lg flex items-center justify-center ${
                  isActive ? 'bg-white/15 text-white' : card.iconIdle
                }`}
              >
                <Icon className="w-4 h-4" />
              </div>
            </button>
          );
        })}
      </div>

      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 flex-shrink-0 bg-white border border-stone-200/90 rounded-xl px-3 py-2 shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
        <div className="flex items-center gap-2 text-xs text-stone-600">
          <Sparkles className="w-3.5 h-3.5 text-stone-700" />
          <span className="font-medium text-stone-800">
            Showing {sortedReports.length} {sortedReports.length === 1 ? 'report' : 'reports'}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {/* Sort Selector */}
          <div className="flex items-center gap-1 bg-slate-100 rounded-lg p-0.5 text-xs">
            <ArrowUpDown className="w-3 h-3 text-slate-500 ml-1.5" />
            {(
              [
                { id: 'newest', label: 'Newest' },
                { id: 'score', label: 'Score' },
                { id: 'patient', label: 'Patient' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSortBy(opt.id)}
                className={`px-2 py-1 rounded-md font-medium transition-colors ${
                  sortBy === opt.id
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Layout Mode Toggle */}
          <div className="flex items-center bg-slate-100 rounded-lg p-0.5">
            <button
              type="button"
              title="Table View"
              onClick={() => setLayoutMode('table')}
              className={`p-1.5 rounded-md transition-colors ${
                layoutMode === 'table'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              <LayoutList className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              title="Grid View"
              onClick={() => setLayoutMode('grid')}
              className={`p-1.5 rounded-md transition-colors ${
                layoutMode === 'grid'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Switch back to Classic View */}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onSwitchToClassic}
            className="h-7 px-2.5 text-xs gap-1.5 text-slate-700 border-slate-300 hover:bg-slate-900 hover:text-white hover:border-slate-900 hover:shadow-sm transition-all duration-150"
          >
            <RotateCcw className="w-3 h-3" />
            Classic View
          </Button>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 min-h-0 overflow-auto">
        {sortedReports.length === 0 ? (
          <Card className="border-slate-200">
            <CardContent className="py-12 text-center">
              <div className="w-12 h-12 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-3">
                <FileText className="w-6 h-6 text-slate-400" />
              </div>
              <h3 className="text-base font-semibold text-slate-900 mb-1.5">
                {searchTerm ? 'No Reports Found' : 'No Reports Available'}
              </h3>
              <p className="text-slate-500 max-w-md mx-auto text-sm">
                {searchTerm
                  ? 'Try adjusting your search criteria or date range.'
                  : 'Reports will appear here once patients complete their analyses.'}
              </p>
              {!searchTerm && (
                <Button onClick={onManagePatients} className="mt-4 text-sm">
                  Manage Patients
                </Button>
              )}
            </CardContent>
          </Card>
        ) : layoutMode === 'table' ? (
          <div className="bg-white border border-stone-200/90 rounded-xl overflow-hidden shadow-[0_1px_3px_rgba(0,0,0,0.03)]">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-stone-300/80 bg-[#FEFEFD] text-[11px] font-semibold uppercase tracking-wider text-stone-600">
                    <th className="py-2.5 px-4">Patient</th>
                    <th className="py-2.5 px-4">Diagnosis &amp; Analysis</th>
                    <th className="py-2.5 px-4">Category</th>
                    <th className="py-2.5 px-4">Score / Confidence</th>
                    <th className="py-2.5 px-4">Date</th>
                    <th className="py-2.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100 text-sm">
                  {sortedReports.map((report) => {
                    const meta = TYPE_META[report.report_type];
                    const Icon = meta.icon;
                    const score = getScoreValue(report);
                    const { title, subtitle } = splitSummary(report.analysis_summary);
                    const createdDate = new Date(report.created_at);

                    return (
                      <tr
                        key={`${report.report_type}-${report.id}`}
                        onClick={() => onViewReport(report)}
                        className="hover:bg-stone-100/80 cursor-pointer transition-colors group"
                      >
                        <td className="py-2.5 px-4">
                          <div className="flex items-center gap-2.5">
                            <div
                              className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-semibold flex-shrink-0 ${meta.iconBg}`}
                            >
                              {getInitials(report.patient_name)}
                            </div>
                            <div className="min-w-0">
                              <p className="font-medium text-stone-900 truncate group-hover:text-stone-700 transition-colors">
                                {report.patient_name}
                              </p>
                              <p className="text-xs text-stone-500 truncate">{report.patient_email}</p>
                            </div>
                          </div>
                        </td>
                        <td className="py-2.5 px-4 max-w-xs">
                          <p className="font-medium text-stone-800 truncate">{title}</p>
                          <p className="text-xs text-stone-500 truncate">{subtitle}</p>
                        </td>
                        <td className="py-2.5 px-4">
                          <Badge variant="outline" className={`${meta.badge} text-xs gap-1 font-medium`}>
                            <Icon className="w-3 h-3" />
                            {meta.label}
                          </Badge>
                        </td>
                        <td className="py-2.5 px-4">
                          {score !== null ? (
                            <div className="flex items-center gap-2 min-w-[110px]">
                              <div className="w-16 h-1.5 bg-stone-200 rounded-full overflow-hidden">
                                <div
                                  className={`h-full rounded-full ${getScoreBarClass(score)}`}
                                  style={{ width: `${Math.min(100, Math.max(0, score))}%` }}
                                />
                              </div>
                              <span className={`text-xs font-semibold tabular-nums ${getScoreTextClass(score)}`}>
                                {score}
                                {report.report_type === 'skin' ? '%' : '/100'}
                              </span>
                            </div>
                          ) : (
                            <span className="text-xs text-stone-400">—</span>
                          )}
                        </td>
                        <td className="py-2.5 px-4 whitespace-nowrap">
                          <p className="text-xs font-medium text-stone-700">
                            {format(createdDate, 'MMM d, yyyy')}
                          </p>
                          <p className="text-[11px] text-stone-400">
                            {formatDistanceToNow(createdDate, { addSuffix: true })}
                          </p>
                        </td>
                        <td
                          className="py-2.5 px-4 text-right whitespace-nowrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="inline-flex items-center gap-1.5">
                            {report.treatment_plan_id && userId && (
                              <PrescriptionButton
                                treatmentPlanId={report.treatment_plan_id}
                                doctorId={userId}
                                patientId={report.patient_id}
                                sessionId={report.session_id}
                                size="sm"
                                showStatus={false}
                                className="h-7 px-2 text-xs"
                                onPrescriptionGenerated={onReload}
                              />
                            )}
                            <Button
                              size="sm"
                              variant="outline"
                              title="View Patient Profile"
                              onClick={() => onViewPatient(report.patient_id)}
                              className="h-7 w-7 p-0 border-slate-300 text-slate-700 hover:bg-slate-900 hover:text-white hover:border-slate-900 hover:shadow-sm transition-all duration-150"
                            >
                              <User className="w-3.5 h-3.5" />
                            </Button>
                            <Button
                              size="sm"
                              onClick={() => onViewReport(report)}
                              className="h-7 px-2.5 text-xs bg-slate-900 hover:bg-slate-700 hover:shadow-sm hover:-translate-y-[1px] active:translate-y-0 text-white gap-1 transition-all duration-150"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              Open
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 pb-2">
            {sortedReports.map((report) => {
              const meta = TYPE_META[report.report_type];
              const Icon = meta.icon;
              const score = getScoreValue(report);
              const { title, subtitle } = splitSummary(report.analysis_summary);
              const createdDate = new Date(report.created_at);

              return (
                <Card
                  key={`${report.report_type}-${report.id}`}
                  onClick={() => onViewReport(report)}
                  className="hover:shadow-md transition-all cursor-pointer border-slate-200 overflow-hidden group"
                >
                  <CardContent className="p-3.5">
                    <div className="flex items-start gap-3">
                      <img
                        src={meta.thumb}
                        alt={meta.label}
                        className="w-16 h-16 rounded-lg object-cover border border-slate-200 flex-shrink-0 bg-slate-50"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <Badge variant="outline" className={`${meta.badge} text-[11px] gap-1`}>
                            <Icon className="w-3 h-3" />
                            {meta.label}
                          </Badge>
                          <span className="text-[11px] text-slate-400">
                            {format(createdDate, 'MMM d')}
                          </span>
                        </div>
                        <h3 className="text-sm font-semibold text-slate-900 truncate mt-1.5 group-hover:text-slate-700 transition-colors">
                          {title}
                        </h3>
                        <p className="text-xs text-slate-500 truncate">{subtitle}</p>
                      </div>
                    </div>

                    <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <div
                          className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-semibold flex-shrink-0 ${meta.iconBg}`}
                        >
                          {getInitials(report.patient_name)}
                        </div>
                        <span className="text-xs font-medium text-slate-700 truncate">
                          {report.patient_name}
                        </span>
                      </div>

                      <div
                        className="flex items-center gap-1.5 flex-shrink-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {score !== null && (
                          <span className={`inline-flex items-center gap-1 text-xs font-semibold bg-slate-100 px-2 py-0.5 rounded-md ${getScoreTextClass(score)}`}>
                            <Activity className="w-3 h-3" />
                            {score}
                            {report.report_type === 'skin' ? '%' : ''}
                          </span>
                        )}
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => onViewPatient(report.patient_id)}
                          className="h-7 w-7 p-0 text-slate-700 hover:bg-slate-200 hover:text-slate-900 transition-all duration-150"
                          title="Patient Profile"
                        >
                          <User className="w-3.5 h-3.5" />
                        </Button>
                        <Button
                          size="sm"
                          onClick={() => onViewReport(report)}
                          className="h-7 px-2.5 text-xs bg-slate-900 hover:bg-slate-700 hover:shadow-sm hover:-translate-y-[1px] active:translate-y-0 text-white transition-all duration-150"
                        >
                          Open
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
