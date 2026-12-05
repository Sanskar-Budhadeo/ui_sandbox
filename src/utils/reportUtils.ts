import { ClassValue } from "clsx";
import { cn } from "@/lib/utils";

// Shared scoring utilities
export const getSeverityColor = (score: number): string => {
  if (score >= 80) return 'text-scoring-excellent';
  if (score >= 60) return 'text-scoring-good';
  if (score >= 40) return 'text-scoring-average';
  if (score >= 20) return 'text-scoring-poor';
  return 'text-scoring-critical';
};

export const getSeverityBg = (score: number): string => {
  if (score >= 80) return 'bg-scoring-excellent/5 border-scoring-excellent/20';
  if (score >= 60) return 'bg-scoring-good/5 border-scoring-good/20';
  if (score >= 40) return 'bg-scoring-average/5 border-scoring-average/20';
  if (score >= 20) return 'bg-scoring-poor/5 border-scoring-poor/20';
  return 'bg-scoring-critical/5 border-scoring-critical/20';
};

export const getSeverityLabel = (score: number): string => {
  if (score >= 80) return 'Excellent';
  if (score >= 60) return 'Good';
  if (score >= 40) return 'Average';
  if (score >= 20) return 'Poor';
  return 'Critical';
};

// Data extraction utilities
export const extractValue = (data: any, path: string | string[], defaultValue: any = null): any => {
  if (!data) return defaultValue;
  const paths = Array.isArray(path) ? path : [path];
  for (const currentPath of paths) {
    const keys = currentPath.split('.');
    let current = data;
    for (const key of keys) {
      if (current && typeof current === 'object' && key in current) {
        current = current[key];
      } else {
        current = null;
        break;
      }
    }
    if (current !== null && current !== undefined) {
      return current;
    }
  }
  return defaultValue;
};

export const getNumericValue = (data: any, paths: string[], defaultValue: number = 0): number => {
  const value = extractValue(data, paths, defaultValue);
  if (typeof value === 'number') return Math.round(value);
  if (typeof value === 'string') {
    const parsed = parseFloat(value);
    return !isNaN(parsed) ? Math.round(parsed) : defaultValue;
  }
  return defaultValue;
};

export const getStringValue = (data: any, paths: string[], defaultValue: string = 'Not assessed'): string => {
  const value = extractValue(data, paths, defaultValue);
  if (typeof value === 'string' && value.trim()) return value;
  return defaultValue;
};

export const getArrayValue = (data: any, paths: string[], defaultValue: string[] = []): string[] => {
  const value = extractValue(data, paths, defaultValue);
  if (Array.isArray(value)) return value.filter(item => item && typeof item === 'string');
  return defaultValue;
};

// Priority calculation utility
export const calculatePriority = (scores: number[]): 'critical' | 'high' | 'medium' | 'low' => {
  const avgScore = scores.reduce((sum, score) => sum + score, 0) / scores.length;
  if (avgScore < 30) return 'critical';
  if (avgScore < 50) return 'high';
  if (avgScore < 70) return 'medium';
  return 'low';
};

// Common animation variants
export const fadeInUp = {
  initial: { opacity: 0, y: 20 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -20 }
};

export const scaleIn = {
  initial: { opacity: 0, scale: 0.95 },
  animate: { opacity: 1, scale: 1 },
  exit: { opacity: 0, scale: 0.95 }
};

export const slideIn = {
  initial: { opacity: 0, x: -20 },
  animate: { opacity: 1, x: 0 },
  exit: { opacity: 0, x: 20 }
};