import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useClinicAdminAuth } from '../hooks/useClinicAdminAuth';
import { useClinicAdminHeaderActions } from '../hooks/useClinicAdminHeaderActions';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { Progress } from '@/components/ui/progress';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { Plus, Star, TrendingUp, Users, Loader2, Award, Target, BarChart3, AlertTriangle } from 'lucide-react';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { STAFF_ROLE_LABELS, StaffRole } from '@/config/roleConfig';
import { useAuth } from '@/contexts/AuthContext';

const RATING_LABELS: Record<number, string> = {
  1: 'Poor',
  2: 'Below Average',
  3: 'Average',
  4: 'Good',
  5: 'Excellent',
};

const RATING_COLORS: Record<number, string> = {
  1: 'text-red-500',
  2: 'text-orange-500',
  3: 'text-amber-500',
  4: 'text-green-500',
  5: 'text-emerald-600',
};

const STATUS_VARIANTS: Record<string, 'default' | 'secondary' | 'outline' | 'destructive'> = {
  draft: 'outline',
  submitted: 'secondary',
  finalized: 'default',
};

function RatingStars({ rating, size = 'sm' }: { rating: number; size?: 'sm' | 'md' }) {
  const iconSize = size === 'sm' ? 'h-3.5 w-3.5' : 'h-5 w-5';
  return (
    <div className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map(i => (
        <Star
          key={i}
          className={`${iconSize} ${i <= Math.round(rating) ? 'fill-amber-400 text-amber-400' : 'text-muted-foreground/30'}`}
        />
      ))}
      <span className={`ml-1.5 text-xs font-semibold ${RATING_COLORS[Math.round(rating)] || ''}`}>
        {rating.toFixed(1)}
      </span>
    </div>
  );
}

export default function PerformanceDashboard() {
  const { clinicId } = useClinicAdminAuth();
  const { user } = useAuth();
  const { setActions, clearActions } = useClinicAdminHeaderActions();
  const [activeTab, setActiveTab] = useState('reviews');
  const [showReviewDialog, setShowReviewDialog] = useState(false);
  const queryClient = useQueryClient();

  useEffect(() => {
    setActions(
      <Button onClick={() => setShowReviewDialog(true)}>
        <Plus className="h-4 w-4 mr-2" />
        New Review
      </Button>
    );
    return () => clearActions();
  }, [setActions, clearActions]);

  // Fetch staff members
  const { data: staffMembers } = useQuery({
    queryKey: ['hr-staff-members', clinicId],
    queryFn: async () => {
      if (!clinicId) return [];
      const { data, error } = await supabase
        .from('staff_members')
        .select('*')
        .eq('clinic_id', clinicId)
        .eq('is_active', true)
        .order('full_name');
      if (error) throw error;
      return data || [];
    },
    enabled: !!clinicId,
    refetchInterval: 120_000,
    refetchOnWindowFocus: true,
  });

  // Fetch performance reviews
  const { data: reviews, isLoading: reviewsLoading } = useQuery({
    queryKey: ['staff-performance-reviews', clinicId],
    queryFn: async () => {
      if (!clinicId) return [];
      const { data, error } = await supabase
        .from('staff_performance_reviews')
        .select('*, staff_members(full_name, role, employee_code, department)')
        .eq('clinic_id', clinicId)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data || [];
    },
    enabled: !!clinicId,
    refetchInterval: 120_000,
    refetchOnWindowFocus: true,
  });

  // Compute dashboard stats
  const avgOverall = reviews?.length
    ? reviews.reduce((s, r) => s + (Number(r.overall_rating) || 0), 0) / reviews.length
    : 0;
  const topPerformers = reviews
    ?.filter(r => r.status === 'finalized' && Number(r.overall_rating) >= 4)
    .slice(0, 5) || [];
  const needsImprovement = reviews
    ?.filter(r => r.status === 'finalized' && Number(r.overall_rating) <= 2)
    .slice(0, 5) || [];

  // Staff-wise average ratings
  const staffRatings = staffMembers?.map(staff => {
    const staffReviews = reviews?.filter(r => r.staff_member_id === staff.id && r.status === 'finalized') || [];
    if (staffReviews.length === 0) return null;
    const avg = staffReviews.reduce((s, r) => s + (Number(r.overall_rating) || 0), 0) / staffReviews.length;
    return { ...staff, avgRating: avg, reviewCount: staffReviews.length };
  }).filter(Boolean).sort((a: any, b: any) => b.avgRating - a.avgRating) || [];

  const heroStats = [
    { label: 'Total Reviews', value: reviews?.length || 0, sub: 'All time', icon: Star, gradient: 'from-primary/15 to-primary/5', border: 'border-t-primary', iconBg: 'bg-primary/15', iconColor: 'text-primary' },
    { label: 'Avg Rating', value: avgOverall.toFixed(1), sub: 'Overall average', icon: TrendingUp, gradient: 'from-scoring-average/15 to-scoring-average/5', border: 'border-t-scoring-average', iconBg: 'bg-scoring-average/15', iconColor: 'text-scoring-average' },
    { label: 'Top Performers', value: topPerformers.length, sub: 'Rating ≥ 4.0', icon: Award, gradient: 'from-scoring-excellent/15 to-scoring-excellent/5', border: 'border-t-scoring-excellent', iconBg: 'bg-scoring-excellent/15', iconColor: 'text-scoring-excellent' },
    { label: 'Needs Improvement', value: needsImprovement.length, sub: 'Rating ≤ 2.0', icon: AlertTriangle, gradient: 'from-scoring-poor/15 to-scoring-poor/5', border: 'border-t-scoring-poor', iconBg: 'bg-scoring-poor/15', iconColor: 'text-scoring-poor' },
  ];

  return (
    <div className="space-y-6">
      {/* Hero Stats */}
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
        {heroStats.map((card, i) => (
          <motion.div key={card.label} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06 }}>
            <Card className={cn('border-t-2 overflow-hidden', card.border)}>
              <div className={cn('bg-gradient-to-br p-3', card.gradient)}>
                <div className="flex items-center gap-2 mb-2">
                  <div className={cn('w-7 h-7 rounded-lg flex items-center justify-center', card.iconBg)}>
                    <card.icon className={cn('h-3.5 w-3.5', card.iconColor)} />
                  </div>
                  <span className="text-xs font-medium text-muted-foreground">{card.label}</span>
                </div>
                <p className="text-xl font-bold text-foreground">{card.value}</p>
                <p className="text-[11px] text-muted-foreground mt-0.5">{card.sub}</p>
              </div>
            </Card>
          </motion.div>
        ))}
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full h-auto grid-cols-2 sm:grid-cols-3 lg:grid-cols-3">
          <TabsTrigger value="reviews" className="flex items-center gap-2">
            <Star className="h-4 w-4" />
            Reviews
          </TabsTrigger>
          <TabsTrigger value="overview" className="flex items-center gap-2">
            <BarChart3 className="h-4 w-4" />
            Overview
          </TabsTrigger>
          <TabsTrigger value="leaderboard" className="flex items-center gap-2">
            <Award className="h-4 w-4" />
            Leaderboard
          </TabsTrigger>
        </TabsList>

        {/* Reviews Tab */}
        <TabsContent value="reviews" className="mt-4 space-y-4">
          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Staff</TableHead>
                    <TableHead>Period</TableHead>
                    <TableHead>Overall</TableHead>
                    <TableHead>Punctuality</TableHead>
                    <TableHead>Teamwork</TableHead>
                    <TableHead>Skills</TableHead>
                    <TableHead>Communication</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {reviewsLoading ? (
                    <TableRow>
                      <TableCell colSpan={8} className="text-center py-8">
                        <Loader2 className="h-6 w-6 animate-spin mx-auto text-muted-foreground" />
                      </TableCell>
                    </TableRow>
                  ) : reviews?.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                        No performance reviews yet. Click "New Review" to start.
                      </TableCell>
                    </TableRow>
                  ) : (
                    reviews?.map((review) => (
                      <TableRow key={review.id}>
                        <TableCell>
                          <div>
                            <p className="font-medium">{review.staff_members?.full_name}</p>
                            <p className="text-xs text-muted-foreground">
                              {STAFF_ROLE_LABELS[review.staff_members?.role as StaffRole] || review.staff_members?.role}
                            </p>
                          </div>
                        </TableCell>
                        <TableCell className="text-sm">
                          {format(new Date(review.review_period_start), 'MMM yyyy')} – {format(new Date(review.review_period_end), 'MMM yyyy')}
                        </TableCell>
                        <TableCell><RatingStars rating={Number(review.overall_rating) || 0} /></TableCell>
                        <TableCell><RatingStars rating={Number(review.punctuality_rating) || 0} /></TableCell>
                        <TableCell><RatingStars rating={Number(review.teamwork_rating) || 0} /></TableCell>
                        <TableCell><RatingStars rating={Number(review.skill_rating) || 0} /></TableCell>
                        <TableCell><RatingStars rating={Number(review.communication_rating) || 0} /></TableCell>
                        <TableCell>
                          <Badge variant={STATUS_VARIANTS[review.status] || 'outline'} className="capitalize">
                            {review.status}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Overview Tab */}
        <TabsContent value="overview" className="mt-4 space-y-4">

          {/* Rating Distribution */}
          <Card>
            <CardHeader>
              <CardTitle>Rating Categories Breakdown</CardTitle>
              <CardDescription>Average scores across all finalized reviews</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {['punctuality', 'teamwork', 'skill', 'communication', 'initiative'].map((cat) => {
                const key = `${cat}_rating`;
                const finalizedReviews = reviews?.filter(r => r.status === 'finalized') || [];
                const avg = finalizedReviews.length
                  ? finalizedReviews.reduce((s, r) => s + (Number((r as any)[key]) || 0), 0) / finalizedReviews.length
                  : 0;
                return (
                  <div key={cat} className="space-y-1">
                    <div className="flex justify-between text-sm">
                      <span className="capitalize font-medium">{cat}</span>
                      <span className="text-muted-foreground">{avg.toFixed(1)} / 5.0</span>
                    </div>
                    <Progress value={(avg / 5) * 100} className="h-2" />
                  </div>
                );
              })}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Leaderboard Tab */}
        <TabsContent value="leaderboard" className="mt-4 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Award className="h-5 w-5 text-amber-500" />
                Staff Performance Leaderboard
              </CardTitle>
              <CardDescription>Based on average finalized review scores</CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-12">#</TableHead>
                    <TableHead>Staff</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead>Avg Rating</TableHead>
                    <TableHead>Reviews</TableHead>
                    <TableHead>Rating</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {staffRatings.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                        No finalized reviews to generate leaderboard.
                      </TableCell>
                    </TableRow>
                  ) : (
                    staffRatings.map((staff: any, index: number) => (
                      <TableRow key={staff.id}>
                        <TableCell>
                          {index === 0 ? '🥇' : index === 1 ? '🥈' : index === 2 ? '🥉' : index + 1}
                        </TableCell>
                        <TableCell className="font-medium">{staff.full_name}</TableCell>
                        <TableCell>
                          <Badge variant="outline">
                            {STAFF_ROLE_LABELS[staff.role as StaffRole] || staff.role}
                          </Badge>
                        </TableCell>
                        <TableCell><RatingStars rating={staff.avgRating} size="md" /></TableCell>
                        <TableCell>{staff.reviewCount} reviews</TableCell>
                        <TableCell>
                          <Badge variant={staff.avgRating >= 4 ? 'default' : staff.avgRating >= 3 ? 'secondary' : 'destructive'}>
                            {RATING_LABELS[Math.round(staff.avgRating)] || 'N/A'}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* New Review Dialog */}
      <NewReviewDialog
        open={showReviewDialog}
        onOpenChange={setShowReviewDialog}
        clinicId={clinicId}
        reviewerId={user?.id || ''}
        staffMembers={staffMembers || []}
        onSuccess={() => queryClient.invalidateQueries({ queryKey: ['staff-performance-reviews'] })}
      />
    </div>
  );
}

// ============= New Review Dialog =============
function NewReviewDialog({ open, onOpenChange, clinicId, reviewerId, staffMembers, onSuccess }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  clinicId: string | null;
  reviewerId: string;
  staffMembers: any[];
  onSuccess: () => void;
}) {
  const [formData, setFormData] = useState({
    staff_member_id: '',
    review_period_start: '',
    review_period_end: '',
    overall_rating: '3',
    punctuality_rating: '3',
    teamwork_rating: '3',
    skill_rating: '3',
    communication_rating: '3',
    initiative_rating: '3',
    strengths: '',
    areas_for_improvement: '',
    goals: '',
    reviewer_comments: '',
    status: 'draft',
  });

  const createMutation = useMutation({
    mutationFn: async (data: typeof formData) => {
      if (!clinicId) throw new Error('No clinic ID');
      const { error } = await supabase.from('staff_performance_reviews').insert({
        clinic_id: clinicId,
        staff_member_id: data.staff_member_id,
        reviewer_id: reviewerId,
        review_period_start: data.review_period_start,
        review_period_end: data.review_period_end,
        overall_rating: parseFloat(data.overall_rating),
        punctuality_rating: parseFloat(data.punctuality_rating),
        teamwork_rating: parseFloat(data.teamwork_rating),
        skill_rating: parseFloat(data.skill_rating),
        communication_rating: parseFloat(data.communication_rating),
        initiative_rating: parseFloat(data.initiative_rating),
        strengths: data.strengths || null,
        areas_for_improvement: data.areas_for_improvement || null,
        goals: data.goals || null,
        reviewer_comments: data.reviewer_comments || null,
        status: data.status,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success('Performance review created');
      onOpenChange(false);
      onSuccess();
      setFormData({
        staff_member_id: '', review_period_start: '', review_period_end: '',
        overall_rating: '3', punctuality_rating: '3', teamwork_rating: '3',
        skill_rating: '3', communication_rating: '3', initiative_rating: '3',
        strengths: '', areas_for_improvement: '', goals: '', reviewer_comments: '', status: 'draft',
      });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const RatingSelector = ({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) => (
    <div className="space-y-1">
      <div className="flex justify-between">
        <Label className="text-sm">{label}</Label>
        <span className="text-xs text-muted-foreground">{RATING_LABELS[parseInt(value)] || value}</span>
      </div>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
        <SelectContent>
          {[1, 2, 3, 4, 5].map(n => (
            <SelectItem key={n} value={String(n)}>{n} — {RATING_LABELS[n]}</SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>New Performance Review</DialogTitle>
        </DialogHeader>
        <form onSubmit={(e) => { e.preventDefault(); createMutation.mutate(formData); }} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2 col-span-2">
              <Label>Staff Member</Label>
              <Select value={formData.staff_member_id} onValueChange={(v) => setFormData(p => ({ ...p, staff_member_id: v }))}>
                <SelectTrigger><SelectValue placeholder="Select staff" /></SelectTrigger>
                <SelectContent>
                  {staffMembers.map(s => (
                    <SelectItem key={s.id} value={s.id}>{s.full_name} — {STAFF_ROLE_LABELS[s.role as StaffRole] || s.role}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Review Period Start</Label>
              <Input type="date" value={formData.review_period_start} onChange={(e) => setFormData(p => ({ ...p, review_period_start: e.target.value }))} required />
            </div>
            <div className="space-y-2">
              <Label>Review Period End</Label>
              <Input type="date" value={formData.review_period_end} onChange={(e) => setFormData(p => ({ ...p, review_period_end: e.target.value }))} required />
            </div>
          </div>

          <div className="border rounded-lg p-4 space-y-3">
            <h3 className="font-semibold text-sm flex items-center gap-2">
              <Star className="h-4 w-4 text-amber-500" />
              Ratings
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <RatingSelector label="Overall" value={formData.overall_rating} onChange={(v) => setFormData(p => ({ ...p, overall_rating: v }))} />
              <RatingSelector label="Punctuality" value={formData.punctuality_rating} onChange={(v) => setFormData(p => ({ ...p, punctuality_rating: v }))} />
              <RatingSelector label="Teamwork" value={formData.teamwork_rating} onChange={(v) => setFormData(p => ({ ...p, teamwork_rating: v }))} />
              <RatingSelector label="Skills" value={formData.skill_rating} onChange={(v) => setFormData(p => ({ ...p, skill_rating: v }))} />
              <RatingSelector label="Communication" value={formData.communication_rating} onChange={(v) => setFormData(p => ({ ...p, communication_rating: v }))} />
              <RatingSelector label="Initiative" value={formData.initiative_rating} onChange={(v) => setFormData(p => ({ ...p, initiative_rating: v }))} />
            </div>
          </div>

          <div className="space-y-2">
            <Label>Strengths</Label>
            <Textarea value={formData.strengths} onChange={(e) => setFormData(p => ({ ...p, strengths: e.target.value }))} placeholder="Key strengths observed..." />
          </div>
          <div className="space-y-2">
            <Label>Areas for Improvement</Label>
            <Textarea value={formData.areas_for_improvement} onChange={(e) => setFormData(p => ({ ...p, areas_for_improvement: e.target.value }))} placeholder="Areas that need improvement..." />
          </div>
          <div className="space-y-2">
            <Label>Goals for Next Period</Label>
            <Textarea value={formData.goals} onChange={(e) => setFormData(p => ({ ...p, goals: e.target.value }))} placeholder="Goals and targets..." />
          </div>
          <div className="space-y-2">
            <Label>Reviewer Comments</Label>
            <Textarea value={formData.reviewer_comments} onChange={(e) => setFormData(p => ({ ...p, reviewer_comments: e.target.value }))} placeholder="Additional comments..." />
          </div>

          <div className="space-y-2">
            <Label>Status</Label>
            <Select value={formData.status} onValueChange={(v) => setFormData(p => ({ ...p, status: v }))}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="draft">Draft</SelectItem>
                <SelectItem value="submitted">Submitted</SelectItem>
                <SelectItem value="finalized">Finalized</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={!formData.staff_member_id || !formData.review_period_start || !formData.review_period_end || createMutation.isPending}>
              {createMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
              Save Review
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
