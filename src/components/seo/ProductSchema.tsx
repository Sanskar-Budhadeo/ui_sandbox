import { Helmet } from 'react-helmet-async';

interface ProductSchemaProps {
  productName: string;
  category: 'Medicine' | 'Cosmetic' | 'Supplement';
  brand?: string;
  ingredients?: string[];
  safetyRating?: number;
  analysisDate?: string;
  warnings?: string[];
  benefits?: string[];
}

export const ProductSchema = ({
  productName,
  category,
  brand,
  ingredients = [],
  safetyRating,
  analysisDate,
  warnings = [],
  benefits = []
}: ProductSchemaProps) => {
  const baseUrl = typeof window !== 'undefined' ? window.location.origin : 'https://example.com';
  
  const schema = {
    "@context": "https://schema.org",
    "@type": category === 'Medicine' ? 'Drug' : 'Product',
    "name": productName,
    "category": category,
    "brand": brand ? {
      "@type": "Brand",
      "name": brand
    } : undefined,
    "activeIngredient": ingredients.map(ingredient => ({
      "@type": "ChemicalSubstance",
      "name": ingredient
    })),
    "review": safetyRating ? {
      "@type": "Review",
      "reviewRating": {
        "@type": "Rating",
        "ratingValue": safetyRating,
        "bestRating": 100,
        "worstRating": 0
      },
      "author": {
        "@type": "Organization",
        "name": "Medikno AI Analysis"
      },
      "datePublished": analysisDate || new Date().toISOString().split('T')[0]
    } : undefined,
    "warning": warnings.length > 0 ? warnings.join('; ') : undefined,
    "description": benefits.length > 0 ? `Benefits: ${benefits.join(', ')}` : undefined,
    "isAccessibleForFree": true,
    "potentialAction": {
      "@type": "AnalyzeAction",
      "name": "Analyze Product Safety",
      "url": `${baseUrl}/scan`,
      "description": "Get AI-powered safety analysis for this product"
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