import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Loader2, User, X } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { usePatientSearch } from '@/shared/hooks/usePatientSearch';

/** Fired on every keystroke so the calendar can live-filter its grid. */
export const HEADER_SEARCH_EVENT = 'doctor-header-search';

export const HeaderPatientSearch: React.FC<{ className?: string }> = ({ className }) => {
  const navigate = useNavigate();
  const [term, setTerm] = useState('');
  const [open, setOpen] = useState(false);
  const { results, loading } = usePatientSearch(term);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    window.dispatchEvent(new CustomEvent(HEADER_SEARCH_EVENT, { detail: term }));
  }, [term]);

  useEffect(() => {
    const onDoc = (e: MouseEvent) => { if (!wrapRef.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);

  const go = (id: string) => { setOpen(false); setTerm(''); navigate(`/doctor/patient/${id}`); };

  return (
    <div ref={wrapRef} className={cn('relative', className)}>
      <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
      <Input
        value={term}
        onChange={(e) => { setTerm(e.target.value); setOpen(true); }}
        onFocus={() => setOpen(true)}
        onKeyDown={(e) => { if (e.key === 'Enter' && results[0]) go(results[0].id); if (e.key === 'Escape') setOpen(false); }}
        placeholder="Search patient name, phone or ID"
        aria-label="Search patients"
        className="h-8 pl-8 pr-7 rounded-full bg-muted/50 border-border/30 text-xs"
      />
      {term && (
        <button type="button" aria-label="Clear search" onClick={() => setTerm('')}
          className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
          <X className="h-3.5 w-3.5" />
        </button>
      )}
      {open && term.trim().length >= 2 && (
        <div className="absolute left-0 top-10 z-50 w-full min-w-[min(340px,calc(100vw-2rem))] rounded-xl border border-border/60 bg-popover shadow-xl overflow-hidden">
          {loading ? (
            <div className="flex items-center gap-2 p-3 text-xs text-muted-foreground"><Loader2 className="h-3.5 w-3.5 animate-spin" /> Searching…</div>
          ) : results.length === 0 ? (
            <div className="p-3 text-xs text-muted-foreground">No patients found</div>
          ) : results.map(r => (
            <button key={r.id} type="button" onClick={() => go(r.id)}
              className="w-full flex items-center gap-2 px-3 py-2 text-left hover:bg-muted/60">
              <User className="h-3.5 w-3.5 text-primary shrink-0" />
              <span className="text-sm truncate flex-1">{r.full_name || 'Unnamed'}</span>
              {r.patient_code && <span className="text-[10px] font-mono text-primary">{r.patient_code}</span>}
              {r.phone && <span className="text-xs text-muted-foreground">{r.phone}</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export default HeaderPatientSearch;
