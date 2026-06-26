(function (root) {
  'use strict';

  function distance(a, b, mode = 'direct') {
    if (!a || !b) throw new Error('distance requires two points');
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    if (mode === 'horizontal') return Math.abs(dx);
    if (mode === 'vertical') return Math.abs(dy);
    return Math.hypot(dx, dy);
  }

  function computeScale(knownLength, pixelLength) {
    const real = Number(knownLength);
    const px = Number(pixelLength);
    if (!Number.isFinite(real) || real <= 0) throw new Error('Known length must be positive');
    if (!Number.isFinite(px) || px <= 0) throw new Error('Pixel length must be positive');
    return real / px;
  }

  function measureLength(pointA, pointB, scale, mode = 'direct') {
    const px = distance(pointA, pointB, mode);
    const real = px * Number(scale);
    if (!Number.isFinite(real)) throw new Error('Scale must be numeric');
    return { pixelLength: px, realLength: real };
  }

  function measureWithTwoAxis(pointA, pointB, axisA, axisB) {
    if (!axisA || !axisB) throw new Error('Two axis calibration segments are required');
    const u = { x: axisA.b.x - axisA.a.x, y: axisA.b.y - axisA.a.y };
    const v = { x: axisB.b.x - axisB.a.x, y: axisB.b.y - axisB.a.y };
    const d = { x: pointB.x - pointA.x, y: pointB.y - pointA.y };
    const det = u.x * v.y - u.y * v.x;
    if (Math.abs(det) < 1e-9) throw new Error('Axis calibration lines must not be parallel');
    const alpha = (d.x * v.y - d.y * v.x) / det;
    const beta = (u.x * d.y - u.y * d.x) / det;
    const axisAComponent = alpha * Number(axisA.realLength);
    const axisBComponent = beta * Number(axisB.realLength);
    if (!Number.isFinite(axisAComponent) || !Number.isFinite(axisBComponent)) throw new Error('Axis lengths must be numeric');
    return {
      pixelLength: distance(pointA, pointB),
      realLength: Math.hypot(axisAComponent, axisBComponent),
      components: { axisA: axisAComponent, axisB: axisBComponent },
    };
  }

  function formatNumber(value, digits = 3) {
    if (!Number.isFinite(Number(value))) return '—';
    return Number(value).toLocaleString(undefined, {
      maximumFractionDigits: digits,
      minimumFractionDigits: 0,
    });
  }

  function measurementsToCsv(measurements, unit) {
    const header = ['name', 'pixel_length', 'real_length', 'unit', 'mode', 'x1', 'y1', 'x2', 'y2'];
    const rows = measurements.map((m) => [
      m.name,
      m.pixelLength,
      m.realLength,
      unit,
      m.mode,
      m.a.x,
      m.a.y,
      m.b.x,
      m.b.y,
    ]);
    return [header, ...rows].map((row) => row.map(csvCell).join(',')).join('\n');
  }

  function csvCell(value) {
    const text = String(value ?? '');
    if (/[",\n]/.test(text)) return '"' + text.replace(/"/g, '""') + '"';
    return text;
  }

  const api = { distance, computeScale, measureLength, measureWithTwoAxis, formatNumber, measurementsToCsv };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.ScaleMath = api;
})(typeof window !== 'undefined' ? window : globalThis);
