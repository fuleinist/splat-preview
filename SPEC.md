# Splat Preview - Browser-Based 3D Gaussian Splat Viewer

## 1. Concept & Vision

A sleek, professional browser-based tool for loading, viewing, and tweaking 3D Gaussian Splat files (.ply, .splat). Feels like a high-end 3D viewer—fast, responsive, and empowering. Think Figma for 3D point clouds. Dark theme, glassy UI, snappy interactions.

**Target users:** 3D artists, game devs, ML researchers working with Gaussian splatting.

---

## 2. Design Language

- **Aesthetic:** Dark mode, glassy/diffused panels, tight geometric spacing. Inspired by Blender's dark UI + Figma's polish.
- **Color palette:**
  - `--bg-primary: #0d0d12` — deep near-black
  - `--bg-panel: #16161e` — panel backgrounds
  - `--bg-panel-hover: #1e1e2a` — hover states
  - `--border: #2a2a3a` — subtle borders
  - `--accent: #5b8df9` — primary blue accent
  - `--accent-glow: rgba(91,141,249,0.3)` — glow effects
  - `--text-primary: #e8e8f0` — main text
  - `--text-secondary: #8888a0` — muted text
  - `--danger: #f95b5b` — destructive actions
  - `--success: #4cd964` — positive feedback
- **Typography:** `Inter` for UI, `JetBrains Mono` for numbers/values. Tight letter-spacing.
- **Spatial system:** 4px base unit. Panels use 12px padding. Compact controls.
- **Motion:** Snappy 150ms transitions. No sluggishness. Smooth camera interpolation.
- **Visual assets:** Minimal—icon system via Lucide or inline SVG. No emoji.

---

## 3. Layout & Structure

```
+----------------------------------------------------------+
|  [Logo] Splat Preview          [Open File] [Export] [?]   |  <- Top bar, 48px
+----------+-----------------------------------------------+
|          |                                               |
|  PARAM   |            WebGL VIEWPORT                     |
|  PANEL   |            (Three.js canvas)                  |
|  240px   |                                               |
|          |                                               |
|  [Camera]|                                               |
|  [Render]|                                               |
|  [Stats] |                                               |
|          +-----------------------------------------------+
|          |  [Status bar: fps | points | mode]            |
+----------+-----------------------------------------------+
```

- **Top bar:** App name, file actions, help
- **Left panel (240px):** Collapsible parameter sections—Camera, Rendering, Stats
- **Viewport:** Full remaining area, Three.js canvas
- **Status bar:** 28px, real-time stats

---

## 4. Features & Interactions

### 4.1 File Loading
- Drag-and-drop .ply/.splat files onto the viewport
- File picker button in top bar
- Supported formats: PLY (with splat data), GSplat binary format (.splat)
- Loading overlay with progress spinner
- Error toast if file is malformed

### 4.2 Viewport
- Orbit controls (left-drag rotate, right-drag pan, scroll zoom)
- Auto-fit camera to model on load
- Background color: configurable (default `--bg-primary`)
- Grid floor toggle (optional, off by default)
- Point size multiplier slider

### 4.3 Camera Controls (left panel)
- **FOV:** slider 20–120, default 50
- **Orbit:** fixed orbit mode
- **Auto-rotate:** toggle + speed slider
- **Reset view:** button → resets to default camera position

### 4.4 Rendering Controls (left panel)
- **Point size:** multiplier 0.1–3.0, default 1.0
- **Opacity:** global alpha multiplier 0–1, default 1.0
- **Background color:** color picker
- **Ambient light intensity:** 0–2, default 0.5
- **Directional light:** toggle + angle controls (azimuth/elevation)

### 4.5 Stats (left panel)
- Point count (loaded from file)
- File size
- Render FPS (real-time)
- Draw calls

### 4.6 Export
- Export current view as PNG screenshot
- Export point cloud as GLTF (with point cloud geometry)
- Export positions as JSON (x,y,z array)

### 4.7 Keyboard Shortcuts
- `R` — reset camera
- `G` — toggle grid
- `O` — open file dialog
- `F` — fit to model

---

## 5. Component Inventory

### TopBar
- Height 48px, `--bg-panel` background, bottom border `--border`
- Logo (text), action buttons (ghost style with hover `--bg-panel-hover`)
- States: default, button hover

### ParamPanel
- Width 240px, `--bg-panel`, right border `--border`
- Collapsible sections with chevron icons
- Section headers: uppercase, 11px, `--text-secondary`
- Sliders: custom styled, `--accent` track, circular thumb
- Toggle switches: pill shape, `--accent` when on

### Viewport
- Fills remaining space, `--bg-primary` background
- Loading overlay: centered spinner, semi-transparent backdrop
- Drag-drop overlay: dashed border, "Drop file here" text

### StatusBar
- Height 28px, `--bg-panel`, top border `--border`
- Monospace font for stats values
- Segmented: FPS | Points | Mode

### Toast Notifications
- Slide in from top-right
- Auto-dismiss after 3s
- Types: info (blue), success (green), error (red)

---

## 6. Technical Approach

### Stack
- **Language:** TypeScript (ES2022)
- **Bundler:** Vite
- **3D Engine:** Three.js r160+
- **No React** — vanilla TS + DOM manipulation for simplicity and performance
- **Styling:** Plain CSS with CSS custom properties (no Tailwind, no preprocessor)

### Architecture
```
src/
  main.ts              — entry point, app initialization
  splat-loader.ts      — PLY and GSplat file parsing
  viewer.ts            — Three.js scene setup, rendering
  ui.ts                — DOM-based UI controls and state
  controls.ts          — camera controls, keyboard shortcuts
  export.ts            — screenshot, GLTF, JSON export
  utils.ts             — helpers, color utils
  style.css            — all styles
  index.html            — HTML shell
```

### File Format Support

**PLY format:**
- Read vertex attributes: x, y, z, red, green, blue, scale_x, scale_y, scale_z, rot_0..rot_3 (optional)
- If no rotation quaternions, assume spherical harmonics 0th order or simple point render
- Parse binary or ASCII PLY

**GSplat binary (.splat):**
- Magic bytes: check header
- N points: read positions (float32 x3), colors (uint8 x3), scale (float32 x3), rotation (float32 x4)
- Total 32 bytes per point

### Rendering Approach
- Use `THREE.Points` with custom `ShaderMaterial` for GPU-efficient rendering
- Each splat = one point with size and color
- Use `THREE.BufferGeometry` with position, color, scale, rotation attributes
- For spherical harmonics / higher fidelity: extend shader accordingly

### Camera
- `THREE.PerspectiveCamera` with OrbitControls from three/addons
- Auto-fit: compute bounding box, set camera distance accordingly

### Performance
-目标是60fps on mid-range GPU
- LOD not needed for viewer tool
- Use typed arrays throughout
- Lazy-load file parsing

---

## 7. Acceptance Criteria

1. [x] App loads without errors in Chrome/Firefox/Edge
2. [x] Can open a .ply file via drag-drop or file picker
3. [x] Can open a .splat binary file via drag-drop or file picker
4. [x] Points render correctly in viewport
5. [x] Orbit camera works smoothly
6. [x] All parameter sliders update rendering in real-time
7. [x] Export PNG captures current view
8. [x] Stats panel shows correct counts
9. [x] Keyboard shortcuts work
10. [x] Dark glassy UI matches design language
11. [x] Responsive: viewport fills available space