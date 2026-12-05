import React from 'react';
import { Card } from '@/components/ui/card';
import { Check } from 'lucide-react';

interface Template {
  id: string;
  name: string;
  description: string;
  preview: string;
}

interface TemplateLibraryProps {
  selectedTemplate: string;
  onSelectTemplate: (templateId: string) => void;
}

const TEMPLATES: Template[] = [
  {
    id: 'classic',
    name: 'Classic Side-by-Side',
    description: 'Traditional before/after layout with vertical divider',
    preview: `
      <svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg">
        <rect width="200" height="200" fill="#f5f5f5"/>
        <rect x="10" y="30" width="80" height="140" fill="#e0e0e0" rx="4"/>
        <rect x="110" y="30" width="80" height="140" fill="#d0d0d0" rx="4"/>
        <line x1="100" y1="30" x2="100" y2="170" stroke="#999" stroke-width="2"/>
        <text x="50" y="20" text-anchor="middle" font-size="10" font-weight="bold" fill="#333">BEFORE</text>
        <text x="150" y="20" text-anchor="middle" font-size="10" font-weight="bold" fill="#333">AFTER</text>
        <text x="100" y="190" text-anchor="middle" font-size="8" fill="#666">CLINIC NAME</text>
      </svg>
    `
  },
  {
    id: 'stacked',
    name: 'Stacked Vertical',
    description: 'One above the other for portrait-style posts',
    preview: `
      <svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg">
        <rect width="200" height="200" fill="#f5f5f5"/>
        <rect x="20" y="20" width="160" height="70" fill="#e0e0e0" rx="4"/>
        <rect x="20" y="110" width="160" height="70" fill="#d0d0d0" rx="4"/>
        <text x="30" y="15" font-size="9" font-weight="bold" fill="#333">BEFORE</text>
        <text x="30" y="105" font-size="9" font-weight="bold" fill="#333">AFTER</text>
        <text x="100" y="195" text-anchor="middle" font-size="8" fill="#666">CLINIC NAME</text>
      </svg>
    `
  },
  {
    id: 'diagonal',
    name: 'Diagonal Split',
    description: 'Modern diagonal division between images',
    preview: `
      <svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <clipPath id="topLeft">
            <polygon points="0,0 200,0 200,200 0,0"/>
          </clipPath>
          <clipPath id="bottomRight">
            <polygon points="0,0 200,200 0,200"/>
          </clipPath>
        </defs>
        <rect width="200" height="200" fill="#f5f5f5"/>
        <rect width="200" height="200" fill="#e0e0e0" clip-path="url(#topLeft)"/>
        <rect width="200" height="200" fill="#d0d0d0" clip-path="url(#bottomRight)"/>
        <line x1="0" y1="0" x2="200" y2="200" stroke="white" stroke-width="3"/>
        <text x="50" y="50" font-size="10" font-weight="bold" fill="white">BEFORE</text>
        <text x="140" y="180" font-size="10" font-weight="bold" fill="white">AFTER</text>
      </svg>
    `
  },
  {
    id: 'minimal',
    name: 'Minimal with Border',
    description: 'Clean design with elegant borders',
    preview: `
      <svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg">
        <rect width="200" height="200" fill="#f5f5f5"/>
        <rect x="15" y="35" width="70" height="130" fill="#e0e0e0" rx="2" stroke="#333" stroke-width="2"/>
        <rect x="115" y="35" width="70" height="130" fill="#d0d0d0" rx="2" stroke="#333" stroke-width="2"/>
        <text x="50" y="25" text-anchor="middle" font-size="8" fill="#333">BEFORE</text>
        <text x="150" y="25" text-anchor="middle" font-size="8" fill="#333">AFTER</text>
        <text x="100" y="185" text-anchor="middle" font-size="7" fill="#666">CLINIC NAME</text>
      </svg>
    `
  }
];

export const TemplateLibrary: React.FC<TemplateLibraryProps> = ({
  selectedTemplate,
  onSelectTemplate
}) => {
  return (
    <div className="space-y-4">
      <div>
        <h4 className="text-sm font-medium mb-3">Choose Template</h4>
        <div className="grid grid-cols-2 gap-3">
          {TEMPLATES.map((template) => (
            <Card
              key={template.id}
              className={`p-3 cursor-pointer transition-all hover:shadow-md ${
                selectedTemplate === template.id
                  ? 'border-primary ring-2 ring-primary/20'
                  : 'border-border hover:border-primary/50'
              }`}
              onClick={() => onSelectTemplate(template.id)}
            >
              <div className="relative">
                <div
                  className="aspect-square rounded bg-muted overflow-hidden mb-2"
                  dangerouslySetInnerHTML={{ __html: template.preview }}
                />
                {selectedTemplate === template.id && (
                  <div className="absolute top-1 right-1 p-1 rounded-full bg-primary text-primary-foreground">
                    <Check className="h-3 w-3" />
                  </div>
                )}
              </div>
              <div>
                <p className="text-xs font-medium mb-1">{template.name}</p>
                <p className="text-xs text-muted-foreground line-clamp-2">
                  {template.description}
                </p>
              </div>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
};
