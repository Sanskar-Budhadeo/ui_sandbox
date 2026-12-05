import { useClinic } from '@/hooks/useClinic';
import { PushBroadcastCenter } from '@/components/notifications/PushBroadcastCenter';

const ClinicPushNotifications = () => {
  const { clinic } = useClinic();
  return <PushBroadcastCenter scope="clinic" clinicId={clinic?.id} />;
};

export default ClinicPushNotifications;
