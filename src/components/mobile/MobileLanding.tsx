
import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Star, Shield, Zap, Users, ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { MediKnoLogo } from './MediknoLogo';

interface MobileLandingProps {
  onGetStarted: () => void;
  onLogin: () => void;
}

export const MobileLanding = ({ onGetStarted, onLogin }: MobileLandingProps) => {
  const [showMore, setShowMore] = useState(false);

  const features = [
    {
      icon: Zap,
      title: "Instant Analysis",
      description: "Get results in seconds with our AI-powered scanning technology"
    },
    {
      icon: Shield,
      title: "Safety First",
      description: "Comprehensive safety checks and interaction warnings"
    },
    {
      icon: Users,
      title: "Trusted by Thousands",
      description: "Join 50,000+ users who trust Medikno for their health decisions"
    }
  ];

  const stats = [
    { number: "99.9%", label: "Accuracy" },
    { number: "50K+", label: "Users" },
    { number: "1M+", label: "Scans" },
    { number: "24/7", label: "Support" }
  ];

  return (
    <div className="min-h-screen bg-background">
      {/* Hero Section - Cleaned up gradients */}
      <div className="relative bg-card text-foreground overflow-hidden border-b border-border">
        {/* Minimal background elements */}
        <div className="absolute inset-0 opacity-5">
          <div className="absolute top-10 left-5 w-20 h-20 rounded-full border border-border" />
          <div className="absolute bottom-20 right-5 w-16 h-16 rounded-full border border-border" />
          <div className="absolute top-1/2 right-10 w-12 h-12 rounded-full border border-border" />
        </div>

        <div className="relative z-10 px-4 pt-16 pb-12 safe-area-pt">
          {/* Logo */}
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex justify-center mb-8"
          >
            <MediKnoLogo size="md" animated={true} />
          </motion.div>

          {/* Trust Badge */}
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="flex justify-center mb-6"
          >
            <div className="bg-muted/50 border border-border rounded-lg px-4 py-2 flex items-center space-x-2">
              {[...Array(5)].map((_, i) => (
                <Star key={i} className="w-3 h-3 text-warning fill-warning" />
              ))}
              <span className="text-body-sm font-medium text-foreground ml-2">Trusted by 50K+ users</span>
            </div>
          </motion.div>

          {/* Main Headline */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4 }}
            className="text-center mb-8"
          >
            <h1 className="hero-title mb-4">
              Your Personal
              <br />
              <span className="text-primary">Health Assistant</span>
            </h1>
            <p className="hero-subtitle px-4">
              Scan medicines, cosmetics, and more for instant AI-powered safety analysis and personalized recommendations
            </p>
          </motion.div>

          {/* Main CTA */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.6 }}
            className="flex flex-col space-y-3 px-4"
          >
            <Button
              onClick={onGetStarted}
              size="lg"
              className="w-full py-4 rounded-xl shadow-sm"
            >
              Start Free Analysis
              <ArrowRight className="ml-2 h-5 w-5" />
            </Button>
            
            <Button
              onClick={onLogin}
              variant="ghost"
              className="w-full py-3 text-muted-foreground hover:text-foreground"
            >
              Already have an account? Sign In
            </Button>
          </motion.div>

          {/* Quick Stats */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.8 }}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-8 px-4"
          >
            {stats.map((stat, index) => (
              <div key={index} className="text-center">
                <div className="text-heading-md font-bold text-foreground">{stat.number}</div>
                <div className="text-body-xs text-muted-foreground">{stat.label}</div>
              </div>
            ))}
          </motion.div>
        </div>

        {/* Scroll Indicator */}
        <motion.div
          animate={{ y: [0, 8, 0] }}
          transition={{ duration: 2, repeat: Infinity }}
          className="absolute bottom-4 left-1/2 transform -translate-x-1/2"
        >
          <ChevronDown className="w-6 h-6 text-muted-foreground" />
        </motion.div>
      </div>

      {/* Features Section */}
      <div className="px-4 py-12">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-center mb-8"
        >
          <h2 className="section-header mb-3">
            Why Choose Medikno?
          </h2>
          <p className="insight-text">
            Advanced AI technology meets healthcare expertise
          </p>
        </motion.div>

        <div className="space-y-4">
          {features.map((feature, index) => {
            const Icon = feature.icon;
            return (
              <motion.div
                key={index}
                initial={{ opacity: 0, x: -20 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                transition={{ delay: index * 0.1 }}
              >
                <Card className="card-minimal">
                  <CardContent className="p-4 flex items-start space-x-4">
                    <div className="w-12 h-12 bg-primary/10 rounded-xl flex items-center justify-center">
                      <Icon className="w-6 h-6 text-primary" />
                    </div>
                    <div className="flex-1">
                      <h3 className="card-title mb-1">{feature.title}</h3>
                      <p className="insight-text">{feature.description}</p>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            );
          })}
        </div>
      </div>

      {/* Expandable How It Works Section */}
      <div className="px-4 pb-12">
        <Button
          variant="ghost"
          onClick={() => setShowMore(!showMore)}
          className="w-full flex items-center justify-between p-4 bg-muted rounded-xl hover:bg-muted/80"
        >
          <span className="font-medium">How It Works</span>
          <motion.div
            animate={{ rotate: showMore ? 180 : 0 }}
            transition={{ duration: 0.2 }}
          >
            <ChevronDown className="w-5 h-5" />
          </motion.div>
        </Button>

        <motion.div
          initial={false}
          animate={{ height: showMore ? 'auto' : 0, opacity: showMore ? 1 : 0 }}
          transition={{ duration: 0.3 }}
          className="overflow-hidden"
        >
          <div className="pt-4 space-y-4">
            {[
              { step: "1", title: "Take a Photo", desc: "Scan any medicine, cosmetic, or health product" },
              { step: "2", title: "AI Analysis", desc: "Our AI analyzes ingredients and safety data" },
              { step: "3", title: "Get Results", desc: "Receive detailed reports and recommendations" }
            ].map((item, index) => (
              <div key={index} className="flex items-center space-x-4">
                <div className="w-8 h-8 bg-primary text-primary-foreground rounded-full flex items-center justify-center text-body-sm font-bold">
                  {item.step}
                </div>
                <div>
                  <div className="font-medium text-foreground">{item.title}</div>
                  <div className="insight-text">{item.desc}</div>
                </div>
              </div>
            ))}
          </div>
        </motion.div>
      </div>

      {/* Bottom CTA */}
      <div className="px-4 pb-8 safe-area-pb">
        <Card className="bg-primary text-primary-foreground border-0">
          <CardContent className="p-6 text-center">
            <h3 className="text-heading-lg font-bold mb-2">Ready to Get Started?</h3>
            <p className="text-primary-foreground/90 mb-4">Join thousands of users making smarter health decisions</p>
            <Button
              onClick={onGetStarted}
              className="w-full bg-background text-primary hover:bg-background/90 font-semibold"
            >
              Start Your First Scan
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};
