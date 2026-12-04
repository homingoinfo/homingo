import { useState, useEffect } from 'react';
import { Loader2, RefreshCw, CreditCard, IndianRupee, CheckCircle, XCircle, Clock, TrendingUp } from 'lucide-react';
import ExportDropdown from '@/components/admin/ExportDropdown';
import { adminExportConfigs } from '@/lib/adminExportConfig';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { supabase } from '@/integrations/supabase/client';

type PremiumOrder = {
  id: string;
  user_id: string;
  plan_id: string;
  amount: number;
  currency: string;
  status: string;
  provider: string;
  provider_order_id: string;
  provider_payment_id: string | null;
  duration_days: number;
  paid_at: string | null;
  expires_at: string | null;
  created_at: string;
};

const AdminPayments = () => {
  const [orders, setOrders] = useState<PremiumOrder[]>([]);
  const [loading, setLoading] = useState(false);
  const [statusFilter, setStatusFilter] = useState('all');

  const fetchOrders = async () => {
    setLoading(true);
    try {
      const { data } = await supabase
        .from('premium_orders')
        .select('*')
        .order('created_at', { ascending: false });
      setOrders(data || []);
    } catch (err) {
      console.error('Orders error:', err);
    }
    setLoading(false);
  };

  useEffect(() => { fetchOrders(); }, []);

  const filtered = orders.filter(o => statusFilter === 'all' || o.status === statusFilter);

  const totalRevenue = orders.filter(o => o.status === 'paid').reduce((sum, o) => sum + Number(o.amount), 0);
  const totalPaid = orders.filter(o => o.status === 'paid').length;
  const totalPending = orders.filter(o => o.status === 'created').length;

  const formatDate = (d: string) => new Date(d).toLocaleString('en-IN', {
    day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
  });

  const statusBadge = (status: string) => {
    switch (status) {
      case 'paid': return <Badge className="bg-green-500/10 text-green-600 border-green-200"><CheckCircle className="w-3 h-3 mr-1" />Paid</Badge>;
      case 'created': return <Badge variant="secondary"><Clock className="w-3 h-3 mr-1" />Pending</Badge>;
      default: return <Badge variant="destructive"><XCircle className="w-3 h-3 mr-1" />{status}</Badge>;
    }
  };

  const StatCard = ({ icon: Icon, label, value, color = 'text-primary', bg = 'bg-primary/10' }: any) => (
    <Card>
      <CardContent className="pt-6">
        <div className="flex items-center gap-4">
          <div className={`w-12 h-12 rounded-full ${bg} flex items-center justify-center`}>
            <Icon className={`w-6 h-6 ${color}`} />
          </div>
          <div>
            <p className="text-2xl font-bold">{value}</p>
            <p className="text-sm text-muted-foreground">{label}</p>
          </div>
        </div>
      </CardContent>
    </Card>
  );

  return (
    <div className="space-y-6">
      <div className="flex justify-end gap-2">
        <ExportDropdown data={filtered} filename="payments" columns={adminExportConfigs.payments} title="Payment Orders" />
        <Button variant="outline" size="sm" onClick={fetchOrders} disabled={loading}>
          <RefreshCw className={`w-4 h-4 mr-2 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </Button>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard icon={IndianRupee} label="Total Revenue" value={`₹${totalRevenue.toLocaleString('en-IN')}`} color="text-green-500" bg="bg-green-500/10" />
        <StatCard icon={CreditCard} label="Total Orders" value={orders.length} />
        <StatCard icon={CheckCircle} label="Paid" value={totalPaid} color="text-green-500" bg="bg-green-500/10" />
        <StatCard icon={Clock} label="Pending" value={totalPending} color="text-amber-500" bg="bg-amber-500/10" />
      </div>

      <div className="flex gap-2">
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-36">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            <SelectItem value="paid">Paid</SelectItem>
            <SelectItem value="created">Pending</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CreditCard className="w-5 h-5" /> Payment Orders ({filtered.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-8 h-8 animate-spin text-primary" />
            </div>
          ) : filtered.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">No orders found</p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Order ID</TableHead>
                    <TableHead>Plan</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Duration</TableHead>
                    <TableHead>Paid At</TableHead>
                    <TableHead>Expires</TableHead>
                    <TableHead>Created</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map(o => (
                    <TableRow key={o.id}>
                      <TableCell className="text-xs font-mono">{o.provider_order_id.slice(0, 16)}...</TableCell>
                      <TableCell>
                        <Badge variant="outline" className="uppercase text-xs">{o.plan_id}</Badge>
                      </TableCell>
                      <TableCell className="font-semibold">₹{Number(o.amount).toLocaleString('en-IN')}</TableCell>
                      <TableCell>{statusBadge(o.status)}</TableCell>
                      <TableCell>{o.duration_days}d</TableCell>
                      <TableCell className="text-xs text-muted-foreground">{o.paid_at ? formatDate(o.paid_at) : '-'}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">{o.expires_at ? formatDate(o.expires_at) : '-'}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">{formatDate(o.created_at)}</TableCell>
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
};

export default AdminPayments;
