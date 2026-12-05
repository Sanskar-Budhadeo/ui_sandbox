import React, { useState } from 'react';
import { Link, useLocation } from "react-router-dom";
import { 
  LayoutDashboard, 
  Users, 
  Calendar, 
  Settings,
  Plus,
  ClipboardList,
  Monitor,
  MoreHorizontal,
  X,
  Stethoscope,
  Brain,
  Box,
  BarChart3,
  Microscope
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useDoctorAuth } from "@/doctor/hooks/useDoctorAuth";
import { cn } from "@/lib/utils";
import { useKioskManagement } from "@/hooks/useKioskManagement";
import { useRouteAccess } from "@/hooks/useRouteAccess";
import { doctorPortalRoutesV2 } from "@/config/portalRouteCatalog";
import { useEdgeSwipe } from "@/hooks/useEdgeSwipe";

// Bottom bar: Home, Patients, New Session (primary action), Calendar, More
const navItems = [
  { to: "/doctor", icon: LayoutDashboard, label: "Home", exact: true },
  { to: "/doctor/appointments", icon: Calendar, label: "Appointments" },
  { to: "/doctor/new-session", icon: Plus, label: "New", isPrimary: true },
  { to: "/doctor/patients", icon: Users, label: "Patients" },
];

/**
 * Screens that need context passed in from a patient/session and would open
 * empty from a menu tap, plus the ones already pinned to the bottom bar.
 */
const excludedFromMoreMenu = new Set<string>([
  'doctor:calendar',
  'doctor:appointments',
  'doctor:patients',
  'doctor:new-session',
  'doctor:kiosk',
  'doctor:scan',
  'doctor:scan-selection',
  'doctor:session-scan-selection',
  'doctor:session-report',
  'doctor:report-enhanced-targeted-skin',
  'doctor:workflow-session-scan',
]);

const moreGroupOrder = [
  'Home',
  'Appointments',
  'Patients',
  'Clinical',
  'Reports',
  'Analytics & AI',
  'Workflow',
  'Master Data',
  'Marketing & Growth',
  'Billing',
  'Staff & HR',
  'Docs',
  'Settings',
];

const moreGroupIcons: Record<string, React.ElementType> = {
  Home: LayoutDashboard,
  Appointments: Calendar,
  Patients: Users,
  Clinical: Stethoscope,
  Reports: BarChart3,
  'Analytics & AI': Brain,
  Workflow: ClipboardList,
  'Master Data': Box,
  'Marketing & Growth': BarChart3,
  Billing: BarChart3,
  'Staff & HR': Users,
  Docs: ClipboardList,
  Settings: Settings,
};


export const DoctorMobileNavigation = () => {
  const location = useLocation();
  const { user } = useDoctorAuth();
  const { enterKioskMode, loading: kioskLoading } = useKioskManagement();
  const { isRouteEnabled } = useRouteAccess('doctor');
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);

  // Drag in from the left edge to open the menu, drag left to close it.
  useEdgeSwipe({
    isOpen: moreMenuOpen,
    onOpen: () => setMoreMenuOpen(true),
    onClose: () => setMoreMenuOpen(false),
  });

  /**
   * Built from the route catalog so every screen the doctor role can open stays
   * reachable from the phone menu, even when it is not on the bottom bar.
   */
  const menuCategories = React.useMemo(() => {
    const buckets = new Map<string, Array<{ to: string; icon: React.ElementType; label: string; isKioskMode?: boolean }>>();
    doctorPortalRoutesV2.forEach((r) => {
      if (excludedFromMoreMenu.has(r.key)) return;
      if (!isRouteEnabled(r.key)) return;
      const icon = moreGroupIcons[r.group] || Microscope;
      const list = buckets.get(r.group) || [];
      list.push({ to: r.href, icon, label: r.label });
      buckets.set(r.group, list);
    });
    const ordered = [
      ...moreGroupOrder.filter((g) => buckets.has(g)),
      ...[...buckets.keys()].filter((g) => !moreGroupOrder.includes(g)).sort(),
    ];
    const categories = ordered.map((group) => ({
      title: group,
      icon: moreGroupIcons[group] || Microscope,
      items: (buckets.get(group) || []).sort((a, b) => a.label.localeCompare(b.label)),
    }));
    if (isRouteEnabled('doctor:kiosk')) {
      categories.push({
        title: 'Kiosk',
        icon: Monitor,
        items: [{ to: '/doctor/kiosk', icon: Monitor, label: 'Kiosk Mode', isKioskMode: true }],
      });
    }
    return categories;
  }, [isRouteEnabled]);

  if (!user) return null;
  
  
  const isActive = (path: string, exact?: boolean) => {
    if (exact) {
      return location.pathname === path;
    }
    return location.pathname.startsWith(path);
  };

  return (
    <>
      {/* More Menu Overlay - Categorized Bottom Sheet */}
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
              className="fixed bottom-16 left-0 right-0 z-sheet glass-surface rounded-t-3xl max-h-[70vh] overflow-hidden"
              style={{ boxShadow: '0 -8px 40px rgba(0, 0, 0, 0.12)' }}
            >
              {/* Handle bar */}
              <div className="flex justify-center pt-3 pb-2">
                <div className="w-10 h-1 bg-sidebar-foreground/20 rounded-full" />
              </div>

              <div className="px-4 pb-4 overflow-y-auto max-h-[calc(70vh-60px)]">
                {/* Header */}
                <div className="flex items-center justify-between mb-4 sticky top-0 backdrop-blur-xl py-2 z-10">
                  <h3 className="text-base font-bold text-foreground">Menu</h3>
                  <button 
                    onClick={() => setMoreMenuOpen(false)}
                    className="p-2 rounded-full hover:bg-sidebar-foreground/10 transition-colors"
                  >
                    <X className="h-5 w-5 text-sidebar-foreground/60" />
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
                        <category.icon className="h-4 w-4 text-sidebar-foreground/40" />
                        <span className="text-xs font-semibold text-sidebar-foreground/50 uppercase tracking-wider">
                          {category.title}
                        </span>
                      </div>
                      
                      {/* Category Items — Grid layout */}
                      <div className="grid grid-cols-2 gap-1.5">
                        {category.items.map((item) => {
                          if ('isKioskMode' in item && item.isKioskMode) {
                            return (
                              <button
                                key={item.label}
                                onClick={() => {
                                  setMoreMenuOpen(false);
                                  enterKioskMode();
                                }}
                                disabled={kioskLoading}
                                className={cn(
                                  "flex items-center gap-3 px-3 py-3 rounded-xl transition-all w-full text-left",
                                  "hover:bg-sidebar-foreground/10 text-sidebar-foreground/80"
                                )}
                              >
                                <div className="w-9 h-9 rounded-lg flex items-center justify-center bg-sidebar-foreground/10">
                                  <item.icon className="h-4 w-4" />
                                </div>
                                <span className="text-sm font-medium">
                                  {kioskLoading ? 'Loading...' : item.label}
                                </span>
                              </button>
                            );
                          }

                          return (
                            <Link
                              key={item.label}
                              to={item.to}
                              onClick={() => setMoreMenuOpen(false)}
                              className={cn(
                                "flex items-center gap-3 px-3 py-3 rounded-xl transition-all",
                                isActive(item.to) 
                                  ? "bg-sidebar-accent/15 text-sidebar-accent" 
                                  : "hover:bg-sidebar-foreground/10 text-sidebar-foreground/80"
                              )}
                            >
                              <div className={cn(
                                "w-9 h-9 rounded-lg flex items-center justify-center",
                                isActive(item.to) 
                                  ? "bg-sidebar-accent/20" 
                                  : "bg-sidebar-foreground/10"
                              )}>
                                <item.icon className="h-4 w-4" />
                              </div>
                              <span className="text-sm font-medium">{item.label}</span>
                            </Link>
                          );
                        })}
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
      <motion.nav 
        initial={{ y: 100, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.3, ease: "easeOut" }}
        className="fixed bottom-0 left-0 right-0 z-nav glass-surface"
        style={{
          boxShadow: '0 -4px 30px rgba(0, 0, 0, 0.08)',
          borderTop: '1px solid hsl(var(--border) / 0.3)'
        }}
      >
        <div className="flex items-center justify-around py-2 px-2 max-w-lg mx-auto">
          {navItems.map((item) => {
            const active = isActive(item.to, item.exact);

            // Primary action button (New Session) with distinct styling
            if (item.isPrimary) {
              return (
                <Link
                  key={item.label}
                  to={item.to}
                  className={cn(
                    "relative flex flex-col items-center gap-1 py-1 px-3 rounded-xl transition-all duration-200 min-w-[56px]",
                    active ? "bg-primary/15" : ""
                  )}
                >
                  <div className={cn(
                    "w-11 h-11 rounded-2xl flex items-center justify-center transition-all duration-200 shadow-lg",
                    active 
                      ? "bg-primary text-primary-foreground shadow-primary/30" 
                      : "bg-primary/80 text-primary-foreground shadow-primary/20"
                  )}>
                    <item.icon className="h-5 w-5" />
                  </div>
                  <span className={cn(
                    "text-[10px] font-medium tracking-wide",
                    active ? "text-primary" : "text-sidebar-foreground/60"
                  )}>
                    {item.label}
                  </span>
                </Link>
              );
            }

            return (
              <Link
                key={item.label}
                to={item.to}
                className={cn(
                  "relative flex flex-col items-center gap-1 py-2 px-3 rounded-xl transition-all duration-200 min-w-[56px]",
                  active 
                    ? "bg-sidebar-accent/15" 
                    : "hover:bg-sidebar-foreground/10"
                )}
              >
                {active && (
                  <motion.div
                    layoutId="mobile-nav-indicator"
                    className="absolute -top-0.5 left-1/2 -translate-x-1/2 w-6 h-1 bg-sidebar-accent rounded-full"
                    transition={{ type: "spring", stiffness: 400, damping: 30 }}
                  />
                )}
                <item.icon 
                  className={cn(
                    "h-5 w-5 transition-all duration-200",
                    active 
                      ? "text-sidebar-accent" 
                      : "text-sidebar-foreground/60"
                  )} 
                />
                <span 
                  className={cn(
                    "text-[10px] font-medium transition-all duration-200 tracking-wide",
                    active 
                      ? "text-sidebar-accent" 
                      : "text-sidebar-foreground/60"
                  )}
                >
                  {item.label}
                </span>
              </Link>
            );
          })}
          
          {/* More Button */}
          <button
            onClick={() => setMoreMenuOpen(!moreMenuOpen)}
            className={cn(
              "flex flex-col items-center gap-1 py-2 px-3 rounded-xl transition-all duration-200 min-w-[56px]",
              moreMenuOpen 
                ? "bg-sidebar-accent/15 text-sidebar-accent" 
                : "hover:bg-sidebar-foreground/10 text-sidebar-foreground/60"
            )}
          >
            <MoreHorizontal className={cn(
              "h-5 w-5 transition-all duration-200",
              moreMenuOpen ? "text-sidebar-accent" : ""
            )} />
            <span className={cn(
              "text-[10px] font-medium tracking-wide",
              moreMenuOpen ? "text-sidebar-accent" : ""
            )}>
              More
            </span>
          </button>
        </div>
      </motion.nav>
    </>
  );
};
