import { useMemo, useState } from 'react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';

interface Props {
  content: string;
  variables: Record<string, string>;
  onChange: (next: { content: string; variables: Record<string, string> }) => void;
}

export default function VariableReplacer({ content, variables, onChange }: Props) {
  const tokens = useMemo(() => {
    const set = new Set<string>();
    const re = /\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(content)) !== null) set.add(m[1]);
    return Array.from(set);
  }, [content]);
  const [drafts, setDrafts] = useState<Record<string, string>>(variables);

  if (!tokens.length) return null;

  const replace = (key: string) => {
    const val = drafts[key] || '';
    const next = content.replace(new RegExp(`\\{\\{\\s*${key}\\s*\\}\\}`, 'g'), val);
    onChange({ content: next, variables: { ...variables, [key]: val } });
  };

  return (
    <div className="space-y-2 border rounded-md p-3 bg-muted/30">
      <Label className="text-xs text-muted-foreground">Template variables</Label>
      {tokens.map((k) => (
        <div key={k} className="flex items-center gap-2">
          <span className="text-xs font-mono text-muted-foreground w-32 truncate">{`{{${k}}}`}</span>
          <Input
            className="h-8 flex-1"
            placeholder={`Value for ${k}`}
            value={drafts[k] || ''}
            onChange={(e) => setDrafts({ ...drafts, [k]: e.target.value })}
          />
          <Button size="sm" variant="outline" onClick={() => replace(k)}>Replace</Button>
        </div>
      ))}
    </div>
  );
}
