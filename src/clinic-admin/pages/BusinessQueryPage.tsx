import { BusinessQueryChat } from '@/components/ai-insights/BusinessQueryChat';
import { useClinic } from '@/hooks/useClinic';
import { useAuth } from '@/contexts/AuthContext';

const BusinessQueryPage = () => {
  const { clinic } = useClinic();
  const { user } = useAuth();

  if (!clinic?.id || !user?.id) {
    return (
      <div className="flex items-center justify-center h-64">
        <p className="text-muted-foreground">Loading...</p>
      </div>
    );
  }

  return (
    <div className="h-[calc(100vh-6rem)]">
      <BusinessQueryChat clinicId={clinic.id} userId={user.id} />
    </div>
  );
};

export default BusinessQueryPage;
