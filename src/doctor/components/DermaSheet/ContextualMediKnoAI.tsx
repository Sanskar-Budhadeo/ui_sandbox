import React, { useState, useCallback, useRef, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { 
  Bot, 
  Send, 
  ChevronRight, 
  Lightbulb, 
  Stethoscope, 
  Pill,
  FileText,
  Sparkles,
  Search,
  Loader2,
  ClipboardCopy,
  Check,
  Mic,
  MicOff
} from 'lucide-react';
import { CaseSheetData, PatientInfo } from './index';
import ReactMarkdown from 'react-markdown';
import { VOICE_DICTATION_LANG_KEY } from '@/hooks/useVoiceDictation';

const DEVANAGARI_RANGE = /[\u0900-\u097F]/;

interface ContextualMediKnoAIProps {
  patientInfo: PatientInfo | null;
  caseSheet: CaseSheetData | null;
  onSuggestion: (suggestion: { field: string; value: string }) => void;
  onCollapse: () => void;
}

interface Message {
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  sources?: any[];
  extractedFields?: ExtractedField[];
}

interface ExtractedField {
  field: string;
  label: string;
  value: string;
  applied?: boolean;
}

interface LatestAnalyses {
  facial?: {
    primary_diagnosis: any;
    skin_metrics: any;
    severity_scores: any;
    created_at: string;
  };
  hair?: {
    overall_health_score: number;
    overall_analysis: any;
    created_at: string;
  };
  targeted?: {
    diagnosis_name: string;
    severity_assessment: string;
    condition_type: string;
    confidence_score: number;
    created_at: string;
  };
}

const QUICK_ACTIONS = [
  { 
    icon: Stethoscope, 
    label: 'Suggest Diagnosis', 
    prompt: 'Based on the patient\'s symptoms and examination findings, suggest possible diagnoses with reasoning. Format your response with clear sections for Primary Diagnosis, Differential Diagnoses, and Reasoning.',
    extractFields: ['primary_diagnosis', 'differential_diagnoses']
  },
  { 
    icon: Pill, 
    label: 'Treatment Options', 
    prompt: 'Recommend evidence-based treatment options for the current diagnosis. Include topical treatments, oral medications if needed, and lifestyle recommendations. Format with clear sections.',
    extractFields: ['treatment_plan', 'medications_prescribed']
  },
  { 
    icon: FileText, 
    label: 'Generate SOAP Notes', 
    prompt: 'Generate comprehensive SOAP notes based on the current case sheet data. Format with Subjective, Objective, Assessment, and Plan sections.',
    extractFields: ['history_of_present_illness', 'skin_examination', 'primary_diagnosis', 'treatment_plan']
  },
  { 
    icon: Lightbulb, 
    label: 'Differential Diagnosis', 
    prompt: 'Provide differential diagnoses to consider and tests to rule them out. List them in order of likelihood.',
    extractFields: ['differential_diagnoses', 'investigations_ordered']
  }
];

const FIELD_LABELS: Record<string, string> = {
  chief_complaint: 'Chief Complaint',
  history_of_present_illness: 'History of Present Illness',
  skin_examination: 'Skin Examination',
  primary_diagnosis: 'Primary Diagnosis',
  differential_diagnoses: 'Differential Diagnoses',
  treatment_plan: 'Treatment Plan',
  medications_prescribed: 'Medications',
  investigations_ordered: 'Investigations',
  follow_up_instructions: 'Follow-up Instructions',
  patient_education: 'Patient Education'
};

export const ContextualMediKnoAI: React.FC<ContextualMediKnoAIProps> = ({
  patientInfo,
  caseSheet,
  onSuggestion,
  onCollapse
}) => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const inputRef = useRef('');
  inputRef.current = input;
  const [isLoading, setIsLoading] = useState(false);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [latestAnalyses, setLatestAnalyses] = useState<LatestAnalyses>({});
  const [isListening, setIsListening] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<any>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  // Load latest AI analyses when component mounts or patientId changes
  useEffect(() => {
    const loadAnalyses = async () => {
      if (!patientInfo?.id) return;

      try {
        const [facialResult, hairResult, targetedResult] = await Promise.all([
          supabase
            .from('comprehensive_facial_analysis')
            .select('primary_diagnosis, skin_metrics, severity_scores, created_at')
            .eq('patient_id', patientInfo.id)
            .eq('is_active', true)
            .order('created_at', { ascending: false })
            .limit(1)
            .maybeSingle(),
          supabase
            .from('comprehensive_hair_analysis')
            .select('overall_health_score, overall_analysis, created_at')
            .eq('patient_id', patientInfo.id)
            .eq('is_active', true)
            .order('created_at', { ascending: false })
            .limit(1)
            .maybeSingle(),
          supabase
            .from('targeted_skin_analysis')
            .select('diagnosis_name, severity_assessment, condition_type, confidence_score, created_at')
            .eq('patient_id', patientInfo.id)
            .order('created_at', { ascending: false })
            .limit(1)
            .maybeSingle()
        ]);

        setLatestAnalyses({
          facial: facialResult.data || undefined,
          hair: hairResult.data || undefined,
          targeted: targetedResult.data || undefined
        });
      } catch (error) {
        console.error('Error loading AI analyses:', error);
      }
    };

    loadAnalyses();
  }, [patientInfo?.id]);

  const buildPatientContext = useCallback(() => {
    if (!patientInfo) return '';

    const age = patientInfo.birth_date 
      ? Math.floor((new Date().getTime() - new Date(patientInfo.birth_date).getTime()) / (365.25 * 24 * 60 * 60 * 1000))
      : 'Unknown';

    let context = `
PATIENT CONTEXT:
- Name: ${patientInfo.full_name}
- Age: ${age} years
- Gender: ${patientInfo.gender || 'Not specified'}
- Known Allergies: ${patientInfo.allergies?.join(', ') || 'None documented'}
- Medical Conditions: ${patientInfo.medical_conditions?.join(', ') || 'None documented'}
`;

    // Check if SOAP notes have content
    const hasSoapContent = caseSheet && (
      caseSheet.chief_complaint || 
      caseSheet.history_of_present_illness || 
      caseSheet.skin_examination ||
      caseSheet.primary_diagnosis
    );

    if (hasSoapContent && caseSheet) {
      context += `
CURRENT VISIT:
- Chief Complaint: ${caseSheet.chief_complaint || 'Not recorded'}
- History of Present Illness: ${caseSheet.history_of_present_illness || 'Not recorded'}
- Skin Examination: ${caseSheet.skin_examination || 'Not recorded'}
- Current Diagnosis: ${caseSheet.primary_diagnosis || 'Pending'}
- Differential Diagnoses: ${caseSheet.differential_diagnoses?.join(', ') || 'None listed'}

${caseSheet.ai_diagnosis_summary ? `AI SUMMARY:\n${caseSheet.ai_diagnosis_summary}` : ''}
`;
    } else {
      // Use AI scan data as fallback when SOAP is empty
      context += `
AI SCAN ANALYSIS DATA (SOAP not yet documented):
`;
      
      if (latestAnalyses.facial) {
        const diagnosis = latestAnalyses.facial.primary_diagnosis;
        context += `
FACIAL/SKIN ANALYSIS (${latestAnalyses.facial.created_at}):
- Primary Diagnosis: ${typeof diagnosis === 'object' ? JSON.stringify(diagnosis) : diagnosis || 'N/A'}
- Skin Metrics: ${JSON.stringify(latestAnalyses.facial.skin_metrics || {})}
- Severity Scores: ${JSON.stringify(latestAnalyses.facial.severity_scores || {})}
`;
      }

      if (latestAnalyses.targeted) {
        context += `
TARGETED SKIN ANALYSIS (${latestAnalyses.targeted.created_at}):
- Diagnosis: ${latestAnalyses.targeted.diagnosis_name || 'N/A'}
- Condition Type: ${latestAnalyses.targeted.condition_type || 'N/A'}
- Severity: ${latestAnalyses.targeted.severity_assessment || 'N/A'}
- Confidence: ${latestAnalyses.targeted.confidence_score || 'N/A'}%
`;
      }

      if (latestAnalyses.hair) {
        context += `
HAIR ANALYSIS (${latestAnalyses.hair.created_at}):
- Overall Health Score: ${latestAnalyses.hair.overall_health_score || 'N/A'}
- Analysis: ${typeof latestAnalyses.hair.overall_analysis === 'object' ? JSON.stringify(latestAnalyses.hair.overall_analysis) : latestAnalyses.hair.overall_analysis || 'N/A'}
`;
      }

      if (!latestAnalyses.facial && !latestAnalyses.targeted && !latestAnalyses.hair) {
        context += `No AI analysis data available for this patient yet.`;
      }
    }

    return context;
  }, [patientInfo, caseSheet, latestAnalyses]);

  /**
   * Some Android/Chrome builds ignore `recognition.lang` for hi-IN / mr-IN and
   * return romanised text. Rewrite it back into Devanagari before the question
   * is sent, mirroring the shared dictation hook.
   */
  const normalizeDictatedScript = useCallback(async (dictationLang: string) => {
    if (dictationLang !== 'hi-IN' && dictationLang !== 'mr-IN') return;
    const current = (inputRef.current || '').trim();
    if (!current || DEVANAGARI_RANGE.test(current)) return;
    try {
      const { data, error } = await supabase.functions.invoke('normalize-dictation', {
        body: { text: current, lang: dictationLang },
      });
      const next = typeof data?.text === 'string' ? data.text.trim() : '';
      if (!error && next && DEVANAGARI_RANGE.test(next)) setInput(next);
    } catch {
      /* keep the raw dictation */
    }
  }, []);

  // Voice input functionality
  const startVoiceInput = useCallback(() => {
    if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
      toast.error('Voice input not supported in this browser');
      return;
    }

    const SpeechRecognition = (window as any).webkitSpeechRecognition || (window as any).SpeechRecognition;
    const recognition = new SpeechRecognition();
    
    recognition.continuous = false;
    recognition.interimResults = true;
    // Respect the dictation language the user picked elsewhere in the app
    // (issues #64 / #67 — Hindi must not come back as romanised Hinglish).
    let dictationLang = 'en-IN';
    try {
      dictationLang = window.localStorage.getItem(VOICE_DICTATION_LANG_KEY) || 'en-IN';
    } catch {
      /* storage unavailable — fall back to English (India) */
    }
    recognition.lang = dictationLang;

    recognition.onstart = () => {
      setIsListening(true);
    };

    recognition.onresult = (event: any) => {
      const transcript = Array.from(event.results)
        .map((result: any) => result[0].transcript)
        .join('');
      setInput(transcript);
    };

    recognition.onend = () => {
      setIsListening(false);
      void normalizeDictatedScript(dictationLang);
    };

    recognition.onerror = (event: any) => {
      console.error('Speech recognition error:', event.error);
      setIsListening(false);
      if (event.error !== 'aborted') {
        toast.error('Voice recognition error: ' + event.error);
      }
    };

    recognitionRef.current = recognition;
    recognition.start();
  }, []);

  const stopVoiceInput = useCallback(() => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
    }
    setIsListening(false);
  }, []);

  // Extract applicable fields from AI response
  const extractFieldsFromResponse = useCallback((content: string, targetFields?: string[]): ExtractedField[] => {
    const fields: ExtractedField[] = [];
    
    // Pattern matching for common sections
    const patterns: Record<string, RegExp[]> = {
      primary_diagnosis: [
        /Primary Diagnosis[:\s]*([^\n]+)/i,
        /Diagnosis[:\s]*([^\n]+)/i,
        /Assessment[:\s]*([^\n]+)/i
      ],
      differential_diagnoses: [
        /Differential Diagnos[ei]s[:\s]*([\s\S]*?)(?=\n\n|\n[A-Z]|$)/i
      ],
      treatment_plan: [
        /Treatment Plan[:\s]*([\s\S]*?)(?=\n\n[A-Z]|$)/i,
        /Plan[:\s]*([\s\S]*?)(?=\n\n[A-Z]|$)/i
      ],
      skin_examination: [
        /Objective[:\s]*([\s\S]*?)(?=\n\n[A-Z]|Assessment|$)/i,
        /Examination[:\s]*([\s\S]*?)(?=\n\n[A-Z]|$)/i
      ],
      history_of_present_illness: [
        /Subjective[:\s]*([\s\S]*?)(?=\n\n[A-Z]|Objective|$)/i,
        /History of Present Illness[:\s]*([\s\S]*?)(?=\n\n[A-Z]|$)/i
      ],
      investigations_ordered: [
        /Investigations?[:\s]*([\s\S]*?)(?=\n\n[A-Z]|$)/i,
        /Tests?[:\s]*([\s\S]*?)(?=\n\n[A-Z]|$)/i
      ],
      follow_up_instructions: [
        /Follow[- ]?up[:\s]*([\s\S]*?)(?=\n\n[A-Z]|$)/i
      ]
    };

    const fieldsToCheck = targetFields || Object.keys(patterns);

    for (const field of fieldsToCheck) {
      const fieldPatterns = patterns[field];
      if (!fieldPatterns) continue;

      for (const pattern of fieldPatterns) {
        const match = content.match(pattern);
        if (match && match[1]?.trim()) {
          let value = match[1].trim();
          // Clean up the value
          value = value.replace(/^\*+|\*+$/g, '').trim();
          if (value.length > 10) { // Only add meaningful content
            fields.push({
              field,
              label: FIELD_LABELS[field] || field,
              value: value.substring(0, 500) // Limit length
            });
            break;
          }
        }
      }
    }

    return fields;
  }, []);

  const sendMessage = useCallback(async (content: string, targetFields?: string[]) => {
    if (!content.trim()) return;

    const userMessage: Message = {
      role: 'user',
      content,
      timestamp: new Date()
    };
    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setIsLoading(true);

    try {
      const patientContext = buildPatientContext();
      const messageWithContext = patientContext 
        ? `${patientContext}\n\nDOCTOR'S QUERY:\n${content}`
        : content;

      const { data, error } = await supabase.functions.invoke('medikno-assistant', {
        body: {
          message: messageWithContext,
          conversationId
        }
      });

      if (error) throw error;

      // Extract applicable fields from the response
      const extractedFields = extractFieldsFromResponse(data.content, targetFields);

      const assistantMessage: Message = {
        role: 'assistant',
        content: data.content,
        timestamp: new Date(),
        sources: data.sources,
        extractedFields: extractedFields.length > 0 ? extractedFields : undefined
      };
      setMessages(prev => [...prev, assistantMessage]);

      if (!conversationId && data.conversationId) {
        setConversationId(data.conversationId);
      }
    } catch (error: any) {
      console.error('MediKno AI error:', error);
      toast.error('Failed to get AI response');
    } finally {
      setIsLoading(false);
    }
  }, [conversationId, buildPatientContext, extractFieldsFromResponse]);

  const handleQuickAction = (action: typeof QUICK_ACTIONS[0]) => {
    sendMessage(action.prompt, action.extractFields);
  };

  const handleApplyField = (msgIndex: number, fieldIndex: number, field: ExtractedField) => {
    onSuggestion({ field: field.field, value: field.value });
    
    // Mark as applied
    setMessages(prev => prev.map((msg, i) => {
      if (i === msgIndex && msg.extractedFields) {
        const updatedFields = [...msg.extractedFields];
        updatedFields[fieldIndex] = { ...updatedFields[fieldIndex], applied: true };
        return { ...msg, extractedFields: updatedFields };
      }
      return msg;
    }));

    toast.success(`Applied to ${field.label}`);
  };

  // Data context indicator
  const hasPatientContext = !!patientInfo;
  const hasSoapData = caseSheet && (caseSheet.chief_complaint || caseSheet.skin_examination);
  const hasAiScanData = latestAnalyses.facial || latestAnalyses.hair || latestAnalyses.targeted;

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="px-4 py-3 border-b border-border/70 flex items-center justify-between bg-background">
        <div className="flex items-center gap-2.5">
          <div className="h-8 w-8 rounded-lg bg-teal-50 dark:bg-teal-950/60 border border-teal-200/70 dark:border-teal-800/60 flex items-center justify-center">
            <Bot className="h-4 w-4 text-teal-700 dark:text-teal-300" />
          </div>
          <div>
            <h3 className="font-semibold text-sm leading-tight">MediKno AI</h3>
            <p className="text-[11px] text-muted-foreground">Clinical Decision Support</p>
          </div>
        </div>
        <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground hover:text-foreground" onClick={onCollapse} aria-label="Close AI panel">
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>

      {/* Quick Actions */}
      <div className="p-2 border-b">
        <p className="text-xs text-muted-foreground mb-2 px-1">Quick Actions</p>
        <div className="grid grid-cols-2 gap-1.5">
          {QUICK_ACTIONS.map((action, idx) => (
            <Button
              key={idx}
              variant="outline"
              size="sm"
              className="h-auto py-2 px-2 justify-start text-xs"
              onClick={() => handleQuickAction(action)}
              disabled={isLoading}
            >
              <action.icon className="h-3 w-3 mr-1.5 flex-shrink-0" />
              <span className="truncate">{action.label}</span>
            </Button>
          ))}
        </div>
      </div>

      {/* Messages */}
      <ScrollArea className="flex-1 min-h-0 p-3" ref={scrollRef}>
        {messages.length === 0 ? (
          <div className="text-center py-8">
            <Sparkles className="h-8 w-8 mx-auto text-primary/40 mb-3" />
            <p className="text-sm text-muted-foreground">
              Ask me anything about this patient's case or use the quick actions above.
            </p>
            {/* Context indicator badges */}
            <div className="flex flex-wrap justify-center gap-1.5 mt-3">
              {hasPatientContext && (
                <Badge variant="secondary" className="text-xs">
                  Patient loaded
                </Badge>
              )}
              {hasSoapData && (
                <Badge variant="secondary" className="text-xs bg-scoring-good/20 text-scoring-good">
                  SOAP data
                </Badge>
              )}
              {hasAiScanData && !hasSoapData && (
                <Badge variant="secondary" className="text-xs bg-category-cosmetic/20 text-category-cosmetic">
                  AI Scan data
                </Badge>
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {messages.map((msg, idx) => (
              <div key={idx}>
                <div className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div
                    className={`max-w-[90%] rounded-lg p-3 text-sm ${
                      msg.role === 'user'
                        ? 'bg-primary text-primary-foreground'
                        : 'bg-muted'
                    }`}
                  >
                    {msg.role === 'assistant' ? (
                      <div className="prose prose-sm dark:prose-invert max-w-none">
                        <ReactMarkdown>{msg.content}</ReactMarkdown>
                      </div>
                    ) : (
                      msg.content
                    )}
                    
                    {msg.sources && msg.sources.length > 0 && (
                      <div className="mt-2 pt-2 border-t border-border/50">
                        <p className="text-xs text-muted-foreground mb-1">Sources:</p>
                        <div className="flex flex-wrap gap-1">
                          {msg.sources.slice(0, 3).map((source: any, i: number) => (
                            <a
                              key={i}
                              href={source.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-xs text-primary hover:underline"
                            >
                              {source.title?.substring(0, 30)}...
                            </a>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Apply to Sheet buttons */}
                {msg.extractedFields && msg.extractedFields.length > 0 && (
                  <div className="mt-2 ml-2 p-2 bg-accent/30 rounded-lg">
                    <p className="text-xs font-medium text-muted-foreground mb-2 flex items-center gap-1">
                      <ClipboardCopy className="h-3 w-3" />
                      Apply to Case Sheet:
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {msg.extractedFields.map((field, fieldIdx) => (
                        <Button
                          key={fieldIdx}
                          variant={field.applied ? "secondary" : "outline"}
                          size="sm"
                          className="h-7 text-xs"
                          onClick={() => handleApplyField(idx, fieldIdx, field)}
                          disabled={field.applied}
                        >
                          {field.applied ? (
                            <Check className="h-3 w-3 mr-1" />
                          ) : null}
                          {field.label}
                        </Button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ))}
            
            {isLoading && (
              <div className="flex justify-start">
                <div className="bg-muted rounded-lg p-3">
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Researching...</span>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </ScrollArea>

      {/* Input with Mic */}
      <div className="p-3 border-t">
        <div className="flex gap-2">
          <Input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={isListening ? "Listening..." : "Ask about this patient..."}
            className={`flex-1 text-sm ${isListening ? 'border-destructive ring-destructive/20 ring-2' : ''}`}
            onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && sendMessage(input)}
            disabled={isLoading}
          />
          <Button
            variant={isListening ? "destructive" : "outline"}
            size="icon"
            onClick={() => isListening ? stopVoiceInput() : startVoiceInput()}
            disabled={isLoading}
            title={isListening ? "Stop listening" : "Voice input"}
          >
            {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
          </Button>
          <Button 
            size="icon" 
            onClick={() => sendMessage(input)}
            disabled={!input.trim() || isLoading}
          >
            <Send className="h-4 w-4" />
          </Button>
        </div>
        <p className="text-xs text-muted-foreground mt-2 text-center">
          <Search className="h-3 w-3 inline mr-1" />
          Web research enabled
        </p>
      </div>
    </div>
  );
};
