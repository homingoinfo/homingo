import { useState, useEffect, useCallback } from 'react';
import { Bell, Plus, X, Calendar, MapPin, IndianRupee, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import LocationAutocompleteInput from '@/components/LocationAutocompleteInput';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

interface PropertyAlert {
  id: string;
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
}

const PropertyAlerts = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [alerts, setAlerts] = useState<PropertyAlert[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const { user } = useAuth();
  const { toast } = useToast();

  // Form state
  const [formData, setFormData] = useState({
    requirement: '',
    location: '',
    minBudget: '',
    maxBudget: '',
    propertyType: 'All',
    bhkType: 'All',
    startDate: '',
    endDate: '',
  });

  const fetchAlerts = useCallback(async () => {
    if (!user) return;
    
    try {
      const { data, error } = await supabase
        .from('property_alerts')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setAlerts(data || []);
    } catch (error) {
      console.error('Error fetching alerts:', error);
    }
  }, [user]);

  useEffect(() => {
    void fetchAlerts();
  }, [fetchAlerts]);

  const createAlert = async () => {
    if (!user) {
      toast({ title: 'Please sign in', description: 'You need to sign in to create alerts', variant: 'destructive' });
      return;
    }

    if (!formData.requirement.trim() || !formData.location.trim()) {
      toast({ title: 'Missing info', description: 'Please enter requirement and location', variant: 'destructive' });
      return;
    }

    setIsLoading(true);
    try {
      const { error } = await supabase
        .from('property_alerts')
        .insert({
          user_id: user.id,
          requirement: formData.requirement,
          location: formData.location,
          min_budget: formData.minBudget ? parseInt(formData.minBudget) : null,
          max_budget: formData.maxBudget ? parseInt(formData.maxBudget) : null,
          property_type: formData.propertyType !== 'All' ? formData.propertyType : null,
          bhk_type: formData.bhkType !== 'All' ? formData.bhkType : null,
          start_date: formData.startDate || null,
          end_date: formData.endDate || null,
        });

      if (error) throw error;

      toast({ title: 'Alert created!', description: "We'll notify you when matching properties are listed" });
      setFormData({
        requirement: '',
        location: '',
        minBudget: '',
        maxBudget: '',
        propertyType: 'All',
        bhkType: 'All',
        startDate: '',
        endDate: '',
      });
      setIsOpen(false);
      fetchAlerts();
    } catch (error) {
      console.error('Error creating alert:', error);
      toast({ title: 'Error', description: 'Failed to create alert', variant: 'destructive' });
    } finally {
      setIsLoading(false);
    }
  };

  const deleteAlert = async (alertId: string) => {
    try {
      const { error } = await supabase
        .from('property_alerts')
        .delete()
        .eq('id', alertId);

      if (error) throw error;
      
      setAlerts(alerts.filter(a => a.id !== alertId));
      toast({ title: 'Alert deleted' });
    } catch (error) {
      console.error('Error deleting alert:', error);
      toast({ title: 'Error', description: 'Failed to delete alert', variant: 'destructive' });
    }
  };

  const toggleAlert = async (alertId: string, isActive: boolean) => {
    try {
      const { error } = await supabase
        .from('property_alerts')
        .update({ is_active: !isActive })
        .eq('id', alertId);

      if (error) throw error;
      
      setAlerts(alerts.map(a => a.id === alertId ? { ...a, is_active: !isActive } : a));
    } catch (error) {
      console.error('Error toggling alert:', error);
    }
  };

  if (!user) return null;

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="gap-2">
          <Bell className="w-4 h-4" />
          <span className="hidden sm:inline">Alerts</span>
          {alerts.filter(a => a.is_active).length > 0 && (
            <span className="bg-primary text-primary-foreground text-xs rounded-full px-1.5">
              {alerts.filter(a => a.is_active).length}
            </span>
          )}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-md max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Bell className="w-5 h-5 text-primary" />
            Property Alerts
          </DialogTitle>
        </DialogHeader>

        {/* Create New Alert */}
        <div className="space-y-4 p-4 bg-muted/50 rounded-lg">
          <h4 className="font-medium text-sm">Create New Alert</h4>
          
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2">
              <label className="text-xs text-muted-foreground">What are you looking for?</label>
              <Input 
                placeholder="e.g., 2BHK apartment"
                value={formData.requirement}
                onChange={(e) => setFormData({ ...formData, requirement: e.target.value })}
              />
            </div>
            
            <div className="col-span-2">
              <label htmlFor="property-alert-location" className="text-xs text-muted-foreground">Location</label>
              <LocationAutocompleteInput
                id="property-alert-location"
                placeholder="e.g., Indira Nagar, Bangalore"
                value={formData.location}
                onChange={(location) => setFormData((previous) => ({ ...previous, location }))}
                onSelect={(suggestion) => setFormData((previous) => ({
                  ...previous,
                  location: suggestion.description,
                }))}
              />
            </div>

            <div>
              <label className="text-xs text-muted-foreground">Min Budget (₹)</label>
              <Input 
                type="number"
                placeholder="10000"
                value={formData.minBudget}
                onChange={(e) => setFormData({ ...formData, minBudget: e.target.value })}
              />
            </div>

            <div>
              <label className="text-xs text-muted-foreground">Max Budget (₹)</label>
              <Input 
                type="number"
                placeholder="50000"
                value={formData.maxBudget}
                onChange={(e) => setFormData({ ...formData, maxBudget: e.target.value })}
              />
            </div>

            <div>
              <label className="text-xs text-muted-foreground">Property Type</label>
              <Select value={formData.propertyType} onValueChange={(v) => setFormData({ ...formData, propertyType: v })}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="All">All Types</SelectItem>
                  <SelectItem value="1bhk">1 BHK</SelectItem>
                  <SelectItem value="2bhk">2 BHK</SelectItem>
                  <SelectItem value="3bhk">3 BHK</SelectItem>
                  <SelectItem value="pg">PG</SelectItem>
                  <SelectItem value="hotel">Hotel</SelectItem>
                  <SelectItem value="commercial">Commercial</SelectItem>
                  <SelectItem value="plot">Plot</SelectItem>
                  <SelectItem value="roommate">Need roommate</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <label className="text-xs text-muted-foreground">BHK Type</label>
              <Select value={formData.bhkType} onValueChange={(v) => setFormData({ ...formData, bhkType: v })}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="All">All</SelectItem>
                  <SelectItem value="1BHK">1 BHK</SelectItem>
                  <SelectItem value="2BHK">2 BHK</SelectItem>
                  <SelectItem value="3BHK">3 BHK</SelectItem>
                  <SelectItem value="4BHK">4+ BHK</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <label className="text-xs text-muted-foreground">Start Date</label>
              <Input 
                type="date"
                value={formData.startDate}
                onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
              />
            </div>

            <div>
              <label className="text-xs text-muted-foreground">End Date</label>
              <Input 
                type="date"
                value={formData.endDate}
                onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
              />
            </div>
          </div>

          <Button onClick={createAlert} disabled={isLoading} className="w-full gap-2">
            <Plus className="w-4 h-4" />
            {isLoading ? 'Creating...' : 'Create Alert'}
          </Button>
        </div>

        {/* Existing Alerts */}
        {alerts.length > 0 && (
          <div className="space-y-3">
            <h4 className="font-medium text-sm">Your Alerts</h4>
            {alerts.map((alert) => (
              <div 
                key={alert.id} 
                className={`p-3 rounded-lg border ${alert.is_active ? 'bg-card' : 'bg-muted/30 opacity-60'}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-sm truncate">{alert.requirement}</p>
                    <p className="text-xs text-muted-foreground flex items-center gap-1">
                      <MapPin className="w-3 h-3" /> {alert.location}
                    </p>
                    {(alert.min_budget || alert.max_budget) && (
                      <p className="text-xs text-muted-foreground flex items-center gap-1">
                        <IndianRupee className="w-3 h-3" />
                        {alert.min_budget ? `₹${alert.min_budget.toLocaleString()}` : ''}
                        {alert.min_budget && alert.max_budget ? ' - ' : ''}
                        {alert.max_budget ? `₹${alert.max_budget.toLocaleString()}` : ''}
                      </p>
                    )}
                    {alert.matches_found > 0 && (
                      <p className="text-xs text-primary font-medium mt-1">
                        {alert.matches_found} matches found!
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-1">
                    <Button 
                      variant="ghost" 
                      size="icon" 
                      className="h-8 w-8"
                      onClick={() => toggleAlert(alert.id, alert.is_active)}
                    >
                      <Bell className={`w-4 h-4 ${alert.is_active ? 'text-primary' : 'text-muted-foreground'}`} />
                    </Button>
                    <Button 
                      variant="ghost" 
                      size="icon" 
                      className="h-8 w-8 text-destructive"
                      onClick={() => deleteAlert(alert.id)}
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {alerts.length === 0 && (
          <p className="text-center text-sm text-muted-foreground py-4">
            No alerts yet. Create one to get notified about matching properties!
          </p>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default PropertyAlerts;
