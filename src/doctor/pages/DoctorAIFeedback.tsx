import { useState, useMemo } from 'react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Search, Eye, Star, MessageSquare, TrendingUp, X } from 'lucide-react';
import { useFeedbackList, type FeedbackItem } from '@/hooks/useFeedbackList';
import { useDoctorAuth } from '@/doctor/hooks/useDoctorAuth';
import { AIFeedbackDetailsDialog } from '@/components/doctor/feedback/AIFeedbackDetailsDialog';
import { format } from 'date-fns';
import { cn } from '@/lib/utils';

const DoctorAIFeedback = () => {
  const { user } = useDoctorAuth();
  const { feedbackList, loading, stats } = useFeedbackList(user?.id);

  const [searchQuery, setSearchQuery] = useState('');
  const [reportTypeFilter, setReportTypeFilter] = useState('all');
  const [ratingFilter, setRatingFilter] = useState('all');
  const [selectedFeedback, setSelectedFeedback] = useState<FeedbackItem | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);

  const hasActiveFilters = searchQuery !== '' || reportTypeFilter !== 'all' || ratingFilter !== 'all';

  const filteredFeedback = useMemo(() => {
    return feedbackList.filter((feedback) => {
      if (searchQuery && !feedback.patient_name?.toLowerCase().includes(searchQuery.toLowerCase())) {
        return false;
      }

      if (reportTypeFilter !== 'all' && feedback.analysis_type !== reportTypeFilter) {
        return false;
      }

      if (ratingFilter !== 'all') {
        const rating = feedback.rating || 0;
        const filterValue = parseInt(ratingFilter);
        if (rating !== filterValue) {
          return false;
        }
      }

      return true;
    });
  }, [feedbackList, searchQuery, reportTypeFilter, ratingFilter]);

  const getReportTypeBadge = (type: string) => {
    switch (type) {
      case 'facial':
        return (
          <Badge variant="outline" className="bg-rose-50 text-rose-700 border-rose-200/70">
            Facial
          </Badge>
        );
      case 'hair':
        return (
          <Badge variant="outline" className="bg-amber-50 text-amber-800 border-amber-200/70">
            Hair
          </Badge>
        );
      case 'skin':
        return (
          <Badge variant="outline" className="bg-[#EAF2EE] text-[#1B4332] border-[#1B4332]/20">
            Skin
          </Badge>
        );
      default:
        return <Badge variant="outline">{type}</Badge>;
    }
  };

  const renderStars = (rating: number | null) => {
    if (!rating) return <span className="text-muted-foreground text-sm">No rating</span>;

    return (
      <div className="flex gap-0.5">
        {[1, 2, 3, 4, 5].map((star) => (
          <Star
            key={star}
            className={`h-4 w-4 ${
              star <= rating ? 'fill-amber-400 text-amber-400' : 'text-gray-300'
            }`}
          />
        ))}
      </div>
    );
  };

  const handleViewDetails = (feedback: FeedbackItem) => {
    setSelectedFeedback(feedback);
    setDetailsOpen(true);
  };

  const clearFilters = () => {
    setSearchQuery('');
    setReportTypeFilter('all');
    setRatingFilter('all');
  };

  if (loading) {
    return (
      <div className="bg-white dark:bg-background -m-2 md:-m-3 lg:-m-4 p-3 md:p-4 lg:p-6 min-h-[calc(100vh-4rem)]">
        <div className="max-w-6xl mx-auto animate-pulse space-y-4">
          <div className="h-14 bg-neutral-100 rounded-xl" />
          <div className="h-20 bg-white border border-neutral-200 rounded-xl" />
          <div className="h-72 bg-white border border-neutral-200 rounded-2xl" />
        </div>
      </div>
    );
  }

  const metricItems = [
    {
      label: 'Total Feedback',
      value: stats.total,
      sub: 'Submissions received',
      icon: MessageSquare,
      iconCls: 'bg-[#FAF8F4] text-neutral-900 border border-neutral-200/70',
    },
    {
      label: 'Average Rating',
      value: stats.avgRating.toFixed(1),
      sub: 'Out of 5 stars',
      icon: TrendingUp,
      iconCls: 'bg-amber-50 text-amber-700',
    },
    {
      label: 'Filtered Results',
      value: filteredFeedback.length,
      sub: 'Matching criteria',
      icon: Search,
      iconCls: 'bg-neutral-100 text-neutral-900',
    },
  ];

  return (
    <div className="bg-white dark:bg-background -m-2 md:-m-3 lg:-m-4 p-3 md:p-4 lg:p-6 min-h-[calc(100vh-4rem)]">
      <div className="max-w-6xl mx-auto space-y-4">
        {/* Page Header */}
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 rounded-lg bg-[#FAF8F4] border border-neutral-200/80 text-neutral-900 flex items-center justify-center shrink-0">
            <MessageSquare className="w-4 h-4" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-neutral-950 dark:text-foreground leading-tight">
              AI Feedback
            </h1>
            <p className="text-xs sm:text-sm text-neutral-500 dark:text-muted-foreground mt-0.5">
              Review and analyze feedback on AI-generated analysis reports
            </p>
          </div>
        </div>

        {/* Compact Summary Strip */}
        <div className="bg-white dark:bg-card border border-neutral-200 dark:border-border rounded-xl shadow-[0_1px_2px_rgba(0,0,0,0.03)] overflow-hidden">
          <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-neutral-100 dark:divide-border">
            {metricItems.map((m) => (
              <div key={m.label} className="flex items-center gap-3 px-4 py-2.5">
                <div className={cn('rounded-lg p-2 shrink-0', m.iconCls)}>
                  <m.icon className="h-4 w-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline gap-2">
                    <span className="text-lg font-bold tracking-tight text-neutral-950 dark:text-foreground tabular-nums">
                      {m.value}
                    </span>
                    <span className="text-xs font-semibold text-neutral-700 dark:text-foreground/80 truncate">
                      {m.label}
                    </span>
                  </div>
                  <p className="text-[11px] text-neutral-500 dark:text-muted-foreground">{m.sub}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Unified Filter Bar + Feedback Submissions Workspace */}
        <div className="rounded-2xl border border-neutral-200 dark:border-border bg-white dark:bg-card shadow-[0_1px_4px_rgba(0,0,0,0.03)] overflow-hidden">
          {/* Filter Bar */}
          <div className="bg-white dark:bg-muted/20 border-b border-neutral-200 dark:border-border px-4 py-3 flex flex-col md:flex-row md:items-center gap-2.5">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-500" />
              <Input
                placeholder="Search patient name..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 h-9 bg-white dark:bg-background border-neutral-200 dark:border-border rounded-lg text-sm"
              />
            </div>

            <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
              <Select value={reportTypeFilter} onValueChange={setReportTypeFilter}>
                <SelectTrigger className="w-full sm:w-[165px] h-9 bg-white dark:bg-background border-neutral-200 dark:border-border rounded-lg text-xs font-medium hover:border-neutral-400 transition-colors">
                  <SelectValue placeholder="Report Type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Types</SelectItem>
                  <SelectItem value="facial">Facial Analysis</SelectItem>
                  <SelectItem value="hair">Hair Analysis</SelectItem>
                  <SelectItem value="skin">Skin Analysis</SelectItem>
                </SelectContent>
              </Select>

              <Select value={ratingFilter} onValueChange={setRatingFilter}>
                <SelectTrigger className="w-full sm:w-[155px] h-9 bg-white dark:bg-background border-neutral-200 dark:border-border rounded-lg text-xs font-medium hover:border-neutral-400 transition-colors">
                  <SelectValue placeholder="Rating" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Ratings</SelectItem>
                  <SelectItem value="5">5 Stars</SelectItem>
                  <SelectItem value="4">4 Stars</SelectItem>
                  <SelectItem value="3">3 Stars</SelectItem>
                  <SelectItem value="2">2 Stars</SelectItem>
                  <SelectItem value="1">1 Star</SelectItem>
                </SelectContent>
              </Select>

              {hasActiveFilters && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={clearFilters}
                  className="h-9 px-2.5 text-xs text-neutral-700 hover:text-white hover:bg-neutral-950 transition-all duration-150"
                >
                  <X className="h-3.5 w-3.5 mr-1" />
                  Clear
                </Button>
              )}
            </div>
          </div>

          {/* Submissions Header */}
          <div className="px-4 py-3 border-b border-neutral-100 dark:border-border/50 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-neutral-950 dark:text-foreground">Feedback Submissions</h2>
              <p className="text-xs text-neutral-500 dark:text-muted-foreground">
                {filteredFeedback.length === 0
                  ? 'No feedback submissions found'
                  : `Showing ${filteredFeedback.length} of ${stats.total} feedback submissions`}
              </p>
            </div>
          </div>

          {/* Submissions Body */}
          <div className="p-4">
            {filteredFeedback.length === 0 ? (
              <div className="rounded-xl border border-dashed border-neutral-200 dark:border-border bg-[#FAF8F4]/50 dark:bg-muted/20 py-9 px-4 text-center max-w-md mx-auto my-2">
                <div className="w-10 h-10 rounded-full bg-neutral-950 text-white flex items-center justify-center mx-auto mb-3">
                  <MessageSquare className="h-5 w-5" />
                </div>
                <h3 className="text-sm font-semibold text-neutral-950 dark:text-foreground">No Feedback Found</h3>
                <p className="text-xs text-neutral-500 dark:text-muted-foreground mt-1">
                  {hasActiveFilters
                    ? 'Try adjusting your filters'
                    : 'No feedback has been submitted yet'}
                </p>
                {hasActiveFilters && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={clearFilters}
                    className="mt-3 h-8 text-xs border-neutral-300 bg-white text-neutral-900 hover:bg-neutral-950 hover:text-white hover:border-neutral-950 transition-all duration-150"
                  >
                    Reset filters
                  </Button>
                )}
              </div>
            ) : (
              <>
                {/* Desktop Table */}
                <div className="hidden md:block rounded-xl border border-[#E5E0D5] dark:border-border overflow-hidden">
                  <Table>
                    <TableHeader className="bg-[#FAF8F4] dark:bg-muted/30">
                      <TableRow>
                        <TableHead>Patient Name</TableHead>
                        <TableHead>Report Type</TableHead>
                        <TableHead>Category</TableHead>
                        <TableHead>Rating</TableHead>
                        <TableHead>Date Submitted</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredFeedback.map((feedback) => (
                        <TableRow key={feedback.id}>
                          <TableCell className="font-medium text-[#142019] dark:text-foreground">
                            {feedback.patient_name || 'Unknown Patient'}
                          </TableCell>
                          <TableCell>{getReportTypeBadge(feedback.analysis_type)}</TableCell>
                          <TableCell>
                            {feedback.feedback_category ? (
                              <Badge variant="secondary" className="text-xs">
                                {feedback.feedback_category}
                              </Badge>
                            ) : (
                              <span className="text-muted-foreground text-sm">—</span>
                            )}
                          </TableCell>
                          <TableCell>{renderStars(feedback.rating)}</TableCell>
                          <TableCell className="text-sm text-muted-foreground tabular-nums">
                            {format(new Date(feedback.created_at), 'MMM d, yyyy')}
                          </TableCell>
                          <TableCell className="text-right">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleViewDetails(feedback)}
                            >
                              <Eye className="h-4 w-4" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>

                {/* Mobile Cards */}
                <div className="grid grid-cols-1 gap-2.5 md:hidden">
                  {filteredFeedback.map((feedback) => (
                    <div
                      key={feedback.id}
                      className="rounded-xl border border-[#E4DFD4] bg-white p-3.5 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-semibold text-sm text-[#142019]">
                          {feedback.patient_name || 'Unknown Patient'}
                        </span>
                        {getReportTypeBadge(feedback.analysis_type)}
                      </div>
                      <div className="flex items-center justify-between text-xs text-[#5F6962]">
                        {renderStars(feedback.rating)}
                        <span className="tabular-nums">{format(new Date(feedback.created_at), 'MMM d, yyyy')}</span>
                      </div>
                      <div className="flex items-center justify-between pt-2 border-t border-[#F0ECE2]">
                        <span className="text-xs text-[#6B726D]">
                          {feedback.feedback_category || 'General'}
                        </span>
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-7 text-xs border-[#E2DDD2]"
                          onClick={() => handleViewDetails(feedback)}
                        >
                          <Eye className="h-3.5 w-3.5 mr-1" /> View
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>

        {/* Details Dialog */}
        <AIFeedbackDetailsDialog
          open={detailsOpen}
          onOpenChange={setDetailsOpen}
          feedback={selectedFeedback}
        />
      </div>
    </div>
  );
};

export default DoctorAIFeedback;
