import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { Smile, Scissors, Eye, Utensils, ScanLine, Pill, Palette, X, ChevronRight } from 'lucide-react';

interface Props {
  open: boolean;
  onClose: () => void;
}

const groups = [
  {
    title: 'Face',
    items: [{ icon: Smile, label: 'Face scan', sub: 'Acne, spots, texture, ageing', path: '/scan?category=skin' }],
  },
  {
    title: 'Hair',
    items: [{ icon: Scissors, label: 'Hair & scalp', sub: 'Thinning, dandruff, density', path: '/scan?category=hair' }],
  },
  {
    title: 'Skin & products',
    items: [
      { icon: Eye, label: 'Skin check', sub: 'Rash, patch or mole', path: '/scan?category=skin' },
      { icon: Palette, label: 'Cosmetic / skincare', sub: 'Is this product right for me?', path: '/scan?category=cosmetic' },
      { icon: Pill, label: 'Medicine', sub: 'Pills & medicine labels', path: '/scan?category=medicine' },
    ],
  },
  {
    title: 'Food',
    items: [
      { icon: Utensils, label: 'Meal plate', sub: 'Calories & nutrition', path: '/diet/scan?mode=meal' },
      { icon: ScanLine, label: 'Food label', sub: 'Packaged food check', path: '/diet/scan?mode=label' },
    ],
  },
];

export const UnifiedScanSheet: React.FC<Props> = ({ open, onClose }) => {
  const navigate = useNavigate();
  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-40 bg-foreground/50 backdrop-blur-sm"
            onClick={onClose}
          />
          <motion.div
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 25, stiffness: 300 }}
            drag="y"
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.5 }}
            onDragEnd={(_, info) => { if (info.offset.y > 100) onClose(); }}
            className="fixed left-0 right-0 z-sheet bg-background border-t border-border rounded-t-3xl shadow-2xl max-h-[80vh] overflow-hidden"
            style={{ bottom: 'var(--consumer-mobile-nav-height, calc(4.5rem + env(safe-area-inset-bottom)))' }}
            role="dialog"
            aria-label="Choose a scan"
          >
            <div className="flex justify-center pt-3 pb-1">
              <div className="w-10 h-1 bg-muted rounded-full" />
            </div>
            <div className="px-4 pb-5 overflow-y-auto max-h-[calc(80vh-40px)]">
              <div className="flex items-center justify-between py-2">
                <h3 className="text-base font-bold text-foreground">What do you want to scan?</h3>
                <button onClick={onClose} aria-label="Close" className="p-2 rounded-full hover:bg-muted">
                  <X className="h-5 w-5 text-muted-foreground" />
                </button>
              </div>
              <div className="space-y-4">
                {groups.map((g) => (
                  <div key={g.title}>
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1.5">{g.title}</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {g.items.map((it) => (
                        <button
                          key={it.label}
                          onClick={() => { onClose(); navigate(it.path); }}
                          className="flex items-center gap-3 p-3 rounded-2xl border border-border bg-card hover:bg-accent text-left transition-colors"
                        >
                          <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                            <it.icon className="h-5 w-5" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-semibold text-foreground">{it.label}</p>
                            <p className="text-xs text-muted-foreground truncate">{it.sub}</p>
                          </div>
                          <ChevronRight className="h-4 w-4 text-muted-foreground" />
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};

export default UnifiedScanSheet;
