import React from 'react';
import { motion } from 'framer-motion';
import { 
  Users, 
  Calendar, 
  FileText, 
  Activity, 
  Syringe, 
  Clock, 
  Search,
  FolderOpen,
  Inbox,
  Heart
} from 'lucide-react';

type IllustrationType = 
  | 'no-patients' 
  | 'no-sessions' 
  | 'no-appointments' 
  | 'no-procedures'
  | 'no-results'
  | 'no-files'
  | 'empty-inbox'
  | 'no-activity';

interface EmptyStateIllustrationProps {
  type: IllustrationType;
  title: string;
  description?: string;
  className?: string;
}

const illustrationConfig: Record<IllustrationType, { icon: React.ElementType; color: string; bgColor: string }> = {
  'no-patients': { icon: Users, color: 'text-primary', bgColor: 'bg-primary/10' },
  'no-sessions': { icon: FileText, color: 'text-scoring-good', bgColor: 'bg-scoring-good/10' },
  'no-appointments': { icon: Calendar, color: 'text-category-cosmetic', bgColor: 'bg-category-cosmetic/10' },
  'no-procedures': { icon: Syringe, color: 'text-category-medicine', bgColor: 'bg-category-medicine/10' },
  'no-results': { icon: Search, color: 'text-muted-foreground', bgColor: 'bg-muted' },
  'no-files': { icon: FolderOpen, color: 'text-scoring-average', bgColor: 'bg-scoring-average/10' },
  'empty-inbox': { icon: Inbox, color: 'text-muted-foreground', bgColor: 'bg-muted' },
  'no-activity': { icon: Activity, color: 'text-category-skin', bgColor: 'bg-category-skin/10' }
};

export const EmptyStateIllustration: React.FC<EmptyStateIllustrationProps> = ({
  type,
  title,
  description,
  className = ''
}) => {
  const config = illustrationConfig[type];
  const Icon = config.icon;

  return (
    <div className={`flex flex-col items-center justify-center text-center py-12 px-6 ${className}`}>
      {/* Animated illustration container */}
      <motion.div 
        className="relative mb-6"
        initial={{ scale: 0.8, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.4, ease: 'easeOut' }}
      >
        {/* Background circles */}
        <motion.div 
          className={`absolute inset-0 ${config.bgColor} rounded-full blur-xl`}
          animate={{ 
            scale: [1, 1.1, 1],
            opacity: [0.3, 0.5, 0.3]
          }}
          transition={{ 
            duration: 3, 
            repeat: Infinity,
            ease: 'easeInOut'
          }}
          style={{ width: '120px', height: '120px', left: '-10px', top: '-10px' }}
        />
        
        {/* Decorative rings */}
        <motion.div 
          className={`absolute rounded-full border-2 ${config.color.replace('text-', 'border-')}/20`}
          style={{ width: '100px', height: '100px', left: '0', top: '0' }}
          animate={{ rotate: 360 }}
          transition={{ duration: 20, repeat: Infinity, ease: 'linear' }}
        />
        <motion.div 
          className={`absolute rounded-full border ${config.color.replace('text-', 'border-')}/10`}
          style={{ width: '120px', height: '120px', left: '-10px', top: '-10px' }}
          animate={{ rotate: -360 }}
          transition={{ duration: 30, repeat: Infinity, ease: 'linear' }}
        />

        {/* Main icon container */}
        <motion.div 
          className={`relative w-24 h-24 ${config.bgColor} rounded-2xl flex items-center justify-center shadow-lg`}
          whileHover={{ scale: 1.05 }}
          transition={{ type: 'spring', stiffness: 400 }}
        >
          <Icon className={`w-12 h-12 ${config.color}`} />
          
          {/* Floating sparkles */}
          <motion.div
            className="absolute -top-2 -right-2"
            animate={{ 
              y: [-2, 2, -2],
              rotate: [0, 10, 0]
            }}
            transition={{ duration: 2, repeat: Infinity }}
          >
            <Heart className="w-4 h-4 text-scoring-average fill-scoring-average" />
          </motion.div>
        </motion.div>
      </motion.div>

      {/* Text content */}
      <motion.h3 
        className="text-lg font-semibold text-foreground mb-2"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
      >
        {title}
      </motion.h3>
      
      {description && (
        <motion.p 
          className="text-sm text-muted-foreground max-w-xs leading-relaxed"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
        >
          {description}
        </motion.p>
      )}
    </div>
  );
};
