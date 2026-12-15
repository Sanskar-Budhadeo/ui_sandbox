import { AiMasterSearch } from './AiMasterSearch';
import { GenerateEmbeddingsButton } from './GenerateEmbeddingsButton';
import { useEmbeddingStatus } from '@/clinic-admin/hooks/useEmbeddingStatus';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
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
    <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-stone-200 bg-[#FCFCFB] px-3 py-2 shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
      <AiMasterSearch
        tableName={tableName}
        onResultsChange={onAiFilterChange || (() => {})}
        placeholder="AI semantic search across records..."
      />

      <div className="flex items-center gap-2 ml-auto shrink-0">
        {totalCount > 0 && (
          <Badge
            variant="outline"
            className={cn(
              'gap-1.5 text-xs h-7 px-2.5',
              allReady
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                : 'border-stone-200 bg-white text-stone-700',
            )}
          >
            {allReady ? (
              <>
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                All {totalCount} AI ready
              </>
            ) : (
              <>
                <Brain className="h-3.5 w-3.5 text-amber-500" />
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
