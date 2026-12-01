import { lazy, Suspense, useState, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, MapPin } from 'lucide-react';
import Header from '@/components/Header';
import SearchFilters from '@/components/SearchFilters';
import LocationProperties from '@/components/LocationProperties';
import FeaturedProperties from '@/components/FeaturedProperties';
import PropertyGrid from '@/components/PropertyGrid';
import PropertyCard from '@/components/PropertyCard';
import PropertyCardSkeleton from '@/components/PropertyCardSkeleton';
import Footer from '@/components/Footer';
import MobileNav from '@/components/MobileNav';
import MobileViewTabs from '@/components/MobileViewTabs';
import { Button } from '@/components/ui/button';

import { useProperties } from '@/hooks/useProperties';
import { PropertySortOption, SearchFilters as SearchFiltersType } from '@/types/property';
import { useToast } from '@/hooks/use-toast';
import { normalizeCityName } from '@/lib/locations';

const MapView = lazy(() => import('@/components/MapView'));

const popularLocations = [
  'Whitefield',
  'Electronic City',
  'Sarjapur Road',
  'HSR Layout',
  'Koramangala',
  'Marathahalli',
  'Indiranagar',
  'Yelahanka',
];

// Calculate distance between two coordinates in km (Haversine formula)
const getDistanceFromLatLonInKm = (
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number => {
  const R = 6371; // Radius of the earth in km
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
};

const Index = () => {
  const { toast } = useToast();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('home');
  const [activeView, setActiveView] = useState<'nearby' | 'map' | 'area'>('nearby');
  const [selectedMapPropertyId, setSelectedMapPropertyId] = useState<string>();
  const [sortBy, setSortBy] = useState<PropertySortOption>('relevance');
  
  // Fetch properties from Supabase
  const { properties: allProperties, isLoading, error, refetch } = useProperties();
  const [featuredPropertyIds, setFeaturedPropertyIds] = useState<ReadonlySet<string>>(() => new Set());

  const handleTabChange = (tab: string) => {
    setActiveTab(tab);
    if (tab === 'home') {
      setActiveView('nearby');
      navigate('/');
    } else if (tab === 'messaging') navigate('/messages');
    else if (tab === 'notifications') navigate('/notifications');
    else if (tab === 'saved') navigate('/saved');
  };
  const [filters, setFilters] = useState<SearchFiltersType>({
    location: '',
    bhkType: 'All',
    propertyType: 'All',
    tenantType: 'All',
    nearMe: false,
  });
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [isLocating, setIsLocating] = useState(false);

  const filteredProperties = useMemo(() => {
    const filtered = allProperties.filter((property) => {
      // Filter by "Near Me" - 5km radius
      if (filters.nearMe) {
        if (!userLocation || !property.coordinates) return false;
        const distance = getDistanceFromLatLonInKm(
          userLocation.lat,
          userLocation.lng,
          property.coordinates.lat,
          property.coordinates.lng
        );
        if (distance > 5) return false;
      }

      // Filter by location/city
      if (filters.location && !filters.nearMe) {
        const locationMatch = 
          normalizeCityName(property.city).includes(normalizeCityName(filters.location)) ||
          property.location.toLowerCase().includes(filters.location.toLowerCase());
        if (!locationMatch) return false;
      }
      
      // Filter by BHK type
      if (filters.bhkType && filters.bhkType !== 'All') {
        const bhkNum = parseInt(filters.bhkType);
        if (!isNaN(bhkNum) && property.bhk !== bhkNum) {
          return false;
        }
      }
      
      // Filter by property type
      if (filters.propertyType !== 'All' && property.type !== filters.propertyType) {
        return false;
      }
      
      return true;
    });

    // Apply sorting
    const sorted = [...filtered];
    switch (sortBy) {
      case 'price-low':
        sorted.sort((a, b) => a.price - b.price);
        break;
      case 'price-high':
        sorted.sort((a, b) => b.price - a.price);
        break;
      case 'newest':
        sorted.sort((a, b) => {
          const dateA = a.postedDate ? new Date(a.postedDate).getTime() : 0;
          const dateB = b.postedDate ? new Date(b.postedDate).getTime() : 0;
          return dateB - dateA;
        });
        break;
      case 'available':
        sorted.sort((a, b) => {
          const dateA = a.availableDate ? new Date(a.availableDate).getTime() : Infinity;
          const dateB = b.availableDate ? new Date(b.availableDate).getTime() : Infinity;
          return dateA - dateB;
        });
        break;
      default:
        break; // relevance — keep original order
    }

    return sorted;
  }, [filters, userLocation, allProperties, sortBy]);

  const locationProperties = useMemo(() => {
    if (filters.location || filters.nearMe) return filteredProperties;
    return filteredProperties.filter((property) => normalizeCityName(property.city) === 'bengaluru');
  }, [filters.location, filters.nearMe, userLocation, filteredProperties]);

  const handleNearMeToggle = useCallback((enabled: boolean) => {
    if (enabled && !userLocation) {
      setIsLocating(true);
      
      if (!navigator.geolocation) {
        setIsLocating(false);
        setFilters((prev) => ({ ...prev, nearMe: false }));
        toast({
          title: 'Geolocation not supported',
          description: 'Your browser does not support geolocation',
          variant: 'destructive',
        });
        return;
      }

      navigator.geolocation.getCurrentPosition(
        (position) => {
          const { latitude, longitude } = position.coords;
          setUserLocation({ lat: latitude, lng: longitude });
          setIsLocating(false);
          toast({ title: '📍 Showing nearby properties' });
        },
        (error) => {
          console.error('Geolocation error:', error.code, error.message);
          setIsLocating(false);
          setFilters((prev) => ({ ...prev, nearMe: false }));
          
          toast({
            title: 'Location access failed',
            description: 'Please enable location access',
            variant: 'destructive',
          });
        },
        { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 }
      );
    }
  }, [toast, userLocation]);

  const handleSearch = () => {
    toast({
      title: 'Searching...',
      description: `Found ${filteredProperties.length} properties`,
    });
  };

  const scrollToListings = () => {
    setActiveView('nearby');
    window.requestAnimationFrame(() => {
      window.setTimeout(() => {
        document.getElementById('all-properties')?.scrollIntoView({ behavior: 'smooth' });
      }, 0);
    });
  };

  const handlePopularLocation = (location: string) => {
    setFilters((current) => ({ ...current, location, nearMe: false }));
    setActiveView('nearby');
    scrollToListings();
  };

  const handleFeaturedPropertyIdsChange = useCallback((ids: string[]) => {
    setFeaturedPropertyIds(new Set(ids));
  }, []);

  return (
    <div className="min-h-screen bg-background pb-16 lg:pb-0">
      <Header activeTab={activeTab} onTabChange={handleTabChange} onPropertyAdded={refetch} />
      <section className="border-b border-border bg-background">
        <div className="page-container grid gap-8 py-8 sm:py-10 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:gap-14 lg:py-12">
          <div className="max-w-2xl">
            <p className="mb-3 inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-primary">
              <MapPin className="h-4 w-4" aria-hidden="true" />
              Find a place in Bengaluru
            </p>
            <h1 className="max-w-xl text-3xl font-semibold leading-tight tracking-tight text-foreground sm:text-4xl lg:text-[2.75rem]">
              A better way to find your next home.
            </h1>
            <p className="mt-4 max-w-xl text-sm leading-6 text-muted-foreground sm:text-base sm:leading-7">
              Search rental listings by neighborhood, compare the details that matter, and contact property owners directly.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Button onClick={scrollToListings}>
                Explore homes <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
              <Button variant="outline" onClick={() => navigate('/need-roommate')}>
                Find a roommate
              </Button>
            </div>
          </div>
          <div id="popular-locations" className="border-t border-border pt-5 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
            <div className="mb-4">
              <h2 className="text-base font-semibold text-foreground">Explore Bengaluru neighborhoods</h2>
              <p className="mt-1 text-sm text-muted-foreground">Start your search in a locality.</p>
            </div>
            <div className="grid grid-cols-2 gap-x-5 sm:grid-cols-4 lg:grid-cols-2">
              {popularLocations.map((location) => (
                <button
                  key={location}
                  type="button"
                  onClick={() => handlePopularLocation(location)}
                  className="flex items-center justify-between border-b border-border py-3 text-left text-sm font-medium text-foreground transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {location}
                  <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>
      <SearchFilters
        filters={filters}
        onFilterChange={setFilters}
        onSearch={handleSearch}
        onNearMeToggle={handleNearMeToggle}
        isLocating={isLocating}
        activeView={activeView}
        onViewChange={setActiveView}
        sortBy={sortBy}
        onSortChange={setSortBy}
      />

      <main className="container mx-auto px-4 pt-2 pb-6">
        <div className="mb-3 hidden justify-end sm:flex">
          <p className="text-sm text-muted-foreground">
            {filteredProperties.length} {filteredProperties.length === 1 ? 'listing' : 'listings'}
          </p>
        </div>

        {/* Mobile/Tablet View Tabs */}
        <div className="lg:hidden">
          <MobileViewTabs activeView={activeView} onViewChange={setActiveView} />
        </div>

        {error && (
          <div role="alert" className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm">
            <p className="text-destructive">Listings could not be loaded: {error}</p>
            <Button variant="outline" size="sm" onClick={() => void refetch()}>
              Try again
            </Button>
          </div>
        )}

        {/* Map View */}
        {activeView === 'map' && (
          <div className="h-[calc(100vh-280px)] min-h-[320px] mb-6 lg:flex lg:gap-4 lg:h-[75vh]">
            <div
              className="hidden lg:block lg:w-1/2 overflow-y-auto pr-2 space-y-4"
              onScroll={(event) => {
                const list = event.currentTarget;
                const listBounds = list.getBoundingClientRect();
                const visibleCard = Array.from(
                  list.querySelectorAll<HTMLElement>('[data-property-id]')
                ).find((card) => {
                  const cardBounds = card.getBoundingClientRect();
                  return cardBounds.bottom > listBounds.top && cardBounds.top < listBounds.bottom;
                });
                setSelectedMapPropertyId(visibleCard?.dataset.propertyId);
              }}
            >
              {filteredProperties.length > 0 ? (
                filteredProperties.map((property) => (
                  <div key={property.id} data-property-id={property.id}>
                    <PropertyCard property={property} />
                  </div>
                ))
              ) : (
                <div className="text-center py-12 text-muted-foreground">
                  No properties found
                </div>
              )}
            </div>
            <div className="h-full w-full rounded-xl overflow-hidden lg:w-1/2">
              <Suspense fallback={<div role="status" className="h-full animate-pulse rounded-xl bg-muted" />}>
                <MapView
                  properties={filteredProperties}
                  propertyCount={filteredProperties.length}
                  userLocation={userLocation}
                  showNearMe={filters.nearMe}
                  selectedPropertyId={selectedMapPropertyId}
                  onBadgeClick={() => setActiveView('nearby')}
                />
              </Suspense>
            </div>
          </div>
        )}

        {/* Nearby View */}
        {activeView === 'nearby' && (
          <>
            <FeaturedProperties
              properties={filteredProperties}
              onFeaturedPropertyIdsChange={handleFeaturedPropertyIdsChange}
            />
            <div id="all-properties" className="scroll-mt-24">
              {isLoading ? (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 lg:gap-6">
                  {Array.from({ length: 4 }, (_, index) => <PropertyCardSkeleton key={index} />)}
                </div>
              ) : (
                <PropertyGrid
                  properties={filteredProperties}
                  title={filters.location ? `Properties in ${filters.location}` : 'Recently added'}
                  sortBy={sortBy}
                  excludePropertyIds={featuredPropertyIds}
                />
              )}
            </div>
          </>
        )}

        {/* Area View */}
        {activeView === 'area' && (
          <>
            <div className="h-[45vh] min-h-[320px] mb-6">
              <Suspense fallback={<div role="status" className="h-full animate-pulse rounded-xl bg-muted" />}>
                <MapView
                  properties={locationProperties}
                  propertyCount={locationProperties.length}
                  userLocation={userLocation}
                  showNearMe={filters.nearMe}
                />
              </Suspense>
            </div>
            <LocationProperties
              properties={locationProperties}
              title={filters.nearMe && userLocation ? 'Properties Near You (5km)' : 'Properties in Bengaluru'}
            />
          </>
        )}

        {activeView === 'nearby' && (
          <section className="mt-12 border-t border-border py-10 sm:py-12" aria-labelledby="how-homingo-works">
            <div className="grid gap-8 md:grid-cols-[0.8fr_1.2fr] md:gap-12">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.14em] text-primary">A simpler search</p>
                <h2 id="how-homingo-works" className="mt-3 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
                  Find a home with more clarity.
                </h2>
              </div>
              <ol className="grid gap-x-8 sm:grid-cols-3">
                {[
                  ['01', 'Choose a locality', 'Search by neighborhood or use your current location.'],
                  ['02', 'Compare real details', 'Review the photos and information shared by the poster.'],
                  ['03', 'Talk to the owner', 'Send an enquiry or arrange a visit from the listing.'],
                ].map(([number, title, description]) => (
                  <li key={number} className="border-t border-border py-4">
                    <span className="text-xs font-semibold tabular-nums text-primary">{number}</span>
                    <h3 className="mt-3 text-sm font-semibold text-foreground">{title}</h3>
                    <p className="mt-2 text-sm leading-6 text-muted-foreground">{description}</p>
                  </li>
                ))}
              </ol>
            </div>
          </section>
        )}
      </main>

      <Footer />
      <MobileNav activeTab={activeTab} onTabChange={handleTabChange} onPropertyAdded={refetch} />
    </div>
  );
};

export default Index;
