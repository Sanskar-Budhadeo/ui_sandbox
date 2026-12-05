import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useGPAuth } from '../hooks/useGPAuth';
import { useToast } from '@/hooks/use-toast';
import { useTablePagination } from '@/hooks/useTablePagination';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from '@/components/ui/pagination';
import { ArrowLeft, ExternalLink, Send } from 'lucide-react';
import { MediKnoLogo } from '@/components/mobile/MediknoLogo';

interface ReferralRow {
  id: string;
  status: string;
  priority: string | null;
  referral_date: string;
  created_at: string | null;
  referred_specialty: string | null;
  referral_reason: string | null;
  external_doctor_name: string | null;
  referral_destination: string | null;
  referral_source: string | null;
  patient_id: string;
  patientName?: string;
}

const statusVariant = (status: string): 'secondary' | 'outline' | 'destructive' => {
  if (status === 'completed' || status === 'accepted') return 'secondary';
  if (status === 'declined' || status === 'cancelled') return 'destructive';
  return 'outline';
};

/** Parses `referral_source` values like "gp_derma_report:123" or "report:123"
 * saved when a referral originates from a report, into a viewable link. */
const parseReportLink = (source: string | null): { type: string; id: string } | null => {
  if (!source || !source.includes(':')) return null;
  const [type, id] = source.split(':');
  if (!type || !id) return null;
  return { type, id };
};

export const GPReferralsListPage: React.FC = () => {
  const navigate = useNavigate();
  const { gpProfile, loading: authLoading } = useGPAuth();
  const { toast } = useToast();
  const [rows, setRows] = useState<ReferralRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (authLoading) return;
    if (!gpProfile?.id) {
      setLoading(false);
      return;
    }

    (async () => {
      setLoading(true);
      const { data, error } = await supabase
        .from('referrals')
        .select('id, status, priority, referral_date, created_at, referred_specialty, referral_reason, external_doctor_name, referral_destination, referral_source, patient_id')
        .eq('gp_id', gpProfile.id)
        .order('created_at', { ascending: false });

      if (error) {
        console.error('Failed to load referrals:', error);
        toast({
          title: 'Could not load referrals',
          description: error.message,
          variant: 'destructive',
        });
        setRows([]);
        setLoading(false);
        return;
      }

      const list = data || [];
      const patientIds = Array.from(new Set(list.map((r) => r.patient_id).filter(Boolean)));
      let namesById: Record<string, string> = {};
      if (patientIds.length > 0) {
        const { data: profiles } = await supabase
          .from('profiles')
          .select('id, full_name')
          .in('id', patientIds);
        namesById = Object.fromEntries((profiles || []).map((p: any) => [p.id, p.full_name]));
      }

      setRows(list.map((r) => ({ ...r, patientName: namesById[r.patient_id] || 'Unknown patient' })));
      setLoading(false);
    })();
  }, [gpProfile?.id, authLoading, toast]);

  const { paginatedData, currentPage, pageSize, totalItems, setCurrentPage } = useTablePagination(rows, 10);
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));

  return (
    <div className="w-full bg-background">
      <div className="sticky top-0 z-nav bg-card border-b border-border px-4 py-3">
        <div className="flex items-center justify-between">
          <Button variant="ghost" size="sm" onClick={() => navigate(-1)}>
            <ArrowLeft className="w-4 h-4 mr-1" />
            Back
          </Button>
          <MediKnoLogo size="xs" animated={false} />
          <div className="w-16" />
        </div>
      </div>

      <div className="p-4 max-w-2xl mx-auto space-y-3">
        <h1 className="sr-only">My Referrals</h1>

        {loading ? (
          <div className="space-y-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <Card key={i}>
                <CardContent className="p-4 space-y-2">
                  <Skeleton className="h-4 w-1/2" />
                  <Skeleton className="h-3 w-1/3" />
                  <Skeleton className="h-3 w-2/3" />
                </CardContent>
              </Card>
            ))}
          </div>
        ) : rows.length === 0 ? (
          <Card>
            <CardContent className="py-10 text-center">
              <div className="mx-auto w-12 h-12 rounded-full bg-muted flex items-center justify-center mb-2">
                <Send className="w-5 h-5 text-muted-foreground" />
              </div>
              <p className="text-sm text-muted-foreground">No referrals yet.</p>
              <p className="text-xs text-muted-foreground mt-1">Referrals you submit will show up here.</p>
            </CardContent>
          </Card>
        ) : (
          <>
            <div className="space-y-3">
              {paginatedData.map((r) => {
                const reportLink = parseReportLink(r.referral_source);
                return (
                  <Card key={r.id}>
                    <CardContent className="p-4 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold truncate">{r.patientName}</p>
                          <p className="text-xs text-muted-foreground truncate">
                            Referred to: {r.external_doctor_name || r.referral_destination || r.referred_specialty || 'Specialist'}
                          </p>
                        </div>
                        <div className="flex flex-col items-end gap-1 flex-shrink-0">
                          <Badge variant={statusVariant(r.status)} className="text-[10px]">{r.status}</Badge>
                          {r.priority && r.priority !== 'normal' && (
                            <Badge className="text-[10px] bg-amber-100 text-amber-800 hover:bg-amber-100">{r.priority}</Badge>
                          )}
                        </div>
                      </div>
                      {r.referral_reason && (
                        <p className="text-xs"><span className="text-muted-foreground">Reason: </span>{r.referral_reason}</p>
                      )}
                      <div className="flex items-center justify-between pt-1">
                        <span className="text-[11px] text-muted-foreground">
                          {r.referral_date ? new Date(r.referral_date).toLocaleDateString() : (r.created_at ? new Date(r.created_at).toLocaleDateString() : '')}
                        </span>
                        {reportLink && (
                          <button
                            className="text-[11px] text-primary flex items-center gap-1"
                            onClick={() => navigate(`/gp/report/${reportLink.type}/${reportLink.id}`)}
                          >
                            View report <ExternalLink className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>

            {totalPages > 1 && (
              <Pagination>
                <PaginationContent>
                  <PaginationItem>
                    <PaginationPrevious
                      onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                      className={currentPage === 1 ? 'pointer-events-none opacity-50' : 'cursor-pointer'}
                    />
                  </PaginationItem>
                  {Array.from({ length: totalPages }).map((_, i) => (
                    <PaginationItem key={i}>
                      <PaginationLink
                        isActive={currentPage === i + 1}
                        onClick={() => setCurrentPage(i + 1)}
                        className="cursor-pointer"
                      >
                        {i + 1}
                      </PaginationLink>
                    </PaginationItem>
                  ))}
                  <PaginationItem>
                    <PaginationNext
                      onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
                      className={currentPage === totalPages ? 'pointer-events-none opacity-50' : 'cursor-pointer'}
                    />
                  </PaginationItem>
                </PaginationContent>
              </Pagination>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default GPReferralsListPage;
