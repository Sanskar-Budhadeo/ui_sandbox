import React from 'react';
import { UiVersionToggle, useUiVersion } from '@/shared/components/ui/UiVersionToggle';
import ProcedureCheckInOriginal from './ProcedureCheckIn.original';
import ProcedureCheckInOptimized from './ProcedureCheckIn.optimized';

export default function ProcedureCheckIn() {
  const [version, setVersion] = useUiVersion('procedure-checking');

  return (
    <>
      <UiVersionToggle value={version} onChange={setVersion} />
      {version === 'original' ? <ProcedureCheckInOriginal /> : <ProcedureCheckInOptimized />}
    </>
  );
}
