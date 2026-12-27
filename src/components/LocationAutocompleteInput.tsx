import { useEffect, useRef, useState, useCallback } from 'react';
import { Input } from '@/components/ui/input';
import { MapPin, Loader2 } from 'lucide-react';
import { loadGoogleMaps } from '@/lib/googleMaps';
import { cn } from '@/lib/utils';

export interface PlaceSuggestion {
  description: string;
  main_text: string;
  secondary_text?: string;
  place_id?: string;
  lat?: number;
  lng?: number;
}

interface PhotonFeature {
  properties?: {
    name?: string;
    street?: string;
    city?: string;
    state?: string;
    country?: string;
    osm_id?: string | number;
  };
  geometry?: { coordinates?: [number, number] };
}

interface PhotonResponse {
  features?: PhotonFeature[];
}

interface LocationAutocompleteInputProps {
  value: string;
  onChange: (value: string) => void;
  onSelect?: (suggestion: PlaceSuggestion) => void;
  placeholder?: string;
  className?: string;
  id?: string;
  'aria-invalid'?: boolean;
  'aria-describedby'?: string;
  disabled?: boolean;
  /** Restrict predictions e.g. {country: "in"} */
  country?: string;
  city?: string;
  locationBias?: { lat: number; lng: number } | null;
}

const LocationAutocompleteInput = ({
  value,
  onChange,
  onSelect,
  placeholder = 'Search location...',
  className,
  id,
  'aria-invalid': ariaInvalid,
  'aria-describedby': ariaDescribedBy,
  disabled,
  country = 'in',
  city,
  locationBias,
}: LocationAutocompleteInputProps) => {
  const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const placesLibraryRef = useRef<google.maps.PlacesLibrary | null>(null);
  const predictionRef = useRef(new Map<string, google.maps.places.PlacePrediction>());
  const sessionTokenRef = useRef<google.maps.places.AutocompleteSessionToken | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const loaded = await loadGoogleMaps();
      if (!loaded || typeof google === 'undefined' || !google.maps?.importLibrary) return;
      try {
        const placesLibrary = await google.maps.importLibrary('places') as google.maps.PlacesLibrary;
        if (!cancelled) placesLibraryRef.current = placesLibrary;
      } catch (error) {
        console.error('Google Places library failed to load:', error);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const fetchGoogle = useCallback(async (input: string): Promise<PlaceSuggestion[]> => {
    const placesLibrary = placesLibraryRef.current;
    if (!placesLibrary) return [];
    try {
      const contextualInput = city && !input.toLowerCase().includes(city.toLowerCase())
        ? `${input}, ${city}`
        : input;
      if (!sessionTokenRef.current) {
        sessionTokenRef.current = new placesLibrary.AutocompleteSessionToken();
      }
      const request: google.maps.places.AutocompleteRequest = {
        input: contextualInput,
        includedRegionCodes: country ? [country.toUpperCase()] : undefined,
        locationBias: locationBias
          ? { center: locationBias, radius: 30000 }
          : undefined,
        region: country?.toUpperCase(),
        sessionToken: sessionTokenRef.current,
      };
      const { suggestions: predictions } =
        await placesLibrary.AutocompleteSuggestion.fetchAutocompleteSuggestions(request);
      predictionRef.current.clear();
      return predictions.flatMap((suggestion) => {
        const prediction = suggestion.placePrediction;
        if (!prediction) return [];
        predictionRef.current.set(prediction.placeId, prediction);
        const description = prediction.text.toString();
        return [{
          description,
          main_text: prediction.mainText?.text || description,
          secondary_text: prediction.secondaryText?.text || undefined,
          place_id: prediction.placeId,
        }];
      });
    } catch (error) {
      console.error('Google Places suggestions failed:', error);
      return [];
    }
  }, [city, country, locationBias]);

  const fetchPhoton = useCallback(async (input: string): Promise<PlaceSuggestion[]> => {
    try {
      const contextualInput = city && !input.toLowerCase().includes(city.toLowerCase())
        ? `${input}, ${city}`
        : input;
      const params = new URLSearchParams({
        q: contextualInput,
        limit: '10',
        lang: 'en',
      });
      if (locationBias) {
        params.set('lat', String(locationBias.lat));
        params.set('lon', String(locationBias.lng));
      }

      const res = await fetch(`https://photon.komoot.io/api/?${params.toString()}`);
      if (!res.ok) return [];
      const data = await res.json() as PhotonResponse;
      return (data.features || [])
        .filter((f) => country !== 'in' || !f.properties?.country || f.properties.country === 'India')
        .map((f) => {
        const p = f.properties || {};
        const main = p.name || p.street || p.city || 'Unknown';
        const secondary = [p.city, p.state, p.country].filter(Boolean).join(', ');
        return {
          description: secondary ? `${main}, ${secondary}` : main,
          main_text: main,
          secondary_text: secondary,
          lat: f.geometry?.coordinates?.[1],
          lng: f.geometry?.coordinates?.[0],
        };
      });
    } catch (error) {
      console.error('Location suggestions failed:', error);
      return [];
    }
  }, [city, country, locationBias]);

  const fetchSuggestions = useCallback((input: string) => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (!input || input.length < 2) {
      setSuggestions([]);
      setOpen(false);
      return;
    }
    setLoading(true);
    debounceRef.current = setTimeout(async () => {
      const [googleResults, photonResults] = await Promise.all([
        fetchGoogle(input),
        fetchPhoton(input),
      ]);
      const seen = new Set(googleResults.map((suggestion) => suggestion.main_text.toLowerCase()));
      const additionalResults = photonResults.filter((suggestion) => {
        const key = suggestion.main_text.toLowerCase();
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
      const results = [...googleResults, ...additionalResults].slice(0, 10);
      setSuggestions(results);
      setOpen(results.length > 0);
      setLoading(false);
    }, 300);
  }, [fetchGoogle, fetchPhoton]);

  const handleChange = (v: string) => {
    onChange(v);
    fetchSuggestions(v);
  };

  const handleSelect = (s: PlaceSuggestion) => {
    onChange(s.main_text);
    onSelect?.(s);
    setOpen(false);
    setSuggestions([]);

    if (s.lat !== undefined && s.lng !== undefined) {
      sessionTokenRef.current = null;
      return;
    }

    const prediction = s.place_id ? predictionRef.current.get(s.place_id) : undefined;
    const resolveWithPhoton = () => fetchPhoton(s.description).then((results) => {
      const selectedResult = results.find(
        (result) => result.main_text.toLowerCase() === s.main_text.toLowerCase()
      ) || results[0];
      if (selectedResult?.lat !== undefined && selectedResult.lng !== undefined) {
        onSelect?.({ ...s, lat: selectedResult.lat, lng: selectedResult.lng });
      }
    });

    if (!prediction) {
      sessionTokenRef.current = null;
      void resolveWithPhoton();
      return;
    }

    void prediction.toPlace().fetchFields({ fields: ['location'] }).then(({ place }) => {
      sessionTokenRef.current = null;
      const coordinates = place.location?.toJSON();
      if (coordinates) {
        onSelect?.({ ...s, lat: coordinates.lat, lng: coordinates.lng });
      } else {
        void resolveWithPhoton();
      }
    }).catch((error: unknown) => {
      sessionTokenRef.current = null;
      console.error('Google Place details failed:', error);
      void resolveWithPhoton();
    });
  };

  return (
    <div ref={containerRef} className="relative">
      <Input
        id={id}
        value={value}
        onChange={(e) => handleChange(e.target.value)}
        onFocus={() => {
          if (suggestions.length > 0) setOpen(true);
          else if (value.length >= 2) fetchSuggestions(value);
        }}
        placeholder={placeholder}
        className={cn('rounded-lg', className)}
        disabled={disabled}
        aria-invalid={ariaInvalid}
        aria-describedby={ariaDescribedBy}
        autoComplete="off"
      />
      {loading && (
        <Loader2 className="absolute right-2 top-1/2 -translate-y-1/2 w-4 h-4 animate-spin text-muted-foreground" />
      )}
      {open && suggestions.length > 0 && (
        <div className="absolute z-50 w-full mt-1 bg-popover border border-border rounded-lg shadow-lg max-h-64 overflow-y-auto">
          {suggestions.map((s, i) => (
            <button
              key={`${s.place_id || s.description}-${i}`}
              type="button"
              onClick={() => handleSelect(s)}
              className="w-full px-3 py-2 text-left text-sm hover:bg-accent transition-colors border-b border-border last:border-0 flex items-start gap-2"
            >
              <MapPin className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
              <div className="min-w-0">
                <div className="font-medium truncate">{s.main_text}</div>
                {s.secondary_text && (
                  <div className="text-xs text-muted-foreground truncate">{s.secondary_text}</div>
                )}
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export default LocationAutocompleteInput;
