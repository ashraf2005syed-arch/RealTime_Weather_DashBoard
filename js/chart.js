/**
 * Hourly Forecast SVG Chart Generator
 * Draws a smooth bezier temperature trend curve with gradient fills and interactive points.
 */
const WeatherChart = (() => {
  let svgElem = null;

  function init(svgId = 'hourly-chart-svg') {
    svgElem = document.getElementById(svgId);
  }

  /**
   * Renders the temperature curve and rain bars onto the SVG container
   */
  function render(hourlyData, isMetric = true) {
    if (!svgElem || !hourlyData || hourlyData.length === 0) return;

    // Get current dimensions
    const rect = svgElem.parentElement.getBoundingClientRect();
    const width = rect.width || 600;
    const height = 120;
    svgElem.setAttribute('viewBox', `0 0 ${width} ${height}`);
    svgElem.innerHTML = ''; // Clear existing contents

    const count = hourlyData.length;
    const paddingX = 40;
    const paddingY = 24;
    const availableWidth = width - (paddingX * 2);
    const availableHeight = height - (paddingY * 2);

    const temps = hourlyData.map(d => isMetric ? d.tempC : d.tempF);
    const minTemp = Math.min(...temps);
    const maxTemp = Math.max(...temps);
    const tempRange = (maxTemp - minTemp) || 1;

    // Calculate (x, y) coordinates for each hourly point
    const points = hourlyData.map((d, i) => {
      const x = paddingX + (i * (availableWidth / (count - 1)));
      const temp = isMetric ? d.tempC : d.tempF;
      // Invert y: highest temp is near top (paddingY)
      const y = paddingY + availableHeight - (((temp - minTemp) / tempRange) * availableHeight);
      return { x, y, temp, time: d.timeLabel, pop: d.pop };
    });

    // Create SVG Defs (Gradients and Glow Filters)
    const defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
    
    // Area Gradient
    const areaGrad = document.createElementNS('http://www.w3.org/2000/svg', 'linearGradient');
    areaGrad.setAttribute('id', 'chartAreaGradient');
    areaGrad.setAttribute('x1', '0%');
    areaGrad.setAttribute('y1', '0%');
    areaGrad.setAttribute('x2', '0%');
    areaGrad.setAttribute('y2', '100%');

    const stop1 = document.createElementNS('http://www.w3.org/2000/svg', 'stop');
    stop1.setAttribute('offset', '0%');
    stop1.setAttribute('stop-color', '#38bdf8');
    stop1.setAttribute('stop-opacity', '0.45');

    const stop2 = document.createElementNS('http://www.w3.org/2000/svg', 'stop');
    stop2.setAttribute('offset', '100%');
    stop2.setAttribute('stop-color', '#38bdf8');
    stop2.setAttribute('stop-opacity', '0.0');

    areaGrad.appendChild(stop1);
    areaGrad.appendChild(stop2);
    defs.appendChild(areaGrad);
    svgElem.appendChild(defs);

    // Build smooth bezier curve path string
    const dCurve = getCurvedPath(points);

    // Build area fill path string (curve + bottom line)
    const dArea = `${dCurve} L ${points[points.length - 1].x} ${height} L ${points[0].x} ${height} Z`;

    // 1. Draw Area Fill
    const pathArea = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    pathArea.setAttribute('d', dArea);
    pathArea.setAttribute('fill', 'url(#chartAreaGradient)');
    svgElem.appendChild(pathArea);

    // 2. Draw Curve Stroke Line
    const pathLine = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    pathLine.setAttribute('d', dCurve);
    pathLine.setAttribute('fill', 'none');
    pathLine.setAttribute('stroke', '#38bdf8');
    pathLine.setAttribute('stroke-width', '3');
    pathLine.setAttribute('stroke-linecap', 'round');
    pathLine.setAttribute('stroke-linejoin', 'round');
    svgElem.appendChild(pathLine);

    // 3. Draw Points, Text Labels, and Pulse Dots
    points.forEach((p, index) => {
      // Circle Point
      const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      circle.setAttribute('cx', p.x);
      circle.setAttribute('cy', p.y);
      circle.setAttribute('r', '4');
      circle.setAttribute('fill', '#0f172a');
      circle.setAttribute('stroke', '#38bdf8');
      circle.setAttribute('stroke-width', '2.5');
      svgElem.appendChild(circle);

      // Temperature Label above point
      const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      text.setAttribute('x', p.x);
      text.setAttribute('y', p.y - 10);
      text.setAttribute('text-anchor', 'middle');
      text.setAttribute('fill', '#ffffff');
      text.setAttribute('font-size', '11');
      text.setAttribute('font-weight', '600');
      text.setAttribute('font-family', 'Inter, sans-serif');
      text.textContent = `${p.temp}°`;
      svgElem.appendChild(text);
    });
  }

  /**
   * Generates smooth cubic bezier curves between points
   */
  function getCurvedPath(points) {
    if (points.length < 2) return '';
    let d = `M ${points[0].x} ${points[0].y}`;

    for (let i = 0; i < points.length - 1; i++) {
      const p0 = points[i === 0 ? 0 : i - 1];
      const p1 = points[i];
      const p2 = points[i + 1];
      const p3 = points[i + 2] || p2;

      const cp1x = p1.x + (p2.x - p0.x) / 6;
      const cp1y = p1.y + (p2.y - p0.y) / 6;
      const cp2x = p2.x - (p3.x - p1.x) / 6;
      const cp2y = p2.y - (p3.y - p1.y) / 6;

      d += ` C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${p2.x} ${p2.y}`;
    }
    return d;
  }

  return {
    init,
    render
  };
})();
