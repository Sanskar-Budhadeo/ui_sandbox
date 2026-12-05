export type LegalDocId = 'privacy' | 'terms' | 'refund' | 'cancellation' | 'compliance';

export interface LegalSection {
  title: string;
  body?: string;
  bullets?: string[];
}

export interface LegalDoc {
  title: string;
  updated: string;
  sections: LegalSection[];
}

export const LEGAL_DOCS: Record<LegalDocId, LegalDoc> = {
  privacy: {
    title: 'Privacy Policy',
    updated: 'June 2026',
    sections: [
      {
        title: '1. Information We Collect',
        body: 'We collect information you provide directly to us, including:',
        bullets: [
          'Personal information (name, email, phone number)',
          'Health information (medical conditions, allergies)',
          'Product scan images and analysis results',
          'Profile photos and account preferences',
          'Usage data and device information',
        ],
      },
      {
        title: '2. How We Use Your Information',
        body: 'We use the information we collect to:',
        bullets: [
          'Provide and improve our analysis services',
          'Generate personalized health recommendations',
          'Communicate with you about your account and services',
          'Ensure the security of your account',
          'Comply with legal obligations',
        ],
      },
      {
        title: '3. Information Sharing',
        body: 'We do not sell your personal information. We may share your information with:',
        bullets: [
          'Healthcare providers (with your consent)',
          'Service providers who assist in our operations',
          'Legal authorities when required by law',
        ],
      },
      {
        title: '4. Data Security',
        body: 'We implement industry-standard security measures to protect your data, including:',
        bullets: [
          'Encryption of data in transit and at rest',
          'Regular security audits and updates',
          'Access controls and authentication',
          'HIPAA-compliant data handling practices',
        ],
      },
      {
        title: '5. Your Rights & Deletion Requests',
        body: 'You have full control over your personal data. You have the right to access, download, or correct your data. You can request deletion of your account or personal data at any time.\n\nTo request data/account deletion:\n1. Submit an online request at example.com/data-deletion or example.com/account-deletion.\n2. Email us at privacy@example.com from your registered email address.\n\nAll verified requests will be completed within 30 days.',
      },
      {
        title: '6. Data Retention',
        body: 'We retain your personal information for as long as necessary to provide our services and comply with legal obligations. Analysis data is retained for 7 years for medical record-keeping purposes.',
      },
      {
        title: "7. Children's Privacy",
        body: 'Our services are not intended for children under 13. We do not knowingly collect information from children under 13.',
      },
      {
        title: '8. Contact Us',
        body: 'For questions or requests regarding this Privacy Policy or your personal data, contact us at:\nEmail: privacy@example.com\nPhone: +91 90000 00000',
      },
    ],
  },

  terms: {
    title: 'Terms & Conditions',
    updated: 'March 2026',
    sections: [
      {
        title: '1. Acceptance of Terms',
        body: 'By accessing and using Medikno services, you agree to be bound by these Terms and Conditions. If you do not agree to these terms, please do not use our services.',
      },
      {
        title: '2. Description of Service',
        body: 'Medikno provides AI-powered analysis services for medicines, cosmetics, skin, and hair. Our service includes:',
        bullets: [
          'Product scanning and ingredient analysis',
          'Personalized health recommendations',
          'Skin and hair condition assessments',
          'Report generation and storage',
        ],
      },
      {
        title: '3. User Responsibilities',
        body: 'You agree to:',
        bullets: [
          'Provide accurate and complete information',
          'Maintain the security of your account credentials',
          'Use the service in compliance with all applicable laws',
          'Not misuse or attempt to manipulate the analysis results',
          'Consult healthcare professionals for medical decisions',
        ],
      },
      {
        title: '4. Medical Disclaimer',
        body: 'Medikno is NOT a substitute for professional medical advice, diagnosis, or treatment. Always seek the advice of your physician or qualified healthcare provider with any questions regarding a medical condition. Never disregard professional medical advice or delay seeking it because of information provided by Medikno.',
      },
      {
        title: '5. Subscription and Payment',
        bullets: [
          'Subscriptions are billed in advance on a recurring basis',
          'You authorize automatic charges to your payment method',
          'Prices are subject to change with 30 days notice',
          'You may cancel your subscription at any time',
          'Refunds are provided according to our Refund Policy',
        ],
      },
      {
        title: '6. Intellectual Property',
        body: 'All content, features, and functionality of Medikno are owned by us and protected by copyright, trademark, and other intellectual property laws. You may not copy, modify, or distribute our content without permission.',
      },
      {
        title: '7. Limitation of Liability',
        body: 'To the fullest extent permitted by law, Medikno shall not be liable for any indirect, incidental, special, consequential, or punitive damages resulting from your use of our services.',
      },
      {
        title: '8. Account Termination',
        body: 'We reserve the right to suspend or terminate your account if you violate these terms or engage in fraudulent, abusive, or illegal activities.',
      },
      {
        title: '9. Changes to Terms',
        body: 'We may update these Terms from time to time. We will notify you of significant changes via email or through the service. Continued use after changes constitutes acceptance of the new terms.',
      },
      {
        title: '10. Contact Information',
        body: 'For questions about these Terms, contact us at:\nEmail: legal@example.com\nPhone: +1 (800) 123-4567',
      },
    ],
  },

  refund: {
    title: 'Refund Policy',
    updated: 'March 2026',
    sections: [
      {
        title: '1. Refund Eligibility',
        body: 'We offer refunds under the following conditions:',
        bullets: [
          'Request made within 7 days of subscription purchase',
          'Technical issues preventing service use (if unresolved within 48 hours)',
          'Duplicate charges or billing errors',
          'Service not as described',
        ],
      },
      {
        title: '2. Non-Refundable Items',
        body: 'The following are not eligible for refunds:',
        bullets: [
          'Subscriptions after 7 days of purchase',
          'Used analysis credits or scans',
          'Partial subscription periods',
          'Services rendered before cancellation',
          'Promotional or discounted subscriptions (unless stated otherwise)',
        ],
      },
      {
        title: '3. How to Request a Refund',
        body: 'Email us at refunds@example.com with your account email, order/transaction ID, reason for the refund, and any supporting documentation. We review requests within 3-5 business days and notify you by email of the decision.',
      },
      {
        title: '4. Refund Processing Time',
        body: 'Once approved, refunds will be processed within:',
        bullets: [
          'Credit/Debit Cards: 5-10 business days',
          'PayPal: 3-5 business days',
          "Other payment methods: As per provider's timeline",
        ],
      },
      {
        title: '5. Subscription Cancellation',
        body: 'You can cancel your subscription at any time. Upon cancellation:',
        bullets: [
          'You will retain access until the end of your billing period',
          'No prorated refunds for partial periods',
          'No automatic refund unless within the 7-day window',
          'Your data will be retained per our Privacy Policy',
        ],
      },
      {
        title: '6. Special Circumstances',
        body: 'We may consider refunds outside our standard policy in cases of extended outages, significant feature changes affecting service value, or medical/emergency situations. These are evaluated case-by-case.',
      },
      {
        title: '7. Dispute Resolution',
        body: "If you're not satisfied with our refund decision, you may:",
        bullets: [
          'Request an appeal within 14 days',
          'Contact our customer support for escalation',
          'File a dispute with your payment provider (as a last resort)',
        ],
      },
      {
        title: '8. Contact Information',
        body: 'For refund-related queries:\nEmail: refunds@example.com\nPhone: +1 (800) 123-4567\nHours: Mon-Fri, 9AM-6PM EST',
      },
    ],
  },

  cancellation: {
    title: 'Cancellation Policy',
    updated: 'March 2026',
    sections: [
      {
        title: '1. Subscription Cancellation',
        body: 'You have the right to cancel your Medikno subscription at any time. There are no cancellation fees or penalties.',
      },
      {
        title: '2. How to Cancel',
        body: 'You can cancel via your account (Profile → Plans → Cancel Subscription), by emailing support@example.com with your account email, or by calling +1 (800) 123-4567 (Mon-Fri, 9AM-6PM EST).',
      },
      {
        title: '3. What Happens After Cancellation',
        bullets: [
          'Your subscription remains active until the end of the current billing period',
          'You will continue to have full access to all features until that date',
          'No refund for the remaining subscription period (see Refund Policy)',
          'No future charges will be made to your payment method',
          'You will receive a confirmation email of your cancellation',
        ],
      },
      {
        title: '4. Access After Cancellation',
        body: 'After your subscription expires your account reverts to the Free plan. You retain access to your profile, basic settings, previously generated reports (view only), and 3 scans per month. You lose unlimited scans, advanced analysis, doctor consultations, and priority support.',
      },
      {
        title: '5. Data Retention',
        bullets: [
          'Your profile data remains stored and accessible',
          'Analysis reports remain viewable',
          'Health information is retained per HIPAA requirements (7 years)',
          'You can download your data at any time',
          'You can request complete data deletion',
        ],
      },
      {
        title: '6. Reactivating Your Subscription',
        bullets: [
          'All your previous data will be immediately accessible',
          'You can choose any available plan',
          'Billing starts immediately upon reactivation',
          'No penalties or fees for reactivating',
        ],
      },
      {
        title: '7. Account Deletion',
        body: 'Contact support@example.com to permanently delete your account. We verify your identity and complete deletion within 30 days. Medical records may be retained for legal compliance (7 years). This action cannot be undone.',
      },
      {
        title: '8. Trial Period Cancellation',
        bullets: [
          'Cancel anytime during the trial at no charge',
          'Access ends immediately upon cancellation during trial',
          'No billing occurs if canceled before trial ends',
        ],
      },
      {
        title: '9. Involuntary Cancellation',
        body: 'Medikno reserves the right to cancel accounts for violation of Terms, fraudulent activity, repeated payment failures, or service abuse. You will be notified by email except in cases of fraud or abuse.',
      },
      {
        title: '10. Contact for Cancellation Support',
        body: 'Email: support@example.com\nPhone: +1 (800) 123-4567\nHours: Mon-Fri, 9AM-6PM EST',
      },
    ],
  },

  compliance: {
    title: 'Compliance & Certifications',
    updated: 'March 2026',
    sections: [
      {
        title: 'HIPAA Compliance',
        body: 'Medikno is compliant with the Health Insurance Portability and Accountability Act (HIPAA). We implement comprehensive administrative, physical, and technical safeguards to protect your health information.',
        bullets: [
          'End-to-end encryption of all health data',
          'Regular security audits and risk assessments',
          'Strict access controls and authentication',
          'Business Associate Agreements (BAAs) with partners',
        ],
      },
      {
        title: 'GDPR Compliance',
        body: 'We comply with the General Data Protection Regulation (GDPR) for all users in the European Economic Area (EEA).',
        bullets: [
          'Right to access your personal data',
          'Right to rectification of inaccurate data',
          'Right to erasure ("right to be forgotten")',
          'Right to data portability',
          'Right to object to processing',
        ],
      },
      {
        title: 'ISO 27001 Certification',
        body: 'Our information security management system is certified to ISO/IEC 27001:2013 standards.',
        bullets: [
          'Systematic approach to managing sensitive data',
          'Regular third-party audits',
          'Continuous improvement processes',
          'Industry-recognized security practices',
        ],
      },
      {
        title: 'FDA Guidelines',
        body: 'While Medikno is an informational service and not a medical device, we follow FDA guidelines for digital health applications.',
        bullets: [
          'Clear disclosure that we provide information, not diagnosis',
          'Transparency in AI algorithms and limitations',
          'Evidence-based recommendations',
          'Quality management system',
        ],
      },
      {
        title: 'Data Security Measures',
        bullets: [
          'Encryption: All data is encrypted in transit (TLS 1.3) and at rest (AES-256)',
          'Access Controls: Role-based access (RBAC) and multi-factor authentication',
          'Monitoring: 24/7 security monitoring and incident response',
          'Backups: Regular encrypted backups with disaster recovery protocols',
          'Auditing: Comprehensive audit logs of all data access',
        ],
      },
      {
        title: 'Third-Party Audits',
        body: 'We undergo regular third-party security audits and penetration testing. Audit reports are available upon request for enterprise customers.',
      },
      {
        title: 'Incident Response',
        body: 'In the unlikely event of a data breach, we have a comprehensive incident response plan that includes:',
        bullets: [
          'Immediate containment and assessment',
          'Notification to affected users within 72 hours',
          'Notification to relevant authorities as required',
          'Remediation and preventive measures',
        ],
      },
      {
        title: 'Compliance Documentation',
        body: 'For BAAs, DPAs, or compliance certificates, contact:\nEmail: compliance@example.com\nPhone: +1 (800) 123-4567',
      },
    ],
  },
};
