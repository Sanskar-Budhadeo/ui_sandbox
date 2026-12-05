/**
 * Stages credential files during a creation wizard (the doctor/staff record
 * does not exist yet). Uploaded afterwards with `uploadPendingCredentials`.
 */
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { FileText, Plus, Trash2 } from 'lucide-react';
import {
  documentTypeLabel,
  documentTypesFor,
  saveCredential,
  type CredentialDraft,
  type CredentialSubjectType,
} from '@/hooks/useProfessionalCredentials';

interface Props {
  subjectType: CredentialSubjectType;
  value: CredentialDraft[];
  onChange: (drafts: CredentialDraft[]) => void;
}

/** Uploads every staged draft; returns the number that failed. */
export async function uploadPendingCredentials(params: {
  clinicId: string;
  subjectType: CredentialSubjectType;
  subjectId: string;
  drafts: CredentialDraft[];
}): Promise<number> {
  let failed = 0;
  for (const draft of params.drafts) {
    try {
      await saveCredential({
        clinicId: params.clinicId,
        subjectType: params.subjectType,
        subjectId: params.subjectId,
        draft,
      });
    } catch (err) {
      console.error('[credentials] upload failed', err);
      failed += 1;
    }
  }
  return failed;
}

export function PendingCredentialsPicker({ subjectType, value, onChange }: Props) {
  const types = documentTypesFor(subjectType);
  const [documentType, setDocumentType] = useState<string>(types[0].value);
  const [expiresOn, setExpiresOn] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [fileKey, setFileKey] = useState(0);

  const add = () => {
    if (!file) return;
    onChange([...value, { documentType, expiresOn, file }]);
    setDocumentType(types[0].value);
    setExpiresOn('');
    setFile(null);
    setFileKey((k) => k + 1);
  };

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="space-y-2">
          <Label>Document type</Label>
          <Select value={documentType} onValueChange={setDocumentType}>
            <SelectTrigger className="h-10">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {types.map((t) => (
                <SelectItem key={t.value} value={t.value}>
                  {t.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label>Expires on</Label>
          <Input type="date" className="h-10" value={expiresOn} onChange={(e) => setExpiresOn(e.target.value)} />
        </div>
        <div className="space-y-2">
          <Label>File</Label>
          <div className="flex gap-2">
            <Input
              key={fileKey}
              type="file"
              className="h-10"
              accept=".pdf,.png,.jpg,.jpeg,.webp"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            />
            <Button type="button" variant="outline" onClick={add} disabled={!file}>
              <Plus className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>

      {value.length === 0 ? (
        <p className="text-body-xs text-muted-foreground">
          Attach the licence copy, degree certificates and ID proof — they upload once the record is created.
        </p>
      ) : (
        <div className="space-y-2">
          {value.map((draft, index) => (
            <div key={`${draft.file.name}-${index}`} className="flex items-center gap-3 rounded-lg border border-border p-2.5">
              <FileText className="h-4 w-4 text-muted-foreground shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="text-body-sm font-medium truncate">
                  {documentTypeLabel(subjectType, draft.documentType)}
                </p>
                <p className="text-body-xs text-muted-foreground truncate">{draft.file.name}</p>
              </div>
              {draft.expiresOn && <Badge variant="secondary">till {draft.expiresOn}</Badge>}
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => onChange(value.filter((_, i) => i !== index))}
              >
                <Trash2 className="h-4 w-4 text-destructive" />
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
