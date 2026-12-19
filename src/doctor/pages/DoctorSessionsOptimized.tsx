import React from 'react';
import { UiVersionToggle, useUiVersion } from '@/shared/components/ui/UiVersionToggle';
import DoctorSessionsOriginal from './DoctorSessionsOptimized.original';
import DoctorSessionsOptimized from './DoctorSessionsOptimized.optimized';

export default function DoctorSessions() {
  const [version, setVersion] = useUiVersion('appointment-session');

  return (
    <>
      <UiVersionToggle value={version} onChange={setVersion} />
      {version === 'original' ? <DoctorSessionsOriginal /> : <DoctorSessionsOptimized />}
    </>
  );
}
