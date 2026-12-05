import { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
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
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { toast } from 'sonner';
import { Search, Loader2, AlertCircle } from 'lucide-react';
import type { AdminUser, UserProfile } from '@/types/admin';
import { Alert, AlertDescription } from '@/components/ui/alert';

interface AdminUserEditorProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onClose: () => void;
  adminUser: AdminUser | null;
  currentUserId?: string;
}

export const AdminUserEditor = ({
  open,
  onOpenChange,
  onClose,
  adminUser,
  currentUserId,
}: AdminUserEditorProps) => {
  const [selectedRole, setSelectedRole] = useState<'super_admin' | 'admin' | 'analyst' | 'deployment_officer'>('admin');
  const [searchEmail, setSearchEmail] = useState('');
  const [selectedUser, setSelectedUser] = useState<UserProfile | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isEditMode = !!adminUser;

  // Search for users to add as admin
  const { data: searchResults = [], isLoading: isSearching } = useQuery({
    queryKey: ['user-search', searchEmail],
    queryFn: async () => {
      if (!searchEmail || isEditMode) return [];

      // Get all existing admin user IDs
      const { data: adminUsers } = await supabase
        .from('admin_users')
        .select('user_id');

      const adminUserIds = adminUsers?.map(a => a.user_id) || [];

      // Search for users not already admins
      const { data, error } = await supabase
        .from('profiles')
        .select('id, email, full_name')
        .ilike('email', `%${searchEmail}%`)
        .not('id', 'in', `(${adminUserIds.join(',')})`)
        .limit(5);

      if (error) throw error;
      return data as UserProfile[];
    },
    enabled: open && !isEditMode && searchEmail.length > 2,
  });

  useEffect(() => {
    if (adminUser) {
      setSelectedRole(adminUser.role);
    } else {
      setSelectedRole('admin');
      setSearchEmail('');
      setSelectedUser(null);
    }
  }, [adminUser, open]);

  const handleSubmit = async () => {
    setIsSubmitting(true);

    try {
      if (isEditMode && adminUser) {
        // Edit existing admin
        if (adminUser.user_id === currentUserId && selectedRole !== 'super_admin') {
          toast.error('You cannot demote yourself');
          setIsSubmitting(false);
          return;
        }

        const { error } = await supabase
          .from('admin_users')
          .update({ role: selectedRole })
          .eq('id', adminUser.id);

        if (error) throw error;
        toast.success('Admin role updated successfully');
      } else {
        // Add new admin
        if (!selectedUser) {
          toast.error('Please select a user');
          setIsSubmitting(false);
          return;
        }

        const { error } = await supabase
          .from('admin_users')
          .insert({
            user_id: selectedUser.id,
            role: selectedRole,
            created_by: currentUserId,
          });

        if (error) throw error;
        toast.success('Admin user added successfully');
      }

      onClose();
    } catch (error: any) {
      console.error('Error saving admin:', error);
      toast.error(error.message || 'Failed to save admin user');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>{isEditMode ? 'Edit Admin Role' : 'Add Admin User'}</DialogTitle>
          <DialogDescription>
            {isEditMode
              ? 'Change the role for this admin user'
              : 'Assign admin role to an existing user'}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {isEditMode ? (
            <div className="space-y-2">
              <Label>User</Label>
              <div className="p-3 border rounded-md bg-muted/50">
                <div className="font-medium">{adminUser?.profiles?.full_name || 'No name'}</div>
                <div className="text-sm text-muted-foreground">{adminUser?.profiles?.email}</div>
              </div>
              {adminUser?.user_id === currentUserId && (
                <Alert>
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>
                    You are editing your own admin role. Be careful not to lock yourself out.
                  </AlertDescription>
                </Alert>
              )}
            </div>
          ) : (
            <div className="space-y-2">
              <Label>Search User by Email</Label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Enter email to search..."
                  value={searchEmail}
                  onChange={(e) => setSearchEmail(e.target.value)}
                  className="pl-9"
                />
              </div>

              {isSearching && (
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Searching...
                </div>
              )}

              {searchResults.length > 0 && (
                <div className="border rounded-md divide-y">
                  {searchResults.map((user) => (
                    <button
                      key={user.id}
                      className={`w-full p-3 text-left hover:bg-muted/50 transition-colors ${
                        selectedUser?.id === user.id ? 'bg-muted' : ''
                      }`}
                      onClick={() => setSelectedUser(user)}
                    >
                      <div className="font-medium">{user.full_name || 'No name'}</div>
                      <div className="text-sm text-muted-foreground">{user.email}</div>
                    </button>
                  ))}
                </div>
              )}

              {searchEmail.length > 2 && !isSearching && searchResults.length === 0 && (
                <p className="text-sm text-muted-foreground">
                  No users found or all matching users are already admins
                </p>
              )}

              {selectedUser && (
                <div className="p-3 border rounded-md bg-primary/5 border-primary">
                  <div className="text-sm font-medium mb-1">Selected User:</div>
                  <div className="font-medium">{selectedUser.full_name}</div>
                  <div className="text-sm text-muted-foreground">{selectedUser.email}</div>
                </div>
              )}
            </div>
          )}

          <div className="space-y-2">
            <Label>Admin Role</Label>
            <Select value={selectedRole} onValueChange={(value: any) => setSelectedRole(value)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="analyst">Analyst (Read-only access)</SelectItem>
                <SelectItem value="deployment_officer">Deployment Officer (Clinic setup & masters)</SelectItem>
                <SelectItem value="admin">Admin (Full access)</SelectItem>
                <SelectItem value="super_admin">Super Admin (All permissions)</SelectItem>
              </SelectContent>
            </Select>
            <p className="text-sm text-muted-foreground">
              {selectedRole === 'analyst' && 'Can view data but cannot make changes'}
              {selectedRole === 'deployment_officer' && 'Clinic onboarding role: clinics, users, staff, doctors, GPs, clinical configuration and pharmacy masters. No admin users, platform control or AI studio.'}
              {selectedRole === 'admin' && 'Can manage users, doctors, and settings'}
              {selectedRole === 'super_admin' && 'Full system access including admin user management'}
            </p>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={isSubmitting || (!isEditMode && !selectedUser)}
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Saving...
              </>
            ) : (
              <>{isEditMode ? 'Update Role' : 'Add Admin'}</>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
