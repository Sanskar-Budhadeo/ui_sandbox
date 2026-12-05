import React from "react";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { ProductCategory } from "./types";
interface BackButtonProps {
  category?: ProductCategory;
  label?: string;
  className?: string;
}
export const BackButton: React.FC<BackButtonProps> = ({
  category = "neutral",
  label = "Back to Reports",
  className = ""
}) => {
  const navigate = useNavigate();
  const handleBack = () => {
    navigate('/reports');
  };
  const getCategoryClasses = () => {
    const baseClasses = "bg-neutral-100 hover:bg-neutral-200 border-neutral-200 text-neutral-700 dark:bg-neutral-800 dark:hover:bg-neutral-700 dark:border-neutral-700 dark:text-neutral-200";
    switch (category) {
      case "medicine":
      case "cosmetic":
      case "skin":
      case "hair":
      default:
        return baseClasses;
    }
  };
  return <motion.div initial={{
    opacity: 0,
    x: -20
  }} animate={{
    opacity: 1,
    x: 0
  }} transition={{
    duration: 0.3
  }}>
      
    </motion.div>;
};