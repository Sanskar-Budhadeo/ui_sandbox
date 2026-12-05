import React, { useState } from 'react';
import { Link, useLocation } from "react-router-dom";
import { Camera, FileText, Home, Stethoscope, Menu } from "lucide-react";
import { motion } from "framer-motion";
import { useAuth } from "@/consumer/hooks/useAuth";
import { useMobileDetection } from "@/hooks/useMobileDetection";
import { cn } from "@/lib/utils";
import { MobileMoreMenu } from "./MobileMoreMenu";

export const MobileNavigation = () => {
  const location = useLocation();
  const { user } = useAuth();
  const { isMobile } = useMobileDetection();
  const [menuOpen, setMenuOpen] = useState(false);

  if (!user) return null;
  if (!isMobile) return null;

  const navItems = [
    { type: 'link' as const, path: "/dashboard", icon: Home, label: "Home" },
    { type: 'link' as const, path: "/scan", icon: Camera, label: "Scan" },
    { type: 'link' as const, path: "/doctor-visits", icon: Stethoscope, label: "Visits" },
    { type: 'link' as const, path: "/reports", icon: FileText, label: "Reports" },
    { type: 'button' as const, icon: Menu, label: "Menu", onClick: () => setMenuOpen(true) },
  ];

  const isActivePath = (path?: string) => {
    if (!path) return false;
    if (path === "/reports") return location.pathname === "/reports" || location.pathname.startsWith("/reports/");
    return location.pathname === path;
  };

  return (
    <>
      <motion.nav
        initial={{ y: 20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        className="fixed bottom-0 left-0 right-0 z-nav"
        style={{
          backgroundColor: 'hsl(var(--surface-dark))',
          borderTop: '1px solid rgba(255,255,255,0.06)',
        }}
      >
        {/* Subtle emerald glow at top edge */}
        <div
          className="pointer-events-none absolute -top-12 left-1/2 -translate-x-1/2 w-2/3 h-12 blur-2xl opacity-40"
          style={{ background: 'radial-gradient(ellipse at center, hsl(var(--ld-accent-soft) / 0.55), transparent 70%)' }}
        />
        <div className="relative flex justify-around items-center py-1.5 px-2 safe-area-pb">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = item.type === 'link' && isActivePath(item.path);

            const inner = (
              <>
                <motion.div
                  whileTap={{ scale: 0.92 }}
                  className={cn(
                    "flex items-center justify-center rounded-full transition-all duration-300",
                    active ? "px-3.5 py-1.5" : "p-2"
                  )}
                  style={
                    active
                      ? {
                          backgroundColor: 'hsl(var(--ld-accent-soft) / 0.18)',
                          boxShadow: '0 0 18px -2px hsl(var(--ld-accent-soft) / 0.55), inset 0 0 0 1px hsl(var(--ld-accent-soft) / 0.4)',
                        }
                      : undefined
                  }
                >
                  <Icon
                    className={cn("h-5 w-5 transition-colors", active ? "" : "text-white/60")}
                    style={active ? { color: 'hsl(var(--ld-accent-soft))' } : undefined}
                  />
                </motion.div>
                <span
                  className={cn(
                    "text-[11px] font-medium transition-colors leading-none mt-0.5",
                    active ? "" : "text-white/60"
                  )}
                  style={active ? { color: 'hsl(var(--ld-accent-soft))' } : undefined}
                >
                  {item.label}
                </span>
              </>
            );

            const sharedClass = "flex flex-col items-center gap-0.5 py-1 px-2 transition-all duration-200 min-w-[60px] min-h-[52px] justify-center";

            if (item.type === 'button') {
              return (
                <button
                  key={item.label}
                  onClick={item.onClick}
                  className={sharedClass}
                  aria-label="Open menu"
                >
                  {inner}
                </button>
              );
            }

            return (
              <Link
                key={item.path}
                to={item.path}
                className={sharedClass}
              >
                {inner}
              </Link>
            );
          })}
        </div>
      </motion.nav>

      <MobileMoreMenu isOpen={menuOpen} onClose={() => setMenuOpen(false)} />
    </>
  );
};
