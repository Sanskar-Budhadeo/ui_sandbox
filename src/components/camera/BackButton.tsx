
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { motion } from "framer-motion";
import { ProductCategory } from "@/components/reports/types";

interface BackButtonProps {
  onClick: () => void;
  category?: ProductCategory;
}

export const BackButton = ({ onClick, category = "neutral" }: BackButtonProps) => {
  const getButtonClasses = () => {
    const baseClasses = "rounded-full border shadow-md transition-all";
    const neutralClasses = "bg-slate-900 text-white hover:bg-slate-800 border-slate-700/60 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200";

    switch (category) {
      case "medicine":
      case "cosmetic":
      case "skin":
      case "hair":
      default:
        return `${baseClasses} ${neutralClasses}`;
    }
  };

  return (
    <motion.div
      whileHover={{ scale: 1.05 }}
      whileTap={{ scale: 0.95 }}
      initial={{ opacity: 0, x: -10 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.3 }}
    >
      <Button aria-label="Go back"
        variant="outline"
        size="icon"
        className={getButtonClasses()}
        onClick={onClick}
      >
        <ArrowLeft className="w-5 h-5 text-white dark:text-slate-900" strokeWidth={2.5} />
      </Button>
    </motion.div>
  );
};
