import { patientProfileBase } from '@/lib/patientProfilePath';
import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  CalendarPlus, FlaskConical, MessageSquare, AlertCircle, Sparkles,
  ChevronLeft, ChevronRight, Send,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useNavigate } from 'react-router-dom';
import { PatientAISummaryDialog } from './PatientAISummaryDialog';

interface Props {
  patientId: string;
}

export const PatientChartRail: React.FC<Props> = ({ patientId }) => {
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [aiInput, setAiInput] = useState('');

  const items = [
    {
      key: 'visit',
      label: 'New Visit',
      icon: CalendarPlus,
      onClick: () => navigate(`${patientProfileBase()}/${patientId}?tab=appointments`),
    },
    {
      key: 'labs',
      label: 'Order Labs',
      icon: FlaskConical,
      onClick: () => navigate(`${patientProfileBase()}/${patientId}?tab=prescriptions`),
    },
    {
      key: 'msg',
      label: 'Send Message',
      icon: MessageSquare,
      onClick: () => navigate(`${patientProfileBase()}/${patientId}?tab=notifications`),
    },
    {
      key: 'gaps',
      label: 'Care Gaps',
      icon: AlertCircle,
      onClick: () => {
        const el = document.getElementById('care-gap-card');
        el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      },
    },
  ];

  return (
    <>
      <aside
        className={cn(
          'shrink-0 border-r bg-muted/30 flex flex-col transition-all duration-200',
          collapsed ? 'w-14' : 'w-56'
        )}
      >
        {/* Collapse */}
        <div className="flex items-center justify-between p-2 border-b">
          {!collapsed && (
            <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground px-1">
              Quick Actions
            </span>
          )}
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={() => setCollapsed((v) => !v)}
            className="ml-auto"
            aria-label="Toggle rail"
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </Button>
        </div>

        {/* Quick Actions */}
        <nav className="flex-1 p-2 space-y-1">
          {items.map((it) => {
            const Icon = it.icon;
            return (
              <button
                key={it.key}
                onClick={it.onClick}
                title={it.label}
                className={cn(
                  'w-full flex items-center gap-2 px-2.5 py-2 rounded-md text-sm font-medium text-foreground hover:bg-accent hover:text-accent-foreground transition-colors',
                  collapsed && 'justify-center'
                )}
              >
                <Icon className="h-4 w-4 shrink-0 text-primary" />
                {!collapsed && <span className="truncate">{it.label}</span>}
              </button>
            );
          })}
        </nav>

        {/* AI Copilot */}
        <div className="p-2 border-t bg-background/60">
          {!collapsed ? (
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                <Sparkles className="h-3.5 w-3.5 text-category-cosmetic" />
                AI Copilot
              </div>
              <div className="flex items-center gap-1">
                <Input
                  value={aiInput}
                  onChange={(e) => setAiInput(e.target.value)}
                  placeholder="Ask about patient…"
                  className="h-8 text-xs"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') setAiOpen(true);
                  }}
                />
                <Button size="icon-sm" onClick={() => setAiOpen(true)} aria-label="Open AI">
                  <Send className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          ) : (
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setAiOpen(true)}
              title="AI Copilot"
              className="w-full"
            >
              <Sparkles className="h-4 w-4 text-category-cosmetic" />
            </Button>
          )}
        </div>
      </aside>

      <PatientAISummaryDialog open={aiOpen} onOpenChange={setAiOpen} patientId={patientId} />
    </>
  );
};
