/**
 * Dynamic Atmospheric Canvas Particle System
 * Renders rain, snow, thunder, clouds, sunbeams, and starry night skies
 */
const WeatherFx = (() => {
  let canvas, ctx;
  let width = 0, height = 0;
  let animationFrameId = null;
  let currentTheme = 'clear-day';
  let particles = [];
  let stars = [];
  let shootingStars = [];

  // Initialize Canvas and Event Handlers
  function init(canvasId = 'weather-canvas') {
    canvas = document.getElementById(canvasId);
    if (!canvas) return;
    ctx = canvas.getContext('2d');
    
    resize();
    window.addEventListener('resize', debounce(resize, 100));
    initStars();
    startLoop();
  }

  function resize() {
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.scale(dpr, dpr);
    spawnParticles();
  }

  function debounce(fn, ms) {
    let timer;
    return (...args) => {
      clearTimeout(timer);
      timer = setTimeout(() => fn(...args), ms);
    };
  }

  function initStars() {
    stars = [];
    const count = 120;
    for (let i = 0; i < count; i++) {
      stars.push({
        x: Math.random() * width,
        y: Math.random() * (height * 0.75),
        radius: Math.random() * 1.5 + 0.5,
        alpha: Math.random(),
        twinkleSpeed: (Math.random() * 0.02 + 0.005) * (Math.random() > 0.5 ? 1 : -1)
      });
    }
  }

  function spawnParticles() {
    particles = [];
    const theme = currentTheme;

    if (theme === 'rain' || theme === 'thunderstorm') {
      const count = theme === 'thunderstorm' ? 220 : 130;
      for (let i = 0; i < count; i++) {
        particles.push({
          x: Math.random() * width,
          y: Math.random() * height,
          length: Math.random() * 20 + 15,
          speedY: Math.random() * 12 + 15,
          speedX: Math.random() * 2 - 4, // Slanted wind
          thickness: Math.random() * 1.5 + 0.8,
          alpha: Math.random() * 0.4 + 0.3
        });
      }
    } else if (theme === 'snow') {
      const count = 100;
      for (let i = 0; i < count; i++) {
        particles.push({
          x: Math.random() * width,
          y: Math.random() * height,
          radius: Math.random() * 3 + 1,
          speedY: Math.random() * 1.5 + 0.8,
          speedX: Math.random() * 1 - 0.5,
          swing: Math.random() * 0.05,
          swingCount: Math.random() * Math.PI * 2,
          alpha: Math.random() * 0.6 + 0.4
        });
      }
    } else if (theme === 'clear-day') {
      // Golden sun dust particles
      const count = 40;
      for (let i = 0; i < count; i++) {
        particles.push({
          x: Math.random() * width,
          y: Math.random() * height,
          radius: Math.random() * 2 + 1,
          speedY: -(Math.random() * 0.5 + 0.2), // gentle upward float
          speedX: Math.random() * 0.6 - 0.3,
          alpha: Math.random() * 0.4 + 0.2,
          pulse: Math.random() * 0.02
        });
      }
    } else if (theme === 'clouds' || theme === 'mist') {
      // Soft drifting cloud wisps
      const count = 18;
      for (let i = 0; i < count; i++) {
        particles.push({
          x: Math.random() * width,
          y: Math.random() * height,
          radius: Math.random() * 80 + 50,
          speedX: Math.random() * 0.4 + 0.1,
          alpha: Math.random() * 0.06 + 0.03
        });
      }
    }
  }

  function maybeSpawnShootingStar() {
    if (currentTheme !== 'clear-night') return;
    if (Math.random() < 0.008 && shootingStars.length < 2) {
      shootingStars.push({
        x: Math.random() * width * 0.8,
        y: Math.random() * height * 0.3,
        length: Math.random() * 80 + 50,
        speed: Math.random() * 15 + 10,
        angle: Math.PI / 4 + (Math.random() * 0.2 - 0.1),
        alpha: 1,
        life: 0,
        maxLife: 40
      });
    }
  }

  function update() {
    const theme = currentTheme;

    // Update Stars in Night Theme
    if (theme === 'clear-night') {
      stars.forEach(s => {
        s.alpha += s.twinkleSpeed;
        if (s.alpha > 0.95 || s.alpha < 0.2) s.twinkleSpeed *= -1;
      });

      maybeSpawnShootingStar();

      // Update shooting stars
      for (let i = shootingStars.length - 1; i >= 0; i--) {
        const star = shootingStars[i];
        star.x += Math.cos(star.angle) * star.speed;
        star.y += Math.sin(star.angle) * star.speed;
        star.life++;
        star.alpha = 1 - (star.life / star.maxLife);
        if (star.life >= star.maxLife) {
          shootingStars.splice(i, 1);
        }
      }
    }

    // Update Particles
    if (theme === 'rain' || theme === 'thunderstorm') {
      particles.forEach(p => {
        p.x += p.speedX;
        p.y += p.speedY;
        if (p.y > height) {
          p.y = -p.length;
          p.x = Math.random() * width;
        }
        if (p.x < 0) p.x = width;
      });
    } else if (theme === 'snow') {
      particles.forEach(p => {
        p.swingCount += p.swing;
        p.x += p.speedX + Math.sin(p.swingCount) * 0.8;
        p.y += p.speedY;
        if (p.y > height) {
          p.y = -p.radius * 2;
          p.x = Math.random() * width;
        }
      });
    } else if (theme === 'clear-day') {
      particles.forEach(p => {
        p.y += p.speedY;
        p.x += p.speedX;
        p.alpha += Math.sin(Date.now() * 0.002 + p.x) * 0.005;
        if (p.y < -10) {
          p.y = height + 10;
          p.x = Math.random() * width;
        }
      });
    } else if (theme === 'clouds' || theme === 'mist') {
      particles.forEach(p => {
        p.x += p.speedX;
        if (p.x - p.radius > width) {
          p.x = -p.radius;
          p.y = Math.random() * height;
        }
      });
    }
  }

  function draw() {
    if (!ctx) return;
    ctx.clearRect(0, 0, width, height);

    const theme = currentTheme;

    // Draw Stars & Shooting Stars
    if (theme === 'clear-night') {
      stars.forEach(s => {
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(224, 231, 255, ${Math.max(0, Math.min(1, s.alpha))})`;
        ctx.fill();
      });

      shootingStars.forEach(s => {
        ctx.beginPath();
        ctx.moveTo(s.x, s.y);
        ctx.lineTo(s.x - Math.cos(s.angle) * s.length, s.y - Math.sin(s.angle) * s.length);
        const grad = ctx.createLinearGradient(
          s.x, s.y, 
          s.x - Math.cos(s.angle) * s.length, 
          s.y - Math.sin(s.angle) * s.length
        );
        grad.addColorStop(0, `rgba(255, 255, 255, ${s.alpha})`);
        grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.strokeStyle = grad;
        ctx.lineWidth = 2;
        ctx.stroke();
      });
    }

    // Draw Rain / Thunder
    if (theme === 'rain' || theme === 'thunderstorm') {
      particles.forEach(p => {
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x + p.speedX * 1.5, p.y + p.length);
        ctx.strokeStyle = `rgba(186, 230, 253, ${p.alpha})`;
        ctx.lineWidth = p.thickness;
        ctx.stroke();
      });
    } else if (theme === 'snow') {
      particles.forEach(p => {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(240, 249, 255, ${p.alpha})`;
        ctx.shadowBlur = 4;
        ctx.shadowColor = 'rgba(255, 255, 255, 0.4)';
        ctx.fill();
        ctx.shadowBlur = 0;
      });
    } else if (theme === 'clear-day') {
      particles.forEach(p => {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(254, 240, 138, ${Math.max(0.1, p.alpha)})`;
        ctx.shadowBlur = 8;
        ctx.shadowColor = 'rgba(251, 191, 36, 0.6)';
        ctx.fill();
        ctx.shadowBlur = 0;
      });
    } else if (theme === 'clouds' || theme === 'mist') {
      particles.forEach(p => {
        const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.radius);
        grad.addColorStop(0, `rgba(226, 232, 240, ${p.alpha})`);
        grad.addColorStop(1, 'rgba(226, 232, 240, 0)');
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fillStyle = grad;
        ctx.fill();
      });
    }
  }

  function startLoop() {
    function loop() {
      update();
      draw();
      animationFrameId = requestAnimationFrame(loop);
    }
    loop();
  }

  /**
   * Maps weather condition codes to theme key
   */
  function mapConditionToTheme(weatherId, isDay = true) {
    if (!weatherId) return isDay ? 'clear-day' : 'clear-night';
    
    // OpenWeatherMap weather IDs:
    // 2xx Thunderstorm
    // 3xx Drizzle
    // 5xx Rain
    // 6xx Snow
    // 7xx Mist / Smoke / Fog
    // 800 Clear
    // 80x Clouds
    if (weatherId >= 200 && weatherId < 300) return 'thunderstorm';
    if (weatherId >= 300 && weatherId < 600) return 'rain';
    if (weatherId >= 600 && weatherId < 700) return 'snow';
    if (weatherId >= 700 && weatherId < 800) return 'mist';
    if (weatherId === 800) return isDay ? 'clear-day' : 'clear-night';
    if (weatherId > 800) return 'clouds';

    return isDay ? 'clear-day' : 'clear-night';
  }

  function setCondition(weatherId, isDay = true) {
    const newTheme = mapConditionToTheme(weatherId, isDay);
    setTheme(newTheme);
  }

  function setTheme(themeName) {
    currentTheme = themeName;
    const body = document.getElementById('app-body');
    if (body) {
      body.className = `weather-theme-${themeName}`;
      if (themeName === 'thunderstorm') {
        body.classList.add('lightning-active');
      } else {
        body.classList.remove('lightning-active');
      }
    }
    spawnParticles();
  }

  return {
    init,
    setCondition,
    setTheme,
    mapConditionToTheme
  };
})();
