import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Clock, Timer } from 'lucide-react';

interface CountdownTimerProps {
  totalSeconds: number;
  onComplete?: () => void;
  isActive: boolean;
  stage: 'uploading' | 'analyzing' | 'finalizing';
}

export const CountdownTimer: React.FC<CountdownTimerProps> = ({ 
  totalSeconds, 
  onComplete, 
  isActive,
  stage 
}) => {
  const [secondsLeft, setSecondsLeft] = useState(totalSeconds);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  useEffect(() => {
    if (!isActive) {
      setSecondsLeft(totalSeconds);
      setElapsedSeconds(0);
      return;
    }

    const interval = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          onComplete?.();
          return 0;
        }
        return prev - 1;
      });
      
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);

    return () => clearInterval(interval);
  }, [isActive, totalSeconds, onComplete]);

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const progress = ((totalSeconds - secondsLeft) / totalSeconds) * 100;
  
  // Color changes based on remaining time
  const getTimerColor = () => {
    const percentRemaining = (secondsLeft / totalSeconds) * 100;
    if (percentRemaining > 60) return '#10B981'; // Green
    if (percentRemaining > 30) return '#F59E0B'; // Yellow
    return '#EF4444'; // Red
  };

  const getStageMessage = () => {
    switch (stage) {
      case 'uploading':
        return 'Uploading images to secure server...';
      case 'analyzing':
        return 'AI performing detailed facial analysis...';
      case 'finalizing':
        return 'Generating comprehensive report...';
      default:
        return 'Processing...';
    }
  };

  if (!isActive) return null;

  return (
    <div className="w-full max-w-sm mx-auto">
      {/* Circular Progress Ring */}
      <div className="relative w-32 h-32 mx-auto mb-6">
        <svg className="w-32 h-32 transform -rotate-90" viewBox="0 0 120 120">
          {/* Background circle */}
          <circle
            cx="60"
            cy="60"
            r="54"
            stroke="currentColor"
            strokeWidth="8"
            fill="transparent"
            className="text-gray-200"
          />
          {/* Progress circle */}
          <motion.circle
            cx="60"
            cy="60"
            r="54"
            stroke={getTimerColor()}
            strokeWidth="8"
            fill="transparent"
            strokeLinecap="round"
            strokeDasharray={339.292} // 2 * π * 54
            strokeDashoffset={339.292 - (progress / 100) * 339.292}
            className="transition-all duration-1000 ease-out"
          />
        </svg>
        
        {/* Time display in center */}
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <Timer 
            className="w-6 h-6 mb-1 text-gray-600" 
            style={{ color: getTimerColor() }}
          />
          <div 
            className="text-xl font-bold"
            style={{ color: getTimerColor() }}
          >
            {formatTime(secondsLeft)}
          </div>
          <div className="text-xs text-gray-500">remaining</div>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="w-full bg-gray-200 rounded-full h-2 mb-4">
        <motion.div
          className="h-2 rounded-full transition-all duration-1000 ease-out"
          style={{ 
            width: `${progress}%`,
            backgroundColor: getTimerColor()
          }}
          initial={{ width: 0 }}
          animate={{ width: `${progress}%` }}
        />
      </div>

      {/* Stage Information */}
      <div className="text-center">
        <div className="flex items-center justify-center gap-2 mb-2">
          <Clock className="w-4 h-4 text-gray-500" />
          <span className="text-sm font-medium text-gray-700">
            Analysis in Progress
          </span>
        </div>
        <p className="text-xs text-gray-600 mb-2">
          {getStageMessage()}
        </p>
        <p className="text-xs text-gray-500">
          Estimated completion: {formatTime(secondsLeft)}
        </p>
      </div>

      {/* Pulsing indicator */}
      <motion.div
        className="flex justify-center mt-4"
        animate={{ opacity: [0.5, 1, 0.5] }}
        transition={{ duration: 2, repeat: Infinity }}
      >
        <div className="flex space-x-1">
          {[...Array(3)].map((_, i) => (
            <motion.div
              key={i}
              className="w-2 h-2 rounded-full"
              style={{ backgroundColor: getTimerColor() }}
              animate={{ scale: [1, 1.2, 1] }}
              transition={{
                duration: 1.5,
                repeat: Infinity,
                delay: i * 0.2
              }}
            />
          ))}
        </div>
      </motion.div>
    </div>
  );
};