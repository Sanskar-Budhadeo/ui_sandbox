import React from 'react';
import { FileText, Loader2, Mic, Paperclip, Square } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';
import { SECTION_TEMPLATES } from '../sectionTemplates';
import { SectionAttachments, SectionAttachmentCount } from '../SectionAttachments';
import { SectionDropZone } from '../SectionDropZone';
import type { CaseSheetData } from '../index';
import type { ScribeSection } from '@/doctor/hooks/useVoiceCaseSheet';

interface ClinicalFieldGroupProps {
  section?: ScribeSection | string;
  field?: keyof CaseSheetData;
  label: string;
  description?: string;
  required?: boolean;
  caseSheet: CaseSheetData;
  onUpdate: (updates: Partial<CaseSheetData>) => void;
  onUploadClick?: (section: string) => void;
  onFilesDrop?: (section: string, files: File[]) => void | Promise<void>;
  activeSection?: ScribeSection | null;
  isTranscribing?: boolean;
  isRecording?: boolean;
  recordingDuration?: number;
  onScribeClick?: (section: ScribeSection) => void;
  showTemplates?: boolean;
  showAttachments?: boolean;
  showScribe?: boolean;
  className?: string;
  children: React.ReactNode;
}

export const ClinicalFieldGroup: React.FC<ClinicalFieldGroupProps> = ({
  section,
  field,
  label,
  description,
  required,
  caseSheet,
  onUpdate,
  onUploadClick,
  onFilesDrop,
  activeSection,
  isTranscribing = false,
  isRecording = false,
  recordingDuration = 0,
  onScribeClick,
  showTemplates = true,
  showAttachments = true,
  showScribe = true,
  className,
  children,
}) => {
  const snippets = section ? SECTION_TEMPLATES[section] || [] : [];
  const isThisRecording = Boolean(section && activeSection === section && isRecording);
  const isThisTranscribing = Boolean(section && activeSection === section && isTranscribing);

  const insertSnippet = (snippet: string) => {
    if (!field) return;
    const current = (caseSheet as any)[field];
    if (Array.isArray(current)) {
      onUpdate({ [field]: [...current, snippet] } as any);
    } else {
      const text = (current as string) || '';
      onUpdate({ [field]: text ? `${text}\n${snippet}` : snippet } as any);
    }
  };

  const inner = (
    <div
      className={cn(
        'group rounded-2xl border border-border/80 bg-card p-4 sm:p-5 transition-colors hover:border-emerald-500/35 shadow-xs',
        isThisRecording && 'border-rose-500/60 ring-1 ring-rose-500/20',
        className,
      )}
    >
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2 mb-3">
        <div className="min-w-0">
          <Label className="text-sm font-semibold text-foreground inline-flex items-center gap-1.5">
            <span>{label}</span>
            {required && (
              <span className="text-emerald-600 dark:text-emerald-400 text-xs font-bold" title="Key clinical field">
                *
              </span>
            )}
          </Label>
          {description && (
            <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">{description}</p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1 shrink-0">
          {showTemplates && snippets.length > 0 && field && (
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="min-h-[40px] lg:min-h-[30px] px-2.5 text-xs font-medium text-muted-foreground hover:text-foreground rounded-lg"
                  title="Insert clinical template"
                >
                  <FileText className="h-3.5 w-3.5 mr-1 text-emerald-600 dark:text-emerald-400" />
                  Templates
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-80 p-1.5" align="end">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground px-2 py-1">
                  Quick snippets
                </div>
                <div className="flex flex-col gap-0.5 max-h-60 overflow-y-auto">
                  {snippets.map((s, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => insertSnippet(s)}
                      className="text-left text-xs px-2.5 py-2 rounded-md hover:bg-emerald-500/10 transition-colors leading-relaxed"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </PopoverContent>
            </Popover>
          )}

          {showAttachments && section && onUploadClick && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="min-h-[40px] lg:min-h-[30px] px-2.5 text-xs font-medium text-muted-foreground hover:text-foreground rounded-lg"
              title="Attach file to this section"
              onClick={() => onUploadClick(section)}
            >
              <Paperclip className="h-3.5 w-3.5 mr-1" />
              Attach
              <SectionAttachmentCount caseSheetId={caseSheet.id} section={section} />
            </Button>
          )}

          {showScribe && section && onScribeClick && (
            <Button
              type="button"
              variant={isThisRecording ? 'destructive' : 'ghost'}
              size="sm"
              disabled={isThisTranscribing}
              onClick={() => onScribeClick(section as ScribeSection)}
              className={cn(
                'min-h-[40px] lg:min-h-[30px] px-2.5 text-xs font-medium rounded-lg',
                !isThisRecording &&
                  'text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/10 hover:text-emerald-800 dark:hover:text-emerald-300',
              )}
              title={isThisRecording ? 'Stop dictation' : 'Dictate into this field'}
            >
              {isThisTranscribing ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 mr-1 animate-spin" />
                  Transcribing
                </>
              ) : isThisRecording ? (
                <>
                  <Square className="h-3 w-3 mr-1 fill-current" />
                  {recordingDuration}s
                </>
              ) : (
                <>
                  <Mic className="h-3.5 w-3.5 mr-1" />
                  Dictate
                </>
              )}
            </Button>
          )}
        </div>
      </div>

      {children}

      {showAttachments && section && (
        <SectionAttachments caseSheetId={caseSheet.id} section={section} />
      )}
    </div>
  );

  if (showAttachments && section && onFilesDrop) {
    return (
      <SectionDropZone
        section={section}
        sectionLabel={label}
        enabled={Boolean(caseSheet.id)}
        onFiles={onFilesDrop}
      >
        {inner}
      </SectionDropZone>
    );
  }

  return inner;
};
