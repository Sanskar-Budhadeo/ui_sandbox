// Import HealthInsight from useCrossAnalysisInsights instead of CrossAnalysisItem from CrossAnalysisInsights
import { HealthInsight } from '@/hooks/useCrossAnalysisInsights';
import { ProductRecommendation } from '@/types/recommendation';
import { HealthMetric } from './HolisticHealthProfile';

// Get health metrics based on user's analyses
export const getHealthMetrics = (recentAnalyses: any): HealthMetric[] => {
  const hasAnyData = Object.values(recentAnalyses).some(array => 
    Array.isArray(array) && array.length > 0
  );
  
  if (!hasAnyData) {
    return []; // Return empty array when no data exists
  }

  // Calculate the real change if we have multiple data points
  const getSkinChange = () => {
    if (recentAnalyses.skin?.length >= 2) {
      const current = recentAnalyses.skin[0]?.overall_health_score || 0;
      const previous = recentAnalyses.skin[1]?.overall_health_score || 0;
      return current - previous;
    }
    return 0;
  };

  const getHairChange = () => {
    if (recentAnalyses.hair?.length >= 2) {
      const current = recentAnalyses.hair[0]?.overall_health_score || 0;
      const previous = recentAnalyses.hair[1]?.overall_health_score || 0;
      return current - previous;
    }
    return 0;
  };

  const getMedicineChange = () => {
    if (recentAnalyses.medicine?.length >= 2) {
      const current = recentAnalyses.medicine[0]?.safety_score || 0;
      const previous = recentAnalyses.medicine[1]?.safety_score || 0;
      return current - previous;
    }
    return 0;
  };

  const getCosmeticChange = () => {
    if (recentAnalyses.cosmetic?.length >= 2) {
      const current = recentAnalyses.cosmetic[0]?.skin_safety_index || 0;
      const previous = recentAnalyses.cosmetic[1]?.skin_safety_index || 0;
      return current - previous;
    }
    return 0;
  };

  // Only include metrics for categories that have actual data
  const metrics: HealthMetric[] = [];
  
  if (recentAnalyses.skin?.length > 0) {
    metrics.push({
      category: 'skin',
      label: 'Overall Skin Health',
      score: recentAnalyses.skin[0]?.overall_health_score || 0,
      recentChange: getSkinChange(),
    });
  }
  
  if (recentAnalyses.hair?.length > 0) {
    metrics.push({
      category: 'hair',
      label: 'Hair Vitality',
      score: recentAnalyses.hair[0]?.overall_health_score || 0,
      recentChange: getHairChange(),
    });
  }
  
  if (recentAnalyses.medicine?.length > 0) {
    metrics.push({
      category: 'medicine',
      label: 'Medicine Safety',
      score: recentAnalyses.medicine[0]?.safety_score || 0,
      recentChange: getMedicineChange(),
    });
  }
  
  if (recentAnalyses.cosmetic?.length > 0) {
    metrics.push({
      category: 'cosmetic',
      label: 'Product Compatibility',
      score: recentAnalyses.cosmetic[0]?.skin_safety_index || 0,
      recentChange: getCosmeticChange(),
    });
  }
  
  return metrics;
};

export interface Step {
  id: string;
  title: string;
  description: string;
  progress: number;
  action: string;
  actionLabel: string;
  completed: boolean;
  route: string;
}

// Get next steps based on analyses
export const getNextSteps = (recentAnalyses: any): Step[] => {
  // Calculate profile completion percentage based on available data
  const calculateProfileCompletion = () => {
    // If we have at least one analysis in each category, profile is considered more complete
    const analyses = [
      recentAnalyses.skin?.length || 0,
      recentAnalyses.hair?.length || 0,
      recentAnalyses.medicine?.length || 0,
      recentAnalyses.cosmetic?.length || 0
    ];
    
    // Basic completion: 30% + 15% for each analysis category with data
    const completionPercent = 30 + (analyses.filter(count => count > 0).length * 15);
    
    // Cap at 90% - user always has something to improve 
    return Math.min(completionPercent, 90);
  };

  const steps: Step[] = [
    {
      id: "profile",
      title: "Complete your profile",
      description: "Add medical history and preferences",
      progress: calculateProfileCompletion(),
      action: "/profile",
      actionLabel: "Update profile",
      completed: false,
      route: "/profile"
    }
  ];
  
  // Add conditional steps based on available analyses
  if (!recentAnalyses.skin || recentAnalyses.skin.length === 0) {
    steps.push({
      id: "skin",
      title: "Analyze your skin",
      description: "Get personalized skin care recommendations",
      progress: 0,
      action: "/scan?category=skin",
      actionLabel: "Scan skin",
      completed: false,
      route: "/scan?category=skin"
    });
  }
  
  if (!recentAnalyses.hair || recentAnalyses.hair.length === 0) {
    steps.push({
      id: "hair",
      title: "Analyze your hair",
      description: "Get personalized hair care recommendations",
      progress: 0,
      action: "/scan?category=hair",
      actionLabel: "Scan hair",
      completed: false,
      route: "/scan?category=hair"
    });
  }
  
  // Always encourage more products to be scanned but calculate progress based on existing data
  const productProgress = () => {
    const medicineCount = recentAnalyses.medicine?.length || 0;
    const cosmeticCount = recentAnalyses.cosmetic?.length || 0;
    const totalProducts = medicineCount + cosmeticCount;
    
    // Max at 5 products = 100%
    return Math.min(Math.round((totalProducts / 5) * 100), 100);
  };
  
  steps.push({
    id: "product",
    title: "Scan a product",
    description: "Add a medicine or cosmetic product to your library",
    progress: productProgress(),
    action: "/scan",
    actionLabel: "Scan product",
    completed: false,
    route: "/scan"
  });
  
  return steps.slice(0, 3); // Return only the top 3 steps
};

// Get timeline events based on activeTab - Enhance filtering and handling
export const getTimelineEvents = (activeTab: string, recentAnalyses: any) => {
  // Check if we have any real data
  const hasAnyData = Object.values(recentAnalyses).some(array => 
    Array.isArray(array) && array.length > 0
  );
  
  if (!hasAnyData) {
    return []; // Return empty array when no data exists
  }
  
  console.log(`Getting timeline events for tab: ${activeTab}`);
  console.log('Recent analyses data:', recentAnalyses);
  
  // Create real events based on actual data
  const events = [];
  
  // Helper function to format date in a more user-friendly way
  const formatDate = (dateString: string) => {
    if (!dateString) return "Unknown date";
    
    try {
      const date = new Date(dateString);
      return new Intl.DateTimeFormat('en-US', { 
        year: 'numeric', 
        month: 'short', 
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      }).format(date);
    } catch (error) {
      console.error("Error formatting date:", error);
      return "Invalid date";
    }
  };
  
  // Only add skin analysis events if they exist AND we're on the 'overview' or 'skin' tab
  if ((activeTab === 'overview' || activeTab === 'skin') && 
      recentAnalyses.skin && recentAnalyses.skin.length > 0) {
    recentAnalyses.skin.forEach((analysis: any, index: number) => {
      if (analysis) {
        const formattedDate = formatDate(analysis.created_at);
        events.push({
          id: analysis.id || `skin-${index}`,
          date: formattedDate,
          title: "Face Analysis",
          category: "skin",
          key_metrics: [
            { label: "Overall Health", value: `${analysis.overall_health_score || 0}%` },
            { label: "Hydration", value: `${analysis.hydration_level || 0}%` },
            { label: "Skin Type", value: analysis.skin_type || "Unknown" }
          ],
          link: `/skin-analysis/${analysis.id}`
        });
      }
    });
  }
  
  // Only add hair analysis events if they exist AND we're on the 'overview' or 'hair' tab
  if ((activeTab === 'overview' || activeTab === 'hair') && 
      recentAnalyses.hair && recentAnalyses.hair.length > 0) {
    recentAnalyses.hair.forEach((analysis: any, index: number) => {
      if (analysis) {
        const formattedDate = formatDate(analysis.created_at);
        events.push({
          id: analysis.id || `hair-${index}`,
          date: formattedDate,
          title: "Hair Analysis",
          category: "hair",
          key_metrics: [
            { label: "Health", value: `${analysis.overall_health_score || 0}%` },
            { label: "Type", value: analysis.hair_type || "Unknown" },
            { label: "Porosity", value: analysis.porosity || "Normal" }
          ],
          link: `/hair-analysis/${analysis.id}`
        });
      }
    });
  }
  
  // Only add medicine analysis events if they exist AND we're on the 'overview' or 'medicine' tab
  if ((activeTab === 'overview' || activeTab === 'medicine') && 
      recentAnalyses.medicine && recentAnalyses.medicine.length > 0) {
    recentAnalyses.medicine.forEach((analysis: any, index: number) => {
      if (analysis) {
        const report = analysis.reports?.[0];
        const formattedDate = formatDate(analysis.created_at);
        events.push({
          id: analysis.id || `medicine-${index}`,
          date: formattedDate,
          title: analysis.product_name || "Medicine Analysis",
          category: "medicine",
          key_metrics: [
            { label: "Safety", value: `${report?.safety_score || 0}%` },
            { label: "Authenticity", value: `${report?.authenticity_score || 0}%` },
            { label: "Usage", value: `${report?.usage_complexity_score || 0}%` }
          ],
          link: `/reports/${analysis.id}`,
          reportData: report
        });
      }
    });
  }
  
  // Only add cosmetic analysis events if they exist AND we're on the 'overview' or 'cosmetic' tab
  if ((activeTab === 'overview' || activeTab === 'cosmetic') && 
      recentAnalyses.cosmetic && recentAnalyses.cosmetic.length > 0) {
    console.log('Adding cosmetic events for tab:', activeTab);
    console.log('Cosmetic data:', recentAnalyses.cosmetic);
    
    recentAnalyses.cosmetic.forEach((analysis: any, index: number) => {
      if (analysis) {
        const report = analysis.reports?.[0];
        const formattedDate = formatDate(analysis.created_at);
        events.push({
          id: analysis.id || `cosmetic-${index}`,
          date: formattedDate,
          title: analysis.product_name || "Cosmetic Analysis",
          category: "cosmetic",
          key_metrics: [
            { label: "Safety", value: `${report?.safety_score || 0}%` },
            { label: "Authenticity", value: `${report?.authenticity_score || 0}%` },
            { label: "Usage", value: `${report?.usage_complexity_score || 0}%` }
          ],
          link: `/reports/${analysis.id}`,
          reportData: report
        });
      }
    });
  }
  
  console.log(`Generated ${events.length} timeline events for tab: ${activeTab}`);
  
  // Sort events by date (newest first)
  events.sort((a: any, b: any) => {
    try {
      return new Date(b.date).getTime() - new Date(a.date).getTime();
    } catch (error) {
      console.error("Error sorting dates:", error);
      return 0;
    }
  });
  
  return events;
};

// Create an empty state component helper
export interface EmptyState {
  title: string;
  description: string;
  ctaText: string;
  ctaLink: string;
  icon?: string;
}

// Get empty state messages for different sections - improve empty state messaging
export const getEmptyState = (section: string, category: string = 'neutral'): EmptyState => {
  // Get category-specific messaging
  const getCategorySpecificText = () => {
    switch(category) {
      case 'medicine':
        return {
          title: `No medicine analysis ${section === 'timeline' ? 'history' : 'data'} yet`,
          description: "Scan your medications to get detailed safety information and analysis",
          ctaText: "Scan medication",
          ctaLink: "/scan?category=medicine"
        };
      case 'cosmetic':
        return {
          title: `No ${section === 'all' ? 'cosmetic product data' : section === 'timeline' ? 'product history' : section === 'recommendations' ? 'product recommendations' : 'product insights'} yet`,
          description: section === 'recommendations' 
            ? "Complete more cosmetic analyses to receive product recommendations" 
            : "Scan your beauty and skincare products to check ingredient safety",
          ctaText: "Scan cosmetic product",
          ctaLink: "/scan?category=cosmetic"
        };
      case 'skin':
        return {
          title: `No face analysis ${section === 'timeline' ? 'history' : 'data'} yet`,
          description: "Complete a face analysis to get personalized facial skin care recommendations",
          ctaText: "Start face analysis",
          ctaLink: "/scan?category=skin"
        };
      case 'hair':
        return {
          title: `No hair analysis ${section === 'timeline' ? 'history' : 'data'} yet`,
          description: "Complete a hair analysis to get personalized hair care recommendations",
          ctaText: "Start hair analysis",
          ctaLink: "/scan?category=hair"
        };
      default:
        return null;
    }
  };

  // If we have category-specific message, use it
  const categoryMessage = getCategorySpecificText();
  if (categoryMessage) {
    return categoryMessage;
  }
  
  // Otherwise use general empty state messages
  switch (section) {
    case 'timeline':
      return {
        title: "No analysis history yet",
        description: "Complete your first analysis to start tracking your health journey",
        ctaText: "Start an analysis",
        ctaLink: "/scan"
      };
    case 'insights':
      return {
        title: "No insights available",
        description: "Complete multiple analyses to discover connections between different aspects of your health",
        ctaText: "Add more analyses",
        ctaLink: "/scan"
      };
    case 'recommendations':
      return {
        title: "No recommendations yet",
        description: "Complete more analyses to receive personalized product recommendations",
        ctaText: "Generate recommendations",
        ctaLink: "/scan"
      };
    case 'health-profile':
      return {
        title: "Complete your first analysis",
        description: "Your holistic health profile will be created once you complete your first analysis",
        ctaText: "Start analyzing",
        ctaLink: "/scan"
      };
    case 'analytics':
      return {
        title: "No analytics data yet",
        description: "Complete analyses to see your health metrics and trends over time",
        ctaText: "Start first analysis",
        ctaLink: "/scan"
      };
    default:
      return {
        title: "No data available",
        description: "Complete an analysis to see your results",
        ctaText: "Go to scan",
        ctaLink: "/scan"
      };
  }
};
