import { WhatsAppPartnerHub } from '../components/WhatsAppPartnerHub';

export default function AdminWhatsAppPartner() {
  return (
    <div className="space-y-6">
      <h1 className="text-heading-lg text-foreground">WhatsApp Fleet</h1>
      <WhatsAppPartnerHub />
    </div>
  );
}