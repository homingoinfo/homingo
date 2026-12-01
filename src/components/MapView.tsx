import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { Property } from "@/types/property";
import { formatCityName } from "@/lib/locations";
import homePinImage from "@/assets/home-pin.png";
import MapDistanceOverlay from "./MapDistanceOverlay";
import MapSearchAlert from "./MapSearchAlert";
import { Bell } from "lucide-react";
import { Button } from "@/components/ui/button";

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

// 🇮🇳 India map bounds
const INDIA_BOUNDS: maplibregl.LngLatBoundsLike = [
  [68.1, 6.5], // Southwest
  [97.4, 35.7], // Northeast
];

const MapView = ({ properties, propertyCount, userLocation, showNearMe, onBadgeClick, selectedPropertyId }: MapViewProps) => {
  const navigate = useNavigate();
  const mapContainer = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<Map<string, maplibregl.Marker>>(new Map());
  const activeMarkerRef = useRef<maplibregl.Marker | null>(null);
  const userMarkerRef = useRef<maplibregl.Marker | null>(null);
  const [showAlertForm, setShowAlertForm] = useState(false);
  const mappablePropertyCount = properties.filter(
    (property) =>
      Number.isFinite(property.coordinates?.lat) &&
      Number.isFinite(property.coordinates?.lng)
  ).length;

  // Initialize map
  useEffect(() => {
    if (!mapContainer.current || mapRef.current) return;

    const map = new maplibregl.Map({
      container: mapContainer.current,
      style: "https://tiles.openfreemap.org/styles/liberty",
      center: [77.5946, 12.9716], // Bangalore
      zoom: 14,
      pitch: 0,
      bearing: 0,
      maxBounds: INDIA_BOUNDS,
    });
    mapRef.current = map;

    // Prevent world duplication
    map.setRenderWorldCopies(false);

    // Zoom-only navigation control
    map.addControl(
      new maplibregl.NavigationControl({
        showCompass: false,
        showZoom: true,
      }),
      "top-right",
    );

    // Geolocate control
    map.addControl(
      new maplibregl.GeolocateControl({
        positionOptions: { enableHighAccuracy: true },
        trackUserLocation: true,
      }),
      "top-right",
    );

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
      const el = document.createElement("div");
      el.innerHTML = `
        <div style="
          background: hsl(217, 91%, 60%);
          width: 20px;
          height: 20px;
          border-radius: 50%;
          border: 3px solid white;
          box-shadow: 0 0 0 8px rgba(59,130,246,0.3);
          animation: pulse 2s infinite;
        "></div>
      `;

      userMarkerRef.current = new maplibregl.Marker({ element: el })
        .setLngLat([userLocation.lng, userLocation.lat])
        .setPopup(
          new maplibregl.Popup({ offset: 25 }).setHTML(
            `<div style="font-family:'Inter',sans-serif;font-weight:600;">Your Location</div>`,
          ),
        )
        .addTo(mapRef.current);

      mapRef.current.flyTo({
        center: [userLocation.lng, userLocation.lat],
        zoom: 14,
        duration: 1200,
      });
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

      const el = document.createElement("div");
      const bhkLabel = property.bhk ? `${property.bhk} BHK` : property.type;
      el.innerHTML = `
        <div class="property-marker" style="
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
        ">
          <img src="${homePinImage}" alt="" style="
            width: 22px;
            height: 22px;
            border-radius: 50%;
            object-fit: cover;
          " />
          <span style="font-size:11px;font-weight:700;color:hsl(150,40%,25%);line-height:1;">
            ${formatPrice(property.price)}${property.priceUnit === "mo" ? "/mo" : ""}
          </span>
          <span style="font-size:10px;font-weight:600;color:#666;line-height:1;border-left:1px solid #e5e5e5;padding-left:6px;">
            ${bhkLabel}
          </span>
        </div>
      `;

      el.addEventListener("mouseenter", () => {
        const container = el.querySelector("div");
        if (container) container.style.transform = "scale(1.2)";
      });

      el.addEventListener("mouseleave", () => {
        const container = el.querySelector("div");
        if (container) container.style.transform = "scale(1)";
      });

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

      const marker = new maplibregl.Marker({ element: el })
        .setLngLat([property.coordinates.lng, property.coordinates.lat])
        .setPopup(new maplibregl.Popup({ offset: 25, maxWidth: "280px" }).setDOMContent(popupContent))
        .addTo(mapRef.current);

      markersRef.current.set(property.id, marker);
    });

    if (!showNearMe || !userLocation) {
      if (propertiesWithCoords.length > 0) {
        const bounds = new maplibregl.LngLatBounds();
        propertiesWithCoords.forEach((p) => p.coordinates && bounds.extend([p.coordinates.lng, p.coordinates.lat]));

        mapRef.current.fitBounds(bounds, {
          padding: 60,
          maxZoom: 16,
          duration: 1000,
        });
      }
    }
  }, [properties, showNearMe, userLocation, navigate]);

  useEffect(() => {
    if (!selectedPropertyId || !mapRef.current) return;

    const marker = markersRef.current.get(selectedPropertyId);
    if (activeMarkerRef.current && activeMarkerRef.current !== marker) {
      activeMarkerRef.current.getPopup().remove();
    }

    if (!marker) {
      activeMarkerRef.current = null;
      return;
    }

    activeMarkerRef.current = marker;
    if (!marker.getPopup().isOpen()) marker.togglePopup();
    mapRef.current.easeTo({
      center: marker.getLngLat(),
      zoom: Math.max(mapRef.current.getZoom(), 9),
      duration: 250,
    });
  }, [selectedPropertyId, properties]);

  return (
    <div className="relative w-full h-full min-h-[280px] rounded-xl overflow-hidden border border-border">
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

      {/* Map Search Alert Form */}
      {showAlertForm && (
        <MapSearchAlert onClose={() => setShowAlertForm(false)} />
      )}
      
      {/* Distance Calculator Overlay */}
      <MapDistanceOverlay />

      <style>{`
        .maplibregl-popup-content {
          border-radius: 12px;
          box-shadow: 0 4px 20px rgba(0,0,0,0.15);
          padding: 12px;
        }
        .maplibregl-popup-tip {
          border-top-color: white;
        }
        .maplibregl-ctrl-attrib,
        .maplibregl-ctrl-logo {
          display: none !important;
        }
        @keyframes pulse {
          0% { box-shadow: 0 0 0 0 rgba(59,130,246,0.4); }
          70% { box-shadow: 0 0 0 15px rgba(59,130,246,0); }
          100% { box-shadow: 0 0 0 0 rgba(59,130,246,0); }
        }
        @keyframes markerPulse {
          0% { 
            box-shadow: 0 4px 12px rgba(0,0,0,0.3), 0 0 0 0 rgba(74, 124, 89, 0.4);
          }
          50% { 
            box-shadow: 0 4px 12px rgba(0,0,0,0.3), 0 0 0 8px rgba(74, 124, 89, 0);
          }
          100% { 
            box-shadow: 0 4px 12px rgba(0,0,0,0.3), 0 0 0 0 rgba(74, 124, 89, 0.4);
          }
        }
        .property-marker:hover {
          animation: none !important;
          transform: scale(1.2);
        }
      `}</style>
    </div>
  );
};

export default MapView;
