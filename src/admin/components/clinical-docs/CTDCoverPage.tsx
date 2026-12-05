import { forwardRef } from 'react';

export const CTDCoverPage = forwardRef<HTMLDivElement>((_, ref) => (
  <div ref={ref} className="p-8 space-y-8 text-foreground print:text-black">
    {/* Watermark */}
    <div className="text-center border-2 border-dashed border-muted-foreground/30 py-2 text-xs uppercase tracking-widest text-muted-foreground">
      DRAFT — CONFIDENTIAL
    </div>

    {/* Title Block */}
    <div className="text-center space-y-4 py-12">
      <h1 className="text-4xl font-bold tracking-tight">Clinical Trials Documentation</h1>
      <h2 className="text-2xl font-semibold text-muted-foreground">Medikno Dermatoscope CDSS</h2>
      <p className="text-lg text-muted-foreground">Software as a Medical Device (SaMD)</p>
      <div className="w-24 h-1 bg-primary mx-auto mt-6" />
    </div>

    {/* Document Info Table */}
    <div className="max-w-2xl mx-auto">
      <table className="w-full text-sm border border-border">
        <tbody>
          {[
            ['Product Name', 'Medikno Dermatoscope CDSS'],
            ['Product Type', 'Clinical Decision Support System (CDSS)'],
            ['Device Classification', 'Software as Medical Device (SaMD) — Class IIa (EU MDR) / Class II (CDSCO)'],
            ['Manufacturer', 'Karsun Inno LLP'],
            ['Intended Use', 'AI-powered dermatological image analysis for clinical decision support'],
            ['Regulatory Pathway', 'CDSCO SaMD Guidelines + EU MDR 2017/745'],
            ['Document Version', '1.0 — DRAFT'],
            ['Date', new Date().toLocaleDateString('en-IN', { year: 'numeric', month: 'long', day: 'numeric' })],
            ['Document Reference', 'MKN-CTD-001'],
          ].map(([label, value]) => (
            <tr key={label} className="border-b border-border">
              <td className="px-4 py-2.5 font-medium bg-muted/50 w-1/3">{label}</td>
              <td className="px-4 py-2.5">{value}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>

    {/* Executive Summary */}
    <section className="space-y-4 max-w-3xl mx-auto">
      <h3 className="text-xl font-semibold border-b border-border pb-2">Executive Summary</h3>
      <p className="text-sm leading-relaxed">
        The Medikno Dermatoscope CDSS is an AI-powered Software as a Medical Device designed to assist qualified dermatologists in clinical decision-making through automated image analysis. The system provides three primary analysis modalities:
      </p>
      <ul className="list-disc list-inside text-sm space-y-1 ml-4">
        <li><strong>Facial Analysis</strong> — Comprehensive skin health assessment including texture, pigmentation, hydration, and aging indicators</li>
        <li><strong>Hair Analysis</strong> — Scalp and hair health evaluation covering density, thickness, breakage patterns, and follicular health</li>
        <li><strong>Targeted Skin Analysis</strong> — Focused lesion and condition assessment for specific dermatological concerns</li>
      </ul>
      <p className="text-sm leading-relaxed">
        This Clinical Trials Documentation (CTD) package has been prepared for submission to the Clinical Trials Unit (CTU) to support regulatory review and approval of the device for clinical investigation. The package includes the Technical Summary of Unique Device (TSUD), Clinical Trial Protocol, Informed Consent Form template, Case Report Form template, Risk Management Summary (ISO 14971), Software Lifecycle Documentation (IEC 62304), and Investigator's Brochure.
      </p>
      <p className="text-sm leading-relaxed">
        The device operates as a decision-support tool and does not replace clinical judgment. All AI-generated analyses are presented as supplementary information to be reviewed and validated by qualified medical professionals before any clinical decisions are made.
      </p>
    </section>

    {/* Approval Block */}
    <section className="max-w-3xl mx-auto mt-12">
      <h3 className="text-xl font-semibold border-b border-border pb-2 mb-4">Document Approval</h3>
      <table className="w-full text-sm border border-border">
        <thead>
          <tr className="bg-muted/50">
            <th className="px-4 py-2 text-left border-r border-border">Role</th>
            <th className="px-4 py-2 text-left border-r border-border">Name</th>
            <th className="px-4 py-2 text-left border-r border-border">Signature</th>
            <th className="px-4 py-2 text-left">Date</th>
          </tr>
        </thead>
        <tbody>
          {['Author', 'Reviewer', 'Approver (QA)', 'Approver (Regulatory)'].map(role => (
            <tr key={role} className="border-t border-border">
              <td className="px-4 py-4 font-medium">{role}</td>
              <td className="px-4 py-4"></td>
              <td className="px-4 py-4"></td>
              <td className="px-4 py-4"></td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  </div>
));

CTDCoverPage.displayName = 'CTDCoverPage';
