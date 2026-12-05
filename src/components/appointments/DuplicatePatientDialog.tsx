import React, { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { classifyMatch } from '@/lib/patientMatch';
import { User, Phone, Users, UserPlus, Link2, Loader2 } from 'lucide-react';

export interface DuplicateMatch {
  id: string;
  full_name: string | null;
  phone?: string | null;
  birth_date?: string | null;
  gender?: string | null;
}

export type RelationType = 'spouse' | 'parent' | 'child' | 'sibling' | 'guardian' | 'other';

interface DuplicatePatientDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  matches: DuplicateMatch[];
  newPatientName: string;
  newPatientBirthDate?: string | null;
  newPatientAge?: number | null;
  onLinkExisting: (match: DuplicateMatch) => Promise<void> | void;
  onCreateFamilyMember: (headOfFamily: DuplicateMatch, relation: RelationType) => Promise<void> | void;
  loading?: boolean;
}

const RELATION_OPTIONS: { value: RelationType; label: string }[] = [
  { value: 'spouse', label: 'Spouse' },
  { value: 'parent', label: 'Parent' },
  { value: 'child', label: 'Child' },
  { value: 'sibling', label: 'Sibling' },
  { value: 'guardian', label: 'Guardian' },
  { value: 'other', label: 'Other' },
];

export const DuplicatePatientDialog: React.FC<DuplicatePatientDialogProps> = ({
  open,
  onOpenChange,
  matches,
  newPatientName,
  newPatientBirthDate,
  newPatientAge,
  onLinkExisting,
  onCreateFamilyMember,
  loading,
}) => {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [relation, setRelation] = useState<RelationType>('child');
  const levelOf = (m: DuplicateMatch) => classifyMatch({ name: newPatientName, birthDate: newPatientBirthDate, age: newPatientAge }, m);
  const LABEL = {
    same_person: { text: 'Same person', cls: 'bg-primary/10 text-primary' },
    probably_same: { text: 'Probably same — check DOB', cls: 'bg-muted text-foreground' },
    family_member: { text: 'Different person — family member?', cls: 'bg-accent text-accent-foreground' },
  } as const;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent elevated className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Users className="w-5 h-5 text-primary" />
            Possible duplicate patient
          </DialogTitle>
          <DialogDescription>
            We found existing patient{matches.length > 1 ? 's' : ''} with the same phone number.
            Phone numbers are often shared by family. Is <span className="font-medium text-foreground">{newPatientName || 'this patient'}</span> the same person, or a family member?
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-2 max-h-[50vh] overflow-y-auto">
          {matches.map((m) => {
            const level = levelOf(m);
            const isExpanded = expandedId === m.id || (expandedId === null && level === 'family_member' && matches.length === 1);
            return (
              <div key={m.id} className="border rounded-lg p-3 space-y-2">
                <div className="flex items-start gap-2">
                  <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                    <User className="w-4 h-4 text-primary" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-medium text-sm">{m.full_name || 'Unnamed patient'}</p>
                      <span className={`text-[10px] px-2 py-0.5 rounded-full ${LABEL[level].cls}`}>{LABEL[level].text}</span>
                    </div>
                    <div className="flex flex-wrap gap-x-3 gap-y-0.5 mt-0.5">
                      {m.phone && (
                        <span className="text-xs text-muted-foreground flex items-center gap-1">
                          <Phone className="w-3 h-3" />
                          {m.phone}
                        </span>
                      )}
                      {m.birth_date && (
                        <span className="text-xs text-muted-foreground">DOB: {m.birth_date}</span>
                      )}
                      {m.gender && <Badge variant="secondary" className="text-[10px]">{m.gender}</Badge>}
                    </div>
                  </div>
                </div>

                {!isExpanded ? (
                  <div className="flex gap-2 pt-1">
                    <Button
                      size="sm"
                      variant="outline"
                      className="flex-1 text-xs"
                      disabled={loading}
                      onClick={() => onLinkExisting(m)}
                    >
                      <Link2 className="w-3.5 h-3.5 mr-1.5" />
                      Same patient
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="flex-1 text-xs"
                      disabled={loading}
                      onClick={() => setExpandedId(m.id)}
                    >
                      <UserPlus className="w-3.5 h-3.5 mr-1.5" />
                      Family member
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-2 pt-1 border-t">
                    <Label className="text-xs">Relation to {m.full_name || 'this patient'}</Label>
                    <Select value={relation} onValueChange={(v) => setRelation(v as RelationType)}>
                      <SelectTrigger className="h-8 text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {RELATION_OPTIONS.map((r) => (
                          <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="ghost"
                        className="flex-1 text-xs"
                        onClick={() => setExpandedId('__none__')}
                        disabled={loading}
                      >
                        Cancel
                      </Button>
                      <Button
                        size="sm"
                        className="flex-1 text-xs"
                        disabled={loading}
                        onClick={() => onCreateFamilyMember(m, relation)}
                      >
                        {loading && <Loader2 className="w-3 h-3 mr-1.5 animate-spin" />}
                        Register as {RELATION_OPTIONS.find(r => r.value === relation)?.label}
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <DialogFooter>
          <Button variant="ghost" size="sm" onClick={() => onOpenChange(false)} disabled={loading}>
            Cancel
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
