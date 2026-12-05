import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Plus } from 'lucide-react';
import { LicenseTierEditor } from '../components/LicenseTierEditor';
import { PlatformVersionCard } from '../components/PlatformVersionCard';
import { ScanAppointmentBackfillCard } from '@/components/admin/ScanAppointmentBackfillCard';
import { LatchedScanAlertsCard } from '@/components/admin/LatchedScanAlertsCard';

import { toast } from 'sonner';

interface LicenseTier {
  id: string;
  tier_name: string;
  tier_label: string;
  max_branches: number;
  max_kiosks: number;
  display_order: number;
  is_active: boolean;
  description: string | null;
}

export const AdminSettings = () => {
  const [editorOpen, setEditorOpen] = useState(false);
  const [selectedTier, setSelectedTier] = useState<LicenseTier | null>(null);

  const { data: tiers, isLoading, refetch } = useQuery({
    queryKey: ['license-tiers'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('license_tiers')
        .select('*')
        .order('display_order');
      
      if (error) throw error;
      return data as LicenseTier[];
    },
  });

  const handleEdit = (tier: LicenseTier) => {
    setSelectedTier(tier);
    setEditorOpen(true);
  };

  const handleAdd = () => {
    setSelectedTier(null);
    setEditorOpen(true);
  };

  const handleDelete = async (tierId: string) => {
    if (!confirm('Are you sure you want to delete this tier? This may affect existing doctor licenses.')) {
      return;
    }

    const { error } = await supabase
      .from('license_tiers')
      .delete()
      .eq('id', tierId);

    if (error) {
      toast.error('Failed to delete tier');
      return;
    }

    toast.success('Tier deleted successfully');
    refetch();
  };

  return (
    <div className="space-y-6">
      <PlatformVersionCard />

      <Card>

        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>License Tiers</CardTitle>
              <CardDescription>
                Manage license tier configurations for doctor quotas
              </CardDescription>
            </div>
            <Button onClick={handleAdd}>
              <Plus className="h-4 w-4 mr-2" />
              Add Tier
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="text-center py-8 text-muted-foreground">Loading tiers...</div>
          ) : !tiers || tiers.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              No license tiers configured
            </div>
          ) : (
            <div className="space-y-3">
              {tiers.map((tier) => (
                <div
                  key={tier.id}
                  className="flex items-center justify-between p-4 border rounded-lg hover:bg-accent/50 transition-colors"
                >
                  <div className="flex-1">
                    <div className="flex items-center gap-3">
                      <h3 className="text-heading-xs font-semibold">{tier.tier_label}</h3>
                      {!tier.is_active && (
                        <span className="px-2 py-1 text-xs rounded-full bg-muted text-muted-foreground">
                          Inactive
                        </span>
                      )}
                    </div>
                    <p className="text-body-sm text-muted-foreground mt-1">
                      {tier.description || 'No description'}
                    </p>
                    <div className="flex gap-4 mt-2 text-body-sm">
                      <span>
                        <span className="font-medium">Branches:</span> {tier.max_branches}
                      </span>
                      <span>
                        <span className="font-medium">Kiosks:</span> {tier.max_kiosks}
                      </span>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" onClick={() => handleEdit(tier)}>
                      Edit
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleDelete(tier.id)}
                    >
                      Delete
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <LatchedScanAlertsCard />
      <ScanAppointmentBackfillCard />

      <LicenseTierEditor
        open={editorOpen}
        onOpenChange={setEditorOpen}
        tier={selectedTier}
        onSuccess={() => {
          refetch();
          setEditorOpen(false);
        }}
      />
    </div>
  );
};
