import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Users, MapPin, IndianRupee, Calendar, ArrowUpRight, Loader2 } from 'lucide-react';
import Header from '@/components/Header';
import MobileNav from '@/components/MobileNav';
import { Button } from '@/components/ui/button';
import LocationAutocompleteInput from '@/components/LocationAutocompleteInput';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Card, CardContent } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';

interface RoommateListing {
  id: string;
  title: string;
  headline: string;
  location: string;
  city: string;
  budget: number;
  lookingFor: string;
  posterGender: string | null;
  occupation: string | null;
  posterName: string;
  posterAvatar: string | null;
  bhk: string | null;
  moveInDate: string | null;
  postedAt: string;
  bio: string | null;
}

const roommateGenderLabels: Record<string, string> = {
  male: 'Male',
  female: 'Female',
  any: 'Any',
  anyone: 'Any',
};

const roommateOccupationLabels: Record<string, string> = {
  working: 'Working professional',
  student: 'Student',
  other: 'Other',
};

const NeedRoommate = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState('roommate');
  const [searchLocation, setSearchLocation] = useState('');
  const [genderFilter, setGenderFilter] = useState('all');
  const [roommateListings, setRoommateListings] = useState<RoommateListing[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const handleTabChange = (tab: string) => {
    setActiveTab(tab);
    if (tab === 'home') navigate('/');
    else if (tab === 'messaging') navigate('/messages');
    else if (tab === 'notifications') navigate('/notifications');
    else if (tab === 'saved') navigate('/saved');
    else if (tab === 'roommate') navigate('/need-roommate');
  };

  const fetchRoommateListings = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const { data, error } = await supabase
        .from('properties')
        .select('id, user_id, title, city, area, rent, tenant_type, sharing_type, room_type, bedrooms, available_date, description, created_at')
        .eq('property_type', 'roommate')
        .eq('status', 'active')
        .or('is_hidden.is.null,is_hidden.eq.false')
        .order('created_at', { ascending: false });

      if (error) throw error;

      const ownerIds = [...new Set((data || []).map((property) => property.user_id))];
      let profileSummaries: Array<{
        user_id: string;
        name: string | null;
        avatar_url: string | null;
      }> = [];
      if (ownerIds.length) {
        const { data: summaries, error: profileError } = await supabase.rpc(
          'get_roommate_public_profile_summaries',
          { _user_ids: ownerIds },
        );
        if (profileError) {
          console.warn('Could not load roommate profile summaries:', profileError.message);
        } else {
          profileSummaries = summaries || [];
        }
      }

      const profileById = new Map(profileSummaries.map((profile) => [profile.user_id, profile]));
      setRoommateListings((data || []).map((property) => {
        const lookingFor = property.sharing_type?.toLowerCase() || 'any';
        const bhkMatch = property.title.match(/(\d+)\s*bhk/i);
        const bhk = bhkMatch
          ? `${bhkMatch[1]}BHK`
          : property.bedrooms && property.bedrooms > 0
            ? `${property.bedrooms}BHK`
            : null;
        const headline = `Roommate needed${bhk ? ` · ${bhk}` : ''}`;
        const profile = profileById.get(property.user_id);

        return {
        id: property.id,
        title: property.title,
        headline,
        location: property.area,
        city: property.city,
        budget: Number(property.rent),
        lookingFor,
        posterGender: property.tenant_type,
        occupation: property.room_type ? roommateOccupationLabels[property.room_type] || property.room_type : null,
        posterName: profile?.name || 'Roommate seeker',
        posterAvatar: profile?.avatar_url || null,
        bhk,
        moveInDate: property.available_date,
        postedAt: new Date(property.created_at).toLocaleDateString('en-IN', {
          day: 'numeric',
          month: 'short',
        }),
        bio: property.description,
        };
      }));
    } catch (error) {
      console.error('Could not load roommate listings:', error);
      const message = error instanceof Error ? error.message : 'Please try again.';
      setLoadError(message);
      toast({
        title: 'Could not load roommate listings',
        description: message,
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    void fetchRoommateListings();
  }, [fetchRoommateListings]);

  useEffect(() => {
    const channel = supabase
      .channel('roommate-property-listings')
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'properties',
      }, () => {
        void fetchRoommateListings();
      })
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [fetchRoommateListings]);

  const filteredListings = roommateListings.filter((listing) => {
    const locationMatch = !searchLocation ||
      listing.location.toLowerCase().includes(searchLocation.toLowerCase()) ||
      listing.city.toLowerCase().includes(searchLocation.toLowerCase());
    const genderMatch = genderFilter === 'all'
      || listing.lookingFor === 'any'
      || listing.lookingFor === genderFilter;
    return locationMatch && genderMatch;
  });

  return (
    <div className="min-h-screen bg-background pb-16 lg:pb-0">
      <Header activeTab={activeTab} onTabChange={handleTabChange} />

      <main className="container mx-auto px-4 py-6">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
              <Users className="w-6 h-6 text-primary" />
              Need Roommate
            </h1>
            <p className="text-muted-foreground text-sm mt-1">
              Find your perfect roommate or flatmate
            </p>
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap gap-3 mb-6">
          <div className="relative flex-1 min-w-[200px] max-w-[300px]">
            <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <LocationAutocompleteInput
              placeholder="Search by location..."
              value={searchLocation}
              onChange={setSearchLocation}
              className="pl-10 rounded-lg"
            />
          </div>
          
          <Select value={genderFilter} onValueChange={setGenderFilter}>
            <SelectTrigger className="w-[190px] rounded-lg">
              <SelectValue placeholder="Looking for" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All roommate preferences</SelectItem>
              <SelectItem value="female">Female roommate</SelectItem>
              <SelectItem value="male">Male roommate</SelectItem>
            </SelectContent>
          </Select>

        </div>

        {/* Listings */}
        {isLoading ? (
          <div className="flex items-center justify-center gap-2 py-16 text-sm text-muted-foreground" role="status">
            <Loader2 className="h-5 w-5 animate-spin" />
            Loading roommate listings...
          </div>
        ) : loadError ? (
          <div className="py-16 text-center">
            <p className="text-sm text-destructive">{loadError}</p>
          </div>
        ) : filteredListings.length === 0 ? (
          <div className="text-center py-16">
            <Users className="w-16 h-16 text-muted-foreground/50 mx-auto mb-4" />
            <h2 className="text-xl font-semibold text-foreground mb-2">No roommate listings found</h2>
            <p className="text-muted-foreground">Try a different search or check back later.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredListings.map((listing) => (
              <Card key={listing.id} className="overflow-hidden transition-shadow hover:shadow-md">
                <CardContent className="p-5">
                  <div className="flex items-start gap-3">
                    <Avatar className="h-12 w-12 shrink-0">
                      <AvatarImage src={listing.posterAvatar || undefined} alt={listing.posterName} />
                      <AvatarFallback className="bg-primary/10 font-medium text-primary">
                        {listing.posterName.slice(0, 1).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0 flex-1">
                      <Badge variant="outline" className="mb-1">
                        {listing.posterGender?.toLowerCase() === 'male'
                          ? 'Male · '
                          : listing.posterGender?.toLowerCase() === 'female'
                            ? 'Female · '
                            : ''}
                        Need roommate
                      </Badge>
                      <h3 className="font-semibold leading-snug text-foreground">{listing.headline}</h3>
                      <p className="mt-0.5 truncate text-sm text-muted-foreground">{listing.posterName}</p>
                    </div>
                    <span className="shrink-0 pt-1 text-xs text-muted-foreground">{listing.postedAt}</span>
                  </div>
                  <div className="mt-4 space-y-2 border-t border-border pt-3">
                    {((listing.lookingFor === 'male' || listing.lookingFor === 'female') || listing.occupation) && (
                      <p className="text-sm text-muted-foreground">
                        {listing.lookingFor === 'male' || listing.lookingFor === 'female'
                          ? `Looking for ${roommateGenderLabels[listing.lookingFor]} roommate`
                          : null}
                        {listing.occupation
                          ? `${listing.lookingFor === 'male' || listing.lookingFor === 'female' ? ' · ' : ''}${listing.occupation}`
                          : ''}
                      </p>
                    )}
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <MapPin className="h-4 w-4 shrink-0 text-primary" />
                      <span>{listing.location}, {listing.city}</span>
                    </div>
                    <div className="flex items-center gap-2 text-sm text-foreground">
                      <IndianRupee className="h-4 w-4 shrink-0 text-primary" />
                      <span>₹{listing.budget.toLocaleString('en-IN')}/month</span>
                    </div>
                    {listing.moveInDate && (
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <Calendar className="h-4 w-4 shrink-0 text-primary" />
                        <span>Available {new Date(listing.moveInDate).toLocaleDateString('en-IN')}</span>
                      </div>
                    )}
                  </div>
                  {listing.bio && (
                    <p className="mt-3 line-clamp-2 text-sm text-muted-foreground">{listing.bio}</p>
                  )}
                  <div className="mt-4 flex gap-2">
                    <Button size="sm" className="w-full" onClick={() => navigate(`/property/${listing.id}`)}>
                      <ArrowUpRight className="mr-1 h-4 w-4" />
                      View full listing
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </main>

      <MobileNav activeTab={activeTab} onTabChange={handleTabChange} />
    </div>
  );
};

export default NeedRoommate;
