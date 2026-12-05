import { Helmet } from 'react-helmet-async';

interface FAQItem {
  question: string;
  answer: string;
}

interface FAQSchemaProps {
  faqs: FAQItem[];
}

export const FAQSchema = ({ faqs }: FAQSchemaProps) => {
  const schema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    "mainEntity": faqs.map(faq => ({
      "@type": "Question",
      "name": faq.question,
      "acceptedAnswer": {
        "@type": "Answer",
        "text": faq.answer
      }
    }))
  };

  return (
    <Helmet>
      <script type="application/ld+json">
        {JSON.stringify(schema)}
      </script>
    </Helmet>
  );
};

// Default FAQ data for Medikno
export const defaultMediknoFAQs: FAQItem[] = [
  {
    question: "How does Medikno's AI analysis work?",
    answer: "Medikno uses advanced AI algorithms to analyze product ingredients, cross-reference safety databases, and provide personalized health recommendations based on your profile and medical history."
  },
  {
    question: "Is Medikno safe for analyzing medicines?",
    answer: "Yes, Medikno analyzes medicine composition and potential interactions, but always consult healthcare professionals for medical decisions. Our AI provides supplementary information, not medical advice."
  },
  {
    question: "Can I trust Medikno's cosmetic safety analysis?",
    answer: "Medikno analyzes cosmetic ingredients against known allergens, irritants, and safety databases. Our analysis helps identify potential risks based on your skin type and allergies."
  },
  {
    question: "How accurate is the skin and hair analysis?",
    answer: "Our AI analysis is based on extensive medical databases and machine learning models. Accuracy improves with more detailed personal health information and high-quality images."
  },
  {
    question: "Is my health data secure with Medikno?",
    answer: "Yes, we use enterprise-grade encryption and follow strict privacy protocols. Your health data is never shared with third parties and is stored securely in compliance with healthcare data regulations."
  },
  {
    question: "Can Medikno replace professional medical advice?",
    answer: "No, Medikno is a supplementary tool for health awareness. Always consult qualified healthcare professionals for medical diagnosis, treatment, or medication decisions."
  }
];