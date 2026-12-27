import { useState, useEffect } from 'react';
import {
  Crown, Star, Trash2, Edit, Plus, GripVertical, ArrowUp, ArrowDown,
  Loader2, Search, Eye, MapPin, Home, Image as ImageIcon, X
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

type FeaturedProperty = {
  id: string;
  property_id: string;
  display_order: number;
  row_position: number | null;
  column_position: number | null;
  is_active: boolean;
  source: string;
  created_at: string;
  property?: {
    id: string;
    title: string;
    city: string;
    area: string;
    rent: number;
    property_type: string;
    images: string[] | null;
    user_id: string;
    status: string | null;
  };
  owner_name?: string;
};

type SearchProperty = {
  id: string;
  title: string;
  city: string;
  area: string;
  rent: number;
  property_type: string;
  images: string[] | null;
  user_id: string;
  status: string | null;
};

const AdminFeaturedProperties = () => {
  const { toast } = useToast();
  const [featured, setFeatured] = useState<FeaturedProperty[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<SearchProperty[]>([]);
  const [searching, setSearching] = useState(false);
  const [addingId, setAddingId] = useState<string | null>(null);
  const [editingItem, setEditingItem] = useState<FeaturedProperty | null>(null);
  const [editRow, setEditRow] = useState('1');
  const [editCol, setEditCol] = useState('1');
  const [editOrder, setEditOrder] = useState('0');
  const [saving, setSaving] = useState(false);

  const fetchFeatured = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('featured_properties')
        .select('*, property:properties(id, title, city, area, rent, property_type, images, user_id, status)')
        .order('display_order', { ascending: true });

      if (error) throw error;

      // Fetch owner names
      const userIds = [...new Set((data || []).map((f: any) => f.property?.user_id).filter(Boolean))];
      let ownerMap: Record<string, string> = {};
      if (userIds.length > 0) {
        const { data: profiles } = await supabase
          .from('profiles')
          .select('user_id, name')
          .in('user_id', userIds);
        profiles?.forEach((p) => { ownerMap[p.user_id] = p.name || 'Unknown'; });
      }

      const enriched = (data || []).map((f: any) => ({
        ...f,
        owner_name: f.property?.user_id ? ownerMap[f.property.user_id] || 'Unknown' : 'Unknown',
      }));

      setFeatured(enriched);
    } catch (err: any) {
      toast({ title: 'Error', description: err.message, variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchFeatured(); }, []);

  const handleSearch = async () => {
    if (!searchQuery.trim()) return;
    setSearching(true);
    try {
      const { data, error } = await supabase
        .from('properties')
        .select('id, title, city, area, rent, property_type, images, user_id, status')
        .or(`title.ilike.%${searchQuery}%,area.ilike.%${searchQuery}%,city.ilike.%${searchQuery}%`)
        .eq('status', 'active')
        .limit(20);

      if (error) throw error;
      // Filter out already featured
      const featuredIds = new Set(featured.map(f => f.property_id));
      setSearchResults((data || []).filter(p => !featuredIds.has(p.id)));
    } catch (err: any) {
      toast({ title: 'Search error', description: err.message, variant: 'destructive' });
    } finally {
      setSearching(false);
    }
  };

  const handleAddFeatured = async (property: SearchProperty) => {
    setAddingId(property.id);
    try {
      const maxOrder = featured.length > 0 ? Math.max(...featured.map(f => f.display_order)) + 1 : 0;
      const { error } = await supabase.from('featured_properties').insert({
        property_id: property.id,
        display_order: maxOrder,
        is_active: true,
        source: 'admin',
      });
      if (error) throw error;

      toast({ title: 'Added to Featured', description: `"${property.title}" is now featured.` });
      setSearchResults(prev => prev.filter(p => p.id !== property.id));
      await fetchFeatured();
    } catch (err: any) {
      toast({ title: 'Error', description: err.message, variant: 'destructive' });
    } finally {
      setAddingId(null);
    }
  };

  const handleRemoveFeatured = async (featuredId: string, title: string) => {
    try {
      const { error } = await supabase.from('featured_properties').delete().eq('id', featuredId);
      if (error) throw error;
      toast({ title: 'Removed', description: `"${title}" removed from featured.` });
      await fetchFeatured();
    } catch (err: any) {
      toast({ title: 'Error', description: err.message, variant: 'destructive' });
    }
  };

  const handleToggleActive = async (featuredId: string, currentActive: boolean) => {
    try {
      const { error } = await supabase
        .from('featured_properties')
        .update({ is_active: !currentActive })
        .eq('id', featuredId);
      if (error) throw error;
      await fetchFeatured();
    } catch (err: any) {
      toast({ title: 'Error', description: err.message, variant: 'destructive' });
    }
  };

  const handleMoveOrder = async (featuredId: string, direction: 'up' | 'down') => {
    const idx = featured.findIndex(f => f.id === featuredId);
    if (idx < 0) return;
    const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (swapIdx < 0 || swapIdx >= featured.length) return;

    try {
      const currentOrder = featured[idx].display_order;
      const swapOrder = featured[swapIdx].display_order;

      await Promise.all([
        supabase.from('featured_properties').update({ display_order: swapOrder }).eq('id', featured[idx].id),
        supabase.from('featured_properties').update({ display_order: currentOrder }).eq('id', featured[swapIdx].id),
      ]);
      await fetchFeatured();
    } catch (err: any) {
      toast({ title: 'Error', description: err.message, variant: 'destructive' });
    }
  };

  const openEditModal = (item: FeaturedProperty) => {
    setEditingItem(item);
    setEditRow(String(item.row_position || 1));
    setEditCol(String(item.column_position || 1));
    setEditOrder(String(item.display_order));
  };

  const handleSaveEdit = async () => {
    if (!editingItem) return;
    setSaving(true);
    try {
      const { error } = await supabase
        .from('featured_properties')
        .update({
          row_position: parseInt(editRow),
          column_position: parseInt(editCol),
          display_order: parseInt(editOrder),
        })
        .eq('id', editingItem.id);
      if (error) throw error;
      toast({ title: 'Updated', description: 'Featured property position updated.' });
      setEditingItem(null);
      await fetchFeatured();
    } catch (err: any) {
      toast({ title: 'Error', description: err.message, variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  const formatPrice = (price: number) => {
    if (price >= 100000) return `₹${(price / 100000).toFixed(1)}L`;
    return `₹${price.toLocaleString('en-IN')}`;
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Star className="w-5 h-5 text-primary" />
              Featured Properties (Most Premium)
            </CardTitle>
            <CardDescription>
              These properties appear first in the Featured section on the homepage. Drag to reorder priority.
            </CardDescription>
          </div>
          <Button onClick={() => setShowAddModal(true)} className="gap-2">
            <Plus className="w-4 h-4" /> Add Property
          </Button>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex justify-center py-12">
              <Loader2 className="w-6 h-6 animate-spin text-primary" />
            </div>
          ) : featured.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <Star className="w-10 h-10 mx-auto mb-3 opacity-30" />
              <p>No featured properties yet.</p>
              <p className="text-sm">Add properties to show them at the top of the homepage.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-12">#</TableHead>
                    <TableHead>Property</TableHead>
                    <TableHead>Owner</TableHead>
                    <TableHead>Location</TableHead>
                    <TableHead>Price</TableHead>
                    <TableHead>Position</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {featured.map((item, index) => (
                    <TableRow key={item.id} className={!item.is_active ? 'opacity-50' : ''}>
                      <TableCell>
                        <div className="flex flex-col items-center gap-1">
                          <button
                            onClick={() => handleMoveOrder(item.id, 'up')}
                            disabled={index === 0}
                            className="p-0.5 hover:bg-muted rounded disabled:opacity-30"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <span className="text-xs font-bold text-muted-foreground">{index + 1}</span>
                          <button
                            onClick={() => handleMoveOrder(item.id, 'down')}
                            disabled={index === featured.length - 1}
                            className="p-0.5 hover:bg-muted rounded disabled:opacity-30"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <div className="w-12 h-10 rounded-lg overflow-hidden bg-muted flex-shrink-0">
                            {item.property?.images?.[0] ? (
                              <img src={item.property.images[0]} alt="" className="w-full h-full object-cover" />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center">
                                <ImageIcon className="w-4 h-4 text-muted-foreground" />
                              </div>
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="font-medium text-foreground truncate max-w-[200px]">
                              {item.property?.title || 'Untitled'}
                            </p>
                            <p className="text-xs text-muted-foreground">{item.property?.property_type}</p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <span className="text-sm">{item.owner_name}</span>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1 text-sm text-muted-foreground">
                          <MapPin className="w-3.5 h-3.5" />
                          {item.property?.area}, {item.property?.city}
                        </div>
                      </TableCell>
                      <TableCell>
                        <span className="font-semibold text-primary">
                          {item.property?.rent ? formatPrice(item.property.rent) : '—'}
                        </span>
                      </TableCell>
                      <TableCell>
                        <div className="text-xs text-muted-foreground">
                          Row {item.row_position || 1}, Col {item.column_position || 1}
                        </div>
                      </TableCell>
                      <TableCell>
                        <button onClick={() => handleToggleActive(item.id, item.is_active)}>
                          <Badge variant={item.is_active ? 'default' : 'secondary'} className="cursor-pointer">
                            {item.is_active ? 'Active' : 'Hidden'}
                          </Badge>
                        </button>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => window.open(`/property/${item.property_id}`, '_blank')}
                            title="View"
                          >
                            <Eye className="w-4 h-4" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => openEditModal(item)}
                            title="Edit Position"
                          >
                            <Edit className="w-4 h-4" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            className="text-destructive hover:text-destructive"
                            onClick={() => handleRemoveFeatured(item.id, item.property?.title || 'Property')}
                            title="Remove"
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Add Featured Modal */}
      <Dialog open={showAddModal} onOpenChange={setShowAddModal}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Plus className="w-5 h-5" /> Add Property to Featured
            </DialogTitle>
          </DialogHeader>

          <div className="flex gap-2 mb-4">
            <Input
              placeholder="Search by title, area, or city..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
            />
            <Button onClick={handleSearch} disabled={searching} className="gap-2">
              {searching ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
              Search
            </Button>
          </div>

          {searchResults.length === 0 && !searching ? (
            <p className="text-center text-muted-foreground py-8 text-sm">
              Search for a property to add it to the featured section.
            </p>
          ) : (
            <div className="space-y-2">
              {searchResults.map((prop) => (
                <div
                  key={prop.id}
                  className="flex items-center gap-3 p-3 rounded-lg border border-border hover:bg-muted/50 transition-colors"
                >
                  <div className="w-14 h-12 rounded-lg overflow-hidden bg-muted flex-shrink-0">
                    {prop.images?.[0] ? (
                      <img src={prop.images[0]} alt="" className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <Home className="w-4 h-4 text-muted-foreground" />
                      </div>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-foreground truncate">{prop.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {prop.area}, {prop.city} • {formatPrice(prop.rent)}/mo • {prop.property_type}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    onClick={() => handleAddFeatured(prop)}
                    disabled={addingId === prop.id}
                    className="gap-1.5"
                  >
                    {addingId === prop.id ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Star className="w-3.5 h-3.5" />
                    )}
                    Feature
                  </Button>
                </div>
              ))}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Edit Position Modal */}
      <Dialog open={!!editingItem} onOpenChange={(open) => !open && setEditingItem(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Featured Position</DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            <div className="p-3 rounded-lg bg-muted">
              <p className="font-medium">{editingItem?.property?.title}</p>
              <p className="text-xs text-muted-foreground">
                {editingItem?.property?.area}, {editingItem?.property?.city}
              </p>
            </div>

            <div className="grid grid-cols-3 gap-4">
              <div>
                <Label>Display Order</Label>
                <Input
                  type="number"
                  value={editOrder}
                  onChange={(e) => setEditOrder(e.target.value)}
                  min="0"
                />
                <p className="text-xs text-muted-foreground mt-1">Lower = shown first</p>
              </div>
              <div>
                <Label>Row Position</Label>
                <Select value={editRow} onValueChange={setEditRow}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {[1, 2, 3, 4, 5].map(n => (
                      <SelectItem key={n} value={String(n)}>Row {n}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Column Position</Label>
                <Select value={editCol} onValueChange={setEditCol}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {[1, 2, 3, 4].map(n => (
                      <SelectItem key={n} value={String(n)}>Col {n}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setEditingItem(null)}>Cancel</Button>
              <Button onClick={handleSaveEdit} disabled={saving} className="gap-2">
                {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                Save Position
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default AdminFeaturedProperties;
