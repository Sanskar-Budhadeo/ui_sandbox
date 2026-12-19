import React from 'react';
import { UiVersionToggle, useUiVersion } from '@/shared/components/ui/UiVersionToggle';
import {
  ProcedureRemindersModule as ProcedureRemindersModuleOriginal,
} from './ProcedureRemindersModule.original';
import {
  ProcedureRemindersModule as ProcedureRemindersModuleOptimized,
  type ProcedureReminderRecord,
  type ProcedureRemindersModuleProps,
} from './ProcedureRemindersModule.optimized';

export type { ProcedureReminderRecord, ProcedureRemindersModuleProps };

export const ProcedureRemindersModule: React.FC<ProcedureRemindersModuleProps> = (props) => {
  const [version, setVersion] = useUiVersion('procedure-reminder');

  return (
    <>
      <UiVersionToggle value={version} onChange={setVersion} />
      {version === 'original' ? (
        <ProcedureRemindersModuleOriginal {...props} />
      ) : (
        <ProcedureRemindersModuleOptimized {...props} />
      )}
    </>
  );
};
