import { useState, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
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
import { Search, Eye, Star, MessageSquare, TrendingUp } from 'lucide-react';
import { useFeedbackList, type FeedbackItem } from '@/hooks/useFeedbackList';
import { useDoctorAuth } from '@/doctor/hooks/useDoctorAuth';
import { AIFeedbackDetailsDialog } from '@/components/doctor/feedback/AIFeedbackDetailsDialog';
import { format } from 'date-fns';

const DoctorAIFeedback = () => {
  const { user } = useDoctorAuth();
  const { feedbackList, loading, stats } = useFeedbackList(user?.id);
  
  const [searchQuery, setSearchQuery] = useState('');
  const [reportTypeFilter, setReportTypeFilter] = useState('all');
  const [ratingFilter, setRatingFilter] = useState('all');
  const [selectedFeedback, setSelectedFeedback] = useState<FeedbackItem | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);

  const filteredFeedback = useMemo(() => {
    return feedbackList.filter((feedback) => {
      // Search filter
      if (searchQuery && !feedback.patient_name?.toLowerCase().includes(searchQuery.toLowerCase())) {
        return false;
      }

      // Report type filter
      if (reportTypeFilter !== 'all' && feedback.analysis_type !== reportTypeFilter) {
        return false;
      }

      // Rating filter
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
          <Badge variant="outline" className="bg-category-medicine-light text-category-medicine">
            Facial
          </Badge>
        );
      case 'hair':
        return (
          <Badge variant="outline" className="bg-category-hair-light text-category-hair">
            Hair
          </Badge>
        );
      case 'skin':
        return (
          <Badge variant="outline" className="bg-category-skin-light text-category-skin">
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
              star <= rating ? 'fill-yellow-400 text-yellow-400' : 'text-gray-300'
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

  if (loading) {
    return (
      <div className="w-full space-y-6">
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-muted rounded w-1/3"></div>
          <div className="h-32 bg-muted rounded"></div>
          <div className="h-96 bg-muted rounded"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-muted-foreground">
          Review and analyze feedback on AI-generated analysis reports
        </p>
      </div>

      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Feedback</CardTitle>
            <MessageSquare className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.total}</div>
            <p className="text-xs text-muted-foreground">Submissions received</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Average Rating</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.avgRating.toFixed(1)}</div>
            <p className="text-xs text-muted-foreground">Out of 5 stars</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Filtered Results</CardTitle>
            <Search className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{filteredFeedback.length}</div>
            <p className="text-xs text-muted-foreground">Matching criteria</p>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle>Filters</CardTitle>
          <CardDescription>Filter feedback by patient name, report type, or rating</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search patient name..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
              />
            </div>

            <Select value={reportTypeFilter} onValueChange={setReportTypeFilter}>
              <SelectTrigger>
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
              <SelectTrigger>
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
          </div>
        </CardContent>
      </Card>

      {/* Feedback Table */}
      <Card>
        <CardHeader>
          <CardTitle>Feedback Submissions</CardTitle>
          <CardDescription>
            {filteredFeedback.length === 0
              ? 'No feedback submissions found'
              : `Showing ${filteredFeedback.length} of ${stats.total} feedback submissions`}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {filteredFeedback.length === 0 ? (
            <div className="text-center py-12">
              <MessageSquare className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <h3 className="text-lg font-semibold mb-2">No Feedback Found</h3>
              <p className="text-muted-foreground">
                {searchQuery || reportTypeFilter !== 'all' || ratingFilter !== 'all'
                  ? 'Try adjusting your filters'
                  : 'No feedback has been submitted yet'}
              </p>
            </div>
          ) : (
            <div className="rounded-md border">
              <Table>
                <TableHeader>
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
                      <TableCell className="font-medium">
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
                      <TableCell className="text-sm text-muted-foreground">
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
          )}
        </CardContent>
      </Card>

      {/* Details Dialog */}
      <AIFeedbackDetailsDialog
        open={detailsOpen}
        onOpenChange={setDetailsOpen}
        feedback={selectedFeedback}
      />
    </div>
  );
};

export default DoctorAIFeedback;
