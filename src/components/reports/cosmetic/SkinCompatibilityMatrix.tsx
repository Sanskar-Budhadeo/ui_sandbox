
import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { 
  User, 
  Droplets, 
  Zap, 
  Layers,
  ChevronRight,
  CheckCircle,
  XCircle,
  Info
} from "lucide-react";
import { SkinTypeCompatibility } from "@/integrations/supabase/types/json-types";

interface SkinCompatibilityMatrixProps {
  compatibility: SkinTypeCompatibility;
}

export const SkinCompatibilityMatrix: React.FC<SkinCompatibilityMatrixProps> = ({
  compatibility
}) => {
  const [selectedSkinType, setSelectedSkinType] = useState<string | null>(null);

  const skinTypes = [
    {
      key: 'dry',
      label: 'Dry Skin',
      icon: Droplets,
      description: 'Lacks moisture and natural oils',
      characteristics: ['Tight feeling', 'Flaky patches', 'Fine lines'],
      suitable: compatibility.dry,
      color: 'blue'
    },
    {
      key: 'oily',
      label: 'Oily Skin',
      icon: Zap,
      description: 'Produces excess sebum',
      characteristics: ['Shiny appearance', 'Large pores', 'Acne-prone'],
      suitable: compatibility.oily,
      color: 'yellow'
    },
    {
      key: 'sensitive',
      label: 'Sensitive Skin',
      icon: User,
      description: 'Reacts easily to products',
      characteristics: ['Redness', 'Irritation', 'Burning sensation'],
      suitable: compatibility.sensitive,
      color: 'red'
    },
    {
      key: 'combination',
      label: 'Combination Skin',
      icon: Layers,
      description: 'Mix of oily and dry areas',
      characteristics: ['T-zone oiliness', 'Dry cheeks', 'Variable texture'],
      suitable: compatibility.combination,
      color: 'purple'
    }
  ];

  return (
    <Card className="border-none shadow-xl bg-gradient-to-br from-white to-cosmetic-light/20">
      <CardHeader className="bg-gradient-to-r from-cosmetic-primary/10 via-blue-50 to-cosmetic-primary/5 p-3 sm:p-4">
        <CardTitle className="flex items-center gap-2 sm:gap-3 text-base sm:text-lg">
          <User className="h-5 w-5 sm:h-6 sm:w-6 text-cosmetic-primary" />
          <span className="font-bold">Skin Type Compatibility</span>
        </CardTitle>
      </CardHeader>
      <CardContent className="p-3 sm:p-4 md:p-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2 sm:gap-3 md:gap-4 mb-3 sm:mb-4 md:mb-6">
          {skinTypes.map((skinType) => {
            const Icon = skinType.icon;
            const isSelected = selectedSkinType === skinType.key;
            
            return (
              <motion.div
                key={skinType.key}
                layoutId={skinType.key}
                className={`p-2 sm:p-3 md:p-4 rounded-lg sm:rounded-xl border-2 cursor-pointer transition-all duration-300 ${
                  isSelected 
                    ? 'border-cosmetic-primary bg-cosmetic-light/30 shadow-lg' 
                    : 'border-gray-200 bg-gray-50/50 hover:border-cosmetic-primary/50 hover:bg-cosmetic-light/10'
                }`}
                onClick={() => setSelectedSkinType(isSelected ? null : skinType.key)}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
              >
                <div className="flex items-center justify-between mb-2 sm:mb-3">
                  <div className="flex items-center gap-2 sm:gap-3 flex-1 min-w-0">
                    <div className={`p-1.5 sm:p-2 bg-${skinType.color}-100 rounded-lg flex-shrink-0`}>
                      <Icon className={`h-4 w-4 sm:h-5 sm:w-5 text-${skinType.color}-600`} />
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-semibold text-sm sm:text-base text-gray-900 truncate">{skinType.label}</h3>
                      <p className="text-[10px] sm:text-xs text-gray-600 truncate">{skinType.description}</p>
                    </div>
                  </div>
                  
                  <div className="flex items-center gap-1 sm:gap-2 flex-shrink-0">
                    {skinType.suitable ? (
                      <div className="flex items-center gap-0.5 sm:gap-1">
                        <CheckCircle className="h-4 w-4 sm:h-5 sm:w-5 text-emerald-500" />
                        <Badge className="hidden sm:inline-flex bg-emerald-100 text-emerald-700 text-xs">
                          Suitable
                        </Badge>
                      </div>
                    ) : (
                      <div className="flex items-center gap-0.5 sm:gap-1">
                        <XCircle className="h-4 w-4 sm:h-5 sm:w-5 text-red-500" />
                        <Badge className="hidden sm:inline-flex bg-red-100 text-red-700 text-xs">
                          Not Suitable
                        </Badge>
                      </div>
                    )}
                    <ChevronRight className={`h-3 w-3 sm:h-4 sm:w-4 text-gray-400 transition-transform ${isSelected ? 'rotate-90' : ''}`} />
                  </div>
                </div>
                
                <AnimatePresence>
                  {isSelected && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.3 }}
                      className="border-t border-gray-200 pt-3 mt-3"
                    >
                      <h4 className="font-medium text-xs sm:text-sm text-gray-800 mb-1.5 sm:mb-2 flex items-center gap-1.5 sm:gap-2">
                        <Info className="h-3 w-3 sm:h-4 sm:w-4" />
                        Characteristics:
                      </h4>
                      <div className="flex flex-wrap gap-1.5 sm:gap-2">
                        {skinType.characteristics.map((char, index) => (
                          <Badge key={index} variant="outline" className="text-[10px] sm:text-xs">
                            {char}
                          </Badge>
                        ))}
                      </div>
                      
                      <div className="mt-2 sm:mt-3 p-2 sm:p-3 bg-white/60 rounded-lg">
                        <p className="text-xs sm:text-sm text-gray-700">
                          {skinType.suitable 
                            ? `This product is formulated to work well with ${skinType.label.toLowerCase()}. It contains ingredients that are compatible with your skin type's specific needs.`
                            : `This product may not be ideal for ${skinType.label.toLowerCase()}. Consider consulting with a dermatologist or looking for products specifically formulated for your skin type.`
                          }
                        </p>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            );
          })}
        </div>
        
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-2 sm:p-3 md:p-4">
          <div className="flex items-start gap-2 sm:gap-3">
            <Info className="h-4 w-4 sm:h-5 sm:w-5 text-blue-600 mt-0.5 flex-shrink-0" />
            <div>
              <h4 className="font-medium text-xs sm:text-sm text-blue-900 mb-0.5 sm:mb-1">Skin Type Guide</h4>
              <p className="text-[10px] sm:text-xs md:text-sm text-blue-800">
                Click on any skin type above to learn more about its characteristics and why this product may or may not be suitable for that skin type.
              </p>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};
