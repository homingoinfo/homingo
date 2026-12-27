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

  const createAlert = async () => {
    if (!user) {
      toast({ title: 'Please sign in', description: 'You need to sign in to create alerts', variant: 'destructive' });
      return;
    }

    if (!formData.requirement.trim() || !formData.location.trim()) {
      toast({ title: 'Missing info', description: 'Please enter what you\'re looking for and location', variant: 'destructive' });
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

      toast({ 
        title: '🔔 Alert Created!', 
        description: "We'll notify you when matching properties are listed in this area" 
      });
      onClose();
    } catch (error) {
      console.error('Error creating alert:', error);
      toast({ title: 'Error', description: 'Failed to create alert', variant: 'destructive' });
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
            <Search className="w-3 h-3" /> What are you looking for?
          </label>
          <Input 
            placeholder="e.g., 2BHK apartment"
            value={formData.requirement}
            onChange={(e) => setFormData({ ...formData, requirement: e.target.value })}
            className="h-9 text-sm"
          />
        </div>
        
        <div>
          <label htmlFor="map-search-alert-location" className="text-xs text-muted-foreground flex items-center gap-1">
            <MapPin className="w-3 h-3" /> Location
          </label>
          <LocationAutocompleteInput
            id="map-search-alert-location"
            placeholder="e.g., Indira Nagar"
            value={formData.location}
            onChange={(location) => setFormData((previous) => ({ ...previous, location }))}
            onSelect={(suggestion) => setFormData((previous) => ({
              ...previous,
              location: suggestion.description,
            }))}
            className="h-9 text-sm"
          />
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
              onChange={(e) => setFormData({ ...formData, minBudget: e.target.value })}
              className="h-9 text-sm"
            />
          </div>

          <div>
            <label className="text-xs text-muted-foreground">Max ₹</label>
            <Input 
              type="number"
              placeholder="25000"
              value={formData.maxBudget}
              onChange={(e) => setFormData({ ...formData, maxBudget: e.target.value })}
              className="h-9 text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="text-xs text-muted-foreground">Property Type</label>
            <Select value={formData.propertyType} onValueChange={(v) => setFormData({ ...formData, propertyType: v })}>
              <SelectTrigger className="h-9 text-sm">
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
            <Select value={formData.bhkType} onValueChange={(v) => setFormData({ ...formData, bhkType: v })}>
              <SelectTrigger className="h-9 text-sm">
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
              onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
              className="h-9 text-sm"
            />
          </div>

          <div>
            <label className="text-xs text-muted-foreground">Until</label>
            <Input 
              type="date"
              value={formData.endDate}
              onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
              className="h-9 text-sm"
            />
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
