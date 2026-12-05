
import React from 'react';
import { SkinAnalysis } from '@/types/skin-analysis';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

interface DetailedMetricsTableProps {
  analysis: SkinAnalysis;
}

const SectionTitle: React.FC<{ children: React.ReactNode }> = ({ children }) => (
    <h2 className="text-xl font-bold border-b-2 border-gray-800 pb-2 mb-6 uppercase tracking-wider">
      {children}
    </h2>
  );

const MetricRow: React.FC<{ label: string; value: string | number | undefined; description?: string }> = ({ label, value, description }) => (
    <TableRow className="flex flex-col sm:table-row border-b sm:border-b-0">
        <TableCell className="font-medium text-gray-600 sm:w-[200px] pb-1 sm:pb-3">
          <span className="sm:hidden font-semibold">Metric: </span>{label}
        </TableCell>
        <TableCell className="font-semibold text-gray-800 pb-1 sm:pb-3">
          <span className="sm:hidden text-gray-600 font-normal">Value: </span>{value || 'N/A'}
        </TableCell>
        <TableCell className="text-gray-600 text-sm pb-2 sm:pb-3 hidden md:table-cell">{description || ''}</TableCell>
    </TableRow>
);

export const DetailedMetricsTable: React.FC<DetailedMetricsTableProps> = ({ analysis }) => {
  const { skin_texture, pore_analysis, moisture_levels, sebum_production, sun_damage_signs, age_spots, redness_level, skin_tone } = analysis;

  return (
    <section className="mt-6 md:mt-0 break-inside-avoid">
      <SectionTitle>Detailed Skin Condition</SectionTitle>
      <div className="border border-gray-200 rounded-lg overflow-hidden print-table-fit">
        <Table>
          <TableHeader className="hidden sm:table-header-group">
            <TableRow>
              <TableHead className="sm:w-[200px]">Metric</TableHead>
              <TableHead>Value</TableHead>
              <TableHead className="hidden md:table-cell">Details</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {skin_texture && <MetricRow label="Smoothness" value={skin_texture.smoothness} />}
            {skin_texture && <MetricRow label="Roughness" value={skin_texture.roughness} />}
            {skin_texture && <MetricRow label="Firmness" value={skin_texture.firmness} />}

            {skin_tone && <MetricRow label="Skin Tone Base" value={skin_tone.base} description={`Undertone: ${skin_tone.undertone}`} />}
            {skin_tone && <MetricRow label="Tone Evenness" value={skin_tone.evenness} />}
            
            {pore_analysis && <MetricRow label="Pore Size" value={pore_analysis.size} description={pore_analysis.distribution} />}
            {pore_analysis && <MetricRow label="Pore Congestion" value={pore_analysis.congestion} />}
            
            {moisture_levels && <MetricRow label="Overall Moisture" value={moisture_levels.overall} description={`Forehead: ${moisture_levels.forehead}, Cheeks: ${moisture_levels.cheeks}, Chin: ${moisture_levels.chin}`} />}
            
            {sebum_production && <MetricRow label="Sebum Production" value={sebum_production} />}
            {redness_level && <MetricRow label="Redness Level" value={redness_level} />}
            {age_spots && <MetricRow label="Age Spots" value={age_spots} />}
            
            {sun_damage_signs && sun_damage_signs.length > 0 && (
                <TableRow>
                    <TableCell className="font-medium text-gray-600">Sun Damage</TableCell>
                    <TableCell colSpan={2} className="text-gray-700">
                        <ul className="list-disc list-inside space-y-1">
                            {sun_damage_signs.map((sign, i) => <li key={i}>{sign.description} (Severity: {sign.severity}/10)</li>)}
                        </ul>
                    </TableCell>
                </TableRow>
            )}

          </TableBody>
        </Table>
      </div>
    </section>
  );
};
