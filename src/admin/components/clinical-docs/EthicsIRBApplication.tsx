import { forwardRef } from 'react';

export const EthicsIRBApplication = forwardRef<HTMLDivElement>((_, ref) => (
  <div ref={ref} className="p-8 space-y-6 text-foreground text-sm leading-relaxed print:text-black">
    {/* Header */}
    <div className="text-center border-b border-border pb-4">
      <h2 className="text-2xl font-bold">Ethics Committee / IRB Application Summary</h2>
      <p className="text-muted-foreground mt-1">Protocol: MKN-CTP-001 | Version 1.0</p>
    </div>

    {/* 1. Application Header */}
    <section className="space-y-3">
      <h3 className="text-lg font-semibold">1. Application Header</h3>
      <div className="overflow-x-auto">
        <table className="w-full text-xs border border-border">
          <tbody>
            <tr><td className="border border-border p-2 font-medium w-1/3">Study Title</td><td className="border border-border p-2">Prospective, Multi-Centre Evaluation of the Medikno Dermatoscope CDSS for AI-Assisted Dermatological Image Analysis</td></tr>
            <tr><td className="border border-border p-2 font-medium">Protocol Number</td><td className="border border-border p-2">MKN-CTP-001</td></tr>
            <tr><td className="border border-border p-2 font-medium">Protocol Version / Date</td><td className="border border-border p-2">Version 1.0 / [Date]</td></tr>
            <tr><td className="border border-border p-2 font-medium">Sponsor</td><td className="border border-border p-2">Karsun Inno LLP</td></tr>
            <tr><td className="border border-border p-2 font-medium">Principal Investigator</td><td className="border border-border p-2">[Name, Qualification, Affiliation]</td></tr>
            <tr><td className="border border-border p-2 font-medium">Co-Investigators</td><td className="border border-border p-2">[Names and Affiliations]</td></tr>
            <tr><td className="border border-border p-2 font-medium">Study Sites</td><td className="border border-border p-2">[List of participating sites]</td></tr>
            <tr><td className="border border-border p-2 font-medium">Estimated Duration</td><td className="border border-border p-2">12 months (enrolment) + 3 months (follow-up and analysis)</td></tr>
            <tr><td className="border border-border p-2 font-medium">Regulatory Classification</td><td className="border border-border p-2">Software as a Medical Device (SaMD), Class IIa (EU MDR) / Class B (IMDRF)</td></tr>
          </tbody>
        </table>
      </div>
    </section>

    {/* 2. Study Synopsis */}
    <section className="space-y-3">
      <h3 className="text-lg font-semibold">2. Study Synopsis</h3>
      <div className="space-y-2 text-xs">
        <p><strong>Background:</strong> The Medikno Dermatoscope CDSS is a software-only medical device that uses a self-trained large language model (Medikno LLM) with vision capabilities to analyse dermatological images and generate structured clinical reports.</p>
        <p><strong>Objective:</strong> To evaluate the diagnostic concordance between the AI-generated analysis and the independent clinical assessment by board-certified dermatologists across three analysis modalities (facial, hair/scalp, targeted skin lesion).</p>
        <p><strong>Design:</strong> Prospective, multi-centre, observational, non-interventional diagnostic accuracy study.</p>
        <p><strong>Population:</strong> 500 adult patients (≥ 18 years) presenting with dermatological complaints at participating clinics. Stratified enrolment across Fitzpatrick skin types I–VI.</p>
        <p><strong>Primary Endpoint:</strong> Overall concordance rate (%) between AI analysis and dermatologist assessment.</p>
        <p><strong>Secondary Endpoints:</strong> Sensitivity and specificity per analysis type; inter-rater reliability (Cohen's κ); patient satisfaction scores; image quality metrics.</p>
      </div>
    </section>

    {/* 3. Risk-Benefit Assessment */}
    <section className="space-y-3">
      <h3 className="text-lg font-semibold">3. Risk-Benefit Assessment Summary</h3>

      <h4 className="font-medium text-xs uppercase tracking-wider text-muted-foreground">Risks</h4>
      <div className="overflow-x-auto">
        <table className="w-full text-xs border border-border">
          <thead>
            <tr className="bg-muted/50">
              <th className="border border-border p-2 text-left">Risk</th>
              <th className="border border-border p-2 text-left">Likelihood</th>
              <th className="border border-border p-2 text-left">Severity</th>
              <th className="border border-border p-2 text-left">Mitigation</th>
            </tr>
          </thead>
          <tbody>
            <tr><td className="border border-border p-2">Patient anxiety from AI findings</td><td className="border border-border p-2">Low</td><td className="border border-border p-2">Minor</td><td className="border border-border p-2">Results discussed only by treating dermatologist</td></tr>
            <tr><td className="border border-border p-2">Image data breach</td><td className="border border-border p-2">Very Low</td><td className="border border-border p-2">Moderate</td><td className="border border-border p-2">AES-256 encryption, pseudonymisation, access controls</td></tr>
            <tr><td className="border border-border p-2">Incorrect AI analysis influencing treatment</td><td className="border border-border p-2">Low</td><td className="border border-border p-2">Moderate</td><td className="border border-border p-2">AI output is advisory only; clinician retains full decision authority</td></tr>
            <tr><td className="border border-border p-2">Minor discomfort from photography</td><td className="border border-border p-2">Low</td><td className="border border-border p-2">Negligible</td><td className="border border-border p-2">Additional 5–10 minutes; standard clinical photography</td></tr>
          </tbody>
        </table>
      </div>

      <h4 className="font-medium text-xs uppercase tracking-wider text-muted-foreground mt-3">Benefits</h4>
      <ul className="list-disc ml-6 space-y-1 text-xs">
        <li>Potential for earlier identification of dermatological conditions through AI-augmented analysis</li>
        <li>Contribution to the validation of a novel diagnostic support tool for dermatology</li>
        <li>Comprehensive structured report available to the treating clinician at no additional cost</li>
        <li>Advancement of AI-assisted dermatological care for future patients</li>
      </ul>

      <p className="text-xs font-medium">Overall Assessment: The study poses minimal risk. No physical intervention is performed; the study involves only standard clinical photography and software analysis.</p>
    </section>

    {/* 4. Participant Protection */}
    <section className="space-y-3">
      <h3 className="text-lg font-semibold">4. Participant Protection Measures</h3>
      <ul className="list-disc ml-6 space-y-1 text-xs">
        <li><strong>Informed Consent:</strong> Written informed consent obtained from all participants using the approved ICF (MKN-CTP-001 ICF v1.0) prior to any study procedures.</li>
        <li><strong>Data Anonymisation:</strong> All images and data are pseudonymised at the point of capture. A unique study code replaces patient identifiers.</li>
        <li><strong>Right to Withdraw:</strong> Participants may withdraw at any time without giving a reason and without impact on their standard clinical care.</li>
        <li><strong>Data Deletion:</strong> Upon withdrawal, participants may request deletion of their data unless already incorporated into anonymised aggregate analyses.</li>
        <li><strong>Confidentiality:</strong> Only authorised study personnel have access to the mapping between study codes and patient identities. This mapping is stored separately from study data in a secured, encrypted database.</li>
      </ul>
    </section>

    {/* 5. Data Management & Privacy */}
    <section className="space-y-3">
      <h3 className="text-lg font-semibold">5. Data Management and Privacy</h3>
      <div className="overflow-x-auto">
        <table className="w-full text-xs border border-border">
          <tbody>
            <tr><td className="border border-border p-2 font-medium w-1/3">Applicable Regulations</td><td className="border border-border p-2">GDPR (EU), DPDPA 2023 (India), HIPAA (where applicable)</td></tr>
            <tr><td className="border border-border p-2 font-medium">Data Controller</td><td className="border border-border p-2">Karsun Inno LLP</td></tr>
            <tr><td className="border border-border p-2 font-medium">Data Processor</td><td className="border border-border p-2">Medikno LLM (self-trained, hosted on secure infrastructure)</td></tr>
            <tr><td className="border border-border p-2 font-medium">Encryption</td><td className="border border-border p-2">AES-256 at rest; TLS 1.3 in transit</td></tr>
            <tr><td className="border border-border p-2 font-medium">Pseudonymisation</td><td className="border border-border p-2">All data identified by study code only; key file stored separately</td></tr>
            <tr><td className="border border-border p-2 font-medium">Retention Period</td><td className="border border-border p-2">10 years after study completion, then securely destroyed</td></tr>
            <tr><td className="border border-border p-2 font-medium">AI Model Training</td><td className="border border-border p-2">Study data will NOT be used for AI model training without separate, explicit consent</td></tr>
            <tr><td className="border border-border p-2 font-medium">Data Transfer</td><td className="border border-border p-2">No cross-border transfer without adequate safeguards (SCCs or adequacy decision)</td></tr>
          </tbody>
        </table>
      </div>
    </section>

    {/* 6. Vulnerable Populations */}
    <section className="space-y-3">
      <h3 className="text-lg font-semibold">6. Vulnerable Populations</h3>
      <p className="text-xs">The following populations are <strong>excluded</strong> from this study:</p>
      <ul className="list-disc ml-6 space-y-1 text-xs">
        <li>Minors (individuals under 18 years of age)</li>
        <li>Individuals unable to provide informed consent due to cognitive impairment</li>
        <li>Pregnant women (unless the dermatological complaint is pregnancy-related and specifically included in a protocol amendment)</li>
        <li>Prisoners or individuals in custodial settings</li>
      </ul>
      <p className="text-xs">Should future protocol amendments include any vulnerable population, additional ethical safeguards and a dedicated consent process will be submitted for approval.</p>
    </section>

    {/* 7. Investigator Qualifications */}
    <section className="space-y-3">
      <h3 className="text-lg font-semibold">7. Investigator Qualifications</h3>
      <div className="overflow-x-auto">
        <table className="w-full text-xs border border-border">
          <thead>
            <tr className="bg-muted/50">
              <th className="border border-border p-2 text-left">Role</th>
              <th className="border border-border p-2 text-left">Minimum Qualification</th>
            </tr>
          </thead>
          <tbody>
            <tr><td className="border border-border p-2">Principal Investigator</td><td className="border border-border p-2">Board-certified dermatologist with ≥ 5 years clinical experience; GCP certified</td></tr>
            <tr><td className="border border-border p-2">Sub-Investigator</td><td className="border border-border p-2">Licensed physician or dermatology resident (PGY-3+); GCP certified</td></tr>
            <tr><td className="border border-border p-2">Study Coordinator</td><td className="border border-border p-2">Clinical research professional with GCP certification</td></tr>
            <tr><td className="border border-border p-2">Photography Staff</td><td className="border border-border p-2">Completed Medikno Photography Certification (SOP MKN-SOP-IMG-001)</td></tr>
          </tbody>
        </table>
      </div>
    </section>

    {/* 8. Funding & COI */}
    <section className="space-y-3">
      <h3 className="text-lg font-semibold">8. Funding and Conflicts of Interest</h3>
      <div className="space-y-2 text-xs">
        <p><strong>Funding Source:</strong> This study is sponsored and funded by Karsun Inno LLP.</p>
        <p><strong>Investigator Compensation:</strong> Investigators will receive reasonable compensation for per-patient study procedures in line with institutional guidelines. No performance-based bonuses are offered.</p>
        <p><strong>Conflict of Interest Disclosures:</strong></p>
        <ul className="list-disc ml-6 space-y-1">
          <li>All investigators must complete a COI disclosure form prior to study initiation.</li>
          <li>Any investigator with a financial interest in Medikno (equity, consulting fees, or advisory roles) must declare this and may be required to recuse from data analysis activities.</li>
          <li>The sponsor's employees will not participate in clinical assessments or concordance scoring.</li>
        </ul>
      </div>
    </section>

    {/* 9. Document Checklist */}
    <section className="space-y-3">
      <h3 className="text-lg font-semibold">9. Document Checklist</h3>
      <p className="text-xs text-muted-foreground">The following documents are submitted with this ethics application:</p>
      <div className="space-y-2">
        {[
          'Clinical Trial Protocol (MKN-CTP-001 v1.0)',
          'Informed Consent Form (ICF v1.0)',
          'Case Report Form (CRF template)',
          'Investigator\u2019s Brochure (IB v1.0)',
          'Technical Summary for User Device (TSUD)',
          'Risk Management Summary',
          'Software Lifecycle Documentation',
          'Standard Photography Protocol (SOP MKN-SOP-IMG-001)',
          'CV and GCP Certificate of Principal Investigator',
          'CVs of Sub-Investigators',
          'Clinical Trial Insurance Certificate',
          'Data Processing Agreement / Privacy Impact Assessment',
          'Site Feasibility Assessment (per site)',
        ].map((doc, i) => (
          <label key={i} className="flex items-start gap-2 text-xs">
            <span className="mt-0.5 w-4 h-4 border border-border rounded-sm flex-shrink-0 inline-block" />
            <span>{doc}</span>
          </label>
        ))}
      </div>
    </section>

    {/* 10. Signature Block */}
    <section className="border-t border-border pt-6 space-y-6">
      <h3 className="text-lg font-semibold">10. Signature Block</h3>
      <div className="grid grid-cols-2 gap-8">
        <div className="space-y-6">
          <h4 className="font-medium text-xs uppercase tracking-wider text-muted-foreground">Principal Investigator</h4>
          <div className="space-y-4">
            <div className="border-b border-border pb-1"><span className="text-xs text-muted-foreground">Full Name:</span></div>
            <div className="border-b border-border pb-1"><span className="text-xs text-muted-foreground">Qualification:</span></div>
            <div className="border-b border-border pb-1"><span className="text-xs text-muted-foreground">Institution:</span></div>
            <div className="border-b border-border pb-1"><span className="text-xs text-muted-foreground">Signature:</span></div>
            <div className="border-b border-border pb-1"><span className="text-xs text-muted-foreground">Date:</span></div>
          </div>
        </div>
        <div className="space-y-6">
          <h4 className="font-medium text-xs uppercase tracking-wider text-muted-foreground">Sponsor Representative</h4>
          <div className="space-y-4">
            <div className="border-b border-border pb-1"><span className="text-xs text-muted-foreground">Full Name:</span></div>
            <div className="border-b border-border pb-1"><span className="text-xs text-muted-foreground">Title:</span></div>
            <div className="border-b border-border pb-1"><span className="text-xs text-muted-foreground">Organisation:</span></div>
            <div className="border-b border-border pb-1"><span className="text-xs text-muted-foreground">Signature:</span></div>
            <div className="border-b border-border pb-1"><span className="text-xs text-muted-foreground">Date:</span></div>
          </div>
        </div>
      </div>
    </section>
  </div>
));

EthicsIRBApplication.displayName = 'EthicsIRBApplication';
