# Splat Preview

Browser-based 3D Gaussian Splat viewer with editing capabilities. Load `.ply` and `.splat` files, tweak rendering parameters, and export to PNG / GLTF / JSON.

## Features

- **Load files**: drag-and-drop or file picker for `.ply` and `.splat` formats
- **Orbit camera**: rotate / pan / zoom with smooth damping
- **Real-time controls**: FOV, point size, opacity, background color, ambient light, grid
- **Auto-rotate**: optional orbit animation
- **Stats overlay**: FPS, draw calls, point count, file size
- **Export**: PNG screenshot, GLTF/GLB model, JSON positions
- **Keyboard shortcuts**: `R` reset, `G` grid, `O` open, `F` fit
- **Dark, glassy UI**: polished design language (Inter + JetBrains Mono)

## Quick Start

```bash
npm install
npm run dev      # development server on :5173
npm run build    # production build to dist/
npm run preview  # serve the production build
```

## Architecture

```
src/
  main.ts          — entry point, app initialization
  viewer.ts        — Three.js scene setup, rendering
  splat-loader.ts  — PLY file parser
  splat-parser.ts  — SPLAY (custom .splat) format parser
  ui.ts            — DOM-based UI controls and state
  controls.ts      — keyboard shortcuts
  export.ts        — screenshot, GLTF, JSON export
  utils.ts         — helpers
  style.css        — all styles
```

## File Formats

### PLY
Standard Polygon File Format with vertex attributes `x, y, z, red, green, blue, scale_x, scale_y, scale_z, rot_0..rot_3`. Supports both ASCII and binary_little_endian.

### SPLAY / .splat
Custom binary format (32 bytes per point):
- `pos` (float32 × 3) — x, y, z
- `color` (uint8 × 4) — r, g, b, a
- `scale` (float32 × 3) — sx, sy, sz
- `rot` (float32 × 4) — quaternion

## License

MIT
