import React from 'react';
import { UiVersionToggle, useUiVersion } from '@/shared/components/ui/UiVersionToggle';
import {
  ProcedureBookingWizard as ProcedureBookingWizardOriginal,
} from './ProcedureBookingWizard.original';
import {
  ProcedureBookingWizard as ProcedureBookingWizardOptimized,
  type ProcedureBookingWizardProps,
} from './ProcedureBookingWizard.optimized';

export type { ProcedureBookingWizardProps };

export const ProcedureBookingWizard: React.FC<ProcedureBookingWizardProps> = (props) => {
  const [version, setVersion] = useUiVersion('procedure-booking');

  return (
    <>
      <UiVersionToggle value={version} onChange={setVersion} />
      {version === 'original' ? (
        <ProcedureBookingWizardOriginal {...props} />
      ) : (
        <ProcedureBookingWizardOptimized {...props} />
      )}
    </>
  );
};

export default ProcedureBookingWizard;
