import React from 'react';
import { 
  EnhancedButton, 
  EnhancedCard, 
  EnhancedCardHeader, 
  EnhancedCardTitle, 
  EnhancedCardDescription, 
  EnhancedCardContent,
  EnhancedIcon,
  EnhancedCategoryIcon as CategoryIcon,
  ScoringIcon
} from '@/components/ui';
import { Container, Grid, Section } from '@/components/ui/layout';
import { 
  Play, 
  Zap, 
  Shield, 
  Heart, 
  Pill,
  Brush,
  Droplets,
  Scissors,
  Star
} from 'lucide-react';

export const Phase2Showcase = () => {
  return (
    <Container className="py-8">
      <Section spacing="lg">
        <div className="text-center mb-8">
          <h1 className="hero-title mb-4">Phase 2: Component Standardization</h1>
          <p className="hero-subtitle">
            Enhanced button system, comprehensive icon theming, and refined card components
          </p>
        </div>

        {/* Button System Showcase */}
        <EnhancedCard variant="elevated" padding="lg">
          <EnhancedCardHeader>
            <EnhancedCardTitle>Enhanced Button System</EnhancedCardTitle>
            <EnhancedCardDescription>
              Standardized button hierarchy with proper CTA styling and category variants
            </EnhancedCardDescription>
          </EnhancedCardHeader>
          <EnhancedCardContent>
            <Grid cols={3} gap="lg">
              <div className="space-y-4">
                <h4 className="card-title">Primary Actions</h4>
                <div className="space-y-3">
                  <EnhancedButton variant="primary" size="lg">
                    Start Analysis
                  </EnhancedButton>
                  <EnhancedButton variant="demo" size="lg">
                    <Play className="w-4 h-4" />
                    Watch Demo
                  </EnhancedButton>
                  <EnhancedButton variant="outline" size="default">
                    Learn More
                  </EnhancedButton>
                </div>
              </div>

              <div className="space-y-4">
                <h4 className="card-title">Category Variants</h4>
                <div className="space-y-3">
                  <EnhancedButton variant="medicine" size="default">
                    <Pill className="w-4 h-4" />
                    Medicine
                  </EnhancedButton>
                  <EnhancedButton variant="cosmetic" size="default">
                    <Brush className="w-4 h-4" />
                    Cosmetic
                  </EnhancedButton>
                  <EnhancedButton variant="skin" size="default">
                    <Droplets className="w-4 h-4" />
                    Skin Care
                  </EnhancedButton>
                  <EnhancedButton variant="hair" size="default">
                    <Scissors className="w-4 h-4" />
                    Hair Care
                  </EnhancedButton>
                </div>
              </div>

              <div className="space-y-4">
                <h4 className="card-title">Scoring Variants</h4>
                <div className="space-y-3">
                  <EnhancedButton variant="excellent" size="sm">
                    Excellent (85+)
                  </EnhancedButton>
                  <EnhancedButton variant="good" size="sm">
                    Good (70-84)
                  </EnhancedButton>
                  <EnhancedButton variant="average" size="sm">
                    Average (50-69)
                  </EnhancedButton>
                  <EnhancedButton variant="poor" size="sm">
                    Poor (30-49)
                  </EnhancedButton>
                  <EnhancedButton variant="critical" size="sm">
                    Critical (0-29)
                  </EnhancedButton>
                </div>
              </div>
            </Grid>
          </EnhancedCardContent>
        </EnhancedCard>

        {/* Icon System Showcase */}
        <EnhancedCard variant="elevated" padding="lg">
          <EnhancedCardHeader>
            <EnhancedCardTitle>Enhanced Icon System</EnhancedCardTitle>
            <EnhancedCardDescription>
              Standardized Lucide React icons with category-specific theming and proper sizing
            </EnhancedCardDescription>
          </EnhancedCardHeader>
          <EnhancedCardContent>
            <Grid cols={3} gap="lg">
              <div className="space-y-4">
                <h4 className="card-title">Size Variants</h4>
                <div className="flex items-center gap-4">
                  <EnhancedIcon icon={Star} size="xs" />
                  <EnhancedIcon icon={Star} size="sm" />
                  <EnhancedIcon icon={Star} size="md" />
                  <EnhancedIcon icon={Star} size="lg" />
                  <EnhancedIcon icon={Star} size="xl" />
                  <EnhancedIcon icon={Star} size="2xl" />
                </div>
              </div>

              <div className="space-y-4">
                <h4 className="card-title">Category Icons</h4>
                <div className="space-y-3">
                  <div className="flex items-center gap-3">
                    <CategoryIcon category="medicine" icon={Pill} withBackground />
                    <span className="text-body-md">Medicine</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <CategoryIcon category="cosmetic" icon={Brush} withBackground />
                    <span className="text-body-md">Cosmetic</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <CategoryIcon category="skin" icon={Droplets} withBackground />
                    <span className="text-body-md">Skin Care</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <CategoryIcon category="hair" icon={Scissors} withBackground />
                    <span className="text-body-md">Hair Care</span>
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                <h4 className="card-title">Scoring Icons</h4>
                <div className="space-y-3">
                  <div className="flex items-center gap-3">
                    <ScoringIcon score={90} icon={Shield} withBackground />
                    <span className="text-body-md">Excellent (90%)</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <ScoringIcon score={75} icon={Shield} withBackground />
                    <span className="text-body-md">Good (75%)</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <ScoringIcon score={55} icon={Shield} withBackground />
                    <span className="text-body-md">Average (55%)</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <ScoringIcon score={35} icon={Shield} withBackground />
                    <span className="text-body-md">Poor (35%)</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <ScoringIcon score={15} icon={Shield} withBackground />
                    <span className="text-body-md">Critical (15%)</span>
                  </div>
                </div>
              </div>
            </Grid>
          </EnhancedCardContent>
        </EnhancedCard>

        {/* Card System Showcase */}
        <EnhancedCard variant="elevated" padding="lg">
          <EnhancedCardHeader>
            <EnhancedCardTitle>Enhanced Card System</EnhancedCardTitle>
            <EnhancedCardDescription>
              Clean, minimal card designs with category theming and proper visual hierarchy
            </EnhancedCardDescription>
          </EnhancedCardHeader>
          <EnhancedCardContent>
            <Grid cols={2} gap="lg">
              <div className="space-y-4">
                <h4 className="card-title">Basic Card Variants</h4>
                <div className="space-y-4">
                  <EnhancedCard variant="minimal" padding="sm">
                    <div className="flex items-center gap-3">
                      <EnhancedIcon icon={Zap} variant="default" />
                      <div>
                        <h5 className="font-medium">Minimal Card</h5>
                        <p className="text-body-sm text-muted-foreground">Subtle styling</p>
                      </div>
                    </div>
                  </EnhancedCard>

                  <EnhancedCard variant="default" padding="sm">
                    <div className="flex items-center gap-3">
                      <EnhancedIcon icon={Shield} variant="default" />
                      <div>
                        <h5 className="font-medium">Default Card</h5>
                        <p className="text-body-sm text-muted-foreground">Standard styling</p>
                      </div>
                    </div>
                  </EnhancedCard>

                  <EnhancedCard variant="interactive" padding="sm">
                    <div className="flex items-center gap-3">
                      <EnhancedIcon icon={Heart} variant="default" />
                      <div>
                        <h5 className="font-medium">Interactive Card</h5>
                        <p className="text-body-sm text-muted-foreground">Hover effects</p>
                      </div>
                    </div>
                  </EnhancedCard>
                </div>
              </div>

              <div className="space-y-4">
                <h4 className="card-title">Category-Themed Cards</h4>
                <div className="space-y-4">
                  <EnhancedCard variant="medicine" padding="sm">
                    <div className="flex items-center gap-3">
                      <CategoryIcon category="medicine" icon={Pill} />
                      <div>
                        <h5 className="font-medium">Medicine Analysis</h5>
                        <p className="text-body-sm text-muted-foreground">Drug safety insights</p>
                      </div>
                    </div>
                  </EnhancedCard>

                  <EnhancedCard variant="cosmetic" padding="sm">
                    <div className="flex items-center gap-3">
                      <CategoryIcon category="cosmetic" icon={Brush} />
                      <div>
                        <h5 className="font-medium">Cosmetic Review</h5>
                        <p className="text-body-sm text-muted-foreground">Beauty product analysis</p>
                      </div>
                    </div>
                  </EnhancedCard>

                  <EnhancedCard variant="skin" padding="sm">
                    <div className="flex items-center gap-3">
                      <CategoryIcon category="skin" icon={Droplets} />
                      <div>
                        <h5 className="font-medium">Skin Assessment</h5>
                        <p className="text-body-sm text-muted-foreground">Dermatological insights</p>
                      </div>
                    </div>
                  </EnhancedCard>

                  <EnhancedCard variant="hair" padding="sm">
                    <div className="flex items-center gap-3">
                      <CategoryIcon category="hair" icon={Scissors} />
                      <div>
                        <h5 className="font-medium">Hair Analysis</h5>
                        <p className="text-body-sm text-muted-foreground">Scalp and hair health</p>
                      </div>
                    </div>
                  </EnhancedCard>
                </div>
              </div>
            </Grid>
          </EnhancedCardContent>
        </EnhancedCard>
      </Section>
    </Container>
  );
};
