import React from 'react';
import { NotificationCenter } from '@/components/notifications/NotificationCenter';

export interface NotificationsPageProps {
  variant?: 'full' | 'icon';
  className?: string;
}

export const NotificationsPage: React.FC<NotificationsPageProps> = ({
  variant = 'full',
  className = 'space-y-6 max-w-4xl mx-auto',
}) => {
  return (
    <div className={className}>
      <NotificationCenter variant={variant} />
    </div>
  );
};

export default NotificationsPage;
