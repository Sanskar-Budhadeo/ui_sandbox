import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Monitor, Search, ExternalLink, Loader2, Building2, GitBranch, RefreshCw } from 'lucide-react';
import { format } from 'date-fns';

export default function AdminKiosks() {
  const [search, setSearch] = useState('');

  const { data: kiosks = [], isLoading, refetch, isFetching } = useQuery({
    queryKey: ['admin-all-kiosks'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('kiosk_devices')
        .select(`
          *,
          clinic:clinics(clinic_name, clinic_code),
          branch:clinic_branches(branch_name)
        `)
        .order('created_at', { ascending: false });

      if (error) throw error;
      return (data || []) as any[];
    },
  });

  const filtered = kiosks.filter((k) => {
    const q = search.toLowerCase();
    return (
      k.device_name?.toLowerCase().includes(q) ||
      k.device_code?.toLowerCase().includes(q) ||
      k.clinic?.clinic_name?.toLowerCase().includes(q) ||
      k.branch?.branch_name?.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Kiosk Management</h1>
          <p className="text-sm text-muted-foreground">
            View, monitor, and launch patient self check-in kiosks across all clinics
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isFetching}>
            <RefreshCw className={`h-4 w-4 mr-1.5 ${isFetching ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          <Button asChild size="sm">
            <a href="/kiosk" target="_blank" rel="noopener noreferrer">
              <ExternalLink className="h-4 w-4 mr-1.5" /> Launch Kiosk Portal
            </a>
          </Button>
        </div>
      </div>

      <div className="flex items-center gap-2 max-w-sm">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by device, code, or clinic..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-semibold flex items-center gap-2">
            <Monitor className="h-4 w-4 text-primary" />
            Registered Kiosks ({filtered.length})
          </CardTitle>
          <CardDescription>
            All kiosk hardware and tablets configured for clinics
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <Monitor className="h-10 w-10 mx-auto mb-2 opacity-30" />
              <p className="font-medium">No kiosk devices found</p>
              <p className="text-xs">Kiosks registered in the clinic onboarding wizard will show here.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Device Name</TableHead>
                    <TableHead>Device Code</TableHead>
                    <TableHead>Clinic</TableHead>
                    <TableHead>Branch</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Last Active</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((kiosk) => (
                    <TableRow key={kiosk.id}>
                      <TableCell className="font-medium">
                        <div className="flex items-center gap-2">
                          <Monitor className="h-4 w-4 text-muted-foreground" />
                          <span>{kiosk.device_name}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="font-mono text-xs">
                          {kiosk.device_code}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1.5 text-sm">
                          <Building2 className="h-3.5 w-3.5 text-muted-foreground" />
                          <span>{kiosk.clinic?.clinic_name || '—'}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
                          <GitBranch className="h-3.5 w-3.5" />
                          <span>{kiosk.branch?.branch_name || 'Main Branch'}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={kiosk.status === 'active' ? 'default' : 'secondary'}
                          className="text-[10px] capitalize"
                        >
                          {kiosk.status || 'inactive'}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {kiosk.last_login ? format(new Date(kiosk.last_login), 'PPp') : 'Never'}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button asChild variant="ghost" size="sm" className="h-7 px-2 text-xs">
                          <a href="/kiosk" target="_blank" rel="noopener noreferrer">
                            Open
                            <ExternalLink className="h-3 w-3 ml-1" />
                          </a>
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
    </div>
  );
}
