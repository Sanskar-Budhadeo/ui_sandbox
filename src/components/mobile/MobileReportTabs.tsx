
import React from 'react';
import { motion } from 'framer-motion';
import { Progress } from '@/components/ui/progress';
import { 
  Activity, 
  Sparkles, 
  Shield, 
  Scissors,
  Pill,
  Heart,
  Eye,
  TestTube
} from 'lucide-react';

interface Tab {
  id: string;
  label: string;
  icon: React.ComponentType<any>;
  emoji: string;
}

interface MobileReportTabsProps {
  activeTab: string;
  onTabChange: (tabId: string) => void;
  category: 'hair' | 'skin' | 'medicine' | 'cosmetic';
  progress?: Record<string, number>;
}

export const MobileReportTabs = ({
  activeTab,
  onTabChange,
  category,
  progress = {}
}: MobileReportTabsProps) => {
  
  const getTabsForCategory = (cat: string): Tab[] => {
    switch (cat) {
      case 'hair':
        return [
          { id: 'overview', label: 'Overview', icon: Activity, emoji: '📊' },
          { id: 'analysis', label: 'Analysis', icon: Sparkles, emoji: '🔬' },
          { id: 'recommendations', label: 'Care', icon: Shield, emoji: '💡' },
          { id: 'treatments', label: 'Treatments', icon: Scissors, emoji: '✂️' }
        ];
      case 'skin':
        return [
          { id: 'overview', label: 'Overview', icon: Activity, emoji: '📊' },
          { id: 'analysis', label: 'Analysis', icon: Eye, emoji: '👁️' },
          { id: 'recommendations', label: 'Care', icon: Shield, emoji: '💡' },
          { id: 'treatments', label: 'Treatments', icon: TestTube, emoji: '🧴' }
        ];
      case 'medicine':
        return [
          { id: 'overview', label: 'Overview', icon: Activity, emoji: '📊' },
          { id: 'analysis', label: 'Analysis', icon: Pill, emoji: '💊' },
          { id: 'warnings', label: 'Warnings', icon: Shield, emoji: '⚠️' },
          { id: 'interactions', label: 'Interactions', icon: TestTube, emoji: '🔗' }
        ];
      case 'cosmetic':
        return [
          { id: 'overview', label: 'Overview', icon: Activity, emoji: '📊' },
          { id: 'analysis', label: 'Analysis', icon: Heart, emoji: '💄' },
          { id: 'compatibility', label: 'Compatibility', icon: Shield, emoji: '✨' },
          { id: 'personalization', label: 'Personal', icon: TestTube, emoji: '👤' }
        ];
      default:
        return [
          { id: 'overview', label: 'Overview', icon: Activity, emoji: '📊' },
          { id: 'analysis', label: 'Analysis', icon: Sparkles, emoji: '🔬' },
          { id: 'recommendations', label: 'Care', icon: Shield, emoji: '💡' },
          { id: 'treatments', label: 'Treatments', icon: Scissors, emoji: '✂️' }
        ];
    }
  };

  const tabs = getTabsForCategory(category);

  const getCategoryColors = (cat: string) => {
    switch (cat) {
      case 'hair':
        return {
          active: 'bg-gradient-to-r from-amber-500 to-orange-600 text-white shadow-amber-200',
          inactive: 'bg-white/90 text-gray-600 border-amber-200 hover:bg-amber-50',
          progress: 'bg-amber-500'
        };
      case 'skin':
        return {
          active: 'bg-gradient-to-r from-green-500 to-emerald-600 text-white shadow-green-200',
          inactive: 'bg-white/90 text-gray-600 border-green-200 hover:bg-green-50',
          progress: 'bg-green-500'
        };
      case 'medicine':
        return {
          active: 'bg-gradient-to-r from-purple-500 to-purple-600 text-white shadow-purple-200',
          inactive: 'bg-white/90 text-gray-600 border-purple-200 hover:bg-purple-50',
          progress: 'bg-purple-500'
        };
      case 'cosmetic':
        return {
          active: 'bg-gradient-to-r from-blue-500 to-blue-600 text-white shadow-blue-200',
          inactive: 'bg-white/90 text-gray-600 border-blue-200 hover:bg-blue-50',
          progress: 'bg-blue-500'
        };
      default:
        return {
          active: 'bg-gradient-to-r from-gray-500 to-gray-600 text-white shadow-gray-200',
          inactive: 'bg-white/90 text-gray-600 border-gray-200 hover:bg-gray-50',
          progress: 'bg-gray-500'
        };
    }
  };

  const colors = getCategoryColors(category);

  return (
    <div className="w-full px-1">
      {/* Centered Tab Container */}
      <div className="flex justify-center">
        <div className="grid grid-cols-4 gap-1 bg-gray-100/80 backdrop-blur-sm p-1 rounded-xl shadow-sm max-w-sm w-full">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            const tabProgress = progress[tab.id] || 0;
            
            return (
              <motion.button
                key={tab.id}
                onClick={() => onTabChange(tab.id)}
                className={`relative flex flex-col items-center justify-center p-2 rounded-lg transition-all duration-200 min-h-[60px] ${
                  isActive ? colors.active : colors.inactive
                } border shadow-sm hover:shadow-md`}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
              >
                {/* Tab Content */}
                 <div className="flex flex-col items-center gap-1">
                  <div className="text-lg leading-none">{tab.emoji}</div>
                  <span className="text-xs font-medium leading-tight text-center">{tab.label}</span>
                  {/* Range indicator for scores */}
                  {tabProgress > 0 && (
                    <div className="flex items-center gap-1 mt-1">
                      {tabProgress >= 85 ? (
                        <div className="text-xs text-green-600">✓</div>
                      ) : tabProgress >= 70 ? (
                        <div className="text-xs text-amber-600">⚠</div>
                      ) : (
                        <div className="text-xs text-red-600">❌</div>
                      )}
                    </div>
                  )}
                </div>
                
                {/* Progress Indicator */}
                {isActive && tabProgress > 0 && (
                  <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-white/30 rounded-b-lg overflow-hidden">
                    <motion.div
                      className="h-full bg-white"
                      initial={{ width: 0 }}
                      animate={{ width: `${tabProgress}%` }}
                      transition={{ duration: 0.5 }}
                    />
                  </div>
                )}
              </motion.button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
