import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface AnalysisLoaderOverlayProps {
  categoryPrimary: string;
  message: string;
  uploadProgress: number;
  onCancel: () => void;
}

/**
 * Full-screen "Analyzing…" overlay used during scan analysis.
 * After ~45s shows a "Taking longer than usual…" line + Cancel button
 * so the user is never trapped if the request hangs (notably on Capacitor
 * where the WebView can drop the long-running edge-function fetch even
 * though the report row eventually appears in the DB).
 */
export const AnalysisLoaderOverlay = ({
  categoryPrimary,
  message,
  uploadProgress,
  onCancel,
}: AnalysisLoaderOverlayProps) => {
  const [showSlow, setShowSlow] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setShowSlow(true), 45000);
    return () => clearTimeout(t);
  }, []);

  return (
    <div className="fixed inset-0 bg-gradient-to-br from-black via-gray-900 to-black z-modal flex items-center justify-center">
      <motion.div
        initial={{ opacity: 0, scale: 0.8 }}
        animate={{ opacity: 1, scale: 1 }}
        className="text-center text-white px-6 relative"
      >
        <div className="absolute inset-0 overflow-hidden">
          {[...Array(6)].map((_, i) => (
            <motion.div
              key={i}
              className="absolute w-2 h-2 rounded-full bg-white/20"
              style={{ left: `${20 + i * 15}%`, top: `${30 + (i % 2) * 40}%` }}
              animate={{ y: [-20, 20, -20], opacity: [0.2, 0.8, 0.2], scale: [1, 1.5, 1] }}
              transition={{ duration: 3 + i * 0.5, repeat: Infinity, delay: i * 0.3 }}
            />
          ))}
        </div>

        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 3, repeat: Infinity, ease: 'linear' }}
          className="mb-8 relative z-10"
        >
          <div
            className="w-20 h-20 rounded-full mx-auto flex items-center justify-center"
            style={{
              background: `conic-gradient(from 0deg, ${categoryPrimary}, #ffffff, ${categoryPrimary})`,
              padding: '3px',
            }}
          >
            <div className="w-full h-full rounded-full bg-black flex items-center justify-center">
              <Sparkles className="w-8 h-8" style={{ color: categoryPrimary }} />
            </div>
          </div>
        </motion.div>

        <h2 className="text-3xl font-bold mb-4 bg-gradient-to-r from-white to-gray-300 bg-clip-text text-transparent">
          ✨ {message}
        </h2>
        <p className="text-gray-300 text-lg mb-8">AI is working its magic...</p>

        <div className="mt-6 relative z-10">
          <div className="w-80 max-w-[80vw] bg-gray-800 rounded-full h-3 mx-auto overflow-hidden">
            <motion.div
              className="h-3 rounded-full"
              style={{
                background: `linear-gradient(90deg, ${categoryPrimary}, #ffffff, ${categoryPrimary})`,
              }}
              initial={{ width: '0%' }}
              animate={{ width: uploadProgress > 0 ? `${uploadProgress}%` : '100%' }}
              transition={{ duration: uploadProgress > 0 ? 0.3 : 4, ease: 'easeInOut' }}
            />
          </div>
          <p className="text-sm text-gray-400 mt-3">
            {uploadProgress > 0 && uploadProgress < 100
              ? `Uploading... ${uploadProgress}%`
              : 'Analyzing with advanced AI algorithms...'}
          </p>
        </div>

        {showSlow && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-8 relative z-10"
          >
            <p className="text-sm text-amber-300/90 mb-3">
              Taking longer than usual… your report is still being prepared.
            </p>
            <Button
              variant="outline"
              size="sm"
              onClick={onCancel}
              className="bg-white/10 border-white/30 text-white hover:bg-white/20"
            >
              Cancel
            </Button>
          </motion.div>
        )}
      </motion.div>
    </div>
  );
};
