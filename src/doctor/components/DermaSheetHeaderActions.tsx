import React from 'react';
import { Button } from '@/components/ui/button';
import { Clock, Plus } from 'lucide-react';
import { HeaderSearchInput, HeaderActionsContainer } from './layout/header';
import { cn } from '@/lib/utils';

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
    <HeaderActionsContainer className="gap-2">
      <HeaderSearchInput
        value={searchTerm}
        onChange={onSearchChange}
        placeholder="Search patients, complaints, or diagnoses..."
        className="w-full sm:w-64"
      />
      <div className="flex items-center gap-1.5 rounded-lg bg-muted/60 p-1 border border-border/60">
        <Button
          type="button"
          variant={activeTab === 'recent' ? 'default' : 'ghost'}
          onClick={() => onTabChange('recent')}
          size="sm"
          className={cn(
            'h-8 min-h-[36px] text-xs font-medium transition-colors',
            activeTab === 'recent'
              ? 'bg-[#0a0a0a] text-emerald-400 hover:bg-[#171717] border border-emerald-500/30 shadow-xs'
              : 'text-muted-foreground hover:text-foreground',
          )}
        >
          <Clock className="w-3.5 h-3.5 mr-1.5" />
          Recent Case Sheets
        </Button>
        <Button
          type="button"
          variant={activeTab === 'patients' ? 'default' : 'ghost'}
          onClick={() => onTabChange('patients')}
          size="sm"
          className={cn(
            'h-8 min-h-[36px] text-xs font-medium transition-colors',
            activeTab === 'patients'
              ? 'bg-emerald-600 text-white hover:bg-emerald-700 shadow-xs'
              : 'text-muted-foreground hover:text-foreground',
          )}
        >
          <Plus className="w-3.5 h-3.5 mr-1.5" />
          New Case Sheet
        </Button>
      </div>
    </HeaderActionsContainer>
  );
};
