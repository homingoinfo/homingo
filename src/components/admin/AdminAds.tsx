import { useState, useEffect } from 'react';
import { Loader2, RefreshCw, Megaphone, Plus, Trash2, Eye, EyeOff, ExternalLink, Image } from 'lucide-react';
import ExportDropdown from '@/components/admin/ExportDropdown';
import { adminExportConfigs } from '@/lib/adminExportConfig';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

type SiteAd = {
  id: string;
  title: string;
  description: string | null;
  image_url: string | null;
  link_url: string | null;
  placement: string;
  priority: number;
  is_active: boolean;
  start_date: string | null;
  end_date: string | null;
  created_at: string;
};

const AdminAds = () => {
  const { toast } = useToast();
  const [ads, setAds] = useState<SiteAd[]>([]);
  const [loading, setLoading] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  // Form
  const [form, setForm] = useState({
    title: '', description: '', image_url: '', link_url: '',
    placement: 'homepage', priority: 0, is_active: true,
  });

  const fetchAds = async () => {
    setLoading(true);
    const { data } = await supabase.from('site_ads').select('*').order('priority', { ascending: false });
    setAds(data || []);
    setLoading(false);
  };

  useEffect(() => { fetchAds(); }, []);

  const handleCreate = async () => {
    if (!form.title) { toast({ title: 'Title is required', variant: 'destructive' }); return; }
    setSaving(true);
    const { error } = await supabase.from('site_ads').insert({
      title: form.title,
      description: form.description || null,
      image_url: form.image_url || null,
      link_url: form.link_url || null,
      placement: form.placement,
      priority: form.priority,
      is_active: form.is_active,
    });
    if (error) {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    } else {
      toast({ title: 'Ad created!' });
      setForm({ title: '', description: '', image_url: '', link_url: '', placement: 'homepage', priority: 0, is_active: true });
      setDialogOpen(false);
      fetchAds();
    }
    setSaving(false);
  };

  const toggleActive = async (id: string, active: boolean) => {
    await supabase.from('site_ads').update({ is_active: active }).eq('id', id);
    fetchAds();
  };

  const deleteAd = async (id: string) => {
    if (!confirm('Delete this ad?')) return;
    await supabase.from('site_ads').delete().eq('id', id);
    toast({ title: 'Ad deleted' });
    fetchAds();
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button size="sm"><Plus className="w-4 h-4 mr-2" /> New Ad</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create New Ad</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label>Title *</Label>
                <Input value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} placeholder="Ad title..." />
              </div>
              <div>
                <Label>Description</Label>
                <Textarea value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} placeholder="Short description..." rows={2} />
              </div>
              <div>
                <Label>Image URL</Label>
                <Input value={form.image_url} onChange={e => setForm({ ...form, image_url: e.target.value })} placeholder="https://..." />
              </div>
              <div>
                <Label>Link URL</Label>
                <Input value={form.link_url} onChange={e => setForm({ ...form, link_url: e.target.value })} placeholder="https://..." />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Placement</Label>
                  <Select value={form.placement} onValueChange={v => setForm({ ...form, placement: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="homepage">Homepage</SelectItem>
                      <SelectItem value="sidebar">Sidebar</SelectItem>
                      <SelectItem value="listing">Listing Page</SelectItem>
                      <SelectItem value="banner">Top Banner</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Priority</Label>
                  <Input type="number" value={form.priority} onChange={e => setForm({ ...form, priority: parseInt(e.target.value) || 0 })} />
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Switch checked={form.is_active} onCheckedChange={v => setForm({ ...form, is_active: v })} />
                <Label>Active</Label>
              </div>
              <Button onClick={handleCreate} disabled={saving} className="w-full">
                {saving ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                Create Ad
              </Button>
            </div>
          </DialogContent>
        </Dialog>
        <ExportDropdown data={ads} filename="site_ads" columns={adminExportConfigs.ads} title="Site Ads" />
        <Button variant="outline" size="sm" onClick={fetchAds} disabled={loading}>
          <RefreshCw className={`w-4 h-4 mr-2 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Megaphone className="w-5 h-5" /> Ads & Promotions ({ads.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-8 h-8 animate-spin text-primary" />
            </div>
          ) : ads.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">No ads created yet</p>
          ) : (
            <div className="space-y-3">
              {ads.map(ad => (
                <div key={ad.id} className="border border-border rounded-lg p-4 hover:bg-muted/30 transition-colors">
                  <div className="flex items-start gap-4">
                    <div className="w-20 h-14 rounded-lg overflow-hidden bg-muted shrink-0">
                      {ad.image_url ? (
                        <img src={ad.image_url} alt="" className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">
                          <Image className="w-5 h-5 text-muted-foreground" />
                        </div>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <Badge variant={ad.is_active ? 'default' : 'secondary'}>{ad.is_active ? 'Active' : 'Inactive'}</Badge>
                        <Badge variant="outline" className="text-xs">{ad.placement}</Badge>
                        <Badge variant="outline" className="text-xs">Priority: {ad.priority}</Badge>
                      </div>
                      <h3 className="font-semibold text-sm">{ad.title}</h3>
                      {ad.description && <p className="text-xs text-muted-foreground">{ad.description}</p>}
                    </div>
                    <div className="flex gap-1 shrink-0">
                      {ad.link_url && (
                        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => window.open(ad.link_url!, '_blank')}>
                          <ExternalLink className="w-4 h-4" />
                        </Button>
                      )}
                      <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => toggleActive(ad.id, !ad.is_active)}>
                        {ad.is_active ? <EyeOff className="w-4 h-4 text-orange-500" /> : <Eye className="w-4 h-4 text-green-500" />}
                      </Button>
                      <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => deleteAd(ad.id)}>
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default AdminAds;
