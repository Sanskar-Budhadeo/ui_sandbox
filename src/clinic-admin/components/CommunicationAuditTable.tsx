import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { DataPagination } from '@/components/ui/data-pagination';
import { ExportDataButton } from '@/shared/components/tables';
import { MessageCircle, MessageSquare, Mail, Mic, Filter, X } from 'lucide-react';
import { format } from 'date-fns';
import { useCommunicationLogs, type LogFilters } from '../hooks/useCommunicationLogs';

interface CommunicationAuditTableProps {
  clinicId: string;
}

const channelIcons: Record<string, React.ElementType> = {
  whatsapp: MessageCircle,
  sms: MessageSquare,
  email: Mail,
  voice: Mic,
};

const statusColors: Record<string, string> = {
  sent: 'bg-scoring-good/10 text-scoring-good border-scoring-good/20',
  delivered: 'bg-scoring-excellent/10 text-scoring-excellent border-scoring-excellent/20',
  failed: 'bg-scoring-poor/10 text-scoring-poor border-scoring-poor/20',
  pending: 'bg-scoring-average/10 text-scoring-average border-scoring-average/20',
  queued: 'bg-muted text-muted-foreground',
};

const maskPhone = (phone: string | null): string => {
  if (!phone) return '—';
  if (phone.length <= 6) return phone;
  return phone.slice(0, phone.length - 4).replace(/\d/g, '*') + phone.slice(-4);
};

export const CommunicationAuditTable = ({ clinicId }: CommunicationAuditTableProps) => {
  const { logs, total, page, pageSize, setPage, setPageSize, filters, setFilters, isLoading } = useCommunicationLogs(clinicId);
  const [showFilters, setShowFilters] = useState(false);

  const hasActiveFilters = Object.values(filters).some(Boolean);

  const clearFilters = () => setFilters({});

  const updateFilter = (key: keyof LogFilters, value: string) => {
    setFilters(prev => ({ ...prev, [key]: value || undefined }));
    setPage(1);
  };

  const exportColumns = [
    { key: 'sent_at' as const, label: 'Date/Time' },
    { key: 'channel' as const, label: 'Channel' },
    { key: 'recipient_name' as const, label: 'Recipient' },
    { key: 'recipient_phone' as const, label: 'Phone' },
    { key: 'message_type' as const, label: 'Type' },
    { key: 'status' as const, label: 'Status' },
    { key: 'template_name' as const, label: 'Template' },
    { key: 'error_message' as const, label: 'Error' },
  ];

  return (
    <Card className="card-minimal">
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="text-lg">Communication Audit Log</CardTitle>
        <div className="flex items-center gap-2">
          <ExportDataButton
            data={logs}
            filename={`communication-logs-${format(new Date(), 'yyyy-MM-dd')}`}
            columns={exportColumns}
            size="sm"
          />
          <Button
            variant={showFilters ? 'secondary' : 'outline'}
            size="sm"
            onClick={() => setShowFilters(!showFilters)}
          >
            <Filter className="h-4 w-4 mr-1" />
            Filters
            {hasActiveFilters && (
              <Badge className="ml-1 h-5 w-5 p-0 flex items-center justify-center text-[10px]">
                !
              </Badge>
            )}
          </Button>
        </div>
      </CardHeader>

      {showFilters && (
        <CardContent className="pt-0 pb-4">
          <div className="flex flex-wrap items-end gap-3 p-3 rounded-lg border bg-muted/30">
            <div className="space-y-1">
              <label className="text-xs font-medium">Channel</label>
              <Select value={filters.channel || ''} onValueChange={v => updateFilter('channel', v)}>
                <SelectTrigger className="w-[130px] h-8"><SelectValue placeholder="All" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="whatsapp">WhatsApp</SelectItem>
                  <SelectItem value="sms">SMS</SelectItem>
                  <SelectItem value="email">Email</SelectItem>
                  <SelectItem value="voice">Voice</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium">Status</label>
              <Select value={filters.status || ''} onValueChange={v => updateFilter('status', v)}>
                <SelectTrigger className="w-[130px] h-8"><SelectValue placeholder="All" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="sent">Sent</SelectItem>
                  <SelectItem value="delivered">Delivered</SelectItem>
                  <SelectItem value="failed">Failed</SelectItem>
                  <SelectItem value="pending">Pending</SelectItem>
                  <SelectItem value="queued">Queued</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium">Type</label>
              <Select value={filters.messageType || ''} onValueChange={v => updateFilter('messageType', v)}>
                <SelectTrigger className="w-[130px] h-8"><SelectValue placeholder="All" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="broadcast">Broadcast</SelectItem>
                  <SelectItem value="reminder">Reminder</SelectItem>
                  <SelectItem value="prescription">Prescription</SelectItem>
                  <SelectItem value="invoice">Invoice</SelectItem>
                  <SelectItem value="report">Report</SelectItem>
                  <SelectItem value="otp">OTP</SelectItem>
                  <SelectItem value="manual">Manual</SelectItem>
                  <SelectItem value="recall">Recall</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium">From</label>
              <Input type="date" className="w-[150px] h-8" value={filters.dateFrom || ''} onChange={e => updateFilter('dateFrom', e.target.value)} />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium">To</label>
              <Input type="date" className="w-[150px] h-8" value={filters.dateTo || ''} onChange={e => updateFilter('dateTo', e.target.value)} />
            </div>
            {hasActiveFilters && (
              <Button variant="ghost" size="sm" onClick={clearFilters} className="h-8">
                <X className="h-3 w-3 mr-1" /> Clear
              </Button>
            )}
          </div>
        </CardContent>
      )}

      <CardContent className="pt-0">
        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date/Time</TableHead>
                <TableHead>Channel</TableHead>
                <TableHead>Recipient</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Template</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">Loading...</TableCell>
                </TableRow>
              ) : logs.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                    No communication logs found. Logs will appear here as messages are sent.
                  </TableCell>
                </TableRow>
              ) : (
                logs.map(log => {
                  const ChannelIcon = channelIcons[log.channel] || MessageSquare;
                  return (
                    <TableRow key={log.id}>
                      <TableCell className="text-xs whitespace-nowrap">
                        {format(new Date(log.sent_at), 'dd MMM yyyy, HH:mm')}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1.5">
                          <ChannelIcon className="h-4 w-4 text-muted-foreground" />
                          <span className="capitalize text-sm">{log.channel}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div>
                          <p className="text-sm font-medium">{log.recipient_name || '—'}</p>
                          <p className="text-xs text-muted-foreground">{maskPhone(log.recipient_phone)}</p>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="capitalize text-xs">{log.message_type}</Badge>
                      </TableCell>
                      <TableCell>
                        <Badge className={`capitalize text-xs ${statusColors[log.status] || ''}`}>
                          {log.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">{log.template_name || '—'}</TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>

        {total > 0 && (
          <DataPagination
            currentPage={page}
            totalItems={total}
            pageSize={pageSize}
            onPageChange={setPage}
            onPageSizeChange={(size) => { setPageSize(size); setPage(1); }}
          />
        )}
      </CardContent>
    </Card>
  );
};
