import React, { useState } from 'react';
import { FileText, Download, Share2, Printer } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ClinicalFacialAnalysisJSON } from '../../types/clinicalFacialTypes';
import { safePrint } from '@/lib/print-utils';
import { useReportPatient } from '@/hooks/useReportPatient';
import { facialAgeComparison } from '@/lib/reports/facialReportValues';

interface PatientSummaryGeneratorProps {
  analysisData: ClinicalFacialAnalysisJSON;
  patientName?: string;
  patientId?: string;
  reportSource?: any;
}

export const PatientSummaryGenerator: React.FC<PatientSummaryGeneratorProps> = ({
  analysisData,
  patientName,
  patientId,
  reportSource,
}) => {
  const [showSummary, setShowSummary] = useState(false);
  const reportPatient = useReportPatient(reportSource ?? analysisData);

  const generatePatientSummary = async () => {
    setShowSummary(true);
    // Wait for render then print with robust utility
    setTimeout(async () => {
      await safePrint({
        documentTitle: `Patient Summary - ${patientName || 'Patient'} - ${new Date().toLocaleDateString()}`,
        onError: (error) => {
          console.error('Print error:', error);
        }
      });
    }, 500);
  };

  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Skin Analysis Summary',
          text: 'Your skin analysis summary is ready',
          url: window.location.href
        });
      } catch (err) {
        console.log('Share cancelled or failed');
      }
    }
  };

  if (!analysisData) return null;

  const { executive_summary, biological_age_assessment, differential_diagnosis, treatment_recommendations } = analysisData;
  const age = facialAgeComparison(biological_age_assessment?.chronological_age, biological_age_assessment?.biological_skin_age, reportPatient.patientAge);

  return (
    <>
      <Button
        variant="default"
        size="sm"
        className="h-8"
        onClick={generatePatientSummary}
      >
        <FileText className="w-4 h-4 md:mr-1" />
        <span className="hidden md:inline">Patient Summary</span>
      </Button>

      {/* Patient Summary Report - Hidden until generated */}
      {showSummary && (
        <div className="fixed inset-0 z-modal bg-white overflow-auto print:relative print:z-auto">
          {/* Print-only header */}
          <div className="hidden print:block p-8 border-b border-gray-300">
            <div className="text-center mb-6">
              <h1 className="text-3xl font-bold text-gray-900 mb-2">Karsun Inno LLP</h1>
              <p className="text-sm text-gray-600">Skin Health Analysis - Patient Summary</p>
            </div>
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <strong>Patient:</strong> {patientName || 'N/A'}
              </div>
              <div>
                <strong>Patient ID:</strong> {reportPatient.patientId || 'Not recorded'}
              </div>
              <div>
                <strong>Report Date:</strong> {new Date(analysisData.report_metadata?.analysis_date || Date.now()).toLocaleDateString()}
              </div>
              <div>
                <strong>Overall Score:</strong> {executive_summary.overall_score}/100
              </div>
            </div>
          </div>

          {/* Screen controls */}
          <div className="print:hidden sticky top-0 bg-white border-b border-gray-200 p-4 flex items-center justify-between">
            <h2 className="text-lg font-bold">Patient Summary Report</h2>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" onClick={async () => {
                await safePrint({
                  documentTitle: `Patient Summary - ${patientName || 'Patient'}`,
                });
              }}>
                <Printer className="w-4 h-4 mr-1" />
                Print
              </Button>
              {navigator.share && (
                <Button size="sm" variant="outline" onClick={handleShare}>
                  <Share2 className="w-4 h-4 mr-1" />
                  Share
                </Button>
              )}
              <Button size="sm" variant="outline" onClick={() => setShowSummary(false)}>
                Close
              </Button>
            </div>
          </div>

          {/* Patient-friendly content */}
          <div className="max-w-4xl mx-auto p-8 print:p-8">
            {/* Summary Overview */}
            <section className="mb-8">
              <h2 className="text-2xl font-bold text-gray-900 mb-4">Your Skin Analysis Summary</h2>
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-6 print:bg-white print:border-gray-300">
                <div className="grid md:grid-cols-3 gap-4 mb-4">
                  <div>
                    <div className="text-sm text-gray-600 mb-1">Overall Status</div>
                    <div className="text-lg font-bold text-gray-900">{executive_summary.assessment_level}</div>
                  </div>
                  <div>
                    <div className="text-sm text-gray-600 mb-1">Treatment Priority</div>
                    <div className="text-lg font-bold text-gray-900">{executive_summary.treatment_priority}</div>
                  </div>
                  <div>
                    <div className="text-sm text-gray-600 mb-1">Overall Score</div>
                    <div className="text-lg font-bold text-gray-900">{executive_summary.overall_score}/100</div>
                  </div>
                </div>
                <div className="text-sm text-gray-700">
                  <strong>Prognosis:</strong> {executive_summary.prognosis}
                </div>
              </div>
            </section>

            {/* Biological Age */}
            {biological_age_assessment && (
              <section className="mb-8">
                <h3 className="text-xl font-bold text-gray-900 mb-3">Your Skin Age</h3>
                <div className="bg-gray-50 rounded-lg p-4 print:bg-white print:border print:border-gray-300">
                  <div className="grid grid-cols-2 gap-4 mb-3">
                    <div>
                      <div className="text-sm text-gray-600">Your Age</div>
                      <div className="text-2xl font-bold">{age.chronologicalAge !== null ? `${age.chronologicalAge} years` : 'Not recorded'}</div>
                    </div>
                    <div>
                      <div className="text-sm text-gray-600">Skin Age</div>
                      <div className="text-2xl font-bold">{age.skinAge !== null ? `${age.skinAge} years` : 'Not recorded'}</div>
                    </div>
                  </div>
                  <p className="text-sm text-gray-700">{biological_age_assessment.clinical_implications}</p>
                </div>
              </section>
            )}

            {/* Main Findings */}
            <section className="mb-8">
              <h3 className="text-xl font-bold text-gray-900 mb-3">Main Findings</h3>
              {differential_diagnosis?.primary && (
                <div className="bg-teal-50 border border-teal-200 rounded-lg p-4 mb-3 print:bg-white print:border-gray-300">
                  <div className="font-bold text-gray-900 mb-2">{differential_diagnosis.primary.condition}</div>
                  <div className="text-sm text-gray-700">
                    Your doctor has identified this as the primary concern with {differential_diagnosis.primary.confidence}% confidence.
                  </div>
                </div>
              )}
              {executive_summary.primary_concerns.length > 0 && (
                <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 print:bg-white print:border-gray-300">
                  <div className="font-bold text-gray-900 mb-2">Areas of Concern:</div>
                  <ul className="list-disc list-inside space-y-1">
                    {executive_summary.primary_concerns.map((concern, index) => (
                      <li key={index} className="text-sm text-gray-700">{concern}</li>
                    ))}
                  </ul>
                </div>
              )}
            </section>

            {/* Treatment Plan */}
            <section className="mb-8">
              <h3 className="text-xl font-bold text-gray-900 mb-3">Your Treatment Plan</h3>
              
              {treatment_recommendations?.immediate_management && treatment_recommendations.immediate_management.items.length > 0 && (
                <div className="mb-4">
                  <div className="bg-red-50 rounded-lg p-4 print:bg-white print:border print:border-gray-300">
                    <div className="flex items-center gap-2 mb-2">
                      <span className="bg-red-600 text-white text-xs px-2 py-1 rounded font-bold">IMMEDIATE</span>
                      <span className="text-sm text-gray-600">{treatment_recommendations.immediate_management.timeline}</span>
                    </div>
                    <ul className="space-y-2">
                      {treatment_recommendations.immediate_management.items.map((item, index) => (
                        <li key={index} className="text-sm text-gray-700 flex items-start gap-2">
                          <span className="text-red-600 font-bold">•</span>
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}

              {treatment_recommendations?.short_term && treatment_recommendations.short_term.items.length > 0 && (
                <div className="mb-4">
                  <div className="bg-orange-50 rounded-lg p-4 print:bg-white print:border print:border-gray-300">
                    <div className="flex items-center gap-2 mb-2">
                      <span className="bg-orange-600 text-white text-xs px-2 py-1 rounded font-bold">SHORT-TERM</span>
                      <span className="text-sm text-gray-600">{treatment_recommendations.short_term.timeline}</span>
                    </div>
                    <ul className="space-y-2">
                      {treatment_recommendations.short_term.items.map((item, index) => (
                        <li key={index} className="text-sm text-gray-700 flex items-start gap-2">
                          <span className="text-orange-600 font-bold">•</span>
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}

              {treatment_recommendations?.medium_term && treatment_recommendations.medium_term.items.length > 0 && (
                <div className="mb-4">
                  <div className="bg-blue-50 rounded-lg p-4 print:bg-white print:border print:border-gray-300">
                    <div className="flex items-center gap-2 mb-2">
                      <span className="bg-blue-600 text-white text-xs px-2 py-1 rounded font-bold">MEDIUM-TERM</span>
                      <span className="text-sm text-gray-600">{treatment_recommendations.medium_term.timeline}</span>
                    </div>
                    <ul className="space-y-2">
                      {treatment_recommendations.medium_term.items.map((item, index) => (
                        <li key={index} className="text-sm text-gray-700 flex items-start gap-2">
                          <span className="text-blue-600 font-bold">•</span>
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}
            </section>

            {/* Important Notes */}
            <section className="mb-8">
              <div className="bg-yellow-50 border-2 border-yellow-300 rounded-lg p-4 print:bg-white print:border-gray-400">
                <h3 className="font-bold text-gray-900 mb-2">Important Information</h3>
                <ul className="space-y-2 text-sm text-gray-700">
                  <li>• Follow your doctor's instructions carefully</li>
                  <li>• Attend all scheduled follow-up appointments</li>
                  <li>• Contact your doctor if you notice any concerning changes</li>
                  <li>• Keep track of any side effects from treatments</li>
                  <li>• Protect your skin from sun exposure</li>
                </ul>
              </div>
            </section>

            {/* Disclaimer */}
            <section className="border-t border-gray-300 pt-4 mt-8">
              <div className="text-xs text-gray-600 text-center">
                <p className="font-bold mb-2">Medical Disclaimer</p>
                <p className="mb-2">
                  This summary is for informational purposes only and should not replace professional medical advice.
                  Always consult with your healthcare provider regarding your treatment plan.
                </p>
                <p className="mt-4">
                  © {new Date().getFullYear()} Karsun Inno LLP. All rights reserved.
                </p>
              </div>
            </section>
          </div>
        </div>
      )}
    </>
  );
};
