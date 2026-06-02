import { Viewer } from './viewer.js';
import { loadFile } from './splat-loader.js';
import { initUI } from './ui.js';
import { initControls } from './controls.js';
import { initExport } from './export.js';
import { toast } from './utils.js';

const canvas = document.getElementById('canvas') as HTMLCanvasElement;
const fileInput = document.getElementById('file-input') as HTMLInputElement;
const loadingOverlay = document.getElementById('loading-overlay') as HTMLDivElement;
const dropOverlay = document.getElementById('drop-overlay') as HTMLDivElement;
const openBtn = document.getElementById('btn-open') as HTMLButtonElement;

const viewer = new Viewer({ canvas });

// Initialize modules
initUI(viewer);
initControls(viewer);
initExport(viewer);

// File input handler
openBtn.addEventListener('click', () => fileInput.click());
fileInput.addEventListener('change', async (e) => {
  const file = (e.target as HTMLInputElement).files?.[0];
  if (file) await handleFile(file);
  fileInput.value = '';
});

// Drag and drop
let dragCounter = 0;
window.addEventListener('dragenter', (e) => {
  e.preventDefault();
  dragCounter++;
  dropOverlay.classList.remove('hidden');
});
window.addEventListener('dragleave', (e) => {
  e.preventDefault();
  dragCounter--;
  if (dragCounter === 0) dropOverlay.classList.add('hidden');
});
window.addEventListener('dragover', (e) => e.preventDefault());
window.addEventListener('drop', async (e) => {
  e.preventDefault();
  dragCounter = 0;
  dropOverlay.classList.add('hidden');
  const file = e.dataTransfer?.files?.[0];
  if (file) await handleFile(file);
});

async function handleFile(file: File): Promise<void> {
  const ext = file.name.toLowerCase().split('.').pop();
  if (ext !== 'ply' && ext !== 'splat' && ext !== 'splay') {
    toast(`Unsupported file type: .${ext}`, 'error');
    return;
  }

  loadingOverlay.classList.remove('hidden');
  try {
    const loaded = await loadFile(file);
    viewer.loadSplat(loaded.data.vertices);

    // Update stats
    const statPoints = document.getElementById('stat-points');
    const statFileSize = document.getElementById('stat-file-size');
    const statusPoints = document.getElementById('status-points');
    const statusMode = document.getElementById('status-mode');
    if (statPoints) statPoints.textContent = loaded.data.vertices.length.toLocaleString();
    if (statFileSize) statFileSize.textContent = formatBytes(loaded.bytes);
    if (statusPoints) statusPoints.textContent = `Points: ${loaded.data.vertices.length.toLocaleString()}`;
    if (statusMode) statusMode.textContent = `Mode: ${ext?.toUpperCase()}`;

    toast(`Loaded ${loaded.data.vertices.length.toLocaleString()} points`, 'success');
  } catch (err) {
    console.error(err);
    toast(`Failed to load file: ${(err as Error).message}`, 'error');
  } finally {
    loadingOverlay.classList.add('hidden');
  }
}

function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
}

// Render loop
function renderLoop(): void {
  viewer.render();

  // Update stats display
  const stats = viewer.getStats();
  const statFps = document.getElementById('stat-fps');
  const statDrawCalls = document.getElementById('stat-drawcalls');
  const statusFps = document.getElementById('status-fps');
  if (statFps) statFps.textContent = stats.fps.toString();
  if (statDrawCalls) statDrawCalls.textContent = stats.drawCalls.toString();
  if (statusFps) statusFps.textContent = `FPS: ${stats.fps}`;

  requestAnimationFrame(renderLoop);
}
renderLoop();
