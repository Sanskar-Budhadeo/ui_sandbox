import { useAuth } from '@/consumer/hooks/useAuth';
import { ProfilePhotoUpload } from '@/components/profile/ProfilePhotoUpload';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Users, Plus, Trash2, ArrowRight, Loader2 } from 'lucide-react';
import { useFamily } from '@/consumer/context/FamilyContext';

const RELATIONSHIPS = ['child', 'spouse', 'parent', 'sibling', 'other'];

export const FamilyProfiles = () => {
  const navigate = useNavigate();
  const { members, activePatientId, setActivePatientId, refetchMembers } = useFamily();
  const { user } = useAuth();
  const [adding, setAdding] = useState(false);
  const [saving, setSaving] = useState(false);
  const [fullName, setFullName] = useState('');
  const [relationship, setRelationship] = useState('child');
  const [gender, setGender] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [phone, setPhone] = useState('');

  const dependents = members.filter(m => !m.isSelf);

  const resetForm = () => {
    setFullName('');
    setRelationship('child');
    setGender('');
    setBirthDate('');
    setPhone('');
  };

  const handleAdd = async () => {
    if (fullName.trim().length < 2) {
      toast.error('Please enter the full name');
      return;
    }
    setSaving(true);
    try {
      const { data, error } = await supabase.functions.invoke('family-member-add', {
        body: {
          fullName: fullName.trim(),
          relationship,
          gender: gender || null,
          birthDate: birthDate || null,
          phone: phone || null,
        },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      toast.success(`${fullName.trim()} added to your family`);
      resetForm();
      setAdding(false);
      refetchMembers();
    } catch (e: any) {
      toast.error(e?.message ?? 'Could not add family member');
    } finally {
      setSaving(false);
    }
  };

  const handleRemove = async (patientId: string, name: string) => {
    const { error } = await supabase
      .from('patient_family_members')
      .delete()
      .eq('related_patient_id', patientId);
    if (error) {
      toast.error('Could not remove this profile');
      return;
    }
    if (activePatientId === patientId) {
      const self = members.find(m => m.isSelf);
      if (self) setActivePatientId(self.patientId);
    }
    toast.success(`${name} removed from your family`);
    refetchMembers();
  };

  return (
    <div className="p-4 space-y-4 max-w-2xl mx-auto">
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-heading-sm flex items-center gap-2">
            <Users className="h-4 w-4 text-primary" />
            Family profiles
          </CardTitle>
          <CardDescription className="text-body-sm">
            Manage records for your children, parents or partner from this one login. Switch profiles
            any time from the header.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {members.map(m => (
            <div
              key={m.patientId}
              className="rounded-xl border border-border p-3 space-y-2"
            >
              {/* KAN-73: name + actions on one row, photo controls on their own row */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-3 min-w-0">
                  {m.isSelf && (
                    <Avatar className="h-12 w-12 shrink-0">
                      <AvatarImage src={m.avatarUrl || undefined} alt={m.fullName} />
                      <AvatarFallback>{m.fullName.slice(0, 1).toUpperCase()}</AvatarFallback>
                    </Avatar>
                  )}
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-body-sm font-medium truncate">
                        {m.isSelf ? `${m.fullName} (you)` : m.fullName}
                      </span>
                      {m.patientId === activePatientId && (
                        <Badge variant="secondary" className="text-body-xs shrink-0">
                          Active
                        </Badge>
                      )}
                    </div>
                    {!m.isSelf && (
                      <span className="text-body-xs text-muted-foreground capitalize">
                        {m.relationship}
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {m.patientId !== activePatientId && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-8"
                      onClick={() => setActivePatientId(m.patientId)}
                    >
                      Switch
                      <ArrowRight className="h-3.5 w-3.5 ml-1" />
                    </Button>
                  )}
                  {!m.isSelf && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-8 w-8 p-0 text-muted-foreground"
                      aria-label={`Remove ${m.fullName}`}
                      onClick={() => handleRemove(m.patientId, m.fullName)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              </div>
              {!m.isSelf && user && (
                <ProfilePhotoUpload
                  userId={m.patientId}
                  storageFolderId={user.id}
                  currentPhotoUrl={m.avatarUrl ?? null}
                  userName={m.fullName}
                  onPhotoUploaded={() => refetchMembers()}
                />
              )}
            </div>
          ))}

          {!adding ? (
            <Button className="w-full h-11" onClick={() => setAdding(true)}>
              <Plus className="h-4 w-4 mr-2" />
              Add a family member
            </Button>
          ) : (
            <div className="space-y-3 rounded-xl border border-border p-3">
              <div className="space-y-1.5">
                <Label className="text-body-sm">Full name</Label>
                <Input
                  className="h-10"
                  value={fullName}
                  onChange={e => setFullName(e.target.value)}
                  placeholder="e.g. Aarav Sharma"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-body-sm">Relationship</Label>
                  <Select value={relationship} onValueChange={setRelationship}>
                    <SelectTrigger className="h-10">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-popover">
                      {RELATIONSHIPS.map(r => (
                        <SelectItem key={r} value={r} className="capitalize">
                          {r}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-body-sm">Gender</Label>
                  <Select value={gender} onValueChange={setGender}>
                    <SelectTrigger className="h-10">
                      <SelectValue placeholder="Select" />
                    </SelectTrigger>
                    <SelectContent className="bg-popover">
                      <SelectItem value="male">Male</SelectItem>
                      <SelectItem value="female">Female</SelectItem>
                      <SelectItem value="other">Other</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-body-sm">Date of birth</Label>
                  <Input
                    type="date"
                    className="h-10"
                    value={birthDate}
                    onChange={e => setBirthDate(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-body-sm">Phone (optional)</Label>
                  <Input
                    className="h-10"
                    value={phone}
                    onChange={e => setPhone(e.target.value)}
                    placeholder="Optional"
                  />
                </div>
              </div>
              <div className="flex gap-2">
                <Button className="flex-1 h-10" onClick={handleAdd} disabled={saving}>
                  {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                  Add member
                </Button>
                <Button
                  variant="outline"
                  className="h-10"
                  onClick={() => {
                    setAdding(false);
                    resetForm();
                  }}
                  disabled={saving}
                >
                  Cancel
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {dependents.length > 0 && (
        <Card>
          <CardContent className="p-4 space-y-2">
            <p className="text-body-sm text-muted-foreground">
              Bookings, prescriptions and reports follow the profile selected in the header.
            </p>
            <Button variant="outline" className="w-full h-10" onClick={() => navigate('/book-appointment')}>
              Book for the active profile
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default FamilyProfiles;
