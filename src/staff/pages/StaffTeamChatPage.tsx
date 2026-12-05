import TeamChatPage from '@/components/team/TeamChatPage';
import { useStaffAuth } from '../hooks/useStaffAuth';

export default function StaffTeamChatPage() {
  const { staffProfile } = useStaffAuth();
  return <TeamChatPage clinicId={staffProfile?.clinic_id ?? null} />;
}
