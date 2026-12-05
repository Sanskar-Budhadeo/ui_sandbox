import React from 'react';
import { Check } from 'lucide-react';

interface Props {
  label: string;
}

export const EmptyBadge: React.FC<Props> = ({ label }) => (
  <span className="text-xs text-muted-foreground inline-flex items-center gap-1">
    <Check className="h-3 w-3 text-scoring-excellent" />
    {label}
  </span>
);
