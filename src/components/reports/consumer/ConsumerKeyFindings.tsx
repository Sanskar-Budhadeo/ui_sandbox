import React from 'react';
import { CheckCircle2, AlertCircle, Info } from 'lucide-react';

interface ConsumerKeyFindingsProps {
  title: string;
  positives?: string[];
  improvements?: string[];
  summary?: string;
}

export const ConsumerKeyFindings: React.FC<ConsumerKeyFindingsProps> = ({
  title,
  positives = [],
  improvements = [],
  summary
}) => {
  if (!summary && positives.length === 0 && improvements.length === 0) {
    return null;
  }

  return (
    <div className="bg-card rounded-xl border border-border p-4 sm:p-5">
      <h3 className="text-base font-semibold text-foreground mb-3 flex items-center gap-2">
        <Info className="w-4 h-4 text-primary" />
        {title}
      </h3>

      {summary && (
        <p className="text-sm text-muted-foreground mb-4 leading-relaxed">
          {summary}
        </p>
      )}

      <div className="space-y-4">
        {/* Positives */}
        {positives.length > 0 && (
          <div>
            <p className="text-xs font-medium text-scoring-excellent uppercase tracking-wide mb-2">
              ✨ What's Looking Good
            </p>
            <ul className="space-y-2">
              {positives.slice(0, 3).map((item, index) => (
                <li key={index} className="flex items-start gap-2 text-sm text-foreground">
                  <CheckCircle2 className="w-4 h-4 text-scoring-excellent flex-shrink-0 mt-0.5" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Areas to Improve */}
        {improvements.length > 0 && (
          <div>
            <p className="text-xs font-medium text-scoring-average uppercase tracking-wide mb-2">
              💡 Room for Improvement
            </p>
            <ul className="space-y-2">
              {improvements.slice(0, 3).map((item, index) => (
                <li key={index} className="flex items-start gap-2 text-sm text-foreground">
                  <AlertCircle className="w-4 h-4 text-scoring-average flex-shrink-0 mt-0.5" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
};
