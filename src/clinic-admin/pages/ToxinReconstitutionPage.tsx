import React from 'react';
import { ToxinReconstitutionManager } from '@/shared/components/inventory/ToxinReconstitutionManager';

export const ToxinReconstitutionPage: React.FC = () => {
  return (
    <div className="p-6 space-y-6">
      <ToxinReconstitutionManager />
    </div>
  );
};

export default ToxinReconstitutionPage;
