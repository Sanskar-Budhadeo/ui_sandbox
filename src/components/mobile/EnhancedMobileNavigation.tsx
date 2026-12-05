
import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Scan, 
  FileText, 
  User, 
  Home, 
  MoreHorizontal, 
  X,
  Heart,
  Stethoscope,
  Pill,
  FolderOpen,
  Calendar,
  Wallet,
  Gift,
  MessageSquare,
  Bell,
  Settings,
  Sparkles,
  HelpCircle,
  Apple,
  Utensils,
  ScanLine,
  TrendingUp,
  Activity,
} from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { UnifiedScanSheet } from '@/consumer/components/scan/UnifiedScanSheet';

const navItems = [
  {
    icon: Home,
    label: 'Home',
    path: '/dashboard',
    activeColor: 'bg-primary'
  },
  {
    icon: Scan,
    label: 'Scan',
    path: '/scan',
    activeColor: 'bg-primary'
  },
  {
    icon: FileText,
    label: 'Reports',
    path: '/reports',
    activeColor: 'bg-primary'
  },
  {
    icon: User,
    label: 'Profile',
    path: '/profile',
    activeColor: 'bg-primary'
  }
];

const menuCategories = [
  {
    title: 'Diet & Nutrition',
    items: [
      { path: '/diet', icon: Apple, label: 'Diet Home' },
      { path: '/lifestyle', icon: Activity, label: 'Lifestyle Tracker' },
      { path: '/diet/scan?mode=meal', icon: Utensils, label: 'Scan Meal' },
      { path: '/diet/scan?mode=label', icon: ScanLine, label: 'Scan Label' },
      { path: '/diet/insights', icon: TrendingUp, label: 'Diet Insights' },
    ]
  },
  {
    title: 'Health Journey',
    items: [
      { path: '/my-journey', icon: Heart, label: 'My Journey' },
      { path: '/doctor-visits', icon: Stethoscope, label: 'Doctor Visits' },
      { path: '/prescriptions', icon: Pill, label: 'Prescriptions' },
      { path: '/my-documents', icon: FolderOpen, label: 'Documents' },
    ]
  },
  {
    title: 'Services',
    items: [
      { path: '/book-appointment', icon: Calendar, label: 'Book Appointment' },
      { path: '/wallet', icon: Wallet, label: 'Wallet' },
      { path: '/loyalty', icon: Gift, label: 'Loyalty Points' },
      { path: '/messages', icon: MessageSquare, label: 'Messages' },
    ]
  },
  {
    title: 'Account',
    items: [
      { path: '/notifications', icon: Bell, label: 'Notifications' },
      { path: '/profile', icon: Settings, label: 'Account' },
      { path: '/subscription', icon: Sparkles, label: 'Subscription' },
      { path: '/support', icon: HelpCircle, label: 'Support' },
    ]
  }
];

export const EnhancedMobileNavigation = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [scanSheetOpen, setScanSheetOpen] = useState(false);

  const isActive = (path: string) => {
    if (path === '/scan') {
      return location.pathname === '/' || location.pathname === '/scan';
    }
    return location.pathname.startsWith(path);
  };

  return (
    <>
      <UnifiedScanSheet open={scanSheetOpen} onClose={() => setScanSheetOpen(false)} />
      {/* More Menu Overlay */}
      <AnimatePresence>
        {moreMenuOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm"
              onClick={() => setMoreMenuOpen(false)}
            />
            <motion.div
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", damping: 25, stiffness: 300 }}
              className="fixed left-0 right-0 z-sheet bg-background border-t border-border rounded-t-3xl max-h-[70vh] overflow-hidden"
              style={{ bottom: 'var(--consumer-mobile-nav-height, calc(4.5rem + env(safe-area-inset-bottom)))' }}
            >
              {/* Handle bar */}
              <div className="flex justify-center pt-3 pb-2">
                <div className="w-10 h-1 bg-muted-foreground/20 rounded-full" />
              </div>

              <div className="px-4 pb-6 overflow-y-auto max-h-[calc(70vh-60px)]">
                {/* Header */}
                <div className="flex items-center justify-between mb-4 sticky top-0 bg-background py-2">
                  <h3 className="text-base font-bold text-foreground">More Options</h3>
                  <button 
                    onClick={() => setMoreMenuOpen(false)}
                    className="p-2 rounded-full hover:bg-muted transition-colors"
                  >
                    <X className="h-5 w-5 text-muted-foreground" />
                  </button>
                </div>

                {/* Categorized Menu */}
                <div className="space-y-5">
                  {menuCategories.map((category, categoryIndex) => (
                    <motion.div 
                      key={category.title}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: categoryIndex * 0.05 }}
                    >
                      {/* Category Header */}
                      <div className="flex items-center gap-2 mb-2">
                        <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                          {category.title}
                        </span>
                      </div>
                      
                      {/* Category Items */}
                      <div className="grid grid-cols-1 gap-1">
                        {category.items.map((item) => (
                          <button
                            key={item.label}
                            onClick={() => {
                              navigate(item.path);
                              setMoreMenuOpen(false);
                            }}
                            className={cn(
                              "flex items-center gap-3 px-3 py-3 rounded-xl transition-all text-left",
                              isActive(item.path) 
                                ? "bg-primary/10 text-primary" 
                                : "hover:bg-muted text-foreground"
                            )}
                          >
                            <div className={cn(
                              "w-9 h-9 rounded-lg flex items-center justify-center",
                              isActive(item.path) 
                                ? "bg-primary/20" 
                                : "bg-muted"
                            )}>
                              <item.icon className="h-4 w-4" />
                            </div>
                            <span className="text-sm font-medium">{item.label}</span>
                          </button>
                        ))}
                      </div>
                    </motion.div>
                  ))}
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Bottom Navigation */}
      <motion.div
        initial={{ y: 100 }}
        animate={{ y: 0 }}
        className="consumer-mobile-bottom-nav fixed bottom-0 left-0 right-0 z-nav bg-card/95 backdrop-blur-lg border-t border-border safe-area-pb"
      >
        <div className="flex justify-around items-center py-2 px-2">
          {navItems.map((item, index) => {
            const Icon = item.icon;
            const active = isActive(item.path);
            
            return (
              <motion.button
                key={item.path}
                onClick={() => {
                  if (item.path === '/scan') { setMoreMenuOpen(false); setScanSheetOpen(true); return; }
                  navigate(item.path);
                }}
                className={cn(
                  "relative flex flex-col items-center justify-center p-2 rounded-xl transition-all duration-300 min-w-0 flex-1",
                  active ? "bg-primary/5" : "hover:bg-muted/50"
                )}
                whileTap={{ scale: 0.95 }}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.1 }}
              >
                {/* Active indicator */}
                {active && (
                  <motion.div
                    layoutId="activeTab"
                    className={`absolute inset-0 ${item.activeColor} rounded-xl opacity-10`}
                    transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
                  />
                )}
                
                {/* Icon */}
                <div className={cn(
                  "relative p-1.5 rounded-full transition-all duration-300",
                  active ? item.activeColor : "bg-transparent"
                )}>
                  <Icon 
                    className={cn(
                      "w-4 h-4 transition-colors duration-300",
                      active ? "text-primary-foreground" : "text-muted-foreground"
                    )} 
                  />
                </div>
                
                {/* Label */}
                <span className={cn(
                  "text-xs font-medium mt-1 transition-colors duration-300 truncate",
                  active ? "text-primary font-semibold" : "text-muted-foreground"
                )}>
                  {item.label}
                </span>
                
                {/* Active dot */}
                {active && (
                  <motion.div
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    className="absolute -top-1 w-1 h-1 bg-medicine-primary rounded-full"
                  />
                )}
              </motion.button>
            );
          })}

          {/* More Button */}
          <motion.button
            onClick={() => setMoreMenuOpen(!moreMenuOpen)}
            className={cn(
              "relative flex flex-col items-center justify-center p-2 rounded-xl transition-all duration-300 min-w-0 flex-1",
              moreMenuOpen ? "bg-primary/5" : "hover:bg-muted/50"
            )}
            whileTap={{ scale: 0.95 }}
          >
            <div className={cn(
              "relative p-1.5 rounded-full transition-all duration-300",
              moreMenuOpen ? "bg-gradient-to-r from-primary to-accent" : "bg-transparent"
            )}>
              <MoreHorizontal 
                className={cn(
                  "w-4 h-4 transition-colors duration-300",
                  moreMenuOpen ? "text-primary-foreground" : "text-muted-foreground"
                )} 
              />
            </div>
            <span className={cn(
              "text-xs font-medium mt-1 transition-colors duration-300",
              moreMenuOpen ? "text-primary font-semibold" : "text-muted-foreground"
            )}>
              More
            </span>
          </motion.button>
        </div>
      </motion.div>
    </>
  );
};
