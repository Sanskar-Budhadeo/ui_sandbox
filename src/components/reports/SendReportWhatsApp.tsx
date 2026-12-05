import React from 'react';
import { ManualReportShareModal } from './ManualReportShareModal';

export interface SendReportWhatsAppProps {
  analysisId: string;
  analysisType: 'facial' | 'hair' | 'skin' | 'medicine' | 'cosmetic' | 'case_sheet';
  patientName: string;
  patientPhone?: string;
  patientId?: string;
  clinicId?: string;
  branchId?: string;
  iconOnly?: boolean;
  variant?: 'default' | 'outline' | 'ghost' | 'secondary';
  size?: 'default' | 'sm' | 'lg' | 'icon';
  className?: string;
  /** React element to render for PDF generation (e.g. FacialReportPrint) */
  printElement?: React.ReactElement;
  /** Hide the built-in trigger button (when opening from an external menu). */
  hideTrigger?: boolean;
  /** Controlled open state — pair with onOpenChange. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  onSentSuccess?: () => void;
}

/**
 * SendReportWhatsApp component
 * Upgraded in Phase 5 to route through ManualReportShareModal, ensuring:
 * - Server-side patient registered phone resolution
 * - Consent verification
 * - Role-based access control (RBAC)
 * - Review and custom doctor remarks
 * - Double-click idempotency protection
 * - Honest delivery status tracking via report_delivery_log
 */
export const SendReportWhatsApp: React.FC<SendReportWhatsAppProps> = ({
  analysisId,
  analysisType,
  patientName,
  patientPhone,
  patientId,
  clinicId,
  branchId,
  iconOnly = false,
  variant = 'outline',
  size = 'sm',
  className = '',
  printElement,
  hideTrigger = false,
  open,
  onOpenChange,
  onSentSuccess,
}) => {
  return (
    <ManualReportShareModal
      analysisId={analysisId}
      analysisType={analysisType as any}
      patientId={patientId}
      clinicId={clinicId}
      branchId={branchId}
      patientName={patientName}
      patientPhone={patientPhone}
      printElement={printElement}
      variant={variant}
      size={size}
      className={className}
      iconOnly={iconOnly}
      triggerButton={hideTrigger ? <span style={{ display: 'none' }} /> : undefined}
      open={open}
      onOpenChange={onOpenChange}
      onSentSuccess={onSentSuccess}
    />
  );
};

export default SendReportWhatsApp;
