import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, CheckCircle, AlertCircle } from 'lucide-react';
import { EnhancedButton } from '@/components/ui/enhanced-button';
import { EnhancedCard, EnhancedCardContent } from '@/components/ui/enhanced-card';

interface KioskConfirmationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (result: any) => void;
  data: {
    popup_type: string;
    title: string;
    message?: string;
    confirm_text?: string;
    cancel_text?: string;
    patient_id?: string;
    patient_name?: string;
    email?: string;
    phone?: string;
    date_of_birth?: string;
    image_data?: string;
    image_purpose?: string;
    options?: Array<{
      value: string;
      label: string;
      description: string;
      duration: string;
    }>;
    total_images?: number;
    scan_type?: string;
  };
}

export const KioskConfirmationModal: React.FC<KioskConfirmationModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  data
}) => {
  const handleConfirm = (result?: any) => {
    onConfirm(result || { confirmed: true });
  };

  const handleCancel = () => {
    onConfirm({ confirmed: false });
  };

  const renderContent = () => {
    switch (data.popup_type) {
      case 'profile_confirmation':
        return (
          <div className="text-center">
            <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4">
              <CheckCircle className="w-8 h-8 text-primary" />
            </div>
            <h3 className="text-heading-md font-bold text-foreground mb-4">
              {data.title}
            </h3>
            <div className="bg-muted rounded-lg p-4 mb-6 text-left">
              <div className="space-y-3">
                <div>
                  <div className="text-label-sm text-muted-foreground">Name</div>
                  <div className="text-body-md font-medium">{data.patient_name}</div>
                </div>
                {data.email && (
                  <div>
                    <div className="text-label-sm text-muted-foreground">Email</div>
                    <div className="text-body-md font-medium">{data.email}</div>
                  </div>
                )}
                {data.phone && (
                  <div>
                    <div className="text-label-sm text-muted-foreground">Phone</div>
                    <div className="text-body-md font-medium">{data.phone}</div>
                  </div>
                )}
                {data.date_of_birth && (
                  <div>
                    <div className="text-label-sm text-muted-foreground">Date of Birth</div>
                    <div className="text-body-md font-medium">{data.date_of_birth}</div>
                  </div>
                )}
              </div>
            </div>
            <p className="text-body-lg text-muted-foreground mb-8">
              {data.message || 'Is this your profile?'}
            </p>
            <div className="flex gap-4 justify-center">
              <EnhancedButton
                onClick={handleConfirm}
                size="lg"
                className="px-8"
              >
                {data.confirm_text || 'Yes, That\'s Me'}
              </EnhancedButton>
              <EnhancedButton
                onClick={handleCancel}
                variant="outline"
                size="lg"
              >
                {data.cancel_text || 'Not Me'}
              </EnhancedButton>
            </div>
          </div>
        );

      case 'scan_selection':
        return (
          <div>
            <h3 className="text-heading-md font-bold text-foreground mb-6 text-center">
              {data.title}
            </h3>
            <div className="space-y-4 mb-6">
              {data.options?.map((option) => (
                <motion.div
                  key={option.value}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                >
                  <EnhancedCard
                    variant="interactive"
                    className="cursor-pointer"
                    onClick={() => handleConfirm({ scan_type: option.value })}
                  >
                    <EnhancedCardContent className="p-6">
                      <div className="flex justify-between items-start">
                        <div>
                          <h4 className="text-heading-sm font-semibold text-foreground mb-2">
                            {option.label}
                          </h4>
                          <p className="text-body-sm text-muted-foreground mb-2">
                            {option.description}
                          </p>
                          <div className="text-label-sm text-primary font-medium">
                            Duration: {option.duration}
                          </div>
                        </div>
                        <div className="text-2xl">
                          {option.value === 'facial' ? '👤' : 
                           option.value === 'hair' ? '💇' : '🔍'}
                        </div>
                      </div>
                    </EnhancedCardContent>
                  </EnhancedCard>
                </motion.div>
              ))}
            </div>
            <div className="text-center">
              <EnhancedButton
                onClick={handleCancel}
                variant="outline"
                size="lg"
              >
                {data.cancel_text || 'Go Back'}
              </EnhancedButton>
            </div>
          </div>
        );

      case 'image_confirmation':
        return (
          <div className="text-center">
            <h3 className="text-heading-md font-bold text-foreground mb-4">
              {data.title}
            </h3>
            {data.image_data && (
              <div className="mb-6">
                <div className="relative inline-block">
                  <img
                    src={data.image_data}
                    alt="Captured image"
                    className="w-64 h-48 object-cover rounded-lg border-2 border-border"
                  />
                  <div className="absolute top-2 right-2 w-8 h-8 bg-scoring-excellent rounded-full flex items-center justify-center">
                    <CheckCircle className="h-5 w-5 text-white" />
                  </div>
                </div>
              </div>
            )}
            <p className="text-body-lg text-muted-foreground mb-8">
              {data.message}
            </p>
            <div className="flex gap-4 justify-center">
              <EnhancedButton
                onClick={handleConfirm}
                size="lg"
                className="px-8"
              >
                {data.confirm_text || 'Looks Good'}
              </EnhancedButton>
              <EnhancedButton
                onClick={handleCancel}
                variant="outline"
                size="lg"
              >
                {data.cancel_text || 'Retake'}
              </EnhancedButton>
            </div>
          </div>
        );

      case 'registration_confirmation':
        return (
          <div className="text-center">
            <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4">
              <CheckCircle className="w-8 h-8 text-primary" />
            </div>
            <h3 className="text-heading-md font-bold text-foreground mb-4">
              {data.title || 'Confirm Registration Details'}
            </h3>
            <div className="bg-muted rounded-lg p-4 mb-6 text-left">
              <div className="space-y-3">
                <div>
                  <div className="text-label-sm text-muted-foreground">Name</div>
                  <div className="text-body-md font-medium">{data.patient_name}</div>
                </div>
                {data.email && (
                  <div>
                    <div className="text-label-sm text-muted-foreground">Email</div>
                    <div className="text-body-md font-medium">{data.email}</div>
                  </div>
                )}
                {data.phone && (
                  <div>
                    <div className="text-label-sm text-muted-foreground">Phone</div>
                    <div className="text-body-md font-medium">{data.phone}</div>
                  </div>
                )}
                {data.date_of_birth && (
                  <div>
                    <div className="text-label-sm text-muted-foreground">Date of Birth</div>
                    <div className="text-body-md font-medium">{data.date_of_birth}</div>
                  </div>
                )}
              </div>
            </div>
            <p className="text-body-md text-muted-foreground mb-6">
              Please confirm these details are correct before we save your profile.
            </p>
            <div className="flex gap-4 justify-center">
              <EnhancedButton
                onClick={handleConfirm}
                size="lg"
                className="px-8"
              >
                {data.confirm_text || 'Confirm & Save'}
              </EnhancedButton>
              <EnhancedButton
                onClick={handleCancel}
                variant="outline"
                size="lg"
              >
                {data.cancel_text || 'Edit Details'}
              </EnhancedButton>
            </div>
          </div>
        );

      case 'final_confirmation':
        return (
          <div className="text-center">
            <div className="w-16 h-16 bg-scoring-excellent/10 rounded-full flex items-center justify-center mx-auto mb-4">
              <CheckCircle className="w-8 h-8 text-scoring-excellent" />
            </div>
            <h3 className="text-heading-md font-bold text-foreground mb-4">
              {data.title}
            </h3>
            <p className="text-body-lg text-muted-foreground mb-6">
              {data.message}
            </p>
            <div className="bg-muted rounded-lg p-4 mb-8">
              <div className="grid grid-cols-2 gap-4 text-center">
                <div>
                  <div className="text-heading-sm font-bold text-foreground">
                    {data.total_images}
                  </div>
                  <div className="text-label-sm text-muted-foreground">
                    Images Captured
                  </div>
                </div>
                <div>
                  <div className="text-heading-sm font-bold text-foreground capitalize">
                    {data.scan_type}
                  </div>
                  <div className="text-label-sm text-muted-foreground">
                    Scan Type
                  </div>
                </div>
              </div>
            </div>
            <div className="flex gap-4 justify-center">
              <EnhancedButton
                onClick={handleConfirm}
                size="lg"
                className="px-8"
              >
                {data.confirm_text || 'Start Analysis'}
              </EnhancedButton>
              <EnhancedButton
                onClick={handleCancel}
                variant="outline"
                size="lg"
              >
                {data.cancel_text || 'Review Images'}
              </EnhancedButton>
            </div>
          </div>
        );

      default:
        return (
          <div className="text-center">
            <div className="w-16 h-16 bg-muted rounded-full flex items-center justify-center mx-auto mb-4">
              <AlertCircle className="w-8 h-8 text-muted-foreground" />
            </div>
            <h3 className="text-heading-md font-bold text-foreground mb-4">
              {data.title}
            </h3>
            <p className="text-body-lg text-muted-foreground mb-8">
              {data.message}
            </p>
            <EnhancedButton onClick={handleConfirm} size="lg">
              OK
            </EnhancedButton>
          </div>
        );
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-modal"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 20 }}
            className="w-full max-w-md"
          >
            <EnhancedCard variant="elevated">
              <EnhancedCardContent className="p-8 relative">
                <button
                  onClick={onClose}
                  className="absolute top-4 right-4 text-muted-foreground hover:text-foreground transition-colors"
                >
                  <X className="h-5 w-5" />
                </button>
                {renderContent()}
              </EnhancedCardContent>
            </EnhancedCard>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};