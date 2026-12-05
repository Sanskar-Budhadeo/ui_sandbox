/**
 * Reusable licence / certificate manager for doctors and staff.
 * Upload, list, open (signed URL) and remove credential documents.
 */
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { FileText, Loader2, Trash2, Upload, ExternalLink, ShieldCheck } from 'lucide-react';
import {
  documentTypeLabel,
  documentTypesFor,
  daysUntilExpiry,
  getCredentialUrl,
  useCredentialMutations,
  useProfessionalCredentials,
  type CredentialSubjectType,
  type ProfessionalCredential,
} from '@/hooks/useProfessionalCredentials';

interface Props {
  subjectType: CredentialSubjectType;
  subjectId: string | null | undefined;
  clinicId: string | null | undefined;
  title?: string;
  description?: string;
  compact?: boolean;
}

export function CredentialExpiryBadge({ expiresOn }: { expiresOn: string | null }) {
  const days = daysUntilExpiry(expiresOn);
  if (days === null) return null;
  if (days < 0) return <Badge variant="destructive">Expired</Badge>;
  if (days <= 60) return <Badge className="bg-amber-100 text-amber-700 hover:bg-amber-100">Expires in {days}d</Badge>;
  return <Badge variant="secondary">Valid</Badge>;
}

export function CredentialsManager({
  subjectType,
  subjectId,
  clinicId,
  title = 'Credentials & Documents',
  description = 'Licence copies, certificates and ID proofs. Files are stored privately.',
  compact = false,
}: Props) {
  const { data: credentials = [], isLoading } = useProfessionalCredentials(subjectType, subjectId);
  const { upload, remove } = useCredentialMutations(subjectType, subjectId, clinicId);
  const types = documentTypesFor(subjectType);

  const [documentType, setDocumentType] = useState<string>(types[0].value);
  const [issuingAuthority, setIssuingAuthority] = useState('');
  const [referenceNumber, setReferenceNumber] = useState('');
  const [issuedOn, setIssuedOn] = useState('');
  const [expiresOn, setExpiresOn] = useState('');
  const [notes, setNotes] = useState('');
  const [file, setFile] = useState<File | null>(null);

  const reset = () => {
    setDocumentType(types[0].value);
    setIssuingAuthority('');
    setReferenceNumber('');
    setIssuedOn('');
    setExpiresOn('');
    setNotes('');
    setFile(null);
  };

  const handleUpload = async () => {
    if (!file) return;
    await upload.mutateAsync({
      documentType,
      issuingAuthority,
      referenceNumber,
      issuedOn,
      expiresOn,
      notes,
      file,
    });
    reset();
  };

  const openFile = async (credential: ProfessionalCredential) => {
    const url = await getCredentialUrl(credential);
    if (url) window.open(url, '_blank', 'noopener');
  };

  const body = (
    <div className="space-y-5">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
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
          <Label>File</Label>
          <Input
            type="file"
            className="h-10"
            accept=".pdf,.png,.jpg,.jpeg,.webp"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          />
        </div>
        <div className="space-y-2">
          <Label>Issuing authority / council</Label>
          <Input
            className="h-10"
            value={issuingAuthority}
            onChange={(e) => setIssuingAuthority(e.target.value)}
            placeholder="e.g., Maharashtra Medical Council"
          />
        </div>
        <div className="space-y-2">
          <Label>Reference / registration number</Label>
          <Input
            className="h-10"
            value={referenceNumber}
            onChange={(e) => setReferenceNumber(e.target.value)}
            placeholder="e.g., MMC-12345"
          />
        </div>
        <div className="space-y-2">
          <Label>Issued on</Label>
          <Input type="date" className="h-10" value={issuedOn} onChange={(e) => setIssuedOn(e.target.value)} />
        </div>
        <div className="space-y-2">
          <Label>Expires on</Label>
          <Input type="date" className="h-10" value={expiresOn} onChange={(e) => setExpiresOn(e.target.value)} />
        </div>
      </div>
      {!compact && (
        <div className="space-y-2">
          <Label>Notes</Label>
          <Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional remarks" />
        </div>
      )}
      <div className="flex justify-end">
        <Button onClick={handleUpload} disabled={!file || !subjectId || upload.isPending}>
          {upload.isPending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Upload className="h-4 w-4 mr-2" />}
          Upload document
        </Button>
      </div>

      <div className="space-y-2">
        {isLoading && <p className="text-body-sm text-muted-foreground">Loading documents…</p>}
        {!isLoading && credentials.length === 0 && (
          <p className="text-body-sm text-muted-foreground">No documents uploaded yet.</p>
        )}
        {credentials.map((credential) => (
          <div
            key={credential.id}
            className="flex items-center gap-3 rounded-lg border border-border p-3"
          >
            <FileText className="h-4 w-4 text-muted-foreground shrink-0" />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-body-sm font-medium truncate">
                  {documentTypeLabel(subjectType, credential.document_type)}
                </span>
                <CredentialExpiryBadge expiresOn={credential.expires_on} />
                {credential.is_verified && (
                  <Badge variant="outline" className="gap-1">
                    <ShieldCheck className="h-3 w-3" /> Verified
                  </Badge>
                )}
              </div>
              <p className="text-body-xs text-muted-foreground truncate">
                {credential.file_name}
                {credential.reference_number ? ` · ${credential.reference_number}` : ''}
                {credential.expires_on ? ` · valid till ${credential.expires_on}` : ''}
              </p>
            </div>
            <Button variant="ghost" size="sm" onClick={() => openFile(credential)}>
              <ExternalLink className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => remove.mutate(credential)}
              disabled={remove.isPending}
            >
              <Trash2 className="h-4 w-4 text-destructive" />
            </Button>
          </div>
        ))}
      </div>
    </div>
  );

  if (compact) return body;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-heading-sm">{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>{body}</CardContent>
    </Card>
  );
}
