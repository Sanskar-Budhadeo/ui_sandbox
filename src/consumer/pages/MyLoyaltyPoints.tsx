import { useState, useEffect } from 'react';
import { Badge } from '@/components/ui/badge';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Gift, Star, TrendingUp } from 'lucide-react';
import { format } from 'date-fns';
import { MobileCard, MobileEmptyState, MobileSectionHeader } from '@/components/ui/mobile-card';
import { ExpandableText } from '@/components/ui/expandable-text';
import { MobilePageTemplate } from '@/components/mobile/MobilePageTemplate';

interface LoyaltyProgram {
  id: string;
  total_points: number;
  redeemed_points: number;
  tier_status: string | null;
  program_name: string;
  clinic_name: string;
}

interface LoyaltyTransaction {
  id: string;
  points: number;
  transaction_type: string;
  description: string | null;
  created_at: string;
}

export const MyLoyaltyPoints = () => {
  const { user } = useAuth();
  const [programs, setPrograms] = useState<LoyaltyProgram[]>([]);
  const [transactions, setTransactions] = useState<LoyaltyTransaction[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user?.id) {
      fetchLoyalty();
    }
  }, [user?.id]);

  const fetchLoyalty = async () => {
    if (!user?.id) return;
    setLoading(true);

    try {
      const { data: loyaltyData, error } = await supabase
        .from('patient_loyalty')
        .select(`
          id,
          total_points,
          redeemed_points,
          program_id,
          loyalty_programs(
            program_name,
            clinic_id,
            clinics(clinic_name)
          )
        `)
        .eq('patient_id', user.id);

      if (error) throw error;

      const formatted = (loyaltyData as any[])?.map(l => ({
        id: l.id,
        total_points: l.total_points || 0,
        redeemed_points: l.redeemed_points || 0,
        tier_status: null,
        program_name: l.loyalty_programs?.program_name || 'Loyalty Program',
        clinic_name: l.loyalty_programs?.clinics?.clinic_name || 'Unknown Clinic'
      })) || [];

      setPrograms(formatted);

      if (formatted.length > 0) {
        const loyaltyIds = formatted.map(p => p.id);
        const { data: txns } = await supabase
          .from('loyalty_transactions')
          .select('*')
          .in('loyalty_id', loyaltyIds)
          .order('created_at', { ascending: false })
          .limit(20);

        setTransactions(txns || []);
      }
    } catch (error) {
      console.error('Error fetching loyalty:', error);
    } finally {
      setLoading(false);
    }
  };

  const totalPoints = programs.reduce((sum, p) => sum + (p.total_points - p.redeemed_points), 0);

  const getTierColor = (tier: string | null) => {
    switch (tier?.toLowerCase()) {
      case 'gold': return 'bg-yellow-500 text-yellow-50';
      case 'silver': return 'bg-gray-400 text-gray-50';
      case 'platinum': return 'bg-purple-500 text-purple-50';
      default: return 'bg-primary text-primary-foreground';
    }
  };

  return (
    <MobilePageTemplate loading={loading}>
      {/* Total Points */}
      <MobileCard className="bg-gradient-to-br from-primary/10 to-primary/5 border-primary/20">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-primary/20 flex items-center justify-center">
            <Star className="h-6 w-6 text-primary" />
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Available Points</p>
            <p className="text-2xl font-bold text-foreground">{totalPoints.toLocaleString()}</p>
          </div>
        </div>
      </MobileCard>

      {/* Program Cards */}
      {programs.length === 0 ? (
        <MobileEmptyState
          icon={<Gift />}
          title="No loyalty programs"
          description="Visit a clinic to join their rewards program!"
        />
      ) : (
        <div className="space-y-3">
          <MobileSectionHeader title="Programs" />
          {programs.map(program => {
            const available = program.total_points - program.redeemed_points;
            return (
              <MobileCard key={program.id}>
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <p className="font-medium text-sm text-foreground">{program.program_name}</p>
                    <p className="text-xs text-muted-foreground">{program.clinic_name}</p>
                  </div>
                  {program.tier_status && (
                    <Badge className={getTierColor(program.tier_status)}>
                      {program.tier_status}
                    </Badge>
                  )}
                </div>
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="bg-muted/30 rounded-lg py-2">
                    <p className="text-lg font-bold text-primary">{available}</p>
                    <p className="text-xs text-muted-foreground">Available</p>
                  </div>
                  <div className="bg-muted/30 rounded-lg py-2">
                    <p className="text-lg font-bold text-foreground">{program.total_points}</p>
                    <p className="text-xs text-muted-foreground">Earned</p>
                  </div>
                  <div className="bg-muted/30 rounded-lg py-2">
                    <p className="text-lg font-bold text-muted-foreground">{program.redeemed_points}</p>
                    <p className="text-xs text-muted-foreground">Redeemed</p>
                  </div>
                </div>
              </MobileCard>
            );
          })}
        </div>
      )}

      {/* Transaction History */}
      <div className="space-y-3">
        <MobileSectionHeader title="Points History" />
        {transactions.length === 0 ? (
          <MobileCard>
            <p className="text-sm text-muted-foreground text-center py-4">No transactions yet</p>
          </MobileCard>
        ) : (
          <MobileCard noPadding>
            <div className="divide-y divide-border/50">
              {transactions.map(tx => (
                <div key={tx.id} className="flex items-center justify-between p-4">
                  <div className="flex items-center gap-3">
                    <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                      tx.transaction_type === 'earn' ? 'bg-scoring-excellent/10' : 'bg-primary/10'
                    }`}>
                      {tx.transaction_type === 'earn' ? (
                        <TrendingUp className="h-4 w-4 text-scoring-excellent" />
                      ) : (
                        <Gift className="h-4 w-4 text-primary" />
                      )}
                    </div>
                    <div>
                      <p className="font-medium text-sm text-foreground capitalize">{tx.transaction_type}</p>
                      {tx.description && (
                        <ExpandableText 
                          text={tx.description}
                          maxLines={1}
                          className="max-w-[150px]"
                        />
                      )}
                      <p className="text-xs text-muted-foreground">
                        {format(new Date(tx.created_at), 'MMM d, yyyy')}
                      </p>
                    </div>
                  </div>
                  <p className={`font-semibold text-sm ${
                    tx.points > 0 ? 'text-scoring-excellent' : 'text-primary'
                  }`}>
                    {tx.points > 0 ? '+' : ''}{tx.points} pts
                  </p>
                </div>
              ))}
            </div>
          </MobileCard>
        )}
      </div>
    </MobilePageTemplate>
  );
};
