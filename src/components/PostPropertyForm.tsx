import { useCallback, useEffect, useRef, useState } from 'react';
import { X, MapPin, Upload, Plus, Video, Trash2, Calendar, Loader2, LogIn, Star, Sparkles, AlertCircle } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { useToast } from '@/hooks/use-toast';
import { indianCities } from '@/data/properties';
import { format } from 'date-fns';
import { Calendar as CalendarComponent } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';
import { addWatermark } from '@/lib/watermark';
import { useAuth } from '@/contexts/AuthContext';
import { useNavigate } from 'react-router-dom';
import { Slider } from '@/components/ui/slider';
import { usePremiumAccess } from '@/hooks/usePremiumAccess';
import { usePremiumLimits } from '@/hooks/usePremiumLimits';
import { PREMIUM_COMING_SOON } from '@/data/premiumPlans';
import LocationAutocompleteInput, { type PlaceSuggestion } from '@/components/LocationAutocompleteInput';
import { compressVideoFile } from '@/lib/videoCompression';


interface PostPropertyFormProps {
  isOpen: boolean;
  onClose: () => void;
  onPropertyAdded?: () => void;
  onDraftSaved?: (draftId: string) => void;
  draftId?: string | null;
}

type RequiredField = 'title' | 'propertyType' | 'tenantType' | 'rent' | 'city' | 'area' | 'contactNumber' | 'images';
type FieldErrors = Partial<Record<RequiredField, string>> & { roommateLookingFor?: string };
type PropertyFormData = {
  title: string;
  propertyType: string;
  furnishing: string;
  tenantType: string;
  rent: string;
  securityDeposit: string;
  dailyRent: string;
  city: string;
  area: string;
  address: string;
  bedrooms: string;
  bathrooms: string;
  sqft: string;
  description: string;
  contactNumber: string;
  sharingType: string;
  mealIncluded: string;
  roomType: string;
  starRating: string;
  plotArea: string;
  facing: string;
  isFeatured: boolean;
};
type SavedDraft = { id: string; videoPaths: string[] };

const PG_PROPERTY_TYPES = [
  { value: 'pg_boys', label: 'Boys PG', tenantType: 'boys' },
  { value: 'pg_girls', label: 'Girls PG', tenantType: 'girls' },
  { value: 'pg_co_living', label: 'Co-living', tenantType: 'co_living' },
];

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const getDraftErrorMessage = (error: unknown) => {
  if (isRecord(error) && error.code === 'PGRST205') {
    return 'Supabase cannot find property_drafts in its API schema. Apply its migration or refresh the schema cache.';
  }
  if (error instanceof Error) return error.message;
  if (isRecord(error) && typeof error.message === 'string') return error.message;
  return 'Check your connection and try again.';
};

const INITIAL_FORM_DATA: PropertyFormData = {
  title: '',
  propertyType: '',
  furnishing: '',
  tenantType: '',
  rent: '',
  securityDeposit: '',
  dailyRent: '',
  city: '',
  area: '',
  address: '',
  bedrooms: '',
  bathrooms: '',
  sqft: '',
  description: '',
  contactNumber: '',
  sharingType: '',
  mealIncluded: '',
  roomType: '',
  starRating: '',
  plotArea: '',
  facing: '',
  isFeatured: false,
};

const restoreFormData = (value: unknown): PropertyFormData => {
  const saved = isRecord(value) ? value : {};
  const readString = (key: keyof PropertyFormData) =>
    typeof saved[key] === 'string' ? saved[key] : '';
  const savedPropertyType = readString('propertyType');
  const savedTenantType = readString('tenantType').toLowerCase();
  const legacyPgTenantType = savedTenantType === 'male' ? 'boys' : savedTenantType === 'female' ? 'girls' : savedTenantType;
  const restoredPgPropertyType = PG_PROPERTY_TYPES.find((type) => type.tenantType === legacyPgTenantType)?.value;

  return {
    title: readString('title'),
    propertyType: savedPropertyType === 'pg' ? restoredPgPropertyType || 'pg' : savedPropertyType,
    furnishing: readString('furnishing'),
    tenantType: readString('tenantType'),
    rent: readString('rent'),
    securityDeposit: readString('securityDeposit'),
    dailyRent: readString('dailyRent'),
    city: readString('city'),
    area: readString('area'),
    address: readString('address'),
    bedrooms: readString('bedrooms'),
    bathrooms: readString('bathrooms'),
    sqft: readString('sqft'),
    description: readString('description'),
    contactNumber: readString('contactNumber'),
    sharingType: readString('sharingType'),
    mealIncluded: readString('mealIncluded'),
    roomType: readString('roomType'),
    starRating: readString('starRating'),
    plotArea: readString('plotArea'),
    facing: readString('facing'),
    isFeatured: saved.isFeatured === true,
  };
};

const REQUIRED_FIELDS: RequiredField[] = [
  'title',
  'propertyType',
  'tenantType',
  'rent',
  'city',
  'area',
  'contactNumber',
  'images',
];

const FieldError = ({ id, message }: { id: string; message?: string }) =>
  message ? (
    <p id={id} role="alert" className="text-sm text-destructive">
      {message}
    </p>
  ) : null;

const normalizeCity = (cityName: string) => {
  const aliases: Record<string, string> = {
    bengaluru: 'Bangalore',
    'bengaluru urban': 'Bangalore',
    bombay: 'Mumbai',
    calcutta: 'Kolkata',
    madras: 'Chennai',
  };
  const normalized = cityName.trim().toLowerCase();
  return indianCities.find((city) => city.toLowerCase() === normalized) || aliases[normalized] || cityName;
};

const resolveArea = (
  address: Record<string, string>,
  fullAddress: string,
  city: string,
  areaCandidate: string
) => {
  const broaderLocations = new Set([
    ...indianCities,
    city,
    address.city,
    address.town,
    address.state_district,
    address.county,
    address.district,
    address.state,
    address.country,
  ].filter(Boolean).map((part) => normalizeCity(part).trim().toLowerCase()));
  const isSpecificLocation = (part: string) => {
    const normalized = normalizeCity(part).trim().toLowerCase();
    return normalized.length > 0 &&
      !broaderLocations.has(normalized) &&
      !/^\d{5,6}$/.test(normalized);
  };
  const specificAddressParts = [
    areaCandidate,
    address.suburb,
    address.neighbourhood,
    address.locality,
    address.quarter,
    address.city_district,
    address.residential,
    address.hamlet,
    address.village,
    address.road,
    address.pedestrian,
    address.footway,
    address.amenity,
    address.building,
  ];
  const structuredArea = specificAddressParts.find((part) => part && isSpecificLocation(part));
  if (structuredArea) return structuredArea.trim();

  return fullAddress
    .split(',')
    .map((part) => part.trim())
    .find(isSpecificLocation) || '';
};

type ReverseGeocodedLocation = {
  city: string;
  area: string;
  fullAddress: string;
};

const reverseGeocodeLocation = async (latitude: number, longitude: number): Promise<ReverseGeocodedLocation> => {
  let nominatimLocation: ReverseGeocodedLocation | null = null;
  let nominatimErrorMessage = 'No nearby address was returned.';

  try {
    const params = new URLSearchParams({
      format: 'jsonv2',
      lat: String(latitude),
      lon: String(longitude),
      zoom: '18',
      addressdetails: '1',
    });
    const response = await fetch(`https://nominatim.openstreetmap.org/reverse?${params.toString()}`, {
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) throw new Error(`OpenStreetMap lookup failed (${response.status}).`);

    const result = await response.json() as {
      address?: Record<string, string>;
      display_name?: string;
    };
    if (!result.address) throw new Error('OpenStreetMap returned no address details.');

    const address = result.address;
    const city = address.city || address.town || address.state_district || address.county || '';
    const areaCandidate = address.suburb || address.neighbourhood || address.locality ||
      address.quarter || address.city_district ||
      address.residential || address.hamlet || address.village || address.road || '';
    const fullAddress = result.display_name || '';
    const area = resolveArea(address, fullAddress, city, areaCandidate);
    nominatimLocation = {
      city,
      area,
      fullAddress,
    };
    if (area) return nominatimLocation;
    nominatimErrorMessage = 'No locality or road was returned.';
  } catch (error: unknown) {
    nominatimErrorMessage = error instanceof Error ? error.message : nominatimErrorMessage;
    console.warn('OpenStreetMap reverse geocoding failed; trying the nearby-location fallback:', error);
  }

  try {
    const params = new URLSearchParams({
      lon: String(longitude),
      lat: String(latitude),
      lang: 'en',
      limit: '1',
    });
    const response = await fetch(`https://photon.komoot.io/reverse?${params.toString()}`, {
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) throw new Error(`Nearby-location lookup failed (${response.status}).`);

    const result = await response.json() as {
      features?: Array<{ properties?: Record<string, string> }>;
    };
    const place = result.features?.[0]?.properties;
    if (!place) throw new Error('Nearby-location lookup returned no address details.');

    const city = place.city || place.town || place.district || place.county || '';
    const areaCandidate = place.suburb || place.neighbourhood || place.locality ||
      place.quarter || place.residential || place.street || place.name || '';
    const fullAddress = [place.name, place.street, areaCandidate, city, place.state]
      .filter((part, index, parts): part is string =>
        typeof part === 'string' && part.trim().length > 0 && parts.indexOf(part) === index
      )
      .join(', ');
    const area = resolveArea(place, fullAddress, city, areaCandidate);
    if (!city && !area) throw new Error('Nearby-location lookup returned no locality or road.');

    return { city, area, fullAddress };
  } catch (error: unknown) {
    if (nominatimLocation?.city) {
      return nominatimLocation;
    }
    const fallbackMessage = error instanceof Error ? error.message : 'Nearby-location lookup failed.';
    throw new Error(`${nominatimErrorMessage} ${fallbackMessage}`);
  }
};

const normalizeIndianMobileNumber = (value: string) => {
  const digits = value.replace(/\D/g, '');
  const localDigits = digits.startsWith('91') && (digits.length > 10 || value.trim().startsWith('+'))
    ? digits.slice(2)
    : digits;
  return localDigits.replace(/^0+/, '').slice(0, 10);
};

const PostPropertyForm = ({ isOpen, onClose, onPropertyAdded, onDraftSaved, draftId = null }: PostPropertyFormProps) => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { hasPremium } = usePremiumAccess();
  const { limits } = usePremiumLimits();
  const FREE_POST_LIMIT = limits.freePostLimit;
  const [images, setImages] = useState<string[]>([]);
  const [videos, setVideos] = useState<File[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isProcessingImages, setIsProcessingImages] = useState(false);
  const [isProcessingVideos, setIsProcessingVideos] = useState(false);
  const [showFreeLimitPrompt, setShowFreeLimitPrompt] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [availableDate, setAvailableDate] = useState<Date>();
  const [locationCoordinates, setLocationCoordinates] = useState<{ lat: number; lng: number } | null>(null);
  const [googleMapsLink, setGoogleMapsLink] = useState('');
  const [savedVideoPaths, setSavedVideoPaths] = useState<string[]>([]);
  const [isRestoringDraft, setIsRestoringDraft] = useState(false);
  const [draftSaveState, setDraftSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [draftSaveErrorMessage, setDraftSaveErrorMessage] = useState<string | null>(null);
  const draftIdRef = useRef<string | null>(draftId);
  const persistedVideoPathsRef = useRef<string[]>([]);
  const uploadedDraftVideoPathsRef = useRef(new Map<File, string>());
  const draftSavePromiseRef = useRef<Promise<SavedDraft | null> | null>(null);

  useEffect(() => {
    if (!isOpen) setFieldErrors({});
  }, [isOpen]);
  
  const [formData, setFormData] = useState<PropertyFormData>(() => ({ ...INITIAL_FORM_DATA }));

  const propertyTypes = [
    { value: '1bhk', label: '1BHK' },
    { value: '2bhk', label: '2BHK' },
    { value: '3bhk', label: '3BHK' },
    ...PG_PROPERTY_TYPES.map(({ value, label }) => ({ value, label })),
    { value: 'hotel', label: 'Hotel' },
    { value: 'commercial', label: 'Commercial' },
    { value: 'plot', label: 'Plot' },
    { value: 'roommate', label: 'Need Roommate' },
  ];

  const furnishingOptions = [
    { value: 'unfurnished', label: 'Unfurnished' },
    { value: 'semi', label: 'Semi-Furnished' },
    { value: 'fully', label: 'Fully Furnished' },
  ];

  const sharingTypes = [
    { value: 'single', label: 'Single Occupancy' },
    { value: 'double', label: 'Double Sharing' },
    { value: 'triple', label: 'Triple Sharing' },
    { value: 'quad', label: '4+ Sharing' },
  ];

  const roomTypes = [
    { value: 'standard', label: 'Standard' },
    { value: 'deluxe', label: 'Deluxe' },
    { value: 'suite', label: 'Suite' },
    { value: 'premium', label: 'Premium' },
  ];

  const facingOptions = [
    { value: 'north', label: 'North' },
    { value: 'south', label: 'South' },
    { value: 'east', label: 'East' },
    { value: 'west', label: 'West' },
    { value: 'northeast', label: 'North-East' },
    { value: 'northwest', label: 'North-West' },
    { value: 'southeast', label: 'South-East' },
    { value: 'southwest', label: 'South-West' },
  ];

  const tenantTypeOptions = [
    { value: 'bachelors', label: 'Bachelors Allowed' },
    { value: 'family', label: 'Family Only' },
    { value: 'anyone', label: 'Anyone' },
  ];

  const isPG = formData.propertyType === 'pg' || PG_PROPERTY_TYPES.some((type) => type.value === formData.propertyType);
  const selectedPgType = PG_PROPERTY_TYPES.find((type) => type.value === formData.propertyType);
  const isHotel = formData.propertyType === 'hotel';
  const isPlot = formData.propertyType === 'plot';
  const isBHK = ['1bhk', '2bhk', '3bhk'].includes(formData.propertyType);
  const isCommercial = formData.propertyType === 'commercial';
  const isRoommate = formData.propertyType === 'roommate';
  const visibleSavedVideoPaths = savedVideoPaths.filter(
    (path) => !Array.from(uploadedDraftVideoPathsRef.current.values()).includes(path)
  );
  const selectedVideoCount = videos.length + visibleSavedVideoPaths.length;

  const numericFields = ['rent', 'securityDeposit', 'dailyRent', 'bedrooms', 'bathrooms', 'sqft', 'plotArea', 'starRating'];

  const clearFieldError = (field: string) => {
    const errorField = field === 'sharingType'
      ? 'roommateLookingFor'
      : REQUIRED_FIELDS.find((name) => name === field);
    if (!errorField) return;

    setFieldErrors((current) => {
      if (!current[errorField]) return current;
      const next = { ...current };
      delete next[errorField];
      return next;
    });
  };

  const handleInputChange = (field: string, value: string) => {
    if (field === 'contactNumber') {
      setFormData((prev) => ({ ...prev, contactNumber: normalizeIndianMobileNumber(value) }));
      clearFieldError(field);
      return;
    }

    if (field === 'propertyType') {
      setFormData((prev) => ({
        ...prev,
        propertyType: value,
        tenantType: prev.propertyType === value ? prev.tenantType : '',
      }));
      clearFieldError('tenantType');
      clearFieldError(field);
      return;
    }

    // Prevent negative values for numeric fields
    if (numericFields.includes(field)) {
      const numValue = parseFloat(value);
      if (value !== '' && (isNaN(numValue) || numValue < 0)) {
        return;
      }
    }
    setFormData((prev) => ({ ...prev, [field]: value }));
    clearFieldError(field);
  };

  const handleMapLinkResolved = (suggestion: PlaceSuggestion) => {
    const locationText = [suggestion.city, suggestion.secondary_text, suggestion.description]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    const matchedCity = indianCities.find((city) => locationText.includes(city.toLowerCase()));
    const city = matchedCity || (suggestion.city ? normalizeCity(suggestion.city) : '');
    const area = suggestion.main_text.trim();
    const areaIsCity = city && normalizeCity(area).toLowerCase() === normalizeCity(city).toLowerCase();

    setFormData((previous) => ({
      ...previous,
      city: city || previous.city,
      area: area && !areaIsCity ? area : previous.area,
      address: suggestion.description || previous.address,
    }));
    if (suggestion.lat !== undefined && suggestion.lng !== undefined) {
      setLocationCoordinates({ lat: suggestion.lat, lng: suggestion.lng });
    }
    if (city) clearFieldError('city');
    if (area && !areaIsCity) clearFieldError('area');
    if (suggestion.lat !== undefined && suggestion.lng !== undefined) {
      toast({
        title: 'Location filled from map',
        description: [area, city].filter(Boolean).join(', '),
        duration: 2500,
      });
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.currentTarget;
    const files = Array.from(input.files ?? []);
    input.value = '';
    if (files.length === 0) return;

    if (images.length + files.length > 5) {
      toast({
        title: 'Maximum 5 images allowed',
        variant: 'destructive',
      });
      return;
    }

    setIsProcessingImages(true);

    try {
      const processedImages: string[] = [];
      
      for (const file of files) {
        if (file.size > 5 * 1024 * 1024) {
          toast({
            title: 'Image too large',
            description: 'Max 5MB per image',
            variant: 'destructive',
          });
          continue;
        }

        // Read file as data URL
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => {
            if (typeof reader.result === 'string') {
              resolve(reader.result);
            } else {
              reject(new Error('Could not read the selected image.'));
            }
          };
          reader.onerror = () => reject(reader.error ?? new Error('Could not read the selected image.'));
          reader.readAsDataURL(file);
        });

        // Add watermark to the image
        const watermarkedImage = await addWatermark(dataUrl);
        processedImages.push(watermarkedImage);
      }

      setImages((prev) => [...prev, ...processedImages]);
      
      if (processedImages.length > 0) {
        clearFieldError('images');
        toast({
          title: 'Images added',
          description: `${processedImages.length} image(s) with Homingo watermark`,
        });

      }
    } catch (error) {
      console.error('Error processing images:', error);
      toast({
        title: 'Error processing images',
        description: error instanceof Error ? error.message : 'Try a JPG, PNG, or WebP image under 5MB.',
        variant: 'destructive',
      });
    } finally {
      setIsProcessingImages(false);
    }
  };

  const handleVideoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.currentTarget;
    const files = Array.from(input.files ?? []);
    input.value = '';
    if (files.length === 0) return;

    if (selectedVideoCount + files.length > 2) {
      toast({
        title: 'Maximum 2 videos allowed',
        variant: 'destructive',
      });
      return;
    }

    setIsProcessingVideos(true);
    try {
      for (const file of files) {
        const preparedVideo = await compressVideoFile(file);
        setVideos((previous) => [...previous, preparedVideo]);

        if (preparedVideo !== file) {
          toast({
            title: 'Video compressed',
            description: `${(preparedVideo.size / (1024 * 1024)).toFixed(1)} MB`,
          });
        }
      }
    } catch (error) {
      console.error('Could not prepare property video:', error);
      toast({
        title: 'Video could not be prepared',
        description: error instanceof Error ? error.message : 'Try a video under 10 MB.',
        variant: 'destructive',
      });
    } finally {
      setIsProcessingVideos(false);
    }
  };

  const removeImage = (index: number) => {
    setImages((prev) => prev.filter((_, i) => i !== index));
  };

  const removeVideo = (index: number) => {
    const savedPath = visibleSavedVideoPaths[index];
    if (savedPath) {
      setSavedVideoPaths((previous) => previous.filter((path) => path !== savedPath));
      return;
    }

    const fileIndex = index - visibleSavedVideoPaths.length;
    const removedVideo = videos[fileIndex];
    if (!removedVideo) return;
    const uploadedPath = uploadedDraftVideoPathsRef.current.get(removedVideo);
    if (uploadedPath) {
      uploadedDraftVideoPathsRef.current.delete(removedVideo);
      setSavedVideoPaths((previous) => previous.filter((path) => path !== uploadedPath));
    }
    setVideos((previous) => previous.filter((_, currentIndex) => currentIndex !== fileIndex));
  };

  const hasDraftContent = Object.entries(formData).some(([key, value]) =>
    key !== 'isFeatured' &&
    key !== 'contactNumber' &&
    typeof value === 'string' &&
    value.trim().length > 0
  ) || images.length > 0 || availableDate !== undefined ||
    locationCoordinates !== null || videos.length > 0 || savedVideoPaths.length > 0;

  const saveDraftNow = useCallback(async (): Promise<SavedDraft | null> => {
    if (!user || !hasDraftContent) return null;

    if (draftSavePromiseRef.current) {
      await draftSavePromiseRef.current;
    }

    const savePromise = (async (): Promise<SavedDraft> => {
      const uploadedDuringSave: string[] = [];
      try {
        const previouslyPersistedVideoPaths = persistedVideoPathsRef.current;
        const videoPaths = [...savedVideoPaths];
        for (const video of videos) {
          let path = uploadedDraftVideoPathsRef.current.get(video);
          if (!path) {
            const extension = video.type.includes('webm')
              ? 'webm'
              : video.type === 'video/quicktime'
                ? 'mov'
                : 'mp4';
            const uploadPath = `${user.id}/${crypto.randomUUID()}.${extension}`;
            const { data, error } = await supabase.storage
              .from('property-videos')
              .upload(uploadPath, video, {
                cacheControl: '3600',
                contentType: video.type,
                upsert: false,
              });
            if (error) throw new Error(`Video upload failed: ${error.message}`);
            path = data.path;
            uploadedDuringSave.push(path);
            uploadedDraftVideoPathsRef.current.set(video, path);
          }
          if (!videoPaths.includes(path)) videoPaths.push(path);
        }

        const payload = {
          user_id: user.id,
          form_data: { ...formData },
          images,
          available_date: availableDate ? availableDate.toISOString().split('T')[0] : null,
          latitude: locationCoordinates?.lat ?? null,
          longitude: locationCoordinates?.lng ?? null,
          video_paths: videoPaths,
          updated_at: new Date().toISOString(),
        };
        const existingDraftId = draftIdRef.current;
        const result = existingDraftId
          ? await supabase
            .from('property_drafts')
            .update(payload)
            .eq('id', existingDraftId)
            .eq('user_id', user.id)
            .select('id')
            .single()
          : await supabase
            .from('property_drafts')
            .insert(payload)
            .select('id')
            .single();

        if (result.error) throw result.error;
        draftIdRef.current = result.data.id;
        if (!existingDraftId) onDraftSaved?.(result.data.id);
        persistedVideoPathsRef.current = videoPaths;
        setSavedVideoPaths((previous) =>
          previous.length === videoPaths.length &&
          previous.every((path, index) => path === videoPaths[index])
            ? previous
            : videoPaths
        );
        setDraftSaveErrorMessage(null);
        setDraftSaveState('saved');

        const removedVideoPaths = previouslyPersistedVideoPaths.filter(
          (path) => !videoPaths.includes(path)
        );
        if (removedVideoPaths.length > 0) {
          const { error: cleanupError } = await supabase.storage
            .from('property-videos')
            .remove(removedVideoPaths);
          if (cleanupError) {
            console.error('Could not remove deleted draft videos:', cleanupError);
            toast({
              title: 'Draft saved, but video cleanup failed',
              description: cleanupError.message,
              variant: 'destructive',
            });
          }
        }

        return { id: result.data.id, videoPaths };
      } catch (error) {
        if (uploadedDuringSave.length > 0) {
          const { error: cleanupError } = await supabase.storage
            .from('property-videos')
            .remove(uploadedDuringSave);
          if (cleanupError) console.error('Could not clean up videos from failed draft save:', cleanupError);
          for (const [file, path] of uploadedDraftVideoPathsRef.current) {
            if (uploadedDuringSave.includes(path)) uploadedDraftVideoPathsRef.current.delete(file);
          }
        }
        throw error;
      }
    })();

    draftSavePromiseRef.current = savePromise;
    try {
      return await savePromise;
    } finally {
      if (draftSavePromiseRef.current === savePromise) draftSavePromiseRef.current = null;
    }
  }, [
    availableDate,
    formData,
    hasDraftContent,
    images,
    locationCoordinates,
    onDraftSaved,
    savedVideoPaths,
    toast,
    user,
    videos,
  ]);

  useEffect(() => {
    if (!isOpen || draftId) return;
    draftIdRef.current = null;
    persistedVideoPathsRef.current = [];
    uploadedDraftVideoPathsRef.current.clear();
    setFormData({ ...INITIAL_FORM_DATA });
    setGoogleMapsLink('');
    setImages([]);
    setVideos([]);
    setSavedVideoPaths([]);
    setAvailableDate(undefined);
    setLocationCoordinates(null);
    setDraftSaveErrorMessage(null);
    setDraftSaveState('idle');
  }, [draftId, isOpen]);

  useEffect(() => {
    if (!isOpen || draftId || !user) return;
    let cancelled = false;

    const loadSavedPhone = async () => {
      const { data, error } = await supabase
        .from('profiles')
        .select('phone')
        .eq('user_id', user.id)
        .maybeSingle();

      if (cancelled) return;
      if (error) {
        console.error('Could not load saved listing contact number:', error);
        toast({
          title: 'Could not load saved mobile number',
          description: 'Enter the contact number for this listing manually.',
          variant: 'destructive',
        });
        return;
      }

      const contactNumber = normalizeIndianMobileNumber(data?.phone || '');
      if (!contactNumber) return;
      setFormData((previous) => previous.contactNumber
        ? previous
        : { ...previous, contactNumber });
    };

    void loadSavedPhone();
    return () => {
      cancelled = true;
    };
  }, [draftId, isOpen, toast, user]);

  useEffect(() => {
    if (!isOpen || !draftId || !user) return;
    let cancelled = false;
    draftIdRef.current = draftId;
    setIsRestoringDraft(true);
    setDraftSaveErrorMessage(null);
    setDraftSaveState('idle');

    const restoreDraft = async () => {
      try {
        const { data, error } = await supabase
          .from('property_drafts')
          .select('*')
          .eq('id', draftId)
          .eq('user_id', user.id)
          .maybeSingle();
        if (error) throw error;
        if (!data) throw new Error('This saved draft could not be found.');
        if (cancelled) return;

        setFormData(restoreFormData(data.form_data));
        setImages(data.images);
        setSavedVideoPaths(data.video_paths);
        persistedVideoPathsRef.current = data.video_paths;
        uploadedDraftVideoPathsRef.current.clear();
        setAvailableDate(data.available_date ? new Date(`${data.available_date}T00:00:00`) : undefined);
        setLocationCoordinates(
          data.latitude !== null && data.longitude !== null
            ? { lat: data.latitude, lng: data.longitude }
            : null
        );
      } catch (error) {
        if (cancelled) return;
        console.error('Could not restore property draft:', error);
        draftIdRef.current = null;
        toast({
          title: 'Could not open saved draft',
          description: error instanceof Error ? error.message : 'Please reload My Ads and try again.',
          variant: 'destructive',
        });
      } finally {
        if (!cancelled) setIsRestoringDraft(false);
      }
    };

    void restoreDraft();
    return () => {
      cancelled = true;
    };
  }, [draftId, isOpen, toast, user]);

  useEffect(() => {
    if (
      !isOpen ||
      !user ||
      isRestoringDraft ||
      isSubmitting ||
      isProcessingImages ||
      isProcessingVideos ||
      !hasDraftContent
    ) return;

    const timeout = setTimeout(() => {
      setDraftSaveErrorMessage(null);
      setDraftSaveState('saving');
      void saveDraftNow().catch((error: unknown) => {
        console.error('Could not save property draft:', error);
        setDraftSaveState('error');
        const message = getDraftErrorMessage(error);
        setDraftSaveErrorMessage(message);
        toast({
          title: 'Draft could not be saved',
          description: message,
          variant: 'destructive',
        });
      });
    }, 700);
    return () => clearTimeout(timeout);
  }, [
    hasDraftContent,
    images,
    isOpen,
    isProcessingImages,
    isProcessingVideos,
    isRestoringDraft,
    isSubmitting,
    locationCoordinates,
    saveDraftNow,
    toast,
    user,
    availableDate,
    formData,
    savedVideoPaths,
    videos,
  ]);

  const [isGettingLocation, setIsGettingLocation] = useState(false);

  const handleUseLocation = () => {
    if (!navigator.geolocation) {
      toast({
        title: 'Location unavailable',
        description: 'This browser does not support location access.',
        variant: 'destructive',
      });
      return;
    }

    setIsGettingLocation(true);
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        try {
          const { latitude, longitude } = position.coords;
          setLocationCoordinates({ lat: latitude, lng: longitude });
          const location = await reverseGeocodeLocation(latitude, longitude);
          const fullAddress = location.fullAddress;
          const matchedCity = indianCities.find((city) =>
            city.toLowerCase() === location.city.toLowerCase() ||
            fullAddress.toLowerCase().includes(city.toLowerCase())
          ) || normalizeCity(location.city);
          const area = location.area.trim();

          setFormData(previous => ({
            ...previous,
            city: matchedCity || previous.city,
            area: area || previous.area,
            address: fullAddress || previous.address,
          }));
          clearFieldError('city');
          if (area) clearFieldError('area');

          toast({
            title: area ? 'Location detected' : 'Locality not found',
            description: area
              ? `${area}, ${matchedCity || location.city}`
              : `Detected ${matchedCity || location.city || 'your current location'}, but could not identify the exact locality. Enter it manually.`,
            duration: 2500,
            variant: area ? 'default' : 'destructive',
          });
        } catch (error: unknown) {
          console.error('Geocoding error:', error);
          toast({
            title: 'Could not get nearby address',
            description: error instanceof Error ? error.message : 'Enter the locality manually.',
            variant: 'destructive',
          });
        } finally {
          setIsGettingLocation(false);
        }
      },
      (error) => {
        setIsGettingLocation(false);
        toast({
          title: 'Could not access location',
          description: error.code === error.PERMISSION_DENIED
            ? 'Allow location access in your browser settings, then try again.'
            : 'Check your device location settings and try again.',
          variant: 'destructive',
        });
      },
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 60_000 }
    );
  };

  const geocodePropertyLocation = async () => {
    const query = [formData.area, formData.city].filter(Boolean).join(', ');
    if (!query) return null;

    try {
      const params = new URLSearchParams({ q: query, limit: '5', lang: 'en' });
      const response = await fetch(`https://photon.komoot.io/api/?${params.toString()}`, {
        headers: { Accept: 'application/json' },
      });
      if (!response.ok) throw new Error(`Location lookup failed (${response.status})`);

      const data: {
        features?: Array<{
          properties?: { country?: string };
          geometry?: { coordinates?: [number, number] };
        }>;
      } = await response.json();
      const feature = data.features?.find((item) => item.properties?.country === 'India');
      const coordinates = feature?.geometry?.coordinates;
      if (!coordinates) return null;

      const [lng, lat] = coordinates;
      if (Number.isFinite(lat) && Number.isFinite(lng)) return { lat, lng };
    } catch (error) {
      console.error('Could not locate property for map:', error);
    }

    return null;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (isProcessingVideos) {
      toast({
        title: 'Video is still processing',
        description: 'Wait for video compression to finish before posting.',
        variant: 'destructive',
      });
      return;
    }

    if (isProcessingImages) {
      toast({
        title: 'Images are still processing',
        description: 'Wait for image processing to finish before posting.',
        variant: 'destructive',
      });
      return;
    }

    const errors: FieldErrors = {};
    if (!formData.title.trim()) errors.title = 'Enter a property title.';
    if (!formData.propertyType) errors.propertyType = 'Select a property type.';
    if (isPG && !selectedPgType) {
      errors.propertyType = 'Select a PG type.';
    } else if (isBHK && !formData.tenantType) {
      errors.tenantType = 'Select who can rent this property.';
    }
    if (isRoommate && !formData.tenantType) errors.tenantType = 'Select your gender.';
    if (isRoommate && !formData.sharingType) errors.roommateLookingFor = 'Choose who you are looking for.';
    if (!formData.rent) errors.rent = 'Enter the rent amount.';
    if (!formData.city) errors.city = 'Select a city.';
    if (!formData.area.trim()) errors.area = 'Enter an area or locality.';
    if (!formData.contactNumber) {
      errors.contactNumber = 'Enter your 10-digit mobile number.';
    } else if (!/^[1-9]\d{9}$/.test(formData.contactNumber)) {
      errors.contactNumber = 'Enter 10 digits after +91. The number cannot start with 0.';
    }
    if (images.length === 0) errors.images = 'Add at least one property image.';

    setFieldErrors(errors);
    const firstInvalidField = REQUIRED_FIELDS.find((field) => errors[field]);
    if (firstInvalidField) {
      if (firstInvalidField === 'images') {
        document.getElementById('property-images')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      } else {
        document.getElementById(firstInvalidField)?.focus();
      }
      return;
    }
    if (errors.roommateLookingFor) {
      document.getElementById('sharingType')?.focus();
      return;
    }

    if (!user) {
      toast({
        title: 'Not authenticated',
        description: 'Please sign in to post a property',
        variant: 'destructive',
      });
      return;
    }

    setIsSubmitting(true);

    try {
      const savedDraft = await saveDraftNow();
      if (!savedDraft) throw new Error('Could not save your ad details before posting.');

      // Enforce free posting limit (2 free posts; Pro = unlimited)
      if (!PREMIUM_COMING_SOON && !hasPremium) {
        const { count, error: countError } = await supabase
          .from('properties')
          .select('id', { count: 'exact', head: true })
          .eq('user_id', user.id);

        if (countError) {
          console.error('Error checking post count:', countError);
        } else if ((count ?? 0) >= FREE_POST_LIMIT) {
          setIsSubmitting(false);
          setShowFreeLimitPrompt(true);
          return;
        }
      }

      const propertyCoordinates = locationCoordinates || await geocodePropertyLocation();
      const videoUrls = savedDraft.videoPaths.map((path) =>
        supabase.storage.from('property-videos').getPublicUrl(path).data.publicUrl
      );

      // Insert property into Supabase
      const propertyPayload = {
        user_id: user.id,
        title: formData.title,
        property_type: isPG ? 'pg' : formData.propertyType,
        furnishing: formData.furnishing || null,
        tenant_type: selectedPgType?.tenantType || formData.tenantType || 'anyone',
        contact_phone: `+91${formData.contactNumber}`,
        rent: parseFloat(formData.rent),
        security_deposit: formData.securityDeposit ? parseFloat(formData.securityDeposit) : null,
        city: formData.city,
        area: formData.area,
        address: formData.address || null,
        bedrooms: formData.bedrooms ? parseInt(formData.bedrooms) : null,
        bathrooms: formData.bathrooms ? parseInt(formData.bathrooms) : null,
        sqft: formData.sqft ? parseInt(formData.sqft) : null,
        description: formData.description || null,
        sharing_type: formData.sharingType || null,
        meal_included: formData.mealIncluded || null,
        room_type: formData.roomType || null,
        star_rating: formData.starRating || null,
        plot_area: formData.plotArea || null,
        facing: formData.facing || null,
        latitude: propertyCoordinates?.lat ?? null,
        longitude: propertyCoordinates?.lng ?? null,
        images: images.length > 0 ? images : null,
        videos: videoUrls.length > 0 ? videoUrls : null,
        available_date: availableDate ? availableDate.toISOString().split('T')[0] : null,
        status: 'active',
      };

      let insertResult = await supabase
        .from('properties')
        .insert(propertyPayload)
        .select()
        .single();

      let coordinatesSaved = true;
      if (
        insertResult.error &&
        /could not find the ['"]?(latitude|longitude)['"]? column of ['"]?properties/i.test(
          insertResult.error.message
        )
      ) {
        const compatiblePayload = { ...propertyPayload };
        delete compatiblePayload.latitude;
        delete compatiblePayload.longitude;
        insertResult = await supabase
          .from('properties')
          .insert(compatiblePayload)
          .select()
          .single();
        coordinatesSaved = false;
      }

      const { error } = insertResult;
      if (error) {
        console.error('Error inserting property:', error);
        const propertiesTableMissing = error.code === 'PGRST205' &&
          error.message.includes('public.properties');
        toast({
          title: propertiesTableMissing ? 'Supabase database setup required' : 'Failed to post property',
          description: propertiesTableMissing
            ? 'The configured Supabase project does not expose public.properties. Apply the database migrations to this project, then retry.'
            : error.message,
          variant: 'destructive',
        });
        setIsSubmitting(false);
        return;
      }

      const { error: draftDeleteError } = await supabase
        .from('property_drafts')
        .delete()
        .eq('id', savedDraft.id)
        .eq('user_id', user.id);
      if (draftDeleteError) {
        console.error('Property posted, but its saved draft could not be deleted:', draftDeleteError);
        toast({
          title: 'Property posted, draft cleanup failed',
          description: draftDeleteError.message,
          variant: 'destructive',
        });
      }
      draftIdRef.current = null;
      persistedVideoPathsRef.current = [];
      uploadedDraftVideoPathsRef.current.clear();

      const isRoommatePost = formData.propertyType === 'roommate';
      toast({
        title: 'Property posted successfully!',
        description: isRoommatePost
          ? 'Your roommate post is live in the Need Roommate section.'
          : !coordinatesSaved
          ? 'Your listing is live. Its map pin will be available after the location update is applied.'
          : propertyCoordinates
            ? 'Your listing is now live on Homingo and visible on the map.'
            : 'Your listing is live, but its location could not be pinned on the map. Select a location suggestion to add a map pin.',
      });

      // Notify parent to refetch properties
      onPropertyAdded?.();

      // Reset form
      setFormData({ ...INITIAL_FORM_DATA });
      setGoogleMapsLink('');
      setImages([]);
      setVideos([]);
      setSavedVideoPaths([]);
      setAvailableDate(undefined);
      setLocationCoordinates(null);
      setFieldErrors({});
      setDraftSaveErrorMessage(null);
      setDraftSaveState('idle');
    } catch (err) {
      console.error('Error posting property:', err);
      toast({
        title: 'Could not post property',
        description: err instanceof Error ? err.message : 'An unexpected error occurred.',
        variant: 'destructive',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSignUp = () => {
    onClose();
    navigate('/auth');
  };

  const handleDialogOpenChange = (open: boolean) => {
    if (open) return;
    if (hasDraftContent && user) {
      setDraftSaveErrorMessage(null);
      setDraftSaveState('saving');
      void saveDraftNow().catch((error: unknown) => {
        console.error('Could not save property draft while closing:', error);
        setDraftSaveState('error');
        const message = getDraftErrorMessage(error);
        setDraftSaveErrorMessage(message);
        toast({
          title: 'Draft could not be saved',
          description: message,
          variant: 'destructive',
        });
      });
    }
    onClose();
  };

  const handleSaveDraft = async () => {
    if (!hasDraftContent) return;
    setDraftSaveErrorMessage(null);
    setDraftSaveState('saving');
    try {
      const savedDraft = await saveDraftNow();
      if (!savedDraft) throw new Error('Add listing details before saving this draft.');
      toast({
        title: 'Draft saved',
        description: 'You can continue editing it from My Ads.',
      });
      onClose();
    } catch (error) {
      console.error('Could not save property draft:', error);
      setDraftSaveState('error');
      const message = getDraftErrorMessage(error);
      setDraftSaveErrorMessage(message);
      toast({
        title: 'Draft could not be saved',
        description: message,
        variant: 'destructive',
      });
    }
  };

  // Show auth prompt if user is not logged in
  if (!user) {
    return (
      <Dialog open={isOpen} onOpenChange={onClose}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-2xl font-bold text-primary text-center">
              Sign Up to Post Property
            </DialogTitle>
            <DialogDescription className="text-slate-600 text-center mt-2">
              You need to create an account or sign in to post your property on Homingo
            </DialogDescription>
          </DialogHeader>
          
          <div className="flex flex-col items-center gap-4 py-6">
            <div className="w-16 h-16 bg-primary rounded-full flex items-center justify-center">
              <LogIn className="w-8 h-8 text-white" />
            </div>
            <p className="text-sm text-slate-600 text-center max-w-xs">
              Join thousands of property owners listing on Homingo. It's free and takes less than a minute!
            </p>
            <div className="flex flex-col sm:flex-row gap-3 w-full mt-2">
              <Button 
                variant="outline" 
                onClick={onClose}
                className="flex-1 border-primary text-primary hover:bg-primary/5"
              >
                Cancel
              </Button>
              <Button 
                onClick={handleSignUp}
                className="flex-1 gap-2 bg-primary text-white hover:bg-primary/90"
              >
                <LogIn className="w-4 h-4" />
                Sign Up / Login
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open={isOpen} onOpenChange={handleDialogOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-2xl font-bold text-foreground">
            Post Your Property
          </DialogTitle>
          <DialogDescription className="text-muted-foreground text-sm mt-1">
            Fill in the details below to list your property on Homingo
          </DialogDescription>
          <p role="status" className="text-xs text-muted-foreground">
            {isRestoringDraft
              ? 'Loading your saved draft...'
              : draftSaveState === 'saving'
                ? 'Saving draft...'
                : draftSaveState === 'saved'
                  ? 'Draft saved automatically'
                  : draftSaveState === 'error'
                                ? draftSaveErrorMessage
                    : null}
          </p>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="mt-4">
          <fieldset disabled={isRestoringDraft || isSubmitting} className="min-w-0 border-0 p-0 space-y-6">
          {/* Property Title */}
          <div className="space-y-2">
            <Label htmlFor="title" className="text-sm font-medium">
              Property Title <span className="text-destructive">*</span>
            </Label>
            <Input
              id="title"
              placeholder="e.g., Spacious 2BHK in Koramangala"
              value={formData.title}
              onChange={(e) => handleInputChange('title', e.target.value)}
              className={cn('rounded-lg', fieldErrors.title && 'border-destructive focus-visible:ring-destructive')}
              aria-invalid={Boolean(fieldErrors.title)}
              aria-describedby={fieldErrors.title ? 'title-error' : undefined}
            />
            <FieldError id="title-error" message={fieldErrors.title} />
          </div>

          {/* Property Type */}
          <div className="space-y-2">
            <Label htmlFor="propertyType" className="text-sm font-medium">
              Property Type <span className="text-destructive">*</span>
            </Label>
            <Select
              value={formData.propertyType}
              onValueChange={(value) => handleInputChange('propertyType', value)}
            >
              <SelectTrigger
                id="propertyType"
                className={cn('rounded-lg', fieldErrors.propertyType && 'border-destructive focus-visible:ring-destructive')}
                aria-invalid={Boolean(fieldErrors.propertyType)}
                aria-describedby={fieldErrors.propertyType ? 'propertyType-error' : undefined}
              >
                <SelectValue placeholder="Select type" />
              </SelectTrigger>
              <SelectContent>
                {propertyTypes.map((type) => (
                  <SelectItem key={type.value} value={type.value}>
                    {type.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FieldError id="propertyType-error" message={fieldErrors.propertyType} />
          </div>


          {/* Tenant Type - Show for BHK */}
          {isBHK && (
            <div className="space-y-2">
              <Label htmlFor="tenantType" className="text-sm font-medium">
                Tenants Allowed <span className="text-destructive">*</span>
              </Label>
              <Select
                value={formData.tenantType}
                onValueChange={(value) => handleInputChange('tenantType', value)}
              >
                <SelectTrigger
                  id="tenantType"
                  className={cn('rounded-lg', fieldErrors.tenantType && 'border-destructive focus-visible:ring-destructive')}
                  aria-invalid={Boolean(fieldErrors.tenantType)}
                  aria-describedby={fieldErrors.tenantType ? 'tenantType-error' : undefined}
                >
                  <SelectValue placeholder="Select tenant type" />
                </SelectTrigger>
                <SelectContent>
                  {tenantTypeOptions.map((type) => (
                    <SelectItem key={type.value} value={type.value}>
                      {type.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FieldError id="tenantType-error" message={fieldErrors.tenantType} />
            </div>
          )}

          {/* Dynamic fields based on property type */}
          {/* PG Specific Fields */}
          {isPG && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 bg-muted/50 rounded-lg">
              <div className="space-y-2">
                <Label className="text-sm font-medium">Sharing Type</Label>
                <Select
                  value={formData.sharingType}
                  onValueChange={(value) => handleInputChange('sharingType', value)}
                >
                  <SelectTrigger className="rounded-lg">
                    <SelectValue placeholder="Select sharing" />
                  </SelectTrigger>
                  <SelectContent>
                    {sharingTypes.map((type) => (
                      <SelectItem key={type.value} value={type.value}>
                        {type.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label className="text-sm font-medium">Meals Included</Label>
                <Select
                  value={formData.mealIncluded}
                  onValueChange={(value) => handleInputChange('mealIncluded', value)}
                >
                  <SelectTrigger className="rounded-lg">
                    <SelectValue placeholder="Select" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="yes">Yes</SelectItem>
                    <SelectItem value="no">No</SelectItem>
                    <SelectItem value="optional">Optional (Extra Cost)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}

          {/* Hotel Specific Fields */}
          {isHotel && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 bg-muted/50 rounded-lg">
              <div className="space-y-2">
                <Label className="text-sm font-medium">Room Type</Label>
                <Select
                  value={formData.roomType}
                  onValueChange={(value) => handleInputChange('roomType', value)}
                >
                  <SelectTrigger className="rounded-lg">
                    <SelectValue placeholder="Select room type" />
                  </SelectTrigger>
                  <SelectContent>
                    {roomTypes.map((type) => (
                      <SelectItem key={type.value} value={type.value}>
                        {type.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label className="text-sm font-medium">Star Rating</Label>
                <Select
                  value={formData.starRating}
                  onValueChange={(value) => handleInputChange('starRating', value)}
                >
                  <SelectTrigger className="rounded-lg">
                    <SelectValue placeholder="Select rating" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="1">1 Star</SelectItem>
                    <SelectItem value="2">2 Star</SelectItem>
                    <SelectItem value="3">3 Star</SelectItem>
                    <SelectItem value="4">4 Star</SelectItem>
                    <SelectItem value="5">5 Star</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}

          {/* Plot Specific Fields */}
          {isPlot && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 bg-muted/50 rounded-lg">
              <div className="space-y-2">
                <Label htmlFor="plotArea" className="text-sm font-medium">
                  Plot Area (sq.yards)
                </Label>
                <Input
                  id="plotArea"
                  type="number"
                  min="0"
                  placeholder="e.g., 200"
                  value={formData.plotArea}
                  onChange={(e) => handleInputChange('plotArea', e.target.value)}
                  className="rounded-lg"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-sm font-medium">Facing</Label>
                <Select
                  value={formData.facing}
                  onValueChange={(value) => handleInputChange('facing', value)}
                >
                  <SelectTrigger className="rounded-lg">
                    <SelectValue placeholder="Select facing" />
                  </SelectTrigger>
                  <SelectContent>
                    {facingOptions.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}

          {/* Roommate Specific Fields */}
          {isRoommate && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 bg-muted/50 rounded-lg">
              <div className="space-y-2">
                <Label className="text-sm font-medium">Your Gender *</Label>
                <Select
                  value={formData.tenantType}
                  onValueChange={(value) => handleInputChange('tenantType', value)}
                >
                  <SelectTrigger
                    id="tenantType"
                    className={cn(
                      'rounded-lg',
                      formData.tenantType === 'male' && 'border-primary bg-primary/5 text-primary font-medium',
                      fieldErrors.tenantType && 'border-destructive focus-visible:ring-destructive',
                    )}
                    aria-invalid={Boolean(fieldErrors.tenantType)}
                    aria-describedby={fieldErrors.tenantType ? 'tenantType-error' : undefined}
                  >
                    <SelectValue placeholder="Select gender" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="male" className="text-primary font-medium focus:bg-primary/10 focus:text-primary">Male</SelectItem>
                    <SelectItem value="female">Female</SelectItem>
                  </SelectContent>
                </Select>
                <FieldError id="tenantType-error" message={fieldErrors.tenantType} />
              </div>
              <div className="space-y-2">
                <Label className="text-sm font-medium">Looking For *</Label>
                <Select
                  value={formData.sharingType}
                  onValueChange={(value) => handleInputChange('sharingType', value)}
                >
                  <SelectTrigger
                    id="sharingType"
                    className={cn(
                      'rounded-lg',
                      formData.sharingType === 'male' && 'border-primary bg-primary/5 text-primary font-medium',
                      fieldErrors.roommateLookingFor && 'border-destructive focus-visible:ring-destructive',
                    )}
                    aria-invalid={Boolean(fieldErrors.roommateLookingFor)}
                    aria-describedby={fieldErrors.roommateLookingFor ? 'sharingType-error' : undefined}
                  >
                    <SelectValue placeholder="Select preference" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="male" className="text-primary font-medium focus:bg-primary/10 focus:text-primary">Male Roommate</SelectItem>
                    <SelectItem value="female">Female Roommate</SelectItem>
                    <SelectItem value="any">Any</SelectItem>
                  </SelectContent>
                </Select>
                <FieldError id="sharingType-error" message={fieldErrors.roommateLookingFor} />
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label className="text-sm font-medium">Your Occupation</Label>
                <Select
                  value={formData.roomType}
                  onValueChange={(value) => handleInputChange('roomType', value)}
                >
                  <SelectTrigger className="rounded-lg">
                    <SelectValue placeholder="Select occupation" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="working">Working Professional</SelectItem>
                    <SelectItem value="student">Student</SelectItem>
                    <SelectItem value="other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}

          {(isBHK || isCommercial || isPG) && (
            <div className="space-y-2">
              <Label className="text-sm font-medium">Furnishing</Label>
              <Select
                value={formData.furnishing}
                onValueChange={(value) => handleInputChange('furnishing', value)}
              >
                <SelectTrigger className="rounded-lg">
                  <SelectValue placeholder="Select" />
                </SelectTrigger>
                <SelectContent>
                  {furnishingOptions.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {/* Rent & Security Deposit / Daily Rent */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="rent" className="text-sm font-medium">
                {isHotel ? 'Rent (₹/day)' : 'Rent (₹/month)'} <span className="text-destructive">*</span>
              </Label>
              <Input
                id="rent"
                type="number"
                min="0"
                placeholder={isHotel ? 'e.g., 2500' : 'e.g., 25000'}
                value={formData.rent}
                onChange={(e) => handleInputChange('rent', e.target.value)}
                className={cn('rounded-lg', fieldErrors.rent && 'border-destructive focus-visible:ring-destructive')}
                aria-invalid={Boolean(fieldErrors.rent)}
                aria-describedby={fieldErrors.rent ? 'rent-error' : undefined}
              />
              <FieldError id="rent-error" message={fieldErrors.rent} />
            </div>

            {isBHK && (
              <div className="space-y-2">
                <Label htmlFor="deposit" className="text-sm font-medium">
                  Security Deposit (₹)
                </Label>
                <Input
                  id="deposit"
                  type="number"
                  min="0"
                  placeholder="e.g., 50000"
                  value={formData.securityDeposit}
                  onChange={(e) => handleInputChange('securityDeposit', e.target.value)}
                  className="rounded-lg"
                />
              </div>
            )}
          </div>

          {/* Property Images with AI */}
          <div
            id="property-images"
            className={cn(
              'space-y-3 rounded-xl',
              fieldErrors.images && 'rounded-lg ring-2 ring-destructive ring-offset-2 ring-offset-background'
            )}
            aria-describedby={fieldErrors.images ? 'images-error' : undefined}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Label htmlFor="property-image-upload" className="text-sm font-medium">
                  Property Images (Max 5) <span className="text-destructive">*</span>
                </Label>
                <span className="flex items-center gap-1 text-xs bg-primary/10 text-primary px-2 py-0.5 rounded-full">
                  <Sparkles className="w-3 h-3" />
                  AI Analysis Coming Soon
                </span>
              </div>
              <span className="text-xs text-muted-foreground">{images.length}/5</span>
            </div>

            {images.length === 0 && !isProcessingImages && (
              <div className="border-2 border-dashed border-primary/40 rounded-xl p-6 bg-gradient-to-r from-primary/5 to-purple-500/5">
                <label htmlFor="property-image-upload" className="flex flex-col items-center gap-3 cursor-pointer">
                  <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center">
                    <Sparkles className="w-8 h-8 text-primary" />
                  </div>
                  <div className="text-center">
                    <p className="font-semibold text-foreground">Upload Property Photos</p>
                    <p className="text-sm text-muted-foreground">
                      Add clear photos to your listing. AI property analysis is coming soon.
                    </p>
                  </div>
                  <div className="gap-2 mt-2 inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium ring-offset-background hover:bg-accent hover:text-accent-foreground pointer-events-none">
                    <Upload className="w-4 h-4" />
                    Upload Property Photo
                  </div>
                </label>
                <input
                  id="property-image-upload"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  onChange={handleImageUpload}
                  className="hidden"
                  disabled={isProcessingImages}
                  aria-required="true"
                  aria-invalid={Boolean(fieldErrors.images)}
                />
              </div>
            )}

            <FieldError id="images-error" message={fieldErrors.images} />

            {(images.length > 0 || isProcessingImages) && (
              <div className="flex flex-wrap gap-3">
                {images.map((image, index) => (
                  <div key={index} className="relative w-20 h-20 rounded-lg overflow-hidden bg-muted group">
                    <img src={image} alt={`Property ${index + 1}`} className="w-full h-full object-contain" />
                    <button
                      type="button"
                      onClick={() => removeImage(index)}
                      className="absolute inset-0 bg-foreground/50 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity"
                    >
                      <Trash2 className="w-5 h-5 text-background" />
                    </button>
                  </div>
                ))}

                {images.length < 5 && (
                  <label className={`w-20 h-20 rounded-lg border-2 border-dashed border-border hover:border-primary flex flex-col items-center justify-center transition-colors ${isProcessingImages ? 'cursor-wait opacity-70' : 'cursor-pointer'}`}>
                    {isProcessingImages ? (
                      <Loader2 className="w-5 h-5 text-primary animate-spin" />
                    ) : (
                      <>
                        <Plus className="w-5 h-5 text-muted-foreground" />
                        <span className="text-xs text-muted-foreground mt-1">Add</span>
                      </>
                    )}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      multiple
                      onChange={handleImageUpload}
                      className="hidden"
                      disabled={isProcessingImages}
                      aria-required="true"
                      aria-invalid={Boolean(fieldErrors.images)}
                    />
                  </label>
                )}
              </div>
            )}

            <p className="text-xs text-muted-foreground">
              Supported: JPG, PNG, WebP. Max 5MB per image. AI property analysis is coming soon.
            </p>
          </div>

          {/* Location Section */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <Label className="text-sm font-medium">Location</Label>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleUseLocation}
                disabled={isGettingLocation}
                className="gap-2 text-primary border-primary hover:bg-primary/10"
              >
                {isGettingLocation ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Detecting...
                  </>
                ) : (
                  <>
                    <MapPin className="w-4 h-4" />
                    Use Current Location
                  </>
                )}
              </Button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-sm font-medium">
                  City <span className="text-destructive">*</span>
                </Label>
                <Select
                  value={formData.city}
                  onValueChange={(value) => {
                    setLocationCoordinates(null);
                    handleInputChange('city', value);
                  }}
                >
                  <SelectTrigger
                    id="city"
                    className={cn('rounded-lg', fieldErrors.city && 'border-destructive focus-visible:ring-destructive')}
                    aria-invalid={Boolean(fieldErrors.city)}
                    aria-describedby={fieldErrors.city ? 'city-error' : undefined}
                  >
                    <SelectValue placeholder="Select city" />
                  </SelectTrigger>
                  <SelectContent>
                    {indianCities.map((city) => (
                      <SelectItem key={city} value={city}>
                        {city}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FieldError id="city-error" message={fieldErrors.city} />
              </div>

              <div className="space-y-2">
                <Label htmlFor="area" className="text-sm font-medium">
                  Area/Locality <span className="text-destructive">*</span>
                </Label>
                <LocationAutocompleteInput
                  id="area"
                  placeholder="e.g., Koramangala"
                  value={formData.area}
                  aria-invalid={Boolean(fieldErrors.area)}
                  aria-describedby={fieldErrors.area ? 'area-error' : undefined}
                  className={fieldErrors.area ? 'border-destructive focus-visible:ring-destructive' : undefined}
                  city={formData.city}
                  locationBias={locationCoordinates}
                  onChange={(v) => {
                    setLocationCoordinates(null);
                    handleInputChange('area', v);
                  }}
                  onSelect={(s) => {
                    if (s.mapLink) {
                      handleMapLinkResolved(s);
                      return;
                    }
                    handleInputChange('area', s.main_text);
                    if (s.lat !== undefined && s.lng !== undefined) {
                      setLocationCoordinates({ lat: s.lat, lng: s.lng });
                    }
                    if (s.secondary_text) {
                      const matchedCity = indianCities.find((c) =>
                        s.secondary_text!.toLowerCase().includes(c.toLowerCase())
                      );
                      if (matchedCity) {
                        if (matchedCity !== formData.city) setLocationCoordinates(null);
                        handleInputChange('city', matchedCity);
                      }
                    }
                  }}
                />
                <FieldError id="area-error" message={fieldErrors.area} />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="googleMapsLink" className="text-sm font-medium">
                Google Maps Link
              </Label>
              <LocationAutocompleteInput
                id="googleMapsLink"
                placeholder="Paste or type a Google Maps link"
                value={googleMapsLink}
                onChange={(value) => {
                  setGoogleMapsLink(value);
                  setLocationCoordinates(null);
                }}
                onSelect={handleMapLinkResolved}
                mapLinkOnly
                locationBias={locationCoordinates}
              />
              <p className="text-xs text-muted-foreground">
                Enter or paste a map link to fill the city, area, address, and map pin.
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="address" className="text-sm font-medium">
                Full Address
              </Label>
              <LocationAutocompleteInput
                id="address"
                placeholder="Complete address with landmarks"
                value={formData.address}
                city={formData.city}
                locationBias={locationCoordinates}
                onChange={(v) => handleInputChange('address', v)}
                onSelect={(s) => {
                  if (s.mapLink) handleMapLinkResolved(s);
                  else handleInputChange('address', s.description);
                }}
              />
            </div>
          </div>

          {/* Property Details */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="space-y-2">
              <Label htmlFor="bedrooms" className="text-sm font-medium">
                Bedrooms
              </Label>
              <Input
                id="bedrooms"
                type="number"
                min="0"
                placeholder="0"
                value={formData.bedrooms}
                onChange={(e) => handleInputChange('bedrooms', e.target.value)}
                className="rounded-lg"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="bathrooms" className="text-sm font-medium">
                Bathrooms
              </Label>
              <Input
                id="bathrooms"
                type="number"
                min="0"
                placeholder="0"
                value={formData.bathrooms}
                onChange={(e) => handleInputChange('bathrooms', e.target.value)}
                className="rounded-lg"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="sqft" className="text-sm font-medium">
                Area (sqft)
              </Label>
              <Input
                id="sqft"
                type="number"
                min="0"
                placeholder="0"
                value={formData.sqft}
                onChange={(e) => handleInputChange('sqft', e.target.value)}
                className="rounded-lg"
              />
            </div>

            <div className="space-y-2">
              <Label className="text-sm font-medium">
                Available From
              </Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={cn(
                      "w-full justify-start text-left font-normal rounded-lg",
                      !availableDate && "text-muted-foreground"
                    )}
                  >
                    <Calendar className="mr-2 h-4 w-4" />
                    {availableDate ? format(availableDate, "dd-MM-yyyy") : <span>dd-mm-yyyy</span>}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <CalendarComponent
                    mode="single"
                    selected={availableDate}
                    onSelect={setAvailableDate}
                    initialFocus
                    className={cn("p-3 pointer-events-auto")}
                  />
                </PopoverContent>
              </Popover>
            </div>
          </div>

          {/* Contact Number */}
          <div className="space-y-2">
            <Label htmlFor="contactNumber" className="text-sm font-medium">
              Contact Number <span className="text-destructive">*</span>
            </Label>
            <div className="flex">
              <span className="flex items-center px-3 rounded-l-lg border border-r-0 bg-muted text-sm text-muted-foreground">
                +91
              </span>
              <Input
                id="contactNumber"
                type="tel"
                inputMode="numeric"
                pattern="[1-9][0-9]{9}"
                placeholder="10-digit mobile number"
                value={formData.contactNumber}
                onChange={(e) => handleInputChange('contactNumber', e.target.value)}
                className={cn('rounded-l-none', fieldErrors.contactNumber && 'border-destructive focus-visible:ring-destructive')}
                autoComplete="tel-national"
                aria-invalid={Boolean(fieldErrors.contactNumber)}
                aria-describedby={fieldErrors.contactNumber ? 'contactNumber-error' : undefined}
              />
            </div>
            <FieldError id="contactNumber-error" message={fieldErrors.contactNumber} />
            <p className="text-xs text-muted-foreground">
              Enter 10 digits. This number will be visible to everyone viewing your listing.
            </p>
          </div>

          {/* Description */}
          <div className="space-y-2">
            <Label htmlFor="description" className="text-sm font-medium">
              Description
            </Label>
            <Textarea
              id="description"
              placeholder="Describe your property, amenities, nearby facilities, etc."
              value={formData.description}
              onChange={(e) => handleInputChange('description', e.target.value)}
              className="rounded-lg min-h-[100px] resize-none"
            />
          </div>

          {/* Property Videos */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <Label className="text-sm font-medium">
                Property Videos (Max 2)
              </Label>
              <span className="text-xs text-muted-foreground">{selectedVideoCount}/2</span>
            </div>

            <div className="flex flex-wrap gap-3">
              {visibleSavedVideoPaths.map((path, index) => (
                <div key={path} className="relative w-24 h-20 rounded-lg bg-muted flex items-center justify-center group">
                  <Video className="w-6 h-6 text-muted-foreground" />
                  <span className="absolute bottom-1 text-[10px] text-muted-foreground">
                    Saved video {index + 1}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeVideo(index)}
                    aria-label={`Remove saved video ${index + 1}`}
                    className="absolute inset-0 bg-foreground/50 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity rounded-lg"
                  >
                    <Trash2 className="w-5 h-5 text-background" />
                  </button>
                </div>
              ))}
              {videos.map((video, index) => (
                <div key={index} className="relative w-24 h-20 rounded-lg bg-muted flex items-center justify-center group">
                  <Video className="w-6 h-6 text-muted-foreground" />
                  <span className="absolute bottom-1 text-[10px] text-muted-foreground">
                    {(video.size / (1024 * 1024)).toFixed(1)} MB
                  </span>
                  <button
                    type="button"
                    onClick={() => removeVideo(visibleSavedVideoPaths.length + index)}
                    aria-label={`Remove ${video.name}`}
                    className="absolute inset-0 bg-foreground/50 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity rounded-lg"
                  >
                    <Trash2 className="w-5 h-5 text-background" />
                  </button>
                </div>
              ))}

              {isProcessingVideos && (
                <div className="w-24 h-20 rounded-lg bg-muted flex flex-col items-center justify-center">
                  <Loader2 className="w-5 h-5 animate-spin text-primary" />
                  <span className="text-[10px] text-muted-foreground mt-1">Compressing</span>
                </div>
              )}

              {selectedVideoCount < 2 && !isProcessingVideos && (
                <label className="w-24 h-20 rounded-lg border-2 border-dashed border-border hover:border-primary flex flex-col items-center justify-center cursor-pointer transition-colors">
                  <Video className="w-5 h-5 text-muted-foreground" />
                  <span className="text-xs text-muted-foreground mt-1">Add Video</span>
                  <input
                    type="file"
                    accept="video/mp4,video/quicktime,video/webm"
                    onChange={handleVideoUpload}
                    className="hidden"
                  />
                </label>
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              Supported: MP4, MOV, WebM. Max 10 MB per video; larger videos are compressed before upload.
            </p>
          </div>

          {/* Featured post promotion is not available yet. */}
          <div className="rounded-xl border-2 border-amber-500/30 bg-gradient-to-r from-amber-500/5 to-orange-500/5 p-4 space-y-3">
            <div className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-amber-500" />
              <h3 className="font-semibold text-foreground">Boost Your Listing</h3>
              <span className="ml-auto text-xs font-medium px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-600">Coming Soon</span>
            </div>
            <p className="text-sm text-muted-foreground">
              Featured promotion across social platforms is coming soon. Posting a property is free.
            </p>
            <div className="grid grid-cols-5 gap-2">
              {['Facebook', 'Instagram', 'WhatsApp', 'YouTube', 'LinkedIn'].map((platform) => (
                <div key={platform} className="text-center">
                  <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-1">
                    <Sparkles className="w-4 h-4 text-primary" />
                  </div>
                  <span className="text-[10px] text-muted-foreground leading-tight">{platform}</span>
                </div>
              ))}
            </div>
            <Button type="button" variant="outline" className="w-full gap-2" disabled>
              <Sparkles className="w-4 h-4" />
              Featured promotion coming soon
            </Button>
          </div>

          {/* Submit Button */}
          <div className="grid gap-3 sm:grid-cols-2">
            <Button
              type="button"
              variant="outline"
              className="w-full rounded-lg h-12 text-base font-semibold"
              onClick={() => void handleSaveDraft()}
              disabled={!hasDraftContent || isSubmitting || isProcessingVideos || isRestoringDraft}
            >
              {draftSaveState === 'saving' ? 'Saving draft...' : 'Save Draft'}
            </Button>
            <Button
              type="submit"
              className="w-full rounded-lg h-12 text-base font-semibold"
              disabled={isSubmitting || isProcessingVideos || isRestoringDraft}
            >
              {isSubmitting ? 'Posting...' : isProcessingVideos ? 'Compressing video...' : 'Post Property'}
            </Button>
          </div>
          </fieldset>
        </form>
      </DialogContent>
      <AlertDialog open={showFreeLimitPrompt} onOpenChange={setShowFreeLimitPrompt}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Free listing limit reached</AlertDialogTitle>
            <AlertDialogDescription>
              You have used all {FREE_POST_LIMIT} free listings. Would you like to upgrade to Homingo Pro to post more?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Not now</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                setShowFreeLimitPrompt(false);
                onClose();
                navigate('/homingo-premium');
              }}
            >
              View Premium
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Dialog>
  );
};

export default PostPropertyForm;
