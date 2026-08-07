export async function fetchWithCache<T>(
  cacheKey: string, 
  fetcher: () => Promise<{ data: T | null; error: any }>
): Promise<{ data: T | null; error: any; isCached?: boolean }> {
  const isOffline = typeof navigator !== 'undefined' && !navigator.onLine;

  if (!isOffline) {
    try {
      const { data, error } = await fetcher();
      if (!error && data) {
        localStorage.setItem(`cache_${cacheKey}`, JSON.stringify(data));
        return { data, error: null };
      }
      return { data, error };
    } catch (err) {
      // If network fails during fetch, fallback to cache
      const cached = localStorage.getItem(`cache_${cacheKey}`);
      if (cached) {
        return { data: JSON.parse(cached), error: null, isCached: true };
      }
      return { data: null, error: err };
    }
  } else {
    const cached = localStorage.getItem(`cache_${cacheKey}`);
    if (cached) {
      return { data: JSON.parse(cached), error: null, isCached: true };
    }
    return { data: null, error: new Error('Offline and no cache available') };
  }
}
