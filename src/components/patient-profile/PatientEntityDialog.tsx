import React from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { format, isValid, parseISO } from 'date-fns';
import {
  Pill, FlaskConical, FileSignature, StickyNote, CreditCard, Bell,
  ClipboardList, AlarmClock, Gift, Wallet, Package, Crown,
} from 'lucide-react';

export type EntityType =
  | 'prescription' | 'lab' | 'treatment_plan' | 'consent' | 'note' | 'payment'
  | 'notification' | 'reminder' | 'membership' | 'package' | 'wallet'
  | 'gift_card' | 'referral' | 'product' | 'generic';

interface Props {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  title: string;
  subtitle?: string;
  entity: any | null;
  type?: EntityType;
  hiddenKeys?: string[];
  children?: React.ReactNode;
}

const DEFAULT_HIDDEN = new Set([
  'id', 'patient_id', 'doctor_id', 'clinic_id', 'branch_id',
  'created_by', 'updated_by', 'updated_at', 'deleted_at',
]);

const humanise = (k: string) =>
  k.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

const fmtDate = (v: any, withTime = false) => {
  if (!v) return '—';
  try {
    const d = typeof v === 'string' ? parseISO(v) : new Date(v);
    if (!isValid(d)) return String(v);
    return format(d, withTime ? 'dd MMM yyyy, h:mm a' : 'dd MMM yyyy');
  } catch {
    return String(v);
  }
};

const Field: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div className="grid grid-cols-[140px_1fr] gap-3 items-start py-2 border-b border-border/50 last:border-0">
    <div className="text-xs font-medium text-muted-foreground uppercase tracking-wide">{label}</div>
    <div className="min-w-0 text-sm">{children}</div>
  </div>
);

const renderScalar = (value: any): React.ReactNode => {
  if (value == null || value === '') return <span className="text-muted-foreground">—</span>;
  if (typeof value === 'boolean') return <Badge variant={value ? 'default' : 'outline'}>{value ? 'Yes' : 'No'}</Badge>;
  if (typeof value === 'number') return <span className="font-medium">{value.toLocaleString()}</span>;
  if (typeof value === 'string') {
    if (/^\d{4}-\d{2}-\d{2}/.test(value)) return <span>{fmtDate(value, true)}</span>;
    if (value.length > 200) return <p className="whitespace-pre-wrap leading-relaxed">{value}</p>;
    return <span>{value}</span>;
  }
  return <span>{String(value)}</span>;
};

// ============ TYPED RENDERERS ============

const PrescriptionView: React.FC<{ entity: any }> = ({ entity }) => {
  const meds: any[] = Array.isArray(entity.medications) ? entity.medications : [];
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3">
        <Field label="Rx Number">{entity.prescription_number || '—'}</Field>
        <Field label="Date">{fmtDate(entity.created_at)}</Field>
        {entity.follow_up_date && <Field label="Follow-up">{fmtDate(entity.follow_up_date)}</Field>}
      </div>

      <div>
        <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-2">
          Medications ({meds.length})
        </div>
        {meds.length === 0 ? (
          <p className="text-sm text-muted-foreground">No medications recorded</p>
        ) : (
          <div className="space-y-2">
            {meds.map((m: any, i: number) => (
              <Card key={i} className="border-l-4 border-l-category-medicine">
                <CardContent className="p-3">
                  <div className="flex items-start gap-2.5">
                    <Pill className="h-4 w-4 text-category-medicine mt-0.5 shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-sm">
                        {m.name || m.medicine_name || m.drug_name || 'Medication'}
                        {m.dosage && <span className="text-muted-foreground font-normal"> · {m.dosage}</span>}
                        {m.strength && <span className="text-muted-foreground font-normal"> · {m.strength}</span>}
                      </p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {[m.frequency, m.timing, m.duration].filter(Boolean).join(' · ') || '—'}
                      </p>
                      {(m.indication || m.instructions || m.notes) && (
                        <p className="text-xs text-foreground/80 mt-1">
                          {m.indication && <span className="font-medium">For: </span>}
                          {m.indication || m.instructions || m.notes}
                        </p>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      {entity.notes && (
        <div>
          <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-1">Notes</div>
          <p className="text-sm whitespace-pre-wrap">{entity.notes}</p>
        </div>
      )}
    </div>
  );
};

const LabOrderView: React.FC<{ entity: any }> = ({ entity }) => {
  const hasResult = entity.result_value != null && entity.result_value !== '';
  return (
    <div className="space-y-4">
      <div className="flex items-start gap-3">
        <FlaskConical className="h-5 w-5 text-category-cosmetic mt-0.5" />
        <div>
          <p className="font-semibold text-base">{entity.test_name}</p>
          <p className="text-xs text-muted-foreground capitalize">
            {entity.test_category || 'Laboratory'}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Field label="Status">
          <Badge variant="outline" className="capitalize">{(entity.status || 'pending').replace(/_/g, ' ')}</Badge>
        </Field>
        <Field label="Priority">
          <Badge variant={entity.priority && entity.priority !== 'normal' ? 'destructive' : 'outline'} className="capitalize">
            {entity.priority || 'normal'}
          </Badge>
        </Field>
        <Field label="Ordered">{fmtDate(entity.ordered_at)}</Field>
        <Field label="Completed">{fmtDate(entity.completed_at)}</Field>
      </div>

      {hasResult && (
        <Card className="bg-muted/30">
          <CardContent className="p-4">
            <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-2">Result</div>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold text-foreground">{entity.result_value}</span>
              {entity.result_unit && <span className="text-sm text-muted-foreground">{entity.result_unit}</span>}
            </div>
            {entity.reference_range && (
              <p className="text-xs text-muted-foreground mt-1">
                Reference range: {typeof entity.reference_range === 'object'
                  ? JSON.stringify(entity.reference_range)
                  : entity.reference_range}
              </p>
            )}
          </CardContent>
        </Card>
      )}

      {entity.notes && (
        <div>
          <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-1">Notes</div>
          <p className="text-sm whitespace-pre-wrap">{entity.notes}</p>
        </div>
      )}
    </div>
  );
};

const TreatmentPlanView: React.FC<{ entity: any }> = ({ entity }) => {
  const data = entity.suggestion_data || {};
  const items: any[] = Array.isArray(data) ? data : (data.items || data.procedures || data.medications || []);
  const keys = typeof data === 'object' && !Array.isArray(data) ? Object.keys(data) : [];

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 flex-wrap">
        <Badge variant="secondary" className="capitalize">
          {entity.suggestion_type?.replace(/_/g, ' ') || 'Plan'}
        </Badge>
        {entity.priority && <Badge variant="outline" className="capitalize">{entity.priority}</Badge>}
        {entity.status && <Badge className="capitalize">{entity.status}</Badge>}
      </div>

      <Field label="Created">{fmtDate(entity.created_at, true)}</Field>

      {items.length > 0 && (
        <div>
          <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-2">
            Plan items ({items.length})
          </div>
          <div className="space-y-2">
            {items.map((it: any, i: number) => (
              <Card key={i}>
                <CardContent className="p-3">
                  <p className="text-sm font-medium">
                    {typeof it === 'string' ? it : (it.name || it.title || it.procedure_name || it.medicine_name || `Item ${i + 1}`)}
                  </p>
                  {typeof it === 'object' && (it.description || it.schedule || it.frequency || it.duration) && (
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {[it.description, it.schedule, it.frequency, it.duration].filter(Boolean).join(' · ')}
                    </p>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      {items.length === 0 && keys.length > 0 && (
        <div className="space-y-1">
          <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-1">Details</div>
          {keys.map((k) => (
            <Field key={k} label={humanise(k)}>{renderScalar(data[k])}</Field>
          ))}
        </div>
      )}
    </div>
  );
};

const ConsentView: React.FC<{ entity: any }> = ({ entity }) => {
  const tpl = entity.consent_templates;
  const sig = entity.signature_data || entity.signature_image;
  return (
    <div className="space-y-4">
      <div className="flex items-start gap-3">
        <FileSignature className="h-5 w-5 text-category-skin mt-0.5" />
        <div>
          <p className="font-semibold text-base">{tpl?.template_name || 'Consent Form'}</p>
          <Badge variant={entity.consent_status === 'signed' ? 'default' : 'outline'} className="capitalize mt-1">
            {entity.consent_status}
          </Badge>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Field label="Created">{fmtDate(entity.created_at, true)}</Field>
        <Field label="Signed At">{fmtDate(entity.signature_timestamp, true)}</Field>
        {entity.witness_name && <Field label="Witness">{entity.witness_name}</Field>}
      </div>

      {sig && typeof sig === 'string' && sig.startsWith('data:image') && (
        <div>
          <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-2">Signature</div>
          <div className="border rounded-lg p-3 bg-muted/30 flex justify-center">
            <img src={sig} alt="Signature" className="max-h-32 object-contain" />
          </div>
        </div>
      )}

      {tpl?.template_content && (
        <div>
          <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-2">Consent body</div>
          <ScrollArea className="max-h-48 border rounded-lg p-3">
            <p className="text-sm whitespace-pre-wrap leading-relaxed">{tpl.template_content}</p>
          </ScrollArea>
        </div>
      )}
    </div>
  );
};

const NoteView: React.FC<{ entity: any }> = ({ entity }) => (
  <div className="space-y-4">
    <div className="flex items-center gap-2">
      <StickyNote className="h-5 w-5 text-category-hair" />
      <span className="text-sm text-muted-foreground">{fmtDate(entity.created_at, true)}</span>
    </div>
    <Separator />
    <p className="text-sm whitespace-pre-wrap leading-relaxed">{entity.notes || entity.content || '—'}</p>
  </div>
);

const PaymentView: React.FC<{ entity: any }> = ({ entity }) => (
  <div className="space-y-4">
    <div className="flex items-center gap-3">
      <CreditCard className="h-5 w-5 text-category-cosmetic" />
      <div>
        <p className="text-2xl font-bold">₹{Number(entity.amount || 0).toLocaleString()}</p>
        <Badge variant={entity.status === 'completed' || entity.status === 'success' ? 'default' : 'outline'} className="capitalize mt-0.5">
          {entity.status || 'recorded'}
        </Badge>
      </div>
    </div>
    <div className="grid grid-cols-2 gap-3">
      <Field label="Date">{fmtDate(entity.payment_date, true)}</Field>
      <Field label="Method"><span className="capitalize">{entity.payment_method?.replace(/_/g, ' ') || '—'}</span></Field>
      <Field label="Transaction ID">{entity.transaction_id || '—'}</Field>
      <Field label="Invoice">{entity.invoices?.invoice_number || '—'}</Field>
    </div>
    {entity.notes && (
      <div>
        <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-1">Notes</div>
        <p className="text-sm whitespace-pre-wrap">{entity.notes}</p>
      </div>
    )}
  </div>
);

const NotificationView: React.FC<{ entity: any }> = ({ entity }) => (
  <div className="space-y-4">
    <div className="flex items-center gap-3">
      <Bell className="h-5 w-5 text-category-medicine" />
      <div>
        <p className="font-medium capitalize">{entity.channel || entity.notification_type || 'Notification'}</p>
        <p className="text-xs text-muted-foreground">{entity.template_name || entity.message_type || ''}</p>
      </div>
    </div>
    <div className="grid grid-cols-2 gap-3">
      <Field label="Sent At">{fmtDate(entity.sent_at || entity.created_at, true)}</Field>
      <Field label="Delivered">{fmtDate(entity.delivered_at, true)}</Field>
      <Field label="Status"><Badge variant="outline" className="capitalize">{entity.status || '—'}</Badge></Field>
      <Field label="Recipient">{entity.recipient_phone || entity.recipient_name || '—'}</Field>
    </div>
    {(entity.message_content || entity.message) && (
      <div>
        <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-1">Message</div>
        <Card>
          <CardContent className="p-3">
            <p className="text-sm whitespace-pre-wrap">{entity.message_content || entity.message}</p>
          </CardContent>
        </Card>
      </div>
    )}
    {entity.error_message && (
      <div>
        <div className="text-xs font-semibold uppercase tracking-wide text-destructive mb-1">Error</div>
        <p className="text-sm text-destructive">{entity.error_message}</p>
      </div>
    )}
  </div>
);

const ReminderView: React.FC<{ entity: any }> = ({ entity }) => (
  <div className="space-y-4">
    <div className="flex items-center gap-3">
      <AlarmClock className="h-5 w-5 text-category-hair" />
      <div>
        <p className="font-medium capitalize">{entity.reminder_type?.replace(/_/g, ' ') || 'Reminder'}</p>
        <Badge variant="outline" className="capitalize text-xs mt-0.5">{entity.delivery_status || 'pending'}</Badge>
      </div>
    </div>
    <div className="grid grid-cols-2 gap-3">
      <Field label="Scheduled">{fmtDate(entity.scheduled_time, true)}</Field>
      <Field label="Sent">{fmtDate(entity.sent_at, true)}</Field>
      <Field label="Channel"><span className="capitalize">{entity.delivery_method || '—'}</span></Field>
    </div>
    {entity.reminder_content && (
      <div>
        <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-1">Content</div>
        <Card><CardContent className="p-3"><p className="text-sm whitespace-pre-wrap">{entity.reminder_content}</p></CardContent></Card>
      </div>
    )}
  </div>
);

const BalanceView: React.FC<{ entity: any; icon: React.ElementType; label: string; hiddenKeys?: string[] }> = ({ entity, icon: Icon, label, hiddenKeys = [] }) => {
  const hidden = new Set([
    ...DEFAULT_HIDDEN,
    'membership_programs', 'service_packages', 'program_id', 'package_id',
    'treatment_packages', 'treatment_package',
    ...hiddenKeys,
  ]);
  const fields = Object.entries(entity).filter(([k, v]) => !hidden.has(k) && v !== undefined && v !== null && v !== '');
  const renderVal = (v: any) => {
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      const name = (v as any).package_name ?? (v as any).program_name ?? (v as any).name ?? (v as any).title;
      return renderScalar(name ?? '—');
    }
    return renderScalar(v);
  };
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <Icon className="h-5 w-5 text-primary" />
        <p className="font-semibold">{label}</p>
      </div>
      <div className="space-y-1">
        {fields.map(([k, v]) => (
          <Field key={k} label={humanise(k)}>{renderVal(v)}</Field>
        ))}
      </div>
    </div>
  );
};

const GenericView: React.FC<{ entity: any; hiddenKeys?: string[] }> = ({ entity, hiddenKeys = [] }) => {
  const hidden = new Set([...DEFAULT_HIDDEN, ...hiddenKeys]);
  const fields = Object.entries(entity).filter(([k, v]) => !hidden.has(k) && v !== undefined);
  if (fields.length === 0) return <p className="text-sm text-muted-foreground">No details available.</p>;
  return (
    <div className="space-y-1">
      {fields.map(([k, v]) => {
        // Smart array of objects → card list
        if (Array.isArray(v) && v.length > 0 && typeof v[0] === 'object' && v[0] !== null) {
          return (
            <div key={k} className="py-2 border-b border-border/50">
              <div className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-2">{humanise(k)}</div>
              <div className="space-y-2">
                {v.map((item: any, i: number) => {
                  const title = item.name || item.title || item.label || `Item ${i + 1}`;
                  const rest = Object.entries(item).filter(([ik]) => !['name', 'title', 'label'].includes(ik));
                  return (
                    <Card key={i}>
                      <CardContent className="p-3">
                        <p className="font-medium text-sm">{title}</p>
                        {rest.length > 0 && (
                          <div className="mt-1 text-xs text-muted-foreground space-x-2">
                            {rest.map(([rk, rv]) => (
                              <span key={rk}>
                                <span className="font-medium">{humanise(rk)}:</span>{' '}
                                {typeof rv === 'object' ? JSON.stringify(rv) : String(rv ?? '—')}
                              </span>
                            ))}
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            </div>
          );
        }
        if (v && typeof v === 'object' && !Array.isArray(v)) {
          const subKeys = Object.keys(v);
          if (subKeys.length > 0 && subKeys.length < 12) {
            return (
              <div key={k} className="py-2 border-b border-border/50">
                <div className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-2">{humanise(k)}</div>
                <div className="pl-3 space-y-1">
                  {subKeys.map((sk) => (
                    <Field key={sk} label={humanise(sk)}>{renderScalar((v as any)[sk])}</Field>
                  ))}
                </div>
              </div>
            );
          }
        }
        return <Field key={k} label={humanise(k)}>{renderScalar(v)}</Field>;
      })}
    </div>
  );
};

// ============ MAIN DIALOG ============

export const PatientEntityDialog: React.FC<Props> = ({
  open, onOpenChange, title, subtitle, entity, type = 'generic', hiddenKeys, children,
}) => {
  if (!entity) return null;

  const renderBody = () => {
    switch (type) {
      case 'prescription': return <PrescriptionView entity={entity} />;
      case 'lab': return <LabOrderView entity={entity} />;
      case 'treatment_plan': return <TreatmentPlanView entity={entity} />;
      case 'consent': return <ConsentView entity={entity} />;
      case 'note': return <NoteView entity={entity} />;
      case 'payment': return <PaymentView entity={entity} />;
      case 'notification': return <NotificationView entity={entity} />;
      case 'reminder': return <ReminderView entity={entity} />;
      case 'membership': return <BalanceView entity={entity} icon={Crown} label="Membership" hiddenKeys={hiddenKeys} />;
      case 'package': return <BalanceView entity={entity} icon={Package} label="Package" hiddenKeys={hiddenKeys} />;
      case 'wallet': return <BalanceView entity={entity} icon={Wallet} label="Wallet" hiddenKeys={hiddenKeys} />;
      case 'gift_card': return <BalanceView entity={entity} icon={Gift} label="Gift Card" hiddenKeys={hiddenKeys} />;
      case 'referral': return <BalanceView entity={entity} icon={ClipboardList} label="Referral" hiddenKeys={hiddenKeys} />;
      case 'product': return <BalanceView entity={entity} icon={Package} label="Product" hiddenKeys={hiddenKeys} />;
      default: return <GenericView entity={entity} hiddenKeys={hiddenKeys} />;
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[85vh] flex flex-col p-0 gap-0">
        <DialogHeader className="px-6 py-4 border-b shrink-0">
          <DialogTitle className="text-base">{title}</DialogTitle>
          {subtitle && <DialogDescription className="text-xs">{subtitle}</DialogDescription>}
        </DialogHeader>
        <ScrollArea className="flex-1 min-h-0">
          <div className="px-6 py-4">
            {renderBody()}
            {children}
          </div>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
};

export default PatientEntityDialog;
