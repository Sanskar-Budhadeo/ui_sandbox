import React, { useEffect, useMemo, useRef } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { CheckCircle2, AlertTriangle, ArrowRight, Wand2, RefreshCw } from 'lucide-react';

export interface ColumnFieldSpec {
  key: string;
  label: string;
  required?: boolean;
  aliases: string[];
  description?: string;
}

interface Props {
  fileHeaders?: string[];
  detectedHeaders?: string[];
  fields: ColumnFieldSpec[];
  mapping?: Record<string, string>;
  initialMapping?: Record<string, string>;
  onMappingChange: (mapping: Record<string, string>) => void;
  sampleRows?: Record<string, any>[];
  rawRows?: Record<string, any>[];
  title?: string;
  description?: string;
  onProceed?: (mapping: Record<string, string>) => void;
  onCancel?: () => void;
}

const normalize = (s: string) => (s || '').toLowerCase().replace(/[^a-z0-9]/g, '');

/** Headers like "Referred By Name" / "Ref Patient Name" describe the referrer, never the patient. */
export const isReferralHeader = (clean: string) => /^(ref|referr|referral|referred|refby|reference)/.test(clean) || clean.includes('referr') || clean.includes('referredby');
const isReferralField = (key: string) => /^(reference|referredBy)/.test(key);

export const autoMatchHeaders = (
  fileHeaders: string[],
  fields: ColumnFieldSpec[],
): Record<string, string> => {
  const result: Record<string, string> = {};
  const allHeaders = (fileHeaders || []).map((h) => ({
    original: h,
    clean: normalize(h),
  }));

  for (const fieldSpec of fields) {
    const field = fieldSpec;
    const targetClean = normalize(field.label);
    const normalizedFileHeaders = allHeaders.filter((h) => isReferralField(field.key) || !isReferralHeader(h.clean));
    const aliasCleans = field.aliases.map(normalize);

    // Exact match on label
    const exact = normalizedFileHeaders.find((h) => h.clean === targetClean);
    if (exact) {
      result[field.key] = exact.original;
      continue;
    }

    // Exact match on any alias
    const aliasMatch = normalizedFileHeaders.find((h) => aliasCleans.includes(h.clean));
    if (aliasMatch) {
      result[field.key] = aliasMatch.original;
      continue;
    }

    // Substring match
    const subMatch = normalizedFileHeaders.find(
      (h) =>
        h.clean.includes(targetClean) ||
        targetClean.includes(h.clean) ||
        aliasCleans.some((a) => h.clean.includes(a) || a.includes(h.clean)),
    );
    if (subMatch) {
      result[field.key] = subMatch.original;
      continue;
    }

    // Token overlap match for fuzzy matching like "Type Name *" to "Type Name"
    const fieldTokens = targetClean.split(/(?:_|\s)+/).filter((t) => t.length > 2);
    const tokenMatch = normalizedFileHeaders.find((h) =>
      fieldTokens.some((token) => h.clean.includes(token))
    );
    if (tokenMatch) {
      result[field.key] = tokenMatch.original;
    }
  }

  return result;
};

export const ExcelColumnMapper: React.FC<Props> = ({
  fileHeaders,
  detectedHeaders,
  fields,
  mapping,
  initialMapping,
  onMappingChange,
  sampleRows,
  rawRows,
  title = 'Map Spreadsheet Columns',
  description = 'Match each system field with the corresponding column from your uploaded file.',
  onProceed,
  onCancel,
}) => {
  const activeHeaders = useMemo(() => fileHeaders || detectedHeaders || [], [fileHeaders, detectedHeaders]);
  const activeMapping = useMemo(() => mapping || initialMapping || {}, [mapping, initialMapping]);
  const activeRows = useMemo(() => sampleRows || rawRows || [], [sampleRows, rawRows]);

  // Auto-map once per header set. Guarded by a signature ref so an empty
  // auto-match result cannot retrigger the effect in a loop.
  const autoMappedSignature = useRef<string | null>(null);
  useEffect(() => {
    if (activeHeaders.length === 0) return;
    const signature = activeHeaders.join('||');
    if (autoMappedSignature.current === signature) return;
    const currentKeys = Object.keys(activeMapping).filter((k) => activeMapping[k]);
    autoMappedSignature.current = signature;
    if (currentKeys.length === 0) {
      onMappingChange(autoMatchHeaders(activeHeaders, fields));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeHeaders]);

  const handleResetAuto = () => {
    const auto = autoMatchHeaders(activeHeaders, fields);
    onMappingChange(auto);
  };

  const requiredFields = useMemo(() => fields.filter((f) => f.required), [fields]);
  const missingRequired = useMemo(
    () => requiredFields.filter((f) => !activeMapping[f.key]),
    [requiredFields, activeMapping],
  );

  const previewSample = useMemo(() => activeRows.slice(0, 4), [activeRows]);

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h4 className="text-sm font-semibold flex items-center gap-1.5">
            <Wand2 className="w-4 h-4 text-primary" /> {title}
          </h4>
          <p className="text-xs text-muted-foreground mt-0.5">{description}</p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleResetAuto}
          className="h-7 text-xs gap-1"
        >
          <RefreshCw className="w-3 h-3" /> Auto-match
        </Button>
      </div>

      {missingRequired.length > 0 ? (
        <div className="p-2.5 rounded-md bg-amber-500/10 border border-amber-500/30 text-amber-800 dark:text-amber-200 text-xs flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0" />
          <span>
            Please map the required field(s):{' '}
            <strong>{missingRequired.map((f) => f.label).join(', ')}</strong>
          </span>
        </div>
      ) : (
        <div className="p-2 rounded-md bg-emerald-500/10 border border-emerald-500/30 text-emerald-800 dark:text-emerald-200 text-xs flex items-center gap-1.5">
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
          <span>All required columns are mapped and ready.</span>
        </div>
      )}

      {/* Grid of mapping dropdowns */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[340px] overflow-y-auto pr-1">
        {fields.map((f) => {
          const selected = activeMapping[f.key] || '';
          const isMapped = Boolean(selected);

          return (
            <div
              key={f.key}
              className={`p-2.5 rounded-lg border text-xs transition-colors ${
                isMapped
                  ? 'bg-background border-input'
                  : f.required
                  ? 'bg-destructive/5 border-destructive/30'
                  : 'bg-muted/30 border-muted'
              }`}
            >
              <div className="flex items-center justify-between mb-1.5">
                <Label htmlFor={`col-${f.key}`} className="text-xs font-medium flex items-center gap-1">
                  {f.label}
                  {f.required && <span className="text-destructive font-bold">*</span>}
                </Label>
                {isMapped ? (
                  <Badge variant="outline" className="text-[10px] h-4 bg-emerald-50 text-emerald-700 border-emerald-200">
                    Mapped
                  </Badge>
                ) : f.required ? (
                  <Badge variant="destructive" className="text-[10px] h-4">
                    Required
                  </Badge>
                ) : (
                  <span className="text-[10px] text-muted-foreground">Optional</span>
                )}
              </div>

              {f.description && (
                <p className="text-[10px] text-muted-foreground mb-1.5 line-clamp-1">{f.description}</p>
              )}

              <select
                id={`col-${f.key}`}
                value={selected || '__none__'}
                onChange={(e) => {
                  const val = e.target.value === '__none__' ? '' : e.target.value;
                  onMappingChange({ ...activeMapping, [f.key]: val });
                }}
                className="w-full h-8 px-2 rounded-md border border-input bg-background text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
              >
                <option value="__none__">— Not mapped / Skip —</option>
                {activeHeaders.map((hdr) => (
                  <option key={hdr} value={hdr}>
                    Column: &quot;{hdr}&quot;
                  </option>
                ))}
              </select>
            </div>
          );
        })}
      </div>

      {/* Live Sample Preview Table */}
      {previewSample.length > 0 && (
        <Card className="border shadow-none">
          <CardHeader className="py-2 px-3 border-b bg-muted/40">
            <CardTitle className="text-xs font-semibold flex items-center gap-1.5">
              Live Preview with Mapped Columns (First {previewSample.length} rows)
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0 overflow-x-auto max-h-44">
            <Table className="text-xs">
              <TableHeader>
                <TableRow>
                  {fields
                    .filter((f) => activeMapping[f.key])
                    .map((f) => (
                      <TableHead key={f.key} className="py-1.5 px-2 text-[11px] font-semibold whitespace-nowrap">
                        {f.label}
                        <span className="block font-normal text-[9px] text-muted-foreground truncate max-w-[120px]">
                          from &quot;{activeMapping[f.key]}&quot;
                        </span>
                      </TableHead>
                    ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {previewSample.map((row, idx) => (
                  <TableRow key={idx}>
                    {fields
                      .filter((f) => activeMapping[f.key])
                      .map((f) => {
                        const cellVal = row[activeMapping[f.key]];
                        const display = cellVal !== undefined && cellVal !== null ? String(cellVal) : '—';
                        return (
                          <TableCell key={f.key} className="py-1.5 px-2 text-[11px] whitespace-nowrap">
                            {display || <span className="text-muted-foreground">—</span>}
                          </TableCell>
                        );
                      })}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* Optional action buttons */}
      {onProceed && (
        <div className="flex items-center justify-between pt-2 border-t">
          {onCancel ? (
            <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
              Cancel
            </Button>
          ) : <div />}
          <Button
            type="button"
            size="sm"
            disabled={missingRequired.length > 0}
            onClick={() => onProceed(activeMapping)}
            className="gap-1.5"
          >
            Continue with Mapped Columns <ArrowRight className="w-3.5 h-3.5" />
          </Button>
        </div>
      )}
    </div>
  );
};
export default ExcelColumnMapper;
