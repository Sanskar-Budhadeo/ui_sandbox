// Enhanced Phase 2 Components
export * from './enhanced-button';
export * from './enhanced-card';
// Phase2Showcase is a demo page, not a primitive, exporting it from here creates a circular dependency
// export * from './phase2-showcase';

// Enhanced Icon exports with explicit naming to avoid conflicts
export { 
  EnhancedIcon, 
  CategoryIcon as EnhancedCategoryIcon, 
  ScoringIcon,
  type EnhancedIconProps,
  type CategoryIconProps as EnhancedCategoryIconProps,
  type ScoringIconProps
} from './enhanced-icon';

// Existing components
export * from './button';
export * from './card';
export * from './icon';
export * from './layout';
export * from './metric-grid';
export * from './progress-ring';
export * from './data-table';
export * from './score-indicator';
export * from './theme-showcase';
