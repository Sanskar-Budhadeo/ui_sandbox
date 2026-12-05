import React from 'react';
import PatientEntityDialog, { EntityType } from './PatientEntityDialog';

interface EntityDetailSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  subtitle?: string;
  entity: Record<string, any> | null;
  hiddenKeys?: string[];
  children?: React.ReactNode;
  /** Optional typed renderer. Defaults to 'generic'. */
  type?: EntityType;
}

/**
 * Backward-compatible wrapper — delegates to the new centered
 * `PatientEntityDialog` (was a right-side sheet).
 */
export const EntityDetailSheet: React.FC<EntityDetailSheetProps> = (props) => (
  <PatientEntityDialog {...props} />
);

export default EntityDetailSheet;
