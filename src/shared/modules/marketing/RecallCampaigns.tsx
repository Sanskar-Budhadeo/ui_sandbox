import { doctorClinicId, NO_CLINIC_ID } from '@/lib/doctorClinic';
import React, { useState, useEffect } from 'react';
import { formatPhoneDisplay } from '@/lib/phone';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { 
  Plus, 
  Search,
  Calendar,
  Users,
  Send,
  Play,
  Pause,
  BarChart3,
  MessageSquare,
  Phone,
  Mail,
  CheckCircle2
} from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useClinicDoctorIds } from '@/hooks/useClinicDoctorIds';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { useHeaderActionsSafe } from '@/hooks/useHeaderActionsSafe';
import { patientContactEmail } from '@/lib/patients/patientContactEmail';

interface Campaign {
  id: string;
  campaign_name: string;
  campaign_type: string;
  description: string | null;
  message_template: string | null;
  delivery_method: string;
  scheduled_date: string | null;
  recurrence_pattern: string | null;
  status: string;
  created_at: string;
  recipients_count?: number;
  sent_count?: number;
  delivered_count?: number;
  converted_count?: number;
}

interface Patient {
  id: string;
  full_name: string;
  phone: string | null;
  email: string | null;
}

export default function RecallCampaigns() {
  const { user } = useAuth();
  const { doctorIds, clinicId } = useClinicDoctorIds();
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [selectedPatients, setSelectedPatients] = useState<string[]>([]);

  const [newCampaign, setNewCampaign] = useState({
    campaign_name: '',
    campaign_type: 'follow_up',
    description: '',
    message_template: '',
    delivery_method: 'whatsapp',
    scheduled_date: '',
    recurrence_pattern: 'once'
  });

  const { setActions, clearActions } = useHeaderActionsSafe();

  useEffect(() => {
    setActions(
      <Button size="sm" onClick={() => setIsDialogOpen(true)}>
        <Plus className="h-4 w-4 mr-2" />
        New Campaign
      </Button>
    );
    return () => clearActions();
  }, []);

  useEffect(() => {
    if (user) {
      fetchCampaigns();
      fetchPatients();
    } else {
      setLoading(false);
    }
  }, [user, doctorIds, clinicId]);

  const fetchCampaigns = async () => {
    try {
      let query = supabase.from('recall_campaigns').select('*');
      if (clinicId) {
        query = query.eq('clinic_id', clinicId);
      } else if (doctorIds.length > 0) {
        query = query.in('doctor_id', doctorIds);
      } else if (user?.id) {
        query = query.eq('doctor_id', user.id);
      } else {
        setCampaigns([]);
        setLoading(false);
        return;
      }

      const { data, error } = await query.order('created_at', { ascending: false });

      if (error) throw error;

      // Fetch recipient stats for each campaign
      const campaignsWithStats = await Promise.all(
        (data || []).map(async (campaign) => {
          const { data: recipients } = await supabase
            .from('recall_recipients')
            .select('status')
            .eq('campaign_id', campaign.id);

          return {
            ...campaign,
            recipients_count: recipients?.length || 0,
            sent_count: recipients?.filter(r => ['sent', 'delivered', 'responded', 'converted'].includes(r.status)).length || 0,
            delivered_count: recipients?.filter(r => ['delivered', 'responded', 'converted'].includes(r.status)).length || 0,
            converted_count: recipients?.filter(r => r.status === 'converted').length || 0
          };
        })
      );

      setCampaigns(campaignsWithStats);
    } catch (error) {
      console.error('Error fetching campaigns:', error);
      toast.error('Failed to load campaigns');
    } finally {
      setLoading(false);
    }
  };

  const fetchPatients = async () => {
    try {
      if (!clinicId) {
        setPatients([]);
        return;
      }

      const { data, error } = await supabase
        .from('clinic_patient_relationships')
        .select('patient:profiles!clinic_patient_relationships_patient_id_fkey(id, full_name, phone, email)')
        .eq('clinic_id', clinicId);

      if (error) throw error;
      setPatients((data || []).map((d: any) => d.patient).filter(Boolean));
    } catch (error) {
      console.error('Error fetching patients:', error);
    }
  };

  const handleCreateCampaign = async () => {
    if (!newCampaign.campaign_name) {
      toast.error('Please enter a campaign name');
      return;
    }

    try {
      const { data: campaign, error: campaignError } = await supabase
        .from('recall_campaigns')
        .insert({
          clinic_id: clinicId || null,
          doctor_id: user?.id,
          campaign_name: newCampaign.campaign_name,
          campaign_type: newCampaign.campaign_type,
          description: newCampaign.description || null,
          message_template: newCampaign.message_template || null,
          delivery_method: newCampaign.delivery_method,
          scheduled_date: newCampaign.scheduled_date || null,
          recurrence_pattern: newCampaign.recurrence_pattern,
          status: 'draft'
        })
        .select()
        .single();

      if (campaignError) throw campaignError;

      // Add selected patients as recipients
      if (selectedPatients.length > 0 && campaign) {
        const recipients = selectedPatients.map(patientId => ({
          campaign_id: campaign.id,
          patient_id: patientId,
          status: 'pending'
        }));

        const { error: recipientsError } = await supabase
          .from('recall_recipients')
          .insert(recipients);

        if (recipientsError) throw recipientsError;
      }

      toast.success('Campaign created successfully');
      setIsDialogOpen(false);
      setNewCampaign({
        campaign_name: '',
        campaign_type: 'follow_up',
        description: '',
        message_template: '',
        delivery_method: 'whatsapp',
        scheduled_date: '',
        recurrence_pattern: 'once'
      });
      setSelectedPatients([]);
      fetchCampaigns();
    } catch (error) {
      console.error('Error creating campaign:', error);
      toast.error('Failed to create campaign');
    }
  };

  const updateCampaignStatus = async (id: string, status: string) => {
    try {
      const { error } = await supabase
        .from('recall_campaigns')
        .update({ status })
        .eq('id', id);

      if (error) throw error;
      toast.success(`Campaign ${status === 'active' ? 'activated' : 'paused'}`);

      // If activating a WhatsApp campaign, dispatch messages via Green-API
      if (status === 'active') {
        const campaign = campaigns.find(c => c.id === id);
        if (campaign?.delivery_method === 'whatsapp') {
          toast.info('Dispatching WhatsApp campaign via Green-API...');
          supabase.functions.invoke('send-recall-campaign', { body: { campaign_id: id } })
            .then(({ data, error: fnError }) => {
              if (fnError) {
                toast.error(`WhatsApp campaign dispatch failed: ${fnError.message}`);
              } else {
                toast.success(`WhatsApp campaign sent: ${data?.sent || 0} delivered`);
                fetchCampaigns();
              }
            })
            .catch(err => console.error('Recall campaign send error:', err));
        }
      }

      fetchCampaigns();
    } catch (error) {
      console.error('Error updating campaign:', error);
      toast.error('Failed to update campaign');
    }
  };

  const filteredCampaigns = campaigns.filter(c => {
    const matchesSearch = c.campaign_name.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === 'all' || c.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const getStatusBadge = (status: string) => {
    const styles: Record<string, string> = {
      draft: 'bg-gray-100 text-gray-700',
      scheduled: 'bg-blue-100 text-blue-700',
      active: 'bg-green-100 text-green-700',
      paused: 'bg-amber-100 text-amber-700',
      completed: 'bg-purple-100 text-purple-700',
      cancelled: 'bg-red-100 text-red-700'
    };
    return <Badge className={styles[status] || styles.draft}>{status}</Badge>;
  };

  const getTypeLabel = (type: string) => {
    const labels: Record<string, string> = {
      follow_up: 'Follow-up',
      annual_checkup: 'Annual Checkup',
      treatment_reminder: 'Treatment Reminder',
      promotional: 'Promotional',
      birthday: 'Birthday',
      custom: 'Custom'
    };
    return labels[type] || type;
  };

  const getDeliveryIcon = (method: string) => {
    switch (method) {
      case 'whatsapp': return <MessageSquare className="h-4 w-4" />;
      case 'sms': return <Phone className="h-4 w-4" />;
      case 'email': return <Mail className="h-4 w-4" />;
      case 'call': return <Phone className="h-4 w-4" />;
      default: return <MessageSquare className="h-4 w-4" />;
    }
  };

  const togglePatientSelection = (patientId: string) => {
    setSelectedPatients(prev => 
      prev.includes(patientId) 
        ? prev.filter(id => id !== patientId)
        : [...prev, patientId]
    );
  };

  if (loading) {
    return (
      <div className="min-h-[350px] flex items-center justify-center py-12">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="w-full space-y-6">
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Create Recall Campaign</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label>Campaign Name</Label>
                <Input
                  value={newCampaign.campaign_name}
                  onChange={(e) => setNewCampaign({ ...newCampaign, campaign_name: e.target.value })}
                  placeholder="e.g., Follow-up Reminder - January"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Campaign Type</Label>
                  <Select
                    value={newCampaign.campaign_type}
                    onValueChange={(v) => setNewCampaign({ ...newCampaign, campaign_type: v })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="follow_up">Follow-up</SelectItem>
                      <SelectItem value="annual_checkup">Annual Checkup</SelectItem>
                      <SelectItem value="treatment_reminder">Treatment Reminder</SelectItem>
                      <SelectItem value="promotional">Promotional</SelectItem>
                      <SelectItem value="birthday">Birthday</SelectItem>
                      <SelectItem value="custom">Custom</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Delivery Method</Label>
                  <Select
                    value={newCampaign.delivery_method}
                    onValueChange={(v) => setNewCampaign({ ...newCampaign, delivery_method: v })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="whatsapp">WhatsApp</SelectItem>
                      <SelectItem value="sms">SMS</SelectItem>
                      <SelectItem value="email">Email</SelectItem>
                      <SelectItem value="call">Phone Call</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div>
                <Label>Description</Label>
                <Textarea
                  value={newCampaign.description}
                  onChange={(e) => setNewCampaign({ ...newCampaign, description: e.target.value })}
                  placeholder="Brief description of the campaign"
                />
              </div>

              <div>
                <Label>Message Template</Label>
                <Textarea
                  value={newCampaign.message_template}
                  onChange={(e) => setNewCampaign({ ...newCampaign, message_template: e.target.value })}
                  placeholder="Hello {patient_name}, this is a reminder for your upcoming appointment..."
                  rows={4}
                />
                <p className="text-xs text-muted-foreground mt-1">
                  Use {'{patient_name}'}, {'{doctor_name}'}, {'{clinic_name}'} as placeholders
                </p>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Scheduled Date</Label>
                  <Input
                    type="date"
                    value={newCampaign.scheduled_date}
                    onChange={(e) => setNewCampaign({ ...newCampaign, scheduled_date: e.target.value })}
                  />
                </div>
                <div>
                  <Label>Recurrence</Label>
                  <Select
                    value={newCampaign.recurrence_pattern}
                    onValueChange={(v) => setNewCampaign({ ...newCampaign, recurrence_pattern: v })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="once">One-time</SelectItem>
                      <SelectItem value="daily">Daily</SelectItem>
                      <SelectItem value="weekly">Weekly</SelectItem>
                      <SelectItem value="monthly">Monthly</SelectItem>
                      <SelectItem value="quarterly">Quarterly</SelectItem>
                      <SelectItem value="yearly">Yearly</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div>
                <Label className="mb-2 block">Select Recipients ({selectedPatients.length} selected)</Label>
                <div className="border rounded-lg max-h-48 overflow-y-auto">
                  {patients.map((patient) => (
                    <div
                      key={patient.id}
                      className={`flex items-center justify-between p-3 border-b last:border-b-0 cursor-pointer hover:bg-muted/50 ${
                        selectedPatients.includes(patient.id) ? 'bg-primary/10' : ''
                      }`}
                      onClick={() => togglePatientSelection(patient.id)}
                    >
                      <div>
                        <p className="font-medium">{patient.full_name}</p>
                        <p className="text-sm text-muted-foreground">{patient.phone ? formatPhoneDisplay(patient.phone) : (patientContactEmail(patient.email) || 'No contact')}</p>
                      </div>
                      {selectedPatients.includes(patient.id) && (
                        <CheckCircle2 className="h-5 w-5 text-primary" />
                      )}
                    </div>
                  ))}
                  {patients.length === 0 && (
                    <p className="p-4 text-center text-muted-foreground">No patients found</p>
                  )}
                </div>
              </div>

              <Button onClick={handleCreateCampaign} className="w-full">
                Create Campaign
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      {/* Filters */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-wrap gap-4">
            <div className="flex-1 min-w-[200px]">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search campaigns..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-[150px]">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="draft">Draft</SelectItem>
                <SelectItem value="scheduled">Scheduled</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="paused">Paused</SelectItem>
                <SelectItem value="completed">Completed</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-blue-100 rounded-lg">
                <BarChart3 className="h-5 w-5 text-blue-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Total Campaigns</p>
                <p className="text-2xl font-bold">{campaigns.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-green-100 rounded-lg">
                <Play className="h-5 w-5 text-green-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Active</p>
                <p className="text-2xl font-bold">{campaigns.filter(c => c.status === 'active').length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-purple-100 rounded-lg">
                <Users className="h-5 w-5 text-purple-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Total Recipients</p>
                <p className="text-2xl font-bold">{campaigns.reduce((sum, c) => sum + (c.recipients_count || 0), 0)}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-amber-100 rounded-lg">
                <CheckCircle2 className="h-5 w-5 text-amber-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Conversions</p>
                <p className="text-2xl font-bold">{campaigns.reduce((sum, c) => sum + (c.converted_count || 0), 0)}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Campaigns List */}
      <div className="grid gap-4">
        {filteredCampaigns.length === 0 ? (
          <Card>
            <CardContent className="py-8 text-center text-muted-foreground">
              No campaigns found. Create your first campaign to get started.
            </CardContent>
          </Card>
        ) : (
          filteredCampaigns.map((campaign) => (
            <Card key={campaign.id}>
              <CardContent className="pt-6">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-3 mb-2">
                      <h3 className="text-lg font-semibold">{campaign.campaign_name}</h3>
                      {getStatusBadge(campaign.status)}
                      <Badge variant="outline">{getTypeLabel(campaign.campaign_type)}</Badge>
                    </div>
                    {campaign.description && (
                      <p className="text-muted-foreground mb-3">{campaign.description}</p>
                    )}
                    <div className="flex items-center gap-6 text-sm text-muted-foreground">
                      <span className="flex items-center gap-1">
                        {getDeliveryIcon(campaign.delivery_method)}
                        {campaign.delivery_method}
                      </span>
                      <span className="flex items-center gap-1">
                        <Users className="h-4 w-4" />
                        {campaign.recipients_count} recipients
                      </span>
                      {campaign.scheduled_date && (
                        <span className="flex items-center gap-1">
                          <Calendar className="h-4 w-4" />
                          {format(new Date(campaign.scheduled_date), 'PPP')}
                        </span>
                      )}
                    </div>
                    
                    {/* Progress */}
                    {(campaign.recipients_count || 0) > 0 && (
                      <div className="mt-4 space-y-2">
                        <div className="flex items-center justify-between text-sm">
                          <span>Delivery Progress</span>
                          <span>{campaign.sent_count} / {campaign.recipients_count} sent</span>
                        </div>
                        <Progress 
                          value={(campaign.sent_count || 0) / (campaign.recipients_count || 1) * 100} 
                        />
                        <div className="flex gap-4 text-xs text-muted-foreground">
                          <span>Delivered: {campaign.delivered_count}</span>
                          <span>Converted: {campaign.converted_count}</span>
                        </div>
                      </div>
                    )}
                  </div>
                  <div className="flex gap-2 ml-4">
                    {campaign.status === 'draft' && (
                      <Button
                        size="sm"
                        onClick={() => updateCampaignStatus(campaign.id, 'active')}
                      >
                        <Play className="h-4 w-4 mr-1" />
                        Activate
                      </Button>
                    )}
                    {campaign.status === 'active' && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => updateCampaignStatus(campaign.id, 'paused')}
                      >
                        <Pause className="h-4 w-4 mr-1" />
                        Pause
                      </Button>
                    )}
                    {campaign.status === 'paused' && (
                      <Button
                        size="sm"
                        onClick={() => updateCampaignStatus(campaign.id, 'active')}
                      >
                        <Play className="h-4 w-4 mr-1" />
                        Resume
                      </Button>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
