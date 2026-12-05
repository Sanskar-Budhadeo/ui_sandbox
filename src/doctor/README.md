# Doctor Module Structure

This directory contains all doctor-related functionality, organized for modularity and maintainability.

## Directory Structure

```
src/doctor/
├── components/           # Reusable doctor components
│   ├── layout/          # Layout components (Sidebar, Navigation, Layout)
│   └── filters/         # Filter components (SessionFilters)
├── hooks/               # Custom hooks for doctor features
│   ├── useDoctorAuth.ts
│   └── useDoctorPrescriptions.ts
├── pages/               # Doctor page components
│   ├── DoctorDashboard.tsx
│   ├── DoctorPrescriptions.tsx
│   ├── DoctorPatients.tsx
│   └── ...
└── DoctorRoutes.tsx     # Routing configuration
```

## Import Guidelines

### Layout Components
```typescript
import { DoctorLayout, useDoctorHeaderActions } from '@/doctor/components/layout';
import { DoctorBackButton } from '@/doctor/components/layout';
```

### Hooks
```typescript
import { useDoctorAuth, useDoctorPrescriptions } from '@/doctor/hooks';
import type { PrescriptionFilters } from '@/doctor/hooks';
```

### Filters
```typescript
import { SessionFilters } from '@/doctor/components/filters';
```

## Component Organization

### Layout Components (`components/layout/`)
- **DoctorLayout**: Main layout wrapper with header, sidebar, and mobile navigation
- **DoctorSidebar**: Desktop sidebar navigation
- **DoctorMobileNavigation**: Mobile bottom navigation
- **DoctorBackButton**: Reusable back button component

### Filters (`components/filters/`)
- **SessionFilters**: Shared filter components for sessions

### Hooks (`hooks/`)
- **useDoctorAuth**: Authentication and profile management
- **useDoctorPrescriptions**: Prescription data fetching and management

## Best Practices

1. **Keep components focused**: Each component should have a single responsibility
2. **Use custom hooks**: Extract data fetching and business logic into hooks
3. **Consistent imports**: Use barrel exports (index.ts) for cleaner imports
4. **Type safety**: Export types alongside implementations
5. **Modular organization**: Group related components in subdirectories

## Future Improvements

Consider adding:
- `src/doctor/utils/` - Helper functions and utilities
- `src/doctor/constants/` - Configuration and constants
- `src/doctor/types/` - TypeScript interfaces and types
- More component subdirectories (`forms/`, `tables/`, `dialogs/`)
