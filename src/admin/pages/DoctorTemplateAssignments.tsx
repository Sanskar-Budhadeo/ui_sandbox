import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { toast } from 'sonner';
import { Users, FileText, Search, Loader2, Check, X } from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';

interface Doctor {
  id: string;
  full_name: string;
  email: string;
  avatar_url: string | null;
  doctor_profile?: {
    clinic_name: string | null;
    specialization: string[] | null;
  };
}

interface ReportTemplate {
  id: string;
  template_name: string;
  report_type: string;
  is_active: boolean;
  is_default: boolean;
}

interface TemplateAssignment {
  id: string;
  doctor_id: string;
  report_type: string;
  template_id: string;
}

const REPORT_TYPES = ['facial', 'hair', 'targeted_skin'] as const;

export default function DoctorTemplateAssignments() {
  const [searchQuery, setSearchQuery] = useState('');
  const queryClient = useQueryClient();

  // Fetch doctors with doctor profile
  const { data: doctors, isLoading: doctorsLoading } = useQuery({
    queryKey: ['doctors-for-assignments'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('profiles')
        .select(`
          id,
          full_name,
          email,
          avatar_url,
          doctor_profiles!doctor_profiles_user_id_fkey (
            clinic_name,
            specialization
          )
        `)
        .eq('user_role', 'doctor')
        .order('full_name', { ascending: true });
      
      if (error) throw error;
      return data.map(d => ({
        ...d,
        doctor_profile: Array.isArray(d.doctor_profiles) ? d.doctor_profiles[0] : d.doctor_profiles
      })) as Doctor[];
    }
  });

  // Fetch all report templates
  const { data: templates } = useQuery({
    queryKey: ['templates-for-assignments'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('report_templates')
        .select('id, template_name, report_type, is_active, is_default')
        .in('report_type', [...REPORT_TYPES])
        .eq('is_active', true)
        .order('template_name', { ascending: true });
      
      if (error) throw error;
      return data as ReportTemplate[];
    }
  });

  // Fetch all assignments
  const { data: assignments } = useQuery({
    queryKey: ['doctor-template-assignments'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('doctor_template_assignments')
        .select('*');
      
      if (error) throw error;
      return data as TemplateAssignment[];
    }
  });

  // Upsert assignment mutation
  const upsertAssignment = useMutation({
    mutationFn: async ({ doctorId, reportType, templateId }: { 
      doctorId: string; 
      reportType: string; 
      templateId: string | null;
    }) => {
      if (templateId === null) {
        // Delete assignment
        const { error } = await supabase
          .from('doctor_template_assignments')
          .delete()
          .eq('doctor_id', doctorId)
          .eq('report_type', reportType);
        
        if (error) throw error;
      } else {
        // Upsert assignment
        const { error } = await supabase
          .from('doctor_template_assignments')
          .upsert({
            doctor_id: doctorId,
            report_type: reportType,
            template_id: templateId
          }, {
            onConflict: 'doctor_id,report_type'
          });
        
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['doctor-template-assignments'] });
      toast.success('Assignment updated');
    },
    onError: (error) => {
      toast.error(`Failed to update assignment: ${error.message}`);
    }
  });

  // Bulk assign mutation
  const bulkAssign = useMutation({
    mutationFn: async ({ reportType, templateId }: { reportType: string; templateId: string }) => {
      const doctorIds = filteredDoctors.map(d => d.id);
      
      // First delete existing assignments for this report type
      const { error: deleteError } = await supabase
        .from('doctor_template_assignments')
        .delete()
        .eq('report_type', reportType)
        .in('doctor_id', doctorIds);
      
      if (deleteError) throw deleteError;
      
      // Then insert new assignments
      const { error: insertError } = await supabase
        .from('doctor_template_assignments')
        .insert(doctorIds.map(doctorId => ({
          doctor_id: doctorId,
          report_type: reportType,
          template_id: templateId
        })));
      
      if (insertError) throw insertError;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['doctor-template-assignments'] });
      toast.success('Bulk assignment completed');
    },
    onError: (error) => {
      toast.error(`Failed to bulk assign: ${error.message}`);
    }
  });

  const getAssignment = (doctorId: string, reportType: string): string | undefined => {
    return assignments?.find(a => a.doctor_id === doctorId && a.report_type === reportType)?.template_id;
  };

  const getTemplatesForType = (reportType: string): ReportTemplate[] => {
    return templates?.filter(t => t.report_type === reportType) || [];
  };

  const getDefaultTemplate = (reportType: string): ReportTemplate | undefined => {
    return templates?.find(t => t.report_type === reportType && t.is_default);
  };

  const filteredDoctors = doctors?.filter(d => 
    d.full_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    d.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
    d.doctor_profile?.clinic_name?.toLowerCase().includes(searchQuery.toLowerCase())
  ) || [];

  if (doctorsLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-9 w-64" />
        <Skeleton className="h-[600px]" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="sr-only">Doctor Template Assignments</h1>
        <p className="text-body-md text-muted-foreground">
          Assign report templates to doctors. Each doctor can have different templates for different report types.
        </p>
      </div>

      {/* Bulk Actions */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-heading-sm">Bulk Assignment</CardTitle>
          <CardDescription>Assign a template to all filtered doctors at once</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-4">
            {REPORT_TYPES.map(reportType => {
              const typeTemplates = getTemplatesForType(reportType);
              return (
                <div key={reportType} className="flex items-center gap-2">
                  <Badge variant="outline" className="capitalize">{reportType.replace('_', ' ')}</Badge>
                  <Select
                    onValueChange={(templateId) => {
                      if (templateId) {
                        bulkAssign.mutate({ reportType, templateId });
                      }
                    }}
                  >
                    <SelectTrigger className="w-[200px]">
                      <SelectValue placeholder="Assign to all..." />
                    </SelectTrigger>
                    <SelectContent>
                      {typeTemplates.map(t => (
                        <SelectItem key={t.id} value={t.id}>
                          {t.template_name} {t.is_default && '(Default)'}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Doctor List with Assignments */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-heading-sm flex items-center gap-2">
                <Users className="h-5 w-5" />
                Doctor Assignments
              </CardTitle>
              <CardDescription>{filteredDoctors.length} doctors</CardDescription>
            </div>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search doctors..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 w-[300px]"
              />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[300px]">Doctor</TableHead>
                <TableHead>Facial Template</TableHead>
                <TableHead>Hair Template</TableHead>
                <TableHead>Targeted Skin Template</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredDoctors.map(doctor => (
                <TableRow key={doctor.id}>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <Avatar className="h-8 w-8">
                        <AvatarImage src={doctor.avatar_url || undefined} />
                        <AvatarFallback>
                          {doctor.full_name.split(' ').map(n => n[0]).join('').slice(0, 2)}
                        </AvatarFallback>
                      </Avatar>
                      <div>
                        <p className="font-medium text-label-md">{doctor.full_name}</p>
                        <p className="text-label-sm text-muted-foreground">
                          {doctor.doctor_profile?.clinic_name || doctor.email}
                        </p>
                      </div>
                    </div>
                  </TableCell>
                  {REPORT_TYPES.map(reportType => {
                    const typeTemplates = getTemplatesForType(reportType);
                    const currentAssignment = getAssignment(doctor.id, reportType);
                    const defaultTemplate = getDefaultTemplate(reportType);
                    
                    return (
                      <TableCell key={reportType}>
                        <Select
                          value={currentAssignment || '__default__'}
                          onValueChange={(templateId) => {
                            upsertAssignment.mutate({
                              doctorId: doctor.id,
                              reportType,
                              templateId: templateId === '__default__' ? null : templateId
                            });
                          }}
                        >
                          <SelectTrigger className="w-[180px]">
                            <SelectValue placeholder={
                              defaultTemplate 
                                ? `Default: ${defaultTemplate.template_name.slice(0, 15)}...`
                                : 'Select template...'
                            } />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="__default__">
                              <span className="text-muted-foreground">Use default</span>
                            </SelectItem>
                            {typeTemplates.map(t => (
                              <SelectItem key={t.id} value={t.id}>
                                <div className="flex items-center gap-2">
                                  <span>{t.template_name}</span>
                                  {t.is_default && <Badge variant="secondary" className="text-[10px]">Default</Badge>}
                                </div>
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </TableCell>
                    );
                  })}
                </TableRow>
              ))}
              {filteredDoctors.length === 0 && (
                <TableRow>
                  <TableCell colSpan={4} className="text-center py-8 text-muted-foreground">
                    No doctors found matching your search
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
