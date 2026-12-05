import React from 'react';
import { Settings } from 'lucide-react';
import { ProfilePhotoUpload } from '@/components/profile/ProfilePhotoUpload';
import type { Profile } from '@/integrations/supabase/types/profile-types';
import type { User } from '@supabase/supabase-js';

interface StatsProp {
  totalScans: number;
  recentScans: number;
  completionRate: number;
  improvement: string;
}

interface Props {
  user: User;
  profile: Profile | null;
  fullName: string;
  completeness: number;
  onPhotoUpdate: () => void;
  stats?: StatsProp;
  onCompleteProfile?: () => void;
  onOpenSettings?: () => void;
}

/**
 * Compact gradient identity card for mobile profile hub.
 * Optionally shows a 4-up stat strip blended into the dark surface.
 */
export const ProfileIdentityHeader: React.FC<Props> = ({
  user,
  profile,
  fullName,
  completeness,
  onPhotoUpdate,
  stats,
  onCompleteProfile,
  onOpenSettings,
}) => {

  return (
    <div className="rounded-2xl p-4 bg-card text-card-foreground border border-border">
      <div className="flex items-start gap-2">
        <div className="flex-1 min-w-0">
          <div className="text-sm font-semibold leading-snug break-words">{fullName || 'Welcome'}</div>
          <div className="text-xs text-muted-foreground break-all mt-0.5">{user.email}</div>
        </div>
        {onOpenSettings && (
          <button type="button" onClick={onOpenSettings} aria-label="Settings"
            className="shrink-0 h-9 w-9 rounded-full bg-muted flex items-center justify-center">
            <Settings className="h-4 w-4" />
          </button>
        )}
      </div>
      <div className="mt-3 w-full">
        <ProfilePhotoUpload
          userId={user.id}
          currentPhotoUrl={profile?.avatar_url}
          userName={fullName || user.email || 'User'}
          onPhotoUploaded={onPhotoUpdate}
        />
      </div>

      {completeness < 100 && (
        <div className="mt-3 flex items-center gap-3">
          <div className="text-xs text-muted-foreground shrink-0">Profile {completeness}%</div>
          <div className="flex-1 h-1.5 bg-muted rounded-full overflow-hidden">
            <div className="h-full bg-primary rounded-full transition-all" style={{ width: `${completeness}%` }} />
          </div>
          {onCompleteProfile && (
            <button type="button" onClick={onCompleteProfile} className="shrink-0 text-xs font-semibold text-primary">
              Complete
            </button>
          )}
        </div>
      )}
    </div>
  );
};
