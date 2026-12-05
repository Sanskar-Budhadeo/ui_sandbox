
import React from 'react';
import { motion } from 'framer-motion';
import { MediKnoLogo } from '@/components/mobile/MediknoLogo';
import { useMobileDetection } from '@/hooks/useMobileDetection';

export const AuthHeader = () => {
  const { isMobile } = useMobileDetection();
  
  return (
    <motion.div
      initial={{ opacity: 0, y: -20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6 }}
      className="text-center"
    >
      <div className={`flex justify-center ${isMobile ? 'mb-3' : 'mb-6'}`}>
        <motion.div
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ delay: 0.2, duration: 0.6 }}
          className={`${isMobile ? 'p-2' : 'p-4'} bg-primary/10 rounded-2xl border border-primary/20`}
        >
          <MediKnoLogo size={isMobile ? "sm" : "lg"} animated={true} />
        </motion.div>
      </div>
      
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3, duration: 0.6 }}
      >
        <h1 className={`${isMobile ? 'text-display-md' : 'text-display-lg'} font-bold ${isMobile ? 'mb-2' : 'mb-3'} text-foreground`}>
          Welcome to MediKno
        </h1>
        {!isMobile && (
          <>
            <p className="text-heading-md text-muted-foreground max-w-md mx-auto leading-relaxed">
              AI-Powered Health & Safety Analysis Platform
            </p>
            <motion.div 
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.5, duration: 0.5 }}
              className="mt-3 inline-flex items-center px-4 py-2 bg-primary/10 text-primary font-medium text-body-md rounded-lg border border-primary/20"
            >
              Know Before You Use
            </motion.div>
          </>
        )}
      </motion.div>
    </motion.div>
  );
};
