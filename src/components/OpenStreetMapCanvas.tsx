import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Loader2 } from 'lucide-react';
import { Property } from '@/types/property';
import { formatCityName } from '@/lib/locations';
import { cn } from '@/lib/utils';
import homePinImage from '@/assets/home-pin.png';

interface OpenStreetMapCanvasProps {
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
const INDIA_BOUNDS = L.latLngBounds([6.5, 68.1], [35.7, 97.4]);

const formatPrice = (price: number) => {
  if (price >= 10000000) return `₹${(price / 10000000).toFixed(1)} Cr`;
  if (price >= 100000) return `₹${(price / 100000).toFixed(1)} L`;
  return `₹${price.toLocaleString('en-IN')}`;
};

const OpenStreetMapCanvas = ({
  properties,
  selectedPropertyId,
  userLocation,
  showNearMe = false,
  initialCenter,
  initialZoom = 12,
  fitProperties = true,
  className,
}: OpenStreetMapCanvasProps) => {
  const navigate = useNavigate();
  const mapContainer = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersRef = useRef<Map<string, L.Marker>>(new Map());
  const userMarkerRef = useRef<L.Marker | null>(null);
  const [mapReady, setMapReady] = useState(false);
  const [mapError, setMapError] = useState<string | null>(null);
  const centerLat = initialCenter?.lat ?? DEFAULT_CENTER.lat;
  const centerLng = initialCenter?.lng ?? DEFAULT_CENTER.lng;

  useEffect(() => {
    const markers = markersRef.current;
    if (!mapContainer.current) return;

    try {
      const map = L.map(mapContainer.current, {
        center: [DEFAULT_CENTER.lat, DEFAULT_CENTER.lng],
        zoom: 12,
        maxBounds: INDIA_BOUNDS,
        maxBoundsViscosity: 1,
        zoomControl: false,
        preferCanvas: true,
      });

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>',
      }).addTo(map);
      L.control.zoom({ position: 'topright' }).addTo(map);
      mapRef.current = map;
      setMapReady(true);

      return () => {
        map.remove();
        mapRef.current = null;
        markers.clear();
        userMarkerRef.current = null;
        setMapReady(false);
      };
    } catch (error) {
      console.error('Could not initialize OpenStreetMap:', error);
      setMapError(error instanceof Error ? error.message : 'The map could not be loaded.');
    }
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    map.setView([centerLat, centerLng], initialZoom);
  }, [centerLat, centerLng, initialZoom, mapReady]);

  useEffect(() => {
    const map = mapRef.current;
    const markers = markersRef.current;
    if (!map || !mapReady) return;

    markers.forEach((marker) => marker.remove());
    markers.clear();

    const propertiesWithCoords = properties.filter(
      (property) =>
        Number.isFinite(property.coordinates?.lat) &&
        Number.isFinite(property.coordinates?.lng),
    );

    propertiesWithCoords.forEach((property) => {
      const coordinates = property.coordinates;
      if (!coordinates) return;

      const markerContent = document.createElement('div');
      markerContent.className = 'property-marker';

      const markerImage = document.createElement('img');
      markerImage.src = homePinImage;
      markerImage.alt = '';
      markerContent.appendChild(markerImage);

      const price = document.createElement('span');
      price.textContent = `${formatPrice(property.price)}${property.priceUnit === 'mo' ? '/mo' : ''}`;
      markerContent.appendChild(price);

      const propertyType = document.createElement('span');
      propertyType.textContent = property.bhk ? `${property.bhk} BHK` : property.type;
      markerContent.appendChild(propertyType);

      const marker = L.marker([coordinates.lat, coordinates.lng], {
        icon: L.divIcon({
          className: 'property-marker-icon',
          html: markerContent,
          iconSize: [150, 38],
          iconAnchor: [75, 19],
        }),
        title: property.title,
      }).addTo(map);

      const popupContent = document.createElement('div');
      popupContent.style.cssText = "min-width:220px;font-family:'Manrope',system-ui,sans-serif;";

      if (property.image) {
        const image = document.createElement('img');
        image.src = property.image;
        image.alt = property.title;
        image.style.cssText = 'width:100%;height:100px;object-fit:cover;border-radius:8px;margin-bottom:8px;';
        popupContent.appendChild(image);
      }

      const title = document.createElement('div');
      title.textContent = property.title;
      title.style.cssText = 'font-weight:600;font-size:14px;';
      popupContent.appendChild(title);

      const location = document.createElement('div');
      location.textContent = `${property.location}, ${formatCityName(property.city)}`;
      location.style.cssText = 'font-size:12px;color:#666;';
      popupContent.appendChild(location);

      const popupPrice = document.createElement('div');
      popupPrice.textContent = `${formatPrice(property.price)}${property.priceUnit === 'mo' ? '/mo' : ''}`;
      popupPrice.style.cssText = 'font-weight:700;font-size:16px;color:#287b55;margin-top:4px;';
      popupContent.appendChild(popupPrice);

      if (property.viewsCount !== undefined) {
        const views = document.createElement('div');
        views.textContent = `${property.viewsCount.toLocaleString()} views`;
        views.style.cssText = 'font-size:12px;color:#666;margin-top:4px;';
        popupContent.appendChild(views);
      }

      const viewProperty = document.createElement('button');
      viewProperty.type = 'button';
      viewProperty.textContent = 'View property';
      viewProperty.style.cssText = 'margin-top:10px;padding:8px 12px;border:0;border-radius:8px;background:#287b55;color:white;font-weight:600;cursor:pointer;';
      viewProperty.addEventListener('click', () => navigate(`/property/${encodeURIComponent(property.id)}`));
      popupContent.appendChild(viewProperty);

      marker.bindPopup(popupContent, { offset: L.point(0, -12), maxWidth: 280 });
      markers.set(property.id, marker);
    });

    if (fitProperties && propertiesWithCoords.length > 0 && (!showNearMe || !userLocation)) {
      const bounds = L.latLngBounds(
        propertiesWithCoords.flatMap((property) => property.coordinates
          ? [L.latLng(property.coordinates.lat, property.coordinates.lng)]
          : []),
      );
      if (bounds.isValid()) {
        if (propertiesWithCoords.length === 1) {
          const onlyProperty = propertiesWithCoords[0].coordinates;
          if (onlyProperty) map.setView([onlyProperty.lat, onlyProperty.lng], Math.max(map.getZoom(), 14));
        } else {
          map.fitBounds(bounds, { padding: [60, 60], maxZoom: 16 });
        }
      }
    }
  }, [fitProperties, mapReady, navigate, properties, showNearMe, userLocation]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    userMarkerRef.current?.remove();
    userMarkerRef.current = null;
    if (!userLocation || !showNearMe) return;

    const icon = L.divIcon({
      className: '',
      html: '<div class="user-location-marker" aria-label="Your location"></div>',
      iconSize: [26, 26],
      iconAnchor: [13, 13],
    });
    userMarkerRef.current = L.marker([userLocation.lat, userLocation.lng], { icon })
      .bindPopup('Your location')
      .addTo(map);
    map.panTo([userLocation.lat, userLocation.lng]);
    map.setZoom(14);
  }, [mapReady, showNearMe, userLocation]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !selectedPropertyId) return;

    const marker = markersRef.current.get(selectedPropertyId);
    if (!marker) return;
    marker.openPopup();
    map.panTo(marker.getLatLng());
    map.setZoom(Math.max(map.getZoom(), 14));
  }, [mapReady, properties, selectedPropertyId]);

  return (
    <div className={cn('relative h-full w-full min-h-[280px] overflow-hidden', className)}>
      <div ref={mapContainer} className="absolute inset-0 h-full w-full" />
      {mapError && (
        <div role="alert" className="absolute inset-0 z-[500] flex items-center justify-center bg-background/95 p-4 text-center text-sm text-destructive">
          {mapError}
        </div>
      )}
      {!mapError && !mapReady && (
        <div role="status" className="absolute inset-0 flex items-center justify-center bg-muted/50">
          <Loader2 className="h-5 w-5 animate-spin text-primary" />
          <span className="sr-only">Loading map</span>
        </div>
      )}
      <style>{`
        .leaflet-popup-content-wrapper {
          border-radius: 12px;
          box-shadow: 0 4px 20px rgba(0,0,0,0.15);
        }
        .leaflet-popup-content { margin: 12px; }
        .property-marker-icon { background: transparent; border: 0; }
        .property-marker {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          padding: 4px 8px 4px 4px;
          border-radius: 999px;
          border: 2px solid white;
          box-shadow: 0 4px 12px rgba(0,0,0,0.25);
          cursor: pointer;
          transition: transform 0.2s;
          background: white;
          font-family: 'Manrope', system-ui, sans-serif;
          white-space: nowrap;
        }
        .property-marker img { width: 22px; height: 22px; border-radius: 50%; object-fit: cover; }
        .property-marker span:first-of-type {
          font-size: 11px;
          font-weight: 700;
          color: hsl(150,40%,25%);
          line-height: 1;
        }
        .property-marker span:last-of-type {
          font-size: 10px;
          font-weight: 600;
          color: #666;
          line-height: 1;
          border-left: 1px solid #e5e5e5;
          padding-left: 6px;
        }
        .property-marker:hover { transform: scale(1.1); }
        .user-location-marker {
          width: 20px;
          height: 20px;
          border-radius: 50%;
          border: 3px solid white;
          background: hsl(217, 91%, 60%);
          box-shadow: 0 0 0 8px rgba(59,130,246,0.3);
          animation: user-location-pulse 2s infinite;
        }
        @keyframes user-location-pulse {
          0% { box-shadow: 0 0 0 0 rgba(59,130,246,0.4); }
          70% { box-shadow: 0 0 0 15px rgba(59,130,246,0); }
          100% { box-shadow: 0 0 0 0 rgba(59,130,246,0); }
        }
      `}</style>
    </div>
  );
};

export default OpenStreetMapCanvas;
