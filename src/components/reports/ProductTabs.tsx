import React, { useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { MedicineAnalysis, CosmeticAnalysis } from "./types";
import { MedicineOverviewTabContent } from "./medicine/MedicineOverviewTabContent";
import { MedicineIngredientsTabContent } from "./medicine/MedicineIngredientsTabContent";
import { WarningsTabContent } from "./medicine/WarningsTabContent";
import { CosmeticTabContent } from "./CosmeticTabContent";

interface ProductTabsProps {
  report: any;
  productName: string;
  imageUrl?: string | null;
}

type MedicineReport = {
  category: 'medicine';
  analysis: MedicineAnalysis;
  scans?: {
    product_name?: string;
    image_url?: string | null;
  };
};

type CosmeticReport = {
  category: 'cosmetic';
  analysis: CosmeticAnalysis;
  scans?: {
    product_name?: string;
    image_url?: string | null;
  };
};

const isMedicineReport = (report: any): report is MedicineReport => {
  return report.category === 'medicine' && report.analysis;
};

// Helper function to normalize product attributes
const normalizeProductAttributes = (productAttributes: any) => {
  if (!productAttributes) {
    return { positive: [], negative: [] };
  }

  const normalizeArray = (arr: any[]): Array<{ code: string; label: string; color?: string }> => {
    if (!arr || !Array.isArray(arr)) return [];
    
    return arr.map((item, index) => {
      if (typeof item === 'string') {
        return {
          code: `attr-${index}`,
          label: item,
          color: undefined
        };
      }
      return item;
    });
  };

  return {
    positive: normalizeArray(productAttributes.positive || []),
    negative: normalizeArray(productAttributes.negative || [])
  };
};

export const ProductTabs = ({ report, productName, imageUrl }: ProductTabsProps) => {
  const [activeTab, setActiveTab] = useState("overview");

  if (report.category === 'medicine' && isMedicineReport(report)) {
    const analysis = report.analysis as MedicineAnalysis;
    const normalizedAttributes = normalizeProductAttributes(analysis.product_attributes);
    
    return (
      <div className="h-full flex flex-col">
        <div className="flex-1 overflow-y-auto pb-32 safe-area-pb">
          <div className="px-1 mt-6 space-y-8">
            <div>
              <h2 className="text-lg font-bold px-3 mb-4">Overview</h2>
              <MedicineOverviewTabContent
                analysis={{
                  dosage_form: analysis.dosage_form || "",
                  route_of_administration: analysis.route_of_administration || "",
                  expiry_date: analysis.expiry_date || null,
                  food_restrictions: analysis.food_restrictions || [],
                  product_attributes: normalizedAttributes
                }}
              />
            </div>

            <div className="pt-6 border-t">
              <h2 className="text-lg font-bold px-3 mb-4">Ingredients</h2>
              <MedicineIngredientsTabContent
                ingredients={analysis.ingredients || []}
                reportId={analysis.id || ""}
              />
            </div>

            <div className="pt-6 border-t">
              <h2 className="text-lg font-bold px-3 mb-4">Warnings</h2>
              <WarningsTabContent
                warnings={analysis.warnings || []}
                drugInteractions={analysis.drug_interactions || []}
                usageGuidelines={analysis.usage_guidelines}
                storageRequirements={analysis.storage_requirements}
                medicineName={productName}
                dosageForm={analysis.dosage_form}
                routeOfAdministration={analysis.route_of_administration}
                expiryDate={analysis.expiry_date}
                foodRestrictions={analysis.food_restrictions || []}
              />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (report.category === 'cosmetic') {
    const analysis = report.analysis as CosmeticAnalysis;

    return (
      <div className="h-full flex flex-col">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full flex flex-col h-full">
          <TabsList className="grid w-full grid-cols-1 flex-shrink-0">
            <TabsTrigger value="overview">Overview</TabsTrigger>
          </TabsList>

          <div className="flex-1 overflow-hidden">
            <TabsContent value="overview" className="h-full overflow-y-auto pb-32 safe-area-pb data-[state=active]:block">
              <div className="space-y-6 mt-6 px-1">
                <CosmeticTabContent
                  skin_safety_index={analysis.skin_safety_index || 0}
                  comedogenic_rating={analysis.comedogenic_rating || 0}
                  environmental_impact_score={analysis.environmental_impact_score || 0}
                  shelf_life_stability={analysis.shelf_life_stability || 0}
                  skin_type_compatibility={analysis.skin_type_compatibility || {
                    dry: false,
                    oily: false,
                    sensitive: false,
                    combination: false
                  }}
                />
              </div>
            </TabsContent>
          </div>
        </Tabs>
      </div>
    );
  }

  return (
    <div>
      <p>Unsupported report category: {report.category}</p>
    </div>
  );
};
