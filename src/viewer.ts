import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { SplatVertex } from './splat-parser.js';

export interface ViewerConfig {
  canvas: HTMLCanvasElement;
}

export interface ViewerStats {
  fps: number;
  points: number;
  drawCalls: number;
}

export class Viewer {
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private points: THREE.Points | null = null;
  private gridHelper: THREE.GridHelper | null = null;
  private ambientLight: THREE.AmbientLight;
  private dirLight: THREE.DirectionalLight;
  private stats: ViewerStats = { fps: 0, points: 0, drawCalls: 0 };
  private lastTime = performance.now();
  private frameCount = 0;
  private fpsAccum = 0;
  private _bgColor = new THREE.Color('#0d0d12');

  readonly config: ViewerConfig;

  constructor(config: ViewerConfig) {
    this.config = config;

    // Renderer
    this.renderer = new THREE.WebGLRenderer({
      canvas: config.canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    // Scene
    this.scene = new THREE.Scene();
    this.scene.background = this._bgColor;

    // Camera
    this.camera = new THREE.PerspectiveCamera(50, 1, 0.01, 1000);
    this.camera.position.set(0, 0, 3);

    // Controls
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.rotateSpeed = 0.5;
    this.controls.zoomSpeed = 0.8;
    this.controls.panSpeed = 0.5;

    // Lights
    this.ambientLight = new THREE.AmbientLight(0xffffff, 0.5);
    this.scene.add(this.ambientLight);

    this.dirLight = new THREE.DirectionalLight(0xffffff, 1.0);
    this.dirLight.position.set(2, 5, 3);
    this.scene.add(this.dirLight);

    // Resize handler
    window.addEventListener('resize', () => this.onResize());
    this.onResize();
  }

  private onResize(): void {
    const parent = this.config.canvas.parentElement;
    if (!parent) return;
    const w = parent.clientWidth;
    const h = parent.clientHeight;
    if (w === 0 || h === 0) return;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }

  fitToModel(): void {
    if (!this.points) return;
    const positions = (this.points.geometry as THREE.BufferGeometry).getAttribute('position') as THREE.BufferAttribute;
    const box = new THREE.Box3().setFromBufferAttribute(positions);
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    const maxDim = Math.max(size.x, size.y, size.z);
    if (maxDim === 0) {
      this.camera.position.set(0, 0, 3);
    } else {
      const fov = this.camera.fov * (Math.PI / 180);
      let dist = maxDim / (2 * Math.tan(fov / 2));
      dist *= 1.5;
      this.camera.position.set(
        center.x + dist * 0.3,
        center.y + dist * 0.5,
        center.z + dist
      );
    }
    this.controls.target.copy(center);
    this.controls.update();
  }

  setCameraPosition(pos: THREE.Vector3, target: THREE.Vector3): void {
    this.camera.position.copy(pos);
    this.controls.target.copy(target);
    this.controls.update();
  }

  setCameraFOV(fov: number): void {
    this.camera.fov = fov;
    this.camera.updateProjectionMatrix();
  }

  setAutoRotate(enabled: boolean): void {
    this.controls.autoRotate = enabled;
  }

  setAutoRotateSpeed(speed: number): void {
    this.controls.autoRotateSpeed = speed;
  }

  get loadedPoints(): THREE.Points | null {
    return this.points;
  }

  loadSplat(vertices: SplatVertex[]): void {
    if (this.points) {
      this.scene.remove(this.points);
      this.points.geometry.dispose();
      (this.points.material as THREE.ShaderMaterial).dispose();
      this.points = null;
    }

    const count = vertices.length;
    const posArray = new Float32Array(count * 3);
    const colArray = new Float32Array(count * 3);
    const sizeArray = new Float32Array(count);
    const opacityArray = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const v = vertices[i];
      const idx = i * 3;

      posArray[idx] = v.x;
      posArray[idx + 1] = v.y;
      posArray[idx + 2] = v.z;

      // Combine color with opacity
      const alpha = v.a * 255;
      colArray[idx] = (v.r * 255 * alpha + 0.5) / 255;
      colArray[idx + 1] = (v.g * 255 * alpha + 0.5) / 255;
      colArray[idx + 2] = (v.b * 255 * alpha + 0.5) / 255;

      // Use average scale for point size
      const avgScale = (v.scaleX + v.scaleY + v.scaleZ) / 3;
      sizeArray[i] = Math.max(avgScale * 50, 0.5);
      opacityArray[i] = Math.max(v.a, 0.01);
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(posArray, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colArray, 3));
    geometry.setAttribute('size', new THREE.BufferAttribute(sizeArray, 1));
    geometry.setAttribute('opacity', new THREE.BufferAttribute(opacityArray, 1));

    const material = new THREE.ShaderMaterial({
      uniforms: {
        pointSize: { value: 1.0 },
        globalOpacity: { value: 1.0 },
        pixelRatio: { value: this.renderer.getPixelRatio() },
      },
      vertexShader: `
        attribute float size;
        attribute float opacity;
        varying float vOpacity;
        uniform float pointSize;
        uniform float pixelRatio;

        void main() {
          vOpacity = opacity;
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = size * pointSize * pixelRatio * (200.0 / -mvPosition.z);
          gl_PointSize = max(gl_PointSize, 0.5);
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        varying float vOpacity;
        uniform float globalOpacity;

        void main() {
          float d = length(gl_PointCoord - vec2(0.5));
          if (d > 0.5) discard;
          float alpha = smoothstep(0.5, 0.2, d) * vOpacity * globalOpacity;
          gl_FragColor = vec4(color, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      vertexColors: true,
      blending: THREE.NormalBlending,
    });

    this.points = new THREE.Points(geometry, material);
    this.scene.add(this.points);

    this.stats.points = count;

    // Auto-fit camera
    this.fitToModel();
  }

  updatePointSize(value: number): void {
    if (this.points) {
      (this.points.material as THREE.ShaderMaterial).uniforms.pointSize.value = value;
    }
  }

  updateOpacity(value: number): void {
    if (this.points) {
      (this.points.material as THREE.ShaderMaterial).uniforms.globalOpacity.value = value;
    }
  }

  setBackgroundColor(hex: string): void {
    this._bgColor.set(hex);
    this.scene.background = this._bgColor;
  }

  setAmbientIntensity(value: number): void {
    this.ambientLight.intensity = value;
  }

  toggleGrid(show: boolean): void {
    if (show) {
      if (!this.gridHelper) {
        this.gridHelper = new THREE.GridHelper(10, 20, 0x2a2a3a, 0x1a1a2a);
        this.scene.add(this.gridHelper);
      } else {
        this.gridHelper.visible = true;
      }
    } else if (this.gridHelper) {
      this.gridHelper.visible = false;
    }
  }

  getStats(): ViewerStats {
    return { ...this.stats };
  }

  render(): void {
    const now = performance.now();
    this.frameCount++;
    this.fpsAccum += now - this.lastTime;
    this.lastTime = now;

    if (this.fpsAccum >= 1000) {
      this.stats.fps = Math.round((this.frameCount * 1000) / this.fpsAccum);
      this.frameCount = 0;
      this.fpsAccum = 0;
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);

    // Count draw calls
    this.stats.drawCalls = this.renderer.info.render.calls;
  }

  get rendererWidth(): number {
    return this.config.canvas.clientWidth;
  }

  get rendererHeight(): number {
    return this.config.canvas.clientHeight;
  }

  takeScreenshot(): HTMLCanvasElement {
    return this.renderer.domElement;
  }
}
