const state = {
  image: null,
  imageName: '',
  scale: 1,
  unit: 'mm',
  calibrations: [],
  measurements: [],
  pendingPoints: [],
  zoom: 1,
};

const els = {
  imageInput: document.getElementById('imageInput'),
  canvas: document.getElementById('canvas'),
  shell: document.getElementById('canvasShell'),
  emptyState: document.getElementById('emptyState'),
  status: document.getElementById('status'),
  knownLength: document.getElementById('knownLength'),
  unitSelect: document.getElementById('unitSelect'),
  calibrationName: document.getElementById('calibrationName'),
  measurementName: document.getElementById('measurementName'),
  applyCalibrationBtn: document.getElementById('applyCalibrationBtn'),
  scaleSummary: document.getElementById('scaleSummary'),
  axisLock: document.getElementById('axisLock'),
  showPixels: document.getElementById('showPixels'),
  clearPendingBtn: document.getElementById('clearPendingBtn'),
  clearAllBtn: document.getElementById('clearAllBtn'),
  measurementList: document.getElementById('measurementList'),
  template: document.getElementById('measurementItemTemplate'),
  exportPngBtn: document.getElementById('exportPngBtn'),
  exportCsvBtn: document.getElementById('exportCsvBtn'),
  exportJsonBtn: document.getElementById('exportJsonBtn'),
  zoomOutBtn: document.getElementById('zoomOutBtn'),
  zoomInBtn: document.getElementById('zoomInBtn'),
  fitBtn: document.getElementById('fitBtn'),
  zoomLabel: document.getElementById('zoomLabel'),
};

const ctx = els.canvas.getContext('2d');

function currentMode() {
  return document.querySelector('input[name="mode"]:checked').value;
}

function distance(a, b) {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

function axisLockedPoints(a, b) {
  if (!els.axisLock.checked) return [a, b];
  const dx = Math.abs(b.x - a.x);
  const dy = Math.abs(b.y - a.y);
  if (dx >= dy) return [a, { x: b.x, y: a.y }];
  return [a, { x: a.x, y: b.y }];
}

function formatNumber(value, digits = 3) {
  if (!Number.isFinite(value)) return '-';
  return Number(value.toFixed(digits)).toLocaleString('ko-KR');
}

function setStatus(message) {
  els.status.textContent = message;
}

function drawArrowLine(a, b, color, lineWidth = 3) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();

  const angle = Math.atan2(b.y - a.y, b.x - a.x);
  const arrowLen = 14;
  for (const point of [b, a]) {
    const dir = point === b ? angle : angle + Math.PI;
    ctx.beginPath();
    ctx.moveTo(point.x, point.y);
    ctx.lineTo(point.x - arrowLen * Math.cos(dir - Math.PI / 7), point.y - arrowLen * Math.sin(dir - Math.PI / 7));
    ctx.lineTo(point.x - arrowLen * Math.cos(dir + Math.PI / 7), point.y - arrowLen * Math.sin(dir + Math.PI / 7));
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawLabel(text, a, b, color) {
  const x = (a.x + b.x) / 2;
  const y = (a.y + b.y) / 2;
  ctx.save();
  ctx.font = '700 16px system-ui, sans-serif';
  const metrics = ctx.measureText(text);
  const w = metrics.width + 18;
  const h = 28;
  ctx.fillStyle = 'rgba(255, 253, 248, 0.92)';
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x - w / 2, y - h / 2 - 14, w, h, 8);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y - 14);
  ctx.restore();
}

function drawPoint(p, color = '#d96b2b') {
  ctx.save();
  ctx.fillStyle = color;
  ctx.strokeStyle = 'white';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function redraw() {
  ctx.clearRect(0, 0, els.canvas.width, els.canvas.height);
  if (state.image) ctx.drawImage(state.image, 0, 0);

  for (const cal of state.calibrations) {
    drawArrowLine(cal.a, cal.b, '#123f2b', 3);
    drawLabel(`${cal.name}: ${formatNumber(cal.realLength)} ${cal.unit}`, cal.a, cal.b, '#123f2b');
  }

  for (const m of state.measurements) {
    drawArrowLine(m.a, m.b, '#d96b2b', 3);
    const pixelPart = els.showPixels.checked ? ` / ${formatNumber(m.pixelLength, 1)} px` : '';
    drawLabel(`${m.name}: ${formatNumber(m.realLength)} ${m.unit}${pixelPart}`, m.a, m.b, '#a44914');
  }

  for (const p of state.pendingPoints) drawPoint(p);
  if (state.pendingPoints.length === 2) {
    const [a, b] = axisLockedPoints(state.pendingPoints[0], state.pendingPoints[1]);
    drawArrowLine(a, b, '#7c3aed', 2);
  }
}

function updateButtons() {
  const hasImage = Boolean(state.image);
  const hasScale = state.calibrations.length > 0;
  els.applyCalibrationBtn.disabled = !(hasImage && state.pendingPoints.length === 2 && Number(els.knownLength.value) > 0);
  els.exportPngBtn.disabled = !hasImage;
  els.exportCsvBtn.disabled = state.measurements.length === 0;
  els.exportJsonBtn.disabled = !(hasImage || state.measurements.length > 0 || state.calibrations.length > 0);
  els.zoomOutBtn.disabled = !hasImage;
  els.zoomInBtn.disabled = !hasImage;
  els.fitBtn.disabled = !hasImage;
  els.scaleSummary.innerHTML = hasScale
    ? `현재 축척: <strong>1 px = ${formatNumber(state.scale, 6)} ${state.unit}</strong><br>기준 ${state.calibrations.length}개 · 마지막 기준 기준으로 계산`
    : '아직 기준 길이가 없습니다.';
}

function renderList() {
  els.measurementList.innerHTML = '';
  if (state.measurements.length === 0) {
    els.measurementList.className = 'list empty';
    els.measurementList.textContent = '측정값이 없습니다.';
    updateButtons();
    return;
  }
  els.measurementList.className = 'list';
  state.measurements.forEach((m, index) => {
    const node = els.template.content.cloneNode(true);
    node.querySelector('.item-name').textContent = `${index + 1}. ${m.name}`;
    node.querySelector('.item-meta').textContent = `${formatNumber(m.realLength)} ${m.unit} · ${formatNumber(m.pixelLength, 1)} px`;
    node.querySelector('.delete').addEventListener('click', () => {
      state.measurements.splice(index, 1);
      renderList();
      redraw();
    });
    els.measurementList.appendChild(node);
  });
  updateButtons();
}

function setZoom(value) {
  state.zoom = Math.max(0.1, Math.min(5, value));
  els.canvas.style.transform = `scale(${state.zoom})`;
  els.canvas.style.width = `${els.canvas.width}px`;
  els.canvas.style.height = `${els.canvas.height}px`;
  els.zoomLabel.textContent = `${Math.round(state.zoom * 100)}%`;
}

function fitToShell() {
  if (!state.image) return;
  const shellRect = els.shell.getBoundingClientRect();
  const scaleX = Math.max(0.1, (shellRect.width - 32) / state.image.width);
  const scaleY = Math.max(0.1, (shellRect.height - 32) / state.image.height);
  setZoom(Math.min(scaleX, scaleY, 1));
}

function loadImage(file) {
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.onload = () => {
    state.image = img;
    state.imageName = file.name;
    els.canvas.width = img.width;
    els.canvas.height = img.height;
    els.emptyState.style.display = 'none';
    state.pendingPoints = [];
    fitToShell();
    redraw();
    updateButtons();
    setStatus(`${file.name} 로드됨 · ${img.width}×${img.height}px`);
    URL.revokeObjectURL(url);
  };
  img.onerror = () => {
    setStatus('이미지를 불러오지 못했습니다. 다른 파일을 선택하세요.');
    URL.revokeObjectURL(url);
  };
  img.src = url;
}

function canvasPointFromEvent(event) {
  const rect = els.canvas.getBoundingClientRect();
  const x = (event.clientX - rect.left) / state.zoom;
  const y = (event.clientY - rect.top) / state.zoom;
  return { x: Math.max(0, Math.min(els.canvas.width, x)), y: Math.max(0, Math.min(els.canvas.height, y)) };
}

function applyCalibration() {
  if (state.pendingPoints.length !== 2) return;
  const realLength = Number(els.knownLength.value);
  if (!(realLength > 0)) {
    setStatus('기준 실제 길이를 0보다 크게 입력하세요.');
    return;
  }
  const [a, b] = axisLockedPoints(state.pendingPoints[0], state.pendingPoints[1]);
  const pixelLength = distance(a, b);
  if (pixelLength <= 0) return;
  state.unit = els.unitSelect.value;
  state.scale = realLength / pixelLength;
  state.calibrations.push({
    name: els.calibrationName.value.trim() || `기준선 ${state.calibrations.length + 1}`,
    realLength,
    pixelLength,
    unit: state.unit,
    scale: state.scale,
    a,
    b,
    createdAt: new Date().toISOString(),
  });
  state.pendingPoints = [];
  setStatus(`기준 설정 완료: 1 px = ${formatNumber(state.scale, 6)} ${state.unit}`);
  redraw();
  renderList();
  updateButtons();
}

function addMeasurementFromPending() {
  if (state.calibrations.length === 0) {
    setStatus('먼저 기준 길이를 설정하세요.');
    return;
  }
  const [a, b] = axisLockedPoints(state.pendingPoints[0], state.pendingPoints[1]);
  const pixelLength = distance(a, b);
  const realLength = pixelLength * state.scale;
  state.measurements.push({
    name: els.measurementName.value.trim() || `측정값 ${state.measurements.length + 1}`,
    pixelLength,
    realLength,
    unit: state.unit,
    a,
    b,
    scale: state.scale,
    createdAt: new Date().toISOString(),
  });
  state.pendingPoints = [];
  setStatus(`측정 완료: ${formatNumber(realLength)} ${state.unit}`);
  redraw();
  renderList();
}

function downloadBlob(blob, filename) {
  const a = document.createElement('a');
  const url = URL.createObjectURL(blob);
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function exportCsv() {
  const rows = [
    ['name', 'real_length', 'unit', 'pixel_length', 'scale_unit_per_px', 'x1', 'y1', 'x2', 'y2', 'created_at'],
    ...state.measurements.map(m => [m.name, m.realLength, m.unit, m.pixelLength, m.scale, m.a.x, m.a.y, m.b.x, m.b.y, m.createdAt]),
  ];
  const csv = rows.map(row => row.map(cell => `"${String(cell).replaceAll('"', '""')}"`).join(',')).join('\n');
  downloadBlob(new Blob([csv], { type: 'text/csv;charset=utf-8' }), 'scale-measurements.csv');
}

function exportJson() {
  const payload = {
    imageName: state.imageName,
    unit: state.unit,
    activeScaleUnitPerPixel: state.scale,
    calibrations: state.calibrations,
    measurements: state.measurements,
    exportedAt: new Date().toISOString(),
  };
  downloadBlob(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }), 'scale-measurements.json');
}

function exportPng() {
  redraw();
  els.canvas.toBlob(blob => downloadBlob(blob, 'scale-measure-annotated.png'));
}

els.imageInput.addEventListener('change', event => {
  const file = event.target.files?.[0];
  if (file) loadImage(file);
});

els.canvas.addEventListener('click', event => {
  if (!state.image || currentMode() === 'pan') return;
  state.pendingPoints.push(canvasPointFromEvent(event));
  if (state.pendingPoints.length > 2) state.pendingPoints = [state.pendingPoints.at(-1)];
  if (state.pendingPoints.length === 2 && currentMode() === 'measure') addMeasurementFromPending();
  redraw();
  updateButtons();
});

els.applyCalibrationBtn.addEventListener('click', applyCalibration);
els.clearPendingBtn.addEventListener('click', () => { state.pendingPoints = []; redraw(); updateButtons(); setStatus('선택점을 지웠습니다.'); });
els.clearAllBtn.addEventListener('click', () => {
  if (!confirm('기준선과 측정값을 모두 지울까요? 이미지는 유지됩니다.')) return;
  state.calibrations = [];
  state.measurements = [];
  state.pendingPoints = [];
  state.scale = 1;
  renderList();
  redraw();
  updateButtons();
  setStatus('기준선과 측정값을 초기화했습니다.');
});
els.exportCsvBtn.addEventListener('click', exportCsv);
els.exportJsonBtn.addEventListener('click', exportJson);
els.exportPngBtn.addEventListener('click', exportPng);
els.zoomOutBtn.addEventListener('click', () => setZoom(state.zoom / 1.2));
els.zoomInBtn.addEventListener('click', () => setZoom(state.zoom * 1.2));
els.fitBtn.addEventListener('click', fitToShell);
els.showPixels.addEventListener('change', redraw);
els.axisLock.addEventListener('change', redraw);
els.knownLength.addEventListener('input', updateButtons);
els.unitSelect.addEventListener('change', () => {
  if (state.calibrations.length === 0) state.unit = els.unitSelect.value;
  updateButtons();
});

document.querySelectorAll('input[name="mode"]').forEach(input => {
  input.addEventListener('change', () => {
    state.pendingPoints = [];
    redraw();
    updateButtons();
    setStatus(currentMode() === 'calibrate' ? '기준 길이의 양 끝점을 클릭하세요.' : currentMode() === 'measure' ? '측정할 구간의 양 끝점을 클릭하세요.' : '보기 모드입니다.');
  });
});

renderList();
updateButtons();
