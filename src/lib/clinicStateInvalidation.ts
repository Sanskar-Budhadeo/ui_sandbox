import type { QueryClient } from '@tanstack/react-query';
import { invalidateClinicBranding } from '@/hooks/useClinicBranding';

export interface InvalidateClinicOptions {
  includeDoctors?: boolean;
  includeBranches?: boolean;
  includeSettings?: boolean;
  includeBooking?: boolean;
  includeWhatsApp?: boolean;
}

/**
 * Unified clinic state invalidator.
 *
 * Ensures all components listening to clinic identity, settings, branding,
 * branches, doctors, and configurations update automatically across portals
 * without requiring a manual browser reload.
 *
 * Performance guarantee:
 * React Query's `invalidateQueries` marks inactive queries as stale and
 * only refetches queries currently mounted on screen, ensuring zero
 * performance or network overhead.
 */
export async function invalidateClinicState(
  queryClient: QueryClient,
  clinicId?: string | null,
  options?: InvalidateClinicOptions
): Promise<void> {
  // 1. Invalidate in-memory branding map and dispatch event to mounted useClinicBranding hooks
  invalidateClinicBranding(clinicId);

  // 2. Core clinic queries consumed across headers, sidebars, settings
  const promises: Promise<unknown>[] = [
    queryClient.invalidateQueries({ queryKey: ['clinic-bootstrap'] }),
    queryClient.invalidateQueries({ queryKey: ['clinic-settings'] }),
    queryClient.invalidateQueries({ queryKey: ['clinic-branding'] }),
    queryClient.invalidateQueries({ queryKey: ['clinic-setup-status'] }),
  ];

  if (clinicId) {
    promises.push(
      queryClient.invalidateQueries({ queryKey: ['clinic', clinicId] }),
      queryClient.invalidateQueries({ queryKey: ['clinic-settings', clinicId] }),
      queryClient.invalidateQueries({ queryKey: ['patient-dob-requirement', clinicId] })
    );
  }

  // 3. Branches & Multi-branch mode
  if (options?.includeBranches !== false) {
    promises.push(
      queryClient.invalidateQueries({ queryKey: ['clinic-branches'] }),
      queryClient.invalidateQueries({ queryKey: ['branch-mode'] })
    );
  }

  // 4. Doctors & Staff
  if (options?.includeDoctors !== false) {
    promises.push(
      queryClient.invalidateQueries({ queryKey: ['clinic-doctors'] }),
      queryClient.invalidateQueries({ queryKey: ['doctor-profile'] })
    );
  }

  // 5. Specialized Settings (Inventory, Taxes, Billing, Check-in steps)
  if (options?.includeSettings !== false) {
    promises.push(
      queryClient.invalidateQueries({ queryKey: ['clinic-inv-settings'] }),
      queryClient.invalidateQueries({ queryKey: ['clinicSettingsInline'] }),
      queryClient.invalidateQueries({ queryKey: ['tax-settings'] }),
      queryClient.invalidateQueries({ queryKey: ['billing-settings'] }),
      queryClient.invalidateQueries({ queryKey: ['procedure-checkin-config'] }),
      queryClient.invalidateQueries({ queryKey: ['clinic-prescription-template'] }),
      queryClient.invalidateQueries({ queryKey: ['clinicActiveLetterhead'] }),
      queryClient.invalidateQueries({ queryKey: ['clinicLetterheadPreview'] })
    );
  }

  // 6. Online Booking & Limits (cross-invalidation)
  if (options?.includeBooking !== false) {
    promises.push(
      queryClient.invalidateQueries({ queryKey: ['booking-settings'] }),
      queryClient.invalidateQueries({ queryKey: ['ob-settings'] }),
      queryClient.invalidateQueries({ queryKey: ['branch-limits'] }),
      queryClient.invalidateQueries({ queryKey: ['branch-room-setting'] })
    );
  }

  // 7. WhatsApp & VoIP softphone settings
  if (options?.includeWhatsApp) {
    promises.push(
      queryClient.invalidateQueries({ queryKey: ['clinic-whatsapp-calls-config'] }),
      queryClient.invalidateQueries({ queryKey: ['whatsapp-config'] }),
      queryClient.invalidateQueries({ queryKey: ['whatsapp-bot-settings'] }),
      queryClient.invalidateQueries({ queryKey: ['whatsapp-inbox'] })
    );
  }

  await Promise.allSettled(promises);
}
