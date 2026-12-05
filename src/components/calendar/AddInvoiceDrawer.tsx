import React, { useState, useEffect } from 'react';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { Search, Plus, Calendar, User } from 'lucide-react';
import { cn } from '@/lib/utils';

interface InvoiceWithPatient {
  id: string;
  invoice_number: string;
  patient_id: string;
  patient_name: string;
  subtotal: number;
  total_amount: number;
  status: string;
  created_at: string;
  services: { name: string; price: number }[];
}

interface AddInvoiceDrawerProps {
  open: boolean;
  onClose: () => void;
  onAddInvoice: (invoice: InvoiceWithPatient) => void;
  excludeInvoiceIds: string[];
  clinicId: string;
  branchId?: string;
}

export const AddInvoiceDrawer: React.FC<AddInvoiceDrawerProps> = ({
  open,
  onClose,
  onAddInvoice,
  excludeInvoiceIds,
  clinicId,
  branchId,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [invoices, setInvoices] = useState<InvoiceWithPatient[]>([]);
  const [loading, setLoading] = useState(false);
  const [showTodayOnly, setShowTodayOnly] = useState(true);

  useEffect(() => {
    if (open) {
      fetchInvoices();
    }
  }, [open, showTodayOnly, clinicId, branchId]);

  const fetchInvoices = async () => {
    setLoading(true);
    try {
      let query = supabase
        .from('invoices')
        .select(`
          id,
          invoice_number,
          patient_id,
          subtotal,
          total_amount,
          status,
          created_at,
          profiles!invoices_patient_id_fkey(full_name),
          invoice_items(item_name, unit_price, quantity)
        `)
        .eq('clinic_id', clinicId)
        .in('status', ['pending', 'partially_paid'])
        .order('created_at', { ascending: false });

      if (branchId && branchId !== 'all') {
        query = query.eq('branch_id', branchId);
      }

      if (showTodayOnly) {
        const today = new Date().toISOString().split('T')[0];
        query = query.gte('created_at', today);
      }

      if (excludeInvoiceIds.length > 0) {
        query = query.not('id', 'in', `(${excludeInvoiceIds.join(',')})`);
      }

      const { data, error } = await query.limit(50);

      if (error) throw error;

      const formattedInvoices: InvoiceWithPatient[] = (data || []).map((inv: any) => ({
        id: inv.id,
        invoice_number: inv.invoice_number,
        patient_id: inv.patient_id,
        patient_name: inv.profiles?.full_name || 'Unknown',
        subtotal: inv.subtotal || 0,
        total_amount: inv.total_amount || 0,
        status: inv.status,
        created_at: inv.created_at,
        services: (inv.invoice_items || []).map((item: any) => ({
          name: item.item_name,
          price: item.unit_price * item.quantity,
        })),
      }));

      setInvoices(formattedInvoices);
    } catch (error) {
      console.error('Error fetching invoices:', error);
    } finally {
      setLoading(false);
    }
  };

  const filteredInvoices = invoices.filter((inv) => {
    if (!searchQuery) return true;
    const query = searchQuery.toLowerCase();
    return (
      inv.invoice_number.toLowerCase().includes(query) ||
      inv.patient_name.toLowerCase().includes(query)
    );
  });

  const handleAddInvoice = (invoice: InvoiceWithPatient) => {
    onAddInvoice(invoice);
    // Don't close - allow adding multiple
  };

  return (
    <Sheet open={open} onOpenChange={onClose}>
      <SheetContent side="right" className="w-full sm:max-w-md">
        <SheetHeader>
          <SheetTitle>Add Invoice to Group</SheetTitle>
        </SheetHeader>

        <div className="mt-4 space-y-4">
          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by invoice # or guest name..."
              className="pl-9"
            />
          </div>

          {/* Toggle for today's invoices */}
          <div className="flex gap-2">
            <Button
              type="button"
              variant={showTodayOnly ? 'default' : 'outline'}
              size="sm"
              onClick={() => setShowTodayOnly(true)}
              className="flex-1"
            >
              <Calendar className="h-4 w-4 mr-1" />
              Today's Open
            </Button>
            <Button
              type="button"
              variant={!showTodayOnly ? 'default' : 'outline'}
              size="sm"
              onClick={() => setShowTodayOnly(false)}
              className="flex-1"
            >
              All Open
            </Button>
          </div>

          {/* Invoice list */}
          <div className="space-y-2 max-h-[calc(100vh-280px)] overflow-y-auto">
            {loading ? (
              <div className="text-center py-8 text-muted-foreground">
                Loading invoices...
              </div>
            ) : filteredInvoices.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                No open invoices found
              </div>
            ) : (
              filteredInvoices.map((invoice) => (
                <div
                  key={invoice.id}
                  className="border rounded-lg p-3 hover:bg-muted/50 transition-colors"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <User className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                        <span className="font-medium truncate">{invoice.patient_name}</span>
                      </div>
                      <p className="text-xs text-muted-foreground mt-1">
                        {invoice.invoice_number}
                      </p>
                      {invoice.services.length > 0 && (
                        <p className="text-xs text-muted-foreground mt-1 truncate">
                          {invoice.services.map(s => s.name).join(', ')}
                        </p>
                      )}
                    </div>
                    <div className="text-right flex-shrink-0">
                      <p className="font-medium">₹{invoice.total_amount.toLocaleString()}</p>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => handleAddInvoice(invoice)}
                        className="mt-1 h-7 text-xs"
                      >
                        <Plus className="h-3 w-3 mr-1" />
                        Add
                      </Button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
};
