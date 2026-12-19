import React from 'react';
import { UiVersionToggle, useUiVersion } from '@/shared/components/ui/UiVersionToggle';
import MyAttendanceOriginal from './MyAttendance.original';
import MyAttendanceOptimized from './MyAttendance.optimized';

export default function MyAttendance() {
  const [version, setVersion] = useUiVersion('attendance');

  return (
    <>
      <UiVersionToggle value={version} onChange={setVersion} />
      {version === 'original' ? <MyAttendanceOriginal /> : <MyAttendanceOptimized />}
    </>
  );
}
