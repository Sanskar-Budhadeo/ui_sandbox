
import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { MediKnoLogo } from './MediknoLogo';

interface SplashScreenProps {
  onComplete: () => void;
}

const brandLetters = 'MediKno'.split('');

export const SplashScreen = ({ onComplete }: SplashScreenProps) => {
  const [isComplete, setIsComplete] = useState(false);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const progressTimer = setInterval(() => {
      setProgress(prev => {
        if (prev >= 100) {
          clearInterval(progressTimer);
          return 100;
        }
        return prev + 4;
      });
    }, 28);

    const completeTimer = setTimeout(() => {
      setIsComplete(true);
      setTimeout(onComplete, 350);
    }, 1400);

    return () => {
      clearInterval(progressTimer);
      clearTimeout(completeTimer);
    };
  }, [onComplete]);

  // Circular progress ring values
  const ringSize = 160;
  const center = ringSize / 2;
  const radius = 68;
  const strokeWidth = 3;
  const circumference = radius * 2 * Math.PI;
  const strokeDashoffset = circumference - (progress / 100) * circumference;

  return (
    <AnimatePresence>
      {!isComplete && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, scale: 0.9 }}
          transition={{ duration: 0.5 }}
          className="fixed inset-0 z-toast flex items-center justify-center overflow-hidden"
          style={{
            background: 'linear-gradient(135deg, #0a0a0a 0%, #171717 40%, #1a1a1a 60%, #171717 80%, #0a0a0a 100%)',
          }}
        >
          {/* Radial pulse rings */}
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            {[0, 1, 2].map((i) => (
              <motion.div
                key={i}
                className="absolute rounded-full border border-white/10"
                initial={{ width: 120, height: 120, opacity: 0.3 }}
                animate={{
                  width: [120, 400],
                  height: [120, 400],
                  opacity: [0.2, 0],
                }}
                transition={{
                  duration: 2.5,
                  repeat: Infinity,
                  delay: i * 0.8,
                  ease: 'easeOut',
                }}
              />
            ))}
          </div>

          {/* Subtle ambient glow */}
          <motion.div
            animate={{ opacity: [0.05, 0.12, 0.05] }}
            transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
            className="absolute w-96 h-96 rounded-full blur-3xl"
            style={{ background: 'radial-gradient(circle, rgba(139,92,246,0.2), transparent)' }}
          />

          {/* Main Content */}
          <div className="text-center relative z-10 px-8 flex flex-col items-center">
            {/* Logo with circular progress ring */}
            <motion.div
              initial={{ scale: 0, rotate: -180, opacity: 0 }}
              animate={{ scale: 1, rotate: 0, opacity: 1 }}
              transition={{ duration: 1, type: 'spring', bounce: 0.3, delay: 0.1 }}
              className="relative mb-10"
            >
              {/* SVG ring around logo */}
              <svg
                width={ringSize}
                height={ringSize}
                className="absolute inset-0 -rotate-90"
              >
                {/* Track */}
                <circle
                  cx={center}
                  cy={center}
                  r={radius}
                  fill="none"
                  stroke="rgba(255,255,255,0.08)"
                  strokeWidth={strokeWidth}
                />
                {/* Progress */}
                <motion.circle
                  cx={center}
                  cy={center}
                  r={radius}
                  fill="none"
                  stroke="url(#progressGradient)"
                  strokeWidth={strokeWidth}
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset}
                  initial={{ strokeDashoffset: circumference }}
                  className="transition-all duration-300 ease-out"
                />
                <defs>
                  <linearGradient id="progressGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#8b5cf6" />
                    <stop offset="50%" stopColor="#3b82f6" />
                    <stop offset="100%" stopColor="#10b981" />
                  </linearGradient>
                </defs>
              </svg>

              {/* Logo centered inside ring */}
              <div className="flex items-center justify-center" style={{ width: ringSize, height: ringSize }}>
                <motion.div
                  animate={{
                    boxShadow: [
                      '0 0 20px rgba(139,92,246,0.15)',
                      '0 0 40px rgba(139,92,246,0.25)',
                      '0 0 20px rgba(139,92,246,0.15)',
                    ],
                  }}
                  transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
                  className="rounded-full p-3 bg-white"
                >
                  <MediKnoLogo size="lg" animated={true} />
                </motion.div>
              </div>
            </motion.div>

            {/* Brand Name - Letter by letter reveal */}
            <div className="mb-4 flex justify-center overflow-hidden">
              {brandLetters.map((letter, i) => (
                <motion.span
                  key={i}
                  initial={{ y: 40, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{
                    delay: 0.6 + i * 0.08,
                    duration: 0.5,
                    type: 'spring',
                    bounce: 0.3,
                  }}
                  className="text-5xl font-bold text-white inline-block"
                >
                  {letter}
                </motion.span>
              ))}
            </div>

            {/* Shimmer line */}
            <motion.div
              initial={{ width: 0, opacity: 0 }}
              animate={{ width: '50%', opacity: 1 }}
              transition={{ delay: 1.2, duration: 0.6 }}
              className="h-px bg-gradient-to-r from-transparent via-white/40 to-transparent mx-auto mb-4"
            />

            {/* Tagline */}
            <motion.p
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 1.4, duration: 0.5 }}
              className="text-white/70 text-lg font-medium tracking-widest uppercase"
              style={{ letterSpacing: '0.2em' }}
            >
              Know Before You Use
            </motion.p>
          </div>

          {/* Bottom - Powered by */}
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 1.8, duration: 0.5 }}
            className="absolute bottom-8 left-0 right-0 text-center text-white/40 text-sm"
          >
            Powered by Advanced AI
          </motion.p>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
