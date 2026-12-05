import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Property } from "@/types/property";
import { formatCityName } from "@/lib/locations";
import homePinImage from "@/assets/home-pin.png";
import MapDistanceOverlay from "./MapDistanceOverlay";
import MapSearchAlert from "./MapSearchAlert";
import { Bell, Loader2, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";

interface MapViewProps {
  properties: Property[];
  propertyCount: number;
  userLocation?: { lat: number; lng: number } | null;
  showNearMe?: boolean;
  onBadgeClick?: () => void;
  selectedPropertyId?: string;
}

const formatPrice = (price: number) => {
  if (price >= 10000000) {
    return `₹${(price / 10000000).toFixed(1)} Cr`;
  } else if (price >= 100000) {
    return `₹${(price / 100000).toFixed(1)} L`;
  }
  return `₹${price.toLocaleString("en-IN")}`;
};

const INDIA_BOUNDS = L.latLngBounds([6.5, 68.1], [35.7, 97.4]);

const MapView = ({ properties, propertyCount, userLocation, showNearMe, onBadgeClick, selectedPropertyId }: MapViewProps) => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const mapContainer = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersRef = useRef<Map<string, L.Marker>>(new Map());
  const activeMarkerRef = useRef<L.Marker | null>(null);
  const userMarkerRef = useRef<L.Marker | null>(null);
  const [showAlertForm, setShowAlertForm] = useState(false);
  const [isLocating, setIsLocating] = useState(false);
  const mappablePropertyCount = properties.filter(
    (property) =>
      Number.isFinite(property.coordinates?.lat) &&
      Number.isFinite(property.coordinates?.lng)
  ).length;

  // Initialize map
  useEffect(() => {
    if (!mapContainer.current || mapRef.current) return;

    const map = L.map(mapContainer.current, {
      center: [12.9716, 77.5946],
      zoom: 12,
      maxBounds: INDIA_BOUNDS,
      maxBoundsViscosity: 1,
      zoomControl: false,
      preferCanvas: true,
    });
    mapRef.current = map;

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>',
    }).addTo(map);
    L.control.zoom({ position: "topright" }).addTo(map);

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Handle user location
  useEffect(() => {
    if (!mapRef.current) return;

    userMarkerRef.current?.remove();
    userMarkerRef.current = null;

    if (userLocation && showNearMe) {
      const locationIcon = L.divIcon({
        className: "",
        html: '<div class="user-location-marker" aria-label="Your location"></div>',
        iconSize: [26, 26],
        iconAnchor: [13, 13],
      });

      userMarkerRef.current = L.marker([userLocation.lat, userLocation.lng], { icon: locationIcon })
        .bindPopup("Your Location")
        .addTo(mapRef.current);

      mapRef.current.flyTo([userLocation.lat, userLocation.lng], 14, { duration: 1.2 });
    }
  }, [userLocation, showNearMe]);

  useEffect(() => {
    if (!mapRef.current) return;

    markersRef.current.forEach((marker) => marker.remove());
    markersRef.current.clear();
    activeMarkerRef.current = null;

    const propertiesWithCoords = properties.filter(
      (property) =>
        Number.isFinite(property.coordinates?.lat) &&
        Number.isFinite(property.coordinates?.lng)
    );

    propertiesWithCoords.forEach((property) => {
      if (
        !property.coordinates ||
        !Number.isFinite(property.coordinates.lat) ||
        !Number.isFinite(property.coordinates.lng)
      ) return;

      const markerContent = document.createElement("div");
      const bhkLabel = property.bhk ? `${property.bhk} BHK` : property.type;
      markerContent.className = "property-marker";

      const markerImage = document.createElement("img");
      markerImage.src = homePinImage;
      markerImage.alt = "";
      markerContent.appendChild(markerImage);

      const markerPrice = document.createElement("span");
      markerPrice.textContent = `${formatPrice(property.price)}${property.priceUnit === "mo" ? "/mo" : ""}`;
      markerContent.appendChild(markerPrice);

      const markerType = document.createElement("span");
      markerType.textContent = bhkLabel;
      markerContent.appendChild(markerType);

      const popupContent = document.createElement("div");
      popupContent.style.minWidth = "220px";
      popupContent.style.fontFamily = "'Manrope',system-ui,sans-serif";

      if (property.image) {
        const image = document.createElement("img");
        image.src = property.image;
        image.alt = property.title;
        image.style.cssText = "width:100%;height:100px;object-fit:cover;border-radius:8px;margin-bottom:8px;";
        popupContent.appendChild(image);
      }

      const title = document.createElement("div");
      title.textContent = property.title;
      title.style.cssText = "font-weight:600;font-size:14px;";
      popupContent.appendChild(title);

      const location = document.createElement("div");
      location.textContent = `${property.location}, ${formatCityName(property.city)}`;
      location.style.cssText = "font-size:12px;color:#666;";
      popupContent.appendChild(location);

      const price = document.createElement("div");
      price.textContent = `${formatPrice(property.price)}${property.priceUnit === "mo" ? "/mo" : ""}`;
      price.style.cssText = "font-weight:700;font-size:16px;color:hsl(150,40%,30%);margin-top:4px;";
      popupContent.appendChild(price);

      if (property.viewsCount !== undefined) {
        const views = document.createElement("div");
        views.textContent = `${property.viewsCount.toLocaleString()} views`;
        views.style.cssText = "font-size:12px;color:#666;margin-top:4px;";
        popupContent.appendChild(views);
      }

      const viewProperty = document.createElement("button");
      viewProperty.type = "button";
      viewProperty.textContent = "View property";
      viewProperty.style.cssText = "margin-top:10px;padding:8px 12px;border:0;border-radius:8px;background:#287b55;color:white;font-weight:600;cursor:pointer;";
      viewProperty.addEventListener("click", () => navigate(`/property/${encodeURIComponent(property.id)}`));
      popupContent.appendChild(viewProperty);

      const markerIcon = L.divIcon({
        className: "",
        html: markerContent,
        iconSize: [150, 38],
        iconAnchor: [75, 19],
      });
      const marker = L.marker([property.coordinates.lat, property.coordinates.lng], { icon: markerIcon })
        .bindPopup(popupContent, { offset: L.point(0, -12), maxWidth: 280 })
        .addTo(mapRef.current);

      markersRef.current.set(property.id, marker);
    });

    if (!showNearMe || !userLocation) {
      if (propertiesWithCoords.length > 0) {
        const bounds = L.latLngBounds(
          propertiesWithCoords.flatMap((property) => property.coordinates
            ? [L.latLng(property.coordinates.lat, property.coordinates.lng)]
            : [])
        );
        if (bounds.isValid()) mapRef.current.fitBounds(bounds, { padding: [60, 60], maxZoom: 16 });
      }
    }
  }, [properties, showNearMe, userLocation, navigate]);

  useEffect(() => {
    if (!selectedPropertyId || !mapRef.current) return;

    const marker = markersRef.current.get(selectedPropertyId);
    if (activeMarkerRef.current && activeMarkerRef.current !== marker) {
      activeMarkerRef.current.closePopup();
    }

    if (!marker) {
      activeMarkerRef.current = null;
      return;
    }

    activeMarkerRef.current = marker;
    if (!marker.getPopup()?.isOpen()) marker.openPopup();
    mapRef.current.flyTo(marker.getLatLng(), Math.max(mapRef.current.getZoom(), 9), { duration: 0.25 });
  }, [selectedPropertyId, properties]);

  const handleLocate = () => {
    if (!navigator.geolocation) {
      toast({ title: "Location unavailable", description: "This browser does not support location access.", variant: "destructive" });
      return;
    }

    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setIsLocating(false);
        const map = mapRef.current;
        if (!map) return;

        userMarkerRef.current?.remove();
        const icon = L.divIcon({
          className: "",
          html: '<div class="user-location-marker" aria-label="Your location"></div>',
          iconSize: [26, 26],
          iconAnchor: [13, 13],
        });
        userMarkerRef.current = L.marker([coords.latitude, coords.longitude], { icon })
          .bindPopup("Your Location")
          .addTo(map);
        map.flyTo([coords.latitude, coords.longitude], 14, { duration: 0.8 });
      },
      (error) => {
        setIsLocating(false);
        toast({
          title: "Could not access location",
          description: error.code === error.PERMISSION_DENIED
            ? "Allow location access in your browser settings, then try again."
            : "Check your device location settings and try again.",
          variant: "destructive",
        });
      },
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 300_000 }
    );
  };

  return (
    <div className="relative isolate z-0 w-full h-full min-h-[280px] rounded-xl overflow-hidden border border-border">
      <div ref={mapContainer} className="absolute inset-0 w-full h-full" />
      <div
        className="absolute top-3 left-3 z-10 rounded-md bg-background/95 px-3 py-1.5 text-xs font-medium shadow-md"
        aria-live="polite"
      >
        {mappablePropertyCount > 0
          ? `${mappablePropertyCount} ${mappablePropertyCount === 1 ? "property" : "properties"} on map`
          : `No mapped properties (${propertyCount} total)`}
      </div>
      
      {/* Alert Button */}
      <Button
        variant="secondary"
        size="sm"
        className="absolute top-3 right-14 z-10 gap-1.5 shadow-md"
        onClick={() => setShowAlertForm(true)}
      >
        <Bell className="w-4 h-4" />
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

      {/* Map Search Alert Form */}
      {showAlertForm && (
        <MapSearchAlert onClose={() => setShowAlertForm(false)} />
      )}
      
      {/* Distance Calculator Overlay */}
      <MapDistanceOverlay />

      <style>{`
        .leaflet-popup-content-wrapper {
          border-radius: 12px;
          box-shadow: 0 4px 20px rgba(0,0,0,0.15);
        }
        .leaflet-popup-content {
          margin: 12px;
        }
        .property-marker-icon {
          background: transparent;
          border: 0;
        }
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
          font-family: 'Inter', sans-serif;
          white-space: nowrap;
        }
        .property-marker img {
          width: 22px;
          height: 22px;
          border-radius: 50%;
          object-fit: cover;
        }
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
        .property-marker:hover {
          transform: scale(1.2);
        }
        .user-location-marker {
          width: 20px;
          height: 20px;
          border-radius: 50%;
          border: 3px solid white;
          background: hsl(217, 91%, 60%);
          box-shadow: 0 0 0 8px rgba(59,130,246,0.3);
          animation: pulse 2s infinite;
        }
        @keyframes pulse {
          0% { box-shadow: 0 0 0 0 rgba(59,130,246,0.4); }
          70% { box-shadow: 0 0 0 15px rgba(59,130,246,0); }
          100% { box-shadow: 0 0 0 0 rgba(59,130,246,0); }
        }
      `}</style>
    </div>
  );
};

export default MapView;
