import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Capacitor } from '@capacitor/core';
import { Geolocation } from '@capacitor/geolocation';

export interface SkincareAdvice {
  icon: 'sun' | 'cloud' | 'wind' | 'shield' | 'droplets';
  level: string;
  levelColor: string;
  bgColor: string;
  message: string;
  tip: string;
  priority: 'uv' | 'pollution' | 'humidity' | 'general';
}

export interface WeatherData {
  uvIndex: number;
  uvLevel: string;
  humidity: number;
  humidityLevel: string;
  aqi: number;
  aqiLevel: string;
  temperature: number;
  weatherCondition: string;
  skincareAdvice: SkincareAdvice;
  timestamp: string;
  source: 'api' | 'cached' | 'seasonal';
}

interface CachedWeather {
  data: WeatherData;
  timestamp: number;
  coordinates: { lat: number; lon: number };
}

const CACHE_DURATION = 3 * 60 * 60 * 1000; // 3 hours in ms
const CACHE_KEY_PREFIX = 'medikno_weather_';

// Seasonal fallback logic (existing logic from WeatherBanner)
const getSeasonalFallback = (): WeatherData => {
  const month = new Date().getMonth();
  const hour = new Date().getHours();
  
  // Summer months (April-September)
  if (month >= 3 && month <= 8) {
    if (hour >= 10 && hour <= 16) {
      return {
        uvIndex: 8,
        uvLevel: 'High',
        humidity: 50,
        humidityLevel: 'Moderate',
        aqi: 2,
        aqiLevel: 'Fair',
        temperature: 32,
        weatherCondition: 'sunny',
        skincareAdvice: {
          icon: 'sun',
          level: 'High',
          levelColor: 'text-scoring-poor',
          bgColor: 'bg-scoring-average/10 border-scoring-average/20',
          message: 'UV High Today — Use SPF 50+ and reapply every 2 hours',
          tip: 'Seek shade during peak hours (10 AM - 4 PM)',
          priority: 'uv'
        },
        timestamp: new Date().toISOString(),
        source: 'seasonal'
      };
    }
    return {
      uvIndex: 5,
      uvLevel: 'Moderate',
      humidity: 55,
      humidityLevel: 'Moderate',
      aqi: 2,
      aqiLevel: 'Fair',
      temperature: 28,
      weatherCondition: 'clear',
      skincareAdvice: {
        icon: 'sun',
        level: 'Moderate',
        levelColor: 'text-scoring-average',
        bgColor: 'bg-scoring-good/10 border-scoring-good/20',
        message: 'UV Moderate — SPF 30+ recommended',
        tip: 'Apply sunscreen 15 minutes before going outside',
        priority: 'uv'
      },
      timestamp: new Date().toISOString(),
      source: 'seasonal'
    };
  }
  
  // Winter months
  if (month >= 10 || month <= 2) {
    return {
      uvIndex: 3,
      uvLevel: 'Low',
      humidity: 35,
      humidityLevel: 'Low',
      aqi: 3,
      aqiLevel: 'Moderate',
      temperature: 18,
      weatherCondition: 'cloudy',
      skincareAdvice: {
        icon: 'droplets',
        level: 'Dry',
        levelColor: 'text-category-skin',
        bgColor: 'bg-category-skin/10 border-category-skin/20',
        message: 'Low Humidity — Extra moisturizer needed',
        tip: 'Use a humidifier and apply barrier cream',
        priority: 'humidity'
      },
      timestamp: new Date().toISOString(),
      source: 'seasonal'
    };
  }
  
  // Spring/Fall
  return {
    uvIndex: 4,
    uvLevel: 'Moderate',
    humidity: 50,
    humidityLevel: 'Moderate',
    aqi: 2,
    aqiLevel: 'Fair',
    temperature: 24,
    weatherCondition: 'partly_cloudy',
    skincareAdvice: {
      icon: 'shield',
      level: 'Moderate',
      levelColor: 'text-muted-foreground',
      bgColor: 'bg-muted border-border',
      message: 'Seasonal Change — Protect your skin barrier',
      tip: 'Double cleanse in the evening to remove pollutants',
      priority: 'general'
    },
    timestamp: new Date().toISOString(),
    source: 'seasonal'
  };
};

const getCacheKey = (lat: number, lon: number): string => {
  // Round to 2 decimal places for cache key
  return `${CACHE_KEY_PREFIX}${lat.toFixed(2)}_${lon.toFixed(2)}`;
};

const getFromCache = (lat: number, lon: number): WeatherData | null => {
  try {
    const key = getCacheKey(lat, lon);
    const cached = localStorage.getItem(key);
    if (!cached) return null;
    
    const parsed: CachedWeather = JSON.parse(cached);
    const now = Date.now();
    
    // Check if cache is still valid
    if (now - parsed.timestamp < CACHE_DURATION) {
      return { ...parsed.data, source: 'cached' };
    }
    
    // Cache expired, remove it
    localStorage.removeItem(key);
    return null;
  } catch {
    return null;
  }
};

const saveToCache = (lat: number, lon: number, data: WeatherData): void => {
  try {
    const key = getCacheKey(lat, lon);
    const cached: CachedWeather = {
      data,
      timestamp: Date.now(),
      coordinates: { lat, lon }
    };
    localStorage.setItem(key, JSON.stringify(cached));
  } catch (e) {
    console.warn('Failed to cache weather data:', e);
  }
};

export const useWeatherData = () => {
  const [data, setData] = useState<WeatherData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [hasLocationPermission, setHasLocationPermission] = useState<boolean | null>(null);
  const [coordinates, setCoordinates] = useState<{ lat: number; lon: number } | null>(null);

  const fetchWeatherData = useCallback(async (lat: number, lon: number) => {
    setIsLoading(true);
    setError(null);
    
    // Check cache first
    const cached = getFromCache(lat, lon);
    if (cached) {
      setData(cached);
      setIsLoading(false);
      return;
    }
    
    try {
      const { data: response, error: fnError } = await supabase.functions.invoke('get-weather-data', {
        body: { latitude: lat, longitude: lon }
      });
      
      if (fnError || !response?.success) {
        console.warn('Weather API error, using seasonal fallback:', fnError || response?.error);
        setData(getSeasonalFallback());
        setIsLoading(false);
        return;
      }
      
      const weatherData: WeatherData = {
        uvIndex: response.data.uv_index,
        uvLevel: response.data.uv_level,
        humidity: response.data.humidity,
        humidityLevel: response.data.humidity_level,
        aqi: response.data.aqi,
        aqiLevel: response.data.aqi_level,
        temperature: response.data.temperature,
        weatherCondition: response.data.weather_condition,
        skincareAdvice: response.data.skincare_advice,
        timestamp: response.data.timestamp,
        source: 'api'
      };
      
      saveToCache(lat, lon, weatherData);
      setData(weatherData);
    } catch (err) {
      console.warn('Weather fetch error, using seasonal fallback:', err);
      setData(getSeasonalFallback());
    } finally {
      setIsLoading(false);
    }
  }, []);

  const requestLocation = useCallback(async () => {
    // On native Capacitor, use the plugin so the OS prompt actually appears.
    if (Capacitor.isNativePlatform()) {
      try {
        const perm = await Geolocation.checkPermissions();
        if (perm.location !== 'granted') {
          const req = await Geolocation.requestPermissions({ permissions: ['location'] });
          if (req.location !== 'granted') {
            setHasLocationPermission(false);
            setData(getSeasonalFallback());
            setIsLoading(false);
            return;
          }
        }
        const pos = await Geolocation.getCurrentPosition({ enableHighAccuracy: false, timeout: 8000 });
        const { latitude, longitude } = pos.coords;
        setCoordinates({ lat: latitude, lon: longitude });
        setHasLocationPermission(true);
        fetchWeatherData(latitude, longitude);
        return;
      } catch (err) {
        console.warn('Native geolocation error:', err);
        setHasLocationPermission(false);
        setData(getSeasonalFallback());
        setIsLoading(false);
        return;
      }
    }

    if (!navigator.geolocation) {
      setHasLocationPermission(false);
      setData(getSeasonalFallback());
      setIsLoading(false);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude } = position.coords;
        setCoordinates({ lat: latitude, lon: longitude });
        setHasLocationPermission(true);
        fetchWeatherData(latitude, longitude);
      },
      (err) => {
        console.warn('Geolocation error:', err.message);
        setHasLocationPermission(false);
        setData(getSeasonalFallback());
        setIsLoading(false);
      },
      {
        enableHighAccuracy: false,
        timeout: 5000,
        maximumAge: 3600000 // 1 hour
      }
    );
  }, [fetchWeatherData]);

  const refresh = useCallback(() => {
    if (coordinates) {
      // Clear cache for current coordinates
      const key = getCacheKey(coordinates.lat, coordinates.lon);
      localStorage.removeItem(key);
      fetchWeatherData(coordinates.lat, coordinates.lon);
    } else {
      requestLocation();
    }
  }, [coordinates, fetchWeatherData, requestLocation]);

  // Auto-fetch on mount
  useEffect(() => {
    requestLocation();
  }, [requestLocation]);

  return {
    data,
    isLoading,
    error,
    hasLocationPermission,
    requestLocation,
    refresh
  };
};
