import { useMemo } from 'react';
import { AiMasterSearch } from './AiMasterSearch';
import { GenerateEmbeddingsButton } from './GenerateEmbeddingsButton';
import { useEmbeddingStatus } from '@/clinic-admin/hooks/useEmbeddingStatus';
import { Badge } from '@/components/ui/badge';
import { Brain, CheckCircle2 } from 'lucide-react';

const TAB_TO_TABLE: Record<string, string> = {
  procedures: 'clinic_procedures',
  medicines: 'drug_master',
  brands: 'drug_brands',
  rx: 'prescription_templates',
  lab: 'lab_test_catalog',
  products: 'inventory_items',
};

interface AiEmbeddingToolbarProps {
  activeTab: string;
  onAiFilterChange?: (matchedIds: string[] | null) => void;
}

export function AiEmbeddingToolbar({ activeTab, onAiFilterChange }: AiEmbeddingToolbarProps) {
  const tableName = TAB_TO_TABLE[activeTab];

  if (!tableName) return null;

  return <AiEmbeddingToolbarInner tableName={tableName} onAiFilterChange={onAiFilterChange} />;
}

function AiEmbeddingToolbarInner({ tableName, onAiFilterChange }: { tableName: string; onAiFilterChange?: (ids: string[] | null) => void }) {
  const { nullCount, readyCount, totalCount, allReady, refetch } = useEmbeddingStatus(tableName);

  return (
    <div className="flex items-center gap-3 flex-wrap py-2 px-1">
      <AiMasterSearch
        tableName={tableName}
        onResultsChange={onAiFilterChange || (() => {})}
        placeholder="AI semantic search across records..."
      />

      <div className="flex items-center gap-2 ml-auto">
        {totalCount > 0 && (
          <Badge variant="outline" className="gap-1 text-xs">
            {allReady ? (
              <>
                <CheckCircle2 className="h-3 w-3 text-scoring-excellent" />
                All {totalCount} AI ready
              </>
            ) : (
              <>
                <Brain className="h-3 w-3 text-amber-500" />
                {readyCount}/{totalCount} indexed
              </>
            )}
          </Badge>
        )}

        <GenerateEmbeddingsButton
          tableName={tableName}
          nullCount={nullCount}
          onComplete={refetch}
        />
      </div>
    </div>
  );
}
