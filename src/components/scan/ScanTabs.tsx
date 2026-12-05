
import { useNavigate } from "react-router-dom";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ProductCategory } from "@/components/reports/types";
import { motion } from "framer-motion";

interface ScanTabsProps {
  selectedCategory: ProductCategory | null;
  onSelect: (category: ProductCategory) => void;
}

export const ScanTabs = ({ selectedCategory, onSelect }: ScanTabsProps) => {
  return (
    <motion.div
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      className="fixed top-16 left-0 right-0 z-30 bg-white/80 backdrop-blur-md border-b"
    >
      <div className="container mx-auto py-2 px-4 text-center">
        <Tabs 
          value={selectedCategory || "neutral"} 
          onValueChange={(value) => onSelect(value as ProductCategory)}
          className="w-full"
        >
          <TabsList className="w-full h-auto flex justify-start sm:justify-center gap-2 overflow-x-auto no-scrollbar p-1 [&>button]:shrink-0 [&>button]:rounded-full [&>button]:px-4 [&>button]:py-1.5">
            <TabsTrigger 
              value="cosmetic"
              className="text-sm px-2"
            >
              Cosmetic
            </TabsTrigger>
            <TabsTrigger 
              value="skin"
              className="text-sm px-2"
            >
              Skin
            </TabsTrigger>
            <TabsTrigger 
              value="hair"
              className="text-sm px-2"
            >
              Hair
            </TabsTrigger>
            <TabsTrigger 
              value="hair_product"
              className="text-sm px-2"
            >
              Hair Care
            </TabsTrigger>
            <TabsTrigger 
              value="medicine"
              className="text-sm px-2"
            >
              Medicine
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </div>
    </motion.div>
  );
};
