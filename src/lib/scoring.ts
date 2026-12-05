
export type ScoreLevel = 'excellent' | 'good' | 'average' | 'poor' | 'critical' | 'neutral';

export interface ScoreTheme {
  level: ScoreLevel;
  color: string;
  bgColor: string;
  textColor: string;
  label: string;
  icon: string;
  description: string;
  actionMessage: string;
}

export type CategoryType = 'medicine' | 'cosmetic' | 'skin' | 'hair' | 'general';

export interface CategoryRangeDefinition {
  category: CategoryType;
  metricType: string;
  ranges: {
    excellent: { min: number; max: number; label: string; description: string; actionMessage: string; };
    good: { min: number; max: number; label: string; description: string; actionMessage: string; };
    average: { min: number; max: number; label: string; description: string; actionMessage: string; };
    poor: { min: number; max: number; label: string; description: string; actionMessage: string; };
    critical: { min: number; max: number; label: string; description: string; actionMessage: string; };
  };
}

/**
 * Get score level based on percentage
 */
export const getScoreLevel = (score: number): ScoreLevel => {
  if (score >= 85) return 'excellent';
  if (score >= 70) return 'good';
  if (score >= 50) return 'average';
  if (score >= 30) return 'poor';
  if (score > 0) return 'critical';
  return 'neutral';
};

/**
 * Get detailed score theme with enhanced information
 */
export const getScoreTheme = (score: number, category: CategoryType = 'general', metricType: string = 'general'): ScoreTheme => {
  const level = getScoreLevel(score);
  
  const baseThemes: Record<ScoreLevel, ScoreTheme> = {
    excellent: {
      level: 'excellent',
      color: 'hsl(142, 71%, 45%)',
      bgColor: 'hsl(142, 71%, 45%, 0.1)',
      textColor: 'text-scoring-excellent',
      label: 'Excellent',
      icon: '✓',
      description: 'Outstanding results - optimal range',
      actionMessage: 'Maintain current practices'
    },
    good: {
      level: 'good',
      color: 'hsl(84, 81%, 44%)',
      bgColor: 'hsl(84, 81%, 44%, 0.1)',
      textColor: 'text-scoring-good',
      label: 'Good',
      icon: '✓',
      description: 'Good results - above average',
      actionMessage: 'Continue with minor adjustments'
    },
    average: {
      level: 'average',
      color: 'hsl(45, 93%, 47%)',
      bgColor: 'hsl(45, 93%, 47%, 0.1)',
      textColor: 'text-scoring-average',
      label: 'Average',
      icon: '⚠',
      description: 'Moderate results - room for improvement',
      actionMessage: 'Consider optimization strategies'
    },
    poor: {
      level: 'poor',
      color: 'hsl(0, 84%, 60%)',
      bgColor: 'hsl(0, 84%, 60%, 0.1)',
      textColor: 'text-scoring-poor',
      label: 'Poor',
      icon: '⚠',
      description: 'Below average - needs attention',
      actionMessage: 'Requires improvement measures'
    },
    critical: {
      level: 'critical',
      color: 'hsl(0, 74%, 42%)',
      bgColor: 'hsl(0, 74%, 42%, 0.1)',
      textColor: 'text-scoring-critical',
      label: 'Critical',
      icon: '❌',
      description: 'Concerning results - immediate action needed',
      actionMessage: 'Seek professional guidance'
    },
    neutral: {
      level: 'neutral',
      color: 'hsl(220, 9%, 46%)',
      bgColor: 'hsl(220, 9%, 46%, 0.1)',
      textColor: 'text-scoring-neutral',
      label: 'N/A',
      icon: '—',
      description: 'No score available',
      actionMessage: 'More data needed'
    }
  };
  
  // Get category-specific customizations
  const categoryRanges = getCategoryRangeDefinition(category, metricType);
  const baseTheme = baseThemes[level];
  
  if (categoryRanges && categoryRanges.ranges[level]) {
    const categoryRange = categoryRanges.ranges[level];
    return {
      ...baseTheme,
      label: categoryRange.label,
      description: categoryRange.description,
      actionMessage: categoryRange.actionMessage
    };
  }
  
  return baseTheme;
};

/**
 * Get category-specific range definitions
 */
export const getCategoryRangeDefinition = (category: CategoryType, metricType: string): CategoryRangeDefinition | null => {
  const definitions: CategoryRangeDefinition[] = [
    // Medicine Category Definitions
    {
      category: 'medicine',
      metricType: 'safety',
      ranges: {
        excellent: { min: 85, max: 100, label: 'Safe for Use', description: 'Excellent safety profile for general use', actionMessage: 'Safe to use as directed' },
        good: { min: 70, max: 84, label: 'Generally Safe', description: 'Good safety profile with minor monitoring', actionMessage: 'Monitor for any reactions' },
        average: { min: 50, max: 69, label: 'Use with Caution', description: 'Moderate safety - requires careful monitoring', actionMessage: 'Follow instructions carefully' },
        poor: { min: 30, max: 49, label: 'High Risk', description: 'Poor safety profile - medical supervision advised', actionMessage: 'Consult healthcare provider' },
        critical: { min: 0, max: 29, label: 'Dangerous', description: 'Critical safety concerns - avoid use', actionMessage: 'Do not use - seek medical advice' }
      }
    },
    {
      category: 'medicine',
      metricType: 'authenticity',
      ranges: {
        excellent: { min: 85, max: 100, label: 'Verified Genuine', description: 'Authenticity confirmed - genuine product', actionMessage: 'Product is authentic' },
        good: { min: 70, max: 84, label: 'Likely Authentic', description: 'High probability of authenticity', actionMessage: 'Verify with manufacturer if needed' },
        average: { min: 50, max: 69, label: 'Verification Needed', description: 'Moderate authenticity concerns', actionMessage: 'Additional verification recommended' },
        poor: { min: 30, max: 49, label: 'Questionable', description: 'Significant authenticity concerns', actionMessage: 'Verify authenticity before use' },
        critical: { min: 0, max: 29, label: 'Counterfeit Risk', description: 'High risk of counterfeit product', actionMessage: 'Do not use - verify with manufacturer' }
      }
    },
    // Cosmetic Category Definitions
    {
      category: 'cosmetic',
      metricType: 'skin_safety',
      ranges: {
        excellent: { min: 85, max: 100, label: 'Safe for All Skin', description: 'Excellent compatibility with all skin types', actionMessage: 'Safe for daily use' },
        good: { min: 70, max: 84, label: 'Generally Safe', description: 'Good compatibility with most skin types', actionMessage: 'Patch test recommended' },
        average: { min: 50, max: 69, label: 'Moderate Safety', description: 'May cause reactions in sensitive skin', actionMessage: 'Test on small area first' },
        poor: { min: 30, max: 49, label: 'Sensitive Skin Risk', description: 'High risk for sensitive skin types', actionMessage: 'Avoid if you have sensitive skin' },
        critical: { min: 0, max: 29, label: 'High Irritation Risk', description: 'Very high risk of skin irritation', actionMessage: 'Not recommended for use' }
      }
    },
    {
      category: 'cosmetic',
      metricType: 'comedogenic',
      ranges: {
        excellent: { min: 0, max: 1, label: "Won't Clog Pores", description: 'Very unlikely to block pores', actionMessage: 'Safe for all skin types' },
        good: { min: 2, max: 2, label: 'Low Clog Risk', description: 'Low chance of clogging pores', actionMessage: 'Generally safe for most skin types' },
        average: { min: 3, max: 3, label: 'May Clog Pores', description: 'Moderate risk of pore clogging', actionMessage: 'Caution for oily/acne-prone skin' },
        poor: { min: 4, max: 4, label: 'High Clog Risk', description: 'High chance of blocking pores', actionMessage: 'Avoid if acne-prone' },
        critical: { min: 5, max: 5, label: 'Very High Risk', description: 'Very likely to cause breakouts', actionMessage: 'Not recommended for acne-prone skin' }
      }
    },
    // Hair Category Definitions
    {
      category: 'hair',
      metricType: 'health',
      ranges: {
        excellent: { min: 85, max: 100, label: 'Excellent Health', description: 'Outstanding hair condition', actionMessage: 'Maintain current care routine' },
        good: { min: 70, max: 84, label: 'Good Condition', description: 'Good overall hair health', actionMessage: 'Continue with minor improvements' },
        average: { min: 50, max: 69, label: 'Needs Attention', description: 'Moderate hair health issues', actionMessage: 'Consider targeted treatments' },
        poor: { min: 30, max: 49, label: 'Poor Condition', description: 'Significant hair health concerns', actionMessage: 'Intensive care routine needed' },
        critical: { min: 0, max: 29, label: 'Critical Damage', description: 'Severe hair damage requiring intervention', actionMessage: 'Seek professional hair care advice' }
      }
    },
    {
      category: 'hair',
      metricType: 'hydration',
      ranges: {
        excellent: { min: 85, max: 100, label: 'Well Hydrated', description: 'Optimal moisture levels', actionMessage: 'Maintain current hydration routine' },
        good: { min: 70, max: 84, label: 'Adequately Hydrated', description: 'Good moisture balance', actionMessage: 'Continue hydrating treatments' },
        average: { min: 50, max: 69, label: 'Moderately Dry', description: 'Some hydration needed', actionMessage: 'Increase moisturizing treatments' },
        poor: { min: 30, max: 49, label: 'Dehydrated', description: 'Significant moisture loss', actionMessage: 'Focus on deep hydration' },
        critical: { min: 0, max: 29, label: 'Severely Dry', description: 'Critical hydration needed', actionMessage: 'Intensive moisture therapy required' }
      }
    },
    // Skin Category Definitions
    {
      category: 'skin',
      metricType: 'health',
      ranges: {
        excellent: { min: 85, max: 100, label: 'Excellent Health', description: 'Outstanding skin condition', actionMessage: 'Maintain current skincare routine' },
        good: { min: 70, max: 84, label: 'Good Condition', description: 'Good overall skin health', actionMessage: 'Continue with current care' },
        average: { min: 50, max: 69, label: 'Needs Improvement', description: 'Moderate skin concerns', actionMessage: 'Consider targeted treatments' },
        poor: { min: 30, max: 49, label: 'Poor Condition', description: 'Significant skin issues', actionMessage: 'Comprehensive care routine needed' },
        critical: { min: 0, max: 29, label: 'Critical Issues', description: 'Severe skin concerns requiring attention', actionMessage: 'Consult dermatologist' }
      }
    },
    {
      category: 'skin',
      metricType: 'hydration',
      ranges: {
        excellent: { min: 85, max: 100, label: 'Well Hydrated', description: 'Optimal moisture levels in skin', actionMessage: 'Maintain hydration routine' },
        good: { min: 70, max: 84, label: 'Good Moisture', description: 'Adequate skin hydration', actionMessage: 'Continue current moisturizing' },
        average: { min: 50, max: 69, label: 'Slightly Dry', description: 'Moderate dehydration', actionMessage: 'Increase moisturizing frequency' },
        poor: { min: 30, max: 49, label: 'Dehydrated', description: 'Significant moisture loss', actionMessage: 'Use intensive moisturizers' },
        critical: { min: 0, max: 29, label: 'Severely Dry', description: 'Critical dehydration requiring immediate care', actionMessage: 'Seek professional skincare advice' }
      }
    }
  ];
  
  return definitions.find(def => def.category === category && def.metricType === metricType) || null;
};

/**
 * Get category theme colors
 */
export const getCategoryTheme = (category: 'medicine' | 'cosmetic' | 'skin' | 'hair') => {
  const themes = {
    medicine: {
      primary: 'text-category-medicine',
      bg: 'bg-category-medicine-light',
      accent: 'hsl(271, 81%, 67%)'
    },
    cosmetic: {
      primary: 'text-category-cosmetic',
      bg: 'bg-category-cosmetic-light',
      accent: 'hsl(217, 91%, 60%)'
    },
    skin: {
      primary: 'text-category-skin',
      bg: 'bg-category-skin-light',
      accent: 'hsl(142, 71%, 45%)'
    },
    hair: {
      primary: 'text-category-hair',
      bg: 'bg-category-hair-light',
      accent: 'hsl(45, 93%, 47%)'
    }
  };
  
  return themes[category];
};
