import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useClinic } from '@/hooks/useClinic';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Plus, Pencil, Trash2, UserCog, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { AiGenerateButton } from '@/components/ui/AiGenerateButton';
import { BulkUploadDialog, ColumnMapping, ValidationResult } from '@/components/bulk-upload';
import { useLookupValues } from '@/hooks/useLookupValues';

const BULK_COLUMNS: ColumnMapping[] = [
  { templateColumn: 'User ID', required: true, description: 'User UUID' },
  { templateColumn: 'Type', required: true, description: 'doctor, nurse, aesthetician, therapist, support' },
  { templateColumn: 'Specializations', required: false, description: 'Comma-separated' },
  { templateColumn: 'Certifications', required: false, description: 'Comma-separated' },
  { templateColumn: 'Experience Years', required: false },
  { templateColumn: 'Premium %', required: false },
  { templateColumn: 'Consultation Fee', required: false },
];

interface PractitionerProfile {
  id: string;
  clinic_id: string;
  user_id: string;
  practitioner_type: string;
  specializations: string[];
  certifications: string[];
  experience_years: number | null;
  premium_percent: number;
  consultation_fee: number | null;
  is_active: boolean;
}

// PRACTITIONER_TYPES now fetched from DB via useLookupValues('practitioner_type')

export default function MasterPractitionerProfiles() {
  const { clinic } = useClinic();
  const { data: practitionerTypes = [] } = useLookupValues('practitioner_type');
  const [profiles, setProfiles] = useState<PractitionerProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<PractitionerProfile | null>(null);
  const [form, setForm] = useState({ user_id: '', practitioner_type: 'doctor', specializations: '', certifications: '', experience_years: '', premium_percent: '0', consultation_fee: '' });
  const [showBulkUpload, setShowBulkUpload] = useState(false);

  const validateRow = (row: Record<string, any>, rowIndex: number): ValidationResult => {
    if (!row['User ID']?.trim()) return { row: rowIndex, status: 'error', message: 'User ID required', data: row };
    if (!row['Type']?.trim()) return { row: rowIndex, status: 'error', message: 'Type required', data: row };
    return { row: rowIndex, status: 'valid', data: row };
  };

  const importData = async (validRows: Record<string, any>[]) => {
    const records = validRows.map(r => ({
      clinic_id: clinic?.id,
      user_id: r['User ID']?.trim(),
      practitioner_type: r['Type']?.trim().toLowerCase(),
      specializations: r['Specializations'] ? r['Specializations'].split(',').map((s: string) => s.trim()).filter(Boolean) : [],
      certifications: r['Certifications'] ? r['Certifications'].split(',').map((s: string) => s.trim()).filter(Boolean) : [],
      experience_years: r['Experience Years'] ? parseInt(r['Experience Years']) : null,
      premium_percent: parseFloat(r['Premium %']) || 0,
      consultation_fee: r['Consultation Fee'] ? parseFloat(r['Consultation Fee']) : null,
    }));
    const { error } = await supabase.from('practitioner_profiles' as any).insert(records as any);
    if (error) throw error;
    return { success: records.length, failed: 0 };
  };

  const fetchProfiles = useCallback(async () => {
    if (!clinic?.id) return;
    setLoading(true);
    try {
      const { data, error } = await supabase.from('practitioner_profiles' as any).select('*').eq('clinic_id', clinic.id).order('practitioner_type');
      if (error) throw error;
      setProfiles((data as unknown as PractitionerProfile[]) || []);
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [clinic?.id]);

  useEffect(() => { fetchProfiles(); }, [fetchProfiles]);

  const openAdd = () => {
    setEditing(null);
    setForm({ user_id: '', practitioner_type: 'doctor', specializations: '', certifications: '', experience_years: '', premium_percent: '0', consultation_fee: '' });
    setDialogOpen(true);
  };

  const openEdit = (p: PractitionerProfile) => {
    setEditing(p);
    setForm({
      user_id: p.user_id,
      practitioner_type: p.practitioner_type,
      specializations: p.specializations.join(', '),
      certifications: p.certifications.join(', '),
      experience_years: p.experience_years?.toString() || '',
      premium_percent: p.premium_percent.toString(),
      consultation_fee: p.consultation_fee?.toString() || '',
    });
    setDialogOpen(true);
  };

  const handleSave = async () => {
    if (!clinic?.id || !form.user_id.trim()) return;
    const payload: any = {
      clinic_id: clinic.id,
      user_id: form.user_id.trim(),
      practitioner_type: form.practitioner_type,
      specializations: form.specializations.split(',').map(s => s.trim()).filter(Boolean),
      certifications: form.certifications.split(',').map(s => s.trim()).filter(Boolean),
      experience_years: form.experience_years ? parseInt(form.experience_years) : null,
      premium_percent: parseFloat(form.premium_percent) || 0,
      consultation_fee: form.consultation_fee ? parseFloat(form.consultation_fee) : null,
    };
    try {
      if (editing) {
        const { error } = await supabase.from('practitioner_profiles' as any).update(payload).eq('id', editing.id);
        if (error) throw error;
        toast.success('Profile updated');
      } else {
        const { error } = await supabase.from('practitioner_profiles' as any).insert(payload);
        if (error) throw error;
        toast.success('Profile added');
      }
      setDialogOpen(false);
      fetchProfiles();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      const { error } = await supabase.from('practitioner_profiles' as any).delete().eq('id', id);
      if (error) throw error;
      toast.success('Profile deleted');
      fetchProfiles();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  return (
    <>
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2"><UserCog className="h-5 w-5" /> Practitioner Profiles</CardTitle>
              <CardDescription>Manage practitioner specializations, certifications, and pricing premiums</CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={() => setShowBulkUpload(true)}>
                <Upload className="h-4 w-4 mr-1" /> Bulk Upload
              </Button>
              <Button onClick={openAdd} size="sm"><Plus className="h-4 w-4 mr-1" /> Add Profile</Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-center text-muted-foreground py-8">Loading...</p>
          ) : profiles.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">No practitioner profiles configured.</p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {profiles.map(p => (
                <div key={p.id} className="group border rounded-lg p-4 hover:border-primary/30 transition-colors">
                  <div className="flex items-start justify-between">
                    <div>
                      <Badge variant="outline" className="capitalize mb-1">{p.practitioner_type}</Badge>
                    </div>
                    <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEdit(p)}><Pencil className="h-3.5 w-3.5" /></Button>
                      <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => handleDelete(p.id)}><Trash2 className="h-3.5 w-3.5" /></Button>
                    </div>
                  </div>
                  <div className="mt-2 space-y-1">
                    {p.experience_years && <p className="text-xs">{p.experience_years} years experience</p>}
                    {p.premium_percent > 0 && <p className="text-xs text-scoring-good">+{p.premium_percent}% premium</p>}
                    {p.consultation_fee && <p className="text-xs">₹{p.consultation_fee} consultation</p>}
                    {p.specializations.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-1">
                        {p.specializations.map((s, i) => <Badge key={i} variant="secondary" className="text-[10px]">{s}</Badge>)}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit' : 'Add'} Practitioner Profile</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            {!editing && (
              <AiGenerateButton
                masterType="practitioner"
                placeholder="e.g. Senior dermatologist with 10 years experience"
                buttonLabel="AI Auto-Fill"
                onGenerated={(data) => setForm(f => ({ ...f, ...data, specializations: data.specializations?.join?.(', ') || f.specializations, certifications: data.certifications?.join?.(', ') || f.certifications }))}
              />
            )}
            <div>
              <Label>User ID</Label>
              <Input value={form.user_id} onChange={e => setForm(f => ({ ...f, user_id: e.target.value }))} placeholder="User UUID" disabled={!!editing} />
            </div>
            <div>
              <Label>Type</Label>
              <Select value={form.practitioner_type} onValueChange={v => setForm(f => ({ ...f, practitioner_type: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{practitionerTypes.map(t => <SelectItem key={t.value_code} value={t.value_code} className="capitalize">{t.value_label}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div>
              <Label>Specializations (comma-separated)</Label>
              <Input value={form.specializations} onChange={e => setForm(f => ({ ...f, specializations: e.target.value }))} placeholder="Dermatology, Aesthetics" />
            </div>
            <div>
              <Label>Certifications (comma-separated)</Label>
              <Input value={form.certifications} onChange={e => setForm(f => ({ ...f, certifications: e.target.value }))} placeholder="MBBS, MD Dermatology" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <div>
                <Label>Experience (yrs)</Label>
                <Input type="number" value={form.experience_years} onChange={e => setForm(f => ({ ...f, experience_years: e.target.value }))} />
              </div>
              <div>
                <Label>Premium %</Label>
                <Input type="number" value={form.premium_percent} onChange={e => setForm(f => ({ ...f, premium_percent: e.target.value }))} />
              </div>
              <div>
                <Label>Consult Fee (₹)</Label>
                <Input type="number" value={form.consultation_fee} onChange={e => setForm(f => ({ ...f, consultation_fee: e.target.value }))} />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleSave} disabled={!form.user_id.trim()}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <BulkUploadDialog
        open={showBulkUpload}
        onClose={() => setShowBulkUpload(false)}
        entityType="practitioner"
        clinicId={clinic?.id}
        onComplete={fetchProfiles}
        templateColumns={BULK_COLUMNS}
        validateRow={validateRow}
        importData={importData}
      />
    </>
  );
}
