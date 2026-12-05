
import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

interface BodyRegionSelectorProps {
  selectedRegion: string | null;
  onRegionSelect: (region: string) => void;
  className?: string;
}

const BODY_REGIONS = [
  { id: 'face', name: 'Face', description: 'Comprehensive face analysis' },
  { id: 'neck', name: 'Neck', description: 'Neck area assessment' },
  { id: 'chest', name: 'Chest', description: 'Chest region evaluation' },
  { id: 'back', name: 'Back', description: 'Back area examination' },
  { id: 'arm', name: 'Arms', description: 'Upper/lower arm analysis' },
  { id: 'leg', name: 'Legs', description: 'Thigh/calf assessment' },
  { id: 'hand', name: 'Hands', description: 'Hand and finger analysis' },
  { id: 'foot', name: 'Feet', description: 'Foot and toe examination' },
  { id: 'groin', name: 'Groin', description: 'Groin area assessment' },
  { id: 'scalp', name: 'Scalp', description: 'Scalp condition analysis' }
];

export const BodyRegionSelector = ({ 
  selectedRegion, 
  onRegionSelect, 
  className = '' 
}: BodyRegionSelectorProps) => {
  return (
    <Card className={`w-full max-w-4xl mx-auto ${className}`}>
      <CardHeader>
        <CardTitle className="text-xl font-semibold text-gray-900">
          Select Body Region for Analysis
        </CardTitle>
        <p className="text-gray-600">
          Choose the specific body area you want to analyze for targeted dermatological assessment
        </p>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
          {BODY_REGIONS.map((region) => (
            <Button
              key={region.id}
              variant={selectedRegion === region.id ? "default" : "outline"}
              onClick={() => onRegionSelect(region.id)}
              className={`h-auto p-4 flex flex-col items-center space-y-2 relative ${
                selectedRegion === region.id 
                  ? 'bg-blue-600 text-white border-blue-600' 
                  : 'hover:bg-blue-50 hover:border-blue-300'
              }`}
            >
              {selectedRegion === region.id && (
                <Badge className="absolute -top-2 -right-2 bg-green-500">
                  ✓
                </Badge>
              )}
              <div className="text-center">
                <div className="font-medium text-sm">{region.name}</div>
                <div className="text-xs opacity-75 mt-1">{region.description}</div>
              </div>
            </Button>
          ))}
        </div>
        
        {selectedRegion && (
          <div className="mt-4 p-3 bg-blue-50 rounded-lg">
            <p className="text-sm text-blue-800">
              <strong>Selected:</strong> {BODY_REGIONS.find(r => r.id === selectedRegion)?.name}
            </p>
            <p className="text-xs text-blue-600 mt-1">
              Position the selected body area clearly in the camera frame for accurate analysis
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
};
