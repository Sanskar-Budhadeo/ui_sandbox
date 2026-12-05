import React, { useState } from 'react';
import { AddPatientDialog } from '@/components/doctor/AddPatientDialog';
import BulkImportPatientsDialog from '@/components/doctor/BulkImportPatientsDialog';
import { DateRangePicker } from '@/components/history/DateRangePicker';
import { DateRange } from 'react-day-picker';
import { Button } from '@/components/ui/button';
import { Upload } from 'lucide-react';
import {
  HeaderSearchInput,
  HeaderStatusFilter,
  HeaderActionsContainer,
} from './layout/header';

const PATIENT_STATUS_OPTIONS = [
  { value: 'all', label: 'All Patients' },
  { value: 'active', label: 'Active' },
  { value: 'setup', label: 'Needs Setup' },
];

interface PatientsHeaderActionsProps {
  searchTerm: string;
  setSearchTerm: (term: string) => void;
  statusFilter: string;
  setStatusFilter: (filter: string) => void;
  dateRange: DateRange | undefined;
  setDateRange: (range: DateRange | undefined) => void;
  doctorId: string;
  onPatientAdded: () => void;
}

export const PatientsHeaderActions: React.FC<PatientsHeaderActionsProps> = ({
  searchTerm,
  setSearchTerm,
  statusFilter,
  setStatusFilter,
  dateRange,
  setDateRange,
  doctorId,
  onPatientAdded,
}) => {
  const [importOpen, setImportOpen] = useState(false);

  return (
    <HeaderActionsContainer>
      <HeaderSearchInput
        value={searchTerm}
        onChange={setSearchTerm}
        placeholder="Search by name or email..."
        className="w-64"
      />

      <HeaderStatusFilter
        value={statusFilter}
        onChange={setStatusFilter}
        options={PATIENT_STATUS_OPTIONS}
        placeholder="Filter"
      />

      <DateRangePicker date={dateRange} setDate={setDateRange} className="h-9" />

      <Button variant="outline" size="sm" className="gap-1.5" onClick={() => setImportOpen(true)}>
        <Upload className="w-4 h-4" /> Import
      </Button>

      <AddPatientDialog doctorId={doctorId} onPatientAdded={onPatientAdded} />


      <BulkImportPatientsDialog
        open={importOpen}
        onOpenChange={setImportOpen}
        doctorId={doctorId}
        onCompleted={onPatientAdded}
      />
    </HeaderActionsContainer>
  );
};
