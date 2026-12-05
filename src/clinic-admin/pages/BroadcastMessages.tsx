import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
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
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { 
  Megaphone, 
  Plus, 
  Send, 
  Clock, 
  CheckCircle, 
  AlertCircle,
  Mail,
  MessageSquare,
  Smartphone,
  Trash2,
  Edit,
  Calendar
} from 'lucide-react';
import { format } from 'date-fns';
import { useBroadcastMessages, BroadcastMessage } from '@/hooks/useBroadcastMessages';
import { useClinic } from '@/hooks/useClinic';
import { useClinicAdminHeaderActions } from '../hooks/useClinicAdminHeaderActions';
import { AiGenerateButton } from '@/components/ui/AiGenerateButton';

const BroadcastMessages = () => {
  const { clinic } = useClinic();
  const { setActions, clearActions } = useClinicAdminHeaderActions();
  const clinicId = clinic?.id || '';
  const {
    broadcasts,
    loading,
    createBroadcast,
    updateBroadcast,
    deleteBroadcast,
    scheduleBroadcast,
    sendBroadcast,
    refetch,
  } = useBroadcastMessages(clinicId);

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [newBroadcast, setNewBroadcast] = useState({
    campaign_name: '',
    channel: 'sms',
    subject: '',
    message_content: '',
    recipient_filter: {},
  });

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'draft':
        return <Badge variant="outline">Draft</Badge>;
      case 'scheduled':
        return <Badge className="bg-blue-100 text-blue-700">Scheduled</Badge>;
      case 'sending':
        return <Badge className="bg-amber-100 text-amber-700">Sending</Badge>;
      case 'sent':
        return <Badge className="bg-green-100 text-green-700">Sent</Badge>;
      case 'failed':
        return <Badge className="bg-red-100 text-red-700">Failed</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  const getChannelIcon = (channel: string) => {
    switch (channel) {
      case 'email':
        return <Mail className="h-4 w-4" />;
      case 'sms':
        return <MessageSquare className="h-4 w-4" />;
      case 'whatsapp':
        return <Smartphone className="h-4 w-4" />;
      default:
        return <Megaphone className="h-4 w-4" />;
    }
  };

  const handleCreateBroadcast = async () => {
    if (!newBroadcast.campaign_name || !newBroadcast.message_content) return;

    await createBroadcast({
      clinic_id: clinicId,
      campaign_name: newBroadcast.campaign_name,
      channel: newBroadcast.channel as 'email' | 'sms' | 'whatsapp' | 'in_app',
      subject: newBroadcast.subject || null,
      message_content: newBroadcast.message_content,
      recipient_filter: newBroadcast.recipient_filter,
      template_id: null,
      scheduled_at: null,
      status: 'draft',
      total_recipients: 0,
      created_by: null,
    });

    setNewBroadcast({
      campaign_name: '',
      channel: 'sms',
      subject: '',
      message_content: '',
      recipient_filter: {},
    });
    setIsCreateOpen(false);
  };

  const handleSendNow = async (id: string) => {
    await sendBroadcast(id);
    refetch();
  };

  const handleDelete = async (id: string) => {
    if (confirm('Are you sure you want to delete this campaign?')) {
      await deleteBroadcast(id);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <p className="text-muted-foreground">
          Send announcements and promotional messages to your patients
        </p>
        <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="h-4 w-4 mr-2" />
              New Campaign
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>Create Broadcast Campaign</DialogTitle>
              <DialogDescription>
                Create a new message to send to your patients
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <AiGenerateButton
                masterType="broadcast_message"
                placeholder="e.g., Diwali offer on laser treatments"
                onGenerated={(data) => setNewBroadcast(prev => ({
                  ...prev,
                  campaign_name: data.campaign_name || prev.campaign_name,
                  channel: data.channel || prev.channel,
                  subject: data.subject || prev.subject,
                  message_content: data.message_content || prev.message_content,
                }))}
              />
              <div className="space-y-2">
                <Label htmlFor="campaign_name">Campaign Name</Label>
                <Input
                  id="campaign_name"
                  placeholder="e.g., Summer Sale Announcement"
                  value={newBroadcast.campaign_name}
                  onChange={(e) =>
                    setNewBroadcast((prev) => ({ ...prev, campaign_name: e.target.value }))
                  }
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="channel">Channel</Label>
                <Select
                  value={newBroadcast.channel}
                  onValueChange={(v) =>
                    setNewBroadcast((prev) => ({ ...prev, channel: v }))
                  }
                >
                  <SelectTrigger id="channel">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="sms">SMS</SelectItem>
                    <SelectItem value="whatsapp">WhatsApp</SelectItem>
                    <SelectItem value="email">Email</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {newBroadcast.channel === 'email' && (
                <div className="space-y-2">
                  <Label htmlFor="subject">Email Subject</Label>
                  <Input
                    id="subject"
                    placeholder="Subject line..."
                    value={newBroadcast.subject}
                    onChange={(e) =>
                      setNewBroadcast((prev) => ({ ...prev, subject: e.target.value }))
                    }
                  />
                </div>
              )}
              <div className="space-y-2">
                <Label htmlFor="message_content">Message</Label>
                <Textarea
                  id="message_content"
                  placeholder="Enter your message..."
                  rows={5}
                  value={newBroadcast.message_content}
                  onChange={(e) =>
                    setNewBroadcast((prev) => ({ ...prev, message_content: e.target.value }))
                  }
                />
                <p className="text-xs text-muted-foreground">
                  Use {'{patient_name}'} to personalize with patient's name
                </p>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setIsCreateOpen(false)}>
                Cancel
              </Button>
              <Button onClick={handleCreateBroadcast}>Create Campaign</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Total Campaigns</p>
                <p className="text-2xl font-bold">{broadcasts.length}</p>
              </div>
              <Megaphone className="h-8 w-8 text-muted-foreground" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Sent</p>
                <p className="text-2xl font-bold">
                  {broadcasts.filter((b) => b.status === 'sent').length}
                </p>
              </div>
              <CheckCircle className="h-8 w-8 text-green-500" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Scheduled</p>
                <p className="text-2xl font-bold">
                  {broadcasts.filter((b) => b.status === 'scheduled').length}
                </p>
              </div>
              <Clock className="h-8 w-8 text-blue-500" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Draft</p>
                <p className="text-2xl font-bold">
                  {broadcasts.filter((b) => b.status === 'draft').length}
                </p>
              </div>
              <Edit className="h-8 w-8 text-muted-foreground" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Campaigns Table */}
      <Card>
        <CardHeader>
          <CardTitle>All Campaigns</CardTitle>
        </CardHeader>
        <CardContent>
          {broadcasts.length === 0 ? (
            <div className="text-center py-12">
              <Megaphone className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-medium">No campaigns yet</h3>
              <p className="text-muted-foreground mb-4">
                Create your first broadcast campaign to reach your patients
              </p>
              <Button onClick={() => setIsCreateOpen(true)}>
                <Plus className="h-4 w-4 mr-2" />
                Create Campaign
              </Button>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Campaign</TableHead>
                  <TableHead>Channel</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Recipients</TableHead>
                  <TableHead>Sent/Scheduled</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {broadcasts.map((broadcast) => (
                  <TableRow key={broadcast.id}>
                    <TableCell>
                      <div>
                        <p className="font-medium">{broadcast.campaign_name}</p>
                        <p className="text-sm text-muted-foreground truncate max-w-[200px]">
                          {broadcast.message_content}
                        </p>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        {getChannelIcon(broadcast.channel)}
                        <span className="capitalize">{broadcast.channel}</span>
                      </div>
                    </TableCell>
                    <TableCell>{getStatusBadge(broadcast.status)}</TableCell>
                    <TableCell>
                      {broadcast.total_recipients || '-'}
                      {broadcast.delivered_count !== null && (
                        <span className="text-green-600 text-sm ml-1">
                          ({broadcast.delivered_count} delivered)
                        </span>
                      )}
                    </TableCell>
                    <TableCell>
                      {broadcast.sent_at
                        ? format(new Date(broadcast.sent_at), 'MMM d, yyyy h:mm a')
                        : broadcast.scheduled_at
                        ? format(new Date(broadcast.scheduled_at), 'MMM d, yyyy h:mm a')
                        : '-'}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-2">
                        {broadcast.status === 'draft' && (
                          <>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleSendNow(broadcast.id)}
                            >
                              <Send className="h-3 w-3 mr-1" />
                              Send
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => handleDelete(broadcast.id)}
                            >
                              <Trash2 className="h-3 w-3" />
                            </Button>
                          </>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default BroadcastMessages;
