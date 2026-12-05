import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { 
  Plus, 
  Pencil, 
  Trash2, 
  Calendar, 
  Syringe, 
  Sparkles, 
  Zap, 
  Scissors, 
  Heart,
  Clock,
  User,
  MapPin,
  Loader2,
  Package,
  Boxes
} from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { useClinicAdminAuth } from '../hooks/useClinicAdminAuth';
import { AiGenerateButton } from '@/components/ui/AiGenerateButton';
import { useClinicAdminHeaderActions } from '../hooks/useClinicAdminHeaderActions';
import { MasterBulkImportButton } from '@/components/bulk-upload';

interface Template {
  id: string;
  template_name: string;
  template_description: string | null;
  procedure_id: string | null;
  default_doctor_id: string | null;
  room_id: string | null;
  duration_minutes: number;
  appointment_type: string;
  icon: string;
  color: string;
  usage_count: number;
  is_active: boolean;
  service_ids: string[] | null;
  procedure?: { procedure_name: string } | null;
  doctor?: { full_name: string } | null;
  room?: { resource_name: string } | null;
}

interface Procedure {
  id: string;
  procedure_name: string;
  duration_minutes: number;
}

interface Staff {
  id: string;
  full_name: string;
}

interface Room {
  id: string;
  resource_name: string;
}

interface ProcedureService {
  id: string;
  service_name: string;
  service_price: number | null;
}

interface ProcedureResource {
  id: string;
  resource_name: string;
  resource_type: string;
}

interface ProcedureConsumable {
  id: string;
  item_name: string;
  quantity_per_session: number;
  unit: string | null;
}

const ICON_OPTIONS = [
  { value: 'calendar', label: 'Calendar', icon: Calendar },
  { value: 'syringe', label: 'Syringe', icon: Syringe },
  { value: 'sparkles', label: 'Sparkles', icon: Sparkles },
  { value: 'zap', label: 'Lightning', icon: Zap },
  { value: 'scissors', label: 'Scissors', icon: Scissors },
  { value: 'heart', label: 'Heart', icon: Heart },
];

const COLOR_OPTIONS = [
  { value: 'blue', label: 'Blue', class: 'bg-blue-500' },
  { value: 'purple', label: 'Purple', class: 'bg-purple-500' },
  { value: 'green', label: 'Green', class: 'bg-green-500' },
  { value: 'amber', label: 'Amber', class: 'bg-amber-500' },
  { value: 'rose', label: 'Rose', class: 'bg-rose-500' },
  { value: 'cyan', label: 'Cyan', class: 'bg-cyan-500' },
];

export default function AppointmentTemplatesManager() {
  const { toast } = useToast();
  const { clinicId } = useClinicAdminAuth();
  const [templates, setTemplates] = useState<Template[]>([]);
  const [procedures, setProcedures] = useState<Procedure[]>([]);
  const [staff, setStaff] = useState<Staff[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<Template | null>(null);
  
  // Procedure-linked data
  const [procedureServices, setProcedureServices] = useState<ProcedureService[]>([]);
  const [procedureResources, setProcedureResources] = useState<ProcedureResource[]>([]);
  const [procedureConsumables, setProcedureConsumables] = useState<ProcedureConsumable[]>([]);
  const [loadingLinkedData, setLoadingLinkedData] = useState(false);
  
  const [form, setForm] = useState({
    template_name: '',
    template_description: '',
    procedure_id: '',
    default_doctor_id: '',
    room_id: '',
    duration_minutes: 30,
    appointment_type: 'procedure',
    icon: 'calendar',
    color: 'blue',
    service_ids: [] as string[],
  });

  const fetchData = async () => {
    if (!clinicId) return;
    
    setLoading(true);
    try {
      const { data: user } = await supabase.auth.getUser();
      if (!user.user) return;

      // Fetch templates
      const { data: templatesData, error: templatesError } = await supabase
        .from('appointment_templates')
        .select(`
          *,
          clinic_procedures!appointment_templates_procedure_id_fkey (procedure_name),
          profiles!appointment_templates_default_doctor_id_fkey (full_name),
          clinic_resources!appointment_templates_room_id_fkey (resource_name)
        `)
        .eq('doctor_id', user.user.id)
        .order('usage_count', { ascending: false });

      if (templatesError) throw templatesError;
      
      setTemplates((templatesData || []).map((t: any) => ({
        ...t,
        procedure: t.clinic_procedures,
        doctor: t.profiles,
        room: t.clinic_resources,
      })));

      // Fetch procedures
      const { data: proceduresData } = await supabase
        .from('clinic_procedures')
        .select('id, procedure_name, duration_minutes')
        .eq('doctor_id', user.user.id)
        .eq('is_active', true)
        .order('procedure_name');
      
      setProcedures(proceduresData || []);

      // Fetch staff
      const { data: staffData } = await supabase
        .from('branch_staff')
        .select('user_id, full_name')
        .eq('clinic_id', clinicId)
        .eq('is_active', true);
      
      setStaff((staffData || []).map(s => ({ id: s.user_id, full_name: s.full_name })));

      // Fetch rooms
      const { data: roomsData } = await supabase
        .from('clinic_resources')
        .select('id, resource_name')
        .eq('clinic_id', clinicId)
        .eq('resource_type', 'room')
        .eq('is_available', true);
      
      setRooms(roomsData || []);
    } catch (error) {
      console.error('Error fetching data:', error);
      toast({ title: 'Error loading data', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [clinicId]);

  // Fetch linked data when procedure changes
  const fetchLinkedData = async (procedureId: string) => {
    if (!procedureId) {
      setProcedureServices([]);
      setProcedureResources([]);
      setProcedureConsumables([]);
      return;
    }

    setLoadingLinkedData(true);
    try {
      // Fetch procedure services
      // @ts-ignore - Supabase deep type inference issue
      const { data: servicesData } = await supabase
        .from('procedure_services')
        .select('id, service_name, service_price')
        .eq('procedure_id', procedureId)
        .eq('is_active' as any, true)
        .order('service_name');

      setProcedureServices((servicesData || []).map((s: any) => ({
        id: s.id,
        service_name: s.service_name,
        service_price: s.service_price ? Number(s.service_price) : null,
      })));

      // Fetch procedure resources
      const resourcesQuery: any = supabase
        .from('procedure_resources')
        .select(`
          id,
          clinic_resources!procedure_resources_resource_id_fkey (
            resource_name,
            resource_type
          )
        `)
        .eq('procedure_id', procedureId);
      const { data: resourcesData } = await resourcesQuery;

      setProcedureResources((resourcesData || []).map((r: any) => ({
        id: r.id,
        resource_name: r.clinic_resources?.resource_name || 'Unknown',
        resource_type: r.clinic_resources?.resource_type || 'equipment',
      })));

      // Fetch procedure consumables
      const consumablesQuery: any = supabase
        .from('procedure_consumables')
        .select(`
          id,
          quantity_per_session,
          inventory_items!procedure_consumables_inventory_item_id_fkey (
            item_name,
            unit
          )
        `)
        .eq('procedure_id', procedureId);
      const { data: consumablesData } = await consumablesQuery;

      setProcedureConsumables((consumablesData || []).map((c: any) => ({
        id: c.id,
        item_name: c.inventory_items?.item_name || 'Unknown',
        quantity_per_session: c.quantity_per_session,
        unit: c.inventory_items?.unit || null,
      })));
    } catch (error) {
      console.error('Error fetching linked data:', error);
    } finally {
      setLoadingLinkedData(false);
    }
  };

  const handleOpenDialog = (template?: Template) => {
    if (template) {
      setEditingTemplate(template);
      setForm({
        template_name: template.template_name,
        template_description: template.template_description || '',
        procedure_id: template.procedure_id || '',
        default_doctor_id: template.default_doctor_id || '',
        room_id: template.room_id || '',
        duration_minutes: template.duration_minutes,
        appointment_type: template.appointment_type,
        icon: template.icon,
        color: template.color,
        service_ids: template.service_ids || [],
      });
      // Fetch linked data for the existing procedure
      if (template.procedure_id) {
        fetchLinkedData(template.procedure_id);
      }
    } else {
      setEditingTemplate(null);
      setForm({
        template_name: '',
        template_description: '',
        procedure_id: '',
        default_doctor_id: '',
        room_id: '',
        duration_minutes: 30,
        appointment_type: 'procedure',
        icon: 'calendar',
        color: 'blue',
        service_ids: [],
      });
      setProcedureServices([]);
      setProcedureResources([]);
      setProcedureConsumables([]);
    }
    setDialogOpen(true);
  };

  const handleSave = async () => {
    if (!form.template_name) {
      toast({ title: 'Template name is required', variant: 'destructive' });
      return;
    }

    setSaving(true);
    try {
      const { data: user } = await supabase.auth.getUser();
      if (!user.user) return;

      const payload = {
        clinic_id: clinicId,
        doctor_id: user.user.id,
        template_name: form.template_name,
        template_description: form.template_description || null,
        procedure_id: form.procedure_id || null,
        default_doctor_id: form.default_doctor_id || null,
        room_id: form.room_id || null,
        duration_minutes: form.duration_minutes,
        appointment_type: form.appointment_type,
        icon: form.icon,
        color: form.color,
        service_ids: form.service_ids.length > 0 ? form.service_ids : null,
      };

      if (editingTemplate) {
        const { error } = await supabase
          .from('appointment_templates')
          .update(payload)
          .eq('id', editingTemplate.id);
        if (error) throw error;
        toast({ title: 'Template updated' });
      } else {
        const { error } = await supabase
          .from('appointment_templates')
          .insert({ ...payload, created_by: user.user.id });
        if (error) throw error;
        toast({ title: 'Template created' });
      }

      setDialogOpen(false);
      fetchData();
    } catch (error: any) {
      toast({ title: 'Error saving template', description: error.message, variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (template: Template) => {
    try {
      const { error } = await supabase
        .from('appointment_templates')
        .update({ is_active: !template.is_active })
        .eq('id', template.id);
      if (error) throw error;
      fetchData();
    } catch (error) {
      toast({ title: 'Error updating template', variant: 'destructive' });
    }
  };

  const handleDelete = async (templateId: string) => {
    if (!confirm('Are you sure you want to delete this template?')) return;

    try {
      const { error } = await supabase
        .from('appointment_templates')
        .delete()
        .eq('id', templateId);
      if (error) throw error;
      toast({ title: 'Template deleted' });
      fetchData();
    } catch (error) {
      toast({ title: 'Error deleting template', variant: 'destructive' });
    }
  };

  const handleProcedureChange = (procedureId: string) => {
    const procedure = procedures.find(p => p.id === procedureId);
    setForm(prev => ({
      ...prev,
      procedure_id: procedureId,
      duration_minutes: procedure?.duration_minutes || prev.duration_minutes,
      service_ids: [], // Reset service selection when procedure changes
    }));
    fetchLinkedData(procedureId);
  };

  const handleServiceToggle = (serviceId: string, checked: boolean) => {
    setForm(prev => ({
      ...prev,
      service_ids: checked 
        ? [...prev.service_ids, serviceId]
        : prev.service_ids.filter(id => id !== serviceId),
    }));
  };

  const getIconComponent = (iconName: string) => {
    const icon = ICON_OPTIONS.find(i => i.value === iconName);
    return icon?.icon || Calendar;
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <p className="text-muted-foreground">
          Create quick booking templates for common service combinations
        </p>
        <div className="flex items-center gap-2">
          <MasterBulkImportButton
            entity="appointment_template"
            clinicId={clinicId}
            onComplete={() => fetchData()}
            label="Import Templates"
            size="default"
          />
          <Button onClick={() => handleOpenDialog()} className="gap-2">
            <Plus className="h-4 w-4" />
            New Template
          </Button>
        </div>
      </div>

      {templates.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <Calendar className="h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold">No Templates Yet</h3>
            <p className="text-muted-foreground max-w-md mt-2">
              Create templates to speed up booking common appointments like consultations or procedures.
            </p>
            <Button onClick={() => handleOpenDialog()} className="mt-4 gap-2">
              <Plus className="h-4 w-4" />
              Create First Template
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {templates.map((template) => {
            const IconComponent = getIconComponent(template.icon);
            const colorClass = COLOR_OPTIONS.find(c => c.value === template.color)?.class || 'bg-blue-500';
            const serviceCount = template.service_ids?.length || 0;
            
            return (
              <Card key={template.id} className={!template.is_active ? 'opacity-60' : ''}>
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <div className={`w-10 h-10 rounded-lg ${colorClass} flex items-center justify-center text-white`}>
                        <IconComponent className="h-5 w-5" />
                      </div>
                      <div>
                        <CardTitle className="text-base">{template.template_name}</CardTitle>
                        {template.template_description && (
                          <CardDescription className="text-xs mt-0.5">
                            {template.template_description}
                          </CardDescription>
                        )}
                      </div>
                    </div>
                    <Switch
                      checked={template.is_active}
                      onCheckedChange={() => handleToggleActive(template)}
                    />
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  {template.procedure && (
                    <div className="flex items-center gap-2 text-sm">
                      <Syringe className="h-3.5 w-3.5 text-muted-foreground" />
                      <span>{template.procedure.procedure_name}</span>
                    </div>
                  )}
                  {template.doctor && (
                    <div className="flex items-center gap-2 text-sm">
                      <User className="h-3.5 w-3.5 text-muted-foreground" />
                      <span>{template.doctor.full_name}</span>
                    </div>
                  )}
                  {template.room && (
                    <div className="flex items-center gap-2 text-sm">
                      <MapPin className="h-3.5 w-3.5 text-muted-foreground" />
                      <span>{template.room.resource_name}</span>
                    </div>
                  )}
                  <div className="flex items-center gap-2 text-sm">
                    <Clock className="h-3.5 w-3.5 text-muted-foreground" />
                    <span>{template.duration_minutes} minutes</span>
                  </div>
                  
                  {/* Service & resource counts */}
                  {serviceCount > 0 && (
                    <div className="flex items-center gap-2 text-sm">
                      <Package className="h-3.5 w-3.5 text-muted-foreground" />
                      <span>{serviceCount} service{serviceCount !== 1 ? 's' : ''} auto-billed</span>
                    </div>
                  )}
                  
                  <div className="flex items-center justify-between pt-2 border-t">
                    <Badge variant="secondary" className="text-xs">
                      Used {template.usage_count} times
                    </Badge>
                    <div className="flex gap-1">
                      <Button 
                        variant="ghost" 
                        size="icon" 
                        className="h-8 w-8"
                        onClick={() => handleOpenDialog(template)}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button 
                        variant="ghost" 
                        size="icon" 
                        className="h-8 w-8 text-destructive hover:text-destructive"
                        onClick={() => handleDelete(template.id)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Create/Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingTemplate ? 'Edit Template' : 'Create Template'}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            <AiGenerateButton
              masterType="appointment_template"
              placeholder="e.g., Chemical Peel Session"
              onGenerated={(data) => setForm(prev => ({
                ...prev,
                template_name: data.template_name || prev.template_name,
                template_description: data.template_description || prev.template_description,
                duration_minutes: data.duration_minutes ?? prev.duration_minutes,
                appointment_type: data.appointment_type || prev.appointment_type,
                icon: data.icon || prev.icon,
                color: data.color || prev.color,
              }))}
            />
            <div className="space-y-2">
              <Label>Template Name *</Label>
              <Input
                value={form.template_name}
                onChange={(e) => setForm(prev => ({ ...prev, template_name: e.target.value }))}
                placeholder="e.g., PRP Hair Treatment"
              />
            </div>

            <div className="space-y-2">
              <Label>Description</Label>
              <Input
                value={form.template_description}
                onChange={(e) => setForm(prev => ({ ...prev, template_description: e.target.value }))}
                placeholder="Optional description"
              />
            </div>

            <div className="space-y-2">
              <Label>Service/Procedure</Label>
              <Select value={form.procedure_id} onValueChange={handleProcedureChange}>
                <SelectTrigger>
                  <SelectValue placeholder="Select procedure" />
                </SelectTrigger>
                <SelectContent>
                  {procedures.map(p => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.procedure_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Linked data sections - shown when a procedure is selected */}
            {form.procedure_id && (
              <div className="space-y-3 rounded-lg border p-3 bg-muted/30">
                {loadingLinkedData ? (
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Loading procedure details...
                  </div>
                ) : (
                  <>
                    {/* Billable Services */}
                    {procedureServices.length > 0 && (
                      <div className="space-y-2">
                        <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wide flex items-center gap-1.5">
                          <Package className="h-3.5 w-3.5" />
                          Billable Services (select to auto-bill)
                        </Label>
                        <div className="space-y-1.5">
                          {procedureServices.map(service => (
                            <label
                              key={service.id}
                              className="flex items-center gap-2 text-sm cursor-pointer hover:bg-muted/50 rounded px-1 py-0.5"
                            >
                              <Checkbox
                                checked={form.service_ids.includes(service.id)}
                                onCheckedChange={(checked) => handleServiceToggle(service.id, !!checked)}
                                className="min-h-4 min-w-4 md:min-h-4 md:min-w-4"
                              />
                              <span className="flex-1">{service.service_name}</span>
                              {service.service_price != null && (
                                <span className="text-muted-foreground">₹ {service.service_price.toLocaleString()}</span>
                              )}
                            </label>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Required Resources */}
                    {procedureResources.length > 0 && (
                      <div className="space-y-1.5">
                        <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wide flex items-center gap-1.5">
                          <MapPin className="h-3.5 w-3.5" />
                          Required Resources (auto-assigned)
                        </Label>
                        <p className="text-sm">
                          {procedureResources.map(r => r.resource_name).join(', ')}
                        </p>
                      </div>
                    )}

                    {/* Consumables */}
                    {procedureConsumables.length > 0 && (
                      <div className="space-y-1.5">
                        <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wide flex items-center gap-1.5">
                          <Boxes className="h-3.5 w-3.5" />
                          Consumables per Session
                        </Label>
                        <p className="text-sm">
                          {procedureConsumables.map(c => 
                            `${c.item_name} (${c.quantity_per_session}${c.unit ? c.unit : ''})`
                          ).join(', ')}
                        </p>
                      </div>
                    )}

                    {procedureServices.length === 0 && procedureResources.length === 0 && procedureConsumables.length === 0 && (
                      <p className="text-xs text-muted-foreground">
                        No linked services, resources, or consumables configured for this procedure.
                      </p>
                    )}
                  </>
                )}
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>Default Provider</Label>
                <Select 
                  value={form.default_doctor_id} 
                  onValueChange={(v) => setForm(prev => ({ ...prev, default_doctor_id: v }))}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select provider" />
                  </SelectTrigger>
                  <SelectContent>
                    {staff.map(s => (
                      <SelectItem key={s.id} value={s.id}>
                        {s.full_name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Default Room</Label>
                <Select 
                  value={form.room_id} 
                  onValueChange={(v) => setForm(prev => ({ ...prev, room_id: v }))}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select room" />
                  </SelectTrigger>
                  <SelectContent>
                    {rooms.map(r => (
                      <SelectItem key={r.id} value={r.id}>
                        {r.resource_name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <Label>Duration (minutes)</Label>
              <Input
                type="number"
                min={15}
                step={15}
                value={form.duration_minutes}
                onChange={(e) => setForm(prev => ({ ...prev, duration_minutes: Number(e.target.value) }))}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>Icon</Label>
                <Select value={form.icon} onValueChange={(v) => setForm(prev => ({ ...prev, icon: v }))}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ICON_OPTIONS.map(opt => {
                      const Icon = opt.icon;
                      return (
                        <SelectItem key={opt.value} value={opt.value}>
                          <div className="flex items-center gap-2">
                            <Icon className="h-4 w-4" />
                            {opt.label}
                          </div>
                        </SelectItem>
                      );
                    })}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Color</Label>
                <Select value={form.color} onValueChange={(v) => setForm(prev => ({ ...prev, color: v }))}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {COLOR_OPTIONS.map(opt => (
                      <SelectItem key={opt.value} value={opt.value}>
                        <div className="flex items-center gap-2">
                          <div className={`w-4 h-4 rounded ${opt.class}`} />
                          {opt.label}
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSave} disabled={saving}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
              {editingTemplate ? 'Save Changes' : 'Create Template'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
