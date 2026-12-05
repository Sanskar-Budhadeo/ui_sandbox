import React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface ScoreInfo {
  emoji: string;
  label: string;
  description: string;
  color: string;
  bgColor: string;
  textColor: string;
}

interface UserFriendlyScoreCardProps {
  title: string;
  score: number;
  icon?: React.ReactNode;
  helpText?: string;
  explanation?: string; // LLM-generated explanation
}

const getScoreInfo = (score: number, scoreType: string): ScoreInfo => {
  // Safety Score
  if (scoreType === 'safety') {
    if (score >= 85) return {
      emoji: "😊",
      label: "Very Safe",
      description: "This medicine is considered very safe for most people when used as directed.",
      color: "bg-scoring-excellent",
      bgColor: "bg-green-50",
      textColor: "text-scoring-excellent"
    };
    if (score >= 70) return {
      emoji: "🙂",
      label: "Generally Safe", 
      description: "This medicine is generally safe, but follow dosage instructions carefully.",
      color: "bg-scoring-good",
      bgColor: "bg-green-50",
      textColor: "text-scoring-good"
    };
    if (score >= 50) return {
      emoji: "⚠️",
      label: "Use with Care",
      description: "This medicine requires careful use. Read all warnings and consult your doctor.",
      color: "bg-scoring-average",
      bgColor: "bg-yellow-50",
      textColor: "text-scoring-average"
    };
    return {
      emoji: "❌",
      label: "High Risk",
      description: "This medicine has significant risks. Only use under strict medical supervision.",
      color: "bg-scoring-critical",
      bgColor: "bg-red-50", 
      textColor: "text-scoring-critical"
    };
  }

  // Authenticity Score
  if (scoreType === 'authenticity') {
    if (score >= 85) return {
      emoji: "✅",
      label: "Genuine",
      description: "This appears to be a genuine product with proper packaging and labeling.",
      color: "bg-scoring-excellent",
      bgColor: "bg-green-50",
      textColor: "text-scoring-excellent"
    };
    if (score >= 70) return {
      emoji: "🔍",
      label: "Likely Genuine",
      description: "This product appears genuine, but some minor concerns were noted.",
      color: "bg-scoring-good", 
      bgColor: "bg-green-50",
      textColor: "text-scoring-good"
    };
    if (score >= 50) return {
      emoji: "⚠️",
      label: "Questionable",
      description: "Some authenticity concerns detected. Verify with your pharmacist.",
      color: "bg-scoring-average",
      bgColor: "bg-yellow-50",
      textColor: "text-scoring-average"
    };
    return {
      emoji: "🚨",
      label: "Suspicious",
      description: "Possible counterfeit detected. Do not use - consult a healthcare professional.",
      color: "bg-scoring-critical",
      bgColor: "bg-red-50",
      textColor: "text-scoring-critical"
    };
  }

  // Usage Complexity Score  
  if (scoreType === 'complexity') {
    if (score <= 30) return {
      emoji: "😊",
      label: "Easy to Use",
      description: "Simple to take with clear instructions. Perfect for first-time users.",
      color: "bg-scoring-excellent",
      bgColor: "bg-green-50",
      textColor: "text-scoring-excellent"
    };
    if (score <= 50) return {
      emoji: "🙂",
      label: "Moderate",
      description: "Some care needed with timing or dosage, but manageable for most people.",
      color: "bg-scoring-good",
      bgColor: "bg-green-50", 
      textColor: "text-scoring-good"
    };
    if (score <= 70) return {
      emoji: "⚠️",
      label: "Complex",
      description: "Requires careful attention to timing, dosage, and special instructions.",
      color: "bg-scoring-average",
      bgColor: "bg-yellow-50",
      textColor: "text-scoring-average"
    };
    return {
      emoji: "🔴",
      label: "Very Complex",
      description: "Complex usage requirements. May need healthcare provider guidance.",
      color: "bg-scoring-critical",
      bgColor: "bg-red-50",
      textColor: "text-scoring-critical"
    };
  }

  // Risk Factor Rating (lower is better)
  if (scoreType === 'risk') {
    if (score <= 20) return {
      emoji: "💚",
      label: "Low Risk", 
      description: "Very few side effects or risks for most people.",
      color: "bg-scoring-excellent",
      bgColor: "bg-green-50",
      textColor: "text-scoring-excellent"
    };
    if (score <= 40) return {
      emoji: "💛",
      label: "Moderate Risk",
      description: "Some potential side effects, but benefits usually outweigh risks.",
      color: "bg-scoring-good",
      bgColor: "bg-green-50",
      textColor: "text-scoring-good"
    };
    if (score <= 60) return {
      emoji: "🧡",
      label: "Higher Risk",
      description: "Notable side effects possible. Monitor closely and follow all instructions.",
      color: "bg-scoring-average",
      bgColor: "bg-yellow-50", 
      textColor: "text-scoring-average"
    };
    return {
      emoji: "❤️",
      label: "High Risk",
      description: "Significant risks present. Use only under close medical supervision.",
      color: "bg-scoring-critical",
      bgColor: "bg-red-50",
      textColor: "text-scoring-critical"
    };
  }

  // Default fallback
  return {
    emoji: "ℹ️",
    label: "Unknown",
    description: "Score information not available.",
    color: "bg-scoring-neutral",
    bgColor: "bg-gray-50",
    textColor: "text-scoring-neutral"
  };
};

export const UserFriendlyScoreCard: React.FC<UserFriendlyScoreCardProps> = ({
  title,
  score,
  icon,
  helpText,
  explanation
}) => {
  const scoreType = title.toLowerCase().includes('safety') ? 'safety' :
                   title.toLowerCase().includes('authenticity') ? 'authenticity' :
                   title.toLowerCase().includes('complexity') ? 'complexity' :
                   title.toLowerCase().includes('risk') ? 'risk' : 'default';
  
  const scoreInfo = getScoreInfo(score, scoreType);

  return (
    <Card className={cn("border-none shadow-lg hover:shadow-xl transition-all duration-300", scoreInfo.bgColor)}>
      <CardContent className="p-6">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            {icon}
            <h3 className="font-semibold text-gray-800">{title}</h3>
          </div>
          <Badge className={cn("text-white font-medium px-3 py-1", scoreInfo.color)}>
            {scoreInfo.emoji} {scoreInfo.label}
          </Badge>
        </div>
        
        <div className="text-center mb-4">
          <div className={cn("text-4xl font-bold mb-2", scoreInfo.textColor)}>
            {score}
            <span className="text-lg text-gray-500 font-normal">/100</span>
          </div>
          
          {/* Enhanced Progress Bar with Labels */}
          <div className="relative w-full bg-gray-200 rounded-full h-3 mb-2">
            <div 
              className={cn("h-3 rounded-full transition-all duration-700 relative", scoreInfo.color)}
              style={{ width: `${Math.min(score, 100)}%` }}
            >
              {/* Gradient overlay for better visual appeal */}
              <div className="absolute inset-0 bg-gradient-to-r from-transparent to-white/20 rounded-full" />
            </div>
            
            {/* Score range indicators */}
            <div className="flex justify-between mt-1 text-xs text-gray-400">
              <span>0</span>
              <span className="text-gray-500 font-medium">
                {scoreType === 'complexity' || scoreType === 'risk' ? 'Lower is Better' : 'Higher is Better'}
              </span>
              <span>100</span>
            </div>
          </div>
        </div>

        <div className="space-y-3">
          <div className="p-3 bg-white/70 rounded-lg border border-white/50">
            <div className="text-sm font-semibold text-gray-700 mb-1">
              💬 What this means for you:
            </div>
            <div className="text-sm text-gray-600 leading-relaxed">
              {explanation || scoreInfo.description}
            </div>
          </div>
          
          {helpText && (
            <div className="p-2 bg-white/50 rounded text-xs text-gray-600 border border-white/30">
              <span className="font-medium">💡 How we calculate this:</span> {helpText}
            </div>
          )}
          
          {/* Quick Action Suggestions */}
          <div className="flex flex-wrap gap-1">
            {scoreType === 'safety' && score < 70 && (
              <Badge variant="outline" className="text-xs bg-yellow-50 border-yellow-200 text-yellow-700">
                📞 Consult doctor
              </Badge>
            )}
            {scoreType === 'authenticity' && score < 80 && (
              <Badge variant="outline" className="text-xs bg-red-50 border-red-200 text-red-700">
                🔍 Verify source
              </Badge>
            )}
            {scoreType === 'complexity' && score > 70 && (
              <Badge variant="outline" className="text-xs bg-blue-50 border-blue-200 text-blue-700">
                📋 Set reminders
              </Badge>
            )}
            {scoreType === 'risk' && score > 60 && (
              <Badge variant="outline" className="text-xs bg-purple-50 border-purple-200 text-purple-700">
                📖 Read warnings
              </Badge>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
};