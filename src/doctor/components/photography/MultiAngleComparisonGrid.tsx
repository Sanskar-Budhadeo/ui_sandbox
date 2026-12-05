import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { BeforeAfterSlider } from '@/components/digital-twin/BeforeAfterSlider';
import { Calendar, ImageOff } from 'lucide-react';
import { format } from 'date-fns';

interface SessionData {
  id: string;
  created_at: string;
  session_type: string;
  images: Record<string, string | undefined>;
}

interface MultiAngleComparisonGridProps {
  baselineSession: SessionData;
  followUpSession: SessionData;
  className?: string;
}

const ZONE_LABELS: Record<string, string> = {
  primary: 'Primary',
  forehead: 'Forehead',
  left_cheek: 'Left Cheek',
  right_cheek: 'Right Cheek',
  chin: 'Chin',
  nose: 'Nose',
  frontal: 'Frontal',
  crown: 'Crown',
  left_side: 'Left Side',
  right_side: 'Right Side',
  back: 'Back',
  macro: 'Macro / Close-up',
};

export const MultiAngleComparisonGrid: React.FC<MultiAngleComparisonGridProps> = ({
  baselineSession,
  followUpSession,
  className,
}) => {
  // Collect all unique zone keys
  const allKeys = new Set<string>();
  Object.keys(baselineSession.images).forEach(k => {
    if (baselineSession.images[k]) allKeys.add(k);
  });
  Object.keys(followUpSession.images).forEach(k => {
    if (followUpSession.images[k]) allKeys.add(k);
  });

  const pairs = Array.from(allKeys).map(key => ({
    key,
    label: ZONE_LABELS[key] || key.replace(/_/g, ' '),
    before: baselineSession.images[key],
    after: followUpSession.images[key],
  }));

  const matchedPairs = pairs.filter(p => p.before && p.after);
  const unmatchedBefore = pairs.filter(p => p.before && !p.after);
  const unmatchedAfter = pairs.filter(p => !p.before && p.after);

  return (
    <div className={className}>
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <Badge variant="outline" className="gap-1">
            <Calendar className="h-3 w-3" />
            {format(new Date(baselineSession.created_at), 'MMM d, yyyy')}
          </Badge>
          <span className="text-muted-foreground text-sm">vs</span>
          <Badge className="gap-1">
            <Calendar className="h-3 w-3" />
            {format(new Date(followUpSession.created_at), 'MMM d, yyyy')}
          </Badge>
        </div>
        <Badge variant="secondary">
          {matchedPairs.length} matched angle{matchedPairs.length !== 1 ? 's' : ''}
        </Badge>
      </div>

      {/* Matched pairs with slider */}
      {matchedPairs.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
          {matchedPairs.map(p => (
            <Card key={p.key}>
              <CardHeader className="py-3 px-4">
                <CardTitle className="text-sm capitalize">{p.label}</CardTitle>
              </CardHeader>
              <CardContent className="px-4 pb-4">
                <BeforeAfterSlider
                  beforeUrl={p.before!}
                  afterUrl={p.after!}
                  className="rounded-md"
                />
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Unmatched images */}
      {(unmatchedBefore.length > 0 || unmatchedAfter.length > 0) && (
        <div className="space-y-3">
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
            No matching angle for comparison
          </p>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {[...unmatchedBefore, ...unmatchedAfter].map(p => (
              <div key={p.key} className="relative">
                <img
                  src={(p.before || p.after)!}
                  alt={p.label}
                  className="w-full aspect-square object-cover rounded-lg border border-border"
                />
                <div className="absolute top-1 right-1">
                  <Badge variant="secondary" className="text-[10px] gap-1">
                    <ImageOff className="h-3 w-3" />
                    {p.before ? 'Baseline only' : 'Follow-up only'}
                  </Badge>
                </div>
                <p className="text-xs text-center text-muted-foreground mt-1 capitalize">{p.label}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {matchedPairs.length === 0 && (
        <div className="text-center py-8 text-muted-foreground">
          <ImageOff className="h-8 w-8 mx-auto mb-2 opacity-50" />
          <p className="text-sm">No matching angles found between these sessions</p>
        </div>
      )}
    </div>
  );
};
