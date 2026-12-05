# Report Components Documentation

## Overview
This directory contains all report components for the Medikno application, organized by analysis type (hair, facial/skin).

## Architecture

### Doctor Reports (Consolidated)
Doctor-facing reports have been consolidated into unified components that handle multiple contexts and versions.

#### Hair Reports
**Main Component**: `UnifiedDoctorHairReport`
- **Location**: `src/components/reports/hair/UnifiedDoctorHairReport.tsx`
- **Purpose**: Single unified component for all doctor hair analysis reports
- **Features**:
  - Clinical actions toolbar (reports, timeline, comparisons, treatment plans)
  - Context-aware rendering (`full` vs `embedded` mode)
  - Conditional clinical actions based on context
  - Comprehensive clinical assessment
  - Regional analysis with image support

**Usage**:
```tsx
import { UnifiedDoctorHairReport } from '@/components/reports/hair';

<UnifiedDoctorHairReport
  analysis={hairAnalysisData}
  patientName="John Doe"
  mode="full" // or "embedded"
  showClinicalActions={true} // optional, defaults to true
/>
```

#### Facial Reports
**Main Component**: `UnifiedDoctorFacialReport`
- **Location**: `src/components/reports/facial/UnifiedDoctorFacialReport.tsx`
- **Purpose**: Intelligent wrapper that handles all facial analysis versions
- **Supported Versions**:
  - v1: Legacy comprehensive facial analysis
  - v2: Modern clinical facial analysis
  - v3_clinical: Latest clinical analysis format
- **Features**:
  - Automatic version detection
  - Clinical actions for all versions
  - Delegates to appropriate report component
  - Unified interface across versions

**Usage**:
```tsx
import { UnifiedDoctorFacialReport } from '@/components/reports/facial';

<UnifiedDoctorFacialReport
  analysis={facialAnalysisData}
  patientName="Jane Smith"
  mode="full" // or "embedded"
  showClinicalActions={true} // optional, defaults to true
/>
```

### Consumer Reports (Unchanged)
Consumer self-analysis reports remain separate and unchanged:
- Hair analysis: Uses `hair_analysis` table
- Skin analysis: Uses `skin_analysis` table

## Component Props

### UnifiedDoctorHairReport Props
```typescript
interface UnifiedDoctorHairReportProps {
  analysis: DatabaseComprehensiveHairAnalysis;
  patientName: string;
  mode?: 'full' | 'embedded';           // default: 'full'
  showClinicalActions?: boolean;        // default: true
}
```

### UnifiedDoctorFacialReport Props
```typescript
interface UnifiedDoctorFacialReportProps {
  analysis: any; // v1, v2, or v3_clinical format
  patientName: string;
  mode?: 'full' | 'embedded';           // default: 'full'
  showClinicalActions?: boolean;        // default: true
}
```

## Modes

### Full Mode (`mode="full"`)
- Used for standalone report pages
- Shows clinical actions toolbar
- Full feature set enabled
- Used in: `DoctorComprehensiveHairReport.tsx`

### Embedded Mode (`mode="embedded"`)
- Used for modal/dialog presentations
- Optionally hides clinical actions
- Compact presentation
- Used in: `DoctorUnifiedReport.tsx`, `SessionReportGenerator.tsx`

## Clinical Actions

When `showClinicalActions={true}` and `mode="full"`, reports display:

1. **Generate/View Clinical Report** - AI-generated clinical summary
2. **Multi-Session Timeline** - View all sessions for patient
3. **Compare with Baseline** - Generate progress comparison
4. **Generate Treatment Plan** - Create AI treatment recommendations

These actions are automatically hidden when:
- `mode="embedded"` (can be overridden)
- Missing `sessionId` or `patientId`
- `showClinicalActions={false}`

## Data Flow

```
Doctor Pages
    ↓
UnifiedDoctorReport (router)
    ↓
Unified Components (hair/facial)
    ↓
    ├── Clinical Actions (if enabled)
    ├── Report Rendering (version-aware)
    └── Modals (timeline, comparison, treatment)
```

## Database Tables

### Doctor-Supervised Analysis
- `comprehensive_hair_analysis` - Multi-region hair analysis
- `comprehensive_facial_analysis` - Multi-region facial analysis (v1, v2, v3_clinical)

### Consumer Self-Analysis (Separate)
- `hair_analysis` - Consumer hair self-scans
- `skin_analysis` - Consumer skin self-scans

## Adding New Features

To add features to doctor reports:

### Hair Reports
Edit: `src/components/reports/hair/UnifiedDoctorHairReport.tsx`

### Facial Reports
1. For all versions: Edit `src/components/reports/facial/UnifiedDoctorFacialReport.tsx`
2. For v2/v3_clinical only: Edit `src/components/reports/facial/ClinicalFacialReport.tsx`
3. For v1 only: Edit `src/components/reports/facial/ComprehensiveFacialReport.tsx`

## Migration Guide

If you need to migrate old code:

### Before (Old)
```tsx
// Hair
import { DatabaseComprehensiveHairReport } from './DatabaseComprehensiveHairReport';
// or
import { ConsolidatedHairReport } from './ConsolidatedHairReport';

// Facial
import { ClinicalFacialReport } from './ClinicalFacialReport';
import { ComprehensiveFacialReport } from './ComprehensiveFacialReport';
```

### After (New)
```tsx
// Hair
import { UnifiedDoctorHairReport } from '@/components/reports/hair';

// Facial
import { UnifiedDoctorFacialReport } from '@/components/reports/facial';
```

## Related Documentation
- See `CONSOLIDATION_SUMMARY.md` for detailed consolidation history
- See component JSDoc comments for inline documentation
- See TypeScript interfaces for full prop definitions

## Support
For questions or issues, check:
1. Component prop types (TypeScript autocomplete)
2. This README
3. CONSOLIDATION_SUMMARY.md
4. Individual component files (they have JSDoc comments)
