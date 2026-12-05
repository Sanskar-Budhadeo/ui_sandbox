
import { CheckCircle2, XCircle, Award, Shield, Leaf } from "lucide-react";
import { ProductBadge } from "./ProductBadge";

interface ProductAttributesProps {
  positiveAttributes: Array<{
    code: string;
    label: string;
    color: string;
  }>;
  negativeAttributes: Array<{
    code: string;
    label: string;
  }>;
}

export const ProductAttributes = ({ 
  positiveAttributes, 
  negativeAttributes 
}: ProductAttributesProps) => {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-8">
      <div className="bg-gradient-to-br from-green-50 to-emerald-50 p-4 md:p-6 rounded-lg">
        <h2 className="text-lg md:text-xl font-semibold mb-4 flex items-center text-green-800">
          <Award className="w-5 h-5 md:w-6 md:h-6 mr-2 text-green-500" />
          Features
        </h2>
        <div className="grid gap-3 md:gap-4">
          {positiveAttributes.map((attr, index) => (
            <ProductBadge
              key={index}
              code={attr.code}
              label={attr.label}
              color={attr.color}
              icon={index === 0 ? Shield : index === 1 ? Leaf : CheckCircle2}
            />
          ))}
        </div>
      </div>

      {negativeAttributes.length > 0 && (
        <div className="bg-gradient-to-br from-red-50 to-orange-50 p-4 md:p-6 rounded-lg">
          <h2 className="text-lg md:text-xl font-semibold mb-4 flex items-center text-red-800">
            <XCircle className="w-5 h-5 md:w-6 md:h-6 mr-2 text-red-500" />
            Cautions
          </h2>
          <div className="grid gap-3 md:gap-4">
            {negativeAttributes.map((attr, index) => (
              <ProductBadge
                key={index}
                code={attr.code}
                label={attr.label}
                color="text-red-400"
                isNegative
                icon={XCircle}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
