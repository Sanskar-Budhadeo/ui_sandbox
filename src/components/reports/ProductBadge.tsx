import { LucideIcon } from "lucide-react";

interface ProductBadgeProps {
  code: string;
  label: string;
  color: string;
  isNegative?: boolean;
  icon: LucideIcon;
}

export const ProductBadge = ({ code, label, color, isNegative = false, icon: Icon }: ProductBadgeProps) => {
  return (
    <div className="flex items-center space-x-3 mb-4">
      <div 
        className={`
          relative w-12 h-12 rounded-full flex items-center justify-center
          ${isNegative ? 'border-2 border-red-400 text-red-400' : color}
        `}
      >
        <Icon className="w-6 h-6" />
        {!isNegative && (
          <div 
            className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-green-500 border-2 border-white"
          />
        )}
      </div>
      <span className="text-gray-700 font-medium">{label}</span>
    </div>
  );
};