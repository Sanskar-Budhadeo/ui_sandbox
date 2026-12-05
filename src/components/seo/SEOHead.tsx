import { Helmet } from 'react-helmet-async';

interface SEOHeadProps {
  title?: string;
  description?: string;
  keywords?: string[];
  canonicalUrl?: string;
  ogImage?: string;
  ogType?: 'website' | 'article' | 'product';
  twitterCard?: 'summary' | 'summary_large_image';
  author?: string;
  publishedTime?: string;
  modifiedTime?: string;
  schema?: object;
  noIndex?: boolean;
}

export const SEOHead = ({
  title = 'Medikno - AI-Powered Health Analysis & Product Safety Scanner',
  description = 'Scan medicines, cosmetics, and analyze skin & hair health with AI. Get instant safety reports, ingredient analysis, and personalized health insights. Trusted by thousands.',
  keywords = [
    'AI health analysis',
    'medicine scanner',
    'cosmetic safety',
    'skin analysis',
    'hair analysis',
    'ingredient checker',
    'health scanner',
    'product safety',
    'medical AI',
    'health technology',
    'dermatology AI',
    'cosmetic ingredients',
    'medicine safety',
    'health reports'
  ],
  canonicalUrl,
  ogImage = '/medikno-logo.png',
  ogType = 'website',
  twitterCard = 'summary_large_image',
  author = 'Medikno',
  publishedTime,
  modifiedTime,
  schema,
  noIndex = false
}: SEOHeadProps) => {
  const fullTitle = title.includes('Medikno') ? title : `${title} | Medikno`;
  const baseUrl = typeof window !== 'undefined' ? window.location.origin : 'https://example.com';
  const fullCanonicalUrl = canonicalUrl ? `${baseUrl}${canonicalUrl}` : baseUrl;
  const fullOgImage = ogImage.startsWith('http') ? ogImage : `${baseUrl}${ogImage}`;

  const defaultSchema = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    "name": "Medikno",
    "description": description,
    "url": baseUrl,
    "applicationCategory": "HealthApplication",
    "operatingSystem": "Web, iOS, Android",
    "offers": {
      "@type": "Offer",
      "price": "0",
      "priceCurrency": "USD"
    },
    "publisher": {
      "@type": "Organization",
      "name": "Medikno",
      "url": baseUrl,
      "logo": {
        "@type": "ImageObject",
        "url": `${baseUrl}/logo.png`
      }
    },
    "featureList": [
      "AI-powered health analysis",
      "Medicine safety scanning",
      "Cosmetic ingredient analysis",
      "Skin health assessment",
      "Hair analysis",
      "Personalized health reports"
    ]
  };

  return (
    <Helmet>
      {/* Basic Meta Tags */}
      <title>{fullTitle}</title>
      <meta name="description" content={description} />
      <meta name="keywords" content={keywords.join(', ')} />
      <meta name="author" content={author} />
      
      {/* Canonical URL */}
      <link rel="canonical" href={fullCanonicalUrl} />
      
      {/* Open Graph Tags */}
      <meta property="og:title" content={fullTitle} />
      <meta property="og:description" content={description} />
      <meta property="og:type" content={ogType} />
      <meta property="og:url" content={fullCanonicalUrl} />
      <meta property="og:image" content={fullOgImage} />
      <meta property="og:image:alt" content={title} />
      <meta property="og:site_name" content="Medikno" />
      <meta property="og:locale" content="en_US" />
      
      {/* Twitter Card Tags */}
      <meta name="twitter:card" content={twitterCard} />
      <meta name="twitter:title" content={fullTitle} />
      <meta name="twitter:description" content={description} />
      <meta name="twitter:image" content={fullOgImage} />
      <meta name="twitter:site" content="@medikno" />
      <meta name="twitter:creator" content="@medikno" />
      
      {/* Article Meta (if applicable) */}
      {publishedTime && <meta property="article:published_time" content={publishedTime} />}
      {modifiedTime && <meta property="article:modified_time" content={modifiedTime} />}
      
      {/* Robots */}
      {noIndex ? (
        <meta name="robots" content="noindex, nofollow" />
      ) : (
        <meta name="robots" content="index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1" />
      )}
      
      {/* Additional SEO Meta */}
      <meta name="language" content="English" />
      <meta name="revisit-after" content="1 days" />
      <meta name="distribution" content="global" />
      <meta name="rating" content="general" />
      
      {/* Mobile & Responsive */}
      <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=5.0" />
      <meta name="format-detection" content="telephone=no" />
      
      {/* Performance & Prefetch */}
      <meta name="referrer" content="origin-when-cross-origin" />
      
      {/* Structured Data */}
      <script type="application/ld+json">
        {JSON.stringify(schema || defaultSchema)}
      </script>
      
    </Helmet>
  );
};