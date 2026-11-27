import { useState, useEffect } from 'react';
import { Loader2, RefreshCw, TrendingUp, Users, Home, MessageSquare, Crown, MapPin } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { supabase } from '@/integrations/supabase/client';
import { BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from 'recharts';

const COLORS = ['hsl(var(--primary))', '#10b981', '#f59e0b', '#ef4444', '#6366f1', '#ec4899'];

const AdminAnalytics = () => {
  const [loading, setLoading] = useState(true);
  const [userGrowth, setUserGrowth] = useState<any[]>([]);
  const [listingGrowth, setListingGrowth] = useState<any[]>([]);
  const [propertyTypes, setPropertyTypes] = useState<any[]>([]);
  const [topLocations, setTopLocations] = useState<any[]>([]);
  const [revenueData, setRevenueData] = useState<any[]>([]);

  const fetchAnalytics = async () => {
    setLoading(true);
    try {
      const [profilesRes, propertiesRes, ordersRes] = await Promise.all([
        supabase.from('profiles').select('created_at'),
        supabase.from('properties').select('created_at, property_type, city, area'),
        supabase.from('premium_orders').select('created_at, amount, status').eq('status', 'paid'),
      ]);

      // User growth by month
      const usersByMonth = groupByMonth(profilesRes.data || [], 'created_at');
      setUserGrowth(usersByMonth);

      // Listing growth by month
      const listingsByMonth = groupByMonth(propertiesRes.data || [], 'created_at');
      setListingGrowth(listingsByMonth);

      // Property types pie
      const typeCounts: Record<string, number> = {};
      (propertiesRes.data || []).forEach(p => {
        const t = p.property_type || 'Other';
        typeCounts[t] = (typeCounts[t] || 0) + 1;
      });
      setPropertyTypes(Object.entries(typeCounts).map(([name, value]) => ({ name, value })));

      // Top locations bar
      const locCounts: Record<string, number> = {};
      (propertiesRes.data || []).forEach(p => {
        const loc = `${p.area}, ${p.city}`;
        locCounts[loc] = (locCounts[loc] || 0) + 1;
      });
      const sorted = Object.entries(locCounts).sort((a, b) => b[1] - a[1]).slice(0, 8);
      setTopLocations(sorted.map(([name, count]) => ({ name: name.length > 20 ? name.slice(0, 20) + '...' : name, count })));

      // Revenue by month
      const revByMonth: Record<string, number> = {};
      (ordersRes.data || []).forEach(o => {
        const d = new Date(o.created_at);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        revByMonth[key] = (revByMonth[key] || 0) + Number(o.amount);
      });
      const revKeys = Object.keys(revByMonth).sort();
      setRevenueData(revKeys.map(k => ({ month: k, revenue: revByMonth[k] })));

    } catch (err) {
      console.error('Analytics error:', err);
    }
    setLoading(false);
  };

  useEffect(() => { fetchAnalytics(); }, []);

  const groupByMonth = (items: any[], dateField: string) => {
    const counts: Record<string, number> = {};
    items.forEach(item => {
      const d = new Date(item[dateField]);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      counts[key] = (counts[key] || 0) + 1;
    });
    const keys = Object.keys(counts).sort();
    let cumulative = 0;
    return keys.map(k => {
      cumulative += counts[k];
      return { month: k, count: counts[k], total: cumulative };
    });
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        <Button variant="outline" size="sm" onClick={fetchAnalytics} disabled={loading}>
          <RefreshCw className={`w-4 h-4 mr-2 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </Button>
      </div>

      {/* User Growth */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base"><Users className="w-5 h-5" /> User Growth</CardTitle>
        </CardHeader>
        <CardContent>
          {userGrowth.length === 0 ? (
            <p className="text-center text-muted-foreground py-4">No data</p>
          ) : (
            <ResponsiveContainer width="100%" height={250}>
              <LineChart data={userGrowth}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                <XAxis dataKey="month" className="text-xs" tick={{ fontSize: 11 }} />
                <YAxis className="text-xs" tick={{ fontSize: 11 }} />
                <Tooltip />
                <Line type="monotone" dataKey="total" stroke="hsl(var(--primary))" strokeWidth={2} name="Total Users" />
                <Line type="monotone" dataKey="count" stroke="#10b981" strokeWidth={2} name="New Users" />
              </LineChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Listing Growth */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base"><Home className="w-5 h-5" /> Listing Growth</CardTitle>
          </CardHeader>
          <CardContent>
            {listingGrowth.length === 0 ? (
              <p className="text-center text-muted-foreground py-4">No data</p>
            ) : (
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={listingGrowth}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                  <XAxis dataKey="month" tick={{ fontSize: 10 }} />
                  <YAxis tick={{ fontSize: 10 }} />
                  <Tooltip />
                  <Bar dataKey="count" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} name="New Listings" />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* Property Types Pie */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base"><TrendingUp className="w-5 h-5" /> Property Types</CardTitle>
          </CardHeader>
          <CardContent>
            {propertyTypes.length === 0 ? (
              <p className="text-center text-muted-foreground py-4">No data</p>
            ) : (
              <ResponsiveContainer width="100%" height={220}>
                <PieChart>
                  <Pie data={propertyTypes} cx="50%" cy="50%" outerRadius={80} dataKey="value" label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}>
                    {propertyTypes.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Top Locations */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base"><MapPin className="w-5 h-5" /> Top Locations</CardTitle>
          </CardHeader>
          <CardContent>
            {topLocations.length === 0 ? (
              <p className="text-center text-muted-foreground py-4">No data</p>
            ) : (
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={topLocations} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                  <XAxis type="number" tick={{ fontSize: 10 }} />
                  <YAxis dataKey="name" type="category" tick={{ fontSize: 10 }} width={120} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#6366f1" radius={[0, 4, 4, 0]} name="Listings" />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* Revenue */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base"><Crown className="w-5 h-5" /> Revenue (₹)</CardTitle>
          </CardHeader>
          <CardContent>
            {revenueData.length === 0 ? (
              <p className="text-center text-muted-foreground py-4">No revenue data yet</p>
            ) : (
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={revenueData}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                  <XAxis dataKey="month" tick={{ fontSize: 10 }} />
                  <YAxis tick={{ fontSize: 10 }} />
                  <Tooltip formatter={(v: number) => `₹${v.toLocaleString('en-IN')}`} />
                  <Bar dataKey="revenue" fill="#10b981" radius={[4, 4, 0, 0]} name="Revenue" />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default AdminAnalytics;
