import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { MessageCircle, Send, Loader, User, Shield } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";

interface AskCosmeticButtonProps {
  cosmeticName: string;
  cosmeticAnalysisId: string;
  context?: {
    ingredients?: string[];
    warnings?: string[];
    skinSafetyIndex?: number;
    comedogenicRating?: number;
    skinCompatibility?: {
      oily?: boolean;
      dry?: boolean;
      sensitive?: boolean;
      combination?: boolean;
    };
  };
}

export const AskCosmeticButton: React.FC<AskCosmeticButtonProps> = ({
  cosmeticName,
  cosmeticAnalysisId,
  context = {}
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [question, setQuestion] = useState("");
  const [response, setResponse] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();

  const handleSubmit = async () => {
    if (!question.trim()) {
      toast({
        title: "Please enter a question",
        description: "Type your question about this cosmetic product to get help.",
        variant: "destructive"
      });
      return;
    }

    setIsLoading(true);
    setResponse(null);

    try {
      console.log('Calling ask-medikno function with cosmetic data:', { question, cosmeticAnalysisId, cosmeticName });
      
      const { data, error } = await supabase.functions.invoke('ask-medikno', {
        body: {
          question: question.trim(),
          cosmeticAnalysisId,
          cosmeticName
        }
      });

      if (error) {
        console.error('Supabase function error:', error);
        throw new Error(error.message || 'Failed to get response');
      }

      if (data.error) {
        console.error('Function returned error:', data.error);
        throw new Error(data.error);
      }

      setResponse(data);
      console.log('Enhanced Ask Medikno response:', data);
      
    } catch (error) {
      console.error('Error calling ask-medikno for cosmetic:', error);
      toast({
        title: "Couldn't answer that",
        description: error instanceof Error && error.message
          ? error.message
          : "Failed to get response from Medikno AI. Please try again.",
        variant: "destructive"
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button 
          variant="outline" 
          size="sm" 
          className="bg-purple-50 border-purple-200 text-purple-700 hover:bg-purple-100 text-xs sm:text-sm px-3 sm:px-4"
        >
          <MessageCircle className="h-3.5 w-3.5 sm:h-4 sm:w-4 mr-1.5 sm:mr-2" />
          Ask Medikno
        </Button>
      </DialogTrigger>
      <DialogContent className="w-[95vw] max-w-[425px] sm:max-w-[525px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <MessageCircle className="h-5 w-5 text-purple-600" />
            Ask Medikno about {response?.product?.name || cosmeticName}
          </DialogTitle>
          <DialogDescription>
            Get instant, evidence-based answers about this cosmetic product. Ask about ingredients, 
            skin compatibility, usage tips, or any other skincare questions.
          </DialogDescription>
          
          {/* Product & User Context */}
          <div className="flex items-center gap-4 mt-3 p-3 bg-purple-50 rounded-lg">
            {response?.product?.imageUrl && (
              <img 
                src={response.product.imageUrl} 
                alt={response.product.name}
                className="w-12 h-12 rounded-lg object-cover border border-purple-200"
              />
            )}
            <div className="flex-1 space-y-1">
              <div className="flex items-center gap-2">
                <Shield className="h-4 w-4 text-purple-600" />
                <span className="text-sm font-medium">
                  Safety: {response?.product?.skinSafetyIndex || 'N/A'}/100
                </span>
                {response?.product?.comedogenicRating !== undefined && (
                  <span className="text-sm text-purple-600">
                    • Comedogenic: {response.product.comedogenicRating}/5
                  </span>
                )}
              </div>
              {response?.userSkinAssessment && (
                <div className="flex items-center gap-2">
                  <User className="h-4 w-4 text-purple-600" />
                  <span className="text-xs text-purple-700">
                    Your skin: {response.userSkinAssessment.skinType} • {response.userSkinAssessment.sensitivityLevel} sensitivity
                  </span>
                </div>
              )}
            </div>
          </div>
        </DialogHeader>
        
        <div className="space-y-4">
          <div className="space-y-2">
            <label className="text-sm font-medium">Your Question</label>
            <Textarea
              placeholder="e.g., 'Is this suitable for oily skin?', 'What are the key ingredients?', 'Can I use this with retinol?'"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              rows={3}
              className="resize-none"
            />
          </div>
          
          <Button 
            onClick={handleSubmit} 
            disabled={isLoading || !question.trim()}
            className="w-full"
          >
            {isLoading ? (
              <>
                <Loader className="h-4 w-4 mr-2 animate-spin" />
                Getting answer from Medikno...
              </>
            ) : (
              <>
                <Send className="h-4 w-4 mr-2" />
                Ask Medikno
              </>
            )}
          </Button>
          
          {response?.answer && (
            <div className="space-y-2">
              <label className="text-sm font-medium text-purple-700">Medikno Response</label>
              <div className="p-4 bg-purple-50 border border-purple-200 rounded-lg">
                <p className="text-sm text-purple-800 leading-relaxed whitespace-pre-line">{response.answer}</p>
                
                {/* Personalization Context */}
                {response.userSkinAssessment && (
                  <div className="mt-3 p-2 bg-purple-100 rounded border-l-4 border-purple-400">
                    <p className="text-xs text-purple-700 font-medium">
                      💡 Personalized for your {response.userSkinAssessment.skinType} skin with {response.userSkinAssessment.sensitivityLevel} sensitivity
                    </p>
                  </div>
                )}
                
                <div className="mt-3 pt-3 border-t border-purple-200">
                  <p className="text-xs text-purple-600 font-medium">
                    ⚠️ Disclaimer: This is Medikno AI-generated information based on your cosmetic analysis{response?.userSkinAssessment ? ' and skin profile' : ''}. 
                    Always patch test products and consult a dermatologist for personalized skincare advice.
                  </p>
                </div>
              </div>
            </div>
          )}
          
          {/* Quick Question Buttons */}
          {!response?.answer && !isLoading && (
            <div className="space-y-2">
              <label className="text-sm font-medium text-gray-600">Quick Questions:</label>
              <div className="flex flex-wrap gap-2">
                {[
                  "Is this suitable for my skin type?",
                  "What are the key ingredients?", 
                  "Can I use this with other products?",
                  "How often should I use this?",
                  "Will this clog my pores?",
                  "Is this product safe for sensitive skin?"
                ].map((quickQ) => (
                  <Button
                    key={quickQ}
                    variant="outline"
                    size="sm"
                    onClick={() => setQuestion(quickQ)}
                    className="text-xs"
                  >
                    {quickQ}
                  </Button>
                ))}
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};