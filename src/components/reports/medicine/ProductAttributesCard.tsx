
import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CheckCircle, AlertTriangle } from "lucide-react";

interface ProductAttribute {
  code: string;
  label: string;
  color?: string;
}

interface ProductAttributesCardProps {
  productAttributes: {
    positive?: ProductAttribute[] | string[];
    negative?: ProductAttribute[] | string[];
  } | null;
}

export const ProductAttributesCard: React.FC<ProductAttributesCardProps> = ({ 
  productAttributes 
}) => {
  // Safely extract and normalize attributes
  const normalizeAttributes = (attrs: ProductAttribute[] | string[] | undefined): ProductAttribute[] => {
    if (!attrs || !Array.isArray(attrs)) return [];
    
    return attrs.map((attr, index) => {
      if (typeof attr === 'string') {
        return {
          code: `attr-${index}`,
          label: attr,
          color: "bg-green-400 text-white"
        };
      }
      
      if (typeof attr === 'object' && attr !== null && 'label' in attr) {
        return {
          code: attr.code || `attr-${index}`,
          label: attr.label || "Unknown",
          color: attr.color || "bg-green-400 text-white"
        };
      }
      
      return {
        code: `attr-${index}`,
        label: "Unknown Attribute",
        color: "bg-gray-400 text-white"
      };
    });
  };

  const positiveAttributes = normalizeAttributes(productAttributes?.positive);
  const negativeAttributes = normalizeAttributes(productAttributes?.negative);

  return (
    <Card className="border-none shadow-xl bg-gradient-to-br from-white to-medicine-light/20">
      <CardHeader className="pb-4">
        <CardTitle className="text-xl font-bold text-medicine-dark flex items-center gap-2">
          <CheckCircle className="h-5 w-5 text-medicine-primary" />
          Product Attributes
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Positive Attributes */}
        <div>
          <h4 className="font-semibold text-green-700 mb-3 flex items-center gap-2">
            <CheckCircle className="h-4 w-4" />
            Positive Features
          </h4>
          <div className="flex flex-wrap gap-2">
            {positiveAttributes.length > 0 ? (
              positiveAttributes.map((attr) => (
                <Badge
                  key={attr.code}
                  className={`${attr.color || "bg-green-500 text-white"} hover:opacity-80 transition-opacity`}
                >
                  {attr.label}
                </Badge>
              ))
            ) : (
              <Badge className="bg-green-500 text-white">
                Clinically Tested
              </Badge>
            )}
          </div>
        </div>

        {/* Negative Attributes */}
        <div>
          <h4 className="font-semibold text-red-700 mb-3 flex items-center gap-2">
            <AlertTriangle className="h-4 w-4" />
            Cautions & Warnings
          </h4>
          <div className="flex flex-wrap gap-2">
            {negativeAttributes.length > 0 ? (
              negativeAttributes.map((attr) => (
                <Badge
                  key={attr.code}
                  variant="destructive"
                  className="bg-red-100 text-red-800 border border-red-200 hover:bg-red-200 transition-colors"
                >
                  {attr.label}
                </Badge>
              ))
            ) : (
              <Badge variant="outline" className="text-gray-600">
                No specific warnings identified
              </Badge>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
};
