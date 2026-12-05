import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { MediKnoLogo } from '@/components/mobile/MediknoLogo';
import { Button } from '@/components/ui/button';
import { useNavigate, useLocation } from 'react-router-dom';
import { UserCircle, Stethoscope, ArrowLeft, Smartphone, Menu, X } from 'lucide-react';
import { getPortalUrl, isProductionHost, type PortalKey } from '@/lib/portalUrls';

export const BrandHeader = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const isLoginPage = location.pathname === '/login';
  const isScheduleDemoPage = location.pathname === '/schedule-demo';
  const isSubPage = isLoginPage || isScheduleDemoPage;

  const go = (path: string, state?: any) => {
    setMenuOpen(false);
    navigate(path, state);
  };

  /** Cross-portal navigation. In production jumps to the portal's subdomain,
   *  in dev/preview stays on the current origin. */
  const goPortal = (key: PortalKey) => {
    setMenuOpen(false);
    const url = getPortalUrl(key, 'login');
    if (isProductionHost() && url.startsWith('http')) {
      window.location.href = url;
    } else {
      navigate(url);
    }
  };


  return (
    <motion.header
      initial={{ opacity: 0, y: -12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="bg-white/90 backdrop-blur-md border-b border-neutral-200 fixed top-0 left-0 right-0 z-50"
    >
      <div className="container mx-auto px-4">
        <div className="flex items-center justify-between h-14">
          {/* Brand */}
          <button
            onClick={() => go('/')}
            className="flex items-center gap-2 flex-shrink-0"
            aria-label="Medikno home"
          >
            <MediKnoLogo size="xs" animated={false} />
            <span className="text-lg font-bold text-neutral-900 tracking-tight">
              Medikno
            </span>
          </button>

          {/* Desktop nav */}
          <div className="hidden md:flex items-center gap-2">
            {isSubPage ? (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => go('/')}
                className="gap-2 text-neutral-700 hover:bg-neutral-100"
              >
                <ArrowLeft className="w-4 h-4" /> Home
              </Button>
            ) : (
              <>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => goPortal('dermatoscope')}
                  className="gap-2 text-neutral-700 hover:bg-neutral-100 rounded-full"
                >
                  <Smartphone className="w-4 h-4" />
                  Dermatoscope
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => goPortal('clinic')}
                  className="gap-2 text-neutral-700 hover:bg-neutral-100 rounded-full"
                >
                  <Stethoscope className="w-4 h-4" />
                  Doctor
                </Button>
                <Button
                  size="sm"
                  onClick={() => goPortal('consumer')}
                  className="gap-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-full px-4 shadow-sm"
                >
                  <UserCircle className="w-4 h-4" />
                  Patient Login
                </Button>
              </>
            )}
          </div>

          {/* Mobile: primary CTA + menu */}
          <div className="flex md:hidden items-center gap-1.5">
            {isSubPage ? (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => go('/')}
                className="h-9 px-3 text-neutral-700 rounded-full"
              >
                <ArrowLeft className="w-4 h-4 mr-1" />
                Home
              </Button>
            ) : (
              <>
                <Button
                  size="sm"
                  onClick={() => goPortal('consumer')}
                  className="h-9 px-3.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold shadow-sm"
                >
                  <UserCircle className="w-4 h-4 mr-1.5" />
                  Login
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setMenuOpen((v) => !v)}
                  className="h-9 w-9 text-neutral-700 hover:bg-neutral-100 rounded-full"
                  aria-label={menuOpen ? 'Close menu' : 'Open menu'}
                  aria-expanded={menuOpen}
                >
                  {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
                </Button>
              </>
            )}
          </div>
        </div>

        {/* Mobile dropdown sheet */}
        <AnimatePresence>
          {menuOpen && !isSubPage && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.2 }}
              className="md:hidden overflow-hidden border-t border-neutral-200"
            >
              <div className="py-2 flex flex-col">
                <button
                  onClick={() => goPortal('clinic')}
                  className="flex items-center gap-3 px-2 py-3 text-left text-sm font-medium text-neutral-800 hover:bg-neutral-50 rounded-lg"
                >
                  <Stethoscope className="w-4 h-4 text-neutral-500" />
                  Doctor Login
                </button>
                <button
                  onClick={() => goPortal('dermatoscope')}
                  className="flex items-center gap-3 px-2 py-3 text-left text-sm font-medium text-neutral-800 hover:bg-neutral-50 rounded-lg"
                >
                  <Smartphone className="w-4 h-4 text-neutral-500" />
                  Dermatoscope
                </button>
                <button
                  onClick={() => go('/schedule-demo')}
                  className="flex items-center gap-3 px-2 py-3 text-left text-sm font-medium text-emerald-700 hover:bg-emerald-50 rounded-lg"
                >
                  <ArrowLeft className="w-4 h-4 rotate-180" />
                  Schedule a Demo
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.header>
  );
};
