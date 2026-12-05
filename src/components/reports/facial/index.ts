/**
 * Facial Report Components
 * 
 * This module exports the unified facial report component for doctor workflows.
 * The UnifiedDoctorFacialReport component intelligently handles multiple analysis
 * versions (v1, v2, v3_clinical) with automatic version detection and provides
 * clinical actions for comprehensive patient management.
 */

export { UnifiedDoctorFacialReport } from './UnifiedDoctorFacialReport';

// Export legacy components for backward compatibility
export { ClinicalFacialReport } from './ClinicalFacialReport';
