import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { GPDermaHeader } from '../components/GPDermaHeader';
import { Mail, Phone, MessageCircle, ShieldAlert } from 'lucide-react';

const Row: React.FC<{ icon: any; label: string; value: string; href: string }> = ({ icon: Icon, label, value, href }) => (
  <a href={href} className="flex items-center gap-3 p-3 rounded-lg hover:bg-emerald-50/60 border border-transparent hover:border-emerald-100">
    <div className="w-9 h-9 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center">
      <Icon className="w-4 h-4" />
    </div>
    <div className="flex-1 min-w-0">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="text-sm font-medium truncate">{value}</p>
    </div>
  </a>
);

export const GPDermaSupport: React.FC = () => (
  <div className="w-full bg-gradient-to-b from-muted/40 to-background pb-20 md:pb-8">
    <GPDermaHeader subtitle="Help & support" showBack />
    <main className="p-4 max-w-2xl mx-auto space-y-3">
      <Card className="border-0 shadow-sm">
        <CardHeader><CardTitle className="text-base">Reach us</CardTitle></CardHeader>
        <CardContent className="p-2 space-y-1">
          <Row icon={Mail} label="General support" value="support@example.com" href="mailto:support@example.com" />
          <Row icon={Mail} label="Privacy & data requests" value="privacy@example.com" href="mailto:privacy@example.com" />
          <Row icon={ShieldAlert} label="Adverse events / vigilance" value="pv@example.com" href="mailto:pv@example.com" />
          <Row icon={Phone} label="Call us (Mon–Sat, 9–7 IST)" value="+91 90000 00000" href="tel:+91 90000 00000" />
          <Row icon={MessageCircle} label="WhatsApp" value="+91 90000 00000" href="https://wa.me/+91 90000 00000" />
        </CardContent>
      </Card>

      <Card className="border-0 shadow-sm">
        <CardHeader><CardTitle className="text-base">Report an issue</CardTitle></CardHeader>
        <CardContent>
          <p className="text-xs text-muted-foreground mb-3">
            Found an incorrect diagnosis, app crash, or a suspicious scan result? Send us the report ID and a short description.
          </p>
          <Button className="w-full h-11" onClick={() => window.location.href = 'mailto:support@example.com?subject=GP Derma issue report'}>
            Email support
          </Button>
        </CardContent>
      </Card>
    </main>
  </div>
);

export default GPDermaSupport;
