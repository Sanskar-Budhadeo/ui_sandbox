import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { GPDermaHeader } from '../components/GPDermaHeader';
import { ShieldCheck, FileCheck2, Stethoscope, Lock, AlertTriangle } from 'lucide-react';

const Section: React.FC<{ icon: any; title: string; children: React.ReactNode }> = ({ icon: Icon, title, children }) => (
  <Card className="border-0 shadow-sm">
    <CardHeader className="pb-2 flex flex-row items-center gap-2">
      <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center">
        <Icon className="w-4 h-4" />
      </div>
      <CardTitle className="text-sm">{title}</CardTitle>
    </CardHeader>
    <CardContent className="text-xs text-muted-foreground space-y-2 leading-relaxed">{children}</CardContent>
  </Card>
);

export const GPDermaCompliance: React.FC = () => (
  <div className="w-full bg-gradient-to-b from-muted/40 to-background pb-20 md:pb-8">
    <GPDermaHeader subtitle="Compliance" showBack />
    <main className="p-4 max-w-2xl mx-auto space-y-3">
      <Card className="border-0 shadow-sm bg-gradient-to-br from-emerald-50 to-white">
        <CardContent className="p-4 space-y-1">
          <p className="text-[10px] uppercase tracking-widest text-emerald-700">Regulatory posture</p>
          <p className="text-sm font-semibold text-foreground">Medikno GP Derma — Software as a Medical Device (SaMD)</p>
          <p className="text-xs text-muted-foreground">Marketed by <span className="font-medium">Demo Health Systems</span>, India</p>
          <div className="flex flex-wrap gap-1.5 pt-1">
            <Badge variant="secondary" className="text-[10px]">CDSCO MD-12 (Test)</Badge>
            <Badge variant="secondary" className="text-[10px]">IS/IEC 62304</Badge>
            <Badge variant="secondary" className="text-[10px]">ISO 13485</Badge>
            <Badge variant="secondary" className="text-[10px]">DPDPA 2023</Badge>
            <Badge variant="secondary" className="text-[10px]">IEC 62366-1</Badge>
          </div>
        </CardContent>
      </Card>

      <Section icon={Stethoscope} title="Intended use & clinical scope">
        <p><strong className="text-foreground">Intended user:</strong> Registered general practitioners with a valid state/national medical council registration.</p>
        <p><strong className="text-foreground">Intended use:</strong> AI-assisted decision support for common dermatological presentations and preliminary skin-cancer screening. Provides Allopathic and Ayurvedic treatment options and referral guidance.</p>
        <p><strong className="text-foreground">Not intended for:</strong> Definitive diagnosis, replacement of biopsy/histopathology, paediatric &lt; 12 years without adult supervision, or ophthalmic/mucosal surfaces.</p>
      </Section>

      <Section icon={FileCheck2} title="Regulatory approvals">
        <ul className="list-disc pl-4 space-y-1">
          <li><strong className="text-foreground">CDSCO (India):</strong> Test licence under Form MD-12 filed for clinical performance evaluation (Medical Devices Rules, 2017).</li>
          <li><strong className="text-foreground">Quality System:</strong> ISO 13485:2016 aligned QMS; DHF, risk file (ISO 14971) and clinical evaluation report maintained.</li>
          <li><strong className="text-foreground">Software lifecycle:</strong> IS/IEC 62304 Class B — SOUP, verification and traceability records available on request.</li>
          <li><strong className="text-foreground">Usability:</strong> IEC 62366-1 formative and summative evaluation of the GP workflow.</li>
        </ul>
      </Section>

      <Section icon={Lock} title="Data protection (DPDPA 2023)">
        <p>Personal and health data are processed lawfully with the notified purpose of clinical documentation and AI-assisted screening. As a GP you are a joint fiduciary for the patient data you enter.</p>
        <ul className="list-disc pl-4 space-y-1">
          <li>All traffic encrypted in transit (TLS 1.2+) and at rest (AES-256).</li>
          <li>Row-level security ensures scans, patients and referrals are visible only to the creating GP account.</li>
          <li>Anonymous patient mode available — no PII stored.</li>
          <li>Patient/GP can request deletion via <span className="font-medium">privacy@example.com</span> or the in-app deletion pages; erasure within 30 days.</li>
          <li>Data residency: primary storage in Mumbai/Singapore AWS regions (Supabase).</li>
        </ul>
      </Section>

      <Section icon={ShieldCheck} title="Clinical governance & audit">
        <ul className="list-disc pl-4 space-y-1">
          <li>Every scan is logged with timestamp, GP identifier, model version and image hash.</li>
          <li>Adverse-event and complaint reporting: <span className="font-medium">pv@example.com</span> (India PvPI vigilance).</li>
          <li>Post-market surveillance conducted quarterly; performance drift monitored.</li>
          <li>AI model changes are versioned; substantial changes re-notified to CDSCO.</li>
        </ul>
      </Section>

      <Card className="border border-amber-200 bg-amber-50/60 shadow-sm">
        <CardContent className="p-4 flex gap-3">
          <AlertTriangle className="w-4 h-4 text-amber-700 flex-shrink-0 mt-0.5" />
          <div className="text-xs text-amber-900 leading-relaxed">
            <p className="font-semibold mb-1">Clinical disclaimer</p>
            Medikno GP Derma is an <em>AI screening aid</em>. Final diagnosis and treatment remain the responsibility of the treating clinician. Any lesion suggestive of malignancy or non-responsive to first-line therapy must be referred to a dermatologist for histopathological confirmation.
          </div>
        </CardContent>
      </Card>

      <p className="text-[10px] text-center text-muted-foreground pt-2">
        For compliance documentation contact <span className="font-medium">regulatory@example.com</span>
      </p>
    </main>
  </div>
);

export default GPDermaCompliance;
