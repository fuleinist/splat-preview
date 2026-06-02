import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import type { Viewer } from './viewer.js';
import { toast } from './utils.js';

export function initExport(viewer: Viewer): void {
  const exportBtn = document.getElementById('btn-export') as HTMLButtonElement;
  const exportMenu = document.getElementById('export-menu') as HTMLDivElement;

  exportBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const rect = exportBtn.getBoundingClientRect();
    exportMenu.style.top = `${rect.bottom + 4}px`;
    exportMenu.style.left = `${rect.right - exportMenu.offsetWidth}px`;
    exportMenu.classList.toggle('hidden');
  });

  document.addEventListener('click', (e) => {
    if (!exportMenu.contains(e.target as Node) && e.target !== exportBtn) {
      exportMenu.classList.add('hidden');
    }
  });

  exportMenu.querySelectorAll('button[data-export]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const type = (btn as HTMLButtonElement).dataset.export;
      exportMenu.classList.add('hidden');
      switch (type) {
        case 'png':
          exportPNG(viewer);
          break;
        case 'gltf':
          exportGLTF(viewer);
          break;
        case 'json':
          exportJSON(viewer);
          break;
      }
    });
  });
}

function exportPNG(viewer: Viewer): void {
  // Force a render and grab the canvas
  viewer.render();
  const canvas = viewer.takeScreenshot();
  canvas.toBlob((blob) => {
    if (!blob) {
      toast('Screenshot failed', 'error');
      return;
    }
    downloadBlob(blob, `splat-preview-${Date.now()}.png`);
    toast('Screenshot saved', 'success');
  }, 'image/png');
}

function exportGLTF(viewer: Viewer): void {
  // Try to get the loaded points
  const points = (viewer as unknown as { points: THREE.Points | null }).points;
  if (!points) {
    toast('No splat loaded', 'error');
    return;
  }
  const exporter = new GLTFExporter();
  exporter.parse(
    points,
    (result) => {
      if (result instanceof ArrayBuffer) {
        const blob = new Blob([result], { type: 'model/gltf-binary' });
        downloadBlob(blob, `splat-${Date.now()}.glb`);
        toast('GLTF exported', 'success');
      } else {
        const json = JSON.stringify(result, null, 2);
        const blob = new Blob([json], { type: 'application/json' });
        downloadBlob(blob, `splat-${Date.now()}.gltf`);
        toast('GLTF exported', 'success');
      }
    },
    (err) => {
      console.error(err);
      toast(`GLTF export failed: ${err.message}`, 'error');
    },
    { binary: true }
  );
}

function exportJSON(viewer: Viewer): void {
  const points = (viewer as unknown as { points: THREE.Points | null }).points;
  if (!points) {
    toast('No splat loaded', 'error');
    return;
  }
  const positions = (points.geometry as THREE.BufferGeometry).getAttribute('position');
  const colors = (points.geometry as THREE.BufferGeometry).getAttribute('color');
  const data: number[][] = [];
  const count = positions.count;
  for (let i = 0; i < count; i++) {
    const x = positions.getX(i);
    const y = positions.getY(i);
    const z = positions.getZ(i);
    if (colors) {
      data.push([x, y, z, colors.getX(i), colors.getY(i), colors.getZ(i)]);
    } else {
      data.push([x, y, z]);
    }
  }
  const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
  downloadBlob(blob, `positions-${Date.now()}.json`);
  toast(`Exported ${count.toLocaleString()} positions`, 'success');
}

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
