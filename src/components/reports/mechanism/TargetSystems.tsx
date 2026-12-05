
import React from 'react';
import { Badge } from '@/components/ui/badge';

interface TargetSystemsProps {
  systems: string[];
}

export const TargetSystems: React.FC<TargetSystemsProps> = ({ systems }) => {
  if (!systems || systems.length === 0) {
    return <p className="text-sm text-gray-500">No target system information available.</p>;
  }

  const getSystemColor = (system: string) => {
    switch (system.toLowerCase()) {
      case 'nervous system':
        return 'bg-purple-100 text-purple-800';
      case 'cardiovascular system':
        return 'bg-red-100 text-red-800';
      case 'respiratory system':
        return 'bg-blue-100 text-blue-800';
      case 'digestive system':
        return 'bg-yellow-100 text-yellow-800';
      case 'immune system':
        return 'bg-green-100 text-green-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  return (
    <div className="flex flex-wrap gap-2">
      {systems.map((system, index) => (
        <Badge key={index} className={`${getSystemColor(system)} border-none font-normal text-xs`}>
          {system}
        </Badge>
      ))}
    </div>
  );
};
