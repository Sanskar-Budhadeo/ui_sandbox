import React from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Check, Minus } from 'lucide-react';
import { 
  STAFF_ROLE_LABELS, 
  CLINIC_ADMIN_ROLE_LABELS, 
  ADMIN_ROLE_LABELS,
  type StaffRole, 
  type ClinicAdminRole, 
  type AdminRole 
} from '@/config/roleConfig';

// ============= Staff Portal Access Matrix =============
const STAFF_FEATURES = [
  { name: 'Dashboard', key: 'dashboard' },
  { name: 'Patient Registration', key: 'patient_reg' },
  { name: 'Appointments', key: 'appointments' },
  { name: 'Queue / Check-In', key: 'queue' },
  { name: 'Vitals & Clinical', key: 'vitals' },
  { name: 'Lab Orders & Results', key: 'lab' },
  { name: 'Pharmacy / Dispensing', key: 'pharmacy' },
  { name: 'Billing & Invoicing', key: 'billing' },
  { name: 'Equipment & Kiosks', key: 'equipment' },
  { name: 'Wallet Top-up', key: 'wallet' },
  { name: 'Daily Tasks', key: 'tasks' },
  { name: 'Staff Management', key: 'staff_mgmt' },
  { name: 'Broadcasts (SMS/WA/Email)', key: 'broadcasts' },
  { name: 'Procedure Reminders', key: 'reminders' },
  { name: 'Marketing Dashboard', key: 'marketing' },
  { name: 'Customer Support', key: 'support' },
  { name: 'Voice Calling', key: 'voice' },
];

const STAFF_ROLES_ORDER: StaffRole[] = [
  'billing_staff',
  'branch_admin',
  'counsellor',
  'customer_support',
  'lab_technician',
  'marketing',
  'nurse',
  'paramedic',
  'pharmacist',
  'front_desk',
  'technician',
  'therapist',
];

const staffAccessMatrix: Record<string, Partial<Record<StaffRole, boolean>>> = {
  dashboard:    { front_desk: true, nurse: true, therapist: true, paramedic: true, lab_technician: true, pharmacist: true, technician: true, billing_staff: true, marketing: true, customer_support: true, counsellor: true, branch_admin: true },
  patient_reg:  { front_desk: true, nurse: false, therapist: false, paramedic: false, lab_technician: false, pharmacist: false, technician: false, billing_staff: false, marketing: false, customer_support: false, counsellor: true, branch_admin: true },
  appointments: { front_desk: true, nurse: false, therapist: false, paramedic: false, lab_technician: false, pharmacist: false, technician: false, billing_staff: false, marketing: true, customer_support: true, counsellor: true, branch_admin: true },
  queue:        { front_desk: true, nurse: true, therapist: true, paramedic: false, lab_technician: false, pharmacist: false, technician: false, billing_staff: false, marketing: false, customer_support: false, counsellor: false, branch_admin: true },
  vitals:       { front_desk: false, nurse: true, therapist: true, paramedic: true, lab_technician: false, pharmacist: false, technician: false, billing_staff: false, marketing: false, customer_support: false, counsellor: false, branch_admin: true },
  lab:          { front_desk: false, nurse: true, therapist: false, paramedic: false, lab_technician: true, pharmacist: false, technician: true, billing_staff: false, marketing: false, customer_support: false, counsellor: false, branch_admin: true },
  pharmacy:     { front_desk: false, nurse: false, therapist: false, paramedic: false, lab_technician: false, pharmacist: true, technician: false, billing_staff: false, marketing: false, customer_support: false, counsellor: false, branch_admin: true },
  billing:      { front_desk: false, nurse: false, therapist: false, paramedic: false, lab_technician: false, pharmacist: false, technician: false, billing_staff: true, marketing: false, customer_support: false, counsellor: false, branch_admin: true },
  equipment:    { front_desk: false, nurse: false, therapist: false, paramedic: false, lab_technician: false, pharmacist: false, technician: true, billing_staff: false, marketing: false, customer_support: false, counsellor: false, branch_admin: true },
  wallet:       { front_desk: true, nurse: false, therapist: false, paramedic: false, lab_technician: false, pharmacist: false, technician: false, billing_staff: true, marketing: false, customer_support: false, counsellor: false, branch_admin: true },
  tasks:        { front_desk: true, nurse: true, therapist: true, paramedic: true, lab_technician: true, pharmacist: true, technician: true, billing_staff: true, marketing: true, customer_support: true, counsellor: true, branch_admin: true },
  staff_mgmt:   { front_desk: false, nurse: false, therapist: false, paramedic: false, lab_technician: false, pharmacist: false, technician: false, billing_staff: false, marketing: false, customer_support: false, counsellor: false, branch_admin: true },
  broadcasts:   { front_desk: false, nurse: false, therapist: false, paramedic: false, lab_technician: false, pharmacist: false, technician: false, billing_staff: false, marketing: true, customer_support: false, counsellor: false, branch_admin: true },
  reminders:    { front_desk: false, nurse: false, therapist: false, paramedic: false, lab_technician: false, pharmacist: false, technician: false, billing_staff: false, marketing: true, customer_support: true, counsellor: false, branch_admin: true },
  marketing:    { front_desk: false, nurse: false, therapist: false, paramedic: false, lab_technician: false, pharmacist: false, technician: false, billing_staff: false, marketing: true, customer_support: false, counsellor: false, branch_admin: true },
  support:      { front_desk: false, nurse: false, therapist: false, paramedic: false, lab_technician: false, pharmacist: false, technician: false, billing_staff: false, marketing: false, customer_support: true, counsellor: false, branch_admin: true },
  voice:        { front_desk: false, nurse: false, therapist: false, paramedic: false, lab_technician: false, pharmacist: false, technician: false, billing_staff: false, marketing: true, customer_support: true, counsellor: false, branch_admin: true },
};

// ============= Clinic Admin HR Access Matrix =============
const HR_FEATURES = [
  { name: 'View Staff Directory', key: 'view_staff' },
  { name: 'Add / Edit Staff', key: 'edit_staff' },
  { name: 'HR & Payroll (view)', key: 'view_payroll' },
  { name: 'Process Payroll', key: 'process_payroll' },
  { name: 'Manage Rosters', key: 'manage_rosters' },
  { name: 'Attendance Management', key: 'attendance' },
  { name: 'Task Assignment', key: 'tasks' },
  { name: 'Clinic Settings', key: 'settings' },
  { name: 'Audit Logs', key: 'audit' },
];

const ADMIN_ROLES_ORDER: ClinicAdminRole[] = ['owner', 'manager', 'staff_admin', 'finance_admin', 'operations_admin'];

const adminAccessMatrix: Record<string, Record<ClinicAdminRole, boolean>> = {
  view_staff:      { owner: true, manager: true, staff_admin: true, finance_admin: false, operations_admin: true },
  edit_staff:      { owner: true, manager: true, staff_admin: true, finance_admin: false, operations_admin: false },
  view_payroll:    { owner: true, manager: true, staff_admin: true, finance_admin: true, operations_admin: false },
  process_payroll: { owner: true, manager: true, staff_admin: false, finance_admin: true, operations_admin: false },
  manage_rosters:  { owner: true, manager: true, staff_admin: true, finance_admin: false, operations_admin: true },
  attendance:      { owner: true, manager: true, staff_admin: true, finance_admin: false, operations_admin: true },
  tasks:           { owner: true, manager: true, staff_admin: true, finance_admin: false, operations_admin: true },
  settings:        { owner: true, manager: true, staff_admin: false, finance_admin: false, operations_admin: false },
  audit:           { owner: true, manager: true, staff_admin: false, finance_admin: false, operations_admin: false },
};

// ============= Portal Overview =============
const PORTALS = [
  { name: 'Super Admin Portal', key: 'super_admin' },
  { name: 'Clinic Admin Portal', key: 'clinic_admin' },
  { name: 'Doctor Portal', key: 'doctor' },
  { name: 'Staff Portal', key: 'staff' },
  { name: 'Consumer App', key: 'consumer' },
  { name: 'Kiosk Mode', key: 'kiosk' },
];

const USER_TYPES = ['Super Admin', 'Clinic Admin', 'Doctor', 'Staff', 'Patient/User'];

const portalAccessMatrix: Record<string, boolean[]> = {
  super_admin:  [true,  false, false, false, false],
  clinic_admin: [false, true,  false, false, false],
  doctor:       [false, false, true,  false, false],
  staff:        [false, false, false, true,  false],
  consumer:     [false, false, false, false, true],
  kiosk:        [false, true,  true,  false, false],
};

// ============= Super Admin Roles Matrix =============
const SUPER_ADMIN_FEATURES = [
  { name: 'View Dashboard', key: 'dashboard' },
  { name: 'Deployment Dashboard', key: 'deployment' },
  { name: 'User Management', key: 'users' },
  { name: 'Admin User Management', key: 'admin_users' },
  { name: 'Staff & Doctors', key: 'staff_doctors' },
  { name: 'GP Approvals', key: 'gps' },
  { name: 'Clinic Management', key: 'clinics' },
  { name: 'Clinical Configuration', key: 'clinical_config' },
  { name: 'Procedure Categories', key: 'procedure_cats' },
  { name: 'Pharmacy & Inventory Masters', key: 'master_data' },
  { name: 'AI & Templates', key: 'ai_templates' },
  { name: 'Platform Control', key: 'platform_control' },
  { name: 'Analytics', key: 'analytics' },
  { name: 'System Settings', key: 'system_settings' },
  { name: 'Audit Logs', key: 'audit_logs' },
  { name: 'HR Overview', key: 'hr_overview' },
];

const SUPER_ADMIN_ROLES_ORDER: AdminRole[] = ['analyst', 'deployment_officer', 'admin', 'super_admin'];

const superAdminAccessMatrix: Record<string, Record<AdminRole, boolean>> = {
  dashboard:        { analyst: true,  deployment_officer: false, admin: true,  super_admin: true },
  deployment:       { analyst: false, deployment_officer: true,  admin: true,  super_admin: true },
  users:            { analyst: false, deployment_officer: true,  admin: true,  super_admin: true },
  admin_users:      { analyst: false, deployment_officer: false, admin: false, super_admin: true },
  staff_doctors:    { analyst: false, deployment_officer: true,  admin: true,  super_admin: true },
  gps:              { analyst: false, deployment_officer: true,  admin: false, super_admin: true },
  clinics:          { analyst: false, deployment_officer: true,  admin: true,  super_admin: true },
  clinical_config:  { analyst: false, deployment_officer: true,  admin: true,  super_admin: true },
  procedure_cats:   { analyst: false, deployment_officer: true,  admin: false, super_admin: true },
  master_data:      { analyst: false, deployment_officer: true,  admin: true,  super_admin: true },
  ai_templates:     { analyst: true,  deployment_officer: false, admin: true,  super_admin: true },
  platform_control: { analyst: false, deployment_officer: false, admin: false, super_admin: true },
  analytics:        { analyst: true,  deployment_officer: false, admin: true,  super_admin: true },
  system_settings:  { analyst: false, deployment_officer: false, admin: true,  super_admin: true },
  audit_logs:       { analyst: false, deployment_officer: false, admin: true,  super_admin: true },
  hr_overview:      { analyst: false, deployment_officer: true,  admin: true,  super_admin: true },
};

const AccessCell = ({ hasAccess }: { hasAccess: boolean }) => (
  <TableCell className="text-center">
    {hasAccess ? (
      <Check className="h-4 w-4 text-emerald-600 mx-auto" />
    ) : (
      <Minus className="h-4 w-4 text-muted-foreground/40 mx-auto" />
    )}
  </TableCell>
);

export interface RoleAccessGuideProps {
  scope?: 'all' | 'clinic-only';
}

export function RoleAccessGuide({ scope = 'all' }: RoleAccessGuideProps) {
  const showSuperAdmin = scope === 'all';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="sr-only">Platform Role Access Guide</h1>
        <p className="text-muted-foreground mt-1">
          Comprehensive access matrix across {showSuperAdmin ? 'all portals and role types' : 'clinic staff and administrative roles'}
        </p>
      </div>

      <Tabs defaultValue="staff" className="w-full">
        <TabsList className={`grid w-full h-auto ${showSuperAdmin ? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4' : 'grid-cols-2 sm:grid-cols-3'}`}>
          <TabsTrigger value="staff">Staff Roles</TabsTrigger>
          <TabsTrigger value="clinic_admin">Clinic Admin</TabsTrigger>
          <TabsTrigger value="portals">Portal Overview</TabsTrigger>
          {showSuperAdmin && <TabsTrigger value="super_admin">Super Admin</TabsTrigger>}
        </TabsList>

        {/* Staff Roles Tab */}
        <TabsContent value="staff">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Staff Portal Access Matrix</CardTitle>
              <CardDescription>Feature access for each staff role. All roles share Dashboard and Daily Tasks.</CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="sticky left-0 bg-card z-10 min-w-[180px]">Feature</TableHead>
                      {STAFF_ROLES_ORDER.map(role => (
                        <TableHead key={role} className="text-center min-w-[100px]">
                          <span className="text-xs">{STAFF_ROLE_LABELS[role]}</span>
                        </TableHead>
                      ))}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {STAFF_FEATURES.map(feature => (
                      <TableRow key={feature.key}>
                        <TableCell className="font-medium sticky left-0 bg-card z-10">{feature.name}</TableCell>
                        {STAFF_ROLES_ORDER.map(role => (
                          <AccessCell key={role} hasAccess={staffAccessMatrix[feature.key]?.[role] ?? false} />
                        ))}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Clinic Admin Tab */}
        <TabsContent value="clinic_admin">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Clinic Admin HR Access Matrix</CardTitle>
              <CardDescription>HR feature access for each clinic admin role.</CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="sticky left-0 bg-card z-10 min-w-[200px]">HR Feature</TableHead>
                      {ADMIN_ROLES_ORDER.map(role => (
                        <TableHead key={role} className="text-center min-w-[120px]">
                          <span className="text-xs">{CLINIC_ADMIN_ROLE_LABELS[role]}</span>
                        </TableHead>
                      ))}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {HR_FEATURES.map(feature => (
                      <TableRow key={feature.key}>
                        <TableCell className="font-medium sticky left-0 bg-card z-10">{feature.name}</TableCell>
                        {ADMIN_ROLES_ORDER.map(role => (
                          <AccessCell key={role} hasAccess={adminAccessMatrix[feature.key]?.[role] ?? false} />
                        ))}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Portal Overview Tab */}
        <TabsContent value="portals">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Portal Overview</CardTitle>
              <CardDescription>Which portals each user type can access.</CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="sticky left-0 bg-card z-10 min-w-[200px]">Portal</TableHead>
                      {USER_TYPES.map(type => (
                        <TableHead key={type} className="text-center min-w-[120px]">
                          <span className="text-xs">{type}</span>
                        </TableHead>
                      ))}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {PORTALS.map(portal => (
                      <TableRow key={portal.key}>
                        <TableCell className="font-medium sticky left-0 bg-card z-10">{portal.name}</TableCell>
                        {portalAccessMatrix[portal.key]?.map((has, i) => (
                          <AccessCell key={i} hasAccess={has} />
                        ))}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Super Admin Tab */}
        {showSuperAdmin && (
          <TabsContent value="super_admin">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Super Admin Role Access Matrix</CardTitle>
                <CardDescription>Feature access for each super admin role level.</CardDescription>
              </CardHeader>
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="sticky left-0 bg-card z-10 min-w-[200px]">Feature</TableHead>
                        {SUPER_ADMIN_ROLES_ORDER.map(role => (
                          <TableHead key={role} className="text-center min-w-[120px]">
                            <span className="text-xs">{ADMIN_ROLE_LABELS[role]}</span>
                          </TableHead>
                        ))}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {SUPER_ADMIN_FEATURES.map(feature => (
                        <TableRow key={feature.key}>
                          <TableCell className="font-medium sticky left-0 bg-card z-10">{feature.name}</TableCell>
                          {SUPER_ADMIN_ROLES_ORDER.map(role => (
                            <AccessCell key={role} hasAccess={superAdminAccessMatrix[feature.key]?.[role] ?? false} />
                          ))}
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        )}
      </Tabs>

      {/* Legend */}
      <div className="flex items-center gap-6 text-sm text-muted-foreground">
        <div className="flex items-center gap-2">
          <Check className="h-4 w-4 text-emerald-600" /> Has Access
        </div>
        <div className="flex items-center gap-2">
          <Minus className="h-4 w-4 text-muted-foreground/40" /> No Access
        </div>
      </div>
    </div>
  );
}

export default RoleAccessGuide;
