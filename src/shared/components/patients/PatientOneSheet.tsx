import { useClinic } from '@/hooks/useClinic';
import React from 'react';
import { usePatientOneSheet } from '@/hooks/usePatientOneSheet';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { cn } from '@/lib/utils';
import { 
  Calendar, IndianRupee, Wallet, Package, Activity, FileText,
  CheckCircle, AlertTriangle, MessageCircle, Dna, Heart,
  Clock, Pill
} from 'lucide-react';
import { format } from 'date-fns';
import { patientContactEmail } from '@/lib/patients/patientContactEmail';

interface PatientOneSheetProps {
  patientId: string;
  doctorId?: string;
}

const getSeverityColor = (score: number) => {
  if (score >= 85) return 'text-scoring-excellent bg-scoring-excellent/10';
  if (score >= 70) return 'text-scoring-good bg-scoring-good/10';
  if (score >= 50) return 'text-scoring-average bg-scoring-average/10';
  if (score >= 30) return 'text-scoring-poor bg-scoring-poor/10';
  return 'text-scoring-critical bg-scoring-critical/10';
};

const getSeverityLabel = (score: number) => {
  if (score >= 85) return 'Excellent';
  if (score >= 70) return 'Good';
  if (score >= 50) return 'Fair';
  if (score >= 30) return 'Needs Attention';
  return 'Critical';
};

const calculateAge = (birthDate: string) => {
  const today = new Date();
  const birth = new Date(birthDate);
  let age = today.getFullYear() - birth.getFullYear();
  const m = today.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) age--;
  return age;
};

const formatPhone = (phone: string) => phone.replace(/[^0-9]/g, '').slice(-10);

const getWhatsAppLink = (phone: string) => {
  const digits = formatPhone(phone);
  return `https://wa.me/91${digits}`;
};

export const PatientOneSheet: React.FC<PatientOneSheetProps> = ({ patientId, doctorId }) => {
  const { clinic } = useClinic();
  const { data, isLoading, error } = usePatientOneSheet(patientId, doctorId, clinic?.id);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="text-sm text-destructive bg-destructive/10 p-4 rounded-lg">
        Failed to load patient data.
      </div>
    );
  }

  const { profile, consent, stats, aiSummary, packages, recentInvoices, recentVisits, prescriptions } = data;
  const initials = profile.full_name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);

  return (
    <div className="space-y-4 print:space-y-3">
      {/* Header — Patient Identity */}
      <Card className="border-border">
        <CardContent className="p-4">
          <div className="flex items-start gap-4">
            <Avatar className="h-14 w-14 shrink-0">
              <AvatarImage src={profile.avatar_url} alt={profile.full_name} />
              <AvatarFallback className="bg-primary/10 text-primary font-semibold text-lg">
                {initials}
              </AvatarFallback>
            </Avatar>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-lg font-semibold text-foreground">{profile.full_name}</h2>
                {profile.allergies && profile.allergies.length > 0 && (
                  <Badge variant="destructive" className="gap-1 text-xs">
                    <AlertTriangle className="w-3 h-3" />
                    Allergies
                  </Badge>
                )}
                {consent.consent_given ? (
                  <Badge variant="outline" className="gap-1 text-xs text-scoring-excellent border-scoring-excellent/30">
                    <CheckCircle className="w-3 h-3" />
                    Consent
                  </Badge>
                ) : (
                  <Badge variant="outline" className="gap-1 text-xs text-scoring-average border-scoring-average/30">
                    Pending Consent
                  </Badge>
                )}
              </div>

              <div className="flex items-center gap-3 text-sm text-muted-foreground mt-1 flex-wrap">
                {profile.birth_date && <span>{calculateAge(profile.birth_date)}y</span>}
                {profile.gender && <span className="capitalize">{profile.gender}</span>}
                {patientContactEmail(profile.email) && <span className="break-all">{patientContactEmail(profile.email)}</span>}
              </div>

              {profile.phone && (
                <div className="flex items-center gap-2 mt-1.5">
                  <span className="text-sm text-muted-foreground">{profile.phone}</span>
                  <a
                    href={getWhatsAppLink(profile.phone)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs text-scoring-excellent hover:underline"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    WhatsApp
                  </a>
                </div>
              )}

              {profile.allergies && profile.allergies.length > 0 && (
                <div className="flex items-center gap-1.5 mt-2 flex-wrap">
                  <span className="text-xs font-medium text-scoring-poor">Allergies:</span>
                  {profile.allergies.map(a => (
                    <Badge key={a} variant="outline" className="text-xs border-scoring-poor/30 text-scoring-poor">{a}</Badge>
                  ))}
                </div>
              )}
              {profile.medical_conditions && profile.medical_conditions.length > 0 && (
                <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                  <span className="text-xs font-medium text-muted-foreground">Medical:</span>
                  {profile.medical_conditions.map(c => (
                    <Badge key={c} variant="secondary" className="text-xs">{c}</Badge>
                  ))}
                </div>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Quick Stats */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { icon: Calendar, label: 'Total Visits', value: stats.totalVisits, color: 'text-primary', bg: 'bg-primary/10' },
          { icon: Clock, label: 'Last Visit', value: stats.lastVisitDate ? format(new Date(stats.lastVisitDate), 'dd MMM yy') : '—', color: 'text-muted-foreground', bg: 'bg-muted' },
          { icon: Dna, label: 'Bio Age', value: aiSummary.biologicalAge ? `${aiSummary.biologicalAge}y` : '—', color: aiSummary.biologicalAge ? 'text-category-cosmetic' : 'text-muted-foreground', bg: aiSummary.biologicalAge ? 'bg-category-cosmetic/10' : 'bg-muted' },
          { icon: Wallet, label: 'Wallet', value: `₹${stats.walletBalance.toLocaleString()}`, color: 'text-scoring-excellent', bg: 'bg-scoring-excellent/10' },
          { icon: IndianRupee, label: 'Outstanding', value: stats.outstandingAmount > 0 ? `₹${stats.outstandingAmount.toLocaleString()}` : '₹0', color: stats.outstandingAmount > 0 ? 'text-scoring-poor' : 'text-scoring-excellent', bg: stats.outstandingAmount > 0 ? 'bg-scoring-poor/10' : 'bg-scoring-excellent/10' },
          { icon: Package, label: 'Packages', value: stats.activePackages, color: stats.activePackages > 0 ? 'text-category-cosmetic' : 'text-muted-foreground', bg: stats.activePackages > 0 ? 'bg-category-cosmetic/10' : 'bg-muted' },
        ].map(stat => (
          <Card key={stat.label} className="border-border/50">
            <CardContent className="p-3">
              <div className="flex items-center gap-2">
                <div className={cn('p-1.5 rounded-md', stat.bg)}>
                  <stat.icon className={cn('w-3.5 h-3.5', stat.color)} />
                </div>
                <div className="min-w-0">
                  <p className="text-[10px] text-muted-foreground truncate">{stat.label}</p>
                  <p className={cn('text-sm font-semibold truncate', stat.color)}>{stat.value}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* AI Scan Summary */}
      {(aiSummary.latestFacialScore != null || aiSummary.latestHairScore != null) && (
        <Card className="border-border/50">
          <CardHeader className="pb-2 pt-3 px-4">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Activity className="w-4 h-4 text-primary" />
              AI Scan Summary
            </CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-3">
            <div className="flex items-center gap-4 flex-wrap">
              {aiSummary.latestFacialScore != null && (
                <div className="flex items-center gap-2">
                  <span className="text-xs text-muted-foreground">Facial:</span>
                  <Badge className={cn('text-xs', getSeverityColor(aiSummary.latestFacialScore))}>
                    {aiSummary.latestFacialScore}/100 · {getSeverityLabel(aiSummary.latestFacialScore)}
                  </Badge>
                </div>
              )}
              {aiSummary.latestHairScore != null && (
                <div className="flex items-center gap-2">
                  <span className="text-xs text-muted-foreground">Hair:</span>
                  <Badge className={cn('text-xs', getSeverityColor(aiSummary.latestHairScore))}>
                    {aiSummary.latestHairScore}/100 · {getSeverityLabel(aiSummary.latestHairScore)}
                  </Badge>
                </div>
              )}
            </div>
            {aiSummary.keyFindings.length > 0 && (
              <div className="flex items-center gap-2 mt-2 flex-wrap">
                {aiSummary.keyFindings.map(f => (
                  <Badge key={f.label} variant="outline" className={cn('text-xs', getSeverityColor(f.score))}>
                    {f.label}: {f.score}%
                  </Badge>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Packages & Sessions */}
        {packages.length > 0 && (
          <Card className="border-border/50">
            <CardHeader className="pb-2 pt-3 px-4">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <Package className="w-4 h-4 text-category-cosmetic" />
                Packages & Sessions
              </CardTitle>
            </CardHeader>
            <CardContent className="px-4 pb-3 space-y-3">
              {packages.map(pkg => {
                const pct = pkg.totalSessions > 0 ? (pkg.sessionsUsed / pkg.totalSessions) * 100 : 0;
                return (
                  <div key={pkg.id} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-foreground">{pkg.name}</span>
                      <span className="text-muted-foreground">
                        {pkg.sessionsUsed}/{pkg.totalSessions} · Valid: {format(new Date(pkg.validUntil), 'dd MMM yy')}
                      </span>
                    </div>
                    <Progress value={pct} className="h-1.5" />
                  </div>
                );
              })}
            </CardContent>
          </Card>
        )}

        {/* Billing Snapshot */}
        <Card className="border-border/50">
          <CardHeader className="pb-2 pt-3 px-4">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <IndianRupee className="w-4 h-4 text-scoring-excellent" />
              Billing Snapshot
            </CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-3">
            <div className="flex items-center gap-4 mb-2 text-xs text-muted-foreground">
              <span>Lifetime: <strong className="text-foreground">₹{stats.totalRevenue.toLocaleString()}</strong></span>
              {stats.totalVisits > 0 && (
                <span>Avg/visit: <strong className="text-foreground">₹{Math.round(stats.totalRevenue / stats.totalVisits).toLocaleString()}</strong></span>
              )}
            </div>
            {recentInvoices.length > 0 ? (
              <div className="space-y-1.5">
                {recentInvoices.map(inv => (
                  <div key={inv.id} className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground">{inv.invoiceNumber}</span>
                    <div className="flex items-center gap-2">
                      <span className="text-foreground font-medium">₹{inv.totalAmount.toLocaleString()}</span>
                      <Badge variant="outline" className={cn('text-[10px]',
                        inv.status === 'paid' ? 'text-scoring-excellent border-scoring-excellent/30' :
                        inv.status === 'partially_paid' ? 'text-scoring-average border-scoring-average/30' :
                        'text-scoring-poor border-scoring-poor/30'
                      )}>
                        {inv.status === 'partially_paid' ? 'Partial' : inv.status}
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">No invoices yet</p>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Visit History */}
        <Card className="border-border/50">
          <CardHeader className="pb-2 pt-3 px-4">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Calendar className="w-4 h-4 text-primary" />
              Recent Visits
            </CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-3">
            {recentVisits.length > 0 ? (
              <div className="space-y-1.5">
                {recentVisits.slice(0, 8).map(v => (
                  <div key={v.id} className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground">
                      {format(new Date(v.date), 'dd MMM yy')} · {v.doctorName}
                    </span>
                    <Badge variant="outline" className={cn('text-[10px]',
                      v.status === 'completed' ? 'text-scoring-excellent border-scoring-excellent/30' :
                      v.status === 'cancelled' ? 'text-scoring-poor border-scoring-poor/30' :
                      'text-muted-foreground'
                    )}>
                      {v.status}
                    </Badge>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">No visits yet</p>
            )}
          </CardContent>
        </Card>

        {/* Consent & Prescriptions */}
        <Card className="border-border/50">
          <CardHeader className="pb-2 pt-3 px-4">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <FileText className="w-4 h-4 text-muted-foreground" />
              Consent & Prescriptions
            </CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-3">
            <div className="flex items-center gap-4 flex-wrap text-xs">
              <div className="flex items-center gap-1.5">
                {consent.consent_given ? (
                  <CheckCircle className="w-3.5 h-3.5 text-scoring-excellent" />
                ) : (
                  <AlertTriangle className="w-3.5 h-3.5 text-scoring-average" />
                )}
                <span className="text-muted-foreground">
                  Consent: <strong className={consent.consent_given ? 'text-scoring-excellent' : 'text-scoring-average'}>
                    {consent.consent_given ? 'Given' : 'Pending'}
                  </strong>
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <Pill className="w-3.5 h-3.5 text-category-medicine" />
                <span className="text-muted-foreground">
                  Active Rx: <strong className="text-foreground">{prescriptions.activeCount}</strong>
                </span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default PatientOneSheet;
