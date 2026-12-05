import React from 'react';
import { PrintReportLayout } from '../print/PrintReportLayout';

type ProductKind = 'medicine' | 'cosmetic';

interface ProductReportPrintProps {
  /** Row from medicine_analysis_results / cosmetic_analysis_results (may be merged with the scan row). */
  analysis: any;
  kind: ProductKind;
  productName?: string;
  patientName?: string;
  patientId?: string | null;
  clinicName?: string;
  clinicLogoUrl?: string | null;
  clinicId?: string | null;
}

const asList = (value: any): string[] => {
  if (value === null || value === undefined) return [];
  if (Array.isArray(value)) return value.map(asText).filter(Boolean);
  if (typeof value === 'object') {
    return Object.entries(value)
      .map(([k, v]) => {
        const t = asText(v);
        return t ? `${k.replace(/_/g, ' ')}: ${t}` : '';
      })
      .filter(Boolean);
  }
  const text = String(value).trim();
  return text ? [text] : [];
};

function asText(value: any): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string') return value.trim();
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (Array.isArray(value)) return value.map(asText).filter(Boolean).join('; ');
  if (typeof value === 'object') {
    return Object.entries(value)
      .map(([k, v]) => {
        const t = asText(v);
        return t ? `${k.replace(/_/g, ' ')}: ${t}` : '';
      })
      .filter(Boolean)
      .join('; ');
  }
  return '';
}

const Section: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <section className="page-break-avoid" style={{ pageBreakInside: 'avoid', breakInside: 'avoid' }}>
    <h2 className="print-section-header text-[10pt] font-bold uppercase border-b border-black/30 mb-1">
      {title}
    </h2>
    <div className="text-[9pt] leading-snug">{children}</div>
  </section>
);

const Bullets: React.FC<{ items: string[] }> = ({ items }) => (
  <ul className="list-disc pl-4 space-y-0.5">
    {items.slice(0, 25).map((item, i) => (
      <li key={i}>{item}</li>
    ))}
  </ul>
);

/**
 * Print-ready layout for medicine and cosmetic product analyses.
 * Shares the standard letterhead (clinic logo, patient + IDs) and the single
 * footer disclaimer used by all other Medikno reports.
 */
export const ProductReportPrint: React.FC<ProductReportPrintProps> = ({
  analysis,
  kind,
  productName,
  patientName,
  patientId,
  clinicName,
  clinicLogoUrl,
  clinicId,
}) => {
  const a = analysis || {};
  const name = productName || a.extracted_product_name || a.product_name || 'Product';

  const scores: Array<[string, any]> = ([
    ['Safety', a.safety_score],
    ['Authenticity', a.authenticity_score],
    ['Usage Complexity', a.usage_complexity_score],
    ['Risk Factor', a.risk_factor_rating],
    ...(kind === 'cosmetic'
      ? ([
          ['Skin Safety Index', a.skin_safety_index],
          ['Comedogenic Rating', a.comedogenic_rating],
          ['Environmental Impact', a.environmental_impact_score],
          ['Shelf-life Stability', a.shelf_life_stability],
        ] as Array<[string, any]>)
      : []),
  ] as Array<[string, any]>).filter(([, v]) => v !== null && v !== undefined && v !== '');

  const blocks: Array<[string, string[]]> = ([
    ['Ingredients', asList(a.ingredients)],
    ['Usage Guidelines', asList(a.usage_guidelines)],
    ['Storage Requirements', asList(a.storage_requirements)],
    ...(kind === 'medicine'
      ? ([
          ['Dosage Form & Route', asList([a.dosage_form, a.route_of_administration].filter(Boolean))],
          ['Drug Interactions', asList(a.drug_interactions)],
          ['Food Restrictions', asList(a.food_restrictions)],
          ['Expiry', asList(a.expiry_date)],
        ] as Array<[string, string[]]>)
      : ([
          ['Skin Type Compatibility', asList(a.skin_type_compatibility)],
          ['Ingredient Intelligence', asList(a.ingredient_intelligence)],
          ['Authenticity Verification', asList(a.authenticity_verification)],
          ['Personalised Recommendations', asList(a.personalized_recommendations)],
          ['Lifestyle Integration', asList(a.lifestyle_integration)],
        ] as Array<[string, string[]]>)),
    ['Warnings & Precautions', asList(a.warnings || a.personalized_warnings)],
  ] as Array<[string, string[]]>).filter(([, items]) => items.length > 0);

  return (
    <PrintReportLayout
      clinicName={clinicName}
      clinicLogoUrl={clinicLogoUrl}
      patientName={patientName}
      patientId={patientId ?? a.patient_id ?? a.user_id}
      clinicId={clinicId ?? a.clinic_id}
      reportId={a.report_id ?? a.id}
      reportDate={a.created_at || new Date().toISOString()}
      reportType={kind === 'medicine' ? 'Medicine Analysis Report' : 'Cosmetic Product Analysis Report'}
    >
      <section className="page-break-avoid text-center">
        <h2 className="text-[12pt] font-bold">{name}</h2>
        {a.product_usage_description && (
          <p className="text-[9pt] text-black/80">{asText(a.product_usage_description)}</p>
        )}
      </section>

      {scores.length > 0 && (
        <Section title="Scores">
          <div className="grid grid-cols-4 gap-2">
            {scores.map(([label, value]) => (
              <div key={label} className="border border-black/20 rounded p-1 text-center">
                <div className="text-[11pt] font-bold">{asText(value)}</div>
                <div className="text-[7pt] uppercase text-black/70">{label}</div>
              </div>
            ))}
          </div>
        </Section>
      )}

      {blocks.map(([title, items]) => (
        <Section key={title} title={title}>
          <Bullets items={items} />
        </Section>
      ))}

      {blocks.length === 0 && scores.length === 0 && (
        <Section title="Report Content Unavailable">
          <p>
            The detailed findings for this analysis could not be retrieved. Please re-open the report in
            the Medikno portal and regenerate the analysis.
          </p>
        </Section>
      )}
    </PrintReportLayout>
  );
};

export default ProductReportPrint;
