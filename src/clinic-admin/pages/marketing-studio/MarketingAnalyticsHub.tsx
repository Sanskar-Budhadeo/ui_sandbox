import { Card, CardContent } from '@/components/ui/card';
import { BarChart3 } from 'lucide-react';

export default function MarketingAnalyticsHub() {
  return (
    <Card className="border-dashed">
      <CardContent className="p-10 text-center space-y-2">
        <BarChart3 className="h-10 w-10 mx-auto text-muted-foreground opacity-40" />
        <h3 className="font-semibold">Analytics dashboard coming soon</h3>
        <p className="text-sm text-muted-foreground max-w-md mx-auto">
          Impressions, reach, engagement and best-time-to-post will be pulled nightly from each connected platform.
        </p>
      </CardContent>
    </Card>
  );
}
