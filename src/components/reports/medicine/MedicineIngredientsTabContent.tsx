
import React from "react";
import { IngredientsAndInfo } from "../IngredientsAndInfo";

interface MedicineIngredientsTabContentProps {
  ingredients: string[];
  reportId: string;
}

export const MedicineIngredientsTabContent: React.FC<MedicineIngredientsTabContentProps> = ({
  ingredients,
  reportId,
}) => {
  return (
    <div className="space-y-6">
      <IngredientsAndInfo 
        ingredients={ingredients} 
        reportId={reportId}
        category="medicine"
      />
    </div>
  );
};
