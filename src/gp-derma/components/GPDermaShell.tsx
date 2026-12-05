import React from 'react';
import { GPDermaBottomNav } from './GPDermaBottomNav';

interface GPDermaShellProps {
  children: React.ReactNode;
}

export const GPDermaShell: React.FC<GPDermaShellProps> = ({ children }) => {
  return (
    <div className="min-h-screen bg-neutral-950/95 flex justify-center items-start md:py-4 selection:bg-emerald-500/30">
      <div className="w-full max-w-md min-h-screen md:min-h-[92vh] md:max-h-[92vh] md:rounded-2xl bg-background shadow-2xl md:border border-emerald-500/20 relative flex flex-col overflow-y-auto overflow-x-hidden">
        <div className="flex-1 flex flex-col">
          {children}
        </div>
        <GPDermaBottomNav />
      </div>
    </div>
  );
};

export default GPDermaShell;
