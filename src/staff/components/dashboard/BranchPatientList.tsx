import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { Users, Search, Phone, Calendar, ChevronLeft, ChevronRight, IndianRupee, CheckCircle2, Filter } from 'lucide-react';
import { format } from 'date-fns';
import { useDebouncedSearch } from '@/hooks/useDebouncedSearch';

interface Patient {
  id: string;
  full_name: string;
  phone: string | null;
  last_visit: string | null;
  pendingDues: number;
}

interface BranchPatientListProps {
  branchId: string;
}

const PAGE_SIZE = 15;

export const BranchPatientList: React.FC<BranchPatientListProps> = ({ branchId }) => {
  const navigate = useNavigate();
  const [patients, setPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [showDueOnly, setShowDueOnly] = useState(false);
  const { searchInput, setSearchInput, debouncedValue } = useDebouncedSearch(300);

  const fetchPatients = useCallback(async () => {
    try {
      setLoading(true);

      // 1. Fetch appointments to build patient list
      const { data: aptData, error: aptError } = await supabase
        .from('appointments')
        .select('patient_id, appointment_date, patient:profiles!appointments_patient_id_fkey(id, full_name, phone)')
        .eq('branch_id', branchId)
        .is('deleted_at', null)
        .order('appointment_date', { ascending: false })
        .limit(1000);

      if (aptError) throw aptError;

      // 2. Fetch pending dues
      const { data: duesData, error: duesError } = await supabase
        .from('invoices')
        .select('patient_id, balance_amount')
        .eq('branch_id', branchId)
        .eq('payment_status', 'pending')
        .gt('balance_amount', 0);

      if (duesError) throw duesError;

      // Aggregate dues by patient
      const duesMap = new Map<string, number>();
      (duesData || []).forEach((inv: any) => {
        if (!inv.patient_id) return;
        duesMap.set(inv.patient_id, (duesMap.get(inv.patient_id) || 0) + Number(inv.balance_amount));
      });

      // Deduplicate patients
      const patientMap = new Map<string, Patient>();
      (aptData || []).forEach((apt: any) => {
        if (!apt.patient?.id) return;
        if (!patientMap.has(apt.patient.id)) {
          patientMap.set(apt.patient.id, {
            id: apt.patient.id,
            full_name: apt.patient.full_name || 'Unknown',
            phone: apt.patient.phone,
            last_visit: apt.appointment_date,
            pendingDues: duesMap.get(apt.patient.id) || 0,
          });
        }
      });

      let patientList = Array.from(patientMap.values());

      // Client-side search filter
      if (debouncedValue) {
        const q = debouncedValue.toLowerCase();
        patientList = patientList.filter(p =>
          p.full_name.toLowerCase().includes(q) ||
          p.phone?.includes(q)
        );
      }

      // Due filter
      if (showDueOnly) {
        patientList = patientList.filter(p => p.pendingDues > 0);
      }

      const start = page * PAGE_SIZE;
      setHasMore(patientList.length > start + PAGE_SIZE);
      setPatients(patientList.slice(start, start + PAGE_SIZE));
    } catch (error) {
      console.error('Error fetching patients:', error);
    } finally {
      setLoading(false);
    }
  }, [branchId, debouncedValue, page, showDueOnly]);

  useEffect(() => {
    setPage(0);
  }, [debouncedValue, showDueOnly]);

  useEffect(() => {
    fetchPatients();
  }, [fetchPatients]);

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2 text-base">
            <Users className="h-5 w-5" />
            Branch Patients
          </CardTitle>
          <Button
            variant={showDueOnly ? 'default' : 'outline'}
            size="sm"
            onClick={() => setShowDueOnly(v => !v)}
            className="h-7 text-xs gap-1"
          >
            <Filter className="h-3 w-3" />
            Due Only
          </Button>
        </div>
        <div className="relative mt-3">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by name or phone..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            className="pl-8 h-9 text-sm"
          />
        </div>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map(i => <Skeleton key={i} className="h-14 w-full" />)}
          </div>
        ) : patients.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <Users className="h-8 w-8 mx-auto mb-2 opacity-40" />
            <p className="text-sm">No patients found</p>
          </div>
        ) : (
          <>
            <ScrollArea className="max-h-[400px]">
              <div className="space-y-2">
                {patients.map(patient => (
                  <div
                    key={patient.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => navigate(`/staff/patient-profile/${patient.id}`)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        navigate(`/staff/patient-profile/${patient.id}`);
                      }
                    }}
                    className="flex items-center gap-3 p-3 rounded-lg border bg-card hover:shadow-sm hover:bg-muted/40 cursor-pointer transition-all"
                  >
                    <Avatar className="h-9 w-9 shrink-0">
                      <AvatarFallback className="text-xs font-semibold bg-primary/10 text-primary">
                        {patient.full_name.split(' ').map(n => n[0]).join('').slice(0, 2)}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-sm truncate">{patient.full_name}</p>
                      <div className="flex items-center gap-3 text-xs text-muted-foreground">
                        {patient.phone && (
                          <span className="flex items-center gap-1">
                            <Phone className="h-3 w-3" />
                            {patient.phone}
                          </span>
                        )}
                        {patient.last_visit && (
                          <span className="flex items-center gap-1">
                            <Calendar className="h-3 w-3" />
                            Last: {format(new Date(patient.last_visit), 'MMM d, yyyy')}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="shrink-0">
                      {patient.pendingDues > 0 ? (
                        <Badge variant="destructive" className="gap-1 text-xs">
                          <IndianRupee className="h-3 w-3" />
                          {patient.pendingDues.toLocaleString('en-IN')} due
                        </Badge>
                      ) : (
                        <span className="flex items-center gap-1 text-xs text-scoring-excellent">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Clear
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </ScrollArea>
            <div className="flex items-center justify-between mt-3 pt-3 border-t">
              <Button
                variant="outline"
                size="sm"
                disabled={page === 0}
                onClick={() => setPage(p => p - 1)}
              >
                <ChevronLeft className="h-4 w-4 mr-1" />
                Previous
              </Button>
              <span className="text-xs text-muted-foreground">Page {page + 1}</span>
              <Button
                variant="outline"
                size="sm"
                disabled={!hasMore}
                onClick={() => setPage(p => p + 1)}
              >
                Next
                <ChevronRight className="h-4 w-4 ml-1" />
              </Button>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
};
