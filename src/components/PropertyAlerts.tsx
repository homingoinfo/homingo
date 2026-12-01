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

const getErrorMessage = (error: unknown) =>
  typeof error === 'object' && error !== null && 'message' in error &&
  typeof error.message === 'string'
    ? error.message
    : 'Please try again.';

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
  const [formErrors, setFormErrors] = useState<Partial<Record<keyof typeof formData, string>>>({});

  const updateFormField = (field: keyof typeof formData, value: string) => {
    setFormData(previous => ({ ...previous, [field]: value }));
    setFormErrors(previous => ({ ...previous, [field]: undefined }));
  };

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
      setFormErrors({
        requirement: formData.requirement.trim() ? undefined : 'Enter what you are looking for.',
        location: formData.location.trim() ? undefined : 'Enter a location.',
      });
      toast({ title: 'Missing info', description: 'Fill in the highlighted required fields.', variant: 'destructive' });
      return;
    }

    const minBudget = formData.minBudget ? Number(formData.minBudget) : null;
    const maxBudget = formData.maxBudget ? Number(formData.maxBudget) : null;
    const validationErrors: Partial<Record<keyof typeof formData, string>> = {};
    if (minBudget !== null && (!Number.isFinite(minBudget) || minBudget < 0)) {
      validationErrors.minBudget = 'Enter a valid non-negative budget.';
    }
    if (maxBudget !== null && (!Number.isFinite(maxBudget) || maxBudget < 0)) {
      validationErrors.maxBudget = 'Enter a valid non-negative budget.';
    }
    if (minBudget !== null && maxBudget !== null && minBudget > maxBudget) {
      validationErrors.minBudget = 'Minimum budget cannot exceed maximum.';
      validationErrors.maxBudget = 'Maximum budget must be at least the minimum.';
    }
    if (formData.startDate && formData.endDate && formData.endDate < formData.startDate) {
      validationErrors.startDate = 'Start date must be on or before the end date.';
      validationErrors.endDate = 'End date must be on or after the start date.';
    }
    if (Object.keys(validationErrors).length > 0) {
      setFormErrors(validationErrors);
      toast({ title: 'Check the highlighted fields', description: 'Correct the values and try again.', variant: 'destructive' });
      return;
    }

    setIsLoading(true);
    try {
      const { error } = await supabase
        .from('property_alerts')
        .insert({
          user_id: user.id,
          requirement: formData.requirement.trim(),
          location: formData.location.trim(),
          min_budget: minBudget,
          max_budget: maxBudget,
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
      setFormErrors({});
      setIsOpen(false);
      fetchAlerts();
    } catch (error) {
      console.error('Error creating alert:', error);
      toast({ title: 'Could not create alert', description: getErrorMessage(error), variant: 'destructive' });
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
              <label className="text-xs text-muted-foreground">What are you looking for? *</label>
              <Input 
                placeholder="e.g., 2BHK apartment"
                value={formData.requirement}
                onChange={(e) => updateFormField('requirement', e.target.value)}
                aria-required="true"
                aria-invalid={Boolean(formErrors.requirement)}
                className={formErrors.requirement ? 'border-destructive ring-1 ring-destructive' : ''}
              />
              {formErrors.requirement && <p className="mt-1 text-xs text-destructive">{formErrors.requirement}</p>}
            </div>
            
            <div className="col-span-2">
              <label htmlFor="property-alert-location" className="text-xs text-muted-foreground">Location *</label>
              <LocationAutocompleteInput
                id="property-alert-location"
                placeholder="e.g., Indira Nagar, Bangalore"
                value={formData.location}
                onChange={(location) => updateFormField('location', location)}
                onSelect={(suggestion) => updateFormField('location', suggestion.description)}
                aria-invalid={Boolean(formErrors.location)}
                className={formErrors.location ? 'border-destructive ring-1 ring-destructive' : ''}
              />
              {formErrors.location && <p className="mt-1 text-xs text-destructive">{formErrors.location}</p>}
            </div>

            <div>
              <label className="text-xs text-muted-foreground">Min Budget (₹)</label>
              <Input 
                type="number"
                placeholder="10000"
                value={formData.minBudget}
                min="0"
                onChange={(e) => updateFormField('minBudget', e.target.value)}
                aria-invalid={Boolean(formErrors.minBudget)}
                className={formErrors.minBudget ? 'border-destructive ring-1 ring-destructive' : ''}
              />
              {formErrors.minBudget && <p className="mt-1 text-xs text-destructive">{formErrors.minBudget}</p>}
            </div>

            <div>
              <label className="text-xs text-muted-foreground">Max Budget (₹)</label>
              <Input 
                type="number"
                placeholder="50000"
                value={formData.maxBudget}
                min="0"
                onChange={(e) => updateFormField('maxBudget', e.target.value)}
                aria-invalid={Boolean(formErrors.maxBudget)}
                className={formErrors.maxBudget ? 'border-destructive ring-1 ring-destructive' : ''}
              />
              {formErrors.maxBudget && <p className="mt-1 text-xs text-destructive">{formErrors.maxBudget}</p>}
            </div>

            <div>
              <label className="text-xs text-muted-foreground">Property Type</label>
              <Select value={formData.propertyType} onValueChange={(v) => updateFormField('propertyType', v)}>
                <SelectTrigger aria-invalid={Boolean(formErrors.propertyType)}>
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
              <Select value={formData.bhkType} onValueChange={(v) => updateFormField('bhkType', v)}>
                <SelectTrigger aria-invalid={Boolean(formErrors.bhkType)}>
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
                onChange={(e) => updateFormField('startDate', e.target.value)}
                aria-invalid={Boolean(formErrors.startDate)}
                className={formErrors.startDate ? 'border-destructive ring-1 ring-destructive' : ''}
              />
              {formErrors.startDate && <p className="mt-1 text-xs text-destructive">{formErrors.startDate}</p>}
            </div>

            <div>
              <label className="text-xs text-muted-foreground">End Date</label>
              <Input 
                type="date"
                value={formData.endDate}
                onChange={(e) => updateFormField('endDate', e.target.value)}
                aria-invalid={Boolean(formErrors.endDate)}
                className={formErrors.endDate ? 'border-destructive ring-1 ring-destructive' : ''}
              />
              {formErrors.endDate && <p className="mt-1 text-xs text-destructive">{formErrors.endDate}</p>}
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
