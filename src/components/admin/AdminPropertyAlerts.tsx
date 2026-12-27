import { useCallback, useEffect, useMemo, useState } from 'react';
import { Bell, Loader2, RefreshCw, Search } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { supabase } from '@/integrations/supabase/client';

type PropertyAlert = {
  id: string;
  user_id: string;
  requirement: string;
  location: string;
  min_budget: number | null;
  max_budget: number | null;
  property_type: string | null;
  bhk_type: string | null;
  start_date: string | null;
  end_date: string | null;
  is_active: boolean;
  matches_found: number;
  created_at: string;
};

const formatDate = (value: string | null) =>
  value
    ? new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
    : null;

const formatBudget = (value: number | null) =>
  value === null ? null : `₹${value.toLocaleString('en-IN')}`;

const AdminPropertyAlerts = () => {
  const [alerts, setAlerts] = useState<PropertyAlert[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  const fetchAlerts = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const { data, error } = await supabase
        .from('property_alerts')
        .select('id, user_id, requirement, location, min_budget, max_budget, property_type, bhk_type, start_date, end_date, is_active, matches_found, created_at')
        .order('created_at', { ascending: false });
      if (error) throw error;
      setAlerts(data || []);
    } catch (error) {
      console.error('Failed to load property alerts in admin:', error);
      setLoadError(error instanceof Error ? error.message : 'Could not load property alerts.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchAlerts();
  }, [fetchAlerts]);

  const filteredAlerts = useMemo(() => {
    const needle = search.trim().toLowerCase();
    if (!needle) return alerts;
    return alerts.filter((alert) => [
      alert.requirement,
      alert.location,
      alert.user_id,
      alert.property_type || '',
      alert.bhk_type || '',
    ].some((value) => value.toLowerCase().includes(needle)));
  }, [alerts, search]);

  const activeCount = alerts.filter((alert) => alert.is_active).length;

  return (
    <Card className="mt-6">
      <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Bell className="h-5 w-5" /> Property alerts
          </CardTitle>
          <p className="mt-1 text-sm text-muted-foreground">
            User-created search alerts and their requirements.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="secondary">{alerts.length} total</Badge>
          <Badge variant="outline">{activeCount} active</Badge>
          <Button variant="outline" size="sm" onClick={() => void fetchAlerts()} disabled={isLoading}>
            {isLoading
              ? <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              : <RefreshCw className="mr-2 h-4 w-4" />}
            Refresh
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="relative w-full sm:max-w-sm">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search requirement, location, or user ID..."
            aria-label="Search property alerts"
            className="pl-9"
          />
        </div>
        {loadError ? (
          <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm">
            <span className="text-destructive">{loadError}</span>
            <Button variant="outline" size="sm" onClick={() => void fetchAlerts()}>Retry</Button>
          </div>
        ) : isLoading ? (
          <div className="flex justify-center py-10"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
        ) : filteredAlerts.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted-foreground">
            {search ? 'No alerts match your search.' : 'No property alerts have been created yet.'}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Requirement</TableHead>
                  <TableHead>Location / type</TableHead>
                  <TableHead>Budget</TableHead>
                  <TableHead>User ID</TableHead>
                  <TableHead>Status / matches</TableHead>
                  <TableHead>Dates</TableHead>
                  <TableHead>Created</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredAlerts.map((alert) => {
                  const minBudget = formatBudget(alert.min_budget);
                  const maxBudget = formatBudget(alert.max_budget);
                  return (
                    <TableRow key={alert.id} className="align-top">
                      <TableCell className="max-w-56 whitespace-normal font-medium">{alert.requirement}</TableCell>
                      <TableCell className="max-w-48 whitespace-normal">
                        <p>{alert.location}</p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {[alert.property_type, alert.bhk_type].filter(Boolean).join(' · ') || 'Any type'}
                        </p>
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        {minBudget || maxBudget
                          ? `${minBudget || 'No min'} – ${maxBudget || 'No max'}`
                          : 'Any budget'}
                      </TableCell>
                      <TableCell className="font-mono text-xs">{alert.user_id.slice(0, 8)}…</TableCell>
                      <TableCell>
                        <Badge variant={alert.is_active ? 'default' : 'secondary'}>
                          {alert.is_active ? 'Active' : 'Paused'}
                        </Badge>
                        <p className="mt-1 text-xs text-muted-foreground">{alert.matches_found} matches</p>
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                        {formatDate(alert.start_date) || formatDate(alert.end_date)
                          ? `${formatDate(alert.start_date) || 'Any'} – ${formatDate(alert.end_date) || 'Any'}`
                          : 'Any dates'}
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                        {formatDate(alert.created_at)}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default AdminPropertyAlerts;
