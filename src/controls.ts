import type { Viewer } from './viewer.js';

export function initControls(viewer: Viewer): void {
  document.addEventListener('keydown', (e) => {
    // Ignore if typing in an input
    const target = e.target as HTMLElement;
    if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') return;

    switch (e.key.toLowerCase()) {
      case 'r':
        viewer.fitToModel();
        break;
      case 'g': {
        const grid = document.getElementById('show-grid') as HTMLInputElement;
        if (grid) {
          grid.checked = !grid.checked;
          grid.dispatchEvent(new Event('change'));
        }
        break;
      }
      case 'o':
        (document.getElementById('file-input') as HTMLInputElement)?.click();
        break;
      case 'f':
        viewer.fitToModel();
        break;
    }
  });
}
