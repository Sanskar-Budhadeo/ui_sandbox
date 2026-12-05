import React from 'react';
import { Button } from '@/components/ui/button';
import { Clock, User } from 'lucide-react';
import { HeaderSearchInput, HeaderActionsContainer } from './layout/header';

interface DermaSheetHeaderActionsProps {
  searchTerm: string;
  onSearchChange: (value: string) => void;
  activeTab: 'recent' | 'patients';
  onTabChange: (tab: 'recent' | 'patients') => void;
}

export const DermaSheetHeaderActions: React.FC<DermaSheetHeaderActionsProps> = ({
  searchTerm,
  onSearchChange,
  activeTab,
  onTabChange,
}) => {
  return (
    <HeaderActionsContainer>
      <HeaderSearchInput
        value={searchTerm}
        onChange={onSearchChange}
        placeholder="Search patients or case sheets..."
        className="w-64"
      />
      <Button
        variant={activeTab === 'recent' ? 'default' : 'outline'}
        onClick={() => onTabChange('recent')}
        size="sm"
      >
        <Clock className="w-4 h-4 mr-2" />
        Recent Case Sheets
      </Button>
      <Button
        variant={activeTab === 'patients' ? 'default' : 'outline'}
        onClick={() => onTabChange('patients')}
        size="sm"
      >
        <User className="w-4 h-4 mr-2" />
        New Case Sheet
      </Button>
    </HeaderActionsContainer>
  );
};
