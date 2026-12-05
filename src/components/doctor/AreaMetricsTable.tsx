import React, { useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';
import { SortableTableHead } from '@/components/ui/sortable-table-head';
import { useTableSort } from '@/hooks/useTableSort';

interface AreaMetric {
  baseline: {
    texture: string;
    pigmentation: string;
    hydration: string;
    severity: number;
  };
  followup: {
    texture: string;
    pigmentation: string;
    hydration: string;
    severity: number;
  };
  delta: {
    texture_change: number;
    pigmentation_change: number;
    hydration_change: number;
    severity_change: number;
  };
  trend: "improved" | "stable" | "worsened";
  confidence: number;
  clinical_notes: string;
}

interface AreaMetricsTableProps {
  perAreaMetrics: Record<string, AreaMetric>;
}

const areaLabels: Record<string, string> = {
  forehead: 'Forehead',
  left_cheek: 'Left Cheek',
  right_cheek: 'Right Cheek',
  nose: 'Nose',
  chin: 'Chin'
};

const getTrendIcon = (trend: string) => {
  switch (trend) {
    case 'improved':
      return <TrendingUp className="h-4 w-4 text-scoring-excellent" />;
    case 'worsened':
      return <TrendingDown className="h-4 w-4 text-scoring-poor" />;
    default:
      return <Minus className="h-4 w-4 text-neutral-500" />;
  }
};

const getTrendColor = (trend: string) => {
  switch (trend) {
    case 'improved':
      return 'bg-scoring-excellent text-white';
    case 'worsened':
      return 'bg-scoring-poor text-white';
    default:
      return 'bg-neutral-500 text-white';
  }
};

const getDeltaColor = (delta: number) => {
  if (delta > 0) return 'text-scoring-excellent';
  if (delta < 0) return 'text-scoring-poor';
  return 'text-neutral-500';
};

const formatDelta = (delta: number) => {
  if (delta === 0) return '—';
  return delta > 0 ? `+${delta}` : `${delta}`;
};

export const AreaMetricsTable: React.FC<AreaMetricsTableProps> = ({ perAreaMetrics }) => {
  const areas = Object.keys(perAreaMetrics);

  const tableData = useMemo(() => areas.map(area => ({
    area,
    areaLabel: areaLabels[area] || area,
    trend: perAreaMetrics[area].trend,
    texture_change: perAreaMetrics[area].delta.texture_change,
    pigmentation_change: perAreaMetrics[area].delta.pigmentation_change,
    hydration_change: perAreaMetrics[area].delta.hydration_change,
    severity_change: perAreaMetrics[area].delta.severity_change,
    confidence: perAreaMetrics[area].confidence,
    clinical_notes: perAreaMetrics[area].clinical_notes,
  })), [areas, perAreaMetrics]);

  const { sortedData, sortColumn, sortDirection, handleSort } = useTableSort(tableData);

  if (areas.length === 0) {
    return (
      <Card>
        <CardContent className="pt-6">
          <p className="text-neutral-500 text-center">No area metrics available</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Per-Area Clinical Metrics</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse">
            <thead>
              <tr className="border-b">
                <SortableTableHead column="areaLabel" sortColumn={sortColumn} sortDirection={sortDirection} onSort={handleSort} className="p-2 font-medium">Area</SortableTableHead>
                <SortableTableHead column="trend" sortColumn={sortColumn} sortDirection={sortDirection} onSort={handleSort} className="p-2 font-medium">Trend</SortableTableHead>
                <SortableTableHead column="texture_change" sortColumn={sortColumn} sortDirection={sortDirection} onSort={handleSort} className="p-2 font-medium">Texture Δ</SortableTableHead>
                <SortableTableHead column="pigmentation_change" sortColumn={sortColumn} sortDirection={sortDirection} onSort={handleSort} className="p-2 font-medium">Pigmentation Δ</SortableTableHead>
                <SortableTableHead column="hydration_change" sortColumn={sortColumn} sortDirection={sortDirection} onSort={handleSort} className="p-2 font-medium">Hydration Δ</SortableTableHead>
                <SortableTableHead column="severity_change" sortColumn={sortColumn} sortDirection={sortDirection} onSort={handleSort} className="p-2 font-medium">Severity Δ</SortableTableHead>
                <SortableTableHead column="confidence" sortColumn={sortColumn} sortDirection={sortDirection} onSort={handleSort} className="p-2 font-medium">Confidence</SortableTableHead>
              </tr>
            </thead>
            <tbody>
              {sortedData.map((row) => (
                  <tr key={row.area} className="border-b">
                    <td className="p-2 font-medium">{row.areaLabel}</td>
                    <td className="p-2">
                      <Badge className={getTrendColor(row.trend)}>
                        {getTrendIcon(row.trend)}
                        <span className="ml-1 capitalize">{row.trend}</span>
                      </Badge>
                    </td>
                    <td className={`p-2 ${getDeltaColor(row.texture_change)}`}>
                      {formatDelta(row.texture_change)}
                    </td>
                    <td className={`p-2 ${getDeltaColor(row.pigmentation_change)}`}>
                      {formatDelta(row.pigmentation_change)}
                    </td>
                    <td className={`p-2 ${getDeltaColor(row.hydration_change)}`}>
                      {formatDelta(row.hydration_change)}
                    </td>
                    <td className={`p-2 ${getDeltaColor(-row.severity_change)}`}>
                      {formatDelta(-row.severity_change)}
                    </td>
                    <td className="p-2">
                      <Badge variant="outline">
                        {row.confidence}/10
                      </Badge>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
        
        <div className="mt-4 space-y-3">
          <h4 className="font-medium">Clinical Notes</h4>
          {sortedData.map((row) => {
            if (!row.clinical_notes) return null;
            
            return (
              <div key={row.area} className="p-3 bg-neutral-50 rounded-lg">
                <span className="font-medium text-sm">{row.areaLabel}:</span>
                <p className="text-sm text-neutral-700 mt-1">{row.clinical_notes}</p>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
};