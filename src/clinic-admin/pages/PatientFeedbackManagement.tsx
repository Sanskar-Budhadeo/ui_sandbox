import { useState, useEffect, useMemo } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useClinicAdminAuth } from '@/clinic-admin/hooks/useClinicAdminAuth';
import { useBranchFilter } from '@/clinic-admin/hooks/useBranchFilter';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { toast } from 'sonner';
import { Star, QrCode, Printer, Download, ThumbsUp, ThumbsDown, TrendingUp, Users, BarChart3, Loader2 } from 'lucide-react';
import { format } from 'date-fns';
import QRCode from 'qrcode';
import { cn } from '@/lib/utils';
import { useTablePagination } from '@/hooks/useTablePagination';
import { DataPagination } from '@/components/ui/data-pagination';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { FeedbackQuestionnaireBuilder } from '@/clinic-admin/components/feedback/FeedbackQuestionnaireBuilder';

const PUBLISHED_URL = window.location.origin;

interface FeedbackRow {
  id: string;
  overall_rating: number;
  experience_rating: number | null;
  wait_time_rating: number | null;
  staff_rating: number | null;
  comment: string | null;
  would_recommend: boolean | null;
  feedback_source: string | null;
  created_at: string;
  doctor_id: string | null;
  appointment_id: string | null;
}

export default function PatientFeedbackManagement() {
  const { clinicId } = useClinicAdminAuth();
  const { selectedBranchId } = useBranchFilter();
  const [feedbacks, setFeedbacks] = useState<FeedbackRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [ratingFilter, setRatingFilter] = useState<string>('all');
  const [doctors, setDoctors] = useState<{ id: string; full_name: string }[]>([]);
  const [doctorFilter, setDoctorFilter] = useState<string>('all');

  // QR Dialog
  const [qrOpen, setQrOpen] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const feedbackUrl = clinicId ? `${PUBLISHED_URL}/doctor/feedback?clinic=${clinicId}&source=qr_code` : '';

  useEffect(() => {
    if (clinicId) {
      fetchFeedbacks();
      fetchDoctors();
    }
  }, [clinicId, selectedBranchId]);

  const fetchDoctors = async () => {
    if (!clinicId) return;
    const { data } = await supabase
      .from('doctor_profiles')
      .select('user_id')
      .eq('clinic_id', clinicId)
      .eq('is_verified', true);
    if (data) {
      const ids = data.map((d: any) => d.user_id);
      if (ids.length > 0) {
        const { data: profiles } = await supabase
          .from('profiles')
          .select('id, full_name')
          .in('id', ids);
        setDoctors((profiles || []).map((p: any) => ({ id: p.id, full_name: p.full_name || 'Unknown' })));
      }
    }
  };

  const fetchFeedbacks = async () => {
    if (!clinicId) return;
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('patient_feedback')
        .select('*')
        .eq('clinic_id', clinicId)
        .order('created_at', { ascending: false });
      if (error) throw error;
      setFeedbacks((data as any[]) || []);
    } catch (err) {
      console.error('Error fetching feedbacks:', err);
    } finally {
      setLoading(false);
    }
  };

  const filtered = useMemo(() => {
    let list = feedbacks;
    if (ratingFilter !== 'all') {
      const r = parseInt(ratingFilter);
      list = list.filter(f => f.overall_rating === r);
    }
    if (doctorFilter !== 'all') {
      list = list.filter(f => f.doctor_id === doctorFilter);
    }
    return list;
  }, [feedbacks, ratingFilter, doctorFilter]);

  const {
    paginatedData,
    currentPage,
    pageSize,
    totalItems,
    setCurrentPage,
    setPageSize,
  } = useTablePagination(filtered);

  // Analytics
  const totalCount = feedbacks.length;
  const avgRating = totalCount > 0 ? (feedbacks.reduce((s, f) => s + f.overall_rating, 0) / totalCount).toFixed(1) : '0';
  const nps = totalCount > 0
    ? Math.round((feedbacks.filter(f => f.would_recommend === true).length / totalCount) * 100)
    : 0;
  const ratingDist = [5, 4, 3, 2, 1].map(r => ({
    rating: r,
    count: feedbacks.filter(f => f.overall_rating === r).length,
    pct: totalCount > 0 ? Math.round((feedbacks.filter(f => f.overall_rating === r).length / totalCount) * 100) : 0,
  }));

  const generateQr = async () => {
    if (!feedbackUrl) return;
    try {
      const url = await QRCode.toDataURL(feedbackUrl, { width: 400, margin: 2 });
      setQrDataUrl(url);
      setQrOpen(true);
    } catch (err) {
      toast.error('Failed to generate QR code');
    }
  };

  const printQr = () => {
    if (!qrDataUrl) return;
    const w = window.open('', '_blank');
    if (!w) return;
    w.document.write(`
      <html><head><title>Feedback QR Code</title>
      <style>body{display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:100vh;font-family:Arial,sans-serif;}
      img{width:300px;height:300px;}p{margin-top:16px;font-size:14px;color:#666;}</style></head>
      <body><h2>Scan to Share Your Feedback</h2>
      <img src="${qrDataUrl}" /><p>${feedbackUrl}</p></body></html>
    `);
    w.document.close();
    w.print();
  };

  const downloadQr = () => {
    if (!qrDataUrl) return;
    const a = document.createElement('a');
    a.href = qrDataUrl;
    a.download = 'feedback-qr-code.png';
    a.click();
  };

  const ratingColor = (r: number) => {
    if (r >= 4) return 'text-scoring-excellent';
    if (r === 3) return 'text-scoring-average';
    return 'text-scoring-poor';
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6 p-1">
      <Tabs defaultValue="responses">
        <TabsList>
          <TabsTrigger value="responses">Responses</TabsTrigger>
          <TabsTrigger value="questionnaire">Questionnaire</TabsTrigger>
        </TabsList>
        <TabsContent value="questionnaire" className="mt-4">
          {clinicId && <FeedbackQuestionnaireBuilder clinicId={clinicId} />}
        </TabsContent>
        <TabsContent value="responses" className="mt-4 space-y-6">
      {/* Analytics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Total Feedback</p>
                <p className="text-2xl font-bold">{totalCount}</p>
              </div>
              <Users className="h-8 w-8 text-muted-foreground/50" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Avg Rating</p>
                <p className="text-2xl font-bold flex items-center gap-1">
                  {avgRating} <Star className="h-5 w-5 fill-scoring-average text-scoring-average" />
                </p>
              </div>
              <BarChart3 className="h-8 w-8 text-muted-foreground/50" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Would Recommend</p>
                <p className="text-2xl font-bold">{nps}%</p>
              </div>
              <TrendingUp className="h-8 w-8 text-muted-foreground/50" />
            </div>
          </CardContent>
        </Card>
        <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={generateQr}>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Collect Feedback</p>
                <p className="text-lg font-semibold text-primary">Generate QR Code</p>
              </div>
              <QrCode className="h-8 w-8 text-primary" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Rating Distribution */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Rating Distribution</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            {ratingDist.map(({ rating, count, pct }) => (
              <div key={rating} className="flex items-center gap-3">
                <span className="text-sm w-12 flex items-center gap-1">
                  {rating} <Star className="h-3 w-3 fill-scoring-average text-scoring-average" />
                </span>
                <div className="flex-1 bg-muted rounded-full h-2.5 overflow-hidden">
                  <div
                    className={cn(
                      'h-full rounded-full transition-all',
                      rating >= 4 ? 'bg-scoring-excellent' : rating === 3 ? 'bg-scoring-average' : 'bg-scoring-poor'
                    )}
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <span className="text-sm text-muted-foreground w-16 text-right">{count} ({pct}%)</span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Filters + Table */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-4 flex-wrap">
          <CardTitle className="text-base">All Feedback</CardTitle>
          <div className="flex gap-2 flex-wrap">
            <Select value={ratingFilter} onValueChange={setRatingFilter}>
              <SelectTrigger className="w-[130px]">
                <SelectValue placeholder="Rating" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Ratings</SelectItem>
                {[5, 4, 3, 2, 1].map(r => (
                  <SelectItem key={r} value={String(r)}>{r} Star{r > 1 ? 's' : ''}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={doctorFilter} onValueChange={setDoctorFilter}>
              <SelectTrigger className="w-[160px]">
                <SelectValue placeholder="Doctor" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Doctors</SelectItem>
                {doctors.map(d => (
                  <SelectItem key={d.id} value={d.id}>{d.full_name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {paginatedData.length === 0 ? (
            <div className="py-12 text-center text-muted-foreground text-sm">No feedback found</div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Rating</TableHead>
                    <TableHead className="hidden sm:table-cell">Wait</TableHead>
                    <TableHead className="hidden sm:table-cell">Staff</TableHead>
                    <TableHead className="hidden md:table-cell">Recommend</TableHead>
                    <TableHead>Comment</TableHead>
                    <TableHead className="hidden lg:table-cell">Source</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paginatedData.map(f => (
                    <TableRow key={f.id}>
                      <TableCell className="text-sm whitespace-nowrap">
                        {format(new Date(f.created_at), 'dd MMM yy')}
                      </TableCell>
                      <TableCell>
                        <span className={cn('font-semibold', ratingColor(f.overall_rating))}>
                          {f.overall_rating}/5
                        </span>
                      </TableCell>
                      <TableCell className="hidden sm:table-cell text-sm">
                        {f.wait_time_rating ? `${f.wait_time_rating}/5` : '—'}
                      </TableCell>
                      <TableCell className="hidden sm:table-cell text-sm">
                        {f.staff_rating ? `${f.staff_rating}/5` : '—'}
                      </TableCell>
                      <TableCell className="hidden md:table-cell">
                        {f.would_recommend === true && <ThumbsUp className="h-4 w-4 text-scoring-excellent" />}
                        {f.would_recommend === false && <ThumbsDown className="h-4 w-4 text-scoring-poor" />}
                      </TableCell>
                      <TableCell className="text-sm max-w-[200px] truncate">
                        {f.comment || '—'}
                      </TableCell>
                      <TableCell className="hidden lg:table-cell">
                        {f.feedback_source && (
                          <Badge variant="outline" className="text-xs capitalize">
                            {f.feedback_source.replace('_', ' ')}
                          </Badge>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
          <DataPagination
            currentPage={currentPage}
            totalItems={totalItems}
            pageSize={pageSize}
            onPageChange={setCurrentPage}
            onPageSizeChange={setPageSize}
          />
        </CardContent>
      </Card>

      {/* QR Dialog */}
      <Dialog open={qrOpen} onOpenChange={setQrOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Feedback QR Code</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col items-center gap-4 py-4">
            {qrDataUrl && <img src={qrDataUrl} alt="Feedback QR Code" className="w-64 h-64 mx-auto" />}
            <p className="text-xs text-muted-foreground break-all text-center">{feedbackUrl}</p>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={printQr}>
                <Printer className="h-4 w-4 mr-1" /> Print
              </Button>
              <Button variant="outline" size="sm" onClick={downloadQr}>
                <Download className="h-4 w-4 mr-1" /> Download
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
        </TabsContent>
      </Tabs>
    </div>
  );
}
