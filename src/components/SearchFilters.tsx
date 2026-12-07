import { useState, useRef, useEffect, useCallback } from 'react';
import { loadGoogleMaps } from '@/lib/googleMaps';
import { Navigation, MapPin, Search, Loader2, Crosshair, SlidersHorizontal, FilterX, Building2, Home, LandPlot } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { PropertySortOption, SearchFilters as SearchFiltersType, PropertyType, TenantType } from '@/types/property';
import { indianCities } from '@/data/properties';
import { useToast } from '@/hooks/use-toast';
import MobileViewTabs from './MobileViewTabs';

const MIN_LOCATION_QUERY_LENGTH = 4;

const normalizeLocationText = (value: string) =>
  value
    .toLowerCase()
    .replace(/\bbengaluru\b/g, 'bangalore')
    .replace(/\bbombay\b/g, 'mumbai')
    .replace(/\bmadras\b/g, 'chennai')
    .replace(/\bcalcutta\b/g, 'kolkata')
    .replace(/[,.]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const getLocationMatchScore = (query: string, candidate: string) => {
  const normalizedQuery = normalizeLocationText(query);
  const normalizedCandidate = normalizeLocationText(candidate);
  if (!normalizedQuery || !normalizedCandidate) return 0;
  if (normalizedCandidate === normalizedQuery) return 100;
  if (normalizedCandidate.startsWith(normalizedQuery)) return 90;

  const queryTerms = normalizedQuery.split(' ');
  const matchedTerms = queryTerms.filter((term) => normalizedCandidate.includes(term)).length;
  return matchedTerms === queryTerms.length ? 80 + matchedTerms : matchedTerms;
};

// Indian localities/areas for autocomplete
const indianLocalities = [
  'Koramangala, Bangalore', 'Indiranagar, Bangalore', 'HSR Layout, Bangalore',
  'Whitefield, Bangalore', 'Electronic City, Bangalore', 'MG Road, Bangalore',
  'Jayanagar, Bangalore', 'BTM Layout, Bangalore', 'Marathahalli, Bangalore',
  'Bandra West, Mumbai', 'Andheri East, Mumbai', 'Powai, Mumbai',
  'Juhu, Mumbai', 'Worli, Mumbai', 'Lower Parel, Mumbai',
  'Connaught Place, Delhi', 'Hauz Khas, Delhi', 'Greater Kailash, Delhi',
  'Dwarka, Delhi', 'Vasant Kunj, Delhi',
  'Jubilee Hills, Hyderabad', 'Banjara Hills, Hyderabad', 'Gachibowli, Hyderabad',
  'Hitech City, Hyderabad', 'Madhapur, Hyderabad',
  'Koregaon Park, Pune', 'Hinjewadi, Pune', 'Kharadi, Pune',
  'Viman Nagar, Pune', 'Baner, Pune',
  'Salt Lake, Kolkata', 'Park Street, Kolkata', 'Alipore, Kolkata', 'New Town, Kolkata',
  'Anna Nagar, Chennai', 'T Nagar, Chennai', 'Adyar, Chennai', 'OMR, Chennai', 'Velachery, Chennai',
];

interface SearchFiltersProps {
  filters: SearchFiltersType;
  onFilterChange: (filters: SearchFiltersType) => void;
  onSearch: () => void;
  onNearMeToggle: (enabled: boolean) => void;
  isLocating?: boolean;
  activeView?: 'nearby' | 'map' | 'area';
  onViewChange?: (view: 'nearby' | 'map' | 'area') => void;
  sortBy?: PropertySortOption;
  onSortChange?: (value: PropertySortOption) => void;
}

const isPropertySortOption = (value: string): value is PropertySortOption =>
  value === 'relevance' || value === 'newest' || value === 'price-low' || value === 'price-high' || value === 'available';

const SearchFilters = ({ 
  filters, 
  onFilterChange, 
  onSearch, 
  onNearMeToggle,
  isLocating,
  activeView = 'nearby',
  onViewChange,
  sortBy = 'relevance',
  onSortChange,
}: SearchFiltersProps) => {
  const { toast } = useToast();
  const [locationInput, setLocationInput] = useState('');
  const [suggestions, setSuggestions] = useState<{ description: string; place_id: string; main_text?: string; secondary_text?: string; types?: string[] }[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [isGettingLocation, setIsGettingLocation] = useState(false);

  useEffect(() => {
    setLocationInput(filters.location);
  }, [filters.location]);
  const [userCoordinates, setUserCoordinates] = useState<{ lat: number; lng: number } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const suggestionsRef = useRef<HTMLDivElement>(null);
  const autocompleteServiceRef = useRef<any>(null);
  const googlePlacesInitializationRef = useRef<Promise<void> | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout>>();
  const suggestionRequestRef = useRef(0);
  const suggestionSourceRef = useRef<'static' | 'photon' | 'google'>('static');

  const initializeGooglePlaces = useCallback(() => {
    if (autocompleteServiceRef.current) return Promise.resolve();
    if (!googlePlacesInitializationRef.current) {
      googlePlacesInitializationRef.current = loadGoogleMaps()
        .then((loaded) => {
          if (loaded && (window as any).google?.maps?.places) {
            autocompleteServiceRef.current = new (window as any).google.maps.places.AutocompleteService();
          }
        })
        .catch((error) => console.error('Google Places autocomplete failed to initialize:', error));
    }
    return googlePlacesInitializationRef.current;
  }, []);

  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, []);

  const bhkOptions = ['All', '1 BHK', '2 BHK', '3 BHK', '4+ BHK'];

  const tenantOptions: { id: TenantType; label: string }[] = [
    { id: 'All', label: 'All Tenants' },
    { id: 'bachelors', label: 'Bachelors' },
    { id: 'family', label: 'Family' },
    { id: 'male', label: 'Male' },
    { id: 'female', label: 'Female' },
    { id: 'anyone', label: 'Anyone' },
  ];

  const propertyTypes: { id: PropertyType; label: string }[] = [
    { id: 'PG', label: 'PG' },
    { id: 'Hotel', label: 'Hotel' },
    { id: 'Commercial', label: 'Commercial' },
    { id: 'Plot', label: 'Plot/Land' },
  ];

  const getStaticSuggestions = useCallback((value: string) => {
    return [...indianCities, ...indianLocalities]
      .map((loc) => ({ loc, score: getLocationMatchScore(value, loc) }))
      .filter(({ score }) => score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 8)
      .map(({ loc }) => {
        const parts = loc.split(', ');
        return {
          description: loc,
          place_id: loc,
          main_text: parts[0],
          secondary_text: parts.slice(1).join(', '),
          types: ['locality'],
        };
      });
  }, []);

  const fetchGooglePredictions = useCallback(async (value: string) => {
    if (!autocompleteServiceRef.current || !(window as any).google?.maps?.places) return [];

    return new Promise<{ description: string; place_id: string; main_text?: string; secondary_text?: string; types?: string[] }[]>((resolve) => {
      const timeout = window.setTimeout(() => resolve([]), 1500);
      try {
        autocompleteServiceRef.current.getPlacePredictions(
          {
            input: value,
            componentRestrictions: { country: 'in' },
            types: ['(regions)'],
            location: userCoordinates
              ? new (window as any).google.maps.LatLng(userCoordinates.lat, userCoordinates.lng)
              : undefined,
            radius: userCoordinates ? 30000 : undefined,
          },
          (predictions: any, status: any) => {
            window.clearTimeout(timeout);
            if (status === (window as any).google.maps.places.PlacesServiceStatus.OK && predictions?.length) {
              resolve(
                predictions.map((p: any) => ({
                  description: p.description,
                  place_id: p.place_id,
                  main_text: p.structured_formatting?.main_text || p.description.split(',')[0],
                  secondary_text: p.structured_formatting?.secondary_text || p.description.split(',').slice(1).join(',').trim(),
                  types: p.types || [],
                }))
              );
            } else {
              resolve([]);
            }
          }
        );
      } catch (error) {
        window.clearTimeout(timeout);
        console.error('Google Places autocomplete failed:', error);
        resolve([]);
      }
    });
  }, [userCoordinates]);

  // Use Photon (Komoot) API for better fuzzy/partial word matching than Nominatim
  const fetchPhotonSuggestions = useCallback(async (value: string) => {
    if (!value || value.trim().length < MIN_LOCATION_QUERY_LENGTH) return [];

    try {
      const params = new URLSearchParams({
        q: value,
        limit: '8',
        lang: 'en',
      });

      // Bias results toward user location for nearby suggestions
      if (userCoordinates) {
        params.set('lat', String(userCoordinates.lat));
        params.set('lon', String(userCoordinates.lng));
      }

      const response = await fetch(`https://photon.komoot.io/api/?${params.toString()}`, {
        headers: { Accept: 'application/json' },
      });

      if (!response.ok) return [];

      const data = await response.json();
      if (!data?.features?.length) return [];

      return data.features
        .filter((f: any) => {
          // Only show results from India
          const country = f.properties?.country;
          return country?.toLowerCase() === 'india';
        })
        .map((f: any) => {
          const props = f.properties || {};
          const name = props.name || '';
          const city = props.city || props.county || '';
          const district = props.district || '';
          const state = props.state || '';
          const mainText = name || city;
          const secondaryParts = [...new Set([city, district, state].filter((p) => p && p !== mainText))];
          const secondaryText = secondaryParts.join(', ');
          const description = [mainText, secondaryText].filter(Boolean).join(', ');

          return {
            description,
            place_id: `photon-${f.properties?.osm_id || Math.random()}`,
            main_text: mainText,
            secondary_text: secondaryText,
            types: [props.osm_value || 'locality'],
            relevance: getLocationMatchScore(value, description),
          };
        })
        .filter((suggestion: any) => suggestion.relevance > 0)
        .sort((a: any, b: any) => b.relevance - a.relevance)
        .slice(0, 8)
        .map(({ relevance: _relevance, ...suggestion }: any) => suggestion);
    } catch (error) {
      console.error('Photon autocomplete failed:', error);
      return [];
    }
  }, [userCoordinates]);

  const fetchLocationSuggestions = useCallback((value: string) => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    const query = value.trim();

    if (query.length < MIN_LOCATION_QUERY_LENGTH) {
      suggestionRequestRef.current += 1;
      setSuggestions([]);
      return;
    }

    const requestId = ++suggestionRequestRef.current;
    suggestionSourceRef.current = 'static';
    setSuggestions(getStaticSuggestions(query));

    debounceRef.current = setTimeout(() => {
      void fetchPhotonSuggestions(query).then((results) => {
        if (requestId !== suggestionRequestRef.current || results.length === 0 || suggestionSourceRef.current === 'google') return;
        suggestionSourceRef.current = 'photon';
        setSuggestions(results);
      });

      void initializeGooglePlaces()
        .then(() => fetchGooglePredictions(query))
        .then((results) => {
          if (requestId !== suggestionRequestRef.current || results.length === 0) return;
          suggestionSourceRef.current = 'google';
          setSuggestions(results);
        })
        .catch((error) => console.error('Google Places autocomplete failed:', error));
    }, 300);
  }, [fetchGooglePredictions, fetchPhotonSuggestions, getStaticSuggestions, initializeGooglePlaces]);

  const handleLocationChange = (value: string) => {
    setLocationInput(value);
    fetchLocationSuggestions(value);
    setShowSuggestions(true);
  };

  const handleInputFocus = () => {
    if (locationInput.trim().length >= MIN_LOCATION_QUERY_LENGTH) {
      fetchLocationSuggestions(locationInput);
      setShowSuggestions(true);
    } else {
      // When input is empty, auto-detect location and show nearby suggestions
      setShowSuggestions(true);
      if (!locationInput && navigator.geolocation) {
        setIsGettingLocation(true);
        navigator.geolocation.getCurrentPosition(
          async (position) => {
            const { latitude, longitude } = position.coords;
            setUserCoordinates({ lat: latitude, lng: longitude });

            try {
              const response = await fetch(
                `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}&zoom=14`,
                { headers: { Accept: 'application/json' } }
              );
              if (!response.ok) throw new Error('Geocoding failed');
              const data = await response.json();
              const address = data.address;
              const suburb = address?.suburb || address?.neighbourhood || address?.city_district || '';
              const city = address?.city || address?.town || address?.state_district || '';
              const detectedLocation = suburb && city ? `${suburb}, ${city}` : city || suburb;

              if (detectedLocation) {
                const nearbySuggestions = [
                  {
                    description: `📍 ${detectedLocation} (Your Location)`,
                    place_id: '__current__',
                    main_text: detectedLocation,
                    secondary_text: 'Current location',
                  },
                ];

                const areaSeed = suburb || city || detectedLocation;
                const nearbyResults = await fetchPhotonSuggestions(areaSeed);

                if (nearbyResults.length > 0) {
                  setSuggestions([...nearbySuggestions, ...nearbyResults.slice(0, 5)]);
                } else {
                  const staticNearby = getStaticSuggestions(areaSeed).slice(0, 5);
                  setSuggestions([...nearbySuggestions, ...staticNearby]);
                }
              }
            } catch {
              // Silently fail, user can type manually
            }
            setIsGettingLocation(false);
          },
          () => setIsGettingLocation(false),
          { enableHighAccuracy: false, timeout: 5000, maximumAge: 300000 }
        );
      }
    }
  };

  const handleSelectSuggestion = (suggestion: { description: string; place_id: string; main_text?: string }) => {
    if (suggestion.place_id === '__current__') {
      const cleanName = suggestion.description.replace('📍 ', '').replace(' (Your Location)', '');
      setLocationInput(cleanName);
      setShowSuggestions(false);
      onFilterChange({ ...filters, location: cleanName });
      return;
    }

    setLocationInput(suggestion.description);
    setShowSuggestions(false);

    const searchTerm = suggestion.main_text || suggestion.description.split(',')[0];
    onFilterChange({ ...filters, location: searchTerm.trim() });
  };

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        suggestionsRef.current && !suggestionsRef.current.contains(target) &&
        inputRef.current && !inputRef.current.contains(target)
      ) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener('click', handleClickOutside);
    return () => document.removeEventListener('click', handleClickOutside);
  }, []);

  const handleNearMeClick = () => {
    const newNearMe = !filters.nearMe;
    onFilterChange({ ...filters, nearMe: newNearMe });
    onNearMeToggle(newNearMe);
  };

  const handleUseCurrentLocation = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    setShowSuggestions(false);

    if (!navigator.geolocation) {
      toast({ title: 'Geolocation not supported', description: 'Your browser does not support geolocation', variant: 'destructive' });
      return;
    }

    setIsGettingLocation(true);

    if (navigator.permissions) {
      navigator.permissions.query({ name: 'geolocation' }).then((result) => {
        if (result.state === 'denied') {
          setIsGettingLocation(false);
          toast({ title: 'Location access denied', description: 'Please enable location access in your browser settings', variant: 'destructive' });
          return;
        }
        requestLocation();
      }).catch(() => requestLocation());
    } else {
      requestLocation();
    }

    function requestLocation() {
      navigator.geolocation.getCurrentPosition(
        async (position) => {
          const { latitude, longitude } = position.coords;
          setUserCoordinates({ lat: latitude, lng: longitude });

          try {
            const response = await fetch(
              `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}&zoom=14`,
              { headers: { 'Accept': 'application/json' } }
            );
            if (!response.ok) throw new Error('Geocoding failed');
            const data = await response.json();
            const address = data.address;
            const locationName = address?.suburb || address?.neighbourhood || address?.city_district || '';
            const city = address?.city || address?.town || address?.state_district || '';
            if (locationName && city) {
              setLocationInput(`${locationName}, ${city}`);
              onFilterChange({ ...filters, location: `${locationName}, ${city}` });
            } else if (city) {
              setLocationInput(city);
              onFilterChange({ ...filters, location: city });
            } else {
              setLocationInput(data.display_name?.split(',')[0] || 'Current Location');
            }
            toast({
              title: 'Location detected',
              description: `Found: ${locationName || city || 'Your location'}`,
              duration: 2500,
            });
          } catch (error) {
            console.error('Reverse geocoding error:', error);
            setLocationInput('Current Location');
            toast({
              title: 'Location detected',
              description: 'Using your current coordinates',
              duration: 2500,
            });
          }
          setIsGettingLocation(false);
        },
        (error) => {
          setIsGettingLocation(false);
          console.error('Geolocation error:', error.code, error.message);
          let errorMessage = 'Please enable location access';
          if (error.code === 1) errorMessage = 'Location permission denied. Please allow location access in your browser.';
          else if (error.code === 2) errorMessage = 'Location unavailable. Please try again.';
          else if (error.code === 3) errorMessage = 'Location request timed out. Please try again.';
          toast({ title: 'Could not get location', description: errorMessage, variant: 'destructive' });
        },
        { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 }
      );
    }
  };

  const hasActiveFilters = filters.bhkType !== 'All' || filters.propertyType !== 'All' || filters.tenantType !== 'All' || filters.nearMe;

  const clearFilters = () => {
    onFilterChange({ location: '', bhkType: 'All', propertyType: 'All', tenantType: 'All', nearMe: false });
    setLocationInput('');
  };

  return (
    <div className="sticky top-14 sm:top-16 z-40 border-b border-border bg-background pt-0 pb-4">
      <div className="container mx-auto px-4 space-y-3">
        {/* Row 1: Search bar + Sort */}
        <div className="flex items-center gap-3">
          <div className="relative flex-1">
            <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground z-10" />
            <Input
              ref={inputRef}
              aria-label="Search by area or city"
              placeholder="Search area or city"
              value={locationInput}
              onChange={(e) => handleLocationChange(e.target.value)}
              onFocus={handleInputFocus}
              className="pl-10 pr-10 rounded-lg h-11 border border-border"
            />
            <button
              onClick={(e) => handleUseCurrentLocation(e)}
              disabled={isGettingLocation}
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-md hover:bg-muted transition-colors disabled:opacity-50"
              title="Use current location"
              type="button"
            >
              {isGettingLocation ? (
                <Loader2 className="w-4 h-4 animate-spin text-primary" />
              ) : (
                <Crosshair className="w-4 h-4 text-primary" />
              )}
            </button>

            {/* Autocomplete Suggestions */}
            {showSuggestions && (
              <div ref={suggestionsRef} className="absolute top-full left-0 right-0 mt-1 bg-card border border-border rounded-xl shadow-xl z-50 max-h-[340px] overflow-y-auto">
                <button
                  type="button"
                  onClick={(e) => handleUseCurrentLocation(e)}
                  disabled={isGettingLocation}
                  className="w-full px-4 py-3 text-left text-sm hover:bg-muted transition-colors flex items-center gap-3 border-b border-border text-primary font-medium"
                >
                  {isGettingLocation ? <Loader2 className="w-4 h-4 animate-spin flex-shrink-0" /> : <Crosshair className="w-4 h-4 flex-shrink-0" />}
                  <div>
                    <span className="font-semibold">Use Current Location</span>
                    <p className="text-xs text-muted-foreground font-normal">Detect your area automatically</p>
                  </div>
                </button>
                {suggestions.map((suggestion, index) => {
                  const isEstablishment = suggestion.types?.some(t => ['establishment', 'point_of_interest'].includes(t));
                  const isLocality = suggestion.types?.some(t => ['locality', 'administrative_area_level_1', 'administrative_area_level_2'].includes(t));
                  const IconComponent = isEstablishment ? Building2 : isLocality ? Home : MapPin;

                  return (
                    <button
                      key={suggestion.place_id || index}
                      onClick={() => handleSelectSuggestion(suggestion)}
                      className="w-full px-4 py-3 text-left hover:bg-muted transition-colors flex items-start gap-3 border-b border-border/50 last:border-b-0 last:rounded-b-xl"
                    >
                      <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0 mt-0.5">
                        <IconComponent className="w-4 h-4 text-primary" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-foreground truncate">
                          {suggestion.main_text || suggestion.description.split(',')[0]}
                        </p>
                        {suggestion.secondary_text && (
                          <p className="text-xs text-muted-foreground truncate mt-0.5">
                            {suggestion.secondary_text}
                          </p>
                        )}
                      </div>
                    </button>
                  );
                })}
                {suggestions.length > 0 && (
                  <div className="px-4 py-2 text-[10px] text-muted-foreground/60 text-right border-t border-border/30">
                    Powered by Google Maps
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Sort By - desktop only */}
          <div className="hidden lg:flex items-center gap-2 flex-shrink-0">
            <span className="text-sm text-muted-foreground whitespace-nowrap">Sort By:</span>
            <Select
              value={sortBy}
              onValueChange={(value) => {
                if (isPropertySortOption(value)) onSortChange?.(value);
              }}
            >
              <SelectTrigger aria-label="Sort properties" className="w-[116px] sm:w-[140px] rounded-md border border-border">
                <SelectValue placeholder="Relevance" />
              </SelectTrigger>
              <SelectContent className="bg-popover border border-border shadow-lg z-50">
                <SelectItem value="relevance">Relevance</SelectItem>
                <SelectItem value="newest">Newest First</SelectItem>
                <SelectItem value="price-low">Price: Low to High</SelectItem>
                <SelectItem value="price-high">Price: High to Low</SelectItem>
                <SelectItem value="available">Availability</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Row 2: Filter chips + Search button + View tabs */}
        <div
          role="toolbar"
          aria-label="Property filters; scroll horizontally for more options"
          tabIndex={0}
          className="filter-strip-scroll flex flex-nowrap items-center gap-2 overflow-x-auto overscroll-x-contain pb-1 sm:pb-0 lg:flex-wrap lg:overflow-visible"
        >
          {/* BHK Type Dropdown */}
          <Select value={filters.bhkType} onValueChange={(value) => onFilterChange({ ...filters, bhkType: value, propertyType: value !== 'All' ? 'All' : filters.propertyType })}>
            <SelectTrigger aria-label="Filter by bedrooms" className="w-auto min-w-[120px] shrink-0 whitespace-nowrap rounded-md border border-border h-9 text-sm">
              <SelectValue placeholder="All BHK" />
            </SelectTrigger>
            <SelectContent className="bg-popover border border-border shadow-lg z-50">
              {bhkOptions.map((option) => (
                <SelectItem key={option} value={option}>{option === 'All' ? 'All BHK' : option}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Tenant Type */}
          <Select value={filters.tenantType} onValueChange={(value: TenantType) => onFilterChange({ ...filters, tenantType: value })}>
            <SelectTrigger aria-label="Filter by tenant type" className="w-auto min-w-[130px] shrink-0 whitespace-nowrap rounded-md border border-border h-9 text-sm">
              <SelectValue placeholder="Tenant Type" />
            </SelectTrigger>
            <SelectContent>
              {tenantOptions.map((option) => (
                <SelectItem key={option.id} value={option.id}>{option.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Property type chips */}
          {propertyTypes.map((type) => (
            <button
              key={type.id}
              onClick={() => onFilterChange({ ...filters, propertyType: filters.propertyType === type.id ? 'All' : type.id, bhkType: 'All' })}
              className={`shrink-0 whitespace-nowrap h-9 px-4 rounded-md border text-sm transition-colors ${
                filters.propertyType === type.id
                  ? 'bg-primary text-primary-foreground border-primary shadow-md'
                  : 'border-border text-muted-foreground hover:border-primary/50 hover:text-foreground'
              }`}
            >
              {type.label}
            </button>
          ))}

          {/* Keep availability at the end of the mobile filter row to give location search the full width. */}
          <div className="flex lg:hidden flex-shrink-0">
            <Select
              value={sortBy}
              onValueChange={(value) => {
                if (isPropertySortOption(value)) onSortChange?.(value);
              }}
            >
              <SelectTrigger aria-label="Sort properties" className="w-[112px] rounded-md border border-border h-9 text-sm">
                <SelectValue placeholder="Availability" />
              </SelectTrigger>
              <SelectContent className="bg-popover border border-border shadow-lg z-50">
                <SelectItem value="relevance">Relevance</SelectItem>
                <SelectItem value="newest">Newest First</SelectItem>
                <SelectItem value="price-low">Price: Low to High</SelectItem>
                <SelectItem value="price-high">Price: High to Low</SelectItem>
                <SelectItem value="available">Availability</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Search Button */}
          <Button onClick={onSearch} size="icon" aria-label="Search listings" className="rounded-md h-9 w-9 flex-shrink-0">
            <Search className="w-4 h-4" />
          </Button>

          {onViewChange && (
            <div className="flex-shrink-0">
              <MobileViewTabs activeView={activeView} onViewChange={onViewChange} inline />
            </div>
          )}

          {/* Clear Filters */}
          {hasActiveFilters && (
            <button onClick={clearFilters} aria-label="Clear filters" className="flex-shrink-0 p-2 text-muted-foreground hover:text-foreground transition-colors" title="Clear filters">
              <FilterX className="w-4 h-4" />
            </button>
          )}

          {/* Spacer */}
          <div className="hidden flex-1 lg:block" />
        </div>
      </div>
    </div>
  );
};

export default SearchFilters;
