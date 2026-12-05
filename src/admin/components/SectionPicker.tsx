import { useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { GripVertical, ChevronUp, ChevronDown, Lock } from 'lucide-react';

interface TemplateSection {
  id: string;
  report_type: string;
  section_key: string;
  display_name: string;
  component_name: string;
  description: string | null;
  default_order: number;
  is_required: boolean;
  is_active: boolean;
}

interface SectionPickerProps {
  availableSections: TemplateSection[];
  enabledSections: string[];
  sectionOrder: string[];
  onChange: (enabled: string[], order: string[]) => void;
}

export function SectionPicker({
  availableSections,
  enabledSections,
  sectionOrder,
  onChange
}: SectionPickerProps) {
  // Ensure order contains all sections (enabled + disabled)
  const allSectionKeys = availableSections.map(s => s.section_key);
  const normalizedOrder = [
    ...sectionOrder.filter(k => allSectionKeys.includes(k)),
    ...allSectionKeys.filter(k => !sectionOrder.includes(k))
  ];

  const toggleSection = (sectionKey: string, isRequired: boolean) => {
    if (isRequired) return; // Can't toggle required sections
    
    const newEnabled = enabledSections.includes(sectionKey)
      ? enabledSections.filter(k => k !== sectionKey)
      : [...enabledSections, sectionKey];
    
    onChange(newEnabled, normalizedOrder);
  };

  const moveSection = (sectionKey: string, direction: 'up' | 'down') => {
    const currentIndex = normalizedOrder.indexOf(sectionKey);
    if (currentIndex === -1) return;
    
    const newIndex = direction === 'up' ? currentIndex - 1 : currentIndex + 1;
    if (newIndex < 0 || newIndex >= normalizedOrder.length) return;
    
    const newOrder = [...normalizedOrder];
    [newOrder[currentIndex], newOrder[newIndex]] = [newOrder[newIndex], newOrder[currentIndex]];
    
    onChange(enabledSections, newOrder);
  };

  const getSectionByKey = (key: string): TemplateSection | undefined => {
    return availableSections.find(s => s.section_key === key);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-heading-sm font-medium">Report Sections</h3>
          <p className="text-body-sm text-muted-foreground">
            Enable/disable sections and drag to reorder. Required sections cannot be disabled.
          </p>
        </div>
        <Badge variant="secondary">
          {enabledSections.length} of {availableSections.length} enabled
        </Badge>
      </div>

      <div className="space-y-2">
        {normalizedOrder.map((sectionKey, index) => {
          const section = getSectionByKey(sectionKey);
          if (!section) return null;
          
          const isEnabled = enabledSections.includes(sectionKey) || section.is_required;
          
          return (
            <Card 
              key={section.section_key}
              className={`transition-all ${!isEnabled ? 'opacity-50' : ''}`}
            >
              <CardContent className="p-3">
                <div className="flex items-center gap-3">
                  {/* Drag Handle */}
                  <div className="flex flex-col gap-0.5">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-5 w-5"
                      onClick={() => moveSection(section.section_key, 'up')}
                      disabled={index === 0}
                    >
                      <ChevronUp className="h-3 w-3" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-5 w-5"
                      onClick={() => moveSection(section.section_key, 'down')}
                      disabled={index === normalizedOrder.length - 1}
                    >
                      <ChevronDown className="h-3 w-3" />
                    </Button>
                  </div>
                  
                  {/* Section Info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-label-md">{section.display_name}</span>
                      {section.is_required && (
                        <Badge variant="outline" className="text-[10px] flex items-center gap-1">
                          <Lock className="h-2.5 w-2.5" />
                          Required
                        </Badge>
                      )}
                    </div>
                    {section.description && (
                      <p className="text-label-sm text-muted-foreground truncate">
                        {section.description}
                      </p>
                    )}
                  </div>
                  
                  {/* Toggle */}
                  <Switch
                    checked={isEnabled}
                    onCheckedChange={() => toggleSection(section.section_key, section.is_required)}
                    disabled={section.is_required}
                  />
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {availableSections.length === 0 && (
        <div className="text-center py-8 text-muted-foreground">
          No sections available for this report type
        </div>
      )}
    </div>
  );
}
