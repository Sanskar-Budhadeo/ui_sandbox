
import React from 'react';
import { IngredientExplanation } from '@/types/hair-analysis';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion"

interface IngredientExplanationsProps {
  explanations?: IngredientExplanation[];
}

const SectionTitle: React.FC<{ children: React.ReactNode }> = ({ children }) => (
    <h2 className="text-2xl font-bold text-gray-800 border-b pb-4 mb-6">{children}</h2>
);

export const IngredientExplanations: React.FC<IngredientExplanationsProps> = ({ explanations }) => {
  if (!explanations || explanations.length === 0) {
    return null;
  }

  return (
    <section className="break-inside-avoid">
        <SectionTitle>Key Ingredient Deep Dive</SectionTitle>
        <Accordion type="single" collapsible className="w-full">
            {explanations.map((item, index) => (
                <AccordionItem value={`item-${index}`} key={index} className="border-b border-gray-200">
                    <AccordionTrigger className="text-left hover:no-underline py-4">
                        <span className="font-semibold text-gray-800 text-base">{item.ingredient}</span>
                    </AccordionTrigger>
                    <AccordionContent className="space-y-2 pt-0 pb-4 px-2">
                        <p className="text-sm text-gray-600"><strong className="font-medium text-gray-700">Function:</strong> {item.function}</p>
                        <p className="text-sm text-gray-600"><strong className="font-medium text-gray-700">Benefit for your hair:</strong> {item.benefit}</p>
                    </AccordionContent>
                </AccordionItem>
            ))}
        </Accordion>
    </section>
  );
};
