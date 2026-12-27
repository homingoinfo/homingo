import { createContext, ReactNode, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';

interface SavedPropertiesContextValue {
  savedIds: Set<string>;
  pendingIds: Set<string>;
  isLoading: boolean;
  loadError: string | null;
  storageMode: 'cloud' | 'local-only';
  refreshSaved: () => Promise<void>;
  toggleSaved: (propertyId: string) => Promise<void>;
}

const SavedPropertiesContext = createContext<SavedPropertiesContextValue | undefined>(undefined);
const LOCAL_SAVED_KEY_PREFIX = 'homingo:saved-properties:';

const getLocalSavedIds = (userId: string) => {
  const savedValue = window.localStorage.getItem(`${LOCAL_SAVED_KEY_PREFIX}${userId}`);
  if (!savedValue) return new Set<string>();

  const parsedValue: unknown = JSON.parse(savedValue);
  if (!Array.isArray(parsedValue) || !parsedValue.every((value) => typeof value === 'string')) {
    throw new Error('Saved properties stored on this device could not be read.');
  }
  return new Set(parsedValue);
};

const setLocalSavedIds = (userId: string, savedIds: Set<string>) => {
  window.localStorage.setItem(
    `${LOCAL_SAVED_KEY_PREFIX}${userId}`,
    JSON.stringify([...savedIds])
  );
};

const isSavedPropertiesTableMissing = (error: { code?: string; message?: string }) =>
  error.code === 'PGRST205'
  || error.message?.includes("Could not find the table 'public.saved_properties' in the schema cache");

export const useSavedProperties = () => {
  const context = useContext(SavedPropertiesContext);
  if (!context) {
    throw new Error('useSavedProperties must be used within a SavedPropertiesProvider');
  }
  return context;
};

export const SavedPropertiesProvider = ({ children }: { children: ReactNode }) => {
  const { user } = useAuth();
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const [pendingIds, setPendingIds] = useState<Set<string>>(new Set());
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [storageMode, setStorageMode] = useState<'cloud' | 'local-only'>('cloud');
  const pendingIdsRef = useRef(new Set<string>());

  const refreshSaved = useCallback(async () => {
    if (!user) {
      setSavedIds(new Set());
      setLoadError(null);
      setStorageMode('cloud');
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    try {
      const localIds = getLocalSavedIds(user.id);
      const { data, error } = await supabase
        .from('saved_properties')
        .select('property_id')
        .eq('user_id', user.id);
      if (error && isSavedPropertiesTableMissing(error)) {
        setSavedIds(localIds);
        setStorageMode('local-only');
        setLoadError(null);
        return;
      }
      if (error) throw new Error(error.message);

      const remoteIds = new Set((data || []).map((savedProperty) => savedProperty.property_id));
      const idsToSync = [...localIds]
        .filter((propertyId) => !remoteIds.has(propertyId))
        .map((propertyId) => ({ user_id: user.id, property_id: propertyId }));

      if (idsToSync.length) {
        const { error: syncError } = await supabase.from('saved_properties').insert(idsToSync);
        if (syncError) throw new Error(syncError.message);
      }

      const mergedIds = new Set([...remoteIds, ...localIds]);
      setSavedIds(mergedIds);
      setStorageMode('cloud');
      window.localStorage.removeItem(`${LOCAL_SAVED_KEY_PREFIX}${user.id}`);
      setLoadError(null);
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : 'Could not load saved properties.');
    } finally {
      setIsLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void refreshSaved();
  }, [refreshSaved]);

  const toggleSaved = async (propertyId: string) => {
    if (!user) throw new Error('Sign in to save properties.');
    if (pendingIdsRef.current.has(propertyId)) return;

    pendingIdsRef.current.add(propertyId);
    setPendingIds(new Set(pendingIdsRef.current));
    try {
      const isSaved = savedIds.has(propertyId);
      const result = isSaved
        ? await supabase
            .from('saved_properties')
            .delete()
            .eq('user_id', user.id)
            .eq('property_id', propertyId)
        : await supabase
            .from('saved_properties')
            .insert({ user_id: user.id, property_id: propertyId });

      if (result.error && isSavedPropertiesTableMissing(result.error)) {
        setStorageMode('local-only');
        const updated = getLocalSavedIds(user.id);
        if (isSaved) updated.delete(propertyId);
        else updated.add(propertyId);
        setLocalSavedIds(user.id, updated);
        setSavedIds(updated);
        setLoadError(null);
        return;
      }
      if (result.error) throw new Error(result.error.message);

      setSavedIds((current) => {
        const updated = new Set(current);
        if (isSaved) updated.delete(propertyId);
        else updated.add(propertyId);
        return updated;
      });
      setLoadError(null);
    } finally {
      pendingIdsRef.current.delete(propertyId);
      setPendingIds(new Set(pendingIdsRef.current));
    }
  };

  return (
    <SavedPropertiesContext.Provider
      value={{ savedIds, pendingIds, isLoading, loadError, storageMode, refreshSaved, toggleSaved }}
    >
      {children}
    </SavedPropertiesContext.Provider>
  );
};
