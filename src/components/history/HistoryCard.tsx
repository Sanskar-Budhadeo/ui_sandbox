
import { useState, useEffect } from 'react';
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useNavigate } from "react-router-dom";
import { format } from "date-fns";
import { Heart, Droplet, FlaskConical, Sparkles, Calendar, FileSymlink, CheckCircle, Image, Scissors } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ProductCategory } from '@/components/reports/types';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/components/ui/use-toast';
import { motion } from 'framer-motion';

interface Scan {
  id: string;
  product_name: string;
  product_category: ProductCategory;
  image_url: string | null;
  created_at: string;
  user_id: string;
}

interface Report {
  id: string;
  safety_score: number | null;
  authenticity_score: number | null;
  usage_complexity_score: number | null;
}

interface HistoryCardProps {
  scan: Scan;
  report?: Report;
  isActive?: boolean;
  viewMode: "grid" | "list";
}

// Helper function to format date
const formatDate = (dateString: string) => {
  try {
    return format(new Date(dateString), "MMM d, yyyy");
  } catch (e) {
    return dateString;
  }
};

export const HistoryCard = ({ scan, report, isActive, viewMode }: HistoryCardProps) => {
  const navigate = useNavigate();
  const [scanImageUrl, setScanImageUrl] = useState<string | null>(scan.image_url);
  const [isHovered, setIsHovered] = useState(false);
  
  // Determine if this is a hair or skin analysis
  const isAnalysis = scan.product_category === 'hair' || scan.product_category === 'skin';
  
  // Format product name properly, ensuring Hair and Skin Analysis entries show correctly
  const productName = isAnalysis 
    ? `${scan.product_category.charAt(0).toUpperCase() + scan.product_category.slice(1)} Analysis (${formatDate(scan.created_at)})`
    : scan.product_name;

  useEffect(() => {
    // If this is a hair or skin analysis and we don't have an image URL, try to fetch it
    if (isAnalysis && !scanImageUrl) {
      // Try to find a related scan in the analysis_scans table
      const fetchScanImage = async () => {
        try {
          const { data, error } = await supabase
            .from('analysis_scans')
            .select('scan_id')
            .eq('analysis_id', scan.id)
            .eq('analysis_type', scan.product_category)
            .maybeSingle();
          
          if (data?.scan_id) {
            // Now get the image URL from the scans table
            const { data: scanData, error: scanError } = await supabase
              .from('scans')
              .select('image_url')
              .eq('id', data.scan_id)
              .maybeSingle();
              
            if (scanData?.image_url) {
              setScanImageUrl(scanData.image_url);
            }
          }
        } catch (err) {
          console.error('Error fetching related scan image:', err);
        }
      };
      
      fetchScanImage();
    }
  }, [scan.id, scan.product_category, scanImageUrl, isAnalysis]);

  const getScore = () => {
    if (report?.safety_score !== null && report?.safety_score !== undefined) {
      return report.safety_score;
    } else if (scan.product_category === 'hair' || scan.product_category === 'skin') {
      // For analysis items that might not have a standard report
      return 75; // Default score
    }
    return 0;
  };

  const getCategoryIcon = () => {
    switch (scan.product_category) {
      case 'medicine':
        return <FlaskConical className="h-5 w-5 text-medicine-primary" />;
      case 'cosmetic':
        return <Sparkles className="h-5 w-5 text-cosmetic-primary" />;
      case 'skin':
        return <Droplet className="h-5 w-5 text-skin-primary" />;
      case 'hair':
        return <Scissors className="h-5 w-5 text-hair-primary" />;
      default:
        return <Heart className="h-5 w-5" />;
    }
  };

  const getCategoryClass = () => {
    switch (scan.product_category) {
      case 'medicine':
        return "bg-medicine-light border-medicine-primary/30 medicine-glow";
      case 'cosmetic':
        return "bg-cosmetic-light border-cosmetic-primary/30 cosmetic-glow";
      case 'skin':
        return "bg-skin-light border-skin-primary/30 skin-glow";
      case 'hair':
        return "bg-hair-light border-hair-primary/30 hair-glow";
      default:
        return "bg-neutral-light border-neutral-dark";
    }
  };

  const getScoreColor = (score: number) => {
    if (score >= 80) return "bg-emerald-500";
    if (score >= 60) return "bg-yellow-500";
    if (score >= 40) return "bg-orange-500";
    return "bg-red-500";
  };

  // Get the matching animation class for this card type
  const getAnimationClass = () => {
    switch (scan.product_category) {
      case 'medicine':
        return isHovered ? "animate-medicine" : "";
      case 'cosmetic':
        return isHovered ? "animate-cosmetic" : "";
      case 'skin':
        return isHovered ? "animate-skin" : "";
      case 'hair':
        return isHovered ? "animate-hair" : "";
      default:
        return "";
    }
  };

  // Updated getViewRoute function to ensure consistent and correct routing
  const getViewRoute = () => {
    console.log("Getting route for:", scan.product_category, "scan ID:", scan.id, "report ID:", report?.id);
    
    // For hair analysis
    if (scan.product_category === 'hair') {
      return `/hair-analysis/${scan.id}`;
    } 
    // For skin analysis - ALWAYS use the analysis ID (scan.id) for skin analysis
    else if (scan.product_category === 'skin') {
      // This is the key fix - always use scan.id for skin analysis as it is the analysis ID in this context
      return `/skin-analysis/${scan.id}`;
    } 
    // For medicine and cosmetic products
    else {
      // Prioritize report ID if available, otherwise use scan ID
      const reportId = report?.id || scan.id;
      console.log("Using report ID for product:", reportId);
      return `/reports/${reportId}`;
    }
  };

  const handleViewClick = () => {
    try {
      const route = getViewRoute();
      console.log('Navigating to:', route, 'for item:', scan);
      
      // Add additional debug info
      if (scan.product_category === 'skin') {
        console.log('Skin analysis navigation details:', {
          analysisId: scan.id,
          reportId: report?.id,
          routeUsed: route
        });
      }
      
      navigate(route);
    } catch (error) {
      console.error('Navigation error:', error);
      toast({
        title: "Navigation Error",
        description: "There was an error opening this item. Please try again.",
        variant: "destructive",
      });
    }
  };

  const cardProps = {
    className: `history-glass-card hover-card-effect overflow-hidden transition-all ${getCategoryClass()} ${getAnimationClass()}`,
    onMouseEnter: () => setIsHovered(true),
    onMouseLeave: () => setIsHovered(false),
    onClick: handleViewClick
  };

  if (viewMode === "grid") {
    return (
      <Card {...cardProps}>
        <div className="h-40 bg-gray-100 flex items-center justify-center overflow-hidden relative">
          {scanImageUrl ? (
            <img 
              src={scanImageUrl} 
              alt={productName} 
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="flex flex-col items-center justify-center text-gray-400 h-full w-full bg-gray-50">
              <Image className="h-10 w-10 mb-2 opacity-50" />
              <span className="text-xs">No image</span>
            </div>
          )}
          {isActive && (
            <div className="absolute top-2 right-2">
              <Badge variant="outline" className="bg-white/80 text-green-600 border-green-600">
                <CheckCircle className="h-3 w-3 mr-1" /> Active
              </Badge>
            </div>
          )}
          <div className="absolute bottom-0 left-0 right-0 h-12 bg-gradient-to-t from-black/70 to-transparent" />
          
          {/* Category badge on top left */}
          <div className="absolute top-2 left-2">
            <Badge className={`uppercase text-[10px] ${
              scan.product_category === 'medicine' ? 'bg-medicine-primary' : 
              scan.product_category === 'cosmetic' ? 'bg-cosmetic-primary' : 
              scan.product_category === 'skin' ? 'bg-skin-primary' : 
              'bg-hair-primary'
            }`}>
              {getCategoryIcon()}
              <span className="ml-1">{scan.product_category}</span>
            </Badge>
          </div>
        </div>
        <CardContent className="p-4">
          <div className="mb-2">
            <h3 className="font-medium text-sm truncate w-full">{productName}</h3>
          </div>
          
          <div className="flex items-center text-xs text-gray-500 mb-3">
            <Calendar className="h-3 w-3 mr-1" />
            <span>{formatDate(scan.created_at)}</span>
          </div>

          <div className="mt-2">
            <div className="flex justify-between items-center mb-1">
              <span className="text-xs font-medium">Health Score</span>
              <span className="text-xs font-semibold">{getScore()}%</span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-2.5">
              <div 
                className={`${getScoreColor(getScore())} h-2.5 rounded-full transition-all duration-500`} 
                style={{ width: `${getScore()}%` }}
              />
            </div>
          </div>
        </CardContent>
        <CardFooter className="p-3 pt-0">
          <Button 
            variant="outline" 
            className="w-full text-xs hover:bg-gray-50" 
            onClick={(e) => {
              e.stopPropagation(); // Prevent card click
              handleViewClick();
            }}
          >
            <FileSymlink className="h-3 w-3 mr-1" />
            View Details
          </Button>
        </CardFooter>
      </Card>
    );
  } else {
    // List view
    return (
      <Card {...cardProps}>
        <div className="flex">
          <div className="w-24 h-24 bg-gray-100 flex items-center justify-center overflow-hidden relative flex-shrink-0">
            {scanImageUrl ? (
              <img 
                src={scanImageUrl} 
                alt={productName} 
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="flex flex-col items-center justify-center text-gray-400 h-full w-full bg-gray-50">
                <Image className="h-8 w-8 opacity-50" />
              </div>
            )}
            
            {/* Category badge on image */}
            <div className="absolute bottom-1 left-1">
              <div className={`w-6 h-6 rounded-full flex items-center justify-center ${
                scan.product_category === 'medicine' ? 'bg-medicine-primary' : 
                scan.product_category === 'cosmetic' ? 'bg-cosmetic-primary' : 
                scan.product_category === 'skin' ? 'bg-skin-primary' : 
                'bg-hair-primary'
              }`}>
                {getCategoryIcon()}
              </div>
            </div>
          </div>
          <div className="flex-1 p-3">
            <div className="flex justify-between items-center mb-1">
              <div className="flex items-center gap-2">
                <h3 className="font-medium text-sm">{productName}</h3>
                {isActive && (
                  <Badge variant="outline" className="bg-white/80 text-green-600 border-green-600 text-[10px] h-5">
                    <CheckCircle className="h-2 w-2 mr-1" /> Active
                  </Badge>
                )}
              </div>
              <div className="text-xs text-gray-500">
                <Calendar className="h-3 w-3 mr-1 inline-block" />
                <span>{formatDate(scan.created_at)}</span>
              </div>
            </div>

            <div className="flex justify-between items-center mt-2">
              <div className="w-2/3 pr-2">
                <div className="flex justify-between items-center mb-1">
                  <span className="text-xs font-medium">Health Score</span>
                  <span className="text-xs font-semibold">{getScore()}%</span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-2.5">
                  <div 
                    className={`${getScoreColor(getScore())} h-2.5 rounded-full transition-all duration-500`} 
                    style={{ width: `${getScore()}%` }}
                  />
                </div>
              </div>
              <Button 
                variant="outline" 
                size="sm" 
                className="text-xs hover:bg-gray-50" 
                onClick={(e) => {
                  e.stopPropagation(); // Prevent card click
                  handleViewClick();
                }}
              >
                <FileSymlink className="h-3 w-3 mr-1" />
                View Details
              </Button>
            </div>
          </div>
        </div>
      </Card>
    );
  }
};
