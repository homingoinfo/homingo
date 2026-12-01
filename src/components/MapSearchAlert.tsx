import { useState } from 'react';
import { Bell, MapPin, Search, Calendar, IndianRupee, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import LocationAutocompleteInput from '@/components/LocationAutocompleteInput';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

interface MapSearchAlertProps {
  onClose: () => void;
  initialLocation?: string;
}

const getErrorMessage = (error: unknown) =>
  typeof error === 'object' && error !== null && 'message' in error &&
  typeof error.message === 'string'
    ? error.message
    : 'Please try again.';

const MapSearchAlert = ({ onClose, initialLocation = '' }: MapSearchAlertProps) => {
  const [isLoading, setIsLoading] = useState(false);
  const { user } = useAuth();
  const { toast } = useToast();

  const [formData, setFormData] = useState({
    requirement: '',
    location: initialLocation,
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

      toast({ 
        title: '🔔 Alert Created!', 
        description: "We'll notify you when matching properties are listed in this area" 
      });
      onClose();
    } catch (error) {
      console.error('Error creating alert:', error);
      toast({ title: 'Could not create alert', description: getErrorMessage(error), variant: 'destructive' });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="absolute top-3 left-3 z-20 bg-card border border-border rounded-xl shadow-lg p-4 w-[300px] max-h-[85%] overflow-y-auto">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <Bell className="w-5 h-5 text-primary" />
          <h3 className="font-semibold text-sm">Set Property Alert</h3>
        </div>
        <Button variant="ghost" size="icon" className="h-6 w-6" onClick={onClose}>
          <X className="w-4 h-4" />
        </Button>
      </div>

      <div className="space-y-3">
        <div>
          <label className="text-xs text-muted-foreground flex items-center gap-1">
            <Search className="w-3 h-3" /> What are you looking for? *
          </label>
          <Input 
            placeholder="e.g., 2BHK apartment"
            value={formData.requirement}
            onChange={(e) => updateFormField('requirement', e.target.value)}
            aria-required="true"
            aria-invalid={Boolean(formErrors.requirement)}
            className={`h-9 text-sm ${formErrors.requirement ? 'border-destructive ring-1 ring-destructive' : ''}`}
          />
          {formErrors.requirement && <p className="mt-1 text-xs text-destructive">{formErrors.requirement}</p>}
        </div>
        
        <div>
          <label htmlFor="map-search-alert-location" className="text-xs text-muted-foreground flex items-center gap-1">
            <MapPin className="w-3 h-3" /> Location *
          </label>
          <LocationAutocompleteInput
            id="map-search-alert-location"
            placeholder="e.g., Indira Nagar"
            value={formData.location}
            onChange={(location) => updateFormField('location', location)}
            onSelect={(suggestion) => updateFormField('location', suggestion.description)}
            aria-invalid={Boolean(formErrors.location)}
            className={`h-9 text-sm ${formErrors.location ? 'border-destructive ring-1 ring-destructive' : ''}`}
          />
          {formErrors.location && <p className="mt-1 text-xs text-destructive">{formErrors.location}</p>}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="text-xs text-muted-foreground flex items-center gap-1">
              <IndianRupee className="w-3 h-3" /> Min ₹
            </label>
            <Input 
              type="number"
              placeholder="5000"
              value={formData.minBudget}
              min="0"
              onChange={(e) => updateFormField('minBudget', e.target.value)}
              aria-invalid={Boolean(formErrors.minBudget)}
              className={`h-9 text-sm ${formErrors.minBudget ? 'border-destructive ring-1 ring-destructive' : ''}`}
            />
            {formErrors.minBudget && <p className="mt-1 text-xs text-destructive">{formErrors.minBudget}</p>}
          </div>

          <div>
            <label className="text-xs text-muted-foreground">Max ₹</label>
            <Input 
              type="number"
              placeholder="25000"
              value={formData.maxBudget}
              min="0"
              onChange={(e) => updateFormField('maxBudget', e.target.value)}
              aria-invalid={Boolean(formErrors.maxBudget)}
              className={`h-9 text-sm ${formErrors.maxBudget ? 'border-destructive ring-1 ring-destructive' : ''}`}
            />
            {formErrors.maxBudget && <p className="mt-1 text-xs text-destructive">{formErrors.maxBudget}</p>}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="text-xs text-muted-foreground">Property Type</label>
            <Select value={formData.propertyType} onValueChange={(v) => updateFormField('propertyType', v)}>
              <SelectTrigger className={`h-9 text-sm ${formErrors.propertyType ? 'border-destructive ring-1 ring-destructive' : ''}`}>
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
            <label className="text-xs text-muted-foreground">BHK</label>
            <Select value={formData.bhkType} onValueChange={(v) => updateFormField('bhkType', v)}>
              <SelectTrigger className={`h-9 text-sm ${formErrors.bhkType ? 'border-destructive ring-1 ring-destructive' : ''}`}>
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
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="text-xs text-muted-foreground flex items-center gap-1">
              <Calendar className="w-3 h-3" /> From
            </label>
            <Input 
              type="date"
              value={formData.startDate}
              onChange={(e) => updateFormField('startDate', e.target.value)}
              aria-invalid={Boolean(formErrors.startDate)}
              className={`h-9 text-sm ${formErrors.startDate ? 'border-destructive ring-1 ring-destructive' : ''}`}
            />
            {formErrors.startDate && <p className="mt-1 text-xs text-destructive">{formErrors.startDate}</p>}
          </div>

          <div>
            <label className="text-xs text-muted-foreground">Until</label>
            <Input 
              type="date"
              value={formData.endDate}
              onChange={(e) => updateFormField('endDate', e.target.value)}
              aria-invalid={Boolean(formErrors.endDate)}
              className={`h-9 text-sm ${formErrors.endDate ? 'border-destructive ring-1 ring-destructive' : ''}`}
            />
            {formErrors.endDate && <p className="mt-1 text-xs text-destructive">{formErrors.endDate}</p>}
          </div>
        </div>

        <Button onClick={createAlert} disabled={isLoading} className="w-full gap-2" size="sm">
          <Bell className="w-4 h-4" />
          {isLoading ? 'Creating...' : 'Create Alert'}
        </Button>

        <p className="text-xs text-muted-foreground text-center">
          Get notified when matching properties appear
        </p>
      </div>
    </div>
  );
};

export default MapSearchAlert;
