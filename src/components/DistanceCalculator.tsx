import { useState } from "react";
import { MapPin, Building2, Navigation, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import LocationAutocompleteInput, { type PlaceSuggestion } from "@/components/LocationAutocompleteInput";
import { loadGoogleMaps } from "@/lib/googleMaps";

interface Location {
  lat: number;
  lng: number;
  name: string;
}

interface RouteOption {
  distanceKm: number;
  durationSeconds: number;
}

interface RouteSummary {
  fastest: RouteOption;
  shortest: RouteOption;
}

interface GoogleRoutesLibrary {
  Route: {
    computeRoutes(request: {
      origin: { lat: number; lng: number };
      destination: { lat: number; lng: number };
      travelMode: "DRIVING";
      computeAlternativeRoutes: boolean;
      routingPreference: "TRAFFIC_AWARE";
      region: string;
      fields: string[];
    }): Promise<{
      routes?: Array<{ distanceMeters?: number; durationMillis?: number }>;
    }>;
  };
}

const formatTravelTime = (durationSeconds: number): string => {
  const minutes = Math.round(durationSeconds / 60);
  if (minutes < 60) {
    return `${minutes} min`;
  }
  const hours = Math.floor(minutes / 60);
  const remainingMins = minutes % 60;
  return `${hours}h ${remainingMins}m`;
};

const DistanceCalculator = () => {
  const [homeLocation, setHomeLocation] = useState<Location | null>(null);
  const [officeLocation, setOfficeLocation] = useState<Location | null>(null);
  const [homeSearch, setHomeSearch] = useState("");
  const [officeSearch, setOfficeSearch] = useState("");
  const [routes, setRoutes] = useState<RouteSummary | null>(null);
  const [isCalculating, setIsCalculating] = useState(false);
  const [routeError, setRouteError] = useState<string | null>(null);

  const clearHome = () => {
    setHomeLocation(null);
    setHomeSearch("");
    setRoutes(null);
    setRouteError(null);
  };

  const clearOffice = () => {
    setOfficeLocation(null);
    setOfficeSearch("");
    setRoutes(null);
    setRouteError(null);
  };

  const useCurrentLocation = () => {
    if (!navigator.geolocation) {
      setRouteError("Your browser does not support location access.");
      return;
    }
    
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const loc: Location = {
          lat: position.coords.latitude,
          lng: position.coords.longitude,
          name: "Current Location",
        };
        setHomeLocation(loc);
        setHomeSearch("Current Location");
        setRouteError(null);
        setRoutes(null);
      },
      (error) => {
        setRouteError(
          error.code === error.PERMISSION_DENIED
            ? "Location access was denied. Allow location access or enter your home location."
            : "Could not get your current location. Enter it manually and try again."
        );
      }
    );
  };

  const calculateRoute = async () => {
    if (!homeLocation || !officeLocation) return;
    setIsCalculating(true);
    setRouteError(null);
    setRoutes(null);

    try {
      const loaded = await loadGoogleMaps();
      if (!loaded || typeof google === "undefined" || !google.maps?.importLibrary) {
        throw new Error(
          "Google Maps routing is unavailable. Configure a valid VITE_GOOGLE_MAPS_KEY and enable Routes API."
        );
      }

      // The installed Google Maps typings predate the current Routes library.
      const routesLibrary = await google.maps.importLibrary("routes") as unknown as GoogleRoutesLibrary;
      const result = await routesLibrary.Route.computeRoutes({
        origin: { lat: homeLocation.lat, lng: homeLocation.lng },
        destination: { lat: officeLocation.lat, lng: officeLocation.lng },
        travelMode: "DRIVING",
        computeAlternativeRoutes: true,
        routingPreference: "TRAFFIC_AWARE",
        region: "in",
        fields: ["distanceMeters", "durationMillis"],
      });

      const options = (result.routes || []).flatMap((route) => {
        if (route.distanceMeters === undefined || route.durationMillis === undefined) return [];
        return [{ distanceKm: route.distanceMeters / 1000, durationSeconds: route.durationMillis / 1000 }];
      });

      if (options.length === 0) {
        throw new Error("Google Maps returned no usable driving routes.");
      }

      setRoutes({
        fastest: [...options].sort((a, b) => a.durationSeconds - b.durationSeconds)[0],
        shortest: [...options].sort((a, b) => a.distanceKm - b.distanceKm)[0],
      });
    } catch (error) {
      console.error("Google Maps route calculation failed:", error);
      setRouteError(error instanceof Error ? error.message : "Could not calculate a Google Maps route.");
    } finally {
      setIsCalculating(false);
    }
  };

  return (
    <Card className="border-border bg-card">
      <CardHeader className="pb-4">
        <CardTitle className="flex items-center gap-2 text-lg font-semibold text-foreground">
          <Navigation className="h-5 w-5 text-primary" />
          Home to Office Distance
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Home Location */}
        <div className="relative">
          <div className="flex items-center gap-2 mb-2">
            <MapPin className="h-4 w-4 text-primary" />
            <span className="text-sm font-medium text-foreground">Home Location</span>
          </div>
          <div className="flex items-start gap-2">
            <LocationAutocompleteInput
              value={homeSearch}
              onChange={(value) => {
                setHomeSearch(value);
                setHomeLocation(null);
                setRoutes(null);
                setRouteError(null);
              }}
              onSelect={(suggestion: PlaceSuggestion) => {
                setHomeSearch(suggestion.main_text);
                setHomeLocation(
                  suggestion.lat !== undefined && suggestion.lng !== undefined
                    ? { lat: suggestion.lat, lng: suggestion.lng, name: suggestion.description }
                    : null,
                );
                setRoutes(null);
              }}
              placeholder="Search your home area..."
              className="flex-1"
            />
            {homeLocation && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                aria-label="Clear home location"
                className="h-10 w-10 shrink-0 p-0"
                onClick={clearHome}
              >
                <X className="h-4 w-4" />
              </Button>
            )}
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="mt-2 h-7 px-0 text-xs"
            onClick={useCurrentLocation}
          >
            <MapPin className="mr-1 h-3 w-3" />
            Use current location
          </Button>
        </div>

        {/* Office Location */}
        <div className="relative">
          <div className="flex items-center gap-2 mb-2">
            <Building2 className="h-4 w-4 text-primary" />
            <span className="text-sm font-medium text-foreground">Office Location</span>
          </div>
          <div className="flex items-start gap-2">
            <LocationAutocompleteInput
              value={officeSearch}
              onChange={(value) => {
                setOfficeSearch(value);
                setOfficeLocation(null);
                setRoutes(null);
                setRouteError(null);
              }}
              onSelect={(suggestion: PlaceSuggestion) => {
                setOfficeSearch(suggestion.main_text);
                setOfficeLocation(
                  suggestion.lat !== undefined && suggestion.lng !== undefined
                    ? { lat: suggestion.lat, lng: suggestion.lng, name: suggestion.description }
                    : null,
                );
                setRoutes(null);
              }}
              placeholder="Search your office area..."
              className="flex-1"
            />
            {officeLocation && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                aria-label="Clear office location"
                className="h-10 w-10 shrink-0 p-0"
                onClick={clearOffice}
              >
                <X className="h-4 w-4" />
              </Button>
            )}
          </div>
        </div>

        {homeLocation && officeLocation && (
          <Button type="button" onClick={calculateRoute} disabled={isCalculating} className="w-full">
            {isCalculating ? "Finding Google Maps routes..." : "Find fastest & shortest routes"}
          </Button>
        )}

        {routeError && (
          <p role="alert" className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
            {routeError}
          </p>
        )}

        {routes && (
          <div className="grid gap-3 sm:grid-cols-2">
            {[
              { label: "Fastest driving route", route: routes.fastest },
              { label: "Shortest driving route", route: routes.shortest },
            ].map(({ label, route }) => (
              <div key={label} className="rounded-lg border border-primary/20 bg-primary/10 p-4">
                <p className="text-sm font-medium text-foreground">{label}</p>
                <p className="mt-2 text-xl font-bold text-primary">{route.distanceKm.toFixed(1)} km</p>
                <p className="text-sm text-muted-foreground">
                  Google estimate: {formatTravelTime(route.durationSeconds)}
                </p>
              </div>
            ))}
            <p className="text-xs text-muted-foreground sm:col-span-2">
              Routes and travel times are provided by Google Maps for driving and may change with traffic.
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default DistanceCalculator;
