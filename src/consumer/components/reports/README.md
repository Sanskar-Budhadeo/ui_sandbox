# Consumer Reports

This directory contains all consumer-facing report components, properly organized by category.

## Directory Structure

```
src/consumer/components/reports/
├── product-analysis/      # Product scanning reports
│   ├── MedicineReport.tsx
│   ├── CosmeticReport.tsx
│   └── HairProductReport.tsx
├── self-analysis/         # Self-scanning reports
│   ├── SkinAnalysisReport.tsx
│   └── HairAnalysisReport.tsx
├── shared/                # Shared consumer components
│   ├── ReportHeader.tsx
│   ├── ScoreCard.tsx
│   ├── AnalyseButton.tsx
│   └── PersonalizationBanner.tsx
└── index.ts               # Centralized exports
```

## Usage

### Product Analysis Reports

For analyzing scanned products (medicine, cosmetics, hair products):

```tsx
import { MedicineReport, CosmeticReport, HairProductReport } from '@/consumer/components/reports';

<MedicineReport analysis={data} productName="Product Name" imageUrl={url} />
<CosmeticReport analysis={data} productName="Product Name" imageUrl={url} />
<HairProductReport analysis={data} productName="Product Name" imageUrl={url} />
```

### Self-Analysis Reports

For personal health analysis (skin, hair):

```tsx
import { SkinAnalysisReport, HairAnalysisReport } from '@/consumer/components/reports';

<SkinAnalysisReport analysis={data} imageUrl={url} />
<HairAnalysisReport analysis={data} imageUrls={urls} />
```

### Shared Components

```tsx
import { ReportHeader, ScoreCard, PersonalizationBanner } from '@/consumer/components/reports';
```

## Benefits

- ✅ Clear separation between product and self-analysis
- ✅ All consumer reports in dedicated folder
- ✅ Shared components easily accessible
- ✅ Consistent naming and structure
- ✅ Easy to maintain and extend
