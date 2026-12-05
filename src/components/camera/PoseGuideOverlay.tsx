import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

export type PoseType = 
  | 'front' 
  | 'left_profile' 
  | 'right_profile' 
  | 'left_45' 
  | 'right_45' 
  | 'looking_up' 
  | 'looking_down'
  | 'crown'
  | 'back';

interface PoseGuideOverlayProps {
  pose: PoseType;
  isActive: boolean;
  onPoseCaptured?: () => void;
}

const POSE_CONFIG: Record<PoseType, {
  label: string;
  instruction: string;
  icon: string;
  silhouette: 'face_front' | 'face_side' | 'face_angle' | 'face_up' | 'face_down' | 'head_top' | 'head_back';
}> = {
  front: {
    label: 'Front View',
    instruction: 'Look directly at the camera with a neutral expression',
    icon: '👤',
    silhouette: 'face_front',
  },
  left_profile: {
    label: 'Left Profile',
    instruction: 'Turn your head 90° to the left',
    icon: '👤',
    silhouette: 'face_side',
  },
  right_profile: {
    label: 'Right Profile',
    instruction: 'Turn your head 90° to the right',
    icon: '👤',
    silhouette: 'face_side',
  },
  left_45: {
    label: 'Left 45°',
    instruction: 'Turn slightly left, three-quarter view',
    icon: '👤',
    silhouette: 'face_angle',
  },
  right_45: {
    label: 'Right 45°',
    instruction: 'Turn slightly right, three-quarter view',
    icon: '👤',
    silhouette: 'face_angle',
  },
  looking_up: {
    label: 'Looking Up',
    instruction: 'Tilt your chin up to show neck and jawline',
    icon: '🔼',
    silhouette: 'face_up',
  },
  looking_down: {
    label: 'Looking Down',
    instruction: 'Tilt your head down to show scalp and hairline',
    icon: '🔽',
    silhouette: 'face_down',
  },
  crown: {
    label: 'Crown View',
    instruction: 'Tilt head forward to show top of head',
    icon: '⬆️',
    silhouette: 'head_top',
  },
  back: {
    label: 'Back View',
    instruction: 'Turn around to show back of head',
    icon: '🔙',
    silhouette: 'head_back',
  },
};

const SilhouetteGuide = ({ type, isActive }: { type: string; isActive: boolean }) => {
  const accentColor = '#10B981'; // Green accent for skin analysis

  const renderSilhouette = () => {
    switch (type) {
      case 'face_front':
        return (
          <svg viewBox="0 0 200 280" className="w-full h-full">
            {/* Face outline */}
            <ellipse 
              cx="100" cy="120" rx="60" ry="80" 
              fill="none" 
              stroke={accentColor}
              strokeWidth="2"
              strokeDasharray="8 4"
            />
            {/* Eye guides */}
            <line x1="70" y1="100" x2="90" y2="100" stroke={accentColor} strokeWidth="1.5" />
            <line x1="110" y1="100" x2="130" y2="100" stroke={accentColor} strokeWidth="1.5" />
            {/* Nose guide */}
            <line x1="100" y1="110" x2="100" y2="130" stroke={accentColor} strokeWidth="1.5" />
            {/* Mouth guide */}
            <line x1="85" y1="150" x2="115" y2="150" stroke={accentColor} strokeWidth="1.5" />
            {/* Center alignment line */}
            <line x1="100" y1="30" x2="100" y2="50" stroke={accentColor} strokeWidth="1" strokeDasharray="4 2" />
            <line x1="100" y1="190" x2="100" y2="210" stroke={accentColor} strokeWidth="1" strokeDasharray="4 2" />
          </svg>
        );
      
      case 'face_side':
        return (
          <svg viewBox="0 0 200 280" className="w-full h-full">
            {/* Profile outline */}
            <path 
              d="M 120,40 C 150,50 160,80 160,100 C 160,130 155,150 140,170 C 130,185 115,195 100,200 L 100,180 C 100,170 90,165 80,180 C 75,190 70,195 60,200 L 60,40 Z"
              fill="none" 
              stroke={accentColor}
              strokeWidth="2"
              strokeDasharray="8 4"
            />
            {/* Eye guide */}
            <circle cx="130" cy="100" r="5" fill="none" stroke={accentColor} strokeWidth="1.5" />
            {/* Nose tip */}
            <circle cx="160" cy="130" r="3" fill={accentColor} />
          </svg>
        );

      case 'face_angle':
        return (
          <svg viewBox="0 0 200 280" className="w-full h-full">
            {/* 3/4 view outline */}
            <ellipse 
              cx="110" cy="120" rx="55" ry="75" 
              fill="none" 
              stroke={accentColor}
              strokeWidth="2"
              strokeDasharray="8 4"
              transform="rotate(-15 110 120)"
            />
            {/* Eye guides */}
            <line x1="80" y1="100" x2="100" y2="98" stroke={accentColor} strokeWidth="1.5" />
            <line x1="120" y1="95" x2="135" y2="93" stroke={accentColor} strokeWidth="1.5" />
            {/* Nose guide */}
            <circle cx="140" cy="120" r="4" fill={accentColor} />
          </svg>
        );

      case 'face_up':
        return (
          <svg viewBox="0 0 200 280" className="w-full h-full">
            {/* Looking up outline */}
            <ellipse 
              cx="100" cy="140" rx="60" ry="70" 
              fill="none" 
              stroke={accentColor}
              strokeWidth="2"
              strokeDasharray="8 4"
            />
            {/* Jawline emphasis */}
            <path 
              d="M 50,160 Q 100,200 150,160"
              fill="none" 
              stroke={accentColor}
              strokeWidth="2"
            />
            {/* Up arrow */}
            <polygon points="100,30 90,50 110,50" fill={accentColor} />
          </svg>
        );

      case 'face_down':
        return (
          <svg viewBox="0 0 200 280" className="w-full h-full">
            {/* Looking down outline - shows more of hairline */}
            <ellipse 
              cx="100" cy="100" rx="70" ry="60" 
              fill="none" 
              stroke={accentColor}
              strokeWidth="2"
              strokeDasharray="8 4"
            />
            {/* Hairline arc */}
            <path 
              d="M 40,80 Q 100,40 160,80"
              fill="none" 
              stroke={accentColor}
              strokeWidth="2"
            />
            {/* Down arrow */}
            <polygon points="100,200 90,180 110,180" fill={accentColor} />
          </svg>
        );

      case 'head_top':
        return (
          <svg viewBox="0 0 200 280" className="w-full h-full">
            {/* Crown view - top of head circle */}
            <circle 
              cx="100" cy="120" r="70" 
              fill="none" 
              stroke={accentColor}
              strokeWidth="2"
              strokeDasharray="8 4"
            />
            {/* Radial lines for scalp zones */}
            <line x1="100" y1="50" x2="100" y2="70" stroke={accentColor} strokeWidth="1" />
            <line x1="100" y1="170" x2="100" y2="190" stroke={accentColor} strokeWidth="1" />
            <line x1="30" y1="120" x2="50" y2="120" stroke={accentColor} strokeWidth="1" />
            <line x1="150" y1="120" x2="170" y2="120" stroke={accentColor} strokeWidth="1" />
            {/* Center point */}
            <circle cx="100" cy="120" r="5" fill={accentColor} />
          </svg>
        );

      case 'head_back':
        return (
          <svg viewBox="0 0 200 280" className="w-full h-full">
            {/* Back of head outline */}
            <ellipse 
              cx="100" cy="110" rx="55" ry="70" 
              fill="none" 
              stroke={accentColor}
              strokeWidth="2"
              strokeDasharray="8 4"
            />
            {/* Neck */}
            <path 
              d="M 70,170 L 70,200 L 130,200 L 130,170"
              fill="none" 
              stroke={accentColor}
              strokeWidth="2"
              strokeDasharray="8 4"
            />
            {/* Back arrow indicator */}
            <text x="100" y="250" textAnchor="middle" fill={accentColor} fontSize="14">← Back →</text>
          </svg>
        );

      default:
        return null;
    }
  };

  return (
    <motion.div 
      className="w-48 h-64"
      animate={isActive ? { opacity: [0.5, 1, 0.5] } : { opacity: 0.5 }}
      transition={{ duration: 2, repeat: Infinity }}
    >
      {renderSilhouette()}
    </motion.div>
  );
};

export const PoseGuideOverlay = ({ pose, isActive, onPoseCaptured }: PoseGuideOverlayProps) => {
  const config = POSE_CONFIG[pose];

  return (
    <div className="absolute inset-0 pointer-events-none flex flex-col">
      {/* Top instruction bar */}
      <motion.div 
        initial={{ y: -50, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        className="bg-black/60 backdrop-blur-sm px-4 py-3 text-center"
      >
        <p className="text-white font-medium text-lg">{config.label}</p>
        <p className="text-white/80 text-sm">{config.instruction}</p>
      </motion.div>

      {/* Center silhouette guide */}
      <div className="flex-1 flex items-center justify-center">
        <SilhouetteGuide type={config.silhouette} isActive={isActive} />
      </div>

      {/* Alignment indicators */}
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
        {/* Corner brackets */}
        <div className="relative w-56 h-72">
          <div className="absolute top-0 left-0 w-8 h-8 border-l-2 border-t-2 border-scoring-excellent/60" />
          <div className="absolute top-0 right-0 w-8 h-8 border-r-2 border-t-2 border-scoring-excellent/60" />
          <div className="absolute bottom-0 left-0 w-8 h-8 border-l-2 border-b-2 border-scoring-excellent/60" />
          <div className="absolute bottom-0 right-0 w-8 h-8 border-r-2 border-b-2 border-scoring-excellent/60" />
        </div>
      </div>

      {/* Bottom pose indicator */}
      <motion.div 
        initial={{ y: 50, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        className="bg-black/60 backdrop-blur-sm px-4 py-2"
      >
        <div className="flex items-center justify-center gap-2">
          <span className="text-2xl">{config.icon}</span>
          <span className="text-white/80 text-sm">Position your head as shown</span>
        </div>
      </motion.div>
    </div>
  );
};

export const STANDARD_FACIAL_POSES: PoseType[] = [
  'front',
  'left_45',
  'right_45',
  'left_profile',
  'right_profile',
];

export const FULL_FACIAL_POSES: PoseType[] = [
  'front',
  'left_45',
  'right_45',
  'left_profile',
  'right_profile',
  'looking_up',
  'looking_down',
];

export const HAIR_POSES: PoseType[] = [
  'front',
  'left_profile',
  'right_profile',
  'crown',
  'back',
];

export default PoseGuideOverlay;
