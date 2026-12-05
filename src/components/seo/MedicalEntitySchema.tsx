import { Helmet } from 'react-helmet-async';

interface MedicalEntitySchemaProps {
  type: 'MedicalWebPage' | 'MedicalBusiness' | 'HealthTopicContent';
  name?: string;
  description?: string;
  medicalSpecialty?: string[];
  healthCondition?: string[];
  audience?: 'Patient' | 'MedicalProfessional' | 'General';
}

export const MedicalEntitySchema = ({
  type = 'MedicalWebPage',
  name = 'Medikno Health Analysis Platform',
  description = 'AI-powered health analysis platform for medicine, cosmetic, skin and hair analysis',
  medicalSpecialty = ['Dermatology', 'Pharmacology', 'Toxicology'],
  healthCondition = ['Skin Health', 'Hair Health', 'Allergic Reactions', 'Drug Interactions'],
  audience = 'General'
}: MedicalEntitySchemaProps) => {
  const baseUrl = typeof window !== 'undefined' ? window.location.origin : 'https://example.com';
  
  const schema = {
    "@context": "https://schema.org",
    "@type": type,
    "name": name,
    "description": description,
    "url": baseUrl,
    "mainEntity": {
      "@type": "MedicalBusiness",
      "name": "Medikno",
      "description": "AI-powered health analysis and product safety platform",
      "url": baseUrl,
      "medicalSpecialty": medicalSpecialty,
      "knowsAbout": healthCondition,
      "audience": {
        "@type": "Audience",
        "audienceType": audience
      },
      "availableService": [
        {
          "@type": "MedicalService",
          "name": "AI Medicine Analysis",
          "description": "Analyze medicine composition, interactions, and safety"
        },
        {
          "@type": "MedicalService", 
          "name": "Cosmetic Safety Analysis",
          "description": "Evaluate cosmetic ingredients for safety and compatibility"
        },
        {
          "@type": "MedicalService",
          "name": "Skin Health Assessment",
          "description": "AI-powered skin analysis and health recommendations"
        },
        {
          "@type": "MedicalService",
          "name": "Hair Analysis",
          "description": "Comprehensive hair health evaluation and treatment suggestions"
        }
      ]
    },
    "about": healthCondition.map(condition => ({
      "@type": "MedicalCondition",
      "name": condition
    })),
    "audience": {
      "@type": "MedicalAudience",
      "audienceType": audience
    },
    "isAccessibleForFree": true,
    "inLanguage": "en",
    "datePublished": "2024-01-01",
    "dateModified": new Date().toISOString().split('T')[0],
    "publisher": {
      "@type": "Organization",
      "name": "Medikno",
      "url": baseUrl,
      "logo": {
        "@type": "ImageObject", 
        "url": `${baseUrl}/logo.png`
      }
    }
  };

  return (
    <Helmet>
      <script type="application/ld+json">
        {JSON.stringify(schema)}
      </script>
    </Helmet>
  );
};