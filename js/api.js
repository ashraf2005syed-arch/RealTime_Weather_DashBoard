/**
 * Weather API Client Layer
 * Handles asynchronous HTTP requests, endpoint switching (OpenWeatherMap, Open-Meteo, Mock),
 * request cancellation with AbortController, and robust error management.
 */
const WeatherAPI = (() => {
  // Built-in public demo key (users can also provide their own in settings)
  const DEFAULT_OWM_KEY = 'bd5e378503939ddaee76f12ad7a97608';
  let activeAbortController = null;

  /**
   * Helper to get active API key
   */
  function getActiveApiKey() {
    const userKey = StorageManager.getApiKey();
    return userKey && userKey.length > 10 ? userKey : DEFAULT_OWM_KEY;
  }

  /**
   * Universal fetch with timeout and error wrapping
   */
  async function fetchJSON(url, signal = null, timeoutMs = 8000) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(url, {
        signal: signal || controller.signal
      });
      clearTimeout(timeout);

      if (!response.ok) {
        if (response.status === 404) {
          throw new Error('Location not found. Please check the spelling and try again.');
        } else if (response.status === 401) {
          throw new Error('Invalid or inactive API key. Switched to Open-Meteo live feed.');
        } else if (response.status === 429) {
          throw new Error('API rate limit reached. Switched to Open-Meteo live feed.');
        } else {
          throw new Error(`Weather service returned error (Status: ${response.status})`);
        }
      }

      return await response.json();
    } catch (err) {
      clearTimeout(timeout);
      if (err.name === 'AbortError') {
        throw new Error('Request timed out or was cancelled.');
      }
      throw err;
    }
  }

  /**
   * Primary method to fetch comprehensive weather dataset for a city or coordinates
   */
  async function getWeather(query) {
    const mode = StorageManager.getApiMode();

    if (mode === 'demo') {
      return getDemoWeather(query);
    }

    if (mode === 'openmeteo') {
      return fetchFromOpenMeteo(query);
    }

    // Default 'auto' or 'openweathermap': Try OpenWeatherMap first, fall back to Open-Meteo if needed
    try {
      return await fetchFromOpenWeatherMap(query);
    } catch (err) {
      console.warn('OpenWeatherMap request failed or unconfigured, falling back to Open-Meteo live stream:', err.message);
      try {
        const fallbackData = await fetchFromOpenMeteo(query);
        fallbackData.sourceName = 'Open-Meteo Live (Fallback)';
        return fallbackData;
      } catch (fallbackErr) {
        console.warn('Open-Meteo fallback also failed, using realistic simulation data:', fallbackErr.message);
        const demoData = getDemoWeather(query);
        demoData.sourceName = 'Simulation (Offline)';
        return demoData;
      }
    }
  }

  /**
   * Fetch from OpenWeatherMap API (Current + 5-day forecast)
   */
  async function fetchFromOpenWeatherMap(query) {
    const apiKey = getActiveApiKey();
    let lat, lon, cityName, countryCode;

    if (typeof query === 'object' && query.lat !== undefined) {
      lat = query.lat;
      lon = query.lon;
      cityName = query.name || 'Current Location';
      countryCode = query.country || '';
    } else {
      // Geocode city name to lat/lon
      const geoUrl = `https://api.openweathermap.org/geo/1.0/direct?q=${encodeURIComponent(query)}&limit=1&appid=${apiKey}`;
      const geoData = await fetchJSON(geoUrl);
      if (!geoData || geoData.length === 0) {
        throw new Error(`City "${query}" not found.`);
      }
      lat = geoData[0].lat;
      lon = geoData[0].lon;
      cityName = geoData[0].name;
      countryCode = geoData[0].country;
    }

    // Parallel fetch current weather and 5-day 3-hour forecast
    const currentUrl = `https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lon}&units=metric&appid=${apiKey}`;
    const forecastUrl = `https://api.openweathermap.org/data/2.5/forecast?lat=${lat}&lon=${lon}&units=metric&appid=${apiKey}`;

    const [currentRes, forecastRes] = await Promise.all([
      fetchJSON(currentUrl),
      fetchJSON(forecastUrl)
    ]);

    return normalizeOWMData(currentRes, forecastRes, cityName, countryCode);
  }

  /**
   * Normalizes OpenWeatherMap payloads into unified app schema
   */
  function normalizeOWMData(current, forecast, fallbackCity, fallbackCountry) {
    const now = Math.floor(Date.now() / 1000);
    const sunrise = current.sys.sunrise;
    const sunset = current.sys.sunset;
    const isDay = now >= sunrise && now <= sunset;

    // Process hourly list (next 8 3-hour steps = 24h)
    const hourly = (forecast.list || []).slice(0, 9).map(item => {
      const date = new Date(item.dt * 1000);
      return {
        timestamp: item.dt,
        timeLabel: date.toLocaleTimeString([], { hour: 'numeric', hour12: true }),
        tempC: Math.round(item.main.temp),
        tempF: Math.round((item.main.temp * 9/5) + 32),
        weatherId: item.weather[0].id,
        icon: getRemixIconClass(item.weather[0].id, item.sys.pod === 'd'),
        description: item.weather[0].description,
        pop: Math.round((item.pop || 0) * 100)
      };
    });

    // Group 5-day forecast by day
    const dailyMap = new Map();
    (forecast.list || []).forEach(item => {
      const dateStr = new Date(item.dt * 1000).toISOString().split('T')[0];
      if (!dailyMap.has(dateStr)) {
        dailyMap.set(dateStr, []);
      }
      dailyMap.get(dateStr).push(item);
    });

    const daily = [];
    let dayCount = 0;
    for (const [dateStr, items] of dailyMap.entries()) {
      if (dayCount >= 5) break;
      const temps = items.map(i => i.main.temp);
      const minTempC = Math.round(Math.min(...temps));
      const maxTempC = Math.round(Math.max(...temps));
      const midItem = items[Math.floor(items.length / 2)] || items[0];
      const maxPop = Math.max(...items.map(i => i.pop || 0));

      const dateObj = new Date(dateStr + 'T12:00:00');
      daily.push({
        dateStr,
        dayName: dayCount === 0 ? 'Today' : dateObj.toLocaleDateString([], { weekday: 'short' }),
        formattedDate: dateObj.toLocaleDateString([], { month: 'short', day: 'numeric' }),
        minTempC,
        maxTempC,
        minTempF: Math.round((minTempC * 9/5) + 32),
        maxTempF: Math.round((maxTempC * 9/5) + 32),
        weatherId: midItem.weather[0].id,
        icon: getRemixIconClass(midItem.weather[0].id, true),
        description: midItem.weather[0].description,
        pop: Math.round(maxPop * 100)
      });
      dayCount++;
    }

    // Estimate UV index (OWM free tier does not include onecall UV)
    const uvIndex = estimateUVIndex(current.coord.lat, isDay, current.clouds.all);

    return {
      cityName: current.name || fallbackCity,
      countryCode: current.sys.country || fallbackCountry || 'Global',
      lat: current.coord.lat,
      lon: current.coord.lon,
      timezoneOffset: current.timezone || 0,
      sourceName: 'OpenWeatherMap Live',
      current: {
        tempC: Math.round(current.main.temp),
        tempF: Math.round((current.main.temp * 9/5) + 32),
        feelsLikeC: Math.round(current.main.feels_like),
        feelsLikeF: Math.round((current.main.feels_like * 9/5) + 32),
        minTempC: Math.round(current.main.temp_min),
        maxTempC: Math.round(current.main.temp_max),
        minTempF: Math.round((current.main.temp_min * 9/5) + 32),
        maxTempF: Math.round((current.main.temp_max * 9/5) + 32),
        humidity: current.main.humidity,
        pressure: current.main.pressure,
        visibilityKm: Math.round((current.visibility || 10000) / 1000),
        visibilityMiles: Math.round(((current.visibility || 10000) / 1609.34) * 10) / 10,
        windSpeedKmh: Math.round(current.wind.speed * 3.6),
        windSpeedMph: Math.round(current.wind.speed * 2.237),
        windDeg: current.wind.deg || 0,
        windGustKmh: current.wind.gust ? Math.round(current.wind.gust * 3.6) : null,
        windGustMph: current.wind.gust ? Math.round(current.wind.gust * 2.237) : null,
        weatherId: current.weather[0].id,
        condition: current.weather[0].main,
        description: current.weather[0].description,
        icon: getRemixIconClass(current.weather[0].id, isDay),
        isDay,
        sunriseTimestamp: sunrise,
        sunsetTimestamp: sunset,
        uvIndex,
        dewPointC: Math.round(current.main.temp - ((100 - current.main.humidity) / 5)),
        dewPointF: Math.round(((current.main.temp - ((100 - current.main.humidity) / 5)) * 9/5) + 32),
        clouds: current.clouds.all
      },
      hourly,
      daily
    };
  }

  /**
   * Fetch from Open-Meteo (Completely Free, No API Key Required)
   */
  async function fetchFromOpenMeteo(query) {
    let lat, lon, cityName, countryCode;

    if (typeof query === 'object' && query.lat !== undefined) {
      lat = query.lat;
      lon = query.lon;
      cityName = query.name || 'Current Location';
      countryCode = query.country || '';
    } else {
      const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=1&language=en&format=json`;
      const geoData = await fetchJSON(geoUrl);
      if (!geoData.results || geoData.results.length === 0) {
        throw new Error(`Location "${query}" not found.`);
      }
      lat = geoData.results[0].latitude;
      lon = geoData.results[0].longitude;
      cityName = geoData.results[0].name;
      countryCode = geoData.results[0].country_code || 'Global';
    }

    const weatherUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,surface_pressure,wind_speed_10m,wind_direction_10m,wind_gusts_10m&hourly=temperature_2m,precipitation_probability,weather_code,uv_index&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,uv_index_max,precipitation_probability_max&timezone=auto`;

    const data = await fetchJSON(weatherUrl);
    return normalizeOpenMeteoData(data, cityName, countryCode, lat, lon);
  }

  /**
   * Normalizes Open-Meteo payloads into unified app schema
   */
  function normalizeOpenMeteoData(data, cityName, countryCode, lat, lon) {
    const cur = data.current;
    const isDay = cur.is_day === 1;
    const weatherId = mapWmoToOwm(cur.weather_code);
    const condMeta = getConditionInfo(weatherId);

    // Hourly Forecast (Next 24 hours)
    const hourly = [];
    const currentHourIndex = new Date().getHours();
    for (let i = currentHourIndex; i < currentHourIndex + 12 && i < data.hourly.time.length; i++) {
      const d = new Date(data.hourly.time[i]);
      const wmo = data.hourly.weather_code[i];
      const wId = mapWmoToOwm(wmo);
      const temp = Math.round(data.hourly.temperature_2m[i]);
      hourly.push({
        timestamp: Math.floor(d.getTime() / 1000),
        timeLabel: d.toLocaleTimeString([], { hour: 'numeric', hour12: true }),
        tempC: temp,
        tempF: Math.round((temp * 9/5) + 32),
        weatherId: wId,
        icon: getRemixIconClass(wId, true),
        description: getConditionInfo(wId).desc,
        pop: data.hourly.precipitation_probability ? data.hourly.precipitation_probability[i] : 0
      });
    }

    // Daily Forecast (5 Days)
    const daily = [];
    for (let i = 0; i < Math.min(5, data.daily.time.length); i++) {
      const d = new Date(data.daily.time[i] + 'T12:00:00');
      const wmo = data.daily.weather_code[i];
      const wId = mapWmoToOwm(wmo);
      const minC = Math.round(data.daily.temperature_2m_min[i]);
      const maxC = Math.round(data.daily.temperature_2m_max[i]);

      daily.push({
        dateStr: data.daily.time[i],
        dayName: i === 0 ? 'Today' : d.toLocaleDateString([], { weekday: 'short' }),
        formattedDate: d.toLocaleDateString([], { month: 'short', day: 'numeric' }),
        minTempC: minC,
        maxTempC: maxC,
        minTempF: Math.round((minC * 9/5) + 32),
        maxTempF: Math.round((maxC * 9/5) + 32),
        weatherId: wId,
        icon: getRemixIconClass(wId, true),
        description: getConditionInfo(wId).desc,
        pop: data.daily.precipitation_probability_max ? data.daily.precipitation_probability_max[i] : 0
      });
    }

    const sunriseIso = data.daily.sunrise ? data.daily.sunrise[0] : null;
    const sunsetIso = data.daily.sunset ? data.daily.sunset[0] : null;
    const sunriseTs = sunriseIso ? Math.floor(new Date(sunriseIso).getTime() / 1000) : Math.floor(Date.now() / 1000) - 21600;
    const sunsetTs = sunsetIso ? Math.floor(new Date(sunsetIso).getTime() / 1000) : Math.floor(Date.now() / 1000) + 21600;

    const tempC = Math.round(cur.temperature_2m);
    const humidity = Math.round(cur.relative_humidity_2m);

    return {
      cityName,
      countryCode,
      lat,
      lon,
      timezoneOffset: data.utc_offset_seconds || 0,
      sourceName: 'Open-Meteo Live API',
      current: {
        tempC,
        tempF: Math.round((tempC * 9/5) + 32),
        feelsLikeC: Math.round(cur.apparent_temperature),
        feelsLikeF: Math.round((cur.apparent_temperature * 9/5) + 32),
        minTempC: daily[0] ? daily[0].minTempC : tempC - 4,
        maxTempC: daily[0] ? daily[0].maxTempC : tempC + 4,
        minTempF: Math.round(((daily[0] ? daily[0].minTempC : tempC - 4) * 9/5) + 32),
        maxTempF: Math.round(((daily[0] ? daily[0].maxTempC : tempC + 4) * 9/5) + 32),
        humidity,
        pressure: Math.round(cur.surface_pressure || 1013),
        visibilityKm: 10,
        visibilityMiles: 6.2,
        windSpeedKmh: Math.round(cur.wind_speed_10m),
        windSpeedMph: Math.round(cur.wind_speed_10m * 0.621371),
        windDeg: Math.round(cur.wind_direction_10m),
        windGustKmh: cur.wind_gusts_10m ? Math.round(cur.wind_gusts_10m) : null,
        windGustMph: cur.wind_gusts_10m ? Math.round(cur.wind_gusts_10m * 0.621371) : null,
        weatherId,
        condition: condMeta.main,
        description: condMeta.desc,
        icon: getRemixIconClass(weatherId, isDay),
        isDay,
        sunriseTimestamp: sunriseTs,
        sunsetTimestamp: sunsetTs,
        uvIndex: data.daily.uv_index_max ? Math.round(data.daily.uv_index_max[0] * 10) / 10 : 4.5,
        dewPointC: Math.round(tempC - ((100 - humidity) / 5)),
        dewPointF: Math.round(((tempC - ((100 - humidity) / 5)) * 9/5) + 32),
        clouds: 20
      },
      hourly,
      daily
    };
  }

  /**
   * Search suggestions for autocomplete with debounce and request abortion
   */
  async function searchSuggestions(query) {
    if (!query || query.trim().length < 2) return [];

    if (activeAbortController) {
      activeAbortController.abort();
    }
    activeAbortController = new AbortController();

    const apiKey = getActiveApiKey();
    try {
      // Try OpenWeatherMap Geocoding first
      const url = `https://api.openweathermap.org/geo/1.0/direct?q=${encodeURIComponent(query)}&limit=5&appid=${apiKey}`;
      const data = await fetchJSON(url, activeAbortController.signal, 3000);
      return data.map(item => ({
        name: item.name,
        country: item.country,
        state: item.state || '',
        lat: item.lat,
        lon: item.lon
      }));
    } catch (e) {
      // Fallback to Open-Meteo Geocoding
      try {
        const fallbackUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=5&language=en&format=json`;
        const res = await fetchJSON(fallbackUrl, activeAbortController.signal, 3000);
        if (!res.results) return [];
        return res.results.map(r => ({
          name: r.name,
          country: r.country_code || '',
          state: r.admin1 || '',
          lat: r.latitude,
          lon: r.longitude
        }));
      } catch (err) {
        return [];
      }
    }
  }

  /**
   * Map WMO weather codes (Open-Meteo) to OpenWeatherMap IDs
   */
  function mapWmoToOwm(wmo) {
    if (wmo === 0) return 800; // Clear sky
    if (wmo === 1 || wmo === 2) return 801; // Partly cloudy
    if (wmo === 3) return 804; // Overcast
    if (wmo >= 45 && wmo <= 48) return 741; // Fog
    if (wmo >= 51 && wmo <= 55) return 300; // Drizzle
    if (wmo >= 61 && wmo <= 67) return 500; // Rain
    if (wmo >= 71 && wmo <= 77) return 600; // Snow
    if (wmo >= 80 && wmo <= 82) return 502; // Heavy Rain
    if (wmo >= 85 && wmo <= 86) return 602; // Heavy Snow
    if (wmo >= 95 && wmo <= 99) return 211; // Thunderstorm
    return 800;
  }

  function getConditionInfo(weatherId) {
    if (weatherId >= 200 && weatherId < 300) return { main: 'Thunderstorm', desc: 'Thunderstorms and rain' };
    if (weatherId >= 300 && weatherId < 600) return { main: 'Rain', desc: 'Showers and rain' };
    if (weatherId >= 600 && weatherId < 700) return { main: 'Snow', desc: 'Snow flurries' };
    if (weatherId >= 700 && weatherId < 800) return { main: 'Mist', desc: 'Foggy and hazy' };
    if (weatherId === 800) return { main: 'Clear', desc: 'Clear blue skies' };
    return { main: 'Cloudy', desc: 'Scattered clouds' };
  }

  /**
   * Icon mapper for Remix Icons
   */
  function getRemixIconClass(weatherId, isDay = true) {
    if (!weatherId) return isDay ? 'ri-sun-line icon-sun' : 'ri-moon-clear-line icon-moon';
    if (weatherId >= 200 && weatherId < 300) return 'ri-thunderstorms-fill icon-thunder';
    if (weatherId >= 300 && weatherId < 400) return 'ri-drizzle-fill icon-rain';
    if (weatherId >= 500 && weatherId < 600) return 'ri-heavy-showers-fill icon-rain';
    if (weatherId >= 600 && weatherId < 700) return 'ri-snowy-fill icon-snow';
    if (weatherId >= 700 && weatherId < 800) return 'ri-mist-fill icon-mist';
    if (weatherId === 800) return isDay ? 'ri-sun-fill icon-sun' : 'ri-moon-fill icon-moon';
    if (weatherId === 801 || weatherId === 802) return isDay ? 'ri-sun-cloudy-fill icon-cloud-sun' : 'ri-moon-cloudy-fill icon-moon';
    return 'ri-cloudy-fill icon-cloud';
  }

  function estimateUVIndex(lat, isDay, clouds = 0) {
    if (!isDay) return 0;
    const absLat = Math.abs(lat);
    let baseUV = Math.max(1, 11 - (absLat / 9));
    baseUV = baseUV * (1 - (clouds / 150));
    return Math.round(Math.max(1, baseUV) * 10) / 10;
  }

  /**
   * Realistic Demo Generator for zero-network testing
   */
  function getDemoWeather(query) {
    const cityName = typeof query === 'object' ? query.name : (query || 'London');
    const now = Math.floor(Date.now() / 1000);
    const isDay = true;

    return {
      cityName: cityName,
      countryCode: 'Demo',
      lat: 51.5074,
      lon: -0.1278,
      timezoneOffset: 0,
      sourceName: 'Demo Simulation',
      current: {
        tempC: 21,
        tempF: 70,
        feelsLikeC: 20,
        feelsLikeF: 68,
        minTempC: 16,
        maxTempC: 24,
        minTempF: 61,
        maxTempF: 75,
        humidity: 58,
        pressure: 1014,
        visibilityKm: 10,
        visibilityMiles: 6.2,
        windSpeedKmh: 15,
        windSpeedMph: 9.3,
        windDeg: 310,
        windGustKmh: 24,
        windGustMph: 15,
        weatherId: 801,
        condition: 'Partly Cloudy',
        description: 'Sunny intervals with gentle breeze',
        icon: 'ri-sun-cloudy-fill icon-cloud-sun',
        isDay,
        sunriseTimestamp: now - 18000,
        sunsetTimestamp: now + 25200,
        uvIndex: 5.4,
        dewPointC: 12,
        dewPointF: 54,
        clouds: 30
      },
      hourly: [
        { timestamp: now, timeLabel: 'Now', tempC: 21, tempF: 70, weatherId: 801, icon: 'ri-sun-cloudy-fill icon-cloud-sun', description: 'Partly Cloudy', pop: 10 },
        { timestamp: now + 3600, timeLabel: '1 PM', tempC: 22, tempF: 72, weatherId: 800, icon: 'ri-sun-fill icon-sun', description: 'Sunny', pop: 5 },
        { timestamp: now + 7200, timeLabel: '2 PM', tempC: 24, tempF: 75, weatherId: 800, icon: 'ri-sun-fill icon-sun', description: 'Sunny', pop: 0 },
        { timestamp: now + 10800, timeLabel: '3 PM', tempC: 23, tempF: 73, weatherId: 801, icon: 'ri-sun-cloudy-fill icon-cloud-sun', description: 'Partly Cloudy', pop: 15 },
        { timestamp: now + 14400, timeLabel: '4 PM', tempC: 22, tempF: 72, weatherId: 500, icon: 'ri-heavy-showers-fill icon-rain', description: 'Light Showers', pop: 60 },
        { timestamp: now + 18000, timeLabel: '5 PM', tempC: 20, tempF: 68, weatherId: 500, icon: 'ri-heavy-showers-fill icon-rain', description: 'Passing Rain', pop: 45 },
        { timestamp: now + 21600, timeLabel: '6 PM', tempC: 19, tempF: 66, weatherId: 802, icon: 'ri-cloudy-fill icon-cloud', description: 'Overcast', pop: 20 },
        { timestamp: now + 25200, timeLabel: '7 PM', tempC: 18, tempF: 64, weatherId: 800, icon: 'ri-moon-fill icon-moon', description: 'Clear Night', pop: 0 }
      ],
      daily: [
        { dateStr: '2026-08-16', dayName: 'Today', formattedDate: 'Aug 16', minTempC: 16, maxTempC: 24, minTempF: 61, maxTempF: 75, weatherId: 801, icon: 'ri-sun-cloudy-fill icon-cloud-sun', description: 'Partly Sunny', pop: 25 },
        { dateStr: '2026-08-17', dayName: 'Mon', formattedDate: 'Aug 17', minTempC: 15, maxTempC: 23, minTempF: 59, maxTempF: 73, weatherId: 500, icon: 'ri-heavy-showers-fill icon-rain', description: 'Light Showers', pop: 70 },
        { dateStr: '2026-08-18', dayName: 'Tue', formattedDate: 'Aug 18', minTempC: 14, maxTempC: 21, minTempF: 57, maxTempF: 70, weatherId: 211, icon: 'ri-thunderstorms-fill icon-thunder', description: 'Thunderstorm', pop: 85 },
        { dateStr: '2026-08-19', dayName: 'Wed', formattedDate: 'Aug 19', minTempC: 17, maxTempC: 26, minTempF: 63, maxTempF: 79, weatherId: 800, icon: 'ri-sun-fill icon-sun', description: 'Clear & Warm', pop: 5 },
        { dateStr: '2026-08-20', dayName: 'Thu', formattedDate: 'Aug 20', minTempC: 18, maxTempC: 27, minTempF: 64, maxTempF: 81, weatherId: 800, icon: 'ri-sun-fill icon-sun', description: 'Sunny & Bright', pop: 0 }
      ]
    };
  }

  return {
    getWeather,
    searchSuggestions,
    getRemixIconClass
  };
})();
