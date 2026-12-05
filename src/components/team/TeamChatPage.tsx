import { useNavigate } from 'react-router-dom';
import { MediknoChatHub } from './MediknoChatHub';

/** Internal team chat + reminders, shared by staff and clinic-admin portals. */
export default function TeamChatPage({ clinicId }: { clinicId: string | null }) {
  const navigate = useNavigate();

  if (!clinicId) {
    return (
      <div className="p-8 text-center text-sm text-muted-foreground">
        No active clinic selected. Please select a clinic to view internal team communications.
      </div>
    );
  }

  return (
    <div className="w-full">
      <MediknoChatHub
        clinicId={clinicId}
        onNavigatePatient={(patientId) => navigate(`/staff/patients/${patientId}`)}
      />
    </div>
  );
}
