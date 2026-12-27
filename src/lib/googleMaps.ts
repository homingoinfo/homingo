let loadPromise: Promise<boolean> | null = null;

export const loadGoogleMaps = (): Promise<boolean> => {
  if (typeof google !== 'undefined' && google.maps?.places) return Promise.resolve(true);

  if (loadPromise) return loadPromise;

  loadPromise = new Promise<boolean>((resolve) => {
    const key = import.meta.env.VITE_GOOGLE_MAPS_KEY;
    if (!key) {
      console.warn('Google Maps API key not configured; using Photon location suggestions.');
      resolve(false);
      return;
    }

    const script = document.createElement('script');
    script.src = `https://maps.googleapis.com/maps/api/js?key=${key}&libraries=places&loading=async`;
    script.async = true;
    script.defer = true;
    script.onload = () => {
      resolve(true);
    };
    script.onerror = (err) => {
      console.error('Google Maps script failed to load:', err);
      loadPromise = null;
      resolve(false);
    };
    document.head.appendChild(script);
  });

  return loadPromise;
};
