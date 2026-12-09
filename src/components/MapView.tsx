import { useState } from 'react';
import { Property } from '@/types/property';
import OpenStreetMapCanvas from './OpenStreetMapCanvas';
import MapDistanceOverlay from './MapDistanceOverlay';
import MapSearchAlert from './MapSearchAlert';
import { Bell, Loader2, MapPin } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';

interface MapViewProps {
  properties: Property[];
  propertyCount: number;
  userLocation?: { lat: number; lng: number } | null;
  showNearMe?: boolean;
  onBadgeClick?: () => void;
  selectedPropertyId?: string;
  showControls?: boolean;
  initialCenter?: { lat: number; lng: number };
  initialZoom?: number;
  fitProperties?: boolean;
}

const MapView = ({
  properties,
  propertyCount,
  userLocation,
  showNearMe = false,
  onBadgeClick,
  selectedPropertyId,
  showControls = true,
  initialCenter,
  initialZoom = 12,
  fitProperties = true,
}: MapViewProps) => {
  const { toast } = useToast();
  const [showAlertForm, setShowAlertForm] = useState(false);
  const [isLocating, setIsLocating] = useState(false);
  const [locatedUserLocation, setLocatedUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  const mappablePropertyCount = properties.filter(
    (property) =>
      Number.isFinite(property.coordinates?.lat) &&
      Number.isFinite(property.coordinates?.lng),
  ).length;

  const handleLocate = () => {
    if (!navigator.geolocation) {
      toast({
        title: 'Location unavailable',
        description: 'This browser does not support location access.',
        variant: 'destructive',
      });
      return;
    }

    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setIsLocating(false);
        setLocatedUserLocation({ lat: coords.latitude, lng: coords.longitude });
      },
      (error) => {
        setIsLocating(false);
        toast({
          title: 'Could not access location',
          description: error.code === error.PERMISSION_DENIED
            ? 'Allow location access in your browser settings, then try again.'
            : 'Check your device location settings and try again.',
          variant: 'destructive',
        });
      },
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 300_000 },
    );
  };

  const countLabel = mappablePropertyCount > 0
    ? `${mappablePropertyCount} ${mappablePropertyCount === 1 ? 'property' : 'properties'} on map`
    : `No mapped properties (${propertyCount} total)`;

  return (
    <div className="relative isolate z-0 h-full min-h-[280px] w-full overflow-hidden rounded-xl border border-border">
      <OpenStreetMapCanvas
        properties={properties}
        selectedPropertyId={selectedPropertyId}
        userLocation={locatedUserLocation ?? userLocation}
        showNearMe={showNearMe || Boolean(locatedUserLocation)}
        initialCenter={initialCenter}
        initialZoom={initialZoom}
        fitProperties={fitProperties}
        className="absolute inset-0 min-h-0"
      />

      {showControls && (
        <>
          {onBadgeClick ? (
            <button
              type="button"
              onClick={onBadgeClick}
              className="absolute left-3 top-3 z-10 rounded-md bg-background/95 px-3 py-1.5 text-xs font-medium shadow-md"
              aria-live="polite"
            >
              {countLabel}
            </button>
          ) : (
            <div
              className="absolute left-3 top-3 z-10 rounded-md bg-background/95 px-3 py-1.5 text-xs font-medium shadow-md"
              aria-live="polite"
            >
              {countLabel}
            </div>
          )}

          <Button
            variant="secondary"
            size="sm"
            className="absolute right-3 top-3 z-10 gap-1.5 shadow-md sm:right-14"
            onClick={() => setShowAlertForm(true)}
          >
            <Bell className="h-4 w-4" />
            <span className="hidden sm:inline">Set Alert</span>
          </Button>

          <Button
            type="button"
            variant="secondary"
            size="icon"
            className="absolute bottom-12 right-3 z-10 shadow-md"
            aria-label="Show my location"
            title="Show my location"
            onClick={handleLocate}
            disabled={isLocating}
          >
            {isLocating ? <Loader2 className="h-4 w-4 animate-spin" /> : <MapPin className="h-4 w-4" />}
          </Button>

          {showAlertForm && <MapSearchAlert onClose={() => setShowAlertForm(false)} />}
          <MapDistanceOverlay />
        </>
      )}
    </div>
  );
};

export default MapView;
