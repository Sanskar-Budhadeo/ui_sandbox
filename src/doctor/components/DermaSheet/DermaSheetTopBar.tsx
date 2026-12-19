import React from 'react';
import {
  ArrowLeft,
  Camera,
  Check,
  ClipboardList,
  Download,
  FileSignature,
  FlaskConical,
  HeartPulse,
  History,
  Home,
  Loader2,
  Lock,
  Menu,
  MessageCircle,
  Mic,
  MoreHorizontal,
  PanelRight,
  Pill,
  Printer,
  Save,
  Scale,
  Sparkles,
  Unlock,
  UserRound,
  X,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { DocLanguageSelect } from '@/components/shared/DocLanguageSelect';
import type { PatientInfo } from './index';

interface DermaSheetTopBarProps {
  patientInfo: PatientInfo;
  patientAge: number | null;
  caseSheetNumber?: string;
  status: string;
  isFinalised: boolean;
  locked: boolean;
  procedureName?: string;
  primaryDiagnosis?: string;
  saving: boolean;
  dirty: boolean;
  autosaveFailed: boolean;
  lastSavedAt: Date | null;
  isDownloadingPdf: boolean;
  aiOpen?: boolean;
  rightPanelOpen?: boolean;
  panelsLocked?: boolean;
  printingRx?: boolean;
  hasCaseSheetId?: boolean;
  onOpenMobileNav?: () => void;
  onGoHome?: () => void;
  onGoProfile?: () => void;
  onClose?: () => void;
  onSave: () => void;
  onSign: () => void;
  onPrint: () => void;
  onDownloadPdf: () => void;
  onOpenQuickRx: () => void;
  onOpenLabOrder: () => void;
  onCapturePhoto?: () => void;
  onToggleAI?: () => void;
  onToggleRightPanel?: () => void;
  onStartScribe?: () => void;
  onOpenShare?: () => void;
  onOpenHistory?: () => void;
  onOpenIntake?: () => void;
  onOpenPackageConsents?: () => void;
  onPrintLatestRx?: () => void;
  onOpenVitals?: () => void;
  onOpenBcaUpload?: () => void;
  onTogglePanelLock?: () => void;
}

export const DermaSheetTopBar: React.FC<DermaSheetTopBarProps> = ({
  patientInfo,
  patientAge,
  caseSheetNumber,
  status,
  isFinalised,
  locked,
  procedureName,
  primaryDiagnosis,
  saving,
  dirty,
  autosaveFailed,
  lastSavedAt,
  isDownloadingPdf,
  aiOpen,
  rightPanelOpen,
  panelsLocked,
  printingRx,
  hasCaseSheetId,
  onOpenMobileNav,
  onGoHome,
  onGoProfile,
  onClose,
  onSave,
  onSign,
  onPrint,
  onDownloadPdf,
  onOpenQuickRx,
  onOpenLabOrder,
  onCapturePhoto,
  onToggleAI,
  onToggleRightPanel,
  onStartScribe,
  onOpenShare,
  onOpenHistory,
  onOpenIntake,
  onOpenPackageConsents,
  onPrintLatestRx,
  onOpenVitals,
  onOpenBcaUpload,
  onTogglePanelLock,
}) => {
  const initials =
    patientInfo.full_name
      ?.split(' ')
      .map((n) => n[0])
      .join('')
      .slice(0, 2)
      .toUpperCase() || 'P';

  const allergyCount = patientInfo.allergies?.length ?? 0;
  const isCockpitOpen = rightPanelOpen ?? aiOpen;
  const handleCockpitToggle = onToggleRightPanel || onToggleAI;

  return (
    <header className="shrink-0 min-h-[60px] py-1.5 bg-[#0a0a0a] text-white border-b border-emerald-500/20 px-2.5 sm:px-4 flex items-center justify-between gap-2 sm:gap-3">
      {/* Left: Navigation + Patient Identity */}
      <div className="flex items-center gap-2 min-w-0 flex-1">
        {onOpenMobileNav && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={onOpenMobileNav}
            className="lg:hidden min-h-[44px] min-w-[44px] sm:min-h-[48px] sm:min-w-[48px] shrink-0 text-white/80 hover:text-emerald-400 hover:bg-white/10 rounded-xl"
            aria-label="Open section menu"
          >
            <Menu className="h-5 w-5" />
          </Button>
        )}

        {(onGoHome || onClose) && (
          <Tooltip delayDuration={200}>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={onClose || onGoHome}
                className="min-h-[44px] min-w-[44px] lg:min-h-[36px] lg:min-w-[36px] shrink-0 text-white/80 hover:text-emerald-400 hover:bg-white/10 rounded-xl"
                aria-label="Back"
              >
                <ArrowLeft className="h-4 w-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="bottom" className="text-xs">
              {onClose ? 'Save & close case sheet' : 'Back'}
            </TooltipContent>
          </Tooltip>
        )}

        <Avatar className="h-9 w-9 shrink-0 border border-emerald-500/40 ring-2 ring-emerald-500/15">
          {patientInfo.avatar_url && (
            <AvatarImage src={patientInfo.avatar_url} alt={patientInfo.full_name} />
          )}
          <AvatarFallback className="bg-emerald-500/15 text-emerald-300 text-xs font-semibold">
            {initials}
          </AvatarFallback>
        </Avatar>

        <div className="min-w-0 flex flex-col">
          <div className="flex items-center gap-2 min-w-0">
            {onGoProfile ? (
              <button
                type="button"
                onClick={onGoProfile}
                className="text-sm font-semibold text-white hover:text-emerald-400 truncate transition-colors text-left"
                title="Open patient profile"
              >
                {patientInfo.full_name}
              </button>
            ) : (
              <span className="text-sm font-semibold text-white truncate">
                {patientInfo.full_name}
              </span>
            )}

            {caseSheetNumber && (
              <span className="hidden sm:inline-flex text-[11px] font-mono text-emerald-300 bg-emerald-500/10 px-1.5 py-0.5 rounded border border-emerald-500/25 shrink-0">
                {caseSheetNumber}
              </span>
            )}

            <Badge
              variant="outline"
              className={cn(
                'hidden md:inline-flex text-[10px] h-5 px-2 font-medium capitalize shrink-0',
                status === 'signed' || status === 'completed'
                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                  : 'bg-amber-500/15 text-amber-300 border-amber-500/35',
              )}
            >
              {status === 'signed' ? 'Signed' : status.replace(/_/g, ' ')}
            </Badge>

            {allergyCount > 0 && (
              <Tooltip delayDuration={150}>
                <TooltipTrigger asChild>
                  <Badge
                    variant="outline"
                    className="hidden xl:inline-flex text-[10px] h-5 px-1.5 bg-rose-500/15 text-rose-300 border-rose-500/40 shrink-0 cursor-default"
                  >
                    {allergyCount === 1
                      ? `Allergy: ${patientInfo.allergies![0]}`
                      : `${allergyCount} Allergies`}
                  </Badge>
                </TooltipTrigger>
                <TooltipContent side="bottom" className="text-xs">
                  Allergies: {patientInfo.allergies?.join(', ')}
                </TooltipContent>
              </Tooltip>
            )}

            {procedureName && (
              <span className="hidden 2xl:inline-flex text-[11px] text-emerald-300 bg-emerald-500/10 px-2 py-0.5 rounded-md border border-emerald-500/25 truncate max-w-[160px]">
                {procedureName}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 text-[11px] text-white/65 leading-none mt-1">
            <span className="truncate">
              {[patientAge !== null ? `${patientAge}y` : null, patientInfo.gender]
                .filter(Boolean)
                .join(' · ') || 'Patient'}
            </span>
            <span className="hidden sm:inline text-white/25">•</span>
            <span
              className={cn(
                'hidden sm:inline font-medium',
                autosaveFailed
                  ? 'text-rose-400'
                  : saving || dirty
                    ? 'text-amber-300'
                    : 'text-emerald-400/90',
              )}
            >
              {autosaveFailed
                ? 'Save failed'
                : saving
                  ? 'Saving…'
                  : dirty
                    ? 'Unsaved changes'
                    : lastSavedAt
                      ? `Saved ${lastSavedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
                      : 'Ready'}
            </span>
          </div>
        </div>
      </div>

      {/* Right: Primary Emerald Noir Clinical Actions */}
      <div className="flex items-center gap-1.5 shrink-0">
        {onStartScribe && (
          <Tooltip delayDuration={200}>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onStartScribe}
                className="hidden sm:inline-flex min-h-[44px] md:min-h-[48px] lg:min-h-[36px] px-3 gap-1.5 text-xs border-emerald-500/35 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25 hover:text-emerald-200 rounded-xl"
              >
                <Mic className="h-3.5 w-3.5" />
                <span className="hidden xl:inline">Voice Scribe</span>
                <span className="xl:hidden">Scribe</span>
              </Button>
            </TooltipTrigger>
            <TooltipContent side="bottom" className="text-xs">
              Start Consultation Voice Scribe (Ctrl+M)
            </TooltipContent>
          </Tooltip>
        )}

        {onCapturePhoto && (
          <Tooltip delayDuration={200}>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onCapturePhoto}
                disabled={locked}
                className="hidden md:inline-flex min-h-[48px] lg:min-h-[36px] px-2.5 gap-1.5 text-xs border-white/15 bg-white/5 text-white/85 hover:bg-white/10 hover:text-white rounded-xl"
              >
                <Camera className="h-3.5 w-3.5 text-emerald-400" />
                <span className="hidden 2xl:inline">Capture Photo</span>
              </Button>
            </TooltipTrigger>
            <TooltipContent side="bottom" className="text-xs">
              Capture clinical lesion photo to Examination
            </TooltipContent>
          </Tooltip>
        )}

        <Tooltip delayDuration={200}>
          <TooltipTrigger asChild>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onOpenQuickRx}
              className="hidden sm:inline-flex min-h-[44px] md:min-h-[48px] lg:min-h-[36px] px-2.5 gap-1.5 text-xs border-white/15 bg-white/5 text-white/90 hover:bg-white/10 hover:text-white rounded-xl relative"
            >
              <Pill className="h-3.5 w-3.5 text-emerald-400" />
              <span className="hidden lg:inline">Prescribe Rx</span>
              {primaryDiagnosis?.trim() && (
                <span
                  className="h-2 w-2 rounded-full bg-emerald-400 ring-2 ring-[#0a0a0a]"
                  title="Diagnosis-to-drug auto-fill ready"
                />
              )}
            </Button>
          </TooltipTrigger>
          <TooltipContent side="bottom" className="text-xs">
            {primaryDiagnosis?.trim()
              ? `Prescribe Rx — Auto-match for "${primaryDiagnosis}" (Ctrl+R)`
              : 'Prescribe Rx (Ctrl+R)'}
          </TooltipContent>
        </Tooltip>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onOpenLabOrder}
          title="Lab Orders (Ctrl+L)"
          className="hidden lg:inline-flex min-h-[36px] px-2.5 gap-1.5 text-xs border-white/15 bg-white/5 text-white/85 hover:bg-white/10 hover:text-white rounded-xl"
        >
          <FlaskConical className="h-3.5 w-3.5 text-white/70" />
          <span>Lab</span>
        </Button>

        {handleCockpitToggle && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleCockpitToggle}
            title="Toggle Journey & MediKno AI Panel"
            className={cn(
              'hidden sm:inline-flex min-h-[44px] md:min-h-[48px] lg:min-h-[36px] px-2.5 gap-1.5 text-xs rounded-xl transition-colors',
              isCockpitOpen
                ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/45 hover:bg-emerald-500/30'
                : 'border-white/15 bg-white/5 text-white/85 hover:bg-white/10 hover:text-white',
            )}
          >
            <PanelRight className="h-3.5 w-3.5 text-emerald-400 hidden xl:inline" />
            <Sparkles className="h-3.5 w-3.5 text-emerald-400 xl:hidden" />
            <span className="hidden lg:inline">Journey &amp; AI</span>
          </Button>
        )}

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onPrint}
          title="Print Case Sheet"
          className="hidden xl:inline-flex min-h-[36px] px-2.5 gap-1.5 text-xs border-white/15 bg-white/5 text-white/85 hover:bg-white/10 hover:text-white rounded-xl"
        >
          <Printer className="h-3.5 w-3.5 text-white/70" />
        </Button>

        <div className="h-5 w-px bg-white/15 mx-0.5 hidden sm:block" />

        {!locked && (
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onSave}
              disabled={saving}
              title="Save Case Sheet (Ctrl+S)"
              className="min-h-[44px] md:min-h-[48px] lg:min-h-[36px] px-3 gap-1.5 text-xs border-white/20 bg-white/5 text-white hover:bg-white/15 rounded-xl"
            >
              {saving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-400" />
              ) : (
                <Save className="h-3.5 w-3.5 text-emerald-400" />
              )}
              <span className="hidden sm:inline">{saving ? 'Saving' : 'Save'}</span>
            </Button>

            <Button
              type="button"
              size="sm"
              onClick={onSign}
              title="Sign & Finish Visit (Ctrl+Shift+S)"
              className="min-h-[44px] md:min-h-[48px] lg:min-h-[36px] px-3.5 gap-1.5 text-xs bg-emerald-500 hover:bg-emerald-400 text-[#0a0a0a] font-semibold shadow-none rounded-xl"
            >
              <Check className="h-3.5 w-3.5" />
              <span>{isFinalised ? 'Re-sign' : 'Finish Visit'}</span>
            </Button>
          </>
        )}

        {/* Overflow menu for secondary utilities & portal links */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="min-h-[44px] min-w-[44px] md:min-h-[48px] md:min-w-[48px] lg:min-h-[36px] lg:min-w-[36px] text-white/80 hover:text-emerald-400 hover:bg-white/10 rounded-xl"
              aria-label="More actions"
            >
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-60">
            <DropdownMenuLabel className="text-[11px] font-medium text-muted-foreground">
              Clinical Actions
            </DropdownMenuLabel>
            {onStartScribe && (
              <DropdownMenuItem onClick={onStartScribe} className="sm:hidden min-h-[44px]">
                <Mic className="h-4 w-4 mr-2 text-emerald-600" /> Start Voice Scribe
              </DropdownMenuItem>
            )}
            {onCapturePhoto && (
              <DropdownMenuItem onClick={onCapturePhoto} disabled={locked} className="md:hidden min-h-[44px]">
                <Camera className="h-4 w-4 mr-2 text-emerald-600" /> Capture Clinical Photo
              </DropdownMenuItem>
            )}
            <DropdownMenuItem onClick={onOpenQuickRx} className="sm:hidden min-h-[44px]">
              <Pill className="h-4 w-4 mr-2 text-emerald-600" /> Prescribe Rx
            </DropdownMenuItem>
            <DropdownMenuItem onClick={onOpenLabOrder} className="lg:hidden min-h-[44px]">
              <FlaskConical className="h-4 w-4 mr-2" /> Order Lab Test
            </DropdownMenuItem>
            {handleCockpitToggle && (
              <DropdownMenuItem onClick={handleCockpitToggle} className="sm:hidden min-h-[44px]">
                <Sparkles className="h-4 w-4 mr-2 text-emerald-600" /> Journey &amp; AI Assistant
              </DropdownMenuItem>
            )}

            <DropdownMenuSeparator className="lg:hidden" />
            <DropdownMenuLabel className="text-[11px] font-medium text-muted-foreground">
              Document &amp; Share
            </DropdownMenuLabel>
            <DropdownMenuItem onClick={onPrint} className="min-h-[40px]">
              <Printer className="h-3.5 w-3.5 mr-2" /> Print Case Sheet
            </DropdownMenuItem>
            <DropdownMenuItem onClick={onDownloadPdf} disabled={isDownloadingPdf} className="min-h-[40px]">
              <Download className="h-3.5 w-3.5 mr-2" />
              {isDownloadingPdf ? 'Generating PDF…' : 'Download PDF'}
            </DropdownMenuItem>
            {onOpenShare && hasCaseSheetId && (
              <DropdownMenuItem onClick={onOpenShare} className="min-h-[40px]">
                <MessageCircle className="h-3.5 w-3.5 mr-2" /> Share via WhatsApp
              </DropdownMenuItem>
            )}
            <div className="px-2 py-1.5 flex items-center justify-between">
              <span className="text-xs text-muted-foreground">Language</span>
              <DocLanguageSelect />
            </div>

            <DropdownMenuSeparator />
            <DropdownMenuLabel className="text-[11px] font-medium text-muted-foreground">
              Quick Tools
            </DropdownMenuLabel>
            {onOpenVitals && (
              <DropdownMenuItem onClick={onOpenVitals} className="min-h-[40px]">
                <HeartPulse className="h-3.5 w-3.5 mr-2" /> Capture Vitals
              </DropdownMenuItem>
            )}
            {onOpenBcaUpload && (
              <DropdownMenuItem onClick={onOpenBcaUpload} className="min-h-[40px]">
                <Scale className="h-3.5 w-3.5 mr-2" /> Upload BCA Report
              </DropdownMenuItem>
            )}
            {onPrintLatestRx && (
              <DropdownMenuItem onClick={onPrintLatestRx} disabled={printingRx} className="min-h-[40px]">
                <Printer className="h-3.5 w-3.5 mr-2" /> Print Latest Prescription
              </DropdownMenuItem>
            )}
            {onTogglePanelLock && (
              <DropdownMenuItem onClick={onTogglePanelLock} className="min-h-[40px]">
                {panelsLocked ? <Lock className="h-3.5 w-3.5 mr-2" /> : <Unlock className="h-3.5 w-3.5 mr-2" />}
                {panelsLocked ? 'Unlock Panel State' : 'Lock Panel State'}
              </DropdownMenuItem>
            )}

            <DropdownMenuSeparator />
            <DropdownMenuLabel className="text-[11px] font-medium text-muted-foreground">
              Patient Context
            </DropdownMenuLabel>
            {onOpenHistory && (
              <DropdownMenuItem onClick={onOpenHistory} className="min-h-[40px]">
                <History className="h-3.5 w-3.5 mr-2" /> Complete History
              </DropdownMenuItem>
            )}
            {onOpenIntake && (
              <DropdownMenuItem onClick={onOpenIntake} className="min-h-[40px]">
                <ClipboardList className="h-3.5 w-3.5 mr-2" /> View Intake Form
              </DropdownMenuItem>
            )}
            {onOpenPackageConsents && (
              <DropdownMenuItem onClick={onOpenPackageConsents} className="min-h-[40px]">
                <FileSignature className="h-3.5 w-3.5 mr-2" /> Package Consents
              </DropdownMenuItem>
            )}
            {onGoProfile && (
              <DropdownMenuItem onClick={onGoProfile} className="min-h-[40px]">
                <UserRound className="h-3.5 w-3.5 mr-2" /> Open Patient Profile
              </DropdownMenuItem>
            )}
            {onGoHome && (
              <DropdownMenuItem onClick={onGoHome} className="min-h-[40px]">
                <Home className="h-3.5 w-3.5 mr-2" /> Portal Home
              </DropdownMenuItem>
            )}
            {onClose && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={onClose} className="text-destructive focus:text-destructive min-h-[40px]">
                  <X className="h-3.5 w-3.5 mr-2" /> Save &amp; Close
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
};
