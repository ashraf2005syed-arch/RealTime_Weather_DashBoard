# AtmosphereX &bull; Real-Time Weather Dashboard

An enterprise-grade, portfolio-ready Real-Time Weather Dashboard that delivers live global meteorological insights through external REST APIs, dynamic HTML5 Canvas particle simulations, 24-hour hourly trend visualizations, and 5-day extended forecasts.

---

## ✨ Key Features

- 🔍 **Smart Location Search & Autocomplete**: Real-time city search with debounced geocoding and `AbortController` cancellation for responsive query handling.
- 📍 **GPS Geolocation Integration**: Instant local weather detection using the browser's Geolocation API.
- 🎨 **Dynamic Atmospheric Particle Engine**: Custom HTML5 Canvas simulation rendering realistic weather particles (rain streaks, snow flurries, cloud drifts, sunbeams, starry night skies, and lightning flashes) matched to live meteorological condition codes.
- 📈 **Interactive 24-Hour Temperature Curve**: Custom SVG cubic bezier spline chart visualizing temperature progression and precipitation probability.
- 📅 **5-Day Extended Forecast**: Daily outlook cards featuring high/low temperature distribution bars and condition summaries.
- 🧭 **Rich Meteorological Metrics Grid**:
  - **Wind & Gusts Tracker**: Dynamic cardinal compass dial with live degree rotation.
  - **Solar Arc Tracker**: Real-time solar progression arc tracking current sun position between sunrise and sunset.
  - **UV Index Gauge**: Safety level recommendations and progress meter.
  - **Humidity & Dew Point**: Barometric and moisture equilibrium indicators.
  - **Atmospheric Pressure & Air Quality Index (AQI)**.
- 🔄 **Zero-Latency Unit Toggle**: Seamlessly switch between Metric (°C, km/h) and Imperial (°F, mph) across all cards, charts, and metrics without re-fetching from network.
- 💾 **Persistent Favorites & Search History**: Saved pinned locations and recent queries stored in `localStorage`.
- 🛡️ **Resilient API Architecture**: Dual-feed support for OpenWeatherMap and Open-Meteo APIs with automated failover and offline simulation mode.

---

## 🛠️ Tech Stack & Engineering Architecture

- **Core**: Vanilla JavaScript (ES6+), Semantic HTML5, CSS3.
- **Visuals**: CSS Glassmorphism, CSS Custom Properties (Tokens), HTML5 Canvas 2D API, Scalable Vector Graphics (SVG).
- **APIs**:
  - OpenWeatherMap API (Current Weather, 5-Day Forecast, Geocoding)
  - Open-Meteo API (Free Global High-Resolution Meteorological Feed)
  - Browser Geolocation API
- **Icons & Typography**: Remix Icons, Google Fonts (*Outfit* and *Inter*).

```
weather-dashboard/
├── index.html              # Semantic HTML5 layout & modal templates
├── css/
│   ├── main.css            # Design tokens, CSS variables, typography & responsive grid
│   ├── glassmorphism.css   # Translucent glass panels, glowing accents & buttons
│   ├── weather-fx.css      # Condition themes, sky overlays & lightning animations
│   └── components.css      # Search bar, metrics dials, sun arc & modals
├── js/
│   ├── api.js              # Fetch client, AbortController, schema normalization & failover
│   ├── weather-fx.js       # Canvas particle engine (rain, snow, sun dust, stars)
│   ├── chart.js            # SVG cubic bezier temperature curve generator
│   ├── storage.js          # LocalStorage manager with defensive error handling
│   ├── ui.js               # DOM controller, dynamic clock, and toast notifications
│   └── app.js              # Application lifecycle orchestrator & event coordinator
└── README.md
```

---

## 📄 Resume Bullet Points (Copy & Paste Ready)

Use these impactful bullet points on your resume and portfolio:

> **Real-Time Weather Dashboard (AtmosphereX)** | *JavaScript (ES6+), HTML5 Canvas, CSS3 Glassmorphism, REST APIs*
> - Engineered a real-time weather analytics dashboard fetching live global data across 200,000+ cities using asynchronous JavaScript (`fetch`, `async/await`, `Promise.all`).
> - Implemented an atmospheric particle engine using the **HTML5 Canvas 2D API**, rendering dynamic condition-based simulations (rain, snow, lightning, solar glare) at 60 FPS.
> - Built custom SVG bezier trend curves and interactive gauge components to visualize 24-hour temperature trajectories and solar arc trajectories.
> - Designed a resilient data layer with **debounced search autocomplete**, `AbortController` request cancellation, and automated failover between multiple external REST endpoints (OpenWeatherMap & Open-Meteo).
> - Created a glassmorphic design system using CSS Grid, Flexbox, and HSL color tokens, achieving full responsiveness across mobile, tablet, and widescreen displays.

---

## 🚀 Getting Started & Running Locally

1. Clone or open the project folder in your terminal:
   ```bash
   cd weather-dashboard
   ```

2. Start any local web server (or double-click `index.html` directly):
   ```bash
   # Using Python 3
   python -m http.server 3000

   # Or using Node.js npx
   npx serve .
   ```

3. Open your browser and navigate to `http://localhost:3000`.

---

## ⌨️ Keyboard Shortcuts

| Key | Action |
| --- | --- |
| `/` | Focus search bar |
| `U` | Toggle temperature unit (°C / °F) |
| `L` | Detect location via GPS |
| `F` | Open saved favorite locations |
| `Esc` | Close open modals or clear search |

---

## 🔒 License

MIT License &copy; 2026. Free for personal and commercial portfolio use.
