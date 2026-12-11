import React from 'react';
import { DateRangePicker } from '@/components/history/DateRangePicker';
import { DateRange } from 'react-day-picker';
import { HeaderSearchInput, HeaderActionsContainer } from './layout/header';

interface ReportsHeaderActionsProps {
  searchTerm: string;
  onSearchChange: (value: string) => void;
  dateRange: DateRange | undefined;
  onDateChange: (date: DateRange | undefined) => void;
}

export const ReportsHeaderActions: React.FC<ReportsHeaderActionsProps> = ({
  searchTerm,
  onSearchChange,
  dateRange,
  onDateChange,
}) => {
  return (
    <HeaderActionsContainer className="w-full md:min-w-[600px]">
      <HeaderSearchInput
        value={searchTerm}
        onChange={onSearchChange}
        placeholder="Search by patient name, email, or analysis type..."
        className="flex-1"
      />
      <div className="w-[280px]">
        <DateRangePicker
          date={dateRange}
          setDate={onDateChange}
          buttonClassName="bg-slate-900 text-white border-slate-900 hover:bg-slate-800 hover:text-white hover:shadow-md hover:-translate-y-[1px] active:translate-y-0 transition-all duration-150 [&_svg]:text-slate-300"
        />
      </div>
    </HeaderActionsContainer>
  );
};
