import React from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { HelpCircle, X, Keyboard } from 'lucide-react';

interface ShortcutItem {
  keys: string[];
  description: string;
  category: 'actions' | 'navigation' | 'voice';
}

const shortcuts: ShortcutItem[] = [
  { keys: ['Ctrl', 'S'], description: 'Save case sheet', category: 'actions' },
  { keys: ['Ctrl', '⇧', 'S'], description: 'Sign case sheet', category: 'actions' },
  { keys: ['Ctrl', 'R'], description: 'Quick Rx (Prescription)', category: 'actions' },
  { keys: ['Ctrl', 'L'], description: 'Lab Tests', category: 'actions' },
  { keys: ['Ctrl', 'M'], description: 'Toggle Voice Scribe', category: 'voice' },
  { keys: ['?'], description: 'Toggle shortcuts help', category: 'navigation' },
];

interface KeyboardShortcutsPanelProps {
  isOpen: boolean;
  onToggle: () => void;
  hideTrigger?: boolean;
}

export const KeyboardShortcutsPanel: React.FC<KeyboardShortcutsPanelProps> = ({
  isOpen,
  onToggle,
  hideTrigger = false,
}) => {
  return (
    <>
      {!hideTrigger && (
        <Button
          variant="outline"
          size="icon"
          className="fixed bottom-4 right-4 z-50 h-9 w-9 rounded-full shadow-sm bg-background border hover:bg-accent"
          onClick={onToggle}
          title="Keyboard Shortcuts (?)"
        >
          {isOpen ? <X className="h-4 w-4" /> : <HelpCircle className="h-4 w-4" />}
        </Button>
      )}

      {isOpen && (
        <Card className="fixed bottom-16 right-4 z-nav w-72 shadow-lg border border-border/80 bg-background">
          <CardHeader className="py-3 flex flex-row items-center justify-between border-b border-border/60">
            <div className="flex items-center gap-2">
              <Keyboard className="h-4 w-4 text-teal-700 dark:text-teal-400" />
              <CardTitle className="text-sm font-medium">Keyboard Shortcuts</CardTitle>
            </div>
            <Button variant="ghost" size="icon" className="h-6 w-6" onClick={onToggle}>
              <X className="h-3.5 w-3.5" />
            </Button>
          </CardHeader>
          <CardContent className="py-3 space-y-4">
            <div>
              <div className="text-[11px] font-medium text-muted-foreground mb-1.5 uppercase tracking-wider">
                Actions
              </div>
              <div className="space-y-1">
                {shortcuts
                  .filter((s) => s.category === 'actions')
                  .map((shortcut, i) => (
                    <ShortcutRow key={i} shortcut={shortcut} />
                  ))}
              </div>
            </div>

            <div>
              <div className="text-[11px] font-medium text-muted-foreground mb-1.5 uppercase tracking-wider">
                Voice
              </div>
              <div className="space-y-1">
                {shortcuts
                  .filter((s) => s.category === 'voice')
                  .map((shortcut, i) => (
                    <ShortcutRow key={i} shortcut={shortcut} />
                  ))}
              </div>
            </div>

            <div>
              <div className="text-[11px] font-medium text-muted-foreground mb-1.5 uppercase tracking-wider">
                Navigation
              </div>
              <div className="space-y-1">
                {shortcuts
                  .filter((s) => s.category === 'navigation')
                  .map((shortcut, i) => (
                    <ShortcutRow key={i} shortcut={shortcut} />
                  ))}
              </div>
            </div>

            <div className="pt-2 border-t border-border/60">
              <p className="text-[10px] text-muted-foreground text-center">
                Use ⌘ instead of Ctrl on Mac
              </p>
            </div>
          </CardContent>
        </Card>
      )}
    </>
  );
};

const ShortcutRow: React.FC<{ shortcut: ShortcutItem }> = ({ shortcut }) => (
  <div className="flex items-center justify-between py-1 px-1 rounded hover:bg-muted/50">
    <span className="text-xs text-foreground">{shortcut.description}</span>
    <div className="flex gap-0.5">
      {shortcut.keys.map((key, i) => (
        <kbd
          key={i}
          className="px-1.5 py-0.5 text-[10px] font-medium bg-muted text-muted-foreground rounded border border-border min-w-[20px] text-center"
        >
          {key}
        </kbd>
      ))}
    </div>
  </div>
);
