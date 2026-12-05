
import React from 'react';
import { Button } from '@/components/ui/button';
import { ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

interface DoctorBackButtonProps {
  to?: string;
  label?: string;
  className?: string;
}

export const DoctorBackButton = ({ 
  to = '/doctor', 
  label = 'Back to Dashboard',
  className = '' 
}: DoctorBackButtonProps) => {
  const navigate = useNavigate();

  const handleBack = () => {
    navigate(to);
  };

  return (
    <Button 
      variant="outline" 
      size="sm" 
      onClick={handleBack}
      className={`gap-2 ${className}`}
    >
      <ArrowLeft className="h-4 w-4" />
      {label}
    </Button>
  );
};
