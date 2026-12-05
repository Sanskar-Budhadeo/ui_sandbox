import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';
import { ALL_STAFF_ROLES, STAFF_ROLE_LABELS } from '@/config/roleConfig';

interface EditUserModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  user: {
    id: string;
    full_name?: string | null;
    email?: string | null;
    phone?: string | null;
    user_role?: string | null;
  } | null;
  onSuccess?: () => void;
}

export function EditUserModal({ open, onOpenChange, user, onSuccess }: EditUserModalProps) {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState('');
  const [specialization, setSpecialization] = useState('');
  const [licenseNumber, setLicenseNumber] = useState('');
  const [staffRole, setStaffRole] = useState('');
  const [loading, setLoading] = useState(false);
  const [fetchingDetails, setFetchingDetails] = useState(false);

  useEffect(() => {
    if (!user) return;
    setFullName(user.full_name || '');
    setEmail(user.email || '');
    setPhone(user.phone || '');
    setRole(user.user_role || 'individual_user');

    // Fetch role-specific details
    const fetchExtra = async () => {
      setFetchingDetails(true);
      try {
        if (user.user_role === 'doctor') {
          const { data: doc } = await supabase
            .from('doctor_profiles')
            .select('specialization, medical_license_number')
            .eq('user_id', user.id)
            .maybeSingle();
          if (doc) {
            setSpecialization((Array.isArray(doc.specialization) ? doc.specialization.join(', ') : doc.specialization) || '');
            setLicenseNumber(doc.medical_license_number || '');
          }
        } else {
          const { data: staff } = await supabase
            .from('branch_staff')
            .select('staff_role')
            .eq('user_id', user.id)
            .limit(1).maybeSingle();
          if (staff) {
            setRole('staff');
            setStaffRole(staff.staff_role || '');
          }
        }
      } catch (err) {
        console.error('Error fetching extra user details:', err);
      } finally {
        setFetchingDetails(false);
      }
    };

    fetchExtra();
  }, [user]);

  const handleSave = async () => {
    if (!user) return;
    if (!fullName.trim()) {
      toast.error('Full name is required');
      return;
    }

    setLoading(true);
    try {
      // 1. Update profiles table
      const { error: profileErr } = await supabase
        .from('profiles')
        .update({
          full_name: fullName.trim(),
          email: email.trim() || null,
          phone: phone.trim() || null,
          updated_at: new Date().toISOString(),
        })
        .eq('id', user.id);

      if (profileErr) throw profileErr;

      // 2. Update user_roles if changed and not staff
      if (role && role !== 'staff' && role !== user.user_role) {
        try {
          await supabase
            .from('user_roles')
            .upsert({ user_id: user.id, role: role as any }, { onConflict: 'user_id,role' });
        } catch (urErr) {
          console.warn('user_roles update non-fatal error:', urErr);
        }
      }

      // 3. Update doctor_profiles if applicable
      if (user.user_role === 'doctor' || role === 'doctor') {
        await supabase
          .from('doctor_profiles')
          .update({
            specialization: specialization.trim()
              ? specialization.split(',').map((v) => v.trim()).filter(Boolean)
              : null,
            medical_license_number: licenseNumber.trim() || null,
            updated_at: new Date().toISOString(),
          })
          .eq('user_id', user.id);
      }

      // 4. Update branch_staff if applicable
      if (user.user_role === 'staff' || role === 'staff') {
        if (staffRole) {
          await supabase
            .from('branch_staff')
            .update({
              full_name: fullName.trim(),
              phone: phone.trim() || null,
              staff_role: staffRole as any,
              updated_at: new Date().toISOString(),
            })
            .eq('user_id', user.id);
        }
      }

      toast.success('User updated successfully');
      onOpenChange(false);
      onSuccess?.();
    } catch (err: any) {
      console.error('Failed to update user:', err);
      toast.error(err.message || 'Failed to update user');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Edit User Profile</DialogTitle>
          <DialogDescription>
            Update profile information, contact details, and role assignments.
          </DialogDescription>
        </DialogHeader>

        {fetchingDetails ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <div className="space-y-4 py-3">
            <div className="space-y-2">
              <Label htmlFor="edit-name">Full Name *</Label>
              <Input
                id="edit-name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Full name"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="edit-email">Email</Label>
                <Input
                  id="edit-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Email"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-phone">Phone</Label>
                <Input
                  id="edit-phone"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Phone"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="edit-role">User Role</Label>
              <Select value={role} onValueChange={setRole}>
                <SelectTrigger id="edit-role">
                  <SelectValue placeholder="Select role" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="admin">Admin</SelectItem>
                  <SelectItem value="doctor">Doctor</SelectItem>
                  <SelectItem value="gp">GP</SelectItem>
                  <SelectItem value="individual_user">Individual User / Patient</SelectItem>
                  <SelectItem value="staff">Staff</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {(user?.user_role === 'doctor' || role === 'doctor') && (
              <div className="grid grid-cols-2 gap-3 pt-2 border-t">
                <div className="space-y-2">
                  <Label htmlFor="edit-spec">Specialization</Label>
                  <Input
                    id="edit-spec"
                    value={specialization}
                    onChange={(e) => setSpecialization(e.target.value)}
                    placeholder="e.g. Dermatology"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit-lic">License Number</Label>
                  <Input
                    id="edit-lic"
                    value={licenseNumber}
                    onChange={(e) => setLicenseNumber(e.target.value)}
                    placeholder="e.g. MED12345"
                  />
                </div>
              </div>
            )}

            {(user?.user_role === 'staff' || role === 'staff') && (
              <div className="space-y-2 pt-2 border-t">
                <Label htmlFor="edit-staff-role">Staff Assignment Role</Label>
                <Select value={staffRole} onValueChange={setStaffRole}>
                  <SelectTrigger id="edit-staff-role">
                    <SelectValue placeholder="Select staff role" />
                  </SelectTrigger>
                  <SelectContent>
                    {[...ALL_STAFF_ROLES].sort((a, b) => STAFF_ROLE_LABELS[a].localeCompare(STAFF_ROLE_LABELS[b])).map((r) => (
                      <SelectItem key={r} value={r}>
                        {STAFF_ROLE_LABELS[r]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={loading}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={loading || fetchingDetails}>
            {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Save Changes
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
