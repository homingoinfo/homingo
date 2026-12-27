import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  Loader2, Plus, Edit, Trash2, Eye, EyeOff, RefreshCw,
  Megaphone, Clock, MapPin, Image as ImageIcon, Link as LinkIcon, Calendar
} from 'lucide-react';

type Promotion = {
  id: string;
  title: string;
  description: string | null;
  image_url: string | null;
  link_url: string | null;
  placement: string;
  row_position: number | null;
  column_position: number | null;
  display_order: number;
  display_days: number;
  starts_at: string;
  expires_at: string;
  is_active: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
};

const PLACEMENTS = [
  { value: 'homepage_featured', label: 'Homepage — Featured Section (Top)' },
  { value: 'homepage_banner', label: 'Homepage — Banner Area' },
  { value: 'listing_between', label: 'Between Property Listings' },
  { value: 'sidebar', label: 'Sidebar' },
];

const formatDate = (d: string) =>
  new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

const AdminPromotions = () => {
  const { user } = useAuth();
  const { toast } = useToast();

  const [promotions, setPromotions] = useState<Promotion[]>([]);
  const [loading, setLoading] = useState(false);

  // Form
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    title: '',
    description: '',
    image_url: '',
    link_url: '',
    placement: 'homepage_featured',
    row_position: '1',
    column_position: '1',
    display_order: '0',
    display_days: '7',
  });

  const fetchPromotions = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('admin_promotions')
      .select('*')
      .order('display_order', { ascending: true });
    if (!error && data) setPromotions(data as any);
    setLoading(false);
  };

  useEffect(() => { fetchPromotions(); }, []);

  const resetForm = () => {
    setForm({
      title: '', description: '', image_url: '', link_url: '',
      placement: 'homepage_featured', row_position: '1', column_position: '1',
      display_order: '0', display_days: '7',
    });
    setEditingId(null);
    setShowForm(false);
  };

  const handleSave = async () => {
    if (!form.title.trim()) {
      toast({ title: 'Title required', variant: 'destructive' });
      return;
    }
    setSaving(true);

    const days = parseInt(form.display_days) || 7;
    const startsAt = new Date().toISOString();
    const expiresAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();

    const payload = {
      title: form.title.trim(),
      description: form.description.trim() || null,
      image_url: form.image_url.trim() || null,
      link_url: form.link_url.trim() || null,
      placement: form.placement,
      row_position: parseInt(form.row_position) || 1,
      column_position: parseInt(form.column_position) || 1,
      display_order: parseInt(form.display_order) || 0,
      display_days: days,
      starts_at: startsAt,
      expires_at: expiresAt,
      is_active: true,
      created_by: user?.id || null,
    };

    let error;
    if (editingId) {
      // When editing, recalculate expiry from now
      const { error: e } = await supabase
        .from('admin_promotions')
        .update({ ...payload, updated_at: new Date().toISOString() })
        .eq('id', editingId);
      error = e;
    } else {
      const { error: e } = await supabase
        .from('admin_promotions')
        .insert(payload);
      error = e;
    }

    if (error) {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    } else {
      toast({ title: editingId ? 'Updated' : 'Created', description: 'Promotional post saved' });
      resetForm();
      fetchPromotions();
    }
    setSaving(false);
  };

  const handleEdit = (p: Promotion) => {
    setForm({
      title: p.title,
      description: p.description || '',
      image_url: p.image_url || '',
      link_url: p.link_url || '',
      placement: p.placement,
      row_position: String(p.row_position || 1),
      column_position: String(p.column_position || 1),
      display_order: String(p.display_order),
      display_days: String(p.display_days),
    });
    setEditingId(p.id);
    setShowForm(true);
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this promotion permanently?')) return;
    const { error } = await supabase.from('admin_promotions').delete().eq('id', id);
    if (error) {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    } else {
      setPromotions(prev => prev.filter(p => p.id !== id));
      toast({ title: 'Deleted' });
    }
  };

  const handleToggleActive = async (id: string, current: boolean) => {
    const { error } = await supabase
      .from('admin_promotions')
      .update({ is_active: !current })
      .eq('id', id);
    if (!error) {
      setPromotions(prev => prev.map(p => p.id === id ? { ...p, is_active: !current } : p));
    }
  };

  const isExpired = (p: Promotion) => new Date(p.expires_at) < new Date();
  const daysLeft = (p: Promotion) => {
    const diff = Math.ceil((new Date(p.expires_at).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
    return Math.max(0, diff);
  };

  const activeCount = promotions.filter(p => p.is_active && !isExpired(p)).length;
  const expiredCount = promotions.filter(p => isExpired(p)).length;

  return (
    <div className="space-y-6">
      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
              <Megaphone className="w-5 h-5 text-primary" />
            </div>
            <div>
              <p className="text-2xl font-bold">{promotions.length}</p>
              <p className="text-xs text-muted-foreground">Total Posts</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-green-500/10 flex items-center justify-center">
              <Eye className="w-5 h-5 text-green-500" />
            </div>
            <div>
              <p className="text-2xl font-bold">{activeCount}</p>
              <p className="text-xs text-muted-foreground">Active Now</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-destructive/10 flex items-center justify-center">
              <Clock className="w-5 h-5 text-destructive" />
            </div>
            <div>
              <p className="text-2xl font-bold">{expiredCount}</p>
              <p className="text-xs text-muted-foreground">Expired</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Controls */}
      <div className="flex justify-between items-center">
        <h3 className="text-lg font-semibold">Promotional Posts</h3>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={fetchPromotions} disabled={loading}>
            <RefreshCw className={`w-4 h-4 mr-2 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </Button>
          <Button size="sm" onClick={() => { resetForm(); setShowForm(true); }}>
            <Plus className="w-4 h-4 mr-2" /> New Post
          </Button>
        </div>
      </div>

      {/* Create/Edit Dialog */}
      <Dialog open={showForm} onOpenChange={(open) => { if (!open) resetForm(); }}>
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingId ? 'Edit Promotional Post' : 'Create Promotional Post'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Title *</Label>
              <Input value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} placeholder="e.g., Special Diwali Offer!" />
            </div>
            <div>
              <Label>Description</Label>
              <Textarea value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} placeholder="Post details..." rows={3} />
            </div>
            <div>
              <Label>Image URL</Label>
              <div className="flex gap-2">
                <Input value={form.image_url} onChange={e => setForm({ ...form, image_url: e.target.value })} placeholder="https://..." className="flex-1" />
                {form.image_url && (
                  <img src={form.image_url} alt="preview" className="w-12 h-12 rounded-lg object-cover border" />
                )}
              </div>
            </div>
            <div>
              <Label>Link URL (optional)</Label>
              <Input value={form.link_url} onChange={e => setForm({ ...form, link_url: e.target.value })} placeholder="https://..." />
            </div>
            <div>
              <Label>Placement / Section</Label>
              <Select value={form.placement} onValueChange={v => setForm({ ...form, placement: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {PLACEMENTS.map(p => (
                    <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <Label>Row</Label>
                <Input type="number" min="1" value={form.row_position} onChange={e => setForm({ ...form, row_position: e.target.value })} />
              </div>
              <div>
                <Label>Column</Label>
                <Input type="number" min="1" max="4" value={form.column_position} onChange={e => setForm({ ...form, column_position: e.target.value })} />
              </div>
              <div>
                <Label>Order</Label>
                <Input type="number" min="0" value={form.display_order} onChange={e => setForm({ ...form, display_order: e.target.value })} />
              </div>
            </div>
            <div>
              <Label>Display Duration (days)</Label>
              <Input type="number" min="1" value={form.display_days} onChange={e => setForm({ ...form, display_days: e.target.value })} />
              <p className="text-xs text-muted-foreground mt-1">Post will auto-disappear after {form.display_days || 7} days</p>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={resetForm}>Cancel</Button>
              <Button onClick={handleSave} disabled={saving}>
                {saving ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                {editingId ? 'Update Post' : 'Publish Post'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Promotions List */}
      {loading ? (
        <div className="flex justify-center py-12"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>
      ) : promotions.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            No promotional posts yet. Click "New Post" to create one.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {promotions.map(p => {
            const expired = isExpired(p);
            const remaining = daysLeft(p);
            const placementLabel = PLACEMENTS.find(pl => pl.value === p.placement)?.label || p.placement;

            return (
              <Card key={p.id} className={`${expired ? 'opacity-50' : ''}`}>
                <CardContent className="p-4">
                  <div className="flex gap-4">
                    {/* Image preview */}
                    {p.image_url && (
                      <img src={p.image_url} alt={p.title} className="w-20 h-20 rounded-lg object-cover border flex-shrink-0" />
                    )}

                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h4 className="font-semibold text-foreground">{p.title}</h4>
                          {p.description && <p className="text-sm text-muted-foreground line-clamp-2 mt-0.5">{p.description}</p>}
                        </div>
                        <div className="flex items-center gap-1 flex-shrink-0">
                          <Switch
                            checked={p.is_active}
                            onCheckedChange={() => handleToggleActive(p.id, p.is_active)}
                            className="scale-75"
                          />
                          <Button size="sm" variant="ghost" className="h-8 w-8 p-0" onClick={() => handleEdit(p)}>
                            <Edit className="w-4 h-4" />
                          </Button>
                          <Button size="sm" variant="ghost" className="h-8 w-8 p-0 text-destructive" onClick={() => handleDelete(p.id)}>
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-2 mt-2">
                        <Badge variant="outline" className="text-xs">{placementLabel}</Badge>
                        <Badge variant="outline" className="text-xs">Row {p.row_position} · Col {p.column_position}</Badge>
                        <Badge variant="outline" className="text-xs">Order: {p.display_order}</Badge>
                        {expired ? (
                          <Badge variant="destructive" className="text-xs">Expired</Badge>
                        ) : (
                          <Badge className="text-xs bg-green-500/10 text-green-600 border-green-500/20">{remaining}d left</Badge>
                        )}
                        {!p.is_active && <Badge variant="secondary" className="text-xs">Paused</Badge>}
                      </div>

                      <p className="text-xs text-muted-foreground mt-2 flex items-center gap-1">
                        <Calendar className="w-3 h-3" /> {formatDate(p.starts_at)} → {formatDate(p.expires_at)}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default AdminPromotions;
