
import React from 'react';
import { marked } from 'marked';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Sparkles, X, CheckCircle2, Eye } from 'lucide-react';
import { motion } from 'framer-motion';
import { Badge } from '@/components/ui/badge';
import { SafeMarkdown } from '@/components/ui/SafeMarkdown';

interface ReportExplanationDialogProps {
  isOpen: boolean;
  onClose: () => void;
  explanation: string;
  reportName: string;
}

export const ReportExplanationDialog: React.FC<ReportExplanationDialogProps> = ({
  isOpen,
  onClose,
  explanation,
  reportName
}) => {
  // Use SafeHtml for explanation content
  const htmlContent = explanation || 'No explanation available.';

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-xl">
            <Sparkles className="w-5 h-5 text-blue-600" />
            AI Report Analysis: {reportName}
          </DialogTitle>
          <DialogDescription className="flex items-center gap-2">
            <span>Personalized explanation powered by advanced AI</span>
            <Badge variant="secondary" className="bg-green-100 text-green-700">
              <CheckCircle2 className="w-3 h-3 mr-1" />
              Analysis Complete
            </Badge>
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6">
          {/* Status */}
          <div className="flex items-center gap-2 p-4 bg-gray-50 rounded-lg">
            <div className="flex items-center gap-2 text-sm text-gray-600">
              <CheckCircle2 className="w-4 h-4 text-green-600" />
              <span>Analysis complete and ready to view</span>
            </div>
          </div>

          {/* Explanation Text - Now renders HTML */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="prose prose-gray max-w-none"
          >
            <div className="bg-white rounded-lg border border-gray-200 p-4">
              <div className="flex items-center gap-2 mb-4 pb-2 border-b border-gray-100">
                <Eye className="w-5 h-5 text-gray-600" />
                <h3 className="text-lg font-semibold text-gray-800">
                  Your Personalized Report Explanation
                </h3>
              </div>
              <SafeMarkdown 
                content={htmlContent}
                className="prose prose-gray max-w-none text-gray-700 leading-relaxed"
              />
            </div>
          </motion.div>

          {/* Disclaimer */}
          <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
            <div className="flex items-start gap-3">
              <div className="bg-amber-100 rounded-full p-1">
                <Sparkles className="w-4 h-4 text-amber-600" />
              </div>
              <div className="text-sm text-amber-800">
                <p className="font-medium mb-1">Important Disclaimer</p>
                <p>
                  This AI analysis is for informational purposes only and should not replace professional medical advice. 
                  Always consult with qualified healthcare providers for medical decisions and treatment plans.
                </p>
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="flex justify-end items-center pt-4 border-t">
            <Button onClick={onClose} variant="outline">
              <X className="w-4 h-4 mr-2" />
              Close
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
