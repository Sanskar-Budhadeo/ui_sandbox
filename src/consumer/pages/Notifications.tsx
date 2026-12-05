import React from 'react';
import { NotificationCenter } from '@/components/notifications/NotificationCenter';
import { MobilePageTemplate } from '@/components/mobile/MobilePageTemplate';
import { motion } from 'framer-motion';

const Notifications: React.FC = () => {
  return (
    <MobilePageTemplate>
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
      >
        <NotificationCenter variant="full" />
      </motion.div>
    </MobilePageTemplate>
  );
};

export default Notifications;
