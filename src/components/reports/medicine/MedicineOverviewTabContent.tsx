
import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Pill, Calendar, Route, AlertTriangle } from "lucide-react";

interface MedicineAnalysis {
  dosage_form: string;
  route_of_administration: string;
  expiry_date: string | null;
  food_restrictions: string[];
  product_attributes: {
    positive: Array<{ code: string; label: string; color?: string }>;
    negative: Array<{ code: string; label: string }>;
  };
}

interface MedicineOverviewTabContentProps {
  analysis: MedicineAnalysis;
}

export const MedicineOverviewTabContent: React.FC<MedicineOverviewTabContentProps> = ({
  analysis,
}) => {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
        {/* Dosage Form */}
        <Card className="bg-medicine-light border border-medicine-dark/10">
          <CardHeader className="pb-3">
            <CardTitle className="text-lg flex items-center gap-2">
              <Pill className="h-5 w-5 text-medicine-primary" />
              Dosage Form
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xl font-semibold text-gray-800">{analysis.dosage_form}</p>
          </CardContent>
        </Card>

        {/* Route of Administration */}
        <Card className="bg-medicine-light border border-medicine-dark/10">
          <CardHeader className="pb-3">
            <CardTitle className="text-lg flex items-center gap-2">
              <Route className="h-5 w-5 text-medicine-primary" />
              Administration
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xl font-semibold text-gray-800">{analysis.route_of_administration}</p>
          </CardContent>
        </Card>

        {/* Expiry Date */}
        <Card className="bg-medicine-light border border-medicine-dark/10">
          <CardHeader className="pb-3">
            <CardTitle className="text-lg flex items-center gap-2">
              <Calendar className="h-5 w-5 text-medicine-primary" />
              Expiry Date
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xl font-semibold text-gray-800">
              {analysis.expiry_date || "Not specified"}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Food Restrictions */}
      {analysis.food_restrictions && analysis.food_restrictions.length > 0 && (
        <Card className="bg-medicine-light border border-medicine-dark/10">
          <CardHeader>
            <CardTitle className="text-xl flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-amber-600" />
              Food Restrictions
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-3">
              {analysis.food_restrictions.map((restriction, index) => (
                <li key={index} className="flex items-start gap-3">
                  <span className="w-2 h-2 bg-amber-600 rounded-full mt-2 flex-shrink-0" />
                  <span className="text-gray-700 leading-relaxed">{restriction}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      {/* Product Attributes */}
      {(analysis.product_attributes.positive.length > 0 || analysis.product_attributes.negative.length > 0) && (
        <Card className="bg-medicine-light border border-medicine-dark/10">
          <CardHeader>
            <CardTitle className="text-xl">Product Attributes</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-6">
              {analysis.product_attributes.positive.length > 0 && (
                <div>
                  <h4 className="font-semibold text-green-700 mb-3">Positive Attributes</h4>
                  <div className="flex flex-wrap gap-2">
                    {analysis.product_attributes.positive.map((attr, index) => (
                      <Badge key={index} className="bg-green-100 text-green-800 border-green-300">
                        {attr.label}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}
              
              {analysis.product_attributes.negative.length > 0 && (
                <div>
                  <h4 className="font-semibold text-red-700 mb-3">Cautions</h4>
                  <div className="flex flex-wrap gap-2">
                    {analysis.product_attributes.negative.map((attr, index) => (
                      <Badge key={index} className="bg-red-100 text-red-800 border-red-300">
                        {attr.label}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};
