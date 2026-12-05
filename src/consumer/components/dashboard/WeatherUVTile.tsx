import { Sun, Cloud, CloudRain, Wind, Droplets, Shield, MapPin, Loader2 } from "lucide-react";
import { BentoTile } from "./BentoTile";
import { useWeatherData } from "@/hooks/useWeatherData";
import { cn } from "@/lib/utils";

const getConditionIcon = (condition?: string) => {
  const c = (condition || "").toLowerCase();
  if (c.includes("rain")) return CloudRain;
  if (c.includes("cloud")) return Cloud;
  if (c.includes("wind")) return Wind;
  return Sun;
};

const getUvBand = (uv: number) => {
  if (uv >= 8) return { label: "Very high", className: "text-scoring-critical", bg: "bg-scoring-critical/10" };
  if (uv >= 6) return { label: "High", className: "text-scoring-poor", bg: "bg-scoring-poor/10" };
  if (uv >= 3) return { label: "Moderate", className: "text-scoring-average", bg: "bg-scoring-average/10" };
  return { label: "Low", className: "text-scoring-excellent", bg: "bg-scoring-excellent/10" };
};

interface WeatherUVTileProps {
  compact?: boolean;
}

export const WeatherUVTile = ({ compact = false }: WeatherUVTileProps = {}) => {
  const { data, isLoading, hasLocationPermission, requestLocation } = useWeatherData();

  const minH = compact ? "min-h-[140px]" : "min-h-[340px]";

  if (isLoading) {
    return (
      <BentoTile tone="white" className={cn(minH, "flex items-center justify-center")}>
        <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
      </BentoTile>
    );
  }

  if (!data) {
    return (
      <BentoTile tone="white" className={cn(minH, "flex flex-col justify-center items-center text-center gap-2 p-3")}>
        <Sun className="w-6 h-6 text-muted-foreground" />
        <p className="text-xs text-muted-foreground">Weather unavailable</p>
      </BentoTile>
    );
  }

  const ConditionIcon = getConditionIcon(data.weatherCondition);
  const uv = getUvBand(data.uvIndex);

  if (compact) {
    return (
      <BentoTile tone="white" className="p-3 min-h-[140px] flex flex-col justify-between gap-2">
        <div className="flex items-start justify-between">
          <div>
            <div className="flex items-center gap-1 text-[10px] uppercase tracking-widest text-muted-foreground font-semibold">
              <MapPin className="w-2.5 h-2.5" />
              {data.source === "api" ? "Live" : "Today"}
            </div>
            <div className="flex items-baseline gap-1 mt-1">
              <span className="text-2xl font-bold text-foreground">
                {Math.round(data.temperature)}°
              </span>
              <ConditionIcon className="w-4 h-4 text-category-hair" />
            </div>
            <div className="text-[10px] text-muted-foreground capitalize">
              {data.weatherCondition || "Clear"} · AQI {data.aqi}
            </div>
          </div>
          <div className="text-right">
            <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-semibold">UV</div>
            <div className={cn("text-2xl font-bold leading-none mt-0.5", uv.className)}>
              {data.uvIndex}
            </div>
            <div className={cn("text-[10px] font-semibold", uv.className)}>{uv.label}</div>
          </div>
        </div>
        <p className="text-[11px] text-muted-foreground leading-snug line-clamp-2">
          {data.skincareAdvice.tip}
        </p>
      </BentoTile>
    );
  }

  return (
    <BentoTile tone="white" className="min-h-[340px] flex flex-col justify-between p-6">
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-category-hair-light text-category-hair flex items-center justify-center">
            <ConditionIcon className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs uppercase tracking-widest text-muted-foreground">Today</div>
            <div className="text-base font-semibold text-foreground capitalize">
              {data.weatherCondition || "Clear"}
            </div>
          </div>
        </div>
        <span
          className={cn(
            "inline-flex items-center gap-1 text-[10px] font-medium px-2 py-1 rounded-full",
            data.source === "api"
              ? "bg-scoring-excellent/10 text-scoring-excellent"
              : "bg-neutral-100 text-muted-foreground"
          )}
        >
          <MapPin className="w-2.5 h-2.5" />
          {data.source === "api" ? "Live" : data.source === "cached" ? "Cached" : "Seasonal"}
        </span>
      </div>

      <div>
        <div className="text-xs uppercase tracking-widest text-muted-foreground mb-1">UV index</div>
        <div className="flex items-baseline gap-3">
          <span className={cn("text-6xl font-bold leading-none tracking-tight", uv.className)}>
            {data.uvIndex}
          </span>
          <span
            className={cn(
              "text-xs font-semibold uppercase tracking-wider px-2 py-1 rounded-full",
              uv.bg,
              uv.className
            )}
          >
            {uv.label}
          </span>
        </div>
        <p className="text-sm text-foreground/80 mt-3 leading-relaxed">
          {data.skincareAdvice.tip}
        </p>
      </div>

      <div className="grid grid-cols-3 gap-2 pt-3 border-t border-neutral-100">
        <div>
          <div className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-muted-foreground mb-0.5">
            <Sun className="w-3 h-3" /> Temp
          </div>
          <div className="text-sm font-semibold text-foreground">{Math.round(data.temperature)}°C</div>
        </div>
        <div>
          <div className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-muted-foreground mb-0.5">
            <Droplets className="w-3 h-3" /> Humidity
          </div>
          <div className="text-sm font-semibold text-foreground">{data.humidity}%</div>
        </div>
        <div>
          <div className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-muted-foreground mb-0.5">
            <Shield className="w-3 h-3" /> AQI
          </div>
          <div className="text-sm font-semibold text-foreground">{data.aqi}</div>
        </div>
      </div>

      {hasLocationPermission === false && data.source === "seasonal" && (
        <button
          onClick={requestLocation}
          className="text-xs text-scoring-excellent hover:underline flex items-center gap-1 mt-2"
        >
          <MapPin className="w-3 h-3" />
          Enable location for accuracy
        </button>
      )}
    </BentoTile>
  );
};
