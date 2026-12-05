import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/contexts/AuthContext';
import { usePatientMessages } from '@/hooks/usePatientMessages';
import { MessageCircle, Bell, Calendar, Clock, AlertCircle, CheckCheck } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { MobileCard, MobileEmptyState } from '@/components/ui/mobile-card';
import { MobilePageTemplate } from '@/components/mobile/MobilePageTemplate';
import { ExpandableText } from '@/components/ui/expandable-text';
import { CategoryPillSelector } from '@/components/mobile/CategoryPillSelector';
import { AnimatedListItem } from '@/components/mobile/AnimatedListItem';
import { SwipeableCard, archiveAction } from '@/components/mobile/SwipeableCard';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '@/lib/utils';

export const Messages = () => {
  const { user } = useAuth();
  const { messages, loading, unreadCount, markAsRead, markAllAsRead } = usePatientMessages();
  const [filter, setFilter] = useState<string>('all');

  const getMessageIcon = (type: string) => {
    switch (type) {
      case 'appointment':
        return <Calendar className="h-5 w-5 text-primary" />;
      case 'reminder':
        return <Clock className="h-5 w-5 text-scoring-average" />;
      case 'alert':
        return <AlertCircle className="h-5 w-5 text-scoring-poor" />;
      default:
        return <Bell className="h-5 w-5 text-muted-foreground" />;
    }
  };

  const getIconBg = (type: string) => {
    switch (type) {
      case 'appointment':
        return 'bg-primary/10';
      case 'reminder':
        return 'bg-scoring-average/10';
      case 'alert':
        return 'bg-scoring-poor/10';
      default:
        return 'bg-muted/50';
    }
  };

  const filteredMessages = filter === 'unread' 
    ? messages.filter(m => !m.read_at)
    : messages;

  const filterOptions = [
    { value: 'all', label: 'All', emoji: '📬' },
    { value: 'unread', label: `Unread${unreadCount > 0 ? ` (${unreadCount})` : ''}`, emoji: '🔔' }
  ];

  return (
    <MobilePageTemplate loading={loading}>
      {/* Header with Filter and Mark All Read */}
      <div className="flex items-center justify-between gap-3 mb-4">
        <CategoryPillSelector
          options={filterOptions}
          selected={filter}
          onChange={setFilter}
        />
        {unreadCount > 0 && (
          <motion.div whileTap={{ scale: 0.95 }}>
            <Button 
              variant="ghost" 
              size="sm"
              onClick={markAllAsRead}
              className="text-xs text-primary hover:text-primary/80 gap-1"
            >
              <CheckCheck className="h-3.5 w-3.5" />
              Mark all read
            </Button>
          </motion.div>
        )}
      </div>

      {/* Messages List */}
      <AnimatePresence mode="wait">
        {filteredMessages.length === 0 ? (
          <motion.div
            key="empty"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
          >
            <MobileEmptyState
              icon={<MessageCircle />}
              title={filter === 'unread' ? 'All caught up! 🎉' : 'No messages yet'}
              description={filter === 'unread' ? "You've read all your messages" : "You'll receive appointment reminders and clinic updates here"}
            />
          </motion.div>
        ) : (
          <motion.div 
            key="list"
            className="space-y-3"
            initial="hidden"
            animate="visible"
            variants={{
              hidden: { opacity: 0 },
              visible: { opacity: 1, transition: { staggerChildren: 0.05 } }
            }}
          >
            {filteredMessages.map((message, index) => (
              <AnimatedListItem key={message.id} index={index}>
                <SwipeableCard
                  rightAction={archiveAction(() => markAsRead(message.id))}
                >
                  <MobileCard 
                    variant={!message.read_at ? 'highlight' : 'default'}
                    className="cursor-pointer"
                    onClick={() => !message.read_at && markAsRead(message.id)}
                  >
                    <div className="flex items-start gap-3">
                      <motion.div 
                        className={cn(
                          "w-11 h-11 rounded-xl flex items-center justify-center shrink-0",
                          getIconBg(message.sender_type)
                        )}
                        whileTap={{ scale: 0.95 }}
                      >
                        {getMessageIcon(message.sender_type)}
                      </motion.div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <p className={cn(
                            "font-medium text-sm",
                            !message.read_at ? 'text-foreground' : 'text-muted-foreground'
                          )}>
                            {message.sender_name || 'Clinic Message'}
                          </p>
                          {!message.read_at && (
                            <motion.div 
                              className="w-2.5 h-2.5 rounded-full bg-primary shrink-0 mt-1.5"
                              initial={{ scale: 0 }}
                              animate={{ scale: 1 }}
                              transition={{ type: 'spring' }}
                            />
                          )}
                        </div>
                        <ExpandableText 
                          text={message.message_content}
                          maxLines={2}
                          className="mt-0.5"
                          textClassName="text-sm"
                        />
                        <div className="flex items-center gap-2 mt-2.5">
                          <span className="text-xs text-muted-foreground">
                            {formatDistanceToNow(new Date(message.created_at), { addSuffix: true })}
                          </span>
                          {message.clinic_name && (
                            <>
                              <span className="text-xs text-muted-foreground/50">•</span>
                              <span className="text-xs text-muted-foreground truncate max-w-[120px]">
                                {message.clinic_name}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  </MobileCard>
                </SwipeableCard>
              </AnimatedListItem>
            ))}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Sample Messages for Empty State */}
      {messages.length === 0 && (
        <motion.div 
          className="space-y-3 mt-8 opacity-50"
          initial={{ opacity: 0 }}
          animate={{ opacity: 0.5 }}
          transition={{ delay: 0.3 }}
        >
          <p className="text-xs text-center text-muted-foreground mb-3">Example notifications:</p>
          <MobileCard>
            <div className="flex items-start gap-3">
              <div className="w-11 h-11 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
                <Calendar className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="font-medium text-sm">Appointment Reminder</p>
                <p className="text-xs text-muted-foreground mt-0.5">Your appointment is scheduled for tomorrow at 10:00 AM</p>
              </div>
            </div>
          </MobileCard>
          <MobileCard>
            <div className="flex items-start gap-3">
              <div className="w-11 h-11 rounded-xl bg-scoring-average/10 flex items-center justify-center shrink-0">
                <Clock className="h-5 w-5 text-scoring-average" />
              </div>
              <div>
                <p className="font-medium text-sm">Medication Reminder</p>
                <p className="text-xs text-muted-foreground mt-0.5">Don't forget to take your evening medication</p>
              </div>
            </div>
          </MobileCard>
        </motion.div>
      )}
    </MobilePageTemplate>
  );
};
