import React from 'react';
import { User, Palette } from 'lucide-react';
import { cn } from '@/lib/utils';

interface SkinTypeClassificationBadgeProps {
  skinTypeClassification?: {
    fitzpatrick_type?: { type: string; assessment: string; confidence?: string };
    skin_character?: { type: string; assessment: string; confidence?: string };
  };
}

export const SkinTypeClassificationBadge: React.FC<SkinTypeClassificationBadgeProps> = ({
  skinTypeClassification
}) => {
  if (!skinTypeClassification) return null;

  const { fitzpatrick_type, skin_character } = skinTypeClassification;
  if (!fitzpatrick_type && !skin_character) return null;

  return (
    <div className="flex flex-wrap gap-2 items-center">
      {fitzpatrick_type && (
        <div className="bg-primary/10 border border-primary/30 rounded-lg px-3 py-2 print:bg-gray-100 print:border-gray-300">
          <div className="flex items-center gap-2 mb-1">
            <User className="w-4 h-4 text-primary print:text-gray-700" />
            <span className="text-xs font-bold text-gray-900">Fitzpatrick Type</span>
          </div>
          <div className="text-sm font-black text-primary print:text-gray-900">{fitzpatrick_type.type}</div>
          <div className="text-xs text-gray-600 print:text-gray-700">{fitzpatrick_type.assessment}</div>
        </div>
      )}
      
      {skin_character && (
        <div className="bg-accent/10 border border-accent/30 rounded-lg px-3 py-2 print:bg-gray-100 print:border-gray-300">
          <div className="flex items-center gap-2 mb-1">
            <Palette className="w-4 h-4 text-accent print:text-gray-700" />
            <span className="text-xs font-bold text-gray-900">Skin Character</span>
          </div>
          <div className="text-sm font-black text-accent print:text-gray-900">{skin_character.type}</div>
          <div className="text-xs text-gray-600 print:text-gray-700">{skin_character.assessment}</div>
        </div>
      )}
    </div>
  );
};
