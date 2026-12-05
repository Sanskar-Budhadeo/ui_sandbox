import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { CheckCircle2, User } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { AdvertisementCarousel } from './AdvertisementCarousel';

interface Advertisement {
  title: string;
  description: string;
  image?: string;
}

interface KioskThankYouScreenProps {
  patientName: string;
  doctorName?: string;
  clinicName?: string;
  advertisements?: Advertisement[];
  onComplete: () => void;
  autoResetSeconds?: number;
  message?: string;
}

export const KioskThankYouScreen = ({ 
  patientName, 
  doctorName,
  clinicName = 'Our Clinic',
  advertisements = [],
  onComplete,
  autoResetSeconds = 15,
  message
}: KioskThankYouScreenProps) => {
  const [countdown, setCountdown] = useState(autoResetSeconds);

  const defaultAdvertisements: Advertisement[] = [
    {
      title: '🌟 Premium Skin Analysis',
      description: 'Get comprehensive insights into your skin health with our AI-powered analysis',
      image: '🔬'
    },
    {
      title: '💆‍♀️ Advanced Hair Treatment',
      description: 'Restore your hair health with personalized treatment plans',
      image: '💇'
    },
    {
      title: '🎯 Personalized Care',
      description: 'Receive customized recommendations based on your unique analysis',
      image: '📋'
    },
    {
      title: '👨‍⚕️ Expert Consultation',
      description: 'Book a follow-up appointment with our specialists',
      image: '📅'
    }
  ];

  const displayAds = advertisements.length > 0 ? advertisements : defaultAdvertisements;

  useEffect(() => {
    const timer = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          onComplete();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [onComplete]);

  return (
    <div className="flex flex-col min-h-screen bg-background">
      {/* Main Content */}
      <div className="flex-1 min-h-0 flex items-center justify-center p-3 sm:p-6">
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="text-center space-y-3 sm:space-y-4 max-w-2xl w-full"
        >
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ delay: 0.2, type: 'spring', stiffness: 200 }}
          >
            <CheckCircle2 className="w-12 h-12 sm:w-16 sm:h-16 text-scoring-excellent mx-auto" />
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4 }}
          >
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold mb-1">Thank You!</h2>
            <p className="text-base sm:text-lg text-foreground">{patientName}</p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.6 }}
            className="space-y-2 sm:space-y-3"
          >
            <div className="inline-flex items-center gap-2 bg-scoring-excellent/10 text-scoring-excellent px-4 py-2 rounded-full">
              <CheckCircle2 className="w-4 h-4" />
              <span className="font-semibold text-xs sm:text-sm">Images captured successfully</span>
            </div>

            <div className="flex items-center justify-center gap-2 text-sm sm:text-base text-primary">
              <div className="animate-spin rounded-full h-4 w-4 border-2 border-primary border-t-transparent" />
              <span>{message || 'Your analysis is processing in the background'}</span>
            </div>

            {doctorName && (
              <p className="flex items-center justify-center gap-2 text-xs sm:text-sm text-muted-foreground">
                <User className="w-4 h-4" />
                <span>Dr. {doctorName} will review your results shortly</span>
              </p>
            )}

            <p className="font-semibold text-foreground text-sm sm:text-base pt-1">
              Please wait for staff assistance
            </p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.8 }}
            className="space-y-2 sm:space-y-3 pt-1"
          >
            <div className="text-xs sm:text-sm text-muted-foreground">
              Auto-reset in{' '}
              <span className="font-bold text-base sm:text-lg text-primary">{countdown}</span>s
            </div>

            <Button
              variant="default"
              onClick={onComplete}
              className="h-11 px-8 text-primary-foreground"
            >
              Done
            </Button>
          </motion.div>
        </motion.div>
      </div>

      {/* Advertisement Footer - responsive height */}
      <motion.footer
        initial={{ y: 50, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ delay: 0.5 }}
        className="shrink-0 bg-muted/30 border-t border-border p-2 sm:p-3"
      >
        <div className="max-w-screen-xl mx-auto h-20 sm:h-24 md:h-28 lg:h-32">
          <AdvertisementCarousel advertisements={displayAds} autoPlayInterval={5000} />
        </div>
      </motion.footer>
    </div>
  );
};
