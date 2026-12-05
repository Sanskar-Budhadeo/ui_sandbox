import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { LogOut, Crown } from "lucide-react";
import { Profile } from "@/integrations/supabase/types/profile-types";
import { ProfilePhotoUpload } from "./ProfilePhotoUpload";

interface ProfileHeaderProps {
  user: any;
  profileData: Profile | null;
  onSignOut: () => void;
  completeness: number;
  onPhotoUpdate: () => void;
}
export const ProfileHeader = ({
  user,
  profileData,
  onSignOut,
  completeness,
  onPhotoUpdate
}: ProfileHeaderProps) => {
  const getCompletenessColor = (percentage: number) => {
    if (percentage >= 80) return "bg-green-500";
    if (percentage >= 60) return "bg-yellow-500";
    return "bg-red-500";
  };
  return <motion.div initial={{
    opacity: 0,
    y: -20
  }} animate={{
    opacity: 1,
    y: 0
  }} className="relative overflow-hidden rounded-xl bg-gradient-to-r from-medicine-primary/10 via-cosmetic-primary/10 to-skin-primary/10 p-4 border border-medicine-primary/20">
      {/* Background Pattern */}
      <div className="absolute inset-0 opacity-5">
        <div className="absolute top-0 right-0 w-48 h-48 bg-gradient-to-br from-medicine-primary to-cosmetic-primary rounded-full blur-3xl"></div>
        <div className="absolute bottom-0 left-0 w-32 h-32 bg-gradient-to-tr from-skin-primary to-hair-primary rounded-full blur-3xl"></div>
      </div>

      <div className="relative flex flex-col items-center justify-between gap-4">
        <div className="flex flex-col items-center gap-3 w-full">
          {/* Profile Photo Upload */}
          <ProfilePhotoUpload
            userId={user?.id || ''}
            currentPhotoUrl={profileData?.avatar_url}
            userName={profileData?.full_name || user?.email || 'User'}
            onPhotoUploaded={onPhotoUpdate}
          />

          {/* User Info */}
          <div className="space-y-1 w-full text-center">
            <div className="flex items-center gap-2 justify-center">
              <h1 className="text-xl sm:text-2xl font-bold text-gray-900">
                {profileData?.full_name || "Welcome"}
              </h1>
              <Crown className="h-5 w-5 text-yellow-500 flex-shrink-0" />
            </div>
            <p className="text-gray-600 text-sm">{user.email}</p>
            <div className="flex items-center gap-3 justify-center flex-wrap">
              <Badge variant="outline" className="bg-white/50 text-xs">
                Since {new Date(user.created_at).getFullYear()}
              </Badge>
              <div className="flex items-center gap-1.5">
                <div className={`w-2 h-2 rounded-full ${getCompletenessColor(completeness)}`}></div>
                <span className="text-sm text-gray-600">{completeness}% Complete</span>
              </div>
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <Button variant="outline" size="sm" onClick={onSignOut} className="bg-white/50 hover:bg-white/80 border-medicine-primary/20 text-[10px] sm:text-xs h-7 sm:h-8 flex-1 sm:flex-initial">
            <LogOut className="h-3 w-3 mr-1 sm:mr-1.5" />
            Sign Out
          </Button>
        </div>
      </div>
    </motion.div>;
};