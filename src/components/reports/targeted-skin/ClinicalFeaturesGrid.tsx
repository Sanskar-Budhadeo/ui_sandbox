import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Microscope, MapPin, FileText } from 'lucide-react';
import { cn } from '@/lib/utils';

interface ClinicalFeaturesGridProps {
  morphology?: {
    primary_lesion_type?: string;
    secondary_features?: string[];
    color_description?: string;
  };
  distribution?: {
    pattern?: string;
    location_specifics?: string[];
  };
  descriptiveFeatures?: {
    texture?: string;
    borders?: string;
    symmetry?: string;
  };
  className?: string;
}

export const ClinicalFeaturesGrid: React.FC<ClinicalFeaturesGridProps> = ({
  morphology,
  distribution,
  descriptiveFeatures,
  className,
}) => {
  const hasData = morphology || distribution || descriptiveFeatures;

  if (!hasData) return null;

  return (
    <div className={cn('grid md:grid-cols-3 gap-4', className)}>
      {/* Morphology */}
      {morphology && (
        <Card className="shadow-sm">
          <CardHeader className="pb-3 bg-muted/30">
            <CardTitle className="text-base flex items-center gap-2 text-foreground">
              <Microscope className="h-4 w-4 text-category-skin" />
              Morphology
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-4 space-y-3">
            {morphology.primary_lesion_type && (
              <div>
                <p className="text-xs text-muted-foreground mb-1">Primary Lesion</p>
                <p className="text-sm font-semibold text-foreground">{morphology.primary_lesion_type}</p>
              </div>
            )}
            {morphology.color_description && (
              <div>
                <p className="text-xs text-muted-foreground mb-1">Color</p>
                <p className="text-sm text-foreground">{morphology.color_description}</p>
              </div>
            )}
            {morphology.secondary_features && morphology.secondary_features.length > 0 && (
              <div>
                <p className="text-xs text-muted-foreground mb-1">Secondary Features</p>
                <ul className="text-sm text-foreground space-y-1">
                  {morphology.secondary_features.slice(0, 3).map((feature, idx) => (
                    <li key={idx} className="text-xs">• {feature}</li>
                  ))}
                </ul>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Distribution */}
      {distribution && (
        <Card className="shadow-sm">
          <CardHeader className="pb-3 bg-muted/30">
            <CardTitle className="text-base flex items-center gap-2 text-foreground">
              <MapPin className="h-4 w-4 text-category-skin" />
              Distribution
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-4 space-y-3">
            {distribution.pattern && (
              <div>
                <p className="text-xs text-muted-foreground mb-1">Pattern</p>
                <p className="text-sm font-semibold text-foreground">{distribution.pattern}</p>
              </div>
            )}
            {distribution.location_specifics && distribution.location_specifics.length > 0 && (
              <div>
                <p className="text-xs text-muted-foreground mb-1">Locations</p>
                <ul className="text-sm text-foreground space-y-1">
                  {distribution.location_specifics.slice(0, 4).map((location, idx) => (
                    <li key={idx} className="text-xs">• {location}</li>
                  ))}
                </ul>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Descriptive Features */}
      {descriptiveFeatures && (
        <Card className="shadow-sm">
          <CardHeader className="pb-3 bg-muted/30">
            <CardTitle className="text-base flex items-center gap-2 text-foreground">
              <FileText className="h-4 w-4 text-category-skin" />
              Characteristics
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-4 space-y-3">
            {descriptiveFeatures.texture && (
              <div>
                <p className="text-xs text-muted-foreground mb-1">Texture</p>
                <p className="text-sm font-semibold text-foreground">{descriptiveFeatures.texture}</p>
              </div>
            )}
            {descriptiveFeatures.borders && (
              <div>
                <p className="text-xs text-muted-foreground mb-1">Borders</p>
                <p className="text-sm text-foreground">{descriptiveFeatures.borders}</p>
              </div>
            )}
            {descriptiveFeatures.symmetry && (
              <div>
                <p className="text-xs text-muted-foreground mb-1">Symmetry</p>
                <p className="text-sm text-foreground">{descriptiveFeatures.symmetry}</p>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
};
