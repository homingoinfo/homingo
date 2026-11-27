import { useEffect, useState } from 'react';
import { Bookmark } from 'lucide-react';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import MobileNav from '@/components/MobileNav';
import PropertyCard from '@/components/PropertyCard';
import PropertyCardSkeleton from '@/components/PropertyCardSkeleton';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useSavedProperties } from '@/contexts/SavedPropertiesContext';
import { Button } from '@/components/ui/button';
import { properties as staticProperties } from '@/data/properties';
import { supabase } from '@/integrations/supabase/client';
import { Property } from '@/types/property';

const getPropertyType = (propertyType: string): Property['type'] => {
  const type = propertyType.toLowerCase();
  if (type === 'pg') return 'PG';
  if (type === 'hotel') return 'Hotel';
  if (type === 'commercial') return 'Commercial';
  if (type === 'plot') return 'Plot';
  return 'BHK';
};

const Saved = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { savedIds, isLoading, loadError, storageMode, refreshSaved } = useSavedProperties();
  const [databaseProperties, setDatabaseProperties] = useState<Property[]>([]);
  const [isLoadingListings, setIsLoadingListings] = useState(false);
  const [listingError, setListingError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const handleTabChange = (tab: string) => {
    if (tab === 'home') navigate('/');
    else if (tab === 'messaging') navigate('/messages');
    else if (tab === 'notifications') navigate('/notifications');
    else if (tab === 'saved') navigate('/saved');
  };

  useEffect(() => {
    let active = true;
    const staticIds = new Set(staticProperties.map((property) => property.id));
    const databaseIds = [...savedIds].filter((propertyId) => !staticIds.has(propertyId));

    if (!databaseIds.length) {
      setDatabaseProperties([]);
      setListingError(null);
      setIsLoadingListings(false);
      return () => {
        active = false;
      };
    }

    const fetchSavedListings = async () => {
      setIsLoadingListings(true);
      try {
        const { data, error } = await supabase
          .from('properties')
          .select('*')
          .in('id', databaseIds);
        if (error) throw new Error(error.message);

        if (active) {
          setDatabaseProperties((data || []).map((property) => ({
            id: property.id,
            title: property.title,
            location: property.area,
            city: property.city,
            price: Number(property.rent),
            priceUnit: 'mo',
            type: getPropertyType(property.property_type),
            bhk: property.property_type.match(/(\d+)bhk/i)?.[1]
              ? Number(property.property_type.match(/(\d+)bhk/i)?.[1])
              : undefined,
            bedrooms: property.bedrooms || 0,
            bathrooms: property.bathrooms || 0,
            sqft: property.sqft || 0,
            image: property.images?.[0] || 'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?w=600&h=400&fit=crop',
            tenantType: (property.tenant_type || undefined) as Property['tenantType'],
            userId: property.user_id,
            postedDate: property.created_at,
            availableDate: property.available_date || undefined,
            videos: property.videos || [],
          })));
          setListingError(null);
        }
      } catch (error) {
        if (active) {
          setListingError(error instanceof Error ? error.message : 'Could not load saved listings.');
        }
      } finally {
        if (active) setIsLoadingListings(false);
      }
    };

    void fetchSavedListings();
    return () => {
      active = false;
    };
  }, [savedIds, refreshKey]);

  if (!user) {
    return (
      <div className="min-h-screen bg-background pb-16 md:pb-0">
        <Header activeTab="saved" onTabChange={handleTabChange} />
        <main className="container mx-auto px-4 py-12">
          <div className="flex flex-col items-center justify-center text-center">
            <Bookmark className="w-16 h-16 text-muted-foreground mb-4" />
            <h1 className="text-2xl font-bold text-foreground mb-2">Saved Properties</h1>
            <p className="text-muted-foreground mb-6">Please log in to view your saved properties.</p>
            <Button onClick={() => navigate('/auth')}>Log in</Button>
          </div>
        </main>
        <div className="hidden md:block"><Footer /></div>
        <MobileNav activeTab="saved" onTabChange={handleTabChange} />
      </div>
    );
  }

  const savedListings = [
    ...staticProperties.filter((property) => savedIds.has(property.id)),
    ...databaseProperties.filter((property) => savedIds.has(property.id)),
  ];
  const loading = isLoading || isLoadingListings;
  const error = loadError || listingError;

  return (
    <div className="min-h-screen bg-background pb-16 md:pb-0">
      <Header activeTab="saved" onTabChange={handleTabChange} />
      <main className="container mx-auto px-4 py-8">
        <div className="mb-7">
          <p className="text-sm font-medium uppercase tracking-wide text-primary">Your shortlist</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-foreground">Saved properties</h1>
          <p className="mt-1 text-sm text-muted-foreground">Keep the homes you like in one place.</p>
        </div>

        {storageMode === 'local-only' && (
          <div role="status" className="mb-5 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950">
            Saved properties are stored on this device until cloud sync is enabled.
          </div>
        )}

        {error && (
          <div role="alert" className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm">
            <p className="text-destructive">{error}</p>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                void refreshSaved();
                setRefreshKey((key) => key + 1);
              }}
            >
              Retry
            </Button>
          </div>
        )}

        {loading ? (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }, (_, index) => <PropertyCardSkeleton key={index} />)}
          </div>
        ) : savedListings.length ? (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {savedListings.map((property) => (
              <PropertyCard key={property.id} property={property} />
            ))}
          </div>
        ) : !error ? (
          <div className="rounded-xl border border-border bg-card px-6 py-14 text-center">
            <Bookmark className="mx-auto mb-4 h-10 w-10 text-muted-foreground" />
            <h2 className="font-medium text-foreground">No saved properties yet</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Select the heart on a listing to add it to your shortlist.
            </p>
            <Button className="mt-5" variant="outline" onClick={() => navigate('/')}>
              Browse properties
            </Button>
          </div>
        ) : null}
      </main>
      <div className="hidden md:block"><Footer /></div>
      <MobileNav activeTab="saved" onTabChange={handleTabChange} />
    </div>
  );
};

export default Saved;
