import React from 'react';
import { Clock, Calendar, Scissors, Sun, Moon, Repeat } from 'lucide-react';

interface CarePlanSection {
  title: string;
  icon: React.ReactNode;
  items: string[];
  color: string;
}

interface ConsumerCarePlanProps {
  variant: 'hair' | 'skin';
  immediateActions?: string[];
  longTermGoals?: string[];
  professionalRecommendations?: string[];
  morningRoutine?: string[];
  eveningRoutine?: string[];
  weeklyTreatments?: string[];
}

export const ConsumerCarePlan: React.FC<ConsumerCarePlanProps> = ({
  variant,
  immediateActions = [],
  longTermGoals = [],
  professionalRecommendations = [],
  morningRoutine = [],
  eveningRoutine = [],
  weeklyTreatments = []
}) => {
  const hairSections: CarePlanSection[] = [
    {
      title: 'Do This Now',
      icon: <Clock className="w-4 h-4" />,
      items: immediateActions.slice(0, 4),
      color: 'bg-scoring-excellent/10 border-scoring-excellent/20 text-scoring-excellent'
    },
    {
      title: 'Long Term Goals',
      icon: <Calendar className="w-4 h-4" />,
      items: longTermGoals.slice(0, 3),
      color: 'bg-primary/10 border-primary/20 text-primary'
    },
    {
      title: 'Salon Visits',
      icon: <Scissors className="w-4 h-4" />,
      items: professionalRecommendations.slice(0, 2),
      color: 'bg-category-hair/10 border-category-hair/20 text-category-hair'
    }
  ].filter(section => section.items.length > 0);

  const skinSections: CarePlanSection[] = [
    {
      title: 'Morning Routine',
      icon: <Sun className="w-4 h-4" />,
      items: morningRoutine.slice(0, 4),
      color: 'bg-scoring-average/10 border-scoring-average/20 text-scoring-average'
    },
    {
      title: 'Evening Routine',
      icon: <Moon className="w-4 h-4" />,
      items: eveningRoutine.slice(0, 4),
      color: 'bg-primary/10 border-primary/20 text-primary'
    },
    {
      title: 'Weekly Care',
      icon: <Repeat className="w-4 h-4" />,
      items: weeklyTreatments.slice(0, 2),
      color: 'bg-category-skin/10 border-category-skin/20 text-category-skin'
    }
  ].filter(section => section.items.length > 0);

  const sections = variant === 'hair' ? hairSections : skinSections;

  if (sections.length === 0) {
    return null;
  }

  return (
    <div className="bg-card rounded-xl border border-border p-4 sm:p-5">
      <h3 className="text-base font-semibold text-foreground mb-4">
        📋 Your {variant === 'hair' ? 'Care' : 'Skincare'} Plan
      </h3>
      
      <div className="space-y-4">
        {sections.map((section, sectionIndex) => (
          <div 
            key={sectionIndex}
            className={`p-3 rounded-lg border ${section.color.split(' ').slice(0, 2).join(' ')}`}
          >
            <div className="flex items-center gap-2 mb-2">
              <span className={section.color.split(' ')[2]}>
                {section.icon}
              </span>
              <h4 className="text-sm font-semibold text-foreground">
                {section.title}
              </h4>
            </div>
            
            <ul className="space-y-1.5">
              {section.items.map((item, itemIndex) => (
                <li 
                  key={itemIndex}
                  className="flex items-start gap-2 text-sm text-foreground"
                >
                  <span className="text-muted-foreground mt-0.5">
                    {itemIndex + 1}.
                  </span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
};
