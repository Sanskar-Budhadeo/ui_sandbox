import { forwardRef } from 'react';

export const InformedConsentTemplate = forwardRef<HTMLDivElement>((_, ref) => (
  <div ref={ref} className="p-8 space-y-6 text-foreground text-sm leading-relaxed print:text-black">
    <div className="text-center border-b border-border pb-4">
      <h2 className="text-2xl font-bold">Informed Consent Form (ICF)</h2>
      <p className="text-muted-foreground mt-1">Protocol: MKN-CTP-001 | ICF Version 1.0</p>
    </div>

    <section className="space-y-4">
      <h3 className="text-lg font-semibold">Patient Information Sheet</h3>

      <div className="space-y-3">
        <h4 className="font-medium">Study Title</h4>
        <p className="italic">"Prospective, Multi-Centre Evaluation of the Medikno Dermatoscope CDSS for AI-Assisted Dermatological Image Analysis"</p>

        <h4 className="font-medium">What is this study about?</h4>
        <p>You are invited to participate in a clinical study evaluating a new computer-based software tool called the Medikno Dermatoscope CDSS. This software uses artificial intelligence (AI) to analyse photographs of your skin, face, or scalp and generate a report for your doctor. The purpose of this study is to compare the software's analysis with your doctor's assessment to determine how accurate and helpful it is.</p>

        <h4 className="font-medium">What will happen during the study?</h4>
        <ul className="list-disc ml-6 space-y-1">
          <li>Your doctor will take photographs of the relevant skin area as part of your normal consultation</li>
          <li>These photographs will be analysed by the AI software</li>
          <li>Your doctor will also perform their own independent assessment</li>
          <li>The two assessments will be compared by the study team</li>
          <li>You may be contacted after 30 days for a brief follow-up</li>
        </ul>

        <h4 className="font-medium">What are the risks?</h4>
        <p>This study involves minimal risk. The software only analyses photographs — it does not involve any physical procedures, medications, or changes to your treatment. The main risks are:</p>
        <ul className="list-disc ml-6 space-y-1">
          <li>Minor inconvenience from additional photography time (approximately 5–10 minutes)</li>
          <li>Potential anxiety if the AI report highlights concerns (your doctor will explain all findings)</li>
          <li>Privacy risks related to image storage (mitigated by encryption and data protection measures)</li>
        </ul>

        <h4 className="font-medium">What are the benefits?</h4>
        <p>You may not directly benefit from this study. However, the AI analysis report will be available to your doctor and may provide additional insights into your skin health. Your participation will help improve dermatological care tools for future patients.</p>

        <h4 className="font-medium">Data Privacy & Image Usage</h4>
        <p>Your images and personal data will be:</p>
        <ul className="list-disc ml-6 space-y-1">
          <li>Stored in encrypted, secure servers with restricted access</li>
          <li>Identified only by a study code (pseudonymised)</li>
          <li>Processed by Medikno's proprietary AI engine (Medikno LLM) hosted on secure infrastructure</li>
          <li>Not used for AI model training without separate, explicit consent</li>
          <li>Retained for a maximum of 10 years after study completion, then destroyed</li>
        </ul>

        <h4 className="font-medium">Your Rights</h4>
        <p>Your participation is entirely voluntary. You may withdraw at any time without giving a reason and without any impact on your medical care. If you withdraw, your data collected up to that point may still be used for analysis unless you specifically request its deletion.</p>
      </div>
    </section>

    {/* Consent Signature Block */}
    <section className="border-t border-border pt-6 space-y-6">
      <h3 className="text-lg font-semibold">Consent Declaration</h3>
      <div className="space-y-3 text-xs">
        {[
          'I have read and understood the Patient Information Sheet (version 1.0).',
          'I have had the opportunity to ask questions and have received satisfactory answers.',
          'I understand that my participation is voluntary and I may withdraw at any time.',
          'I consent to my dermatological images being captured and analysed by the AI software.',
          'I consent to my pseudonymised data being used for research purposes.',
          'I understand that the AI analysis is for research purposes and may not directly influence my treatment.',
        ].map((text, i) => (
          <label key={i} className="flex items-start gap-2">
            <span className="mt-0.5 w-4 h-4 border border-border rounded-sm flex-shrink-0 inline-block" />
            <span>{text}</span>
          </label>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-8 mt-8">
        <div className="space-y-6">
          <h4 className="font-medium text-xs uppercase tracking-wider text-muted-foreground">Patient</h4>
          <div className="space-y-4">
            <div className="border-b border-border pb-1"><span className="text-xs text-muted-foreground">Full Name:</span></div>
            <div className="border-b border-border pb-1"><span className="text-xs text-muted-foreground">Signature:</span></div>
            <div className="border-b border-border pb-1"><span className="text-xs text-muted-foreground">Date:</span></div>
          </div>
        </div>
        <div className="space-y-6">
          <h4 className="font-medium text-xs uppercase tracking-wider text-muted-foreground">Investigator / Person Obtaining Consent</h4>
          <div className="space-y-4">
            <div className="border-b border-border pb-1"><span className="text-xs text-muted-foreground">Full Name:</span></div>
            <div className="border-b border-border pb-1"><span className="text-xs text-muted-foreground">Signature:</span></div>
            <div className="border-b border-border pb-1"><span className="text-xs text-muted-foreground">Date:</span></div>
          </div>
        </div>
      </div>
    </section>
  </div>
));

InformedConsentTemplate.displayName = 'InformedConsentTemplate';
