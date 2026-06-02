import type { Viewer } from './viewer.js';
import { toast } from './utils.js';

export function initUI(viewer: Viewer): void {
  // Section collapse/expand
  document.querySelectorAll('.section-header').forEach((header) => {
    const body = header.nextElementSibling as HTMLElement | null;
    if (!body) return;
    // Default: expanded
    header.classList.add('open');
    body.classList.add('open');
    header.addEventListener('click', () => {
      header.classList.toggle('open');
      body.classList.toggle('open');
    });
  });

  // FOV
  const fov = document.getElementById('fov') as HTMLInputElement;
  const fovVal = document.getElementById('fov-val');
  fov.addEventListener('input', () => {
    const v = parseFloat(fov.value);
    viewer.setCameraFOV(v);
    if (fovVal) fovVal.textContent = v.toFixed(0);
  });

  // Auto-rotate
  const autoRotate = document.getElementById('auto-rotate') as HTMLInputElement;
  const rotateSpeedRow = document.getElementById('rotate-speed-row');
  const rotateSpeed = document.getElementById('rotate-speed') as HTMLInputElement;
  const rotateSpeedVal = document.getElementById('rotate-speed-val');
  autoRotate.addEventListener('change', () => {
    viewer.setAutoRotate(autoRotate.checked);
    if (rotateSpeedRow) {
      rotateSpeedRow.style.display = autoRotate.checked ? 'flex' : 'none';
    }
  });
  rotateSpeed.addEventListener('input', () => {
    const v = parseFloat(rotateSpeed.value);
    viewer.setAutoRotateSpeed(v);
    if (rotateSpeedVal) rotateSpeedVal.textContent = v.toFixed(1);
  });

  // Reset view
  const resetView = document.getElementById('btn-reset-view');
  resetView?.addEventListener('click', () => {
    viewer.fitToModel();
    toast('Camera reset', 'info');
  });

  // Point size
  const pointSize = document.getElementById('point-size') as HTMLInputElement;
  const pointSizeVal = document.getElementById('point-size-val');
  pointSize.addEventListener('input', () => {
    const v = parseFloat(pointSize.value);
    viewer.updatePointSize(v);
    if (pointSizeVal) pointSizeVal.textContent = v.toFixed(2);
  });

  // Opacity
  const opacity = document.getElementById('opacity') as HTMLInputElement;
  const opacityVal = document.getElementById('opacity-val');
  opacity.addEventListener('input', () => {
    const v = parseFloat(opacity.value);
    viewer.updateOpacity(v);
    if (opacityVal) opacityVal.textContent = v.toFixed(2);
  });

  // Background color
  const bgColor = document.getElementById('bg-color') as HTMLInputElement;
  bgColor.addEventListener('input', () => {
    viewer.setBackgroundColor(bgColor.value);
  });

  // Ambient light
  const ambientLight = document.getElementById('ambient-light') as HTMLInputElement;
  const ambientLightVal = document.getElementById('ambient-light-val');
  ambientLight.addEventListener('input', () => {
    const v = parseFloat(ambientLight.value);
    viewer.setAmbientIntensity(v);
    if (ambientLightVal) ambientLightVal.textContent = v.toFixed(2);
  });

  // Show grid
  const showGrid = document.getElementById('show-grid') as HTMLInputElement;
  showGrid.addEventListener('change', () => {
    viewer.toggleGrid(showGrid.checked);
  });
}
