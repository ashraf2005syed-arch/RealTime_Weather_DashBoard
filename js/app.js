/**
 * Master Application Controller & Event Orchestrator
 * Integrates WeatherAPI, WeatherFx, WeatherChart, StorageManager, and UI.
 */
const App = (() => {
  let currentUnit = 'metric';
  let isLoading = false;

  /**
   * Initializes the application
   */
  async function init() {
    // 1. Initialize Subsystems
    WeatherFx.init('weather-canvas');
    WeatherChart.init('hourly-chart-svg');
    
    // 2. Load Stored Unit Preference
    currentUnit = StorageManager.getUnit();
    updateUnitButtons(currentUnit);

    // 3. Bind Event Listeners
    setupEventListeners();

    // 4. Load Initial Weather (Last searched location or London fallback)
    const initialLocation = StorageManager.getLastLocation();
    await loadWeather(initialLocation);
  }

  /**
   * Primary Action: Fetches and displays weather for city or coordinates
   */
  async function loadWeather(query, isSilent = false) {
    if (isLoading) return;
    isLoading = true;
    showLoadingState(true);

    try {
      const data = await WeatherAPI.getWeather(query);
      
      // Save location & add to recent searches
      StorageManager.setLastLocation({
        name: data.cityName,
        country: data.countryCode,
        lat: data.lat,
        lon: data.lon
      });
      StorageManager.addRecentSearch(data.cityName);

      // Render Dashboard
      UI.renderDashboard(data, currentUnit);
      
      if (!isSilent) {
        UI.showToast(`Showing weather for ${data.cityName}, ${data.countryCode}`, 'success');
      }
    } catch (err) {
      console.error('Failed to load weather:', err);
      UI.showToast(err.message || 'Unable to fetch weather data. Please try another city.', 'error', 5000);
    } finally {
      isLoading = false;
      showLoadingState(false);
    }
  }

  /**
   * Switch Temperature & Speed Units
   */
  function setUnit(unit) {
    if (unit === currentUnit) return;
    currentUnit = unit;
    StorageManager.setUnit(unit);
    updateUnitButtons(unit);

    const activeData = UI.getActiveWeather();
    if (activeData) {
      UI.renderDashboard(activeData, currentUnit);
      UI.showToast(`Switched units to ${unit === 'metric' ? 'Celsius (°C, km/h)' : 'Fahrenheit (°F, mph)'}`, 'info', 2000);
    }
  }

  function updateUnitButtons(unit) {
    const btnC = document.getElementById('unit-c-btn');
    const btnF = document.getElementById('unit-f-btn');
    if (unit === 'metric') {
      btnC.classList.add('active');
      btnF.classList.remove('active');
    } else {
      btnF.classList.add('active');
      btnC.classList.remove('active');
    }
  }

  /**
   * Geolocation GPS Trigger
   */
  function handleGeolocation() {
    if (!navigator.geolocation) {
      UI.showToast('Geolocation is not supported by your browser.', 'error');
      return;
    }

    UI.showToast('Detecting your location via GPS...', 'info', 2500);
    const geoBtn = document.getElementById('geolocate-btn');
    if (geoBtn) geoBtn.classList.add('loading');

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        if (geoBtn) geoBtn.classList.remove('loading');
        const coords = {
          lat: pos.coords.latitude,
          lon: pos.coords.longitude,
          name: 'My Location'
        };
        await loadWeather(coords);
      },
      (err) => {
        if (geoBtn) geoBtn.classList.remove('loading');
        let msg = 'Unable to retrieve your location.';
        if (err.code === 1) msg = 'Location access was denied. Please allow permissions in your browser.';
        else if (err.code === 2) msg = 'Position unavailable. Check your network or GPS.';
        UI.showToast(msg, 'warning', 4500);
      },
      { timeout: 10000, enableHighAccuracy: false }
    );
  }

  /**
   * Visual Loading State
   */
  function showLoadingState(show) {
    const searchBtn = document.getElementById('search-btn');
    if (searchBtn) {
      if (show) {
        searchBtn.innerHTML = `<i class="ri-loader-4-line ri-spin"></i> <span>Searching...</span>`;
        searchBtn.disabled = true;
      } else {
        searchBtn.innerHTML = `<span>Search</span> <i class="ri-arrow-right-line"></i>`;
        searchBtn.disabled = false;
      }
    }
  }

  /**
   * Wire up DOM event handlers
   */
  function setupEventListeners() {
    const searchForm = document.getElementById('search-form');
    const searchInput = document.getElementById('search-input');
    const clearBtn = document.getElementById('clear-search-btn');
    const suggestionsBox = document.getElementById('search-suggestions');

    // 1. Search Form Submission
    searchForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const query = searchInput.value.trim();
      if (!query) {
        UI.showToast('Please enter a city or location name.', 'warning');
        return;
      }
      suggestionsBox.classList.add('hidden');
      loadWeather(query);
    });

    // 2. Search Autocomplete Debounce
    let debounceTimer;
    searchInput.addEventListener('input', (e) => {
      const val = e.target.value;
      if (val.length > 0) {
        clearBtn.classList.remove('hidden');
      } else {
        clearBtn.classList.add('hidden');
        suggestionsBox.classList.add('hidden');
      }

      clearTimeout(debounceTimer);
      if (val.trim().length >= 2) {
        debounceTimer = setTimeout(async () => {
          const suggestions = await WeatherAPI.searchSuggestions(val);
          UI.renderSuggestions(suggestions, (selected) => {
            searchInput.value = `${selected.name}, ${selected.country}`;
            loadWeather({
              name: selected.name,
              country: selected.country,
              lat: selected.lat,
              lon: selected.lon
            });
          });
        }, 300);
      }
    });

    // Clear Search Input Button
    clearBtn.addEventListener('click', () => {
      searchInput.value = '';
      clearBtn.classList.add('hidden');
      suggestionsBox.classList.add('hidden');
      searchInput.focus();
    });

    // Hide suggestions on outside click
    document.addEventListener('click', (e) => {
      if (!searchForm.contains(e.target) && !suggestionsBox.contains(e.target)) {
        suggestionsBox.classList.add('hidden');
      }
    });

    // 3. Unit Toggle Buttons
    document.getElementById('unit-c-btn').addEventListener('click', () => setUnit('metric'));
    document.getElementById('unit-f-btn').addEventListener('click', () => setUnit('imperial'));

    // 4. Geolocation Button
    document.getElementById('geolocate-btn').addEventListener('click', handleGeolocation);

    // 5. Toggle Favorite Current City
    document.getElementById('toggle-favorite-btn').addEventListener('click', () => {
      const activeData = UI.getActiveWeather();
      if (!activeData) return;

      const cityName = activeData.cityName;
      if (StorageManager.isFavorite(cityName)) {
        StorageManager.removeFavorite(cityName);
        UI.showToast(`Removed "${cityName}" from favorites`, 'info');
      } else {
        StorageManager.addFavorite({
          name: activeData.cityName,
          country: activeData.countryCode,
          lat: activeData.lat,
          lon: activeData.lon
        });
        UI.showToast(`Saved "${cityName}" to your favorites!`, 'success');
      }
      UI.updateFavoriteIcon(cityName);
      UI.renderQuickPills();
    });

    // 6. Favorites Modal Controls
    document.getElementById('favorites-menu-btn').addEventListener('click', () => UI.openModal('favorites-modal'));
    document.getElementById('close-favorites-btn').addEventListener('click', () => UI.closeModal('favorites-modal'));

    // 7. Settings Modal Controls
    document.getElementById('settings-btn').addEventListener('click', () => {
      // Pre-fill settings modal with stored values
      document.getElementById('api-mode-select').value = StorageManager.getApiMode();
      document.getElementById('owm-api-key').value = StorageManager.getApiKey();
      UI.openModal('settings-modal');
    });
    document.getElementById('close-settings-btn').addEventListener('click', () => UI.closeModal('settings-modal'));

    document.getElementById('save-settings-btn').addEventListener('click', () => {
      const mode = document.getElementById('api-mode-select').value;
      const key = document.getElementById('owm-api-key').value;
      StorageManager.setApiMode(mode);
      StorageManager.setApiKey(key);
      UI.closeModal('settings-modal');
      UI.showToast('Provider preferences updated successfully!', 'success');
      
      const active = UI.getActiveWeather();
      if (active) loadWeather({ name: active.cityName, lat: active.lat, lon: active.lon, country: active.countryCode });
    });

    document.getElementById('reset-settings-btn').addEventListener('click', () => {
      StorageManager.setApiMode('auto');
      StorageManager.setApiKey('');
      document.getElementById('api-mode-select').value = 'auto';
      document.getElementById('owm-api-key').value = '';
      UI.showToast('Reset settings to automatic default.', 'info');
    });

    // Toggle API Key Visibility
    document.getElementById('toggle-key-visibility').addEventListener('click', () => {
      const keyInput = document.getElementById('owm-api-key');
      const icon = document.querySelector('#toggle-key-visibility i');
      if (keyInput.type === 'password') {
        keyInput.type = 'text';
        icon.className = 'ri-eye-off-line';
      } else {
        keyInput.type = 'password';
        icon.className = 'ri-eye-line';
      }
    });

    // Weather FX Preset Buttons (in Settings Modal)
    document.querySelectorAll('.preset-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const preset = btn.getAttribute('data-preset');
        WeatherFx.setTheme(preset);
        UI.showToast(`Simulating atmospheric effect: ${btn.textContent.trim()}`, 'info', 2000);
      });
    });

    // Footer Shortcuts & Demo FX button triggers
    document.getElementById('footer-shortcuts-btn').addEventListener('click', () => UI.openModal('shortcuts-modal'));
    document.getElementById('close-shortcuts-btn').addEventListener('click', () => UI.closeModal('shortcuts-modal'));
    document.getElementById('footer-demo-weather-btn').addEventListener('click', () => UI.openModal('settings-modal'));

    // Close Modals on Backdrop Click
    document.querySelectorAll('.modal-backdrop').forEach(backdrop => {
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) backdrop.classList.add('hidden');
      });
    });

    // 8. Global Keyboard Shortcuts
    document.addEventListener('keydown', (e) => {
      // Don't trigger if user is typing in an input
      const isInputActive = ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName);

      if (e.key === 'Escape') {
        document.querySelectorAll('.modal-backdrop').forEach(m => m.classList.add('hidden'));
        suggestionsBox.classList.add('hidden');
        return;
      }

      if (!isInputActive) {
        if (e.key === '/') {
          e.preventDefault();
          searchInput.focus();
        } else if (e.key.toLowerCase() === 'u') {
          setUnit(currentUnit === 'metric' ? 'imperial' : 'metric');
        } else if (e.key.toLowerCase() === 'l') {
          handleGeolocation();
        } else if (e.key.toLowerCase() === 'f') {
          UI.openModal('favorites-modal');
        }
      }
    });

    // 9. Resize listener to re-draw chart
    window.addEventListener('resize', () => {
      const activeData = UI.getActiveWeather();
      if (activeData) {
        WeatherChart.render(activeData.hourly, currentUnit === 'metric');
      }
    });
  }

  return {
    init,
    loadWeather,
    setUnit
  };
})();

// Expose to window and initialize on DOM Ready
window.App = App;
document.addEventListener('DOMContentLoaded', () => {
  App.init();
});
