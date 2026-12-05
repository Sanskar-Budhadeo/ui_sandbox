
import React from 'react';
import { motion } from 'framer-motion';
import { Settings, Sparkles, ArrowLeft } from 'lucide-react';
import { MEDIKNO_LOGO_URL } from '@/lib/constants';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/consumer/hooks/useAuth';
import { useNavigate, useLocation } from 'react-router-dom';

interface MobileHeaderProps {
  title?: string;
  showBackButton?: boolean;
  onMenuClick?: () => void;
}

export const MobileHeader = ({ 
  title = "MediKno", 
  showBackButton = true,
  onMenuClick 
}: MobileHeaderProps) => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  
  const handleSettingsClick = () => {
    navigate('/profile');
  };

  const handleBackClick = () => {
    // If we're on the index page, don't show back functionality
    if (location.pathname === '/') {
      return;
    }
    
    // For specific pages, navigate to logical parent
    if (location.pathname === '/profile') {
      navigate('/dashboard');
    } else if (location.pathname === '/quick-scan') {
      navigate('/dashboard');
    } else if (location.pathname.includes('/reports/') || 
        location.pathname.includes('/analysis-report/') || 
        location.pathname.includes('/hair-analysis/') || 
        location.pathname.includes('/skin-analysis/')) {
      navigate('/reports');
    } else if (location.pathname === '/reports') {
      navigate('/dashboard');
    } else {
      // Default: go back in history or to dashboard
      if (window.history.length > 1) {
        navigate(-1);
      } else {
        navigate('/dashboard');
      }
    }
  };

  // Don't show back button on index page
  const shouldShowBackButton = showBackButton && location.pathname !== '/';
  
  return (
    <motion.header 
      className="fixed top-0 left-0 right-0 z-nav bg-gradient-to-r from-gray-700 via-category-skin to-category-skin/90 px-4 py-2 lg:hidden shadow-lg"
      initial={{ y: -20, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.3 }}
    >
      <div className="flex items-center justify-between h-12">
        <div className="flex items-center gap-3">
          {shouldShowBackButton && (
            <Button 
              variant="ghost" 
              size="sm"
              onClick={handleBackClick}
              className="p-1.5 text-white hover:bg-white/20 rounded-full h-8 w-8"
            >
              <ArrowLeft className="h-4 w-4" />
            </Button>
          )}
          
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/20 backdrop-blur-sm flex items-center justify-center border border-white/30 overflow-hidden p-1">
              <img 
                src={MEDIKNO_LOGO_URL}
                alt="MediKno Logo"
                className="w-full h-full object-contain"
              />
            </div>
            <h1 className="text-lg font-bold text-white drop-shadow-sm">{title}</h1>
          </div>
        </div>
        
        <Button 
          variant="ghost" 
          size="sm" 
          onClick={handleSettingsClick}
          className="p-1.5 text-white hover:bg-white/20 rounded-full h-8 w-8"
        >
          <Settings className="h-4 w-4" />
        </Button>
      </div>
    </motion.header>
  );
};
