import React, { useMemo, useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Input } from '@/components/ui/input';
import { familyResolutionComplete } from '@/clinic-admin/lib/patientFamilyReview';
import { Card, CardContent } from '@/components/ui/card';
import {
  Users,
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  UserCheck,
  UserPlus,
  UserX,
  ShieldAlert,
  FastForward,
} from 'lucide-react';
import {
  ClassifiedPatientRow,
  FamilyRelationType,
  RowReviewResolution,
  SharedPhoneResolution,
} from '@/clinic-admin/lib/patientImportDeduplicator';

export interface PatientFamilyReviewDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  reviewRows: ClassifiedPatientRow[];
  initialResolutions?: Map<number, RowReviewResolution>;
  onApplyResolutions: (resolutions: Map<number, RowReviewResolution>) => void;
}

export const RELATION_OPTIONS: { value: FamilyRelationType; label: string }[] = [
  { value: 'spouse', label: 'Spouse' },
  { value: 'parent', label: 'Parent' },
  { value: 'child', label: 'Child' },
  { value: 'sibling', label: 'Sibling' },
  { value: 'guardian', label: 'Guardian' },
  { value: 'other', label: 'Other' },
];

const PAGE_SIZE = 5;

export const PatientFamilyReviewDialog: React.FC<PatientFamilyReviewDialogProps> = ({
  open,
  onOpenChange,
  reviewRows,
  initialResolutions,
  onApplyResolutions,
}) => {
  const [resolutions, setResolutions] = useState<Map<number, RowReviewResolution>>(() => {
    return new Map(initialResolutions || []);
  });
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(PAGE_SIZE);
  const [filterMode, setFilterMode] = useState<'all' | 'unresolved' | 'resolved'>('all');
  const [search, setSearch] = useState('');
  const listRef = React.useRef<HTMLDivElement>(null);

  // Sync initialResolutions if changed from parent
  React.useEffect(() => {
    if (initialResolutions) {
      setResolutions(new Map(initialResolutions));
    }
  }, [initialResolutions]);

  const handleResolutionChange = (
    rowIndex: number,
    resolution: SharedPhoneResolution,
    extra?: { relatedPatientId?: string; relatedRowIndex?: number; relatedPatientName?: string; relationType?: FamilyRelationType }
  ) => {
    setResolutions((prev) => {
      const next = new Map(prev);
      const existing = next.get(rowIndex) || { resolution };
      next.set(rowIndex, {
        ...existing,
        resolution,
        ...extra,
      });
      return next;
    });
  };

  // Determine if a row has a complete and valid resolution
  const isRowResolved = (r: ClassifiedPatientRow): boolean => {
    return familyResolutionComplete(r, resolutions);
  };

  const resolvedCount = useMemo(() => {
    return reviewRows.filter(isRowResolved).length;
  }, [reviewRows, resolutions]);

  const remainingCount = reviewRows.length - resolvedCount;
  const allResolved = resolvedCount === reviewRows.length && reviewRows.length > 0;

  // Batch action handlers
  const handleBatchResolveAllFamily = () => {
    setResolutions((prev) => {
      const next = new Map(prev);
      reviewRows.forEach((row) => {
        const candidates = row.matchedCandidates || [];
        if (candidates.length > 0) {
          const selectedCandidate = candidates[0];
          const existing = next.get(row.index);
          next.set(row.index, {
            resolution: 'new_family_member',
            relatedPatientId: existing?.relatedPatientId || selectedCandidate.profileId,
            relatedPatientName: existing?.relatedPatientName || selectedCandidate.name,
            relationType: existing?.relationType || 'other',
          });
        } else {
          const anchor = Math.min(row.index, ...(row.sheetMatches || []).map(s => s.index));
          const member = row.sheetMatches?.find(s => s.index === anchor);
          next.set(row.index, member ? {
            resolution: 'new_family_member', relatedRowIndex: member.index,
            relatedPatientName: member.name, relationType: 'other',
          } : { resolution: 'unrelated_new_profile' });
        }
      });
      return next;
    });
  };

  const handleBatchSkipAll = () => {
    setResolutions((prev) => {
      const next = new Map(prev);
      reviewRows.forEach((row) => {
        next.set(row.index, {
          resolution: 'skip_row',
        });
      });
      return next;
    });
  };

  const handleBatchResolveAllUnrelated = () => {
    setResolutions((prev) => {
      const next = new Map(prev);
      reviewRows.forEach((row) => {
        next.set(row.index, {
          resolution: 'unrelated_new_profile',
        });
      });
      return next;
    });
  };

  const filteredRows = useMemo(() => {
    const query = search.trim().toLowerCase();
    const matches = reviewRows.filter(r => !query || [r.name, r.clinicPatientId, r.phone, String(r.index)].some(v => v?.toLowerCase().includes(query)));
    if (filterMode === 'resolved') {
      return matches.filter(isRowResolved);
    }
    if (filterMode === 'unresolved') {
      return matches.filter((r) => !isRowResolved(r));
    }
    return matches;
  }, [reviewRows, filterMode, resolutions, search]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / pageSize));
  React.useEffect(() => { setCurrentPage(p => Math.min(p, totalPages)); }, [totalPages]);
  React.useEffect(() => { listRef.current?.scrollTo({ top: 0 }); }, [currentPage, filterMode, search]);
  const paginatedRows = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredRows.slice(start, start + pageSize);
  }, [filteredRows, currentPage, pageSize]);

  // Link every row sharing one phone to a single main member (existing clinic patient first, else earliest sheet row).
  const phoneKey = (p?: string) => String(p || '').replace(/\D+/g, '').slice(-10);
  const linkPhoneGroup = (phone: string | undefined) => setResolutions((prev) => linkGroupInto(new Map(prev), phone));
  const linkAllGroups = () => setResolutions((prev) => {
    const next = new Map(prev);
    const done = new Set<string>();
    reviewRows.forEach((r) => {
      const k = phoneKey(r.phone);
      if (!k || done.has(k) || next.has(r.index)) return;
      done.add(k);
      linkGroupInto(next, r.phone, true);
    });
    return next;
  });
  const linkGroupInto = (next: Map<number, RowReviewResolution>, phone: string | undefined, onlyUnresolved = false) => {
    const group = reviewRows.filter((r) => phoneKey(r.phone) === phoneKey(phone) && (!onlyUnresolved || !next.has(r.index)));
    if (!group.length) return next;
    {
      const clinicHead = group.flatMap((r) => r.matchedCandidates || [])[0];
      const anchorIndex = Math.min(...group.map((r) => r.index));
      const anchor = group.find((r) => r.index === anchorIndex)!;
      group.forEach((r) => {
        if (clinicHead) {
          next.set(r.index, { resolution: 'new_family_member', relatedPatientId: clinicHead.profileId, relatedPatientName: clinicHead.name, relationType: next.get(r.index)?.relationType || 'other' });
        } else if (r.index === anchorIndex) {
          next.set(r.index, { resolution: 'unrelated_new_profile' });
        } else {
          next.set(r.index, { resolution: 'new_family_member', relatedRowIndex: anchorIndex, relatedPatientName: anchor.name, relationType: next.get(r.index)?.relationType || 'other' });
        }
      });
    }
    return next;
  };

  const handleApply = () => {
    if (!allResolved) return;
    onApplyResolutions(resolutions);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl h-[90svh] max-h-[90svh] overflow-hidden flex flex-col p-4 sm:p-6 gap-3">
        {/* Header Summary */}
        <DialogHeader className="shrink-0 pb-3 border-b">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="h-9 w-9 rounded-full bg-amber-500/10 text-amber-600 flex items-center justify-center">
                <Users className="h-5 w-5" />
              </div>
              <div>
                <DialogTitle className="text-lg font-bold">
                  Shared-Phone & Family Relationship Review
                </DialogTitle>
                <DialogDescription className="text-xs text-muted-foreground">
                  Family members often share a phone number. Review and assign an action for each contact below before import.
                </DialogDescription>
              </div>
            </div>
            {/* Header Summary Badges */}
            <div className="flex items-center gap-2">
              <Button type="button" size="sm" variant="outline" className="h-7 text-xs gap-1" onClick={linkAllGroups}>
                <Users className="h-3 w-3" /> Link all unreviewed as families
              </Button>
              <Badge variant="outline" className="text-xs">
                Total Flagged: {reviewRows.length}
              </Badge>
              <Badge
                variant={allResolved ? 'default' : 'secondary'}
                className={allResolved ? 'bg-emerald-600 text-white' : 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300'}
              >
                Resolved: {resolvedCount}
              </Badge>
              {remainingCount > 0 && (
                <Badge variant="destructive" className="text-xs">
                  Remaining: {remainingCount}
                </Badge>
              )}
            </div>
          </div>
        </DialogHeader>

        {/* Batch Actions Bar */}
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-lg bg-muted/40 border text-xs">
          <div className="flex items-center gap-1.5 font-medium text-muted-foreground">
            <FastForward className="h-3.5 w-3.5" />
            <span>Batch Actions:</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7 text-xs bg-background"
              onClick={handleBatchResolveAllFamily}
            >
              <Users className="h-3 w-3 mr-1 text-emerald-600" />
              Resolve All as New Family Members
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7 text-xs bg-background"
              onClick={handleBatchResolveAllUnrelated}
            >
              <UserPlus className="h-3 w-3 mr-1 text-blue-600" />
              Resolve All as Unrelated
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7 text-xs bg-background text-destructive hover:text-destructive"
              onClick={handleBatchSkipAll}
            >
              <UserX className="h-3 w-3 mr-1" />
              Skip All
            </Button>
          </div>
        </div>

        {/* Filter bar */}
        <Input aria-label="Find patient in family review" placeholder="Find by name, patient ID, phone or row…" value={search} onChange={e => { setSearch(e.target.value); setCurrentPage(1); }} className="shrink-0 h-9" />
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-1.5">
            <Button
              variant={filterMode === 'all' ? 'default' : 'outline'}
              size="sm"
              className="h-7 text-xs"
              onClick={() => { setFilterMode('all'); setCurrentPage(1); }}
            >
              All ({reviewRows.length})
            </Button>
            <Button
              variant={filterMode === 'unresolved' ? 'default' : 'outline'}
              size="sm"
              className="h-7 text-xs"
              onClick={() => { setFilterMode('unresolved'); setCurrentPage(1); }}
            >
              Unresolved ({remainingCount})
            </Button>
            <Button
              variant={filterMode === 'resolved' ? 'default' : 'outline'}
              size="sm"
              className="h-7 text-xs"
              onClick={() => { setFilterMode('resolved'); setCurrentPage(1); }}
            >
              Resolved ({resolvedCount})
            </Button>
          </div>
          <span className="text-muted-foreground text-[11px]">
            Every shared-phone row must have an assigned action before importing.
          </span>
        </div>

        {/* Rows review list */}
        <div ref={listRef} role="region" aria-label="Patient review rows" tabIndex={0} className="min-h-0 flex-1 overflow-y-auto overscroll-contain pr-2">
          <div className="space-y-4">
            {paginatedRows.length === 0 ? (
              <div className="py-12 text-center text-muted-foreground text-xs">
                No rows match the selected filter.
              </div>
            ) : (
              paginatedRows.map((row) => {
                const res = resolutions.get(row.index);
                const resolved = isRowResolved(row);
                const candidates = row.matchedCandidates || [];
                const sheetMatches = row.sheetMatches || [];
                const familyOptions = [
                  ...candidates.map(c => ({ value: `patient:${c.profileId}`, name: c.name, patientId: c.profileId, rowIndex: undefined as number | undefined, label: `${c.name}${c.clinicPatientId ? ` (ID: ${c.clinicPatientId})` : ''}` })),
                  ...sheetMatches.map(s => ({ value: `row:${s.index}`, name: s.name, patientId: undefined as string | undefined, rowIndex: s.index, label: `${s.name} (Row ${s.index})` })),
                ];
                const selectedFamily = familyOptions.find(o => res?.relatedPatientId ? o.patientId === res.relatedPatientId : o.rowIndex === res?.relatedRowIndex) || familyOptions[0];

                return (
                  <Card
                    key={row.index}
                    className={`border transition-colors ${
                      resolved
                        ? 'border-emerald-500/40 bg-emerald-500/5'
                        : 'border-amber-500/40 bg-amber-500/5'
                    }`}
                  >
                    <CardContent className="p-4 space-y-3.5">
                      {/* Row Header */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b">
                        <div className="flex items-center gap-2">
                          <Badge variant="outline" className="font-mono text-xs">
                            Row {row.index}
                          </Badge>
                          <span className="font-bold text-sm">{row.name}</span>
                          {row.clinicPatientId && (
                            <Badge variant="secondary" className="text-[11px]">
                              ID: {row.clinicPatientId}
                            </Badge>
                          )}
                          {row.birthDate && (
                            <span className="text-xs text-muted-foreground">
                              DOB: {row.birthDate}
                            </span>
                          )}
                          {row.gender && (
                            <span className="text-xs text-muted-foreground uppercase">
                              ({row.gender})
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-mono font-medium text-primary">
                            Phone: {row.phone}
                          </span>
                          {resolved ? (
                            <Badge className="bg-emerald-600 text-white text-[10px] gap-1">
                              <CheckCircle2 className="h-3 w-3" /> Resolved
                            </Badge>
                          ) : (
                            <Badge variant="destructive" className="text-[10px] gap-1">
                              <AlertTriangle className="h-3 w-3" /> Needs Resolution
                            </Badge>
                          )}
                        </div>
                      </div>

                      {/* Accessible Candidates Table (in THIS clinic) */}
                      {candidates.length > 0 && (
                        <div className="space-y-1.5">
                          <p className="text-[11px] font-semibold text-muted-foreground flex items-center gap-1.5">
                            <Users className="h-3.5 w-3.5" />
                            Existing Clinic Patient(s) sharing phone {row.phone}:
                          </p>
                          <div className="rounded border bg-background overflow-x-auto">
                            <Table>
                              <TableHeader>
                                <TableRow className="h-7 text-[11px]">
                                  <TableHead className="py-1">Patient ID</TableHead>
                                  <TableHead className="py-1">Full Name</TableHead>
                                  <TableHead className="py-1">Date of Birth</TableHead>
                                  <TableHead className="py-1">Gender</TableHead>
                                  <TableHead className="py-1 text-right">Similarity Hint</TableHead>
                                </TableRow>
                              </TableHeader>
                              <TableBody>
                                {candidates.map((c) => (
                                  <TableRow key={c.profileId} className="h-8 text-xs">
                                    <TableCell className="py-1 font-mono text-[11px]">
                                      {c.clinicPatientId || c.patientCode || '—'}
                                    </TableCell>
                                    <TableCell className="py-1 font-medium">{c.name}</TableCell>
                                    <TableCell className="py-1 text-muted-foreground">
                                      {c.birthDate || '—'}
                                    </TableCell>
                                    <TableCell className="py-1 text-muted-foreground uppercase text-[11px]">
                                      {c.gender || '—'}
                                    </TableCell>
                                    <TableCell className="py-1 text-right">
                                      {c.matchHint === 'same_person' && (
                                        <Badge variant="outline" className="text-[10px] bg-amber-500/20 text-amber-700 dark:text-amber-300 border-amber-300">
                                          Exact Name & DOB Match
                                        </Badge>
                                      )}
                                      {c.matchHint === 'probably_same' && (
                                        <Badge variant="outline" className="text-[10px] bg-blue-500/20 text-blue-700 dark:text-blue-300 border-blue-300">
                                          Same Name
                                        </Badge>
                                      )}
                                      {c.matchHint === 'family_member' && (
                                        <Badge variant="outline" className="text-[10px] bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border-emerald-300">
                                          Likely Family Member
                                        </Badge>
                                      )}
                                    </TableCell>
                                  </TableRow>
                                ))}
                              </TableBody>
                            </Table>
                          </div>
                        </div>
                      )}

                      {/* Matching Spreadsheet Rows (if phone shared inside sheet) */}
                      {sheetMatches.length > 0 && (
                        <div className="space-y-1">
                          <p className="text-[11px] font-semibold text-muted-foreground">
                            Other row(s) in spreadsheet sharing phone {row.phone}:
                          </p>
                          <div className="flex flex-wrap gap-1.5 text-xs">
                            {sheetMatches.map((sm) => (
                              <Badge key={sm.index} variant="secondary" className="text-[11px]">
                                Row {sm.index}: {sm.name} {sm.birthDate ? `(${sm.birthDate})` : ''}
                              </Badge>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Resolution Choice Section */}
                      <div className="pt-2 border-t space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <Label className="text-xs font-semibold">Choose action for Row {row.index} ({row.name}):</Label>
                          {(candidates.length > 0 || sheetMatches.length > 0) && (
                            <Button type="button" size="sm" variant="outline" className="h-7 text-xs gap-1" onClick={() => linkPhoneGroup(row.phone)}>
                              <Users className="h-3 w-3" /> Link everyone on {row.phone} as one family
                            </Button>
                          )}
                        </div>
                        <RadioGroup
                          value={res?.resolution || ''}
                          onValueChange={(val: string) => {
                            handleResolutionChange(row.index, val as SharedPhoneResolution, {
                              relatedPatientId: selectedFamily?.patientId,
                              relatedRowIndex: selectedFamily?.rowIndex,
                              relatedPatientName: selectedFamily?.name,
                              relationType: res?.relationType,
                            });
                          }}
                          className="grid grid-cols-1 sm:grid-cols-2 gap-2"
                        >
                          {/* Choice 1: Same person — skip */}
                          <div className={`flex items-start space-x-2.5 rounded-lg border p-2.5 transition-colors ${
                            res?.resolution === 'same_person_skip' ? 'border-primary bg-primary/5' : 'bg-background hover:bg-muted/50'
                          }`}>
                            <RadioGroupItem value="same_person_skip" id={`res-same-${row.index}`} className="mt-0.5" />
                            <div className="space-y-0.5 flex-1">
                              <Label htmlFor={`res-same-${row.index}`} className="text-xs font-medium cursor-pointer flex items-center gap-1.5">
                                <UserCheck className="h-3.5 w-3.5 text-primary" />
                                Same Person (Skip)
                              </Label>
                              <p className="text-[11px] text-muted-foreground leading-tight">
                                Re-entry of an existing patient; will not create a new profile.
                              </p>
                            </div>
                          </div>

                          {/* Choice 2: New family member */}
                          <div className={`flex items-start space-x-2.5 rounded-lg border p-2.5 transition-colors ${
                            res?.resolution === 'new_family_member' ? 'border-primary bg-primary/5' : 'bg-background hover:bg-muted/50'
                          }`}>
                            <RadioGroupItem
                              value="new_family_member"
                              id={`res-fam-${row.index}`}
                              className="mt-0.5"
                              disabled={familyOptions.length === 0}
                            />
                            <div className="space-y-0.5 flex-1">
                              <Label htmlFor={`res-fam-${row.index}`} className="text-xs font-medium cursor-pointer flex items-center gap-1.5">
                                <Users className="h-3.5 w-3.5 text-emerald-600" />
                                New Family Member
                              </Label>
                              <p className="text-[11px] text-muted-foreground leading-tight">
                                Creates a separate patient profile and links them as a family member to the selected patient.
                              </p>
                            </div>
                          </div>

                          {/* Choice 3: Unrelated person — new profile */}
                          <div className={`flex items-start space-x-2.5 rounded-lg border p-2.5 transition-colors ${
                            res?.resolution === 'unrelated_new_profile' ? 'border-primary bg-primary/5' : 'bg-background hover:bg-muted/50'
                          }`}>
                            <RadioGroupItem value="unrelated_new_profile" id={`res-unrel-${row.index}`} className="mt-0.5" />
                            <div className="space-y-0.5 flex-1">
                              <Label htmlFor={`res-unrel-${row.index}`} className="text-xs font-medium cursor-pointer flex items-center gap-1.5">
                                <UserPlus className="h-3.5 w-3.5 text-blue-600" />
                                Unrelated Person (New Profile)
                              </Label>
                              <p className="text-[11px] text-muted-foreground leading-tight">
                                Creates a separate profile without establishing a family link (e.g. recycled or work phone).
                              </p>
                            </div>
                          </div>

                          {/* Choice 4: Skip row */}
                          <div className={`flex items-start space-x-2.5 rounded-lg border p-2.5 transition-colors ${
                            res?.resolution === 'skip_row' ? 'border-primary bg-primary/5' : 'bg-background hover:bg-muted/50'
                          }`}>
                            <RadioGroupItem value="skip_row" id={`res-skip-${row.index}`} className="mt-0.5" />
                            <div className="space-y-0.5 flex-1">
                              <Label htmlFor={`res-skip-${row.index}`} className="text-xs font-medium cursor-pointer flex items-center gap-1.5">
                                <UserX className="h-3.5 w-3.5 text-destructive" />
                                Skip Row
                              </Label>
                              <p className="text-[11px] text-muted-foreground leading-tight">
                                Omits the row from the import run.
                              </p>
                            </div>
                          </div>
                        </RadioGroup>

                        {/* If "New family member" is chosen, show candidate and relationship selectors */}
                        {res?.resolution === 'new_family_member' && (
                          <div className="mt-2.5 p-3 rounded-lg bg-background border space-y-2.5">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              {/* Member selector if multiple candidates */}
                              {familyOptions.length > 0 && (
                                <div className="space-y-1">
                                  <Label className="text-xs">Select family member *</Label>
                                  <Select
                                    value={selectedFamily?.value || ''}
                                    onValueChange={(val) => {
                                      const cand = familyOptions.find(c => c.value === val);
                                      handleResolutionChange(row.index, 'new_family_member', {
                                        relatedPatientId: cand?.patientId,
                                        relatedRowIndex: cand?.rowIndex,
                                        relatedPatientName: cand?.name,
                                        relationType: res.relationType || 'other',
                                      });
                                    }}
                                  >
                                    <SelectTrigger aria-label={`Family member for row ${row.index}`} className="h-8 text-xs">
                                      <SelectValue placeholder="Choose existing member…" />
                                    </SelectTrigger>
                                    <SelectContent>
                                      {familyOptions.map((c) => (
                                        <SelectItem key={c.value} value={c.value} className="text-xs">
                                          {c.label}
                                        </SelectItem>
                                      ))}
                                    </SelectContent>
                                  </Select>
                                </div>
                              )}

                              {/* Relationship selector */}
                              <div className="space-y-1">
                                <Label className="text-xs">
                                  {row.name}&apos;s relationship to {selectedFamily?.name} *
                                </Label>
                                <Select
                                  value={res.relationType || ''}
                                  onValueChange={(val: FamilyRelationType) => {
                                    handleResolutionChange(row.index, 'new_family_member', {
                                      relatedPatientId: selectedFamily?.patientId,
                                      relatedRowIndex: selectedFamily?.rowIndex,
                                      relatedPatientName: selectedFamily?.name,
                                      relationType: val,
                                    });
                                  }}
                                >
                                  <SelectTrigger aria-label={`Relationship for row ${row.index}`} className="h-8 text-xs">
                                    <SelectValue placeholder="Select relationship (Spouse, Child, etc.)…" />
                                  </SelectTrigger>
                                  <SelectContent>
                                    {RELATION_OPTIONS.map((opt) => (
                                      <SelectItem key={opt.value} value={opt.value} className="text-xs">
                                        {opt.label}
                                      </SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                              </div>
                            </div>
                            {res.relatedRowIndex !== undefined && !resolved && (
                              <p className="text-xs text-destructive">Choose a new-profile action for the selected spreadsheet member; skipped members and circular family links cannot be imported.</p>
                            )}

                            <p className="text-[11px] text-muted-foreground flex items-center gap-1">
                              <ShieldAlert className="h-3 w-3 text-muted-foreground shrink-0" />
                              Wallet, package, and membership benefit sharing are disabled by default.
                            </p>
                          </div>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                );
              })
            )}
          </div>
        </div>

        {/* Pagination & Enforcement Gate Footer */}
        <DialogFooter className="shrink-0 flex flex-wrap items-center justify-between gap-3 pt-2 border-t">
          {totalPages > 1 && (
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Button
                variant="outline"
                size="sm"
                className="h-7 px-2 text-xs"
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={currentPage === 1}
              >
                <ChevronLeft className="h-3.5 w-3.5 mr-1" /> Prev
              </Button>
              <span>Page {currentPage} of {totalPages}</span>
              <select aria-label="Rows per page" className="h-7 rounded-md border border-input bg-background px-1 text-xs" value={pageSize}
                onChange={(e) => { setPageSize(Number(e.target.value)); setCurrentPage(1); }}>
                {[5, 20, 50, 100].map((n) => <option key={n} value={n}>{n} / page</option>)}
              </select>
              <Button
                variant="outline"
                size="sm"
                className="h-7 px-2 text-xs"
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
              >
                Next <ChevronRight className="h-3.5 w-3.5 ml-1" />
              </Button>
            </div>
          )}

          <div className="flex items-center gap-2 ml-auto">
            <Button variant="outline" size="sm" onClick={() => onOpenChange(false)}>
              Close
            </Button>
            <Button
              size="sm"
              onClick={handleApply}
              disabled={!allResolved}
              className="gap-1.5"
            >
              <CheckCircle2 className="h-4 w-4" />
              Apply Resolutions ({resolvedCount}/{reviewRows.length})
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

// Also export as SharedPhoneReviewDialog for backwards compatibility
export const SharedPhoneReviewDialog = PatientFamilyReviewDialog;
export default PatientFamilyReviewDialog;
