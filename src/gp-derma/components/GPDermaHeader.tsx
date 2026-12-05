import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { ArrowLeft, LogOut, Settings } from 'lucide-react';
import { MEDIKNO_LOGO_URL } from '@/lib/constants';
import { supabase } from '@/integrations/supabase/client';

interface Props {
  subtitle?: string;
  meta?: string;
  showBack?: boolean;
  showLogout?: boolean;
  right?: React.ReactNode;
}

export const GPDermaHeader: React.FC<Props> = ({
  subtitle = 'GP Dermatoscope',
  meta,
  showBack = false,
  showLogout = false,
  right,
}) => {
  const navigate = useNavigate();

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate('/gp-derma/login');
  };

  return (
    <header className="sticky top-0 z-30 bg-card/80 backdrop-blur border-b border-border px-4 py-3 flex items-center justify-between">
      <div className="flex items-center gap-2.5 min-w-0">
        {showBack && (
          <Button variant="ghost" size="sm" onClick={() => navigate('/gp-derma')} className="-ml-2">
            <ArrowLeft className="w-4 h-4" />
          </Button>
        )}
        <img
          src={MEDIKNO_LOGO_URL}
          alt="Medikno"
          className="h-7 w-7 rounded-lg object-contain"
        />
        <div className="border-l border-border pl-2.5 min-w-0">
          <p className="font-semibold text-xs leading-tight text-foreground">{subtitle}</p>
          {meta && (
            <p className="text-[10px] text-muted-foreground truncate max-w-[200px]">{meta}</p>
          )}
        </div>
      </div>
      <div className="flex items-center gap-1">
        {right}
        {showLogout && (
          <Button variant="ghost" size="sm" onClick={() => navigate('/gp-derma/settings')} aria-label="Settings">
            <Settings className="w-4 h-4" />
          </Button>
        )}
        {showLogout && (
          <Button variant="ghost" size="sm" onClick={handleLogout} aria-label="Logout">
            <LogOut className="w-4 h-4" />
          </Button>
        )}
      </div>
    </header>
  );
};

export default GPDermaHeader;
