
import React from 'react';
import { motion } from 'framer-motion';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { X, Clock } from 'lucide-react';
import { PiLightningDuotone, PiShieldCheckDuotone, PiSealCheckDuotone, PiWarningDuotone, PiTrendDownDuotone } from 'react-icons/pi';
import { HiClock } from 'react-icons/hi2';

export const ComparisonTable = () => {
  const comparisonData = [{
    feature: "Analysis Speed",
    medikno: {
      value: "30 seconds",
      icon: <PiLightningDuotone className="w-4 h-4" />,
      available: true
    },
    manual: {
      value: "2-3 hours",
      icon: <HiClock className="w-4 h-4" />,
      available: false
    },
    none: {
      value: "Never",
      icon: <X className="w-4 h-4" />,
      available: false
    }
  }, {
    feature: "Ingredient Safety Check",
    medikno: {
      value: "AI-Powered",
      icon: <PiShieldCheckDuotone className="w-4 h-4" />,
      available: true
    },
    manual: {
      value: "Basic only",
      icon: <PiWarningDuotone className="w-4 h-4" />,
      available: false
    },
    none: {
      value: "No protection",
      icon: <X className="w-4 h-4" />,
      available: false
    }
  }, {
    feature: "Drug Interactions",
    medikno: {
      value: "Comprehensive",
      icon: <PiSealCheckDuotone className="w-4 h-4" />,
      available: true
    },
    manual: {
      value: "Limited",
      icon: <PiWarningDuotone className="w-4 h-4" />,
      available: false
    },
    none: {
      value: "Unknown risks",
      icon: <X className="w-4 h-4" />,
      available: false
    }
  }, {
    feature: "Counterfeit Detection",
    medikno: {
      value: "AI-powered",
      icon: <PiSealCheckDuotone className="w-4 h-4" />,
      available: true
    },
    manual: {
      value: "Impossible",
      icon: <X className="w-4 h-4" />,
      available: false
    },
    none: {
      value: "High risk",
      icon: <PiTrendDownDuotone className="w-4 h-4" />,
      available: false
    }
  }, {
    feature: "Personalized Warnings",
    medikno: {
      value: "Custom alerts",
      icon: <PiSealCheckDuotone className="w-4 h-4" />,
      available: true
    },
    manual: {
      value: "Generic info",
      icon: <PiWarningDuotone className="w-4 h-4" />,
      available: false
    },
    none: {
      value: "No warnings",
      icon: <X className="w-4 h-4" />,
      available: false
    }
  }, {
    feature: "Cost",
    medikno: {
      value: "Free",
      icon: <PiSealCheckDuotone className="w-4 h-4" />,
      available: true
    },
    manual: {
      value: "Time + effort",
      icon: <HiClock className="w-4 h-4" />,
      available: false
    },
    none: {
      value: "Health risks",
      icon: <PiWarningDuotone className="w-4 h-4" />,
      available: false
    }
  }];

  return (
    <section className="py-6 bg-background">
      <div className="container mx-auto px-4">
        <motion.div 
          initial={{ opacity: 0, y: 30 }} 
          whileInView={{ opacity: 1, y: 0 }} 
          viewport={{ once: true }} 
          className="text-center mb-6"
        >
          <h2 className="text-2xl md:text-3xl font-bold mb-4 text-neutral-900 px-4">
            Why Choose MediKno Over 
            <span className="text-emerald-600"> Manual Research?</span>
          </h2>
          <p className="text-base text-neutral-600 max-w-3xl mx-auto px-4 leading-relaxed">
            See how our AI-powered analysis compares to manual research or taking no action at all
          </p>
        </motion.div>

        <div className="max-w-5xl mx-auto px-4">
          <Card className="border-border shadow-lg overflow-hidden">
            <CardHeader className="bg-neutral-50 border-b border-border p-4 md:p-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 md:gap-4">
                <div></div>
                <CardTitle className="text-center">
                  <div className="flex flex-col items-center">
                    <div className="w-8 h-8 md:w-12 md:h-12 bg-emerald-600 rounded-lg md:rounded-xl flex items-center justify-center mb-2">
                      <PiShieldCheckDuotone className="w-4 h-4 md:w-6 md:h-6 text-white" />
                    </div>
                    <span className="text-body-md md:text-heading-lg text-emerald-700">
                      MediKno
                    </span>
                    <span className="text-body-xs md:text-body-sm text-neutral-500">AI Analysis</span>
                  </div>
                </CardTitle>
                <CardTitle className="text-center">
                  <div className="flex flex-col items-center">
                    <div className="w-8 h-8 md:w-12 md:h-12 bg-neutral-400 rounded-lg md:rounded-xl flex items-center justify-center mb-2">
                      <HiClock className="w-4 h-4 md:w-6 md:h-6 text-white" />
                    </div>
                    <span className="text-body-md md:text-heading-lg text-neutral-700">Manual</span>
                    <span className="text-body-xs md:text-body-sm text-neutral-500">Research</span>
                  </div>
                </CardTitle>
                <CardTitle className="text-center">
                  <div className="flex flex-col items-center">
                    <div className="w-8 h-8 md:w-12 md:h-12 bg-neutral-700 rounded-lg md:rounded-xl flex items-center justify-center mb-2">
                      <X className="w-4 h-4 md:w-6 md:h-6 text-white" />
                    </div>
                    <span className="text-body-sm md:text-heading-lg text-neutral-800">No Analysis</span>
                    <span className="text-body-xs md:text-body-sm text-neutral-500">Take Risks</span>
                  </div>
                </CardTitle>
              </div>
            </CardHeader>
            
            <CardContent className="p-0">
              {comparisonData.map((row, index) => (
                <motion.div 
                  key={index}
                  initial={{ opacity: 0, x: -20 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: index * 0.1 }}
                  className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 md:gap-4 p-3 md:p-4 border-b border-border last:border-b-0 hover:bg-neutral-50 transition-colors ${index % 2 === 0 ? 'bg-background' : 'bg-neutral-25'}`}
                >
                  <div className="flex items-center">
                    <span className="text-xs md:text-sm font-medium text-neutral-800">{row.feature}</span>
                  </div>
                  
                  <div className="flex items-center justify-center">
                    <div className="flex items-center gap-1 md:gap-2 bg-emerald-50 text-emerald-700 px-2 md:px-3 py-1 md:py-2 rounded-lg border border-emerald-200">
                      <PiSealCheckDuotone className="w-3 h-3 md:w-4 md:h-4" />
                      <span className="text-body-xs md:text-body-sm font-medium">{row.medikno.value}</span>
                    </div>
                  </div>
                  
                  <div className="flex items-center justify-center">
                    <div className="flex items-center gap-1 md:gap-2 bg-neutral-100 text-neutral-700 px-2 md:px-3 py-1 md:py-2 rounded-lg border border-neutral-200">
                      {row.manual.icon}
                      <span className="text-body-xs md:text-body-sm">{row.manual.value}</span>
                    </div>
                  </div>
                  
                  <div className="flex items-center justify-center">
                    <div className="flex items-center gap-1 md:gap-2 bg-neutral-200 text-neutral-800 px-2 md:px-3 py-1 md:py-2 rounded-lg border border-neutral-300">
                      {row.none.icon}
                      <span className="text-body-xs md:text-body-sm">{row.none.value}</span>
                    </div>
                  </div>
                </motion.div>
              ))}
            </CardContent>
          </Card>

          {/* Bottom CTA */}
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mt-6 md:mt-8"
          >
            <Card className="bg-gradient-to-r from-emerald-50 to-emerald-100/50 border-emerald-200">
              <CardContent className="p-6 md:p-8">
                <h3 className="text-heading-lg md:text-heading-xl text-neutral-900 mb-4">
                  Ready to Make the Smart Choice?
                </h3>
                <p className="text-body-md text-neutral-600 mb-6">
                  Join thousands of users who chose protection over risk
                </p>
                <motion.button 
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white px-6 md:px-8 py-3 md:py-4 rounded-xl font-semibold text-body-md md:text-body-lg shadow-lg hover:shadow-xl transition-all duration-300"
                >
                  Start Your Free Analysis - Choose Safety
                </motion.button>
                <div className="flex flex-wrap items-center justify-center gap-4 md:gap-6 mt-6 text-body-xs md:text-body-sm text-neutral-600">
                  <div className="flex items-center gap-1">
                    <PiSealCheckDuotone className="w-3 h-3 md:w-4 md:h-4 text-emerald-600" />
                    Free forever
                  </div>
                  <div className="flex items-center gap-1">
                    <PiSealCheckDuotone className="w-3 h-3 md:w-4 md:h-4 text-emerald-600" />
                    30-second results
                  </div>
                  <div className="flex items-center gap-1">
                    <PiSealCheckDuotone className="w-3 h-3 md:w-4 md:h-4 text-emerald-600" />
                    No signup required
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        </div>
      </div>
    </section>
  );
};
