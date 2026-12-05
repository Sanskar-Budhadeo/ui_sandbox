import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { format } from 'date-fns';
import { MapPin, Calendar, Phone, Mail, User, FileText, ClipboardList } from 'lucide-react';

interface EnquiryDetailDialogProps {
  enquiry: any;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function EnquiryDetailDialog({ enquiry, open, onOpenChange }: EnquiryDetailDialogProps) {
  if (!enquiry) return null;

  const getStatusVariant = (status: string) => {
    switch (status) {
      case 'new': return 'default';
      case 'contacted': return 'secondary';
      case 'converted': return 'outline';
      case 'closed': return 'destructive';
      default: return 'outline';
    }
  };

  const interestedServices = Array.isArray(enquiry.interested_services) ? enquiry.interested_services : [];
  const templateName = enquiry.enquiry_form_templates?.template_name;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ClipboardList className="h-5 w-5" />
            Enquiry Details
          </DialogTitle>
          <DialogDescription>Full details of the submitted enquiry</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Patient Info */}
          <div className="space-y-2">
            <h4 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Patient Info</h4>
            <div className="grid grid-cols-2 gap-3">
              <DetailRow icon={<User className="h-3.5 w-3.5" />} label="Name" value={enquiry.full_name} />
              <DetailRow icon={<Phone className="h-3.5 w-3.5" />} label="Phone" value={enquiry.phone} />
              <DetailRow icon={<Mail className="h-3.5 w-3.5" />} label="Email" value={enquiry.email} />
              <DetailRow label="Gender" value={enquiry.gender} className="capitalize" />
              <DetailRow label="Date of Birth" value={enquiry.date_of_birth} />
            </div>
          </div>

          {/* Enquiry Info */}
          <div className="space-y-2 border-t pt-3">
            <h4 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Enquiry Info</h4>
            <div className="grid grid-cols-2 gap-3">
              <DetailRow label="Purpose" value={enquiry.purpose} className="capitalize" />
              <DetailRow label="Source" value={enquiry.source || 'walk-in'} className="capitalize" />
              {enquiry.clinic_branches?.branch_name && (
                <DetailRow icon={<MapPin className="h-3.5 w-3.5" />} label="Branch" value={enquiry.clinic_branches.branch_name} />
              )}
              {templateName && (
                <DetailRow icon={<FileText className="h-3.5 w-3.5" />} label="Form" value={templateName} />
              )}
              <DetailRow
                icon={<Calendar className="h-3.5 w-3.5" />}
                label="Submitted"
                value={enquiry.created_at ? format(new Date(enquiry.created_at), 'dd MMM yyyy, hh:mm a') : undefined}
              />
              <div>
                <p className="text-xs text-muted-foreground">Status</p>
                <Badge variant={getStatusVariant(enquiry.status)} className="capitalize mt-0.5">{enquiry.status}</Badge>
              </div>
            </div>
          </div>

          {/* Interested Services */}
          {interestedServices.length > 0 && (
            <div className="space-y-2 border-t pt-3">
              <h4 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Interested Services</h4>
              <div className="flex flex-wrap gap-1.5">
                {interestedServices.map((s: string, i: number) => (
                  <Badge key={i} variant="secondary" className="text-xs">{s}</Badge>
                ))}
              </div>
            </div>
          )}

          {/* Notes */}
          {enquiry.notes && (
            <div className="space-y-2 border-t pt-3">
              <h4 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Notes</h4>
              <p className="text-sm text-foreground whitespace-pre-wrap">{enquiry.notes}</p>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function DetailRow({ icon, label, value, className }: { icon?: React.ReactNode; label: string; value?: string | null; className?: string }) {
  return (
    <div>
      <p className="text-xs text-muted-foreground flex items-center gap-1">
        {icon}
        {label}
      </p>
      <p className={`text-sm font-medium ${className || ''}`}>{value || '-'}</p>
    </div>
  );
}
