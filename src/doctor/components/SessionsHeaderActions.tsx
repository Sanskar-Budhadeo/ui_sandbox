import React from 'react';
import { Button } from '@/components/ui/button';
import { List, Grid3X3, RefreshCw, Plus } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { 
  HeaderViewToggle, 
  HeaderActionButton, 
  HeaderActionsContainer 
} from './layout/header';

const VIEW_OPTIONS = [
  { value: 'table', icon: <List className="w-4 h-4" />, label: 'Table View' },
  { value: 'grid', icon: <Grid3X3 className="w-4 h-4" />, label: 'Grid View' },
];

interface SessionsHeaderActionsProps {
  viewMode: 'table' | 'grid';
  setViewMode: (mode: 'table' | 'grid') => void;
  refreshing: boolean;
  onRefresh: () => void;
}

export const SessionsHeaderActions: React.FC<SessionsHeaderActionsProps> = ({
  viewMode,
  setViewMode,
  refreshing,
  onRefresh,
}) => {
  const navigate = useNavigate();

  return (
    <HeaderActionsContainer className="gap-2">
      <HeaderViewToggle
        value={viewMode}
        onChange={(v) => setViewMode(v as 'table' | 'grid')}
        options={VIEW_OPTIONS}
      />
      
      <Button variant="outline" size="sm" onClick={onRefresh} disabled={refreshing}>
        <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
      </Button>
      
      <HeaderActionButton
        label="New Session"
        icon={<Plus className="w-4 h-4" />}
        onClick={() => navigate('/doctor/new-session')}
      />
    </HeaderActionsContainer>
  );
};
