import React, { ReactNode } from "react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { HelpCircle } from "lucide-react";

interface MedicalTooltipProps {
  term: string;
  definition: string;
  children?: ReactNode;
  className?: string;
}

const medicalDefinitions: Record<string, string> = {
  "safety score": "A measure of how safe this medicine is for most people when used as directed. Higher scores indicate fewer known risks and side effects.",
  "authenticity score": "How likely this medicine is to be genuine rather than counterfeit. Based on packaging quality, security features, and labeling accuracy.",
  "usage complexity": "How difficult this medicine is to take correctly. Includes factors like timing, special instructions, and potential for errors.",
  "risk factor": "The potential for side effects, interactions, or complications. Lower scores indicate fewer risks for most people.",
  "dosage form": "The physical form of the medicine - tablet, capsule, liquid, etc. This affects how the medicine is absorbed and used by your body.",
  "bioavailability": "How much of the medicine actually gets into your bloodstream to have an effect. Some forms are absorbed better than others.",
  "contraindication": "A condition or factor that makes it unsafe to use this medicine. Always check with your doctor about contraindications.",
  "drug interaction": "When one medicine affects how another medicine works. Can make medicines less effective or cause dangerous side effects.",
  "generic": "A medicine that contains the same active ingredient as a brand-name drug but is usually much cheaper. Just as effective as the original.",
  "active ingredient": "The chemical in the medicine that actually treats your condition. Everything else is inactive ingredients that help deliver the medicine.",
  "half-life": "How long it takes for half of the medicine to leave your body. Affects how often you need to take doses.",
  "metabolism": "How your body breaks down and processes the medicine. Can be affected by age, liver health, and other medicines.",
  "absorption": "How the medicine gets from where you take it (mouth, skin, etc.) into your bloodstream where it can work.",
  "excretion": "How your body gets rid of the medicine, usually through urine or feces. Important for determining safe dosing intervals."
};

export const MedicalTooltip: React.FC<MedicalTooltipProps> = ({
  term,
  definition,
  children,
  className = ""
}) => {
  const tooltipDefinition = definition || medicalDefinitions[term.toLowerCase()] || 
    `${term}: A medical term. Consult your healthcare provider for detailed explanation.`;

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          {children ? (
            <span className={`cursor-help border-b border-dotted border-blue-400 text-blue-600 ${className}`}>
              {children}
            </span>
          ) : (
            <span className={`inline-flex items-center gap-1 cursor-help text-blue-600 ${className}`}>
              {term}
              <HelpCircle className="h-3 w-3" />
            </span>
          )}
        </TooltipTrigger>
        <TooltipContent 
          className="max-w-xs p-3 text-sm bg-white border border-gray-200 shadow-lg"
          sideOffset={5}
        >
          <div className="space-y-1">
            <p className="font-semibold text-gray-800">{term}</p>
            <p className="text-gray-600 leading-relaxed">{tooltipDefinition}</p>
          </div>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
};

// Convenience component for wrapping medical terms in text
export const MedicalTerm: React.FC<{
  children: string;
  definition?: string;
  className?: string;
}> = ({ children, definition, className }) => {
  return (
    <MedicalTooltip term={children} definition={definition} className={className}>
      {children}
    </MedicalTooltip>
  );
};