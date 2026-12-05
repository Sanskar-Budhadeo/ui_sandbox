import React from 'react';
import { LanguageMenuButton } from '@/shared/components/settings/LanguageMenuButton';

interface KioskShellProps {
  children: React.ReactNode;
}

export const KioskShell: React.FC<KioskShellProps> = ({ children }) => {
  return (
    <div className="min-h-screen w-full bg-neutral-950 flex items-center justify-center lg:p-4 selection:bg-emerald-500/30">
      <div className="w-full h-screen lg:h-[94vh] lg:max-w-6xl lg:rounded-2xl lg:shadow-2xl lg:border lg:border-emerald-500/20 bg-background overflow-hidden relative flex flex-col">
        {children}
        <div className="absolute top-2 right-2 z-50" style={{ marginTop: 'env(safe-area-inset-top)' }}>
          <LanguageMenuButton deviceOnly className="bg-card/80 backdrop-blur-sm border border-border/50" />
        </div>
      </div>
    </div>
  );
};

export default KioskShell;
