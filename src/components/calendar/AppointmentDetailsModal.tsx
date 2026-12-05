import { CareDeliveriesList } from '@/clinic-admin/components/care/CareDeliveriesList';
import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  X, Package, Trash2, Loader2, FlaskConical, User, Stethoscope,
  PanelLeftClose, PanelLeftOpen, Maximize2, Minimize2, ZoomIn, ZoomOut,
  MessageSquare, Receipt, Split,
} from 'lucide-react';
import { SchedulerAppointment, Resource } from './types';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { format } from 'date-fns';
import { useAppointmentConsumables } from './hooks/useAppointmentConsumables';
import { LabTestBookingDialog } from '@/components/lab/LabTestBookingDialog';
import StartVisitDrawer from '@/components/visit-workflow/StartVisitDrawer';
import { useClinic } from '@/hooks/useClinic';
import ServiceCommentsTab from '@/components/appointments/ServiceCommentsTab';
import SeparateBillDialog from '@/components/billing/SeparateBillDialog';
import { GroupBillModal } from './GroupBillModal';

interface AppointmentDetailsModalProps {
  appointment: SchedulerAppointment;
  resources: Resource[];
  onClose: () => void;
  onPayment: () => void;
}

const ZOOM_KEY = 'appt-modal-zoom';
const FULLSCREEN_KEY = 'appt-modal-fullscreen';

const ZOOM_CLASSES = ['text-sm', 'text-base', 'text-lg'] as const;

export const AppointmentDetailsModal: React.FC<AppointmentDetailsModalProps> = ({
  appointment,
  resources,
  onClose,
  onPayment,
}) => {
  const provider = resources.find(r => r.id === appointment.providerId);
  const navigate = useNavigate();
  const [showLabBooking, setShowLabBooking] = useState(false);
  const [startVisitOpen, setStartVisitOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'consumables' | 'comments' | 'billing' | 'care'>('consumables');
  const { clinic } = useClinic();

  // Separate-Bill → Group-Bill subset handoff
  const [separateOpen, setSeparateOpen] = useState(false);
  const [groupBillIds, setGroupBillIds] = useState<string[] | null>(null);

  // UI toggles
  const [leftCollapsed, setLeftCollapsed] = useState(false);
  const [zoomIdx, setZoomIdx] = useState<number>(() => {
    const stored = Number(typeof window !== 'undefined' ? localStorage.getItem(ZOOM_KEY) : 1);
    return Number.isFinite(stored) && stored >= 0 && stored < ZOOM_CLASSES.length ? stored : 1;
  });
  const [fullscreen, setFullscreen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? localStorage.getItem(FULLSCREEN_KEY) === '1' : false
  );

  useEffect(() => { localStorage.setItem(ZOOM_KEY, String(zoomIdx)); }, [zoomIdx]);
  useEffect(() => { localStorage.setItem(FULLSCREEN_KEY, fullscreen ? '1' : '0'); }, [fullscreen]);

  const {
    loading, saving, inventoryItems, usedConsumables, totalConsumablesCost,
    addConsumable, removeConsumable,
  } = useAppointmentConsumables({
    appointmentId: appointment.id,
    branchId: appointment.branchId,
  });

  const getStatusBadge = () => {
    const statusConfig: Record<string, { label: string; className: string }> = {
      booked: { label: 'Booked', className: 'bg-amber-100 text-amber-800 border-amber-300' },
      checked_in: { label: 'Checked In', className: 'bg-yellow-100 text-yellow-800 border-yellow-300' },
      in_progress: { label: 'In Progress', className: 'bg-orange-100 text-orange-800 border-orange-300' },
      payment_pending: { label: 'Completed', className: 'bg-green-100 text-green-700 border-green-300' },
      completed: { label: 'Paid', className: 'bg-purple-100 text-purple-800 border-purple-300' },
      cancelled: { label: 'Cancelled', className: 'bg-gray-100 text-gray-600 border-gray-300' },
    };
    const config = statusConfig[appointment.status] || statusConfig.booked;
    return (
      <Badge variant="outline" className={cn('capitalize text-xs', config.className)}>
        {config.label}
      </Badge>
    );
  };

  // Build the SchedulerAppointment subset for GroupBillModal
  const groupBillAppointments = useMemo<SchedulerAppointment[]>(() => {
    if (!groupBillIds || groupBillIds.length === 0) return [];
    // We only have current appointment loaded; pass minimal stubs for the others
    return groupBillIds.map(id =>
      id === appointment.id
        ? appointment
        : ({ ...appointment, id } as SchedulerAppointment)
    );
  }, [groupBillIds, appointment]);

  const containerClass = fullscreen
    ? 'relative w-full h-[100dvh] bg-background shadow-2xl overflow-hidden animate-in fade-in'
    : 'relative w-full max-w-3xl bg-background rounded-xl shadow-2xl overflow-hidden animate-in zoom-in-95';

  const innerHeight = fullscreen ? 'h-[100dvh]' : 'h-[min(600px,calc(100dvh-2rem))]';

  return (
    <div className={cn('fixed inset-0 z-modal flex items-center justify-center', !fullscreen && 'p-4')}>
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />

      {/* Modal */}
      <div className={containerClass}>
        <div className={cn('flex flex-col sm:flex-row', innerHeight)}>
          {/* Left Panel: Appointment Info */}
          {!leftCollapsed && (
            <div className="w-full sm:w-1/3 max-h-[40%] sm:max-h-none shrink-0 bg-muted/30 border-b sm:border-b-0 sm:border-r p-4 sm:p-6 flex flex-col overflow-y-auto">
              <h3 className="font-bold text-xl text-foreground mb-1">{appointment.patientName}</h3>
              <p className="text-sm text-muted-foreground mb-6">
                {appointment.patientPhone || 'No phone saved'}
              </p>

              <div className="space-y-4 text-sm flex-1">
                <div>
                  <span className="block text-xs text-muted-foreground uppercase">Service</span>
                  <span className="font-medium">{appointment.serviceName}</span>
                </div>
                <div>
                  <span className="block text-xs text-muted-foreground uppercase">Provider</span>
                  <span className="font-medium">{provider?.name || appointment.providerName}</span>
                </div>
                <div>
                  <span className="block text-xs text-muted-foreground uppercase">Time</span>
                  <span className="font-medium">
                    {format(appointment.startTime, 'h:mm a')} ({appointment.durationMinutes} min)
                  </span>
                </div>
                <div>
                  <span className="block text-xs text-muted-foreground uppercase">Status</span>
                  {getStatusBadge()}
                </div>

                {usedConsumables.length > 0 && (
                  <div className="pt-4 border-t">
                    <span className="block text-xs text-muted-foreground uppercase">Consumables Total</span>
                    <span className="font-bold text-lg text-primary">
                      ₹{totalConsumablesCost.toFixed(2)}
                    </span>
                  </div>
                )}
              </div>

              <div className="space-y-2 mt-4">
                {appointment.status !== 'completed' && appointment.status !== 'cancelled' && (
                  <Button className="w-full" onClick={() => setStartVisitOpen(true)}>
                    <Stethoscope className="h-4 w-4 mr-1" /> Start Visit
                  </Button>
                )}
                <Button
                  variant="outline"
                  className="w-full"
                  onClick={() => {
                    const basePath = window.location.pathname.includes('/clinic-admin') ? '/clinic-admin' : '/doctor';
                    navigate(`${basePath}/patient-profile/${appointment.patientId}?appointmentId=${appointment.id}`);
                  }}
                >
                  <User className="h-4 w-4 mr-1" /> Patient Profile
                </Button>
                <Button variant="outline" className="w-full" onClick={() => setShowLabBooking(true)}>
                  <FlaskConical className="h-4 w-4 mr-1" /> Order Lab Test
                </Button>
              </div>
            </div>
          )}

          {/* Right Panel: Tabs */}
          <div className={cn('flex flex-col flex-1 min-w-0 min-h-0', ZOOM_CLASSES[zoomIdx])}>
            {/* Header with toggles */}
            <div className="p-3 border-b flex justify-between items-center gap-2">
              <div className="flex items-center gap-1">
                <Button
                  size="icon" variant="ghost" className="h-8 w-8"
                  onClick={() => setLeftCollapsed(v => !v)}
                  title={leftCollapsed ? 'Show summary' : 'Hide summary'}
                >
                  {leftCollapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
                </Button>
                <Button
                  size="icon" variant="ghost" className="h-8 w-8"
                  onClick={() => setZoomIdx(i => Math.max(0, i - 1))}
                  disabled={zoomIdx === 0}
                  title="Zoom out"
                >
                  <ZoomOut className="h-4 w-4" />
                </Button>
                <Button
                  size="icon" variant="ghost" className="h-8 w-8"
                  onClick={() => setZoomIdx(i => Math.min(ZOOM_CLASSES.length - 1, i + 1))}
                  disabled={zoomIdx === ZOOM_CLASSES.length - 1}
                  title="Zoom in"
                >
                  <ZoomIn className="h-4 w-4" />
                </Button>
                <Button
                  size="icon" variant="ghost" className="h-8 w-8"
                  onClick={() => setFullscreen(v => !v)}
                  title={fullscreen ? 'Exit fullscreen' : 'Fullscreen'}
                >
                  {fullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
                </Button>
              </div>
              <button onClick={onClose} aria-label="Close">
                <X className="text-muted-foreground hover:text-foreground" />
              </button>
            </div>

            <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as typeof activeTab)} className="flex-1 min-h-0 flex flex-col overflow-hidden">
              <TabsList className="mx-3 mt-3 grid h-auto grid-cols-2 sm:grid-cols-4 w-auto">
                <TabsTrigger value="consumables" className="gap-1.5">
                  <Package className="h-3.5 w-3.5" /> Consumables
                </TabsTrigger>
                <TabsTrigger value="comments" className="gap-1.5">
                  <MessageSquare className="h-3.5 w-3.5" /> Comments
                </TabsTrigger>
                <TabsTrigger value="billing" className="gap-1.5">
                  <Receipt className="h-3.5 w-3.5" /> Billing
                </TabsTrigger>
                <TabsTrigger value="care" className="gap-1.5">Care msgs</TabsTrigger>
              </TabsList>

              {/* Consumables tab */}
              <TabsContent value="consumables" className="flex-1 min-h-0 overflow-hidden mt-2 flex flex-col data-[state=inactive]:hidden">
                <div className="px-4 py-2 border-b flex items-center gap-2 text-foreground">
                  <Package size={16} className="text-primary" />
                  <span className="font-medium">Service Consumables</span>
                  {saving && <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />}
                </div>

                {loading ? (
                  <div className="flex-1 flex items-center justify-center">
                    <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
                  </div>
                ) : (
                  <>
                    {usedConsumables.length > 0 && (
                      <div className="p-4 bg-primary/5 border-b">
                        <span className="text-xs text-muted-foreground uppercase mb-2 block">Used Items</span>
                        <div className="space-y-2">
                          {usedConsumables.map(item => (
                            <div key={item.id} className="flex items-center justify-between bg-background rounded-lg px-3 py-2">
                              <div>
                                <span className="font-medium">{item.item_name}</span>
                                <span className="text-muted-foreground ml-2">× {item.quantity_used}</span>
                              </div>
                              <div className="flex items-center gap-3">
                                <span className="font-medium">₹{item.total_cost.toFixed(2)}</span>
                                <button
                                  onClick={() => removeConsumable(item.id)}
                                  className="text-destructive hover:bg-destructive/10 p-1 rounded"
                                  disabled={saving}
                                >
                                  <Trash2 size={14} />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="flex-1 min-h-0 overflow-y-auto">
                      <table className="w-full text-sm text-left">
                        <thead className="bg-muted/50 text-muted-foreground border-b sticky top-0">
                          <tr>
                            <th className="px-4 py-3 font-medium">Item Name</th>
                            <th className="px-4 py-3 font-medium">Stock</th>
                            <th className="px-4 py-3 font-medium">Cost</th>
                            <th className="px-4 py-3 font-medium text-right">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                          {inventoryItems.length === 0 ? (
                            <tr>
                              <td colSpan={4} className="px-4 py-8 text-center text-muted-foreground">
                                No inventory items available
                              </td>
                            </tr>
                          ) : (
                            inventoryItems.map(item => (
                              <tr key={item.id} className="hover:bg-muted/30 transition-colors">
                                <td className="px-4 py-3 font-medium text-foreground">
                                  {item.item_name}
                                  <span className="text-xs text-muted-foreground ml-2">({item.item_category})</span>
                                </td>
                                <td className="px-4 py-3">
                                  <span className={cn(
                                    'px-2 py-0.5 rounded-full text-xs',
                                    item.current_stock < 10 ? 'bg-destructive/10 text-destructive' : 'bg-green-100 text-green-700'
                                  )}>
                                    {item.current_stock} {item.unit_of_measure}
                                  </span>
                                </td>
                                <td className="px-4 py-3 text-muted-foreground">₹{item.selling_price}</td>
                                <td className="px-4 py-3 text-right">
                                  <Button
                                    variant="outline" size="sm"
                                    onClick={() => addConsumable(item.id)}
                                    disabled={item.current_stock === 0 || saving}
                                    className="text-xs"
                                  >
                                    + Add
                                  </Button>
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>

                    <div className="p-3 border-t bg-muted/30 text-xs text-muted-foreground">
                      * Consumables are automatically deducted from inventory when added.
                    </div>
                  </>
                )}
              </TabsContent>

              {/* Comments tab */}
              <TabsContent value="comments" className="flex-1 overflow-y-auto mt-2 px-4 pb-4">
                {clinic?.id ? (
                  <ServiceCommentsTab
                    appointmentId={appointment.id}
                    clinicId={clinic.id}
                    branchId={appointment.branchId}
                  />
                ) : (
                  <div className="flex items-center justify-center py-10 text-muted-foreground text-sm">
                    Loading clinic context…
                  </div>
                )}
              </TabsContent>

              <TabsContent value="care" className="flex-1 overflow-y-auto mt-2 px-4 pb-4">
                <CareDeliveriesList appointmentId={appointment.id} />
              </TabsContent>

              {/* Billing tab */}
              <TabsContent value="billing" className="flex-1 overflow-y-auto mt-2 px-4 pb-4 space-y-3">
                <div className="rounded-md border p-4 bg-muted/30">
                  <div className="text-sm font-medium mb-1">Payment</div>
                  <p className="text-xs text-muted-foreground mb-3">
                    Collect payment for this appointment.
                  </p>
                  <Button
                    className="w-full"
                    onClick={onPayment}
                    disabled={appointment.status === 'completed' || appointment.paymentStatus === 'paid'}
                  >
                    <Receipt className="h-4 w-4 mr-1.5" />
                    Go to Payment
                  </Button>
                </div>

                <div className="rounded-md border p-4">
                  <div className="text-sm font-medium mb-1">Separate Bill</div>
                  <p className="text-xs text-muted-foreground mb-3">
                    Split same-day appointments for this patient into their own invoice.
                  </p>
                  <Button variant="outline" className="w-full" onClick={() => setSeparateOpen(true)}>
                    <Split className="h-4 w-4 mr-1.5" />
                    Choose appointments to bill separately
                  </Button>
                </div>
              </TabsContent>
            </Tabs>
          </div>
        </div>
      </div>

      {/* Lab Test Booking Dialog */}
      <LabTestBookingDialog
        open={showLabBooking}
        onOpenChange={setShowLabBooking}
        patientId={appointment.patientId}
        patientName={appointment.patientName}
        doctorId={appointment.providerId}
        branchId={appointment.branchId}
        clinicId={(appointment as any).clinicId || (appointment as any).clinic_id || clinic?.id}
        appointmentId={appointment.id}
      />

      <StartVisitDrawer
        open={startVisitOpen}
        onOpenChange={setStartVisitOpen}
        patientId={appointment.patientId}
        patientName={appointment.patientName}
        appointmentId={appointment.id}
        appointmentDate={appointment.startTime ? new Date(appointment.startTime).toISOString() : null}
        appointmentType={appointment.serviceType ?? null}
        procedureName={appointment.serviceName ?? null}
        clinicId={clinic?.id ?? null}
      />

      {/* Separate Bill flow */}
      <SeparateBillDialog
        open={separateOpen}
        onOpenChange={setSeparateOpen}
        patientId={appointment.patientId}
        patientName={appointment.patientName}
        appointmentDate={appointment.startTime ? new Date(appointment.startTime).toISOString() : new Date().toISOString()}
        currentAppointmentId={appointment.id}
        onConfirm={(ids) => setGroupBillIds(ids)}
      />

      {groupBillIds && groupBillIds.length > 0 && clinic?.id && (
        <GroupBillModal
          open={true}
          onClose={() => setGroupBillIds(null)}
          initialAppointments={groupBillAppointments}
          clinicId={clinic.id}
          branchId={appointment.branchId}
          onComplete={() => { setGroupBillIds(null); onClose(); }}
        />
      )}
    </div>
  );
};
