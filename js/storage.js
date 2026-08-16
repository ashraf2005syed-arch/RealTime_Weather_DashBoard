/**
 * Storage Manager Module
 * Encapsulates persistent state in LocalStorage with fallback defaults
 */
const StorageManager = (() => {
  const KEYS = {
    UNIT: 'atmospherex_unit',
    FAVORITES: 'atmospherex_favorites',
    RECENT: 'atmospherex_recent',
    API_MODE: 'atmospherex_api_mode',
    API_KEY: 'atmospherex_api_key',
    LAST_LOCATION: 'atmospherex_last_location'
  };

  const DEFAULT_FAVORITES = [
    { name: 'London', country: 'GB', lat: 51.5074, lon: -0.1278 },
    { name: 'Tokyo', country: 'JP', lat: 35.6762, lon: 139.6503 },
    { name: 'New York', country: 'US', lat: 40.7128, lon: -74.0060 },
    { name: 'Paris', country: 'FR', lat: 48.8566, lon: 2.3522 }
  ];

  // Helper to safely access localStorage
  const isStorageAvailable = () => {
    try {
      const test = '__storage_test__';
      localStorage.setItem(test, test);
      localStorage.removeItem(test);
      return true;
    } catch (e) {
      return false;
    }
  };

  const hasStorage = isStorageAvailable();

  return {
    // Temperature & Speed Units: 'metric' (°C, km/h) or 'imperial' (°F, mph)
    getUnit() {
      if (!hasStorage) return 'metric';
      return localStorage.getItem(KEYS.UNIT) || 'metric';
    },
    setUnit(unit) {
      if (hasStorage) localStorage.setItem(KEYS.UNIT, unit);
    },

    // Favorites List
    getFavorites() {
      if (!hasStorage) return DEFAULT_FAVORITES;
      const data = localStorage.getItem(KEYS.FAVORITES);
      if (!data) {
        this.setFavorites(DEFAULT_FAVORITES);
        return DEFAULT_FAVORITES;
      }
      try {
        return JSON.parse(data);
      } catch (e) {
        return DEFAULT_FAVORITES;
      }
    },
    setFavorites(favs) {
      if (hasStorage) localStorage.setItem(KEYS.FAVORITES, JSON.stringify(favs));
    },
    addFavorite(cityObj) {
      const favs = this.getFavorites();
      if (!favs.some(f => f.name.toLowerCase() === cityObj.name.toLowerCase())) {
        favs.unshift(cityObj);
        this.setFavorites(favs);
      }
      return favs;
    },
    removeFavorite(cityName) {
      let favs = this.getFavorites();
      favs = favs.filter(f => f.name.toLowerCase() !== cityName.toLowerCase());
      this.setFavorites(favs);
      return favs;
    },
    isFavorite(cityName) {
      if (!cityName) return false;
      const favs = this.getFavorites();
      return favs.some(f => f.name.toLowerCase() === cityName.toLowerCase());
    },

    // Recent Searches
    getRecentSearches() {
      if (!hasStorage) return ['London', 'Tokyo', 'New York', 'Sydney'];
      const data = localStorage.getItem(KEYS.RECENT);
      if (!data) return ['London', 'Tokyo', 'New York', 'Sydney'];
      try {
        return JSON.parse(data);
      } catch (e) {
        return ['London', 'Tokyo', 'New York', 'Sydney'];
      }
    },
    addRecentSearch(cityName) {
      if (!cityName) return;
      let recent = this.getRecentSearches().filter(c => c.toLowerCase() !== cityName.toLowerCase());
      recent.unshift(cityName);
      if (recent.length > 8) recent = recent.slice(0, 8);
      if (hasStorage) localStorage.setItem(KEYS.RECENT, JSON.stringify(recent));
    },

    // API Mode & Key Settings
    getApiMode() {
      if (!hasStorage) return 'auto';
      return localStorage.getItem(KEYS.API_MODE) || 'auto';
    },
    setApiMode(mode) {
      if (hasStorage) localStorage.setItem(KEYS.API_MODE, mode);
    },
    getApiKey() {
      if (!hasStorage) return '';
      return localStorage.getItem(KEYS.API_KEY) || '';
    },
    setApiKey(key) {
      if (hasStorage) localStorage.setItem(KEYS.API_KEY, key.trim());
    },

    // Last viewed Location
    getLastLocation() {
      if (!hasStorage) return { name: 'London', lat: 51.5074, lon: -0.1278, country: 'GB' };
      const data = localStorage.getItem(KEYS.LAST_LOCATION);
      if (!data) return { name: 'London', lat: 51.5074, lon: -0.1278, country: 'GB' };
      try {
        return JSON.parse(data);
      } catch (e) {
        return { name: 'London', lat: 51.5074, lon: -0.1278, country: 'GB' };
      }
    },
    setLastLocation(locObj) {
      if (hasStorage) localStorage.setItem(KEYS.LAST_LOCATION, JSON.stringify(locObj));
    }
  };
})();
