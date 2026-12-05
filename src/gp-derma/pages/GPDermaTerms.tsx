import React from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { GPDermaHeader } from '../components/GPDermaHeader';

export const GPDermaTerms: React.FC = () => (
  <div className="w-full bg-gradient-to-b from-muted/40 to-background pb-20 md:pb-8">
    <GPDermaHeader subtitle="Terms of use" showBack />
    <main className="p-4 max-w-2xl mx-auto">
      <Card className="border-0 shadow-sm">
        <CardContent className="p-5 space-y-4 text-sm">
          <p className="text-[11px] text-muted-foreground">Last updated: July 2026 · GP Derma professional terms</p>

          <section>
            <h3 className="font-semibold mb-1">1. Eligibility</h3>
            <p className="text-muted-foreground">You must be a registered medical practitioner with a valid medical council registration in your jurisdiction. Sharing credentials with unlicensed persons terminates the licence.</p>
          </section>

          <section>
            <h3 className="font-semibold mb-1">2. Nature of the tool</h3>
            <p className="text-muted-foreground">Medikno GP Derma is a decision-support software (SaMD). It does not replace clinical judgment, physical examination or histopathology. You remain the treating clinician for every patient record you create.</p>
          </section>

          <section>
            <h3 className="font-semibold mb-1">3. Prescriptions & referrals</h3>
            <p className="text-muted-foreground">Any prescription or referral you finalise is your professional act. Verify drug, dose, contraindications and ayurvedic formulations against your local prescribing framework.</p>
          </section>

          <section>
            <h3 className="font-semibold mb-1">4. Subscription & fair use</h3>
            <p className="text-muted-foreground">Scan quotas are per calendar month and non-transferable. Automated batch scanning, resale, or providing analysis to third parties for a fee is prohibited without a Clinic plan.</p>
          </section>

          <section>
            <h3 className="font-semibold mb-1">5. Liability</h3>
            <p className="text-muted-foreground">To the maximum extent permitted by law, Medikno's aggregate liability is limited to the fees paid in the preceding 12 months. We are not liable for indirect, incidental or consequential damages.</p>
          </section>

          <section>
            <h3 className="font-semibold mb-1">6. Termination</h3>
            <p className="text-muted-foreground">Either party may terminate with 30 days notice. We may suspend immediately for suspected misuse, regulatory action or non-payment.</p>
          </section>

          <section>
            <h3 className="font-semibold mb-1">7. Governing law</h3>
            <p className="text-muted-foreground">These terms are governed by Indian law; courts at Bengaluru have exclusive jurisdiction.</p>
          </section>
        </CardContent>
      </Card>
    </main>
  </div>
);

export default GPDermaTerms;
