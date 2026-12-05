import { LanguageSettingsCard } from '@/shared/components/settings/LanguageSettingsCard';
import React from 'react';
import { Link } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { GPDermaHeader } from '../components/GPDermaHeader';
import { ResearchConsentToggle } from '@/components/privacy/ResearchConsentToggle';
import {
  User, CreditCard, Users, CalendarDays, Send, Shield,
  FileText, ScrollText, ChevronRight, LifeBuoy, Trash2
} from 'lucide-react';

const items = [
  { to: '/gp-derma/settings/account', icon: User, label: 'My account', desc: 'Profile, license, contact details' },
  { to: '/gp-derma/settings/subscription', icon: CreditCard, label: 'Subscription', desc: 'Plan, billing, scan quota' },
  { to: '/gp-derma/settings/patients', icon: Users, label: 'Patients', desc: 'All patients you have scanned' },
  { to: '/gp-derma/settings/day-reports', icon: CalendarDays, label: 'Day-wise reports', desc: 'Scans grouped by date' },
  { to: '/gp-derma/settings/referrals', icon: Send, label: 'Referrals', desc: 'Specialist and biopsy referrals' },
  { to: '/gp-derma/settings/compliance', icon: Shield, label: 'Compliance', desc: 'CDSCO, DPDPA, clinical scope' },
  { to: '/gp-derma/settings/privacy', icon: FileText, label: 'Privacy policy', desc: 'How your data is handled' },
  { to: '/gp-derma/settings/terms', icon: ScrollText, label: 'Terms of use', desc: 'GP portal terms & disclaimers' },
  { to: '/gp-derma/settings/support', icon: LifeBuoy, label: 'Help & support', desc: 'Contact Medikno support' },
  { to: '/gp-derma/settings/delete-account', icon: Trash2, label: 'Delete account', desc: 'Pseudonymise or erase your data' },
];

export const GPDermaSettings: React.FC = () => (
  <div className="w-full bg-gradient-to-b from-muted/40 to-background pb-20 md:pb-8">
    <GPDermaHeader subtitle="Settings" showBack />
    <main className="p-4 max-w-2xl mx-auto space-y-3">
      <LanguageSettingsCard />
      <ResearchConsentToggle variant="gp" />
      <Card className="border-0 shadow-sm">
        <CardContent className="p-0 divide-y">
          {items.map(({ to, icon: Icon, label, desc }) => (
            <Link key={to} to={to} className="flex items-center gap-3 px-4 py-3.5 hover:bg-emerald-50/60 transition-colors">
              <div className="w-9 h-9 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center flex-shrink-0">
                <Icon className="w-4 h-4" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium">{label}</p>
                <p className="text-xs text-muted-foreground truncate">{desc}</p>
              </div>
              <ChevronRight className="w-4 h-4 text-muted-foreground flex-shrink-0" />
            </Link>
          ))}
        </CardContent>
      </Card>
      <p className="text-[10px] text-center text-muted-foreground pt-2">
        Medikno GP Derma · AI screening aid · Not a substitute for specialist evaluation
      </p>
    </main>
  </div>
);

export default GPDermaSettings;
