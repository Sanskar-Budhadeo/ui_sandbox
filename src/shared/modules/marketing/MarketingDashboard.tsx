import React from 'react';
import { UiVersionToggle, useUiVersion } from '@/shared/components/ui/UiVersionToggle';
import MarketingDashboardOriginal from './MarketingDashboard.original';
import MarketingDashboardOptimized from './MarketingDashboard.optimized';

export default function MarketingDashboard() {
  const [version, setVersion] = useUiVersion('marketing');

  return (
    <>
      <UiVersionToggle value={version} onChange={setVersion} />
      {version === 'original' ? <MarketingDashboardOriginal /> : <MarketingDashboardOptimized />}
    </>
  );
}
