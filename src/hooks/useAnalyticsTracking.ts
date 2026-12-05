
import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../consumer/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';

interface AnalyticsEvent {
  metric_name: string;
  metric_value: Record<string, any>;
  user_id?: string;
  session_id: string;
  timestamp: Date;
}

interface UserInteraction {
  interaction_type: 'click' | 'scroll' | 'form_submit' | 'page_view' | 'feature_use';
  element_id?: string;
  element_type?: string;
  page_path: string;
  duration?: number;
  additional_data?: Record<string, any>;
}

interface PerformanceMetric {
  metric_name: string;
  value: number;
  unit: string;
  page_path: string;
  timestamp: Date;
  additional_context?: Record<string, any>;
}

export const useAnalyticsTracking = () => {
  const { user } = useAuth();
  const [sessionId] = useState(() => {
    return `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  });
  const [isEnabled, setIsEnabled] = useState(true);

  // Track page views using analytics_metrics table
  const trackPageView = useCallback(async (pagePath: string, additionalData?: Record<string, any>) => {
    if (!isEnabled) return;

    try {
      await trackEvent('page_view', {
        page_path: pagePath,
        user_id: user?.id,
        session_id: sessionId,
        ...additionalData
      });
    } catch (error) {
      console.error('Error tracking page view:', error);
    }
  }, [isEnabled, user?.id, sessionId]);

  // Track user interactions using analytics_metrics table
  const trackInteraction = useCallback(async (interaction: UserInteraction) => {
    if (!isEnabled) return;

    try {
      await supabase
        .from('analytics_metrics')
        .insert({
          metric_name: `interaction_${interaction.interaction_type}`,
          metric_value: {
            user_id: user?.id,
            session_id: sessionId,
            element_id: interaction.element_id,
            element_type: interaction.element_type,
            page_path: interaction.page_path,
            duration: interaction.duration,
            additional_data: interaction.additional_data || {},
            timestamp: new Date().toISOString()
          }
        });
    } catch (error) {
      console.error('Error tracking interaction:', error);
    }
  }, [isEnabled, user?.id, sessionId]);

  // Track custom events using analytics_metrics table
  const trackEvent = useCallback(async (eventName: string, properties?: Record<string, any>) => {
    if (!isEnabled) return;

    try {
      await supabase
        .from('analytics_metrics')
        .insert({
          metric_name: eventName,
          metric_value: {
            user_id: user?.id,
            session_id: sessionId,
            timestamp: new Date().toISOString(),
            page_url: typeof window !== 'undefined' ? window.location.href : undefined,
            user_agent: typeof navigator !== 'undefined' ? navigator.userAgent : undefined,
            ...properties
          }
        });
    } catch (error) {
      console.error('Error tracking event:', error);
    }
  }, [isEnabled, user?.id, sessionId]);

  // Track performance metrics using analytics_metrics table
  const trackPerformance = useCallback(async (metric: PerformanceMetric) => {
    if (!isEnabled) return;

    try {
      await supabase
        .from('analytics_metrics')
        .insert({
          metric_name: `performance_${metric.metric_name}`,
          metric_value: {
            user_id: user?.id,
            session_id: sessionId,
            value: metric.value,
            unit: metric.unit,
            page_path: metric.page_path,
            timestamp: metric.timestamp.toISOString(),
            additional_context: metric.additional_context || {}
          }
        });
    } catch (error) {
      console.error('Error tracking performance:', error);
    }
  }, [isEnabled, user?.id, sessionId]);

  // Track analysis start/completion
  const trackAnalysis = useCallback(async (
    type: 'start' | 'complete' | 'error',
    category: 'medicine' | 'skin' | 'cosmetic' | 'hair',
    additionalData?: Record<string, any>
  ) => {
    if (!isEnabled) return;

    await trackEvent(`analysis_${type}`, {
      category,
      ...additionalData
    });
  }, [trackEvent, isEnabled]);

  // Track button clicks with automatic element detection
  const trackButtonClick = useCallback(async (
    buttonId: string,
    buttonText?: string,
    additionalData?: Record<string, any>
  ) => {
    if (!isEnabled) return;

    await trackInteraction({
      interaction_type: 'click',
      element_id: buttonId,
      element_type: 'button',
      page_path: typeof window !== 'undefined' ? window.location.pathname : '',
      additional_data: {
        button_text: buttonText,
        ...additionalData
      }
    });
  }, [trackInteraction, isEnabled]);

  // Track form submissions
  const trackFormSubmit = useCallback(async (
    formId: string,
    formType: string,
    success: boolean,
    additionalData?: Record<string, any>
  ) => {
    if (!isEnabled) return;

    await trackInteraction({
      interaction_type: 'form_submit',
      element_id: formId,
      element_type: 'form',
      page_path: typeof window !== 'undefined' ? window.location.pathname : '',
      additional_data: {
        form_type: formType,
        success,
        ...additionalData
      }
    });
  }, [trackInteraction, isEnabled]);

  // Track feature usage
  const trackFeatureUse = useCallback(async (
    featureName: string,
    featureCategory: string,
    additionalData?: Record<string, any>
  ) => {
    if (!isEnabled) return;

    await trackInteraction({
      interaction_type: 'feature_use',
      element_id: featureName,
      element_type: 'feature',
      page_path: typeof window !== 'undefined' ? window.location.pathname : '',
      additional_data: {
        feature_category: featureCategory,
        ...additionalData
      }
    });
  }, [trackInteraction, isEnabled]);

  // Auto-track performance metrics
  useEffect(() => {
    if (!isEnabled || typeof window === 'undefined') return;

    const trackPageLoadTime = () => {
      const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming;
      if (navigation) {
        trackPerformance({
          metric_name: 'page_load_time',
          value: navigation.loadEventEnd - navigation.fetchStart,
          unit: 'milliseconds',
          page_path: window.location.pathname,
          timestamp: new Date()
        });
      }
    };

    // Track when page is fully loaded
    if (document.readyState === 'complete') {
      trackPageLoadTime();
    } else {
      window.addEventListener('load', trackPageLoadTime);
    }

    return () => {
      window.removeEventListener('load', trackPageLoadTime);
    };
  }, [isEnabled, trackPerformance]);

  return {
    trackPageView,
    trackInteraction,
    trackEvent,
    trackPerformance,
    trackAnalysis,
    trackButtonClick,
    trackFormSubmit,
    trackFeatureUse,
    isEnabled,
    setIsEnabled,
    sessionId
  };
};
