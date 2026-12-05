import { useEffect, useState } from 'react';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { fetchSegmentCustomers, type SegmentFilter } from '@/hooks/useSegmentCustomerCount';
import { Loader2, User } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  clinicId: string;
  segmentName: string;
  filter: SegmentFilter;
}

export default function CustomersDrawer({ open, onOpenChange, clinicId, segmentName, filter }: Props) {
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    if (!open) return;
    let stale = false;
    setRows([]);
    setLoading(true);
    fetchSegmentCustomers(clinicId, filter)
      .then(data => { if (!stale) setRows(data); })
      .catch(error => console.error('Could not load segment customers', error))
      .finally(() => { if (!stale) setLoading(false); });
    return () => { stale = true; };
  }, [open, clinicId, JSON.stringify(filter)]);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full sm:max-w-lg overflow-y-auto">
        <SheetHeader>
          <SheetTitle>{segmentName}</SheetTitle>
        </SheetHeader>
        <div className="mt-4 space-y-1">
          {loading ? (
            <div className="flex items-center gap-2 text-muted-foreground text-sm py-8 justify-center">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading customers…
            </div>
          ) : rows.length === 0 ? (
            <p className="text-sm text-muted-foreground py-8 text-center">No customers match.</p>
          ) : (
            rows.map((r) => (
              <button
                key={r.id}
                onClick={() => navigate(`/clinic-admin/patient-profile/${r.id}`)}
                className="w-full flex items-center gap-3 p-2 rounded-md hover:bg-muted text-left"
              >
                <div className="h-8 w-8 rounded-full bg-muted flex items-center justify-center">
                  <User className="h-4 w-4 text-muted-foreground" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">
                    {r.full_name || 'Unnamed'}
                  </p>
                  <p className="text-xs text-muted-foreground truncate">{r.phone || '—'}</p>
                </div>
              </button>
            ))
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
