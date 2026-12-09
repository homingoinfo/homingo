import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { Property } from '@/types/property';
import { loadGoogleMaps } from '@/lib/googleMaps';
import { cn } from '@/lib/utils';
import homePinImage from '@/assets/home-pin.png';

interface GoogleMapCanvasProps {
  properties: Property[];
  selectedPropertyId?: string;
  userLocation?: { lat: number; lng: number } | null;
  showNearMe?: boolean;
  initialCenter?: { lat: number; lng: number };
  initialZoom?: number;
  fitProperties?: boolean;
  className?: string;
}

const DEFAULT_CENTER = { lat: 12.9716, lng: 77.5946 };
const INDIA_BOUNDS = { north: 35.7, south: 6.5, east: 97.4, west: 68.1 };

const formatPrice = (price: number) => {
  if (price >= 10000000) return `₹${(price / 10000000).toFixed(1)} Cr`;
  if (price >= 100000) return `₹${(price / 100000).toFixed(1)} L`;
  return `₹${price.toLocaleString('en-IN')}`;
};

const GoogleMapCanvas = ({
  properties,
  selectedPropertyId,
  userLocation,
  showNearMe = false,
  initialCenter,
  initialZoom = 12,
  fitProperties = true,
  className,
}: GoogleMapCanvasProps) => {
  const navigate = useNavigate();
  const mapContainer = useRef<HTMLDivElement>(null);
  const mapRef = useRef<google.maps.Map | null>(null);
  const markersRef = useRef<Map<string, google.maps.Marker>>(new Map());
  const popupContentRef = useRef<Map<string, HTMLElement>>(new Map());
  const userMarkerRef = useRef<google.maps.Marker | null>(null);
  const infoWindowRef = useRef<google.maps.InfoWindow | null>(null);
  const [mapReady, setMapReady] = useState(false);
  const [mapError, setMapError] = useState<string | null>(null);
  const centerLat = initialCenter?.lat ?? DEFAULT_CENTER.lat;
  const centerLng = initialCenter?.lng ?? DEFAULT_CENTER.lng;

  useEffect(() => {
    const markers = markersRef.current;
    const popupContents = popupContentRef.current;
    let active = true;

    const initializeMap = async () => {
      try {
        const isGoogleMapsLoaded = await loadGoogleMaps();
        if (!isGoogleMapsLoaded) {
          throw new Error('Google Maps is not configured. Add a valid VITE_GOOGLE_MAPS_KEY and try again.');
        }

        const { Map: GoogleMap } = await google.maps.importLibrary('maps') as google.maps.MapsLibrary;
        if (!active || !mapContainer.current) return;

        const map = new GoogleMap(mapContainer.current, {
          center: { lat: centerLat, lng: centerLng },
          zoom: initialZoom,
          maxZoom: 19,
          restriction: { latLngBounds: INDIA_BOUNDS, strictBounds: true },
          mapTypeControl: false,
          streetViewControl: false,
          fullscreenControl: false,
          zoomControl: true,
        });
        mapRef.current = map;
        infoWindowRef.current = new google.maps.InfoWindow();
        setMapReady(true);
      } catch (error) {
        if (!active) return;
        console.error('Could not initialize Google Maps:', error);
        setMapError(error instanceof Error ? error.message : 'Google Maps could not be loaded.');
      }
    };

    void initializeMap();

    return () => {
      active = false;
      markers.forEach((marker) => {
        google.maps.event.clearInstanceListeners(marker);
        marker.setMap(null);
      });
      markers.clear();
      popupContents.clear();
      if (userMarkerRef.current) {
        userMarkerRef.current.setMap(null);
        userMarkerRef.current = null;
      }
      infoWindowRef.current?.close();
      infoWindowRef.current = null;
      if (mapRef.current) google.maps.event.clearInstanceListeners(mapRef.current);
      mapRef.current = null;
      setMapReady(false);
    };
  }, [centerLat, centerLng, initialZoom]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    markersRef.current.forEach((marker) => {
      google.maps.event.clearInstanceListeners(marker);
      marker.setMap(null);
    });
    markersRef.current.clear();
    popupContentRef.current.clear();

    const propertiesWithCoords = properties.filter(
      (property) =>
        Number.isFinite(property.coordinates?.lat) &&
        Number.isFinite(property.coordinates?.lng),
    );
    const bounds = new google.maps.LatLngBounds();

    propertiesWithCoords.forEach((property) => {
      const coordinates = property.coordinates;
      if (!coordinates) return;

      const marker = new google.maps.Marker({
        map,
        position: coordinates,
        title: `${property.title} · ${formatPrice(property.price)}`,
        icon: {
          url: homePinImage,
          scaledSize: new google.maps.Size(36, 36),
          anchor: new google.maps.Point(18, 34),
        },
      });
      const content = document.createElement('div');
      content.style.cssText = "min-width:220px;font-family:'Manrope',system-ui,sans-serif;";

      if (property.image) {
        const image = document.createElement('img');
        image.src = property.image;
        image.alt = property.title;
        image.style.cssText = 'width:100%;height:100px;object-fit:cover;border-radius:8px;margin-bottom:8px;';
        content.appendChild(image);
      }

      const title = document.createElement('div');
      title.textContent = property.title;
      title.style.cssText = 'font-weight:600;font-size:14px;';
      content.appendChild(title);

      const location = document.createElement('div');
      location.textContent = `${property.location}, ${property.city}`;
      location.style.cssText = 'font-size:12px;color:#666;';
      content.appendChild(location);

      const price = document.createElement('div');
      price.textContent = `${formatPrice(property.price)}${property.priceUnit === 'mo' ? '/mo' : ''}`;
      price.style.cssText = 'font-weight:700;font-size:16px;color:#287b55;margin-top:4px;';
      content.appendChild(price);

      if (property.viewsCount !== undefined) {
        const views = document.createElement('div');
        views.textContent = `${property.viewsCount.toLocaleString()} views`;
        views.style.cssText = 'font-size:12px;color:#666;margin-top:4px;';
        content.appendChild(views);
      }

      const viewProperty = document.createElement('button');
      viewProperty.type = 'button';
      viewProperty.textContent = 'View property';
      viewProperty.style.cssText = 'margin-top:10px;padding:8px 12px;border:0;border-radius:8px;background:#287b55;color:white;font-weight:600;cursor:pointer;';
      viewProperty.addEventListener('click', () => navigate(`/property/${encodeURIComponent(property.id)}`));
      content.appendChild(viewProperty);

      marker.addListener('click', () => {
        infoWindowRef.current?.setContent(content);
        infoWindowRef.current?.open({ map, anchor: marker });
      });
      markersRef.current.set(property.id, marker);
      popupContentRef.current.set(property.id, content);
      bounds.extend(coordinates);
    });

    if (fitProperties && propertiesWithCoords.length > 0 && (!showNearMe || !userLocation)) {
      map.fitBounds(bounds, 60);
      if (propertiesWithCoords.length === 1) {
        map.setZoom(Math.max(map.getZoom() ?? 14, 14));
      }
    }
  }, [fitProperties, mapReady, navigate, properties, showNearMe, userLocation]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    userMarkerRef.current?.setMap(null);
    userMarkerRef.current = null;
    if (!userLocation || !showNearMe) return;

    userMarkerRef.current = new google.maps.Marker({
      map,
      position: userLocation,
      title: 'Your location',
      icon: {
        path: google.maps.SymbolPath.CIRCLE,
        scale: 9,
        fillColor: '#3b82f6',
        fillOpacity: 1,
        strokeColor: '#ffffff',
        strokeWeight: 3,
      },
    });
    map.panTo(userLocation);
    map.setZoom(14);
  }, [mapReady, showNearMe, userLocation]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !selectedPropertyId) return;

    const marker = markersRef.current.get(selectedPropertyId);
    const content = popupContentRef.current.get(selectedPropertyId);
    const position = marker?.getPosition();
    if (!marker || !content || !position) return;

    infoWindowRef.current?.setContent(content);
    infoWindowRef.current?.open({ map, anchor: marker });
    map.panTo(position);
    map.setZoom(Math.max(map.getZoom() ?? 14, 14));
  }, [mapReady, properties, selectedPropertyId]);

  return (
    <div className={cn('relative h-full w-full min-h-[280px] overflow-hidden', className)}>
      <div ref={mapContainer} className="absolute inset-0 h-full w-full" />
      {!mapError && !mapReady && (
        <div role="status" className="absolute inset-0 flex items-center justify-center bg-muted/50">
          <Loader2 className="h-5 w-5 animate-spin text-primary" />
          <span className="sr-only">Loading Google Maps</span>
        </div>
      )}
      {mapError && (
        <div role="alert" className="absolute inset-0 flex items-center justify-center bg-background/95 p-4 text-center text-sm text-destructive">
          {mapError}
        </div>
      )}
    </div>
  );
};

export default GoogleMapCanvas;
