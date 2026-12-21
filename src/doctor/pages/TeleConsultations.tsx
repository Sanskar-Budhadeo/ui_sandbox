import React from 'react';
import { UiVersionToggle, useUiVersion } from '@/shared/components/ui/UiVersionToggle';
import TeleConsultationsOriginal from './TeleConsultations.original';
import TeleConsultationsOptimized from './TeleConsultations.optimized';

export default function TeleConsultations() {
  const [version, setVersion] = useUiVersion('teleconsultation');

  return (
    <>
      <UiVersionToggle value={version} onChange={setVersion} />
      {version === 'original' ? <TeleConsultationsOriginal /> : <TeleConsultationsOptimized />}
    </>
  );
}
