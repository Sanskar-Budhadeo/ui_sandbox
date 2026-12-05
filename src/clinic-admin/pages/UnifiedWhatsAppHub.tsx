import { useClinicAdminAuth } from '../hooks/useClinicAdminAuth';
import { UnifiedClinicWhatsAppHub } from '@/components/whatsapp/UnifiedClinicWhatsAppHub';

export default function UnifiedWhatsAppHub() {
  const { clinicId } = useClinicAdminAuth();
  return <div className="min-w-0 space-y-5 p-4 md:p-6"><h1 className="text-xl font-semibold">WhatsApp & AI Receptionist</h1>{clinicId ? <UnifiedClinicWhatsAppHub key={clinicId} clinicId={clinicId}/> : <p className="text-muted-foreground">Select a clinic first.</p>}</div>;
}