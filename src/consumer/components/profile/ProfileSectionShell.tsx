import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { useSetMobileHeader } from '@/lib/mobileHeaderOverride';

interface Props {
  title: string;
  onBack: () => void;
  children: React.ReactNode;
}

/**
 * Wrapper for a section detail view in the mobile profile hub.
 * On phones (<768px) the title + back arrow live in the app's top bar.
 * On tablets (768–1023px) the desktop layout has no such bar, so render an inline one.
 */
export const ProfileSectionShell: React.FC<Props> = ({ title, onBack, children }) => {
  useSetMobileHeader(title, onBack);
  return (
    <div className="space-y-3">
      <button
        type="button"
        onClick={onBack}
        className="hidden md:flex items-center gap-2 text-sm font-medium text-foreground hover:text-primary"
      >
        <ArrowLeft className="h-4 w-4" />
        <span className="text-muted-foreground">Profile</span>
        <span>·</span>
        <span>{title}</span>
      </button>
      {children}
    </div>
  );
};
