
import React from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './card';
import { Button } from './button';
import { Icon, CategoryIcon } from './icon';
import { ScoreIndicator } from './score-indicator';
import { Container, Grid, Section } from './layout';
import { MetricGrid, MetricData } from './metric-grid';
import { ProgressRing } from './progress-ring';
import { DataTable, TableBadge } from './data-table';
import { 
  Heart, 
  Pill, 
  Sparkles, 
  Leaf, 
  Activity,
  CheckCircle,
  AlertTriangle,
  XCircle,
  Droplets,
  Shield,
  Zap
} from 'lucide-react';

export const ThemeShowcase: React.FC = () => {
  // Sample data for components
  const sampleMetrics: MetricData[] = [
    {
      id: '1',
      label: 'Overall Health',
      value: 85,
      icon: Activity,
      category: 'skin',
      description: 'General health assessment',
      trend: 5
    },
    {
      id: '2', 
      label: 'Hydration Level',
      value: 72,
      icon: Droplets,
      category: 'cosmetic',
      description: 'Moisture content analysis',
      trend: -2
    },
    {
      id: '3',
      label: 'Protection Factor',
      value: 94,
      icon: Shield,
      category: 'medicine',
      description: 'Safety and protection score'
    },
    {
      id: '4',
      label: 'Active Ingredients',
      value: 68,
      icon: Zap,
      category: 'hair',
      description: 'Ingredient effectiveness rating'
    }
  ];

  const tableData = [
    {
      parameter: 'pH Level',
      value: '6.5',
      status: <TableBadge value="Normal" variant="scoring" score={85} />,
      recommendation: 'Maintain current routine'
    },
    {
      parameter: 'Moisture Content',
      value: '45%',
      status: <TableBadge value="Good" variant="scoring" score={72} />,
      recommendation: 'Increase hydration'
    },
    {
      parameter: 'Elasticity',
      value: 'High',
      status: <TableBadge value="Excellent" variant="scoring" score={94} />,
      recommendation: 'Continue current care'
    }
  ];

  const tableColumns = [
    { key: 'parameter', label: 'Parameter', align: 'left' as const },
    { key: 'value', label: 'Value', align: 'center' as const },
    { key: 'status', label: 'Status', align: 'center' as const },
    { key: 'recommendation', label: 'Recommendation', align: 'left' as const }
  ];

  return (
    <Container size="xl" className="py-8">
      <Section spacing="xl">
        <div>
          <h2 className="text-display-lg font-bold mb-4">Enhanced Theme System</h2>
          <p className="text-body-lg text-muted-foreground mb-8">
            Phase 3: Advanced Components & Layout Systems with comprehensive theming
          </p>
        </div>

        {/* Layout System Demo */}
        <Card variant="elevated">
          <CardHeader>
            <CardTitle>Layout System</CardTitle>
            <CardDescription>Responsive containers, grids, and sections</CardDescription>
          </CardHeader>
          <CardContent>
            <Section spacing="lg">
              <h4 className="font-medium mb-4">Responsive Grid System</h4>
              <Grid cols={4} gap="md">
                <Card variant="minimal" className="p-4 text-center">
                  <div className="text-body-sm text-muted-foreground">Grid Item 1</div>
                </Card>
                <Card variant="minimal" className="p-4 text-center">
                  <div className="text-body-sm text-muted-foreground">Grid Item 2</div>
                </Card>
                <Card variant="minimal" className="p-4 text-center">
                  <div className="text-body-sm text-muted-foreground">Grid Item 3</div>
                </Card>
                <Card variant="minimal" className="p-4 text-center">
                  <div className="text-body-sm text-muted-foreground">Grid Item 4</div>
                </Card>
              </Grid>
            </Section>
          </CardContent>
        </Card>

        {/* Metric Grid Demo */}
        <Card variant="elevated">
          <CardHeader>
            <CardTitle>Advanced Metric System</CardTitle>
            <CardDescription>Comprehensive metric displays with theming and trends</CardDescription>
          </CardHeader>
          <CardContent>
            <MetricGrid
              title="Health Analytics Overview"
              description="Real-time health metrics with trend analysis"
              metrics={sampleMetrics}
              cols={4}
              variant="detailed"
              showTrends={true}
            />
          </CardContent>
        </Card>

        {/* Progress Ring Demo */}
        <Card variant="elevated">
          <CardHeader>
            <CardTitle>Progress Indicators</CardTitle>
            <CardDescription>Circular progress with scoring variants</CardDescription>
          </CardHeader>
          <CardContent>
            <Grid cols={4} gap="lg">
              <div className="text-center space-y-4">
                <ProgressRing 
                  value={85} 
                  size="lg" 
                  variant="scoring" 
                  showLabel={true}
                />
                <p className="text-body-sm text-muted-foreground">Excellent Score</p>
              </div>
              <div className="text-center space-y-4">
                <ProgressRing 
                  value={72} 
                  size="lg" 
                  variant="scoring" 
                  showLabel={true}
                />
                <p className="text-body-sm text-muted-foreground">Good Score</p>
              </div>
              <div className="text-center space-y-4">
                <ProgressRing 
                  value={58} 
                  size="lg" 
                  variant="scoring" 
                  showLabel={true}
                />
                <p className="text-body-sm text-muted-foreground">Average Score</p>
              </div>
              <div className="text-center space-y-4">
                <ProgressRing 
                  value={34} 
                  size="lg" 
                  variant="scoring" 
                  showLabel={true}
                />
                <p className="text-body-sm text-muted-foreground">Poor Score</p>
              </div>
            </Grid>
          </CardContent>
        </Card>

        {/* Data Table Demo */}
        <DataTable
          title="Analysis Parameters"
          description="Detailed breakdown of measurement parameters"
          columns={tableColumns}
          data={tableData}
          variant="zebra"
        />

        {/* Enhanced Button System */}
        <Card variant="elevated">
          <CardHeader>
            <CardTitle>Enhanced Button System</CardTitle>
            <CardDescription>Category and scoring variants with improved theming</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="space-y-2">
              <h4 className="font-medium">Category Variants</h4>
              <div className="flex flex-wrap gap-2">
                <Button variant="medicine">Medicine</Button>
                <Button variant="cosmetic">Cosmetic</Button>
                <Button variant="skin">Skin</Button>
                <Button variant="hair">Hair</Button>
              </div>
            </div>

            <div className="space-y-2">
              <h4 className="font-medium">Scoring Variants</h4>
              <div className="flex flex-wrap gap-2">
                <Button variant="excellent">Excellent</Button>
                <Button variant="good">Good</Button>
                <Button variant="average">Average</Button>
                <Button variant="poor">Poor</Button>
                <Button variant="critical">Critical</Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Enhanced Icon System */}
        <Card variant="elevated">
          <CardHeader>
            <CardTitle>Enhanced Icon System</CardTitle>
            <CardDescription>Category icons with background variants</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <h4 className="font-medium">Category Icons with Backgrounds</h4>
              <div className="flex gap-4 items-center">
                <CategoryIcon icon={Pill} category="medicine" background />
                <CategoryIcon icon={Sparkles} category="cosmetic" background />
                <CategoryIcon icon={Heart} category="skin" background />
                <CategoryIcon icon={Leaf} category="hair" background />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Score Indicators */}
        <Card variant="elevated">
          <CardHeader>
            <CardTitle>Score Indicator System</CardTitle>
            <CardDescription>Multiple variants for score visualization</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <h4 className="font-medium">Badge Variants</h4>
              <div className="flex flex-wrap gap-2">
                <ScoreIndicator score={95} variant="badge" />
                <ScoreIndicator score={78} variant="badge" />
                <ScoreIndicator score={62} variant="badge" />
                <ScoreIndicator score={41} variant="badge" />
                <ScoreIndicator score={18} variant="badge" />
              </div>
            </div>

            <div className="space-y-2">
              <h4 className="font-medium">Circle Variants</h4>
              <div className="flex gap-4">
                <ScoreIndicator score={95} variant="circle" size="md" />
                <ScoreIndicator score={78} variant="circle" size="md" />
                <ScoreIndicator score={62} variant="circle" size="md" />
                <ScoreIndicator score={41} variant="circle" size="md" />
                <ScoreIndicator score={18} variant="circle" size="md" />
              </div>
            </div>
          </CardContent>
        </Card>
      </Section>
    </Container>
  );
};
