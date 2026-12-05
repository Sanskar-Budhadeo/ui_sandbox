import { forwardRef } from 'react';

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <section className="space-y-3">
    <h3 className="text-lg font-semibold border-b border-border pb-2">{title}</h3>
    {children}
  </section>
);

const SubSection = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <div className="space-y-2 ml-2">
    <h4 className="text-base font-medium">{title}</h4>
    {children}
  </div>
);

export const TSUDDocument = forwardRef<HTMLDivElement>((_, ref) => (
  <div ref={ref} className="p-8 space-y-8 text-foreground text-sm leading-relaxed print:text-black">
    <div className="text-center border-b border-border pb-4">
      <h2 className="text-2xl font-bold">Technical Summary of Unique Device (TSUD)</h2>
      <p className="text-muted-foreground mt-1">Document Reference: MKN-TSUD-001 | Version 1.0</p>
    </div>

    <Section title="1. Device Description">
      <p>The Medikno Dermatoscope CDSS is a cloud-based Software as a Medical Device (SaMD) that uses artificial intelligence to analyse dermatological images captured via integrated camera modules or uploaded digital photographs. The software provides structured clinical decision support reports to assist dermatologists in patient assessment.</p>
      <SubSection title="1.1 Product Identification">
        <table className="w-full border border-border text-xs">
          <tbody>
            {[
              ['Trade Name', 'Medikno Dermatoscope CDSS'],
              ['Generic Name', 'AI-based Dermatological Image Analysis Software'],
              ['Model/Version', 'v2.0'],
              ['UDI-DI', 'To be assigned'],
              ['GMDN Code', '62646 — Software for clinical decision support'],
            ].map(([k, v]) => (
              <tr key={k} className="border-b border-border">
                <td className="px-3 py-2 font-medium bg-muted/50 w-1/3">{k}</td>
                <td className="px-3 py-2">{v}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </SubSection>
    </Section>

    <Section title="2. Software Architecture">
      <p>The system is built on a modern web-based architecture consisting of:</p>
      <ul className="list-disc ml-6 space-y-1">
        <li><strong>Frontend:</strong> React 18 with TypeScript, deployed as a Progressive Web Application (PWA). Supports mobile via Capacitor framework for iOS/Android.</li>
        <li><strong>Backend:</strong> Supabase (PostgreSQL) with Row Level Security (RLS), Edge Functions for server-side processing, and real-time subscriptions.</li>
        <li><strong>AI Engine:</strong> Medikno LLM — a self-trained large language model with vision capabilities for dermatological image analysis, with structured JSON output schemas for each analysis type.</li>
        <li><strong>Storage:</strong> Supabase Storage with encrypted buckets for medical images, with automatic expiry and access controls.</li>
      </ul>
      <SubSection title="2.1 Data Flow">
        <ol className="list-decimal ml-6 space-y-1">
          <li>Clinician captures/uploads patient dermatological images through the application</li>
          <li>Images are stored in encrypted Supabase Storage with patient consent verification</li>
          <li>AI analysis is triggered via Edge Function, sending images to the Medikno LLM for processing</li>
          <li>Structured JSON response is parsed, scored, and stored in the analysis_results table</li>
          <li>Results are presented to the clinician in a formatted report with confidence scores</li>
          <li>Clinician reviews, annotates, and validates the AI-generated findings</li>
        </ol>
      </SubSection>
    </Section>

    <Section title="3. Analysis Modalities">
      <SubSection title="3.1 Facial Analysis">
        <p>Comprehensive facial skin health assessment evaluating: skin texture and quality, pigmentation uniformity, hydration levels, pore visibility, fine lines and wrinkles, acne and blemish detection, sun damage indicators, and overall skin health scoring (0–100).</p>
      </SubSection>
      <SubSection title="3.2 Hair Analysis">
        <p>Scalp and hair health evaluation covering: hair density and distribution, hair shaft thickness and quality, breakage and damage patterns, scalp condition (dryness, oiliness, inflammation), follicular health assessment, alopecia pattern identification, and treatment response tracking.</p>
      </SubSection>
      <SubSection title="3.3 Targeted Skin Analysis">
        <p>Focused assessment for specific dermatological concerns: lesion morphology characterisation, differential diagnosis suggestions, ABCDE criteria evaluation for pigmented lesions, severity grading, treatment recommendation support, and progress tracking across sessions.</p>
      </SubSection>
    </Section>

    <Section title="4. AI Model Performance">
      <p>Performance characteristics are based on internal validation datasets and are subject to confirmation through the proposed clinical trial:</p>
      <table className="w-full border border-border text-xs">
        <thead>
          <tr className="bg-muted/50">
            <th className="px-3 py-2 text-left border-r border-border">Metric</th>
            <th className="px-3 py-2 text-left border-r border-border">Target</th>
            <th className="px-3 py-2 text-left">Notes</th>
          </tr>
        </thead>
        <tbody>
          {[
            ['Sensitivity', '≥ 85%', 'For primary condition identification'],
            ['Specificity', '≥ 80%', 'Against dermatologist ground truth'],
            ['Concordance Rate', '≥ 75%', 'Agreement with expert panel'],
            ['Confidence Score Calibration', '±10%', 'Predicted vs actual accuracy'],
            ['Analysis Completion Rate', '≥ 95%', 'Successful analysis per submission'],
            ['Response Time', '< 30 seconds', 'Image submission to report generation'],
          ].map(([metric, target, notes]) => (
            <tr key={metric} className="border-t border-border">
              <td className="px-3 py-2 border-r border-border font-medium">{metric}</td>
              <td className="px-3 py-2 border-r border-border">{target}</td>
              <td className="px-3 py-2">{notes}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Section>

    <Section title="5. Cybersecurity & Data Protection">
      <ul className="list-disc ml-6 space-y-1">
        <li>All data in transit encrypted via TLS 1.3</li>
        <li>Data at rest encrypted via AES-256 in Supabase PostgreSQL</li>
        <li>Row Level Security (RLS) policies enforce data isolation between clinics, doctors, and patients</li>
        <li>HIPAA-compliant data handling practices</li>
        <li>Session management with JWT tokens and automatic expiry</li>
        <li>Audit logging for all data access and modifications</li>
        <li>Image data is not used for model training without explicit consent</li>
        <li>GDPR-aligned data subject rights (access, erasure, portability)</li>
      </ul>
    </Section>

    <Section title="6. Intended Use & Contraindications">
      <SubSection title="6.1 Intended Use">
        <p>The Medikno Dermatoscope CDSS is intended to be used by qualified dermatologists and trained healthcare professionals as a clinical decision support tool. The device analyses dermatological images and provides structured reports with findings, scores, and recommendations to supplement — not replace — clinical examination and judgment.</p>
      </SubSection>
      <SubSection title="6.2 Contraindications">
        <ul className="list-disc ml-6 space-y-1">
          <li>Not intended for emergency or life-threatening dermatological conditions</li>
          <li>Not to be used as the sole basis for diagnosis or treatment decisions</li>
          <li>Not validated for paediatric patients under 12 years of age</li>
          <li>Not intended for histopathological or dermoscopic microscopy image analysis</li>
        </ul>
      </SubSection>
    </Section>

    <Section title="7. Interoperability">
      <p>The system integrates with:</p>
      <ul className="list-disc ml-6 space-y-1">
        <li>Clinic management workflows (appointments, billing, patient records)</li>
        <li>PDF report generation for offline distribution</li>
        <li>Multi-branch clinic infrastructure with role-based access</li>
        <li>Future: HL7 FHIR integration for EHR connectivity (roadmap)</li>
      </ul>
    </Section>
  </div>
));

TSUDDocument.displayName = 'TSUDDocument';
