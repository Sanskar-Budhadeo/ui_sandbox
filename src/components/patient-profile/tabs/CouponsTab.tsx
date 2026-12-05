import { useClinic } from '@/hooks/useClinic';
import RedeemOnInvoiceButton from '../components/RedeemOnInvoiceButton';
import NoirHeroCard from '../components/NoirHeroCard';
import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tag, Percent } from 'lucide-react';
import { format } from 'date-fns';
import { useTabListControls, TabFilterBar, TabPager, countBy } from '../components/TabListControls';

interface Props { patientId: string; appointmentId?: string | null; }
const inr = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`;

const CouponsTab: React.FC<Props> = ({ patientId }) => {
  const { clinic } = useClinic();
  const clinicId = clinic?.id;
  const { data = [], isLoading } = useQuery({
    queryKey: ['patient-coupons-tab', patientId, clinicId],
    queryFn: async () => {
      if (!clinicId) return [];
      const { data } = await supabase
        .from('invoices')
        .select('id, invoice_number, invoice_date, total_amount, coupon_id, coupon_discount_amount, discount_amount, discount_percent, membership_discount')
        .eq('patient_id', patientId).eq('clinic_id', clinicId).order('invoice_date', { ascending: false }).limit(500);
      return (data || [])
        .map((i: any) => {
          const coupon = Number(i.coupon_discount_amount || 0);
          const member = Number(i.membership_discount || 0);
          const manual = Number(i.discount_amount || 0);
          const kind = coupon > 0 ? 'coupon' : member > 0 ? 'membership' : 'manual';
          return { ...i, coupon, member, manual, saved: coupon + member + manual, kind };
        })
        .filter((i: any) => i.saved > 0);
    },
  });

  const totalSaved = data.reduce((s: number, i: any) => s + i.saved, 0);
  const couponSaved = data.reduce((s: number, i: any) => s + i.coupon, 0);
  const ctl = useTabListControls(data, { getSearchText: (i: any) => i.invoice_number || '', getStatus: (i: any) => i.kind, pageSize: 10 });
  const counts = countBy(data, (i: any) => i.kind);

  return (
    <div className="space-y-4">
      <div className="flex justify-end"><RedeemOnInvoiceButton patientId={patientId} /></div>
      <NoirHeroCard eyebrow="Savings" value={inr(totalSaved)} caption="Total saved on bills" icon={Tag}
        stats={[{ label: 'From coupons', value: inr(couponSaved) }, { label: 'Membership', value: inr(data.reduce((x: number, i: any) => x + i.member, 0)) }, { label: 'Discounted bills', value: data.length }]} />

      <TabFilterBar search={ctl.search} onSearch={ctl.setSearch} placeholder="Search invoice #…"
        status={ctl.status} onStatus={ctl.setStatus} counts={counts}
        statusOptions={[{ value: 'coupon', label: 'Coupon' }, { value: 'membership', label: 'Membership' }, { value: 'manual', label: 'Manual' }]} />

      {isLoading ? <p className="text-sm text-muted-foreground">Loading…</p> : !ctl.paginatedData.length ? (
        <Card className="rounded-2xl"><CardContent className="p-8 text-center">
          <Tag className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
          <p className="text-sm text-muted-foreground">No discounts or coupons used yet.</p>
        </CardContent></Card>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {ctl.paginatedData.map((i: any) => (
            <Card key={i.id} className="rounded-2xl border-dashed">
              <CardContent className="p-4 flex items-center gap-3">
                <div className="rounded-full bg-accent p-2 text-accent-foreground"><Percent className="h-4 w-4" /></div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium">{i.invoice_number}</p>
                  <p className="text-xs text-muted-foreground">
                    {i.invoice_date && format(new Date(i.invoice_date), 'dd MMM yyyy')} · Bill {inr(Number(i.total_amount || 0))}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-semibold text-primary">−{inr(i.saved)}</p>
                  <Badge variant="secondary" className="capitalize text-xs">{i.kind}</Badge>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
      <TabPager currentPage={ctl.currentPage} pageSize={ctl.pageSize} totalItems={ctl.totalItems} onPageChange={ctl.setCurrentPage} />
    </div>
  );
};

export default CouponsTab;
