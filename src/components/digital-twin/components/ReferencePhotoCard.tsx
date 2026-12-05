import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Camera, ImageIcon } from 'lucide-react';

interface ReferencePhotoCardProps {
  textureUrl: string;
  landmarkData: Record<string, any> | null;
  sourceImageUrls: string[];
}

export const ReferencePhotoCard: React.FC<ReferencePhotoCardProps> = ({
  textureUrl, landmarkData, sourceImageUrls,
}) => {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm flex items-center gap-2">
          <Camera className="h-4 w-4" />
          Reference Photo
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="flex gap-3 items-start">
          <img
            src={textureUrl}
            alt="Digital Twin reference"
            className="w-32 h-32 rounded-lg object-cover border border-border"
          />
          <div className="text-xs text-muted-foreground space-y-1">
            <p>Source image used to create this Digital Twin model.</p>
            {landmarkData && Object.keys(landmarkData).length > 0 && (
              <p>{Object.keys(landmarkData).length} zones detected</p>
            )}
            {sourceImageUrls.length > 1 && (
              <p>{sourceImageUrls.length} angles captured</p>
            )}
          </div>
        </div>
        {sourceImageUrls.length > 1 && (
          <div className="flex gap-2 mt-3 overflow-x-auto pb-1">
            {sourceImageUrls.map((url, i) => (
              <img
                key={i}
                src={url}
                alt={`Angle ${i + 1}`}
                className="w-16 h-16 rounded object-cover border border-border shrink-0"
              />
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
};

interface PatientImagesCardProps {
  imageUrls: string[];
}

export const PatientImagesCard: React.FC<PatientImagesCardProps> = ({ imageUrls }) => {
  if (imageUrls.length === 0) return null;
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm flex items-center gap-2">
          <ImageIcon className="h-4 w-4" />
          Patient Images ({imageUrls.length})
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="flex gap-2 overflow-x-auto pb-2">
          {imageUrls.slice(0, 8).map((url, i) => (
            <img
              key={i}
              src={url}
              alt={`Patient scan ${i + 1}`}
              className="w-20 h-20 rounded-lg object-cover border border-border shrink-0"
            />
          ))}
        </div>
      </CardContent>
    </Card>
  );
};
