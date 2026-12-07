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
  image_urls: string[] | null;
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

const MAX_IMAGES = 5;
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

const AdminPromotions = () => {
  const { user } = useAuth();
  const { toast } = useToast();

  const [promotions, setPromotions] = useState<Promotion[]>([]);
  const [loading, setLoading] = useState(false);

  // Form
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [selectedImageFiles, setSelectedImageFiles] = useState<File[]>([]);
  const [form, setForm] = useState({
    title: '',
    description: '',
    image_urls: [] as string[],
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
    if (error) {
      toast({ title: 'Could not load promotional posts', description: error.message, variant: 'destructive' });
    } else {
      setPromotions(data as Promotion[]);
    }
    setLoading(false);
  };

  useEffect(() => { fetchPromotions(); }, []);

  const resetForm = () => {
    setForm({
      title: '', description: '', image_urls: [], link_url: '',
      placement: 'homepage_featured', row_position: '1', column_position: '1',
      display_order: '0', display_days: '7',
    });
    setSelectedImageFiles([]);
    setEditingId(null);
    setShowForm(false);
  };

  const handleImageSelection = (fileList: FileList | null) => {
    if (!fileList?.length) return;

    const files = Array.from(fileList);
    if (form.image_urls.length + selectedImageFiles.length + files.length > MAX_IMAGES) {
      toast({ title: 'Maximum 5 images', description: 'Remove an image before adding more.', variant: 'destructive' });
      return;
    }
    const invalidFile = files.find((file) => !ALLOWED_IMAGE_TYPES.has(file.type) || file.size > MAX_IMAGE_SIZE);
    if (invalidFile) {
      toast({
        title: 'Unsupported image',
        description: 'Upload JPEG, PNG, or WebP images no larger than 5 MB each.',
        variant: 'destructive',
      });
      return;
    }

    setSelectedImageFiles((current) => [...current, ...files]);
  };

  const handleSave = async () => {
    if (!form.title.trim()) {
      toast({ title: 'Title required', variant: 'destructive' });
      return;
    }
    setSaving(true);

    const uploadedPaths: string[] = [];
    try {
      if (selectedImageFiles.length && !user?.id) {
        throw new Error('Sign in before uploading promotional images.');
      }

      const uploadedUrls: string[] = [];
      for (const file of selectedImageFiles) {
        const extension = file.type === 'image/jpeg' ? 'jpg' : file.type.split('/')[1];
        const storagePath = `promotions/${user!.id}/${crypto.randomUUID()}.${extension}`;
        const { data, error } = await supabase.storage
          .from('avatars')
          .upload(storagePath, file, { cacheControl: '3600', contentType: file.type, upsert: false });
        if (error) throw new Error(error.message);

        uploadedPaths.push(data.path);
        uploadedUrls.push(supabase.storage.from('avatars').getPublicUrl(data.path).data.publicUrl);
      }

      const imageUrls = [...form.image_urls, ...uploadedUrls];
      const days = parseInt(form.display_days) || 7;
      const startsAt = new Date().toISOString();
      const expiresAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
      const payload = {
        title: form.title.trim(),
        description: form.description.trim() || null,
        image_urls: imageUrls,
        image_url: imageUrls[0] || null,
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

      const { error } = editingId
        ? await supabase
          .from('admin_promotions')
          .update({ ...payload, updated_at: new Date().toISOString() })
          .eq('id', editingId)
        : await supabase.from('admin_promotions').insert(payload);
      if (error) throw new Error(error.message);

      uploadedPaths.length = 0;
      toast({ title: editingId ? 'Updated' : 'Created', description: 'Promotional post saved' });
      resetForm();
      fetchPromotions();
    } catch (error: unknown) {
      if (uploadedPaths.length) {
        const { error: cleanupError } = await supabase.storage.from('avatars').remove(uploadedPaths);
        if (cleanupError) console.error('Could not clean up uploaded promotion images:', cleanupError);
      }
      const description = error instanceof Error
        ? error.message
        : typeof error === 'object' && error !== null && 'message' in error && typeof error.message === 'string'
          ? error.message
          : 'An unexpected error occurred while saving the post.';
      toast({ title: 'Error', description, variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (p: Promotion) => {
    setForm({
      title: p.title,
      description: p.description || '',
      image_urls: p.image_urls?.length ? p.image_urls : p.image_url ? [p.image_url] : [],
      link_url: p.link_url || '',
      placement: p.placement,
      row_position: String(p.row_position || 1),
      column_position: String(p.column_position || 1),
      display_order: String(p.display_order),
      display_days: String(p.display_days),
    });
    setSelectedImageFiles([]);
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
              <Label htmlFor="promotion-images">Images (up to 5)</Label>
              <Input
                id="promotion-images"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                disabled={saving || form.image_urls.length + selectedImageFiles.length >= MAX_IMAGES}
                onChange={(event) => {
                  handleImageSelection(event.target.files);
                  event.target.value = '';
                }}
              />
              <p className="mt-1 text-xs text-muted-foreground">JPEG, PNG, or WebP; up to 5 MB per image.</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {form.image_urls.map((url, index) => (
                  <div key={url} className="relative">
                    <img src={url} alt={`Promotion image ${index + 1}`} className="h-16 w-16 rounded-lg border object-cover" />
                    <Button
                      type="button"
                      size="sm"
                      variant="destructive"
                      className="absolute -right-2 -top-2 h-6 w-6 rounded-full p-0"
                      aria-label={`Remove image ${index + 1}`}
                      onClick={() => setForm((current) => ({
                        ...current,
                        image_urls: current.image_urls.filter((_, imageIndex) => imageIndex !== index),
                      }))}
                    >
                      ×
                    </Button>
                  </div>
                ))}
                {selectedImageFiles.map((file, index) => (
                  <div key={`${file.name}-${index}`} className="relative flex h-16 w-24 items-center rounded-lg border px-2">
                    <span className="truncate text-xs">{file.name}</span>
                    <Button
                      type="button"
                      size="sm"
                      variant="destructive"
                      className="absolute -right-2 -top-2 h-6 w-6 rounded-full p-0"
                      aria-label={`Remove selected image ${index + 1}`}
                      onClick={() => setSelectedImageFiles((current) => current.filter((_, fileIndex) => fileIndex !== index))}
                    >
                      ×
                    </Button>
                  </div>
                ))}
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
                    {(p.image_urls?.[0] || p.image_url) && (
                      <img src={p.image_urls?.[0] || p.image_url || ''} alt={p.title} className="w-20 h-20 rounded-lg object-cover border flex-shrink-0" />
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
