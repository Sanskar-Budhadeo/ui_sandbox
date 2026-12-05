import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { MapPin, TrendingUp, Eye } from 'lucide-react';
import { cn } from '@/lib/utils';
import { RegionalImageModal } from './RegionalImageModal';

interface RegionalAnalysisRegion {
  overall_score?: number | { health_score?: number } | any;
  key_findings?: string[];
  treatment_focus?: string;
}

interface CompactRegionalGridProps {
  regions: Array<{
    key: string;
    label: string;
    region: RegionalAnalysisRegion;
    image?: string;
  }>;
}

// Normalize score from various formats to 0-10 scale
const normalizeScore = (value: any): number | null => {
  if (typeof value === 'number') {
    return Math.max(0, Math.min(10, value));
  }
  if (value?.health_score !== undefined) {
    const score = typeof value.health_score === 'number' ? value.health_score : parseFloat(value.health_score);
    if (!isNaN(score)) {
      // If score is 0-100, convert to 0-10
      return score > 10 ? Math.max(0, Math.min(10, score / 10)) : Math.max(0, Math.min(10, score));
    }
  }
  if (typeof value === 'string') {
    const parsed = parseFloat(value);
    if (!isNaN(parsed)) {
      return parsed > 10 ? Math.max(0, Math.min(10, parsed / 10)) : Math.max(0, Math.min(10, parsed));
    }
  }
  return null;
};

// Fixed: Using semantic tokens for consistent color coding
const getScoreColor = (score: number | null) => {
  if (score === null) return 'text-muted-foreground bg-muted/50 border-border';
  if (score >= 8.5) return 'text-scoring-excellent bg-scoring-excellent/10 border-scoring-excellent';
  if (score >= 7) return 'text-scoring-good bg-scoring-good/10 border-scoring-good';
  if (score >= 5) return 'text-scoring-average bg-scoring-average/10 border-scoring-average';
  if (score >= 3) return 'text-scoring-poor bg-scoring-poor/10 border-scoring-poor';
  return 'text-scoring-critical bg-scoring-critical/10 border-scoring-critical';
};

const regionPosition: Record<string, string> = {
  forehead: 'object-[50%_10%] scale-[1.85] origin-top',
  periocular: 'object-[50%_24%] scale-[1.85] origin-[50%_24%]',
  nose: 'object-[50%_42%] scale-[1.85] origin-[50%_42%]',
  right_cheek: 'object-[28%_44%] scale-[1.7] origin-[28%_44%]',
  left_cheek: 'object-[72%_44%] scale-[1.7] origin-[72%_44%]',
  chin: 'object-[50%_62%] scale-[1.7] origin-[50%_62%]',
};

export const CompactRegionalGrid: React.FC<CompactRegionalGridProps> = ({ regions }) => {
  const [selectedRegionIndex, setSelectedRegionIndex] = useState<number | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Filter regions that have images
  const regionsWithImages = regions.filter(r => r.image);

  const handleImageClick = (index: number) => {
    // Find the index in the filtered array
    const regionWithImageIndex = regionsWithImages.findIndex(
      r => r.key === regions[index].key
    );
    if (regionWithImageIndex !== -1) {
      setSelectedRegionIndex(regionWithImageIndex);
      setIsModalOpen(true);
    }
  };

  const handleNavigate = (direction: 'prev' | 'next') => {
    if (selectedRegionIndex === null) return;
    
    if (direction === 'prev' && selectedRegionIndex > 0) {
      setSelectedRegionIndex(selectedRegionIndex - 1);
    } else if (direction === 'next' && selectedRegionIndex < regionsWithImages.length - 1) {
      setSelectedRegionIndex(selectedRegionIndex + 1);
    }
  };

  const currentRegion = selectedRegionIndex !== null 
    ? {
        key: regionsWithImages[selectedRegionIndex].key,
        label: regionsWithImages[selectedRegionIndex].label,
        image: regionsWithImages[selectedRegionIndex].image || '',
        treatmentFocus: regionsWithImages[selectedRegionIndex].region.treatment_focus,
        keyFindings: regionsWithImages[selectedRegionIndex].region.key_findings,
        score: normalizeScore(regionsWithImages[selectedRegionIndex].region.overall_score),
      }
    : null;

  return (
    <>
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
      {regions.map(({ key, label, region, image }, idx) => {
        const scoreNormalized = normalizeScore(region?.overall_score);

        return (
          <motion.div
            key={key}
            className="bg-white rounded-lg border border-gray-200 overflow-hidden hover:shadow-md transition-shadow print:shadow-none print:border-gray-300"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: idx * 0.05 }}
          >
            {image && (
              <div 
                className="relative h-24 bg-gray-100 cursor-pointer group overflow-hidden"
                onClick={() => handleImageClick(idx)}
              >
                <img src={image} alt={label} className={cn('w-full h-full object-cover', regionPosition[key])} />
                <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent" />
                
                {/* Hover overlay with zoom icon */}
                <div className="absolute inset-0 bg-black/0 group-hover:bg-black/40 transition-all flex items-center justify-center">
                  <div className="opacity-0 group-hover:opacity-100 transition-opacity bg-white/90 rounded-full p-2">
                    <Eye className="w-4 h-4 text-gray-900" />
                  </div>
                </div>
                
                <div className="absolute bottom-2 left-2 flex items-center gap-1">
                  <MapPin className="w-3 h-3 text-white" />
                  <span className="text-xs font-bold text-white">{label}</span>
                </div>
              </div>
            )}

            <div className="p-3">
              <div className={cn(
                'inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-bold mb-2 border',
                getScoreColor(scoreNormalized),
                'print:bg-gray-100 print:text-gray-900 print:border-gray-300'
              )}>
                <TrendingUp className="w-3 h-3" />
                {scoreNormalized !== null ? `${scoreNormalized.toFixed(1)}/10` : 'N/A'}
              </div>

              <p className="text-xs text-gray-600 line-clamp-2 mb-2 print:text-gray-700">
                {region?.key_findings?.[0] || region?.treatment_focus}
              </p>

              <div className="text-xs font-medium text-gray-500 print:text-gray-600">
                Focus: <span className="text-gray-700">{region?.treatment_focus?.substring(0, 30) || 'Not recorded'}</span>
              </div>
            </div>
          </motion.div>
        );
      })}
      </div>

      <RegionalImageModal
        open={isModalOpen}
        onOpenChange={setIsModalOpen}
        currentRegion={currentRegion}
        regions={regionsWithImages}
        onNavigate={handleNavigate}
      />
    </>
  );
};
