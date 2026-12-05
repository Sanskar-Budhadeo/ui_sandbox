import React from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { BeforeAfterSlider } from '../BeforeAfterSlider';
import { cn } from '@/lib/utils';

interface SimulationResultCardProps {
  data: Record<string, any>;
}

const formatKey = (key: string) =>
  key.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());

export const SimulationResultCard: React.FC<SimulationResultCardProps> = ({ data }) => {
  if (!data || typeof data !== 'object') {
    return <p className="text-xs text-muted-foreground italic">No simulation data.</p>;
  }

  const beforeUrl = data.before_image_url || data.original_image_url || data.beforeUrl || data.source_image_url;
  const afterUrl = data.after_image_url || data.simulated_image_url || data.afterUrl || data.result_image_url || data.generated_image_url;
  const notes = data.ai_notes || data.clinical_notes || data.notes || data.summary || data.description;
  const recommendations = data.recommendations || data.next_steps || [];
  const parameters = data.parameters || data.simulation_parameters || {};

  // Extract scalar parameters for badges
  const paramEntries = typeof parameters === 'object' && !Array.isArray(parameters)
    ? Object.entries(parameters).filter(([, v]) => typeof v !== 'object')
    : [];

  return (
    <div className="space-y-4">
      {/* Before/After comparison */}
      {beforeUrl && afterUrl && (
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Simulation Preview</p>
          <BeforeAfterSlider beforeUrl={beforeUrl} afterUrl={afterUrl} />
        </div>
      )}

      {/* Single result image */}
      {!beforeUrl && afterUrl && (
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Simulated Result</p>
          <img src={afterUrl} alt="Simulation result" className="w-full rounded-lg border border-border" />
        </div>
      )}

      {/* Parameters */}
      {paramEntries.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Parameters</p>
          <div className="flex flex-wrap gap-1.5">
            {paramEntries.map(([k, v]) => (
              <Badge key={k} variant="outline" className="text-xs">
                {formatKey(k)}: {String(v)}
              </Badge>
            ))}
          </div>
        </div>
      )}

      {/* AI Notes */}
      {notes && (
        <div className="rounded-lg border border-primary/20 bg-primary/5 p-3 space-y-1">
          <p className="text-xs font-medium text-primary">AI Notes</p>
          <p className="text-sm leading-relaxed">{String(notes)}</p>
        </div>
      )}

      {/* Recommendations */}
      {Array.isArray(recommendations) && recommendations.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Recommendations</p>
          <ul className="space-y-1">
            {recommendations.map((r: any, i: number) => (
              <li key={i} className="flex items-start gap-2 text-xs">
                <span className="mt-1 w-1.5 h-1.5 rounded-full bg-scoring-good shrink-0" />
                <span>{String(r)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Fallback for extra data fields */}
      {Object.entries(data)
        .filter(([k]) => ![
          'before_image_url', 'after_image_url', 'original_image_url', 'simulated_image_url',
          'afterUrl', 'beforeUrl', 'result_image_url', 'source_image_url', 'generated_image_url',
          'ai_notes', 'clinical_notes', 'notes', 'summary', 'description',
          'recommendations', 'next_steps', 'parameters', 'simulation_parameters',
          'prompt', 'prompt_used', 'simulation_type',
        ].includes(k))
        .filter(([, v]) => v != null && typeof v !== 'object')
        .length > 0 && (
        <div className="flex flex-wrap gap-2">
          {Object.entries(data)
            .filter(([k]) => ![
              'before_image_url', 'after_image_url', 'original_image_url', 'simulated_image_url',
              'afterUrl', 'beforeUrl', 'result_image_url', 'source_image_url', 'generated_image_url',
              'ai_notes', 'clinical_notes', 'notes', 'summary', 'description',
              'recommendations', 'next_steps', 'parameters', 'simulation_parameters',
              'prompt', 'prompt_used', 'simulation_type',
            ].includes(k))
            .filter(([, v]) => v != null && typeof v !== 'object')
            .map(([k, v]) => (
              <Badge key={k} variant="secondary" className="text-xs">
                <span className="text-muted-foreground mr-1">{formatKey(k)}:</span>
                {String(v)}
              </Badge>
            ))}
        </div>
      )}
    </div>
  );
};
