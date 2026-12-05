
import React from 'react';
import { ResponsiveNetwork } from '@nivo/network';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Info } from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

interface DrugInteractionGraphProps {
  drugInteractions: string[];
  medicineName: string;
}

export const DrugInteractionGraph: React.FC<DrugInteractionGraphProps> = ({ drugInteractions, medicineName }) => {
  // Skip rendering if there's not enough data
  if (!drugInteractions || drugInteractions.length === 0) {
    return null;
  }

  // Generate graph data from drug interactions
  const generateGraphData = () => {
    const nodes = [
      { id: 'medicine', label: medicineName, color: '#8B5CF6', group: 'medicine' }
    ];
    
    const links = [];
    
    // Improved drug name extraction - get full drug name before any descriptive text
    drugInteractions.forEach((interaction, index) => {
      // Extract drug name up to first descriptive text (usually before words like "may", "can", "will", etc.)
      const drugNameMatch = interaction.match(/^([^,:\.]+)/);
      const drugName = drugNameMatch ? drugNameMatch[0].trim() : `Drug ${index + 1}`;
      
      nodes.push({ 
        id: `drug-${index}`, 
        label: drugName,
        color: '#EF4444',
        group: 'interaction'
      });
      
      links.push({
        source: 'medicine',
        target: `drug-${index}`,
        distance: 120
      });
    });
    
    return { nodes, links };
  };
  
  const data = generateGraphData();
  
  return (
    <Card className="mb-6 overflow-hidden border-medicine-dark/10">
      <CardHeader className="bg-medicine-light pb-2">
        <CardTitle className="text-base flex items-center">
          <Info className="mr-2 h-4 w-4" /> Drug Interaction Network
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-4">
        <div className="text-xs text-gray-500 mb-2">
          This visualization shows potential interactions between {medicineName} and other medications
        </div>
        <div style={{ height: 300 }}>
          <ResponsiveNetwork
            data={data}
            margin={{ top: 20, right: 20, bottom: 20, left: 20 }}
            linkDistance={(e) => e.distance}
            centeringStrength={0.3}
            repulsivity={6}
            nodeSize={(n) => n.id === 'medicine' ? 14 : 10}
            activeNodeSize={(n) => n.id === 'medicine' ? 16 : 12}
            nodeColor={(e) => e.color}
            nodeBorderWidth={1}
            nodeBorderColor="#ffffff"
            linkThickness={2}
            linkColor={{ from: 'source.color', modifiers: [['darker', 0.5]] }}
            motionConfig="gentle"
            nodeTooltip={({ node }) => (
              <div style={{ background: 'white', padding: '5px 9px', borderRadius: '2px', boxShadow: '0 0 5px rgba(0,0,0,0.3)' }}>
                {/* Access the original data through node.data */}
                {node.data.label}
              </div>
            )}
          />
        </div>
        <div className="mt-6">
          <div className="flex items-center gap-6 mb-2">
            <div className="flex items-center gap-2">
              <span className="inline-block w-3 h-3 rounded-full bg-[#8B5CF6]"></span>
              <span className="text-sm font-medium">{medicineName}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="inline-block w-3 h-3 rounded-full bg-[#EF4444]"></span>
              <span className="text-sm font-medium">Interacting Drugs</span>
            </div>
          </div>
          <h4 className="text-sm font-medium mb-2">Potential Interactions:</h4>
          <ul className="list-disc pl-5 space-y-1">
            {drugInteractions.map((interaction, index) => {
              const drugNameMatch = interaction.match(/^([^,:\.]+)/);
              const drugName = drugNameMatch ? drugNameMatch[0].trim() : `Drug ${index + 1}`;
              
              return (
                <li key={index} className="text-sm">
                  <span className="font-medium">{drugName}</span>: {interaction.replace(drugNameMatch?.[0] || '', '')}
                </li>
              );
            })}
          </ul>
        </div>
      </CardContent>
    </Card>
  );
};
