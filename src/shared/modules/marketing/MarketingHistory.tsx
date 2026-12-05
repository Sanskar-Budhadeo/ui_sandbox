import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { ArrowLeft, Download, Calendar, User, Image as ImageIcon, Filter } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { format } from 'date-fns';
import { useClinicDoctorIds } from '@/hooks/useClinicDoctorIds';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

export default function MarketingHistory() {
  const navigate = useNavigate();
  const location = useLocation();
  const basePath = location.pathname.startsWith('/clinic-admin') ? '/clinic-admin' : '/doctor';
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [selectedPost, setSelectedPost] = useState<any>(null);
  const { doctorIds } = useClinicDoctorIds();

  const { data: posts, isLoading } = useQuery({
    queryKey: ['marketing-history', doctorIds],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('marketing_posts')
        .select(`
          *,
          patient:profiles!patient_id (
            id,
            full_name,
            email
          ),
          before_image:patient_photo_profiles!before_image_id (
            image_url,
            profile_type
          ),
          after_image:patient_photo_profiles!after_image_id (
            image_url,
            profile_type
          )
        `)
        .in('doctor_id', doctorIds)
        .order('created_at', { ascending: false });

      if (error) throw error;
      return data;
    },
    enabled: doctorIds.length > 0
  });

  const filteredPosts = posts?.filter(post => {
    const matchesSearch = post.patient?.full_name?.toLowerCase().includes(search.toLowerCase()) ||
                         post.treatment_type?.toLowerCase().includes(search.toLowerCase());
    const matchesStatus = statusFilter === 'all' || post.post_status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const handleDownload = (imageUrl: string, postId: string) => {
    const link = document.createElement('a');
    link.href = imageUrl;
    link.download = `marketing-post-${postId}.jpg`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'draft':
        return 'bg-yellow-500/10 text-yellow-700';
      case 'downloaded':
        return 'bg-blue-500/10 text-blue-700';
      case 'posted':
        return 'bg-green-500/10 text-green-700';
      default:
        return 'bg-muted text-muted-foreground';
    }
  };

  return (
    <div className="space-y-6">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex items-center gap-4">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => navigate(`${basePath}/marketing`)}
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div className="flex-1">
            <h1 className="sr-only">Marketing Posts History</h1>
            <p className="text-sm text-muted-foreground">
              View and manage all your social media marketing posts
            </p>
          </div>
        </div>

        <div className="flex gap-4">
          <div className="relative flex-1">
            <Input
              placeholder="Search by patient or treatment type..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-[180px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Status</SelectItem>
              <SelectItem value="draft">Draft</SelectItem>
              <SelectItem value="downloaded">Downloaded</SelectItem>
              <SelectItem value="posted">Posted</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {isLoading ? (
          <Card className="p-6">Loading posts...</Card>
        ) : !filteredPosts || filteredPosts.length === 0 ? (
          <Card className="p-6">
            <div className="text-center py-8">
              <ImageIcon className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-semibold mb-2">No Posts Found</h3>
              <p className="text-sm text-muted-foreground mb-4">
                Start creating marketing posts to see them here
              </p>
              <Button onClick={() => navigate(`${basePath}/marketing/create`)}>
                Create Your First Post
              </Button>
            </div>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredPosts.map((post) => (
              <Card
                key={post.id}
                className="overflow-hidden cursor-pointer hover:shadow-lg transition-shadow"
                onClick={() => setSelectedPost(post)}
              >
                {post.generated_image_url && (
                  <div className="aspect-square bg-muted relative">
                    <img
                      src={post.generated_image_url}
                      alt="Marketing post"
                      className="w-full h-full object-cover"
                    />
                    <div className={`absolute top-2 right-2 px-2 py-1 rounded text-xs font-medium ${getStatusBadge(post.post_status)}`}>
                      {post.post_status}
                    </div>
                  </div>
                )}
                <div className="p-4 space-y-2">
                  <div className="flex items-center gap-2 text-sm">
                    <User className="h-4 w-4 text-muted-foreground" />
                    <span className="font-medium truncate">
                      {post.patient?.full_name || 'Unknown Patient'}
                    </span>
                  </div>
                  {post.treatment_type && (
                    <p className="text-sm text-muted-foreground">
                      Treatment: {post.treatment_type}
                    </p>
                  )}
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Calendar className="h-3 w-3" />
                    {format(new Date(post.created_at), 'MMM d, yyyy')}
                  </div>
                  <Button
                    size="sm"
                    className="w-full"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDownload(post.generated_image_url, post.id);
                    }}
                  >
                    <Download className="h-4 w-4 mr-2" />
                    Download
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        )}

        <Dialog open={!!selectedPost} onOpenChange={() => setSelectedPost(null)}>
          <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Post Details</DialogTitle>
              <DialogDescription>
                Review the full post with caption and hashtags
              </DialogDescription>
            </DialogHeader>
            {selectedPost && (
              <div className="space-y-4">
                {selectedPost.generated_image_url && (
                  <img
                    src={selectedPost.generated_image_url}
                    alt="Marketing post"
                    className="w-full rounded-lg"
                  />
                )}
                <div className="space-y-2">
                  <div>
                    <p className="text-sm font-medium mb-1">Patient</p>
                    <p className="text-sm text-muted-foreground">
                      {selectedPost.patient?.full_name || 'Unknown'}
                    </p>
                  </div>
                  {selectedPost.treatment_type && (
                    <div>
                      <p className="text-sm font-medium mb-1">Treatment Type</p>
                      <p className="text-sm text-muted-foreground">
                        {selectedPost.treatment_type}
                      </p>
                    </div>
                  )}
                  {selectedPost.generated_caption && (
                    <div>
                      <p className="text-sm font-medium mb-1">Caption</p>
                      <p className="text-sm text-muted-foreground whitespace-pre-wrap">
                        {selectedPost.generated_caption}
                      </p>
                    </div>
                  )}
                  {selectedPost.hashtags && selectedPost.hashtags.length > 0 && (
                    <div>
                      <p className="text-sm font-medium mb-1">Hashtags</p>
                      <p className="text-sm text-primary">
                        {selectedPost.hashtags.join(' ')}
                      </p>
                    </div>
                  )}
                  <div>
                    <p className="text-sm font-medium mb-1">Created</p>
                    <p className="text-sm text-muted-foreground">
                      {format(new Date(selectedPost.created_at), 'PPpp')}
                    </p>
                  </div>
                </div>
                <Button
                  className="w-full"
                  onClick={() => handleDownload(selectedPost.generated_image_url, selectedPost.id)}
                >
                  <Download className="h-4 w-4 mr-2" />
                  Download Post
                </Button>
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}
