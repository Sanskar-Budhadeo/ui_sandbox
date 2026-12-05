import React from 'react';
import { Link } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { GPDermaHeader } from '../components/GPDermaHeader';

export const GPDermaPrivacy: React.FC = () => (
  <div className="w-full bg-gradient-to-b from-muted/40 to-background pb-20 md:pb-8">
    <GPDermaHeader subtitle="Privacy policy" showBack />
    <main className="p-4 max-w-2xl mx-auto">
      <Card className="border-0 shadow-sm">
        <CardContent className="p-5 space-y-4 text-sm">
          <p className="text-[11px] text-muted-foreground">Last updated: July 2026 · Applies to Medikno GP Derma</p>

          <section>
            <h3 className="font-semibold mb-1">1. Who we are</h3>
            <p className="text-muted-foreground">Medikno GP Derma is operated by <strong>Demo Health Systems</strong>, India. This policy explains how we handle data belonging to the GP user of this app and the patients whose records the GP enters.</p>
          </section>

          <section>
            <h3 className="font-semibold mb-1">2. Data we collect</h3>
            <ul className="list-disc pl-5 text-muted-foreground space-y-1">
              <li><strong>GP profile:</strong> name, phone, email, medical council registration, specialisation, clinic address.</li>
              <li><strong>Patient records you enter:</strong> name (optional), age, sex, phone (optional), lesion images, AI diagnoses, prescriptions, referrals.</li>
              <li><strong>Usage:</strong> device type, IP, session logs, scan counts (for quota and audit).</li>
            </ul>
          </section>

          <section>
            <h3 className="font-semibold mb-1">3. How we use it</h3>
            <ul className="list-disc pl-5 text-muted-foreground space-y-1">
              <li>Providing AI-assisted analysis, PDF reports and referral letters.</li>
              <li>Clinical audit, regulatory compliance (CDSCO, DPDPA) and post-market surveillance.</li>
              <li>Billing your subscription and preventing abuse of scan quotas.</li>
            </ul>
          </section>

          <section>
            <h3 className="font-semibold mb-1">4. Sharing</h3>
            <p className="text-muted-foreground">We do not sell data. We share minimum necessary data with: cloud infrastructure (Supabase/AWS), the AI provider strictly for inference, and Indian regulators only when legally required.</p>
          </section>

          <section>
            <h3 className="font-semibold mb-1">5. Security</h3>
            <p className="text-muted-foreground">TLS 1.2+ in transit, AES-256 at rest, row-level security scoping every record to your account, MFA-capable auth, and rotation of API secrets.</p>
          </section>

          <section>
            <h3 className="font-semibold mb-1">6. Retention</h3>
            <p className="text-muted-foreground">Clinical records: 7 years (Indian medical records custom). GP account data: while your subscription is active plus 1 year. Anonymous scans: 2 years.</p>
          </section>

          <section>
            <h3 className="font-semibold mb-1">7. Your rights (DPDPA 2023)</h3>
            <p className="text-muted-foreground mb-2">Access, correction, erasure and grievance redressal:</p>
            <div className="flex flex-wrap gap-3 text-xs">
              <Link to="/data-deletion" className="text-emerald-700 hover:underline font-medium">Request data deletion →</Link>
              <Link to="/account-deletion" className="text-emerald-700 hover:underline font-medium">Delete account →</Link>
            </div>
            <p className="text-muted-foreground mt-2">Or email <a className="text-emerald-700 hover:underline" href="mailto:privacy@example.com">privacy@example.com</a> from your registered email.</p>
          </section>

          <section>
            <h3 className="font-semibold mb-1">8. Grievance officer</h3>
            <p className="text-muted-foreground">Medikno Grievance Officer · <a className="text-emerald-700 hover:underline" href="mailto:grievance@example.com">grievance@example.com</a> · +91 90000 00000</p>
          </section>
        </CardContent>
      </Card>
    </main>
  </div>
);

export default GPDermaPrivacy;
