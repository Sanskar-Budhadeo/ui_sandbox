import React from 'react';
import { motion } from 'framer-motion';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useNavigate } from 'react-router-dom';
import { EmptyState } from './dashboardUtils';

interface EmptyStateCardProps {
  emptyState: EmptyState;
}

export const EmptyStateCard = ({ emptyState }: EmptyStateCardProps) => {
  const navigate = useNavigate();
  
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.3 }}
    >
      <Card className="glass-card border-border/40 hover:border-primary/20 transition-all duration-300">
        <CardContent className="flex flex-col items-center justify-center py-16 px-6 text-center">
          <div className="w-20 h-20 bg-gradient-to-br from-primary/10 to-accent/10 rounded-2xl flex items-center justify-center mb-6">
            <div className="w-10 h-10 bg-gradient-to-br from-primary/20 to-accent/20 rounded-xl" />
          </div>
          <h3 className="text-xl font-bold mb-3 text-foreground">{emptyState.title}</h3>
          <p className="text-muted-foreground mb-8 max-w-md leading-relaxed">
            {emptyState.description}
          </p>
          <Button 
            onClick={() => navigate(emptyState.ctaLink)}
            size="lg"
            className="gap-2 shadow-md hover:shadow-lg transition-all duration-300"
          >
            {emptyState.ctaText}
          </Button>
        </CardContent>
      </Card>
    </motion.div>
  );
};
