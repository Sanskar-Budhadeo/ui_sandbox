import { ReactNode, useState } from 'react';

export function SettingsSection({ title, children, open = false }: { title: string; children: ReactNode; open?: boolean }) {
  const [expanded, setExpanded] = useState(open);
  return <details open={expanded} onToggle={event => setExpanded(event.currentTarget.open)} className="border-b border-border pb-4">
    <summary className="cursor-pointer py-3 text-base font-medium text-foreground">{title}</summary>
    {expanded && <div className="space-y-4 pt-2">{children}</div>}
  </details>;
}