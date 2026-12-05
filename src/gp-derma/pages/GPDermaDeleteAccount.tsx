import React from 'react';
import { GPDermaHeader } from '../components/GPDermaHeader';
import { DeleteAccountFlow } from '@/components/privacy/DeleteAccountFlow';

export const GPDermaDeleteAccount: React.FC = () => (
  <div className="w-full bg-gradient-to-b from-muted/40 to-background pb-20 md:pb-8">
    <GPDermaHeader subtitle="Delete account" showBack />
    <main className="p-4 max-w-2xl mx-auto">
      <DeleteAccountFlow variant="gp" redirectTo="/gp-derma/login" />
    </main>
  </div>
);

export default GPDermaDeleteAccount;
