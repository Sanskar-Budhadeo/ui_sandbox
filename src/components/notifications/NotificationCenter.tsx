import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Bell, Check, CheckCheck, Calendar, MessageSquare, AlertCircle, Clock, CalendarCheck, CalendarX, LogIn, CalendarClock, Receipt, IndianRupee, BadgeCheck, ScanText } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { formatDistanceToNow } from 'date-fns';
import { motion, AnimatePresence } from 'framer-motion';

interface Notification {
  id: string;
  notification_type: string;
  message: string;
  is_read: boolean;
  sent_at: string;
  session_id?: string;
  follow_up_id?: string;
  appointment_id?: string | null;
  event?: string | null;
  /** 'session' = clinical notifications table, 'billing' = patient billing notifications */
  source?: 'session' | 'billing' | 'ocr';
  invoice_id?: string | null;
}

const bookingEventIcons: Record<string, React.ReactNode> = {
  booking_created: <Calendar className="h-4 w-4 text-primary" />,
  booking_confirmed: <CalendarCheck className="h-4 w-4 text-scoring-excellent" />,
  booking_cancelled: <CalendarX className="h-4 w-4 text-scoring-poor" />,
  booking_dropped: <CalendarX className="h-4 w-4 text-scoring-critical" />,
  checked_in: <LogIn className="h-4 w-4 text-category-cosmetic" />,
  rescheduled: <CalendarClock className="h-4 w-4 text-scoring-average" />,
};

const notificationIcons: Record<string, React.ReactNode> = {
  follow_up_due: <Calendar className="h-4 w-4 text-primary" />,
  session_reminder: <Clock className="h-4 w-4 text-category-cosmetic" />,
  overdue_alert: <AlertCircle className="h-4 w-4 text-destructive" />,
  appointment: <Calendar className="h-4 w-4 text-category-skin" />,
  message: <MessageSquare className="h-4 w-4 text-category-hair" />,
  billing: <Receipt className="h-4 w-4 text-primary" />,
  document_ocr: <ScanText className="h-4 w-4 text-primary" />,
};

const billingEventIcons: Record<string, React.ReactNode> = {
  invoice_created: <Receipt className="h-4 w-4 text-primary" />,
  invoice_partially_paid: <IndianRupee className="h-4 w-4 text-scoring-average" />,
  invoice_paid: <BadgeCheck className="h-4 w-4 text-scoring-excellent" />,
};

const mapBillingRow = (row: {
  id: string;
  event: string;
  title: string;
  message: string;
  is_read: boolean;
  created_at: string;
  invoice_id?: string | null;
}): Notification => ({
  id: row.id,
  notification_type: 'billing',
  event: row.event,
  message: `${row.title} — ${row.message}`,
  is_read: !!row.is_read,
  sent_at: row.created_at,
  invoice_id: row.invoice_id ?? null,
  source: 'billing',
});

interface NotificationCenterProps {
  variant?: 'icon' | 'full';
}

export const NotificationCenter: React.FC<NotificationCenterProps> = ({ variant = 'icon' }) => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (user?.id) {
      loadNotifications();
      
      // Subscribe to real-time updates
      const channel = supabase
        .channel(`notifications-${Math.random().toString(36).slice(2)}`)
        .on(
          'postgres_changes',
          {
            event: 'INSERT',
            schema: 'public',
            table: 'session_notifications',
            filter: `doctor_id=eq.${user.id}`,
          },
          (payload) => {
            setNotifications(prev => [payload.new as Notification, ...prev]);
          }
        )
        .on(
          'postgres_changes',
          {
            event: 'INSERT',
            schema: 'public',
            table: 'session_notifications',
            filter: `patient_id=eq.${user.id}`,
          },
          (payload) => {
            setNotifications(prev => [payload.new as Notification, ...prev]);
          }
        )
        .on(
          'postgres_changes',
          { event: 'INSERT', schema: 'public', table: 'patient_ocr_notifications', filter: `user_id=eq.${user.id}` },
          () => { void loadNotifications(); }
        )
        .on(
          'postgres_changes',
          {
            event: 'INSERT',
            schema: 'public',
            table: 'patient_billing_notifications',
            filter: `patient_id=eq.${user.id}`,
          },
          (payload) => {
            setNotifications(prev => [mapBillingRow(payload.new as any), ...prev]);
          }
        )
        .subscribe();

      return () => {
        supabase.removeChannel(channel);
      };
    }
  }, [user?.id]);

  const loadNotifications = async () => {
    if (!user?.id) return;
    
    try {
      setLoading(true);
      
      // Get notifications where user is doctor or patient, plus their billing alerts
      const [sessionRes, billingRes, ocrRes] = await Promise.all([
        supabase
          .from('session_notifications')
          .select('*')
          .or(`doctor_id.eq.${user.id},patient_id.eq.${user.id}`)
          .order('sent_at', { ascending: false })
          .limit(50),
        supabase
          .from('patient_billing_notifications')
          .select('id, event, title, message, is_read, created_at, invoice_id')
          .eq('patient_id', user.id)
          .order('created_at', { ascending: false })
          .limit(50),
        supabase.from('patient_ocr_notifications').select('id,event,message,is_read,created_at')
          .eq('user_id', user.id).order('created_at', { ascending: false }).limit(50),
      ]);

      if (sessionRes.error) throw sessionRes.error;

      const sessionItems: Notification[] = (sessionRes.data || []).map((n: any) => ({
        ...n,
        source: 'session' as const,
      }));
      const billingItems: Notification[] = (billingRes.data || []).map(mapBillingRow);
      const ocrItems: Notification[] = (ocrRes.data || []).map(row => ({ id: row.id, notification_type: 'document_ocr', event: row.event, message: row.message, is_read: row.is_read, sent_at: row.created_at, source: 'ocr' }));

      setNotifications(
        [...sessionItems, ...billingItems, ...ocrItems].sort(
          (a, b) => new Date(b.sent_at).getTime() - new Date(a.sent_at).getTime()
        )
      );
    } catch (error) {
      console.error('Error loading notifications:', error);
    } finally {
      setLoading(false);
    }
  };

  const markAsRead = async (notification: Notification) => {
    try {
      const table = notification.source === 'billing'
        ? 'patient_billing_notifications'
        : notification.source === 'ocr' ? 'patient_ocr_notifications'
        : 'session_notifications';

      await supabase
        .from(table)
        .update({ is_read: true })
        .eq('id', notification.id);

      setNotifications(prev =>
        prev.map(n => (n.id === notification.id ? { ...n, is_read: true } : n))
      );
    } catch (error) {
      console.error('Error marking notification as read:', error);
    }
  };

  const markAllAsRead = async () => {
    if (!user?.id) return;
    
    try {
      const unread = notifications.filter(n => !n.is_read);
      if (unread.length === 0) return;

      const sessionIds = unread.filter(n => n.source !== 'billing' && n.source !== 'ocr').map(n => n.id);
      const billingIds = unread.filter(n => n.source === 'billing').map(n => n.id);
      const ocrIds = unread.filter(n => n.source === 'ocr').map(n => n.id);

      await Promise.all([
        ocrIds.length ? supabase.from('patient_ocr_notifications').update({ is_read: true }).in('id', ocrIds) : Promise.resolve(),
        sessionIds.length
          ? supabase.from('session_notifications').update({ is_read: true }).in('id', sessionIds)
          : Promise.resolve(),
        billingIds.length
          ? supabase.from('patient_billing_notifications').update({ is_read: true }).in('id', billingIds)
          : Promise.resolve(),
      ]);

      setNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
    } catch (error) {
      console.error('Error marking all as read:', error);
    }
  };

  const unreadCount = notifications.filter(n => !n.is_read).length;
  const readNotifications = notifications.filter(n => n.is_read);
  const unreadNotifications = notifications.filter(n => !n.is_read);

  const bookingNotifications = notifications.filter(
    n => n.notification_type === 'booking_event'
  );

  const billingNotifications = notifications.filter(n => n.source === 'billing');

  const handleNotificationClick = (notification: Notification) => {
    markAsRead(notification);
    if (notification.source === 'ocr') {
      setOpen(false);
      if (location.pathname.startsWith('/clinic-admin')) navigate('/clinic-admin/documents');
      return;
    }
    if (notification.source === 'billing') {
      setOpen(false);
      // Billing alerts land on Bills & Payments, where the balance can be settled.
      navigate('/bills');
      return;
    }
    if (notification.appointment_id) {
      setOpen(false);
      navigate(`/doctor?appointmentId=${notification.appointment_id}`);
    }
  };

  const renderIcon = (notification: Notification) => {
    if (notification.source === 'billing' && notification.event) {
      return billingEventIcons[notification.event] || <Receipt className="h-4 w-4 text-primary" />;
    }
    if (notification.notification_type === 'booking_event' && notification.event) {
      return bookingEventIcons[notification.event] || <Calendar className="h-4 w-4 text-primary" />;
    }
    return notificationIcons[notification.notification_type] || <Bell className="h-4 w-4" />;
  };

  const NotificationItem = ({ notification }: { notification: Notification }) => (
    <motion.div
      initial={{ opacity: 0, x: -10 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 10 }}
      className={`p-3 border-b border-border last:border-0 hover:bg-muted/50 transition-colors cursor-pointer ${
        !notification.is_read ? 'bg-primary/5' : ''
      }`}
      onClick={() => handleNotificationClick(notification)}
    >
      <div className="flex items-start gap-3">
        <div className="p-2 bg-muted rounded-lg">
          {renderIcon(notification)}
        </div>
        <div className="flex-1 min-w-0">
          <p className={`text-sm ${!notification.is_read ? 'font-medium' : ''}`}>
            {notification.message}
          </p>
          <p className="text-xs text-muted-foreground mt-1">
            {formatDistanceToNow(new Date(notification.sent_at), { addSuffix: true })}
          </p>
        </div>
        {!notification.is_read && (
          <div className="w-2 h-2 bg-primary rounded-full flex-shrink-0 mt-2" />
        )}
      </div>
    </motion.div>
  );

  const renderList = (items: Notification[], emptyLabel: string) => {
    if (loading) {
      return <div className="p-4 text-center text-muted-foreground text-sm">Loading...</div>;
    }
    if (items.length === 0) {
      return (
        <div className="p-8 text-center">
          <Bell className="h-8 w-8 mx-auto text-muted-foreground mb-2" />
          <p className="text-sm text-muted-foreground">{emptyLabel}</p>
        </div>
      );
    }
    return (
      <AnimatePresence>
        {items.slice(0, 10).map(notification => (
          <NotificationItem key={notification.id} notification={notification} />
        ))}
      </AnimatePresence>
    );
  };

  if (variant === 'icon') {
    return (
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button variant="ghost" size="icon" className="relative">
            <Bell className="h-5 w-5" />
            {unreadCount > 0 && (
              <Badge
                variant="destructive"
                className="absolute -top-1 -right-1 h-5 w-5 p-0 flex items-center justify-center text-xs"
              >
                {unreadCount > 9 ? '9+' : unreadCount}
              </Badge>
            )}
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-96 p-0" align="end">
          <div className="flex items-center justify-between p-3 border-b">
            <h4 className="font-semibold text-sm">Notifications</h4>
            {unreadCount > 0 && (
              <Button variant="ghost" size="sm" onClick={markAllAsRead} className="text-xs h-7">
                <CheckCheck className="h-3 w-3 mr-1" />
                Mark all read
              </Button>
            )}
          </div>
          <Tabs defaultValue="all" className="w-full">
            <TabsList className="w-full rounded-none border-b bg-transparent h-9 p-0">
              <TabsTrigger
                value="all"
                className="flex-1 rounded-none data-[state=active]:border-b-2 data-[state=active]:border-primary data-[state=active]:shadow-none h-9"
              >
                All
                {unreadCount > 0 && (
                  <Badge variant="secondary" className="ml-2 h-4 px-1.5 text-[10px]">
                    {unreadCount}
                  </Badge>
                )}
              </TabsTrigger>
              <TabsTrigger
                value="bookings"
                className="flex-1 rounded-none data-[state=active]:border-b-2 data-[state=active]:border-primary data-[state=active]:shadow-none h-9"
              >
                Bookings
                {bookingNotifications.filter(n => !n.is_read).length > 0 && (
                  <Badge variant="secondary" className="ml-2 h-4 px-1.5 text-[10px]">
                    {bookingNotifications.filter(n => !n.is_read).length}
                  </Badge>
                )}
              </TabsTrigger>
              <TabsTrigger
                value="billing"
                className="flex-1 rounded-none data-[state=active]:border-b-2 data-[state=active]:border-primary data-[state=active]:shadow-none h-9"
              >
                Bills
                {billingNotifications.filter(n => !n.is_read).length > 0 && (
                  <Badge variant="secondary" className="ml-2 h-4 px-1.5 text-[10px]">
                    {billingNotifications.filter(n => !n.is_read).length}
                  </Badge>
                )}
              </TabsTrigger>
            </TabsList>
            <TabsContent value="all" className="m-0">
              <ScrollArea className="h-80">
                {renderList(notifications, 'No notifications yet')}
              </ScrollArea>
            </TabsContent>
            <TabsContent value="billing" className="m-0">
              <ScrollArea className="h-80">
                {renderList(billingNotifications, 'No bill updates yet')}
              </ScrollArea>
            </TabsContent>
            <TabsContent value="bookings" className="m-0">
              <ScrollArea className="h-80">
                {renderList(bookingNotifications, 'No booking events yet')}
              </ScrollArea>
            </TabsContent>
          </Tabs>
          <div className="p-2 border-t text-center">
            <Button
              variant="link"
              size="sm"
              className="text-xs"
              onClick={() => {
                setOpen(false);
                const seg = location.pathname.split('/')[1];
                const base = ['clinic-admin', 'staff', 'admin', 'doctor'].includes(seg) ? `/${seg}` : '/doctor';
                navigate(`${base}/notifications`);
              }}
            >
              View all notifications →
            </Button>
          </div>
        </PopoverContent>
      </Popover>
    );
  }

  // Full page variant
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Notifications</h2>
        {unreadCount > 0 && (
          <Button variant="outline" size="sm" onClick={markAllAsRead}>
            <CheckCheck className="h-4 w-4 mr-2" />
            Mark all as read
          </Button>
        )}
      </div>

      <Tabs defaultValue="unread">
        <TabsList>
          <TabsTrigger value="unread">
            Unread
            {unreadCount > 0 && (
              <Badge variant="secondary" className="ml-2">
                {unreadCount}
              </Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="all">All</TabsTrigger>
          <TabsTrigger value="billing">
            Bills &amp; payments
            {billingNotifications.filter(n => !n.is_read).length > 0 && (
              <Badge variant="secondary" className="ml-2">
                {billingNotifications.filter(n => !n.is_read).length}
              </Badge>
            )}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="unread" className="mt-4">
          {unreadNotifications.length === 0 ? (
            <div className="p-8 text-center border rounded-lg">
              <Check className="h-8 w-8 mx-auto text-scoring-excellent mb-2" />
              <p className="text-muted-foreground">All caught up!</p>
            </div>
          ) : (
            <div className="border rounded-lg divide-y">
              <AnimatePresence>
                {unreadNotifications.map(notification => (
                  <NotificationItem key={notification.id} notification={notification} />
                ))}
              </AnimatePresence>
            </div>
          )}
        </TabsContent>

        <TabsContent value="all" className="mt-4">
          {notifications.length === 0 ? (
            <div className="p-8 text-center border rounded-lg">
              <Bell className="h-8 w-8 mx-auto text-muted-foreground mb-2" />
              <p className="text-muted-foreground">No notifications</p>
            </div>
          ) : (
            <div className="border rounded-lg divide-y">
              <AnimatePresence>
                {notifications.map(notification => (
                  <NotificationItem key={notification.id} notification={notification} />
                ))}
              </AnimatePresence>
            </div>
          )}
        </TabsContent>

        <TabsContent value="billing" className="mt-4">
          {billingNotifications.length === 0 ? (
            <div className="p-8 text-center border rounded-lg">
              <Receipt className="h-8 w-8 mx-auto text-muted-foreground mb-2" />
              <p className="text-muted-foreground">
                No bill updates yet. You'll see a note here when a bill is raised, part-paid or fully settled.
              </p>
            </div>
          ) : (
            <div className="border rounded-lg divide-y">
              <AnimatePresence>
                {billingNotifications.map(notification => (
                  <NotificationItem key={notification.id} notification={notification} />
                ))}
              </AnimatePresence>
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default NotificationCenter;
