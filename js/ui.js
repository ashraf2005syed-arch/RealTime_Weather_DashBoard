/**
 * UI Renderer & DOM Controller Module
 * Handles all dashboard DOM updates, animations, unit toggles, and toast alerts.
 */
const UI = (() => {
  let clockInterval = null;
  let activeWeatherData = null;

  /**
   * Primary Render: Updates all sections of the dashboard
   */
  function renderDashboard(data, unit = 'metric') {
    if (!data) return;
    activeWeatherData = data;
    const isMetric = unit === 'metric';

    // 1. Update Hero Location & Time
    document.getElementById('city-name').textContent = data.cityName;
    document.getElementById('country-code').textContent = data.countryCode;
    document.getElementById('source-name').textContent = data.sourceName || 'Live API';
    
    // Update Favorite Heart Icon
    updateFavoriteIcon(data.cityName);

    // Start Real-Time Local Clock
    startLocalClock(data.timezoneOffset);

    // 2. Update Hero Temperatures & Weather State
    const cur = data.current;
    const curTemp = isMetric ? cur.tempC : cur.tempF;
    const feelsLike = isMetric ? cur.feelsLikeC : cur.feelsLikeF;
    const minTemp = isMetric ? cur.minTempC : cur.minTempF;
    const maxTemp = isMetric ? cur.maxTempC : cur.maxTempF;

    document.getElementById('current-temp').textContent = `${curTemp}°`;
    document.getElementById('feels-like').textContent = `${feelsLike}°`;
    document.getElementById('temp-min').textContent = `${minTemp}°`;
    document.getElementById('temp-max').textContent = `${maxTemp}°`;
    document.getElementById('weather-description').textContent = cur.description;

    // Update Hero Icon
    const heroIconContainer = document.getElementById('hero-weather-icon');
    heroIconContainer.innerHTML = `<i class="${cur.icon}"></i>`;

    // Dynamic Summary Generator
    document.getElementById('weather-summary-text').textContent = generateSummaryText(cur, isMetric);

    // 3. Update Atmosphere Theme & Canvas FX
    WeatherFx.setCondition(cur.weatherId, cur.isDay);

    // 4. Render Hourly Timeline & Chart
    renderHourlyOutlook(data.hourly, isMetric);

    // 5. Render 5-Day Extended Forecast
    renderDailyForecast(data.daily, isMetric);

    // 6. Render Metrics Grid
    renderMetrics(cur, isMetric);

    // 7. Update Quick Pills Bar
    renderQuickPills();
  }

  /**
   * Dynamic weather summary sentence based on metrics
   */
  function generateSummaryText(cur, isMetric) {
    const temp = isMetric ? cur.tempC : cur.tempF;
    const isCold = isMetric ? temp < 10 : temp < 50;
    const isHot = isMetric ? temp > 28 : temp > 82;

    if (cur.weatherId >= 200 && cur.weatherId < 300) {
      return `Thunderstorms active in the area. Expect heavy precipitation and gusty winds up to ${isMetric ? cur.windSpeedKmh + ' km/h' : cur.windSpeedMph + ' mph'}.`;
    }
    if (cur.weatherId >= 500 && cur.weatherId < 600) {
      return `Rain showers currently occurring. Umbrella advised throughout the next several hours.`;
    }
    if (cur.weatherId >= 600 && cur.weatherId < 700) {
      return `Snowfall detected with chilly temperatures of ${temp}°. Bundle up if heading outdoors.`;
    }
    if (isHot) {
      return `Warm, sunny conditions with temperatures reaching ${temp}°. Stay hydrated and use sun protection.`;
    }
    if (isCold) {
      return `Crisp, cool air with temperatures around ${temp}°. Ideal for a warm layer.`;
    }
    return `Pleasant conditions with comfortable humidity at ${cur.humidity}% and good air quality.`;
  }

  /**
   * Renders the 24-hour horizontal forecast cards + SVG curve
   */
  function renderHourlyOutlook(hourlyList, isMetric) {
    const container = document.getElementById('hourly-timeline');
    if (!container || !hourlyList) return;
    container.innerHTML = '';

    hourlyList.forEach((item, index) => {
      const card = document.createElement('div');
      card.className = `hourly-item ${index === 0 ? 'is-now' : ''}`;
      const temp = isMetric ? item.tempC : item.tempF;

      card.innerHTML = `
        <span class="hourly-time">${index === 0 ? 'Now' : item.timeLabel}</span>
        <i class="${item.icon} hourly-icon"></i>
        <span class="hourly-temp">${temp}°</span>
        <span class="hourly-rain"><i class="ri-drop-line"></i> ${item.pop}%</span>
      `;
      container.appendChild(card);
    });

    // Render SVG curve
    WeatherChart.render(hourlyList, isMetric);
  }

  /**
   * Renders the 5-day forecast cards with high-low gradient range bars
   */
  function renderDailyForecast(dailyList, isMetric) {
    const container = document.getElementById('forecast-list');
    if (!container || !dailyList) return;
    container.innerHTML = '';

    // Calculate global min and max for relative range bar percentages
    const allMins = dailyList.map(d => isMetric ? d.minTempC : d.minTempF);
    const allMaxs = dailyList.map(d => isMetric ? d.maxTempC : d.maxTempF);
    const globalMin = Math.min(...allMins);
    const globalMax = Math.max(...allMaxs);
    const tempSpan = (globalMax - globalMin) || 1;

    dailyList.forEach(day => {
      const minTemp = isMetric ? day.minTempC : day.minTempF;
      const maxTemp = isMetric ? day.maxTempC : day.maxTempF;

      // Range bar percentages
      const leftPercent = Math.max(0, ((minTemp - globalMin) / tempSpan) * 100);
      const widthPercent = Math.max(12, (((maxTemp - minTemp) / tempSpan) * 100));

      const row = document.createElement('div');
      row.className = 'forecast-row';
      row.innerHTML = `
        <div class="forecast-day-group">
          <span class="forecast-day-name">${day.dayName}</span>
          <span class="forecast-day-date">${day.formattedDate}</span>
        </div>
        <div class="forecast-condition-group">
          <i class="${day.icon} forecast-icon"></i>
          <span class="forecast-condition-name" title="${day.description}">${day.description}</span>
        </div>
        <div class="forecast-range-bar-wrapper">
          <div class="forecast-range-bar" style="left: ${leftPercent}%; width: ${widthPercent}%;"></div>
        </div>
        <div class="forecast-temps-group">
          <span class="temp-min-val">${minTemp}°</span>
          <span class="temp-max-val">${maxTemp}°</span>
        </div>
      `;
      container.appendChild(row);
    });
  }

  /**
   * Renders the 6 detailed weather metrics
   */
  function renderMetrics(cur, isMetric) {
    // 1. Wind & Compass Dial
    const windSpeed = isMetric ? cur.windSpeedKmh : cur.windSpeedMph;
    const windUnit = isMetric ? 'km/h' : 'mph';
    document.getElementById('wind-speed').textContent = windSpeed;
    document.getElementById('wind-unit').textContent = windUnit;

    const compassArrow = document.getElementById('compass-arrow');
    if (compassArrow) {
      compassArrow.style.transform = `rotate(${cur.windDeg}deg)`;
    }

    const cardinalDir = getCardinalDirection(cur.windDeg);
    document.getElementById('wind-direction-text').textContent = `${cardinalDir} • ${cur.windDeg}°`;
    
    const gustVal = isMetric ? cur.windGustKmh : cur.windGustMph;
    document.getElementById('wind-gust').textContent = gustVal 
      ? `Gusts up to ${gustVal} ${windUnit}` 
      : `Consistent ${cardinalDir} air flow`;

    // Wind Level Badge
    const windLevelBadge = document.getElementById('wind-level');
    if (cur.windSpeedKmh < 15) {
      windLevelBadge.textContent = 'Light';
    } else if (cur.windSpeedKmh < 30) {
      windLevelBadge.textContent = 'Moderate';
    } else {
      windLevelBadge.textContent = 'Strong';
    }

    // 2. Sun Tracker & Solar Arc
    renderSunArc(cur.sunriseTimestamp, cur.sunsetTimestamp);

    // 3. UV Index
    const uv = cur.uvIndex || 0;
    document.getElementById('uv-index').textContent = uv.toFixed(1);
    const uvFill = document.getElementById('uv-fill');
    const uvPercent = Math.min(100, (uv / 11) * 100);
    if (uvFill) uvFill.style.width = `${uvPercent}%`;

    const uvBadge = document.getElementById('uv-risk-badge');
    const uvAdvice = document.getElementById('uv-advice');
    if (uv < 3) {
      uvBadge.textContent = 'Low';
      uvAdvice.textContent = 'No protection required for ordinary exposure.';
    } else if (uv < 6) {
      uvBadge.textContent = 'Moderate';
      uvAdvice.textContent = 'Wear sunglasses and SPF 30+ outdoors.';
    } else if (uv < 8) {
      uvBadge.textContent = 'High';
      uvAdvice.textContent = 'Seek shade during midday; cover skin.';
    } else {
      uvBadge.textContent = 'Very High';
      uvAdvice.textContent = 'Take full precautions. Avoid prolonged sun exposure.';
    }

    // 4. Humidity & Dew Point
    document.getElementById('humidity-val').textContent = cur.humidity;
    const humidityFill = document.getElementById('humidity-fill');
    if (humidityFill) humidityFill.style.width = `${cur.humidity}%`;

    const dewVal = isMetric ? cur.dewPointC : cur.dewPointF;
    document.getElementById('dew-point').textContent = `${dewVal}°${isMetric ? 'C' : 'F'}`;

    const humBadge = document.getElementById('humidity-badge');
    if (cur.humidity < 35) humBadge.textContent = 'Dry';
    else if (cur.humidity <= 65) humBadge.textContent = 'Comfortable';
    else humBadge.textContent = 'Humid';

    // 5. Air Pressure
    document.getElementById('pressure-val').textContent = cur.pressure;
    const pressureDesc = document.getElementById('pressure-desc');
    const pressureBadge = document.getElementById('pressure-badge');
    if (cur.pressure < 1005) {
      pressureBadge.textContent = 'Low';
      pressureDesc.textContent = 'Low barometric depression; rain likely';
    } else if (cur.pressure > 1022) {
      pressureBadge.textContent = 'High';
      pressureDesc.textContent = 'High pressure system; stable dry air';
    } else {
      pressureBadge.textContent = 'Normal';
      pressureDesc.textContent = 'Standard sea-level equilibrium';
    }

    // 6. Visibility
    const visVal = isMetric ? cur.visibilityKm : cur.visibilityMiles;
    const visUnit = isMetric ? 'km' : 'mi';
    document.getElementById('visibility-val').textContent = visVal;
    document.getElementById('visibility-unit').textContent = visUnit;
    
    const visBadge = document.getElementById('visibility-badge');
    const visDesc = document.getElementById('visibility-desc');
    if (cur.visibilityKm >= 10) {
      visBadge.textContent = 'Crystal Clear';
      visDesc.textContent = 'Optimal unobstructed line of sight';
    } else if (cur.visibilityKm >= 5) {
      visBadge.textContent = 'Good';
      visDesc.textContent = 'Slight haze in distant horizon';
    } else {
      visBadge.textContent = 'Poor';
      visDesc.textContent = 'Fog or precipitation reducing sight';
    }
  }

  /**
   * Sun Arc computation: calculates position of sun along SVG arc
   */
  function renderSunArc(sunriseTs, sunsetTs) {
    const sunriseDate = new Date(sunriseTs * 1000);
    const sunsetDate = new Date(sunsetTs * 1000);

    document.getElementById('sunrise-time').textContent = sunriseDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    document.getElementById('sunset-time').textContent = sunsetDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    const totalDaylightSec = sunsetTs - sunriseTs;
    const hours = Math.floor(totalDaylightSec / 3600);
    const minutes = Math.floor((totalDaylightSec % 3600) / 60);
    document.getElementById('daylight-duration').textContent = `${hours}h ${minutes}m Day`;

    const nowTs = Math.floor(Date.now() / 1000);
    let progress = (nowTs - sunriseTs) / totalDaylightSec;
    progress = Math.max(0, Math.min(1, progress));

    // Total arc path length for half circle (radius 85) = pi * 85 ~= 267
    const totalLength = 267;
    const dashOffset = totalLength - (progress * totalLength);
    const arcProgress = document.getElementById('sun-arc-progress');
    if (arcProgress) {
      arcProgress.style.strokeDashoffset = dashOffset;
    }

    // Position sun marker on SVG arc
    const marker = document.getElementById('sun-marker');
    if (marker) {
      // Angle: 180 deg (sunrise, left) to 0 deg (sunset, right)
      const angleRad = Math.PI * (1 - progress);
      const cx = 100, cy = 90, r = 85;
      const x = cx + r * Math.cos(angleRad);
      const y = cy - r * Math.sin(angleRad);
      
      const xPercent = (x / 200) * 100;
      const yPercent = (y / 100) * 100;
      marker.style.left = `${xPercent}%`;
      marker.style.top = `${yPercent}%`;
      marker.style.display = (nowTs >= sunriseTs && nowTs <= sunsetTs) ? 'flex' : 'none';
    }
  }

  /**
   * Helper: Degree to Cardinal
   */
  function getCardinalDirection(deg) {
    const cardinals = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
    const idx = Math.round((deg % 360) / 22.5) % 16;
    return cardinals[idx];
  }

  /**
   * Live Clock with Timezone Offset
   */
  function startLocalClock(timezoneOffsetSeconds = 0) {
    if (clockInterval) clearInterval(clockInterval);

    function updateClock() {
      const now = new Date();
      // UTC time + timezone offset
      const utc = now.getTime() + (now.getTimezoneOffset() * 60000);
      const targetTime = new Date(utc + (timezoneOffsetSeconds * 1000));

      const timeStr = targetTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      const dateStr = targetTime.toLocaleDateString([], { weekday: 'long', month: 'short', day: 'numeric', year: 'numeric' });
      
      const timeElem = document.getElementById('local-time');
      if (timeElem) {
        timeElem.textContent = `${dateStr} • ${timeStr}`;
      }
    }

    updateClock();
    clockInterval = setInterval(updateClock, 1000);
  }

  /**
   * Render Recent History / Pinned Quick Pills Bar
   */
  function renderQuickPills() {
    const container = document.getElementById('recent-pills-container');
    if (!container) return;
    container.innerHTML = '';

    const recent = StorageManager.getRecentSearches();
    recent.forEach(city => {
      const pill = document.createElement('button');
      pill.className = 'quick-pill';
      if (activeWeatherData && activeWeatherData.cityName.toLowerCase() === city.toLowerCase()) {
        pill.classList.add('active-pill');
      }
      pill.innerHTML = `<i class="ri-history-line"></i> <span>${city}</span>`;
      pill.addEventListener('click', () => {
        if (window.App && window.App.loadWeather) {
          window.App.loadWeather(city);
        }
      });
      container.appendChild(pill);
    });

    // Update Favorites Badge Count
    const favs = StorageManager.getFavorites();
    const countBadge = document.getElementById('favorites-count');
    if (countBadge) countBadge.textContent = favs.length;
  }

  /**
   * Render Favorites Modal List
   */
  function renderFavoritesList() {
    const list = document.getElementById('modal-favorites-list');
    if (!list) return;
    const favs = StorageManager.getFavorites();

    if (favs.length === 0) {
      list.innerHTML = `<div class="empty-state"><i class="ri-heart-line" style="font-size:2rem;margin-bottom:0.5rem;display:block;"></i>No favorite cities saved yet. Click the heart icon on any city to pin it here!</div>`;
      return;
    }

    list.innerHTML = '';
    favs.forEach(fav => {
      const item = document.createElement('div');
      item.className = 'favorite-item-card';
      item.innerHTML = `
        <div class="fav-meta" data-city="${fav.name}">
          <i class="ri-map-pin-line" style="color:var(--primary-accent);"></i>
          <span class="fav-city">${fav.name}</span>
          <span class="fav-country">${fav.country || ''}</span>
        </div>
        <button class="fav-delete-btn" data-city="${fav.name}" title="Remove from favorites">
          <i class="ri-delete-bin-line"></i>
        </button>
      `;

      item.querySelector('.fav-meta').addEventListener('click', () => {
        closeModal('favorites-modal');
        if (window.App && window.App.loadWeather) {
          window.App.loadWeather(fav.name);
        }
      });

      item.querySelector('.fav-delete-btn').addEventListener('click', (e) => {
        e.stopPropagation();
        StorageManager.removeFavorite(fav.name);
        renderFavoritesList();
        renderQuickPills();
        if (activeWeatherData) updateFavoriteIcon(activeWeatherData.cityName);
        showToast(`Removed "${fav.name}" from favorites`, 'info');
      });

      list.appendChild(item);
    });
  }

  /**
   * Update heart icon active state
   */
  function updateFavoriteIcon(cityName) {
    const btn = document.getElementById('toggle-favorite-btn');
    const icon = document.getElementById('favorite-icon');
    if (!btn || !icon) return;

    const isFav = StorageManager.isFavorite(cityName);
    if (isFav) {
      btn.classList.add('is-favorite');
      icon.className = 'ri-heart-fill';
    } else {
      btn.classList.remove('is-favorite');
      icon.className = 'ri-heart-line';
    }
  }

  /**
   * Search Suggestions Dropdown Renderer
   */
  function renderSuggestions(suggestions, onSelect) {
    const container = document.getElementById('search-suggestions');
    if (!container) return;

    if (!suggestions || suggestions.length === 0) {
      container.classList.add('hidden');
      return;
    }

    container.innerHTML = '';
    suggestions.forEach(item => {
      const div = document.createElement('div');
      div.className = 'suggestion-item';
      div.innerHTML = `
        <div class="suggestion-main">
          <i class="ri-map-pin-line"></i>
          <span>${item.name}</span>
        </div>
        <span class="suggestion-sub">${item.state ? item.state + ', ' : ''}${item.country}</span>
      `;
      div.addEventListener('click', () => {
        container.classList.add('hidden');
        onSelect(item);
      });
      container.appendChild(div);
    });
    container.classList.remove('hidden');
  }

  /**
   * Toast Notification Controller
   */
  function showToast(message, type = 'info', duration = 3500) {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;

    let iconClass = 'ri-information-line';
    if (type === 'success') iconClass = 'ri-checkbox-circle-line';
    if (type === 'error') iconClass = 'ri-error-warning-line';
    if (type === 'warning') iconClass = 'ri-alert-line';

    toast.innerHTML = `
      <i class="${iconClass} toast-icon"></i>
      <span class="toast-msg">${message}</span>
    `;

    container.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateX(100%)';
      setTimeout(() => toast.remove(), 300);
    }, duration);
  }

  /**
   * Modal Controllers
   */
  function openModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
      modal.classList.remove('hidden');
      if (modalId === 'favorites-modal') renderFavoritesList();
    }
  }

  function closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) modal.classList.add('hidden');
  }

  function getActiveWeather() {
    return activeWeatherData;
  }

  return {
    renderDashboard,
    renderHourlyOutlook,
    renderDailyForecast,
    renderMetrics,
    renderQuickPills,
    renderSuggestions,
    renderFavoritesList,
    updateFavoriteIcon,
    showToast,
    openModal,
    closeModal,
    getActiveWeather
  };
})();
