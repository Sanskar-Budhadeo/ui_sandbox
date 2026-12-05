import { useState } from 'react';
import { motion } from 'framer-motion';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { 
  useOutcomeScores, 
  GAIS_LABELS, 
  getGAISColor, 
  getGAISBgColor,
  CreateOutcomeScore 
} from '@/hooks/useOutcomeScores';
import { TrendingUp, TrendingDown, Minus, User, Stethoscope, Camera } from 'lucide-react';

interface GAISScoreCardProps {
  sessionId?: string;
  patientId: string;
  doctorId?: string;
  clinicId?: string;
  baselinePhotoUrl?: string;
  followupPhotoUrl?: string;
  onScoreSubmitted?: () => void;
  readOnly?: boolean;
}

const GAIS_SCALE = [-3, -2, -1, 0, 1, 2, 3];

export const GAISScoreCard = ({
  sessionId,
  patientId,
  doctorId,
  clinicId,
  baselinePhotoUrl,
  followupPhotoUrl,
  onScoreSubmitted,
  readOnly = false,
}: GAISScoreCardProps) => {
  const { doctorGAIS, patientGAIS, createScore, isLoading } = useOutcomeScores(sessionId, patientId);
  const [doctorScore, setDoctorScore] = useState<number | null>(doctorGAIS?.score_value ?? null);
  const [patientScore, setPatientScore] = useState<number | null>(patientGAIS?.score_value ?? null);
  const [doctorNotes, setDoctorNotes] = useState('');
  const [patientNotes, setPatientNotes] = useState('');
  const [activeTab, setActiveTab] = useState<'doctor' | 'patient'>('doctor');

  const handleSubmitScore = async (type: 'doctor' | 'patient') => {
    const score = type === 'doctor' ? doctorScore : patientScore;
    const notes = type === 'doctor' ? doctorNotes : patientNotes;

    if (score === null) return;

    const newScore: CreateOutcomeScore = {
      session_id: sessionId,
      patient_id: patientId,
      doctor_id: doctorId,
      clinic_id: clinicId,
      score_type: type === 'doctor' ? 'gais_doctor' : 'gais_patient',
      score_value: score,
      scored_by: doctorId,
      baseline_photo_url: baselinePhotoUrl,
      followup_photo_url: followupPhotoUrl,
      notes,
    };

    await createScore.mutateAsync(newScore);
    onScoreSubmitted?.();
  };

  const getScoreIcon = (score: number) => {
    if (score > 0) return <TrendingUp className="h-4 w-4" />;
    if (score < 0) return <TrendingDown className="h-4 w-4" />;
    return <Minus className="h-4 w-4" />;
  };

  const ScoreSelector = ({ 
    value, 
    onChange, 
    disabled 
  }: { 
    value: number | null; 
    onChange: (v: number) => void; 
    disabled?: boolean;
  }) => (
    <div className="grid grid-cols-7 gap-1">
      {GAIS_SCALE.map((score) => {
        const isSelected = value === score;
        const label = GAIS_LABELS[score];
        
        return (
          <motion.button
            key={score}
            whileHover={{ scale: disabled ? 1 : 1.05 }}
            whileTap={{ scale: disabled ? 1 : 0.95 }}
            onClick={() => !disabled && onChange(score)}
            disabled={disabled}
            className={cn(
              'flex flex-col items-center p-2 rounded-lg border-2 transition-all',
              isSelected 
                ? `${getGAISBgColor(score)} border-current ${getGAISColor(score)}`
                : 'border-border hover:border-muted-foreground/50 bg-card',
              disabled && 'opacity-50 cursor-not-allowed'
            )}
          >
            <span className={cn(
              'text-lg font-bold',
              isSelected ? getGAISColor(score) : 'text-foreground'
            )}>
              {score > 0 ? `+${score}` : score}
            </span>
            <span className="text-[10px] text-muted-foreground leading-tight text-center mt-1">
              {label?.label.split(' ')[0]}
            </span>
          </motion.button>
        );
      })}
    </div>
  );

  const ExistingScoreDisplay = ({ 
    score, 
    type 
  }: { 
    score: number; 
    type: 'doctor' | 'patient';
  }) => (
    <div className={cn('p-4 rounded-lg', getGAISBgColor(score))}>
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          {type === 'doctor' ? <Stethoscope className="h-4 w-4" /> : <User className="h-4 w-4" />}
          <span className="font-medium">{type === 'doctor' ? 'Doctor' : 'Patient'} Assessment</span>
        </div>
        <Badge variant="outline" className={getGAISColor(score)}>
          {score > 0 ? `+${score}` : score}
        </Badge>
      </div>
      <p className={cn('text-lg font-semibold', getGAISColor(score))}>
        {getScoreIcon(score)} {GAIS_LABELS[score]?.label}
      </p>
      <p className="text-sm text-muted-foreground mt-1">
        {GAIS_LABELS[score]?.description}
      </p>
    </div>
  );

  return (
    <Card>
      <CardHeader className="pb-4">
        <CardTitle className="flex items-center gap-2">
          <TrendingUp className="h-5 w-5 text-primary" />
          GAIS Outcome Score
        </CardTitle>
        <CardDescription>
          Global Aesthetic Improvement Scale (-3 to +3)
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Before/After Photos */}
        {(baselinePhotoUrl || followupPhotoUrl) && (
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label className="text-xs text-muted-foreground">Baseline</Label>
              {baselinePhotoUrl ? (
                <img 
                  src={baselinePhotoUrl} 
                  alt="Baseline" 
                  className="w-full aspect-square object-cover rounded-lg border"
                />
              ) : (
                <div className="w-full aspect-square bg-muted rounded-lg flex items-center justify-center">
                  <Camera className="h-8 w-8 text-muted-foreground" />
                </div>
              )}
            </div>
            <div className="space-y-2">
              <Label className="text-xs text-muted-foreground">Follow-up</Label>
              {followupPhotoUrl ? (
                <img 
                  src={followupPhotoUrl} 
                  alt="Follow-up" 
                  className="w-full aspect-square object-cover rounded-lg border"
                />
              ) : (
                <div className="w-full aspect-square bg-muted rounded-lg flex items-center justify-center">
                  <Camera className="h-8 w-8 text-muted-foreground" />
                </div>
              )}
            </div>
          </div>
        )}

        {/* Existing Scores Display */}
        {(doctorGAIS || patientGAIS) && readOnly && (
          <div className="space-y-3">
            {doctorGAIS && (
              <ExistingScoreDisplay score={doctorGAIS.score_value} type="doctor" />
            )}
            {patientGAIS && (
              <ExistingScoreDisplay score={patientGAIS.score_value} type="patient" />
            )}
          </div>
        )}

        {/* Score Entry Tabs */}
        {!readOnly && (
          <>
            <div className="flex gap-2 border-b">
              <button
                onClick={() => setActiveTab('doctor')}
                className={cn(
                  'px-4 py-2 text-sm font-medium transition-colors relative',
                  activeTab === 'doctor' 
                    ? 'text-primary' 
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                <div className="flex items-center gap-2">
                  <Stethoscope className="h-4 w-4" />
                  Doctor Assessment
                </div>
                {activeTab === 'doctor' && (
                  <motion.div 
                    layoutId="gais-tab"
                    className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary"
                  />
                )}
              </button>
              <button
                onClick={() => setActiveTab('patient')}
                className={cn(
                  'px-4 py-2 text-sm font-medium transition-colors relative',
                  activeTab === 'patient' 
                    ? 'text-primary' 
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                <div className="flex items-center gap-2">
                  <User className="h-4 w-4" />
                  Patient Assessment
                </div>
                {activeTab === 'patient' && (
                  <motion.div 
                    layoutId="gais-tab"
                    className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary"
                  />
                )}
              </button>
            </div>

            {/* Doctor Score Entry */}
            {activeTab === 'doctor' && (
              <div className="space-y-4">
                {doctorGAIS ? (
                  <ExistingScoreDisplay score={doctorGAIS.score_value} type="doctor" />
                ) : (
                  <>
                    <ScoreSelector 
                      value={doctorScore} 
                      onChange={setDoctorScore}
                      disabled={createScore.isPending}
                    />
                    
                    {doctorScore !== null && (
                      <motion.div
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        className={cn('p-3 rounded-lg', getGAISBgColor(doctorScore))}
                      >
                        <p className={cn('font-medium', getGAISColor(doctorScore))}>
                          {GAIS_LABELS[doctorScore]?.label}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          {GAIS_LABELS[doctorScore]?.description}
                        </p>
                      </motion.div>
                    )}

                    <div className="space-y-2">
                      <Label>Clinical Notes (Optional)</Label>
                      <Textarea
                        value={doctorNotes}
                        onChange={(e) => setDoctorNotes(e.target.value)}
                        placeholder="Add observations about the treatment outcome..."
                        rows={3}
                      />
                    </div>

                    <Button 
                      onClick={() => handleSubmitScore('doctor')}
                      disabled={doctorScore === null || createScore.isPending}
                      className="w-full"
                    >
                      {createScore.isPending ? 'Saving...' : 'Submit Doctor Assessment'}
                    </Button>
                  </>
                )}
              </div>
            )}

            {/* Patient Score Entry */}
            {activeTab === 'patient' && (
              <div className="space-y-4">
                {patientGAIS ? (
                  <ExistingScoreDisplay score={patientGAIS.score_value} type="patient" />
                ) : (
                  <>
                    <ScoreSelector 
                      value={patientScore} 
                      onChange={setPatientScore}
                      disabled={createScore.isPending}
                    />
                    
                    {patientScore !== null && (
                      <motion.div
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        className={cn('p-3 rounded-lg', getGAISBgColor(patientScore))}
                      >
                        <p className={cn('font-medium', getGAISColor(patientScore))}>
                          {GAIS_LABELS[patientScore]?.label}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          {GAIS_LABELS[patientScore]?.description}
                        </p>
                      </motion.div>
                    )}

                    <div className="space-y-2">
                      <Label>Patient Feedback (Optional)</Label>
                      <Textarea
                        value={patientNotes}
                        onChange={(e) => setPatientNotes(e.target.value)}
                        placeholder="How does the patient feel about the results..."
                        rows={3}
                      />
                    </div>

                    <Button 
                      onClick={() => handleSubmitScore('patient')}
                      disabled={patientScore === null || createScore.isPending}
                      className="w-full"
                    >
                      {createScore.isPending ? 'Saving...' : 'Submit Patient Assessment'}
                    </Button>
                  </>
                )}
              </div>
            )}
          </>
        )}

        {/* GAIS Scale Reference */}
        <div className="pt-4 border-t">
          <p className="text-xs text-muted-foreground mb-2">GAIS Scale Reference:</p>
          <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
            {GAIS_SCALE.map((score) => (
              <div key={score} className="flex items-center gap-2">
                <span className={cn('font-mono', getGAISColor(score))}>
                  {score > 0 ? `+${score}` : score}
                </span>
                <span className="text-muted-foreground truncate">
                  {GAIS_LABELS[score]?.label}
                </span>
              </div>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

export default GAISScoreCard;
