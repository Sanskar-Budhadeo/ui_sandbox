import { doctorClinicId } from '@/lib/doctorClinic';
import React, { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { MapPin, Loader2 } from 'lucide-react';

interface Branch {
  id: string;
  branch_name: string;
}

interface DefaultBranchSelectorProps {
  doctorId?: string;
}

export const DefaultBranchSelector: React.FC<DefaultBranchSelectorProps> = ({ doctorId }) => {
  const [branches, setBranches] = useState<Branch[]>([]);
  const [defaultBranchId, setDefaultBranchId] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    if (doctorId) {
      loadBranches();
      loadDefaultBranch();
    }
  }, [doctorId]);

  const loadBranches = async () => {
    try {
      const { data, error } = await supabase
        .from('clinic_branches')
        .select('id, branch_name')
        .eq('clinic_id', await doctorClinicId(doctorId))
        .eq('is_active', true)
        .order('branch_name');

      if (error) throw error;
      setBranches(data || []);
    } catch (error) {
      console.error('Error loading branches:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadDefaultBranch = () => {
    const saved = localStorage.getItem('defaultBranchId');
    if (saved) {
      setDefaultBranchId(saved);
    } else if (branches.length > 0) {
      // Auto-set Ajmera as default if it exists
      const ajmeraBranch = branches.find(b => 
        b.branch_name.toLowerCase().includes('ajmera') || 
        b.branch_name.toLowerCase().includes('ajemra')
      );
      if (ajmeraBranch) {
        setDefaultBranchId(ajmeraBranch.id);
      }
    }
  };

  useEffect(() => {
    if (branches.length > 0 && !defaultBranchId) {
      const ajmeraBranch = branches.find(b => 
        b.branch_name.toLowerCase().includes('ajmera') || 
        b.branch_name.toLowerCase().includes('ajemra')
      );
      if (ajmeraBranch) {
        setDefaultBranchId(ajmeraBranch.id);
        localStorage.setItem('defaultBranchId', ajmeraBranch.id);
      }
    }
  }, [branches]);

  const handleSave = () => {
    setSaving(true);
    try {
      if (defaultBranchId) {
        localStorage.setItem('defaultBranchId', defaultBranchId);
        localStorage.setItem('selectedBranchId', defaultBranchId);
        
        // Trigger branch context update
        window.dispatchEvent(new CustomEvent('branchChanged'));
        
        toast({
          title: "Default Branch Set",
          description: "Your default branch has been updated.",
        });
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to set default branch.",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center p-4 border rounded-lg">
        <Loader2 className="h-4 w-4 animate-spin mr-2" />
        <span className="text-sm text-muted-foreground">Loading branches...</span>
      </div>
    );
  }

  if (branches.length === 0) {
    return null;
  }

  return (
    <div className="flex items-center justify-between p-4 border rounded-lg">
      <div className="flex-1">
        <h3 className="font-semibold flex items-center gap-2">
          <MapPin className="h-4 w-4" />
          Default Branch
        </h3>
        <p className="text-sm text-muted-foreground">
          Set your preferred default branch for the dashboard
        </p>
      </div>
      <div className="flex items-center gap-2">
        <Select value={defaultBranchId} onValueChange={setDefaultBranchId}>
          <SelectTrigger className="w-[200px]">
            <SelectValue placeholder="Select default branch" />
          </SelectTrigger>
          <SelectContent>
            {branches.map((branch) => (
              <SelectItem key={branch.id} value={branch.id}>
                {branch.branch_name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button onClick={handleSave} disabled={saving || !defaultBranchId}>
          {saving ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Saving...
            </>
          ) : (
            'Save'
          )}
        </Button>
      </div>
    </div>
  );
};
