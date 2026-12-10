import * as THREE from 'three';
import type { WalkthroughInterior } from './cinema/walkthroughInterior';
import { canStand, clearSegment, EYE_HEIGHT, fitDollhouse, slideWalk, standingPlace, wideCorner, WIDE_FOV } from './roomNavigation';
import { RoomOrbit } from './roomOrbit';
import { bedroomLayout, bedroomFocus } from './interiors/bedroomLayout';
import { loungeView } from './interiors/apartmentLounge';
import type { InteriorPresentation, CinemaState } from './cinema/InteriorPresentation';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  BUILDING,
  CAMERA_PRESETS,
  CameraPreset,
  type RoomRect,
  findRoomAtFt,
  FIRST_FLOOR_OFFICES,
  FLATS,
  FT,
  getFlatUnitLabel,
  getFloorBaseY,
  GROUND_ROOMS,
  SUN_PRESETS,
  SunPresetId,
  TYPICAL_CORE_RECTS,
  ViewMode,
} from '../data/buildingSpec';
import { createBuildingExterior, BuildingExteriorRig } from './buildingExterior';
import { createFloorPlate, FloorPlateRig } from './floorPlateBuilder';
import { createKarjatSite, KarjatSiteRig } from './karjatSite';
import { createMaterialLibrary, MaterialLibrary } from './materialLibrary';

export type { ViewMode };
export type FocalLengthMm = 24 | 35 | 50;
export type RoomAnglePreset = 'entry' | 'center' | 'balcony' | 'corner';
export type CameraViewStyle = 'human-eye' | 'orbit' | 'top-down';

export interface CameraTelemetry {
  xFt: number;
  zFt: number;
  yawRad: number;
  flatId: number | null;
  roomId: string | null;
  roomLabel: string;
  dimLabel: string;
}

export interface HoverInfo {
  flatId: number;
  x: number;
  y: number;
}

export interface HoverFloorInfo {
  floorNum: number;
  x: number;
  y: number;
}

export interface HoverRoomInfo {
  flatId: number;
  roomId: string;
  roomLabel: string;
  roomDim: string;
  x: number;
  y: number;
}

export interface ProjectedMeasureTag {
  id: string;
  label: string;
  dimLabel: string;
  kind: string;
  flatId?: number;
  roomId?: string;
  xFt?: number;
  zFt?: number;
  x: number;
  y: number;
}

export interface SceneCallbacks {
  onOrbitPlayback?: (playing: boolean) => void;
  onResumeWalk?: () => void;
  onTelemetry?: (t: CameraTelemetry) => void;
  onWalkPose?: (xFt: number, zFt: number, yawRad: number) => void;
  onSelectFlatFrom3D?: (flatId: number) => void;
  onHoverFlat?: (info: HoverInfo | null) => void;
  onSelectFloorFrom3D?: (floorNum: number) => void;
  onHoverFloor?: (info: HoverFloorInfo | null) => void;
  onHoverRoom?: (info: HoverRoomInfo | null) => void;
  onSelectRoomFromIso?: (flatId: number, roomId: string) => void;
  onMeasureTags?: (tags: ProjectedMeasureTag[]) => void;
  onReady?: () => void;
  onContextLost?: (lost: boolean) => void;
}

const _vFwd = new THREE.Vector3();
const _vRight = new THREE.Vector3();
const _vMove = new THREE.Vector3();
const _vLook = new THREE.Vector3();
const _vRayMouse = new THREE.Vector2();
const _vProj = new THREE.Vector3();
const _walkEuler = new THREE.Euler(0, 0, 0, 'YXZ');

function detectSoftwareWebGL(): boolean {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function detectMobileViewport(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(pointer: coarse)').matches ||
    /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)
  );
}

function focalMmToVerticalFov(mm: FocalLengthMm): number {
  const sensorH = 24;
  return THREE.MathUtils.radToDeg(2 * Math.atan(sensorH / (2 * mm)));
}

export class GajvakraScene {
  private container: HTMLElement;
  private callbacks: SceneCallbacks;
  private isSoftwareGl: boolean;
  private isMobileLike: boolean;
  private interiorWarmup = 0;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;

  private mats: MaterialLibrary;
  private exterior: BuildingExteriorRig;
  private floorPlate: FloorPlateRig;
  private site: KarjatSiteRig;

  private sunLight: THREE.DirectionalLight;
  private fillLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private studioMap: THREE.WebGLRenderTarget;
  private envTex: THREE.Texture;
  private skies = new Map<SunPresetId, THREE.Texture>();
  private loadingSkies = new Set<SunPresetId>();

  private mode: ViewMode = 'exterior';
  private activeFloor = 10;
  private isolatedFlatId = 1; // Default Unit 1 -> Flat 1001
  private ceilingOverride: boolean | null = null;
  private currentSunId: SunPresetId = 'golden';
  private focalMm: FocalLengthMm = 35;
  private targetFov = focalMmToVerticalFov(35);

  private isTransitioning = false;
  private targetPos = new THREE.Vector3(...CAMERA_PRESETS[0].pos);
  private targetLook = new THREE.Vector3(...CAMERA_PRESETS[0].lookAt);

  private viewBlend: HTMLElement | null = null;
  private insideFlat = false;
  private dollhouseFramed = false;
  private roomOrbit?: RoomOrbit;
  private orbitPlaying = false;
  private walkEndRotation = new THREE.Quaternion();
  private walkYaw = 0;
  private walkPitch = 0;
  private keys = new Set<string>();
  private virtualMoveFwd = 0;
  private virtualMoveStrafe = 0;
  private isDraggingLook = false;
  private activeLookPointerId: number | null = null;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private canvasPointers = new Set<number>();
  private tapStart: { id: number; x: number; y: number } | null = null;
  private lastHoverRaycast = 0;
  private hoveredFloorNum: number | null = null;
  private raycaster = new THREE.Raycaster();
  private cachedRect = { left: 0, top: 0, width: 1, height: 1 };
  private resizeObserver: ResizeObserver | null = null;

  private frameId = 0;
  private renderBusy = false;
  private renderDirty = false;
  private renderedFrames = 0;
  private readyFired = false;
  private lastFrameTime = performance.now();
  private lastTelemetryTime = 0;
  private showMeasurements = false;
  private lastMeasureEmit = 0;
  private lastMeasureTags: ProjectedMeasureTag[] = [];
  private postRenderHook: ((canvas: HTMLCanvasElement) => void) | null = null;
  private disposed = false;
  private cinema: InteriorPresentation | null = null;
  private cinemaGeneration = 0;
  private walkInterior: WalkthroughInterior | null = null;
  private loadingWalkInterior = false;
  private savedOrbitEnabled = false;

  public async openCinema(notify: (state: CinemaState) => void) {
    const generation = ++this.cinemaGeneration;
    const { InteriorPresentation } = await import('./cinema/InteriorPresentation');
    if (this.disposed || generation !== this.cinemaGeneration) return null;
    this.setOrbitPlaying(false);
    this.savedOrbitEnabled = this.controls.enabled;
    this.controls.enabled = false;
    this.keys.clear();
    const flat = this.floorPlate.root.getObjectByName('FlatUnit_1')!;
    try {
      this.walkInterior?.releaseContact();
      this.cinema = new InteriorPresentation(this.renderer, flat, this.site.groundGroup, this.mats, this.envTex, this.floorPlate.getCameraBounds(1), notify);
      return this.cinema;
    } catch (error) {
      this.controls.enabled = this.savedOrbitEnabled;
      this.renderer.setRenderTarget(null);
      this.requestRender();
      throw error;
    }
  }

  public closeCinema() {
    this.cinemaGeneration++;
    if (!this.cinema) return;
    this.cinema.dispose();
    this.cinema = null;
    this.controls.enabled = this.savedOrbitEnabled;
    this.requestRender();
  }

  constructor(container: HTMLElement, callbacks: SceneCallbacks = {}) {
    this.container = container;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareWebGL();
    this.isMobileLike = detectMobileViewport();

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      stencil: false,
    });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = SUN_PRESETS.golden.exposure;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    // Static architecture + static sun between preset changes: cache shadow map instead of
    // re-rendering a 2048x2048 shadow pass every single interaction frame!
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    container.appendChild(this.renderer.domElement);
    this.updateCachedRect();

    this.scene = new THREE.Scene();
    const initialSun = SUN_PRESETS.golden;
    this.scene.background = new THREE.Color(initialSun.fogColor);
    this.scene.fog = new THREE.FogExp2(initialSun.fogColor, initialSun.fogDensity);

    // Procedural Studio/Architectural IBL
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const studio = new RoomEnvironment();
    this.studioMap = pmrem.fromScene(studio, 0.04);
    this.envTex = this.studioMap.texture;
    studio.dispose();
    this.scene.environment = this.envTex;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(
      focalMmToVerticalFov(this.focalMm),
      width / height,
      0.12,
      540
    );
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.05;
    this.controls.rotateSpeed = this.isMobileLike ? 0.78 : 0.92;
    this.controls.zoomSpeed = 0.95;
    this.controls.maxPolarAngle = Math.PI * 0.495;
    this.controls.minDistance = 6;
    this.fitHeroShot();
    this.camera.position.copy(this.targetPos);
    this.controls.target.copy(this.targetLook);
    this.controls.update();

    this.controls.addEventListener('start', () => {
      this.setOrbitPlaying(false);
      this.isTransitioning = false;
    });
    this.controls.addEventListener('change', () => {
      this.requestRender();
    });

    // Crisp Non-Yellow Karjat Daylight Rig
    this.hemiLight = new THREE.HemisphereLight(
      initialSun.hemiSky,
      initialSun.hemiGround,
      initialSun.hemiIntensity
    );
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(initialSun.sunColor, initialSun.sunIntensity);
    this.sunLight.position.set(...initialSun.sunPos);
    this.sunLight.castShadow = true;
    const shadowSize = this.isSoftwareGl || this.isMobileLike ? 1024 : 2048;
    this.sunLight.shadow.mapSize.set(shadowSize, shadowSize);
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 210;
    const d = 52;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.03;
    this.scene.add(this.sunLight);

    this.fillLight = new THREE.DirectionalLight(0xcbe0f8, 0.72);
    this.fillLight.position.set(55, 34, -44);
    this.scene.add(this.fillLight);

    const hwAniso = this.renderer.capabilities.getMaxAnisotropy();
    const maxAniso = Math.min(16, hwAniso);
    this.mats = createMaterialLibrary(maxAniso, this.isSoftwareGl);
    this.mats.setGlowLevels(initialSun.interiorGlow, initialSun.streetLampGlow);

    this.site = createKarjatSite(this.mats);
    this.scene.add(this.site.root);

    this.exterior = createBuildingExterior(this.mats);
    this.scene.add(this.exterior.root);

    this.floorPlate = createFloorPlate(this.mats);
    this.scene.add(this.floorPlate.root);

    this.syncVisualRig();


    this.bindEvents();
    this.requestRender();
  }

  private updateCachedRect() {
    const r = this.renderer.domElement.getBoundingClientRect();
    this.cachedRect.left = r.left;
    this.cachedRect.top = r.top;
    this.cachedRect.width = Math.max(1, r.width);
    this.cachedRect.height = Math.max(1, r.height);
  }

  private markShadowsDirty() {
    if (this.renderer.shadowMap.enabled) {
      this.renderer.shadowMap.needsUpdate = true;
    }
  }

  private fitHeroShot(bearing = Math.atan2(CAMERA_PRESETS[0].pos[0], CAMERA_PRESETS[0].pos[2])) {
    const height = BUILDING.crownBaseY + BUILDING.crownH;
    const radius = Math.hypot(BUILDING.halfWFt, BUILDING.halfDFt) * FT + 1;
    const slope = Math.tan(THREE.MathUtils.degToRad(this.targetFov / 2));
    // Fit the silhouette throughout a full rotation, with space for the roof and street.
    const distance = radius + Math.max(height * 0.62 / slope, radius * 1.12 / (slope * this.camera.aspect));
    this.targetLook.set(0, height * 0.48, 0);
    this.targetPos.set(Math.sin(bearing), 0.065, Math.cos(bearing))
      .normalize().multiplyScalar(distance).add(this.targetLook);
    this.controls.maxDistance = Math.max(140, distance * 1.25);
  }

  public setOrbitPlaying(playing: boolean) {
    if (this.orbitPlaying === playing) return;
    if (playing && (this.cinema || (this.mode !== 'exterior' && !this.roomOrbit))) return;
    this.orbitPlaying = playing;
    this.controls.autoRotate = false;
    if (playing && this.mode === 'exterior') this.reframePlayingOrbit();
    this.controls.autoRotateSpeed = this.roomOrbit ? 0.55 : 0.85;
    this.callbacks.onOrbitPlayback?.(playing);
    this.requestRender();
  }

  private reframePlayingOrbit() {
    this.fitHeroShot(this.controls.getAzimuthalAngle());
    this.controls.autoRotate = false;
    this.isTransitioning = true;
  }

  private updateBackdrop() {
    const id = this.currentSunId;
    const preset = SUN_PRESETS[id];
    const iso = this.mode === 'isometric';
    const sky = this.skies.get(id);
    this.scene.background = iso ? new THREE.Color(0xf0ede8) : sky ?? new THREE.Color(preset.skyHorizon);
    this.scene.backgroundIntensity = id === 'dusk' ? 0.68 : 1;
    this.scene.environment = this.mode === 'exterior' && sky ? sky : this.envTex;
    const fog = this.scene.fog as THREE.FogExp2;
    fog.color.setHex(preset.fogColor);
    fog.density = iso ? 0 : preset.fogDensity;

    if (iso || sky || this.loadingSkies.has(id)) return;
    this.loadingSkies.add(id);
    new THREE.TextureLoader().load('/assets/skies/' + id + '.jpg', (texture) => {
      this.loadingSkies.delete(id);
      if (this.disposed) {
        texture.dispose();
        return;
      }
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.mapping = THREE.EquirectangularReflectionMapping;
      this.skies.set(id, texture);
      if (this.currentSunId === id) {
        this.updateBackdrop();
        this.requestRender();
      }
    }, undefined, () => this.loadingSkies.delete(id));
  }

  private loadWalkInterior() {
    if (this.disposed || this.walkInterior || this.loadingWalkInterior) return;
    this.loadingWalkInterior = true;
    import('./cinema/walkthroughInterior').then(({ WalkthroughInterior }) => {
      if (this.disposed) return;
      this.walkInterior = new WalkthroughInterior(this.renderer, this.scene,
        this.isSoftwareGl || this.isMobileLike, () => this.onInteriorEnvironmentReady());
      if (this.mode === 'walkthrough') this.requestRender();
    }).catch(error => {
      console.warn('Walkthrough lighting could not be initialized', error);
    }).finally(() => { this.loadingWalkInterior = false; });
  }

  private onInteriorEnvironmentReady() {
    if (this.disposed || !this.walkInterior) return;
    if (this.mode === 'walkthrough') {
      this.requestRender();
      return;
    }
    if (this.cinema || !this.renderer.extensions.has('KHR_parallel_shader_compile')) return;
    // Shader variants depend on the actual reflection map size and light counts.
    // Compile against those settings without changing the exterior shown on screen.
    const lighting = new THREE.Scene();
    lighting.fog = this.scene.fog;
    lighting.environment = this.walkInterior.environment?.texture ?? this.envTex;
    const lights = this.walkInterior.root.clone();
    lights.visible = true;
    lighting.add(lights, this.hemiLight.clone(), this.fillLight.clone());
    const flat = this.floorPlate.root.getObjectByName('FlatUnit_1');
    if (flat) this.renderer.compile(flat, this.camera, lighting);
    this.renderer.compile(this.exterior.typicalShells[0], this.camera, lighting);
  }

  private updateWalkLighting() {
    const hit = this.mode === 'walkthrough'
      ? findRoomAtFt(this.activeFloor, this.camera.position.x / FT, this.camera.position.z / FT) : null;
    const occupied = hit?.flat && hit.room && hit.room.kind !== 'balcony' ? hit.flat : null;
    if (this.mode === 'walkthrough') this.floorPlate.focusFurniture(occupied?.id ?? null);
    const enclosed = !!occupied && this.ceilingOverride !== false;
    if (this.insideFlat !== enclosed) {
      this.insideFlat = enclosed;
      this.exterior.setVisibilityForMode(this.mode, this.activeFloor, enclosed);
      this.site.setInteriorVista(enclosed && this.activeFloor > 4);
      this.markShadowsDirty();
    }
    const rig = this.walkInterior;
    if (!rig) return;
    const preset = SUN_PRESETS[this.currentSunId];
    if (occupied && hit?.room) {
      (this.scene.fog as THREE.FogExp2).density = Math.max(preset.fogDensity, 0.0045);
      rig.setRoom(occupied, hit.room, this.floorPlate.root.position.y, this.currentSunId);
      this.sunLight.visible = false;
      this.hemiLight.intensity = this.currentSunId === 'dusk' ? 0.23 : 0.38;
      this.fillLight.intensity = this.currentSunId === 'dusk' ? 0.04 : 0.14;
      this.scene.environment = rig.environment?.texture ?? this.envTex;
    } else if (rig.root.visible) {
      rig.hide();
      this.sunLight.visible = true;
      this.hemiLight.intensity = preset.hemiIntensity;
      this.fillLight.intensity = this.currentSunId === 'dusk' ? 0.27 : 0.72;
      this.updateBackdrop();
      this.markShadowsDirty();
    }
  }

  private syncVisualRig(preserveRoomOrbit = false) {
    if (!preserveRoomOrbit) this.setOrbitPlaying(false);
    if (this.roomOrbit && !preserveRoomOrbit) {
      if (this.mode === 'walkthrough') this.takeWalkControl();
      else this.releaseRoomOrbit();
    }
    if (this.mode === 'walkthrough') this.loadWalkInterior();
    if (this.insideFlat) {
      this.insideFlat = false;
      this.site.setInteriorVista(false);
    }
    const isIso = this.mode === 'isometric';
    this.controls.enablePan = !isIso && !this.roomOrbit;
    if (!isIso && !this.roomOrbit) {
      this.controls.minDistance = 6;
      this.controls.maxDistance = this.mode === 'exterior' ? Math.max(140, this.targetPos.distanceTo(this.targetLook) * 1.25) : 140;
      this.controls.maxPolarAngle = Math.PI * 0.495;
      this.dollhouseFramed = false;
    } else if (isIso) {
      const flat = FLATS.find(f => f.id === this.isolatedFlatId)!;
      const radius = Math.hypot((flat.x2-flat.x1)*FT/2, (flat.z2-flat.z1)*FT/2, 2);
      this.controls.minDistance = radius + 0.4;
      this.controls.maxDistance = Math.max(40,fitDollhouse(flat,this.camera.aspect,this.targetFov).distance*1.85);
      this.controls.maxPolarAngle = Math.PI*0.39;
    }
    const isExterior = this.mode === 'exterior';
    const defaultCeiling = isExterior || this.mode === 'walkthrough';
    const ceilingVisible = !isExterior && this.ceilingOverride !== null ? this.ceilingOverride : defaultCeiling;

    this.exterior.setVisibilityForMode(this.mode, this.activeFloor);
    this.site.setIsometricStudioMode(isIso);
    this.updateBackdrop();

    if (isExterior) {
      // Interior floor plate is 100% enclosed behind solid stucco walls in Building mode:
      // hiding it eliminates interior geometry and all 5 dynamic interior PointLights!
      this.floorPlate.root.visible = false;
      this.floorPlate.configureState(this.activeFloor, true, null, false);
    } else if (isIso) {
      this.floorPlate.root.visible = true;
      // Studio off-white backdrop for crisp isometric cutaway (respects optional Roof On toggle!)
      this.floorPlate.configureState(0, this.ceilingOverride === true, this.isolatedFlatId, false);
      this.floorPlate.root.position.y = 0.05;
    } else {
      this.floorPlate.root.visible = true;
      this.floorPlate.configureState(this.activeFloor, ceilingVisible, null, true);
    }

    this.markShadowsDirty();
  }

  private bindEvents() {
    window.addEventListener('resize', this.onResize, { passive: true });
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);

    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove, { passive: true });
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerUp);
    dom.addEventListener('webglcontextlost', this.onContextLost);
    dom.addEventListener('webglcontextrestored', this.onContextRestored);

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.onResize());
      this.resizeObserver.observe(this.container);
    }
  }

  private onVisibilityChange = () => {
    if (!document.hidden && !this.disposed) {
      this.lastFrameTime = performance.now();
      this.requestRender();
    }
  };

  private onContextLost = (e: Event) => {
    e.preventDefault();
    this.callbacks.onContextLost?.(true);
  };

  private onContextRestored = () => {
    this.callbacks.onContextLost?.(false);
    this.cinema?.resize();
    this.markShadowsDirty();
    this.requestRender();
  };

  private onResize = () => {
    if (this.disposed) return;
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    const previousAspect = this.camera.aspect;
    this.camera.aspect = w / h;
    if (this.roomOrbit) this.setFocalLength(this.focalMm);
    this.camera.updateProjectionMatrix();
    if (this.orbitPlaying && this.mode === 'exterior' && previousAspect !== this.camera.aspect) {
      this.reframePlayingOrbit();
    }
    if (this.mode === 'isometric' && this.dollhouseFramed && Math.abs(previousAspect - this.camera.aspect) > 0.001) {
      const flat = FLATS.find(f => f.id === this.isolatedFlatId)!;
      const offset = this.camera.position.clone().sub(this.controls.target);
      const distance = offset.length();
      const direction = offset.normalize();
      const oldFit = fitDollhouse(flat, previousAspect, this.targetFov, direction);
      const newFit = fitDollhouse(flat, this.camera.aspect, this.targetFov, direction);
      this.controls.maxDistance = Math.max(newFit.distance * 1.85, this.controls.minDistance + 2);
      const resizedDistance = THREE.MathUtils.clamp(distance * newFit.distance / oldFit.distance,
        this.controls.minDistance, this.controls.maxDistance);
      this.camera.position.copy(this.controls.target).addScaledVector(direction, resizedDistance);
      this.controls.update();
      this.isTransitioning = false;
    }
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(w, h);
    this.cinema?.resize();
    this.updateCachedRect();
    this.requestRender();
  };

  private onKeyDown = (e: KeyboardEvent) => {
    if (this.cinema) return;
    if (
      e.target instanceof HTMLInputElement ||
      e.target instanceof HTMLSelectElement ||
      e.target instanceof HTMLTextAreaElement
    ) {
      return;
    }
    const code = e.code;
    if (
      code === 'KeyW' ||
      code === 'KeyA' ||
      code === 'KeyS' ||
      code === 'KeyD' ||
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'ShiftLeft' ||
      code === 'ShiftRight'
    ) {
      this.keys.add(code);
      if (this.mode === 'walkthrough') {
        this.takeWalkControl();
        this.requestRender();
      }
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private onPointerDown = (e: PointerEvent) => {
    if (this.cinema) return;
    this.canvasPointers.add(e.pointerId);
    this.tapStart = this.canvasPointers.size === 1 ? {id: e.pointerId, x: e.clientX, y: e.clientY} : null;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;

    if (this.mode === 'walkthrough' && !this.roomOrbit && (e.button === 0 || e.pointerType === 'touch')) {
      if (this.activeLookPointerId === null) {
        this.activeLookPointerId = e.pointerId;
        this.isDraggingLook = true;
        this.takeWalkControl();
        this.renderer.domElement.style.cursor = 'grabbing';
      }
    }
  };

  private setRayFromPointer(e: PointerEvent) {
    const r = this.cachedRect;
    _vRayMouse.x = ((e.clientX - r.left) / r.width) * 2 - 1;
    _vRayMouse.y = -((e.clientY - r.top) / r.height) * 2 + 1;
    this.raycaster.setFromCamera(_vRayMouse, this.camera);
  }

  private onPointerMove = (e: PointerEvent) => {
    if (this.cinema) return;
    if (this.tapStart?.id === e.pointerId &&
      Math.hypot(e.clientX-this.tapStart.x,e.clientY-this.tapStart.y) > (e.pointerType === 'touch' ? 10 : 5)) {
      this.tapStart = null;
    }
    // 1. Exterior mode: hover ANY floor on the 3D building to highlight and preview cutaway!
    if (this.mode === 'exterior') {
      if (e.pointerType === 'touch') return;
      const now = performance.now();
      if (now - this.lastHoverRaycast > 48) {
        this.lastHoverRaycast = now;
        this.setRayFromPointer(e);
        const hits = this.raycaster.intersectObjects(this.exterior.floorHitTargets, false);
        const visHit = hits.find((h) => h.object.visible);
        if (visHit) {
          const fl = visHit.object.userData.floorNum as number;
          this.renderer.domElement.style.cursor = 'pointer';
          if (this.hoveredFloorNum !== fl) {
            this.hoveredFloorNum = fl;
            this.exterior.setHoveredFloor(fl);
            this.requestRender();
          }
          this.callbacks.onHoverFloor?.({ floorNum: fl, x: e.clientX, y: e.clientY });
        } else {
          this.renderer.domElement.style.cursor = 'grab';
          if (this.hoveredFloorNum !== null) {
            this.hoveredFloorNum = null;
            this.exterior.setHoveredFloor(null);
            this.requestRender();
          }
          this.callbacks.onHoverFloor?.(null);
        }
      }
      return;
    }

    // 2. Cutaway mode: hover flats on active floor OR hover lower floors on the sliced tower!
    if (this.mode === 'cutaway') {
      if (e.pointerType === 'touch') return;
      const now = performance.now();
      if (now - this.lastHoverRaycast > 52) {
        this.lastHoverRaycast = now;
        this.setRayFromPointer(e);

        let foundFlat = false;
        if (this.activeFloor >= 1) {
          const hits = this.raycaster.intersectObjects(this.floorPlate.clickTargets, false);
          const visibleHit = hits.find((h) => {
            let obj: THREE.Object3D | null = h.object;
            while (obj) {
              if (!obj.visible) return false;
              obj = obj.parent;
            }
            return Boolean(h.object.userData.flatId);
          });
          if (visibleHit) {
            foundFlat = true;
            this.renderer.domElement.style.cursor = 'pointer';
            if (this.hoveredFloorNum !== null) {
              this.hoveredFloorNum = null;
              this.exterior.setHoveredFloor(null);
              this.requestRender();
            }
            this.callbacks.onHoverFloor?.(null);
            this.callbacks.onHoverFlat?.({
              flatId: visibleHit.object.userData.flatId as number,
              x: e.clientX,
              y: e.clientY,
            });
          }
        }

        if (!foundFlat) {
          this.callbacks.onHoverFlat?.(null);
          const floorHits = this.raycaster.intersectObjects(this.exterior.floorHitTargets, false);
          const visFloor = floorHits.find((h) => h.object.visible);
          if (visFloor) {
            const fl = visFloor.object.userData.floorNum as number;
            this.renderer.domElement.style.cursor = 'pointer';
            if (this.hoveredFloorNum !== fl) {
              this.hoveredFloorNum = fl;
              this.exterior.setHoveredFloor(fl);
              this.requestRender();
            }
            this.callbacks.onHoverFloor?.({ floorNum: fl, x: e.clientX, y: e.clientY });
          } else {
            this.renderer.domElement.style.cursor = 'grab';
            if (this.hoveredFloorNum !== null) {
              this.hoveredFloorNum = null;
              this.exterior.setHoveredFloor(null);
              this.requestRender();
            }
            this.callbacks.onHoverFloor?.(null);
          }
        }
      }
      return;
    }

    // 3. Isometric mode: hover any room inside the isolated flat to inspect name & dimensions, click to step inside!
    if (this.mode === 'isometric') {
      if (e.pointerType === 'touch') return;
      const now = performance.now();
      if (now - this.lastHoverRaycast > 48) {
        this.lastHoverRaycast = now;
        this.setRayFromPointer(e);

        const hits = this.raycaster.intersectObjects(this.floorPlate.clickTargets, false);
        const visibleHit = hits.find((h) => {
          let obj: THREE.Object3D | null = h.object;
          while (obj) {
            if (!obj.visible) return false;
            obj = obj.parent;
          }
          return Boolean(h.object.userData.flatId && h.object.userData.roomId);
        });

        if (visibleHit) {
          this.renderer.domElement.style.cursor = 'pointer';
          this.callbacks.onHoverRoom?.({
            flatId: visibleHit.object.userData.flatId as number,
            roomId: visibleHit.object.userData.roomId as string,
            roomLabel: (visibleHit.object.userData.roomLabel as string) || 'Room',
            roomDim: (visibleHit.object.userData.roomDim as string) || '',
            x: e.clientX,
            y: e.clientY,
          });
        } else {
          this.renderer.domElement.style.cursor = 'grab';
          this.callbacks.onHoverRoom?.(null);
        }
      }
      return;
    }

    if (!this.isDraggingLook || this.mode !== 'walkthrough') return;
    if (this.activeLookPointerId !== null && e.pointerId !== this.activeLookPointerId) return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;

    const sens = e.pointerType === 'touch' ? 0.0052 : 0.0042;
    this.walkYaw -= dx * sens;
    this.walkPitch = THREE.MathUtils.clamp(this.walkPitch - dy * sens, -0.88, 0.88);
    this.applyWalkOrientation();
    this.emitWalkPose();
    this.emitTelemetry(false);
    this.requestRender();
  };

  private onPointerUp = (e: PointerEvent) => {
    if (!this.canvasPointers.delete(e.pointerId)) return;
    const start = this.tapStart;
    this.tapStart = null;
    if (this.cinema) return;
    if (this.isDraggingLook && (this.activeLookPointerId === null || e.pointerId === this.activeLookPointerId)) {
      this.isDraggingLook = false;
      this.activeLookPointerId = null;
      this.renderer.domElement.style.cursor = this.mode === 'walkthrough' ? 'grab' : 'default';
      this.requestRender();
    }

    if (!start || e.type === 'pointercancel' || (e.pointerType !== 'touch' && e.button !== 0)
      || Math.hypot(e.clientX-start.x,e.clientY-start.y) > (e.pointerType === 'touch' ? 10 : 5)) return;
    if (e.target !== this.renderer.domElement) return;

    this.setRayFromPointer(e);

    // Click ANY floor on the 3D building in Exterior mode -> open that floor's cutaway!
    if (this.mode === 'exterior') {
      const hits = this.raycaster.intersectObjects(this.exterior.floorHitTargets, false);
      const visHit = hits.find((h) => h.object.visible);
      if (visHit) {
        const floorNum = visHit.object.userData.floorNum as number;
        this.hoveredFloorNum = null;
        this.exterior.setHoveredFloor(null);
        this.callbacks.onHoverFloor?.(null);
        this.openFloorCutaway(floorNum);
        this.callbacks.onSelectFloorFrom3D?.(floorNum);
      }
      return;
    }

    // Click inside 3D Floor Cutaway: select a flat OR click a lower floor to slice there!
    if (this.mode === 'cutaway') {
      if (this.activeFloor >= 1) {
        const hits = this.raycaster.intersectObjects(this.floorPlate.clickTargets, false);
        const visibleHit = hits.find((h) => {
          let obj: THREE.Object3D | null = h.object;
          while (obj) {
            if (!obj.visible) return false;
            obj = obj.parent;
          }
          return Boolean(h.object.userData.flatId);
        });
        if (visibleHit) {
          const flatId = visibleHit.object.userData.flatId as number;
          this.callbacks.onSelectFlatFrom3D?.(flatId);
          return;
        }
      }

      const floorHits = this.raycaster.intersectObjects(this.exterior.floorHitTargets, false);
      const visFloor = floorHits.find((h) => h.object.visible);
      if (visFloor) {
        const floorNum = visFloor.object.userData.floorNum as number;
        this.hoveredFloorNum = null;
        this.exterior.setHoveredFloor(null);
        this.callbacks.onHoverFloor?.(null);
        this.openFloorCutaway(floorNum);
        this.callbacks.onSelectFloorFrom3D?.(floorNum);
      }
      return;
    }

    // Click any room in Flat Isometric 3D -> glide straight into that room at 5'6" eye level!
    if (this.mode === 'isometric') {
      const hits = this.raycaster.intersectObjects(this.floorPlate.clickTargets, false);
      const visibleHit = hits.find((h) => {
        let obj: THREE.Object3D | null = h.object;
        while (obj) {
          if (!obj.visible) return false;
          obj = obj.parent;
        }
        return Boolean(h.object.userData.flatId && h.object.userData.roomId);
      });
      if (visibleHit) {
        const flatId = visibleHit.object.userData.flatId as number;
        const roomId = visibleHit.object.userData.roomId as string;
        this.callbacks.onHoverRoom?.(null);
        this.enterRoomInFlat(flatId, roomId);
        this.callbacks.onSelectRoomFromIso?.(flatId, roomId);
      }
    }
  };

  public orbitCurrentRoom() {
    if (this.mode !== 'walkthrough') return false;
    const eye = this.camera.position;
    const {flat, room} = findRoomAtFt(this.activeFloor, eye.x/FT, eye.z/FT);
    if (!flat || !room || !['living','master','bedroom'].includes(room.kind)) return false;
    this.setOrbitPlaying(false);
    const orbit = this.roomOrbit ?? new RoomOrbit(flat, room, getFloorBaseY(this.activeFloor),
      this.floorPlate.getCameraBounds(flat.id), eye);
    this.roomOrbit = orbit;
    this.keys.clear();
    this.virtualMoveFwd = this.virtualMoveStrafe = 0;
    this.isTransitioning = false;
    this.controls.object = orbit.input;
    this.controls.enabled = true;
    this.controls.enablePan = false;
    this.controls.rotateSpeed = this.isMobileLike ? 0.65 : 0.58;
    this.controls.zoomSpeed = 0.85;
    this.controls.minDistance = 0.72;
    this.controls.maxDistance = orbit.maxDistance;
    this.controls.minPolarAngle = Math.PI * 0.28;
    this.controls.maxPolarAngle = Math.PI * 0.47;
    this.controls.target.copy(orbit.focus);
    this.clearRoomOrbitInertia();
    orbit.input.position.copy(orbit.home);
    this.controls.update();
    this.camera.near = 0.055;
    this.camera.updateProjectionMatrix();
    this.setFocalLength(24);
    this.requestRender();
    return true;
  }

  private clearRoomOrbitInertia() {
    this.controls.enableDamping = false;
    this.controls.update();
    this.controls.enableDamping = true;
  }

  private releaseRoomOrbit() {
    this.setOrbitPlaying(false);
    this.clearRoomOrbitInertia();
    this.roomOrbit = undefined;
    this.controls.object = this.camera;
    this.controls.minPolarAngle = 0;
    this.controls.minDistance = 6;
    this.controls.maxDistance = 140;
    this.controls.maxPolarAngle = Math.PI * 0.495;
    this.controls.rotateSpeed = this.isMobileLike ? 0.78 : 0.92;
    this.controls.zoomSpeed = 0.95;
    this.camera.near = 0.12;
    this.camera.updateProjectionMatrix();
    this.setFocalLength(this.focalMm);
  }

  public resumeRoomWalk() {
    if (!this.roomOrbit) return;
    this.takeWalkControl();
    this.emitTelemetry(true);
    this.requestRender();
  }

  private takeWalkControl() {
    if (this.roomOrbit) {
      const {room} = this.roomOrbit;
      const eye = this.camera.position;
      const place = standingPlace(room,eye.x,eye.z,this.floorPlate.getActiveColliders(),
        (x,z) => findRoomAtFt(this.activeFloor,x/FT,z/FT).room === room);
      if (place) eye.set(place.x,getFloorBaseY(this.activeFloor)+EYE_HEIGHT,place.z);
      this.releaseRoomOrbit();
      this.controls.enabled = false;
      this.callbacks.onResumeWalk?.();
      this.isTransitioning = true;
    }
    if (this.isTransitioning) {
      _walkEuler.setFromQuaternion(this.camera.quaternion, 'YXZ');
      this.walkPitch = _walkEuler.x;
      this.walkYaw = _walkEuler.y;
    }
    this.isTransitioning = false;
  }

  private applyWalkOrientation() {
    _walkEuler.set(this.walkPitch, this.walkYaw, 0, 'YXZ');
    this.camera.quaternion.setFromEuler(_walkEuler);
  }

  private syncWalkAnglesFromLook(from: THREE.Vector3, to: THREE.Vector3) {
    _vLook.subVectors(to, from).normalize();
    this.walkYaw = Math.atan2(-_vLook.x, -_vLook.z);
    this.walkPitch = Math.asin(THREE.MathUtils.clamp(_vLook.y, -0.88, 0.88));
  }

  /** Mobile touch D-pad / thumb-stick walk input (-1..1 for forward & strafe) */
  public setVirtualMove(fwd: number, strafe: number) {
    this.virtualMoveFwd = fwd;
    this.virtualMoveStrafe = strafe;
    if ((fwd !== 0 || strafe !== 0) && this.mode === 'walkthrough') {
      this.takeWalkControl();
      this.requestRender();
    }
  }

  public setSunPreset(presetId: SunPresetId) {
    this.currentSunId = presetId;
    const p = SUN_PRESETS[presetId];
    this.sunLight.position.set(...p.sunPos);
    this.sunLight.color.setHex(p.sunColor);
    this.sunLight.intensity = p.sunIntensity;
    this.hemiLight.color.setHex(p.hemiSky);
    this.hemiLight.groundColor.setHex(p.hemiGround);
    this.hemiLight.intensity = p.hemiIntensity;
    this.fillLight.intensity = presetId === 'dusk' ? 0.27 : 0.72;
    this.renderer.toneMappingExposure = p.exposure;
    this.mats.setGlowLevels(p.interiorGlow, p.streetLampGlow);
    this.updateBackdrop();
    this.markShadowsDirty();
    this.requestRender();
  }

  public setFocalLength(mm: FocalLengthMm) {
    this.focalMm = mm;
    this.targetFov = mm === 24 && (this.mode === 'walkthrough' || this.mode === 'isometric')
      ? (this.roomOrbit && this.camera.aspect < 1 ? 65 : WIDE_FOV) : focalMmToVerticalFov(mm);
    if (this.orbitPlaying && this.mode === 'exterior') this.reframePlayingOrbit();
    this.requestRender();
  }

  public setShowMeasurements(enabled: boolean) {
    this.showMeasurements = enabled;
    if (!enabled) {
      this.lastMeasureTags = [];
      this.callbacks.onMeasureTags?.([]);
    } else {
      this.emitMeasureTags(true);
    }
    this.requestRender();
  }

  /** Synchronous hook called immediately after WebGL render for HD demo video recording */
  public setPostRenderHook(hook: ((canvas: HTMLCanvasElement) => void) | null) {
    this.postRenderHook = hook;
  }

  public getLastMeasureTags(): ProjectedMeasureTag[] {
    return this.lastMeasureTags;
  }

  public setCeilingVisible(visible: boolean | null) {
    if (this.ceilingOverride === visible) return;
    this.ceilingOverride = visible;
    this.syncVisualRig(true);
    this.requestRender();
  }

  /** High-angle near-orthographic Top-Down plan view over the active flat or floor */
  public setTopDownView(flatId?: number) {
    this.blendFromCurrentView();
    this.ceilingOverride = false;
    this.dollhouseFramed = false;
    if (flatId !== undefined && this.activeFloor >= 1) {
      this.isolatedFlatId = flatId;
      this.mode = 'isometric';
      this.controls.enabled = true;
      this.renderer.domElement.style.cursor = 'grab';
      this.setFocalLength(50);
      this.syncVisualRig();

      const center = this.floorPlate.getFlatCenterMeters(flatId);
      const flat = FLATS.find((f) => f.id === flatId);
      const span = flat ? Math.max((flat.x2 - flat.x1) * FT, (flat.z2 - flat.z1) * FT) : 11;
      const height = Math.max(19, span * 2.15);
      this.targetLook.set(center.x, 0.4, center.z);
      this.targetPos.set(center.x, height, center.z + 0.65);
      this.camera.position.copy(this.targetPos).y += 0.9;
      this.controls.target.copy(this.targetLook);
      this.controls.update();
    } else {
      this.mode = 'cutaway';
      this.controls.enabled = true;
      this.renderer.domElement.style.cursor = 'grab';
      this.setFocalLength(50);
      this.syncVisualRig();

      const baseY = getFloorBaseY(this.activeFloor);
      this.targetLook.set(0, baseY + 0.5, 0);
      this.targetPos.set(0, baseY + 54, 1.2);
    }
    this.isTransitioning = true;
    this.emitTelemetry(true);
    this.requestRender();
  }

  /** Human-Eye Room & Angle Presets: Entry View, Center Overview, Window/Balcony View, Corner-to-Corner Pan */
  public applyRoomAnglePreset(preset: RoomAnglePreset, flatId?: number, roomId?: string | null) {
    if (this.activeFloor === 0) this.activeFloor = 10;
    const targetFlatId = flatId ?? this.isolatedFlatId;
    const flat = FLATS.find((f) => f.id === targetFlatId) ?? FLATS[0];
    this.blendFromCurrentView();
    this.isolatedFlatId = flat.id;
    this.mode = 'walkthrough';
    this.syncVisualRig();
    this.controls.enabled = false;
    this.renderer.domElement.style.cursor = 'grab';
    this.setFocalLength(24);

    const living = flat.rooms.find((r) => r.kind === 'living') ?? flat.rooms[0];
    const activeRoom =
      (roomId ? flat.rooms.find((r) => r.id === roomId) : null) ?? living;

    const rCx = (activeRoom.x1 + activeRoom.x2) / 2;
    const rCz = (activeRoom.z1 + activeRoom.z2) / 2;
    const rW = Math.max(2, activeRoom.x2 - activeRoom.x1);
    const rD = Math.max(2, activeRoom.z2 - activeRoom.z1);

    let camX = rCx;
    let camZ = rCz;
    let lookX = rCx;
    let lookZ = rCz - 8;
    let lookYOffset = -0.1;

    if (preset === 'entry') {
      // Stand just inside the flat's main entrance door looking into the living heart
      const fCx = (living.x1 + living.x2) / 2;
      const fCz = (living.z1 + living.z2) / 2;
      const dx = fCx - flat.entryX;
      const dz = fCz - flat.entryZ;
      const len = Math.max(0.1, Math.hypot(dx, dz));
      camX = flat.entryX + (dx / len) * 2.2;
      camZ = flat.entryZ + (dz / len) * 2.2;
      lookX = fCx;
      lookZ = fCz;
      lookYOffset = -0.08;
    } else if (preset === 'center') {
      // Stand centered in the room looking smoothly toward the primary architectural feature wall
      camX = rCx;
      camZ = rCz + Math.min(1.6, rD * 0.2);
      lookX = rCx - Math.min(1.2, rW * 0.14);
      lookZ = activeRoom.z1 + 0.6;
      lookYOffset = -0.12;
    } else if (preset === 'balcony') {
      // Step onto the flat's primary balcony/terrace looking outward over the railing toward Karjat hills
      const balconies = flat.rooms.filter((r) => r.kind === 'balcony');
      const primaryBalc =
        balconies.length > 0
          ? balconies.reduce((best, curr) => {
              const bestA = (best.x2 - best.x1) * (best.z2 - best.z1);
              const currA = (curr.x2 - curr.x1) * (curr.z2 - curr.z1);
              return currA > bestA ? curr : best;
            }, balconies[0])
          : activeRoom;
      camX = (primaryBalc.x1 + primaryBalc.x2) / 2;
      camZ = (primaryBalc.z1 + primaryBalc.z2) / 2;
      const edge =
        primaryBalc.balconyEdge ??
        (camX < -20 ? 'W' : camX > 20 ? 'E' : camZ < 0 ? 'N' : 'S');
      if (edge === 'W') {
        lookX = camX - 24;
        lookZ = camZ - 3;
      } else if (edge === 'E') {
        lookX = camX + 24;
        lookZ = camZ - 3;
      } else if (edge === 'N') {
        lookX = camX + 3;
        lookZ = camZ - 24;
      } else {
        lookX = camX - 3;
        lookZ = camZ + 24;
      }
      lookYOffset = -0.04;
    } else {
      // Corner-to-Corner architectural interior diagonal pan across the active room
      const insetX = Math.min(2.0, rW * 0.22);
      const insetZ = Math.min(1.8, rD * 0.22);
      camX = activeRoom.x2 - insetX;
      camZ = activeRoom.z2 - insetZ;
      lookX = activeRoom.x1 + insetX;
      lookZ = activeRoom.z1 + insetZ;
      lookYOffset = -0.12;
    }

    const eyeY = getFloorBaseY(this.activeFloor) + BUILDING.eyeHeight;
    this.targetPos.set(camX * FT, eyeY, camZ * FT);
    this.targetLook.set(lookX * FT, eyeY + lookYOffset, lookZ * FT);
    this.landAtWalkPosition();
    this.emitTelemetry(true);
    this.requestRender();
  }

  /** Smoothly position camera along a choreographed demo spline while keeping live HUD/radar synced */
  public setDemoCameraPose(
    pos: [number, number, number],
    look: [number, number, number]
  ) {
    this.setOrbitPlaying(false);
    this.isTransitioning = false;
    this.camera.position.set(pos[0], pos[1], pos[2]);
    if (this.mode === 'walkthrough') {
      this.targetPos.set(pos[0], pos[1], pos[2]);
      this.targetLook.set(look[0], look[1], look[2]);
      this.syncWalkAnglesFromLook(this.camera.position, this.targetLook);
      this.applyWalkOrientation();
      this.emitWalkPose();
      this.emitTelemetry(false);
    } else {
      this.controls.target.set(look[0], look[1], look[2]);
      this.camera.lookAt(look[0], look[1], look[2]);
      this.controls.update();
    }
    this.requestRender();
  }

  private emitMeasureTags(force = false) {
    if (!this.showMeasurements || !this.callbacks.onMeasureTags) return;
    const now = performance.now();
    if (!force && now - this.lastMeasureEmit < 45) return;
    this.lastMeasureEmit = now;

    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    if (w < 10 || h < 10) return;

    this.camera.updateMatrixWorld();
    const out: ProjectedMeasureTag[] = [];

    const pushTag = (
      id: string,
      label: string,
      dimLabel: string,
      kind: string,
      wx: number,
      wy: number,
      wz: number,
      extra?: { flatId?: number; roomId?: string; xFt?: number; zFt?: number }
    ) => {
      _vProj.set(wx, wy, wz).project(this.camera);
      if (_vProj.z < -1 || _vProj.z > 1) return;
      const sx = (_vProj.x * 0.5 + 0.5) * w;
      const sy = (-_vProj.y * 0.5 + 0.5) * h;
      if (sx < 28 || sx > w - 28 || sy < 24 || sy > h - 102) return;
      out.push({
        id,
        label,
        dimLabel,
        kind,
        x: Math.round(sx),
        y: Math.round(sy),
        ...extra,
      });
    };

    if (this.mode === 'isometric') {
      const flat = FLATS.find((f) => f.id === this.isolatedFlatId);
      if (flat) {
        for (const r of flat.rooms) {
          const cx = ((r.x1 + r.x2) / 2) * FT;
          const cz = ((r.z1 + r.z2) / 2) * FT;
          pushTag(r.id, r.label, r.dimLabel, r.kind, cx, 0.35, cz, {
            flatId: flat.id,
            roomId: r.id,
          });
        }
      }
    } else if (this.mode === 'walkthrough') {
      const baseY = getFloorBaseY(this.activeFloor);
      if (this.activeFloor === 0) {
        for (const r of GROUND_ROOMS) {
          const cx = (r.x1 + r.x2) / 2;
          const cz = (r.z1 + r.z2) / 2;
          pushTag(r.id, r.label, r.dimLabel, r.kind, cx * FT, baseY + 1.3, cz * FT, {
            xFt: cx,
            zFt: cz,
          });
        }
      } else {
        const flat = FLATS.find((f) => f.id === this.isolatedFlatId);
        if (flat) {
          for (const r of flat.rooms) {
            const cx = ((r.x1 + r.x2) / 2) * FT;
            const cz = ((r.z1 + r.z2) / 2) * FT;
            pushTag(r.id, r.label, r.dimLabel, r.kind, cx, baseY + 1.15, cz, {
              flatId: flat.id,
              roomId: r.id,
            });
          }
        }
      }
    } else if (this.mode === 'cutaway') {
      const baseY = getFloorBaseY(this.activeFloor);
      if (this.activeFloor === 0) {
        for (const r of GROUND_ROOMS) {
          if (r.kind === 'shaft') continue;
          const cx = (r.x1 + r.x2) / 2;
          const cz = (r.z1 + r.z2) / 2;
          pushTag(r.id, r.label, r.dimLabel, r.kind, cx * FT, baseY + 0.7, cz * FT, {
            xFt: cx,
            zFt: cz,
          });
        }
      } else {
        const visibleFlats =
          this.activeFloor === 1 ? FLATS.filter((f) => f.availableOnFirstFloor) : FLATS;
        for (const flat of visibleFlats) {
          const cx = ((flat.x1 + flat.x2) / 2) * FT;
          const cz = ((flat.z1 + flat.z2) / 2) * FT;
          const unitNo = getFlatUnitLabel(this.activeFloor, flat.id);
          pushTag(
            `flat-${flat.id}`,
            `Flat ${unitNo} · ${flat.bhk}`,
            `${flat.areaSqFt} sq. ft.`,
            'living',
            cx,
            baseY + 0.9,
            cz,
            { flatId: flat.id }
          );
        }
        if (this.activeFloor === 1) {
          for (const o of FIRST_FLOOR_OFFICES) {
            if (o.kind === 'passage') continue;
            const cx = (o.x1 + o.x2) / 2;
            const cz = (o.z1 + o.z2) / 2;
            pushTag(o.id, o.label, o.dimLabel, o.kind, cx * FT, baseY + 0.7, cz * FT, {
              xFt: cx,
              zFt: cz,
            });
          }
        } else {
          const pass = TYPICAL_CORE_RECTS.find((c) => c.id === 'passage-upper');
          if (pass) {
            pushTag(
              pass.id,
              "5'0\" Passage",
              pass.dimLabel,
              'passage',
              ((pass.x1 + pass.x2) / 2) * FT,
              baseY + 0.7,
              ((pass.z1 + pass.z2) / 2) * FT
            );
          }
        }
      }
    } else {
      // Exterior overall building specifications
      pushTag('ext-footprint', 'Building Footprint', "96'0\" × 84'0\"", 'living', 0, 1.8, 13.5);
      pushTag('ext-ground', 'Ground Retail Podium', "13'9\" Clear · 6 Shops", 'shop', -8, 2.2, 13.0);
      pushTag('ext-first', '1st Fl Commercial + Res', '10 Offices + 6 Flats', 'office', 8, 5.8, 13.0);
      pushTag('ext-typ', 'Typical Floors (2nd–12th)', '9 Flats/Floor · 99 Units', 'living', 0, 23.5, 13.2);
      pushTag('ext-crown', 'Neoclassical Crown', '~147 ft Total Height', 'balcony', 0, 42.2, 0);
    }

    this.lastMeasureTags = out;
    this.callbacks.onMeasureTags?.(out);
  }

  public openFloorCutaway(floorNum: number) {
    this.activeFloor = Math.max(BUILDING.minFloor, Math.min(BUILDING.maxFloor, floorNum));
    this.mode = 'cutaway';
    this.hoveredFloorNum = null;
    this.exterior.setHoveredFloor(null);
    this.controls.enabled = true;
    this.renderer.domElement.style.cursor = 'grab';
    this.setFocalLength(35);
    this.syncVisualRig();

    const baseY = getFloorBaseY(this.activeFloor);
    this.targetPos.set(0, baseY + 31, 25);
    this.targetLook.set(0, baseY + 1.0, 0);
    this.isTransitioning = true;
    this.emitTelemetry(true);
    this.requestRender();
  }

  public setActiveFloor(floorNum: number) {
    if (this.roomOrbit) this.takeWalkControl();
    const prevY = getFloorBaseY(this.activeFloor);
    this.activeFloor = Math.max(BUILDING.minFloor, Math.min(BUILDING.maxFloor, floorNum));
    const nextY = getFloorBaseY(this.activeFloor);
    const dy = nextY - prevY;

    this.syncVisualRig();

    if (this.mode === 'walkthrough' || this.mode === 'cutaway') {
      this.camera.position.y += dy;
      this.targetPos.y += dy;
      this.controls.target.y += dy;
      this.targetLook.y += dy;
    }
    this.emitTelemetry(true);
    this.requestRender();
  }

  public inspectFlatIsometric(flatId: number, floorNum?: number) {
    if (floorNum !== undefined) {
      this.activeFloor = Math.max(1, Math.min(BUILDING.maxFloor, floorNum));
    } else if (this.activeFloor === 0) {
      this.activeFloor = 10;
    }
    this.blendFromCurrentView();
    this.isolatedFlatId = flatId;
    this.mode = 'isometric';
    this.controls.enabled = true;
    this.renderer.domElement.style.cursor = 'grab';
    this.setFocalLength(24);
    this.syncVisualRig();
    this.frameDollhouse();
    this.emitTelemetry(true);
    this.requestRender();
  }

  private frameDollhouse() {
    const flat = FLATS.find(f => f.id === this.isolatedFlatId)!;
    const {eye,center,distance} = fitDollhouse(flat,this.camera.aspect,this.targetFov);
    this.dollhouseFramed = true;
    this.targetPos.copy(eye);
    this.targetLook.copy(center);
    this.controls.target.copy(center);
    const radius = Math.hypot((flat.x2-flat.x1)*FT/2,(flat.z2-flat.z1)*FT/2,2.0);
    this.controls.minDistance = radius + 0.40;
    this.controls.maxDistance = Math.max(distance*1.85,radius+2);
    this.controls.maxPolarAngle = Math.PI * 0.39;
    this.camera.position.copy(eye).sub(center).multiplyScalar(1.08).add(center);
    this.camera.fov = this.targetFov;
    this.camera.updateProjectionMatrix();
    this.controls.update();
    this.isTransitioning = true;
  }

  /** A compositor fade avoids a synchronous WebGL readback when changing rooms. */
  private blendFromCurrentView() {
    if (!this.readyFired || this.cinema || this.postRenderHook || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    this.viewBlend?.remove();
    const veil = document.createElement('div');
    veil.className = 'view-dissolve';
    veil.setAttribute('aria-hidden', 'true');
    this.container.appendChild(veil);
    this.viewBlend = veil;
    const fade = veil.animate([{opacity: 0.68}, {opacity: 0}], { duration: 240, easing: 'ease-out' });
    fade.onfinish = () => {
      veil.remove();
      if (this.viewBlend === veil) this.viewBlend = null;
    };
  }

  public setMode(nextMode: ViewMode) {
    if (this.mode === nextMode) return;
    this.mode = nextMode;

    if (nextMode === 'isometric') {
      this.inspectFlatIsometric(this.isolatedFlatId, this.activeFloor === 0 ? 10 : this.activeFloor);
      return;
    }

    this.syncVisualRig();

    if (nextMode === 'walkthrough') {
      this.controls.enabled = false;
      this.renderer.domElement.style.cursor = 'grab';
      const defaultWalk = CAMERA_PRESETS.find((p) => p.id === 'u1-living-pov')!;
      this.goToPreset(defaultWalk);
    } else if (nextMode === 'cutaway') {
      this.controls.enabled = true;
      this.renderer.domElement.style.cursor = 'default';
      const baseY = getFloorBaseY(this.activeFloor);
      this.targetPos.set(0, baseY + 32, 26);
      this.targetLook.set(0, baseY + 1.0, 0);
      this.isTransitioning = true;
      this.setFocalLength(35);
    } else {
      this.controls.enabled = true;
      this.renderer.domElement.style.cursor = 'default';
      this.goToPreset(CAMERA_PRESETS[0]);
    }
    this.requestRender();
  }

  public goToPreset(preset: CameraPreset) {
    if (preset.floorNum !== undefined) {
      this.activeFloor = preset.floorNum;
    }
    if (preset.flatId !== undefined) {
      this.isolatedFlatId = preset.flatId;
    }

    if (preset.mode === 'isometric') {
      this.inspectFlatIsometric(preset.flatId ?? 1, preset.floorNum ?? 10);
      return;
    }

    if (preset.mode === 'walkthrough' && preset.flatId && preset.roomId) {
      this.enterRoomInFlat(preset.flatId, preset.roomId);
      return;
    }
    if (preset.mode === 'walkthrough') this.blendFromCurrentView();
    this.mode = preset.mode;
    this.syncVisualRig();
    this.controls.enabled = this.mode !== 'walkthrough';
    this.renderer.domElement.style.cursor = this.mode === 'walkthrough' ? 'grab' : 'default';

    if (preset.focalMm) {
      this.setFocalLength(preset.focalMm);
    }

    if (preset.mode === 'walkthrough') {
      const eyeY = getFloorBaseY(this.activeFloor) + BUILDING.eyeHeight;
      this.targetPos.set(preset.pos[0] * FT, eyeY + preset.pos[1], preset.pos[2] * FT);
      this.targetLook.set(preset.lookAt[0] * FT, eyeY + preset.lookAt[1], preset.lookAt[2] * FT);
      this.landAtWalkPosition();
    } else if (preset.mode === 'cutaway') {
      const baseY = getFloorBaseY(this.activeFloor);
      this.targetPos.set(preset.pos[0], baseY + preset.pos[1], preset.pos[2]);
      this.targetLook.set(preset.lookAt[0], baseY + preset.lookAt[1], preset.lookAt[2]);
      this.isTransitioning = true;
    } else {
      this.targetPos.set(...preset.pos);
      this.targetLook.set(...preset.lookAt);
      if (preset.id === 'ext-hero') this.fitHeroShot();
      this.isTransitioning = true;
    }
    this.emitTelemetry(true);
    this.requestRender();
  }

  public teleportToFloorPoint(xFt: number, zFt: number, lookXFt?: number, lookZFt?: number) {
    this.blendFromCurrentView();
    this.mode = 'walkthrough';
    this.syncVisualRig();
    this.controls.enabled = false;
    this.renderer.domElement.style.cursor = 'grab';
    this.setFocalLength(24);

    const eyeY = getFloorBaseY(this.activeFloor) + BUILDING.eyeHeight;
    this.targetPos.set(xFt * FT, eyeY, zFt * FT);
    if (lookXFt !== undefined && lookZFt !== undefined) {
      this.targetLook.set(lookXFt * FT, eyeY - 0.05, lookZFt * FT);
    } else {
      const lx = xFt < -18 ? xFt - 12 : xFt > 18 ? xFt + 12 : xFt;
      const lz = zFt < 0 ? zFt - 12 : zFt + 12;
      this.targetLook.set(lx * FT, eyeY - 0.05, lz * FT);
    }
    this.landAtWalkPosition();
    this.emitTelemetry(true);
    this.requestRender();
  }

  public jumpToFlat(flatId: number) {
    if (this.activeFloor === 0) this.activeFloor = 10;
    this.isolatedFlatId = flatId;
    const preset = CAMERA_PRESETS.find((p) => p.mode === 'walkthrough' && p.flatId === flatId);
    if (preset) {
      this.goToPreset({ ...preset, floorNum: this.activeFloor });
      return;
    }
    const flat = FLATS.find((f) => f.id === flatId);
    if (!flat) return;
    const living = flat.rooms.find((r) => r.kind === 'living') ?? flat.rooms[0];
    this.enterRoomInFlat(flatId, living.id);
  }

  public enterRoomInFlat(flatId: number, roomId: string) {
    if (this.activeFloor === 0) this.activeFloor = 10;
    const flat = FLATS.find((f) => f.id === flatId);
    if (!flat) return;
    const room = flat.rooms.find((r) => r.id === roomId) ?? flat.rooms[0];
    if (!room) return;

    this.blendFromCurrentView();
    this.isolatedFlatId = flatId;
    this.mode = 'walkthrough';
    this.syncVisualRig();
    this.controls.enabled = false;
    this.renderer.domElement.style.cursor = 'grab';
    this.setFocalLength(24);

    const wFt = Math.max(2, room.x2 - room.x1);
    const dFt = Math.max(2, room.z2 - room.z1);
    const cx = (room.x1 + room.x2) / 2;
    const cz = (room.z1 + room.z2) / 2;

    let camX = cx;
    let camZ = cz;
    let lookX = cx;
    let lookZ = cz - 6;
    let lookYOffset = -0.1;

    if (room.kind === 'living') {
      if (flatId === 1) {
        // South-east corner by the kitchen opening, looking diagonally down the
        // 5.4 m axis to the TV wall and balcony slider.
        camX = cx + 2.35 / FT;
        camZ = cz + 0.68 / FT;
        lookX = cx - 1.6 / FT;
        lookZ = cz - 0.25 / FT;
      } else {
        const { eye, target } = loungeView(flat, room);
        camX = eye.x;
        camZ = eye.z;
        lookX = target.x;
        lookZ = target.z;
      }
      lookYOffset = -0.60;
    } else if (room.kind === 'kitchen') {
      // Stand near open SW walkway looking NE across granite platform, LED backsplash, hob, chimney & pantry
      camX = room.x1 + Math.min(2.2, wFt * 0.24);
      camZ = room.z2 - Math.min(1.8, dFt * 0.24);
      lookX = room.x2 - Math.min(2.2, wFt * 0.25);
      lookZ = room.z1 + Math.min(1.8, dFt * 0.24);
      lookYOffset = -0.50;
    } else if (room.kind === 'bedroom' || room.kind === 'master') {
      // Stand in open SE doorway corner looking NW across fluted-oak headboard, lamps, plush bed & terrace doors
      const insetX = flatId === 1 && room.kind === 'master' ? 2.6 : Math.min(2.2, wFt * 0.22);
      const insetZ = flatId === 1 && room.kind === 'master' ? 2.2 : Math.min(1.8, dFt * 0.22);
      camX = room.x2 - insetX;
      camZ = room.z2 - insetZ;
      lookX = room.x1 + wFt * 0.36;
      lookZ = room.z1 + dFt * 0.28;
      lookYOffset = -0.50;
    } else if (room.kind === 'bathroom') {
      // Stand just inside SW entrance looking North toward frameless glass shower, backlit mirror & oak vanity
      camX = room.x1 + Math.min(1.4, wFt * 0.35);
      camZ = room.z2 - Math.min(1.6, dFt * 0.22);
      lookX = cx;
      lookZ = room.z1 + 0.8;
      lookYOffset = -0.12;
    } else if (room.kind === 'balcony') {
      // Stand on balcony looking outward toward Karjat palm landscape & Sahyadri horizon
      camX = cx;
      camZ = cz;
      const edge = room.balconyEdge ?? (cx < -20 ? 'W' : cx > 20 ? 'E' : cz < 0 ? 'N' : 'S');
      if (edge === 'W') {
        lookX = cx - 22;
        lookZ = cz - 4;
      } else if (edge === 'E') {
        lookX = cx + 22;
        lookZ = cz - 4;
      } else if (edge === 'N') {
        lookX = cx + 4;
        lookZ = cz - 22;
      } else {
        lookX = cx - 4;
        lookZ = cz + 22;
      }
      lookYOffset = -0.04;
    } else {
      // Passage / foyer looking into the heart of the flat
      camX = cx;
      camZ = cz;
      lookX = (flat.x1 + flat.x2) / 2;
      lookZ = (flat.z1 + flat.z2) / 2;
    }

    const wide = room.kind === 'master' || room.kind === 'bedroom' || room.kind === 'living';
    const eyeY = getFloorBaseY(this.activeFloor) + (wide ? EYE_HEIGHT : BUILDING.eyeHeight);
    if (wide) {
      if (room.kind !== 'living') {
        const layout = bedroomLayout(room,flat);
        const target = bedroomFocus(layout);
        lookX = target.x/FT;
        lookZ = target.z/FT;
      }
      const eye = wideCorner(room,{x:lookX*FT,z:lookZ*FT},{x:camX*FT,z:camZ*FT},
        this.floorPlate.getActiveColliders(),this.floorPlate.getCameraBounds(flatId),
        (x,z) => findRoomAtFt(this.activeFloor,x/FT,z/FT).room === room);
      if (eye) {
        camX = eye.x / FT;
        camZ = eye.z / FT;
        const farX = camX < cx ? room.x2 - 1 : room.x1 + 1;
        const farZ = camZ < cz ? room.z2 - 1 : room.z1 + 1;
        lookX = THREE.MathUtils.lerp(lookX, farX, 0.4);
        lookZ = THREE.MathUtils.lerp(lookZ, farZ, 0.4);
      }
    }
    this.targetPos.set(camX * FT, eyeY, camZ * FT);
    this.targetLook.set(lookX * FT, eyeY + (wide ? -0.36 : lookYOffset), lookZ * FT);
    this.landAtWalkPosition(room);
    this.emitTelemetry(true);
    this.requestRender();
  }

  private landAtWalkPosition(requested?: RoomRect) {
    const boxes = this.floorPlate.getActiveColliders();
    const target = this.targetPos;
    const hit = findRoomAtFt(this.activeFloor,target.x/FT,target.z/FT);
    const room = requested ?? hit.room;
    const wideWalk = room?.kind === 'living' || room?.kind === 'master' || room?.kind === 'bedroom';
    if (wideWalk) target.y = getFloorBaseY(this.activeFloor) + EYE_HEIGHT;
    if (!canStand(target.x,target.z,boxes)) {
      const search = room ?? {x1:target.x/FT-5,x2:target.x/FT+5,z1:target.z/FT-5,z2:target.z/FT+5};
      const free = standingPlace(search,target.x,target.z,boxes,
        (x,z) => !room || findRoomAtFt(this.activeFloor,x/FT,z/FT).room === room);
      if (free) {target.x = free.x;target.z = free.z;}
      else { this.isTransitioning = false; return; }
    }
    this.syncWalkAnglesFromLook(target,this.targetLook);
    this.walkEndRotation.setFromEuler(_walkEuler.set(this.walkPitch,this.walkYaw,0,'YXZ'));
    const eye = this.camera.position;
    const local = Math.abs(eye.y-target.y)<0.25 && eye.distanceTo(target)<5 &&
      canStand(eye.x,eye.z,boxes) && clearSegment(eye.x,eye.z,target.x,target.z,boxes);
    if (!local) {
      eye.copy(target);
      const direction = _vLook.subVectors(this.targetLook,target).setY(0).normalize();
      const x = target.x + direction.x*0.26, z = target.z + direction.z*0.26;
      if (clearSegment(target.x,target.z,x,z,boxes)) {eye.x=x;eye.z=z;}
      this.camera.quaternion.copy(this.walkEndRotation);
    }
    this.camera.fov = this.targetFov;
    this.camera.updateProjectionMatrix();
    this.isTransitioning = true;
  }

  private emitWalkPose() {
    if (this.mode !== 'walkthrough' || !this.callbacks.onWalkPose) return;
    this.callbacks.onWalkPose(
      this.camera.position.x / FT,
      this.camera.position.z / FT,
      this.walkYaw
    );
  }

  private emitTelemetry(force = false) {
    if (force) {
      this.emitWalkPose();
    }
    const now = performance.now();
    if (!force && now - this.lastTelemetryTime < 100) return;
    this.lastTelemetryTime = now;

    if (this.mode === 'isometric') {
      const flat = FLATS.find((f) => f.id === this.isolatedFlatId);
      this.callbacks.onTelemetry?.({
        xFt: 0,
        zFt: 0,
        yawRad: 0,
        flatId: this.isolatedFlatId,
        roomId: null,
        roomLabel: flat ? `${flat.bhk} Isometric` : 'Isometric Cutaway',
        dimLabel: flat ? `${flat.areaSqFt} sq. ft.` : '',
      });
      return;
    }

    const xFt = this.camera.position.x / FT;
    const zFt = this.camera.position.z / FT;
    const hit = findRoomAtFt(this.activeFloor, xFt, zFt);
    this.callbacks.onTelemetry?.({
      xFt,
      zFt,
      yawRad: this.walkYaw,
      flatId: hit.flat?.id ?? null,
      roomId: hit.room?.id ?? null,
      roomLabel:
        hit.room?.label ??
        (this.mode === 'exterior' ? 'Ground + 12 Elevation' : 'Floor Plate Cutaway'),
      dimLabel: hit.room?.dimLabel ?? '',
    });
  }

  private updateFrame(dt: number): boolean {
    let keepAnimating = false;

    if (Math.abs(this.camera.fov - this.targetFov) > 0.04) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, this.targetFov, 7, dt);
      this.camera.updateProjectionMatrix();
      keepAnimating = true;
    }

    if (this.isTransitioning) {
      const k = 6.2;
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, this.targetPos.x, k, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, this.targetPos.y, k, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, this.targetPos.z, k, dt);

      if (this.mode === 'walkthrough') {
        this.camera.quaternion.slerp(this.walkEndRotation, 1-Math.exp(-8*dt));
      } else {
        this.controls.target.x = THREE.MathUtils.damp(this.controls.target.x, this.targetLook.x, k, dt);
        this.controls.target.y = THREE.MathUtils.damp(this.controls.target.y, this.targetLook.y, k, dt);
        this.controls.target.z = THREE.MathUtils.damp(this.controls.target.z, this.targetLook.z, k, dt);
        this.controls.update();
      }

      const posDist = this.camera.position.distanceTo(this.targetPos);
      const lookDist = this.mode === 'walkthrough' ? this.camera.quaternion.angleTo(this.walkEndRotation) : this.controls.target.distanceTo(this.targetLook);
      if (posDist < 0.05 && lookDist < 0.05) {
        this.camera.position.copy(this.targetPos);
        if (this.mode === 'walkthrough') this.applyWalkOrientation();
        if (this.mode !== 'walkthrough') {
          this.controls.target.copy(this.targetLook);
          this.controls.update();
        }
        this.isTransitioning = false;
      } else {
        keepAnimating = true;
      }
      this.emitWalkPose();
      this.emitTelemetry();
    }

    if (
      this.mode === 'walkthrough' &&
      (this.keys.size > 0 || this.virtualMoveFwd !== 0 || this.virtualMoveStrafe !== 0)
    ) {
      const keyFwd =
        (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) -
        (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0);
      const keyStrafe =
        (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0) -
        (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0);
      const fwd = THREE.MathUtils.clamp(keyFwd + this.virtualMoveFwd, -1, 1);
      const strafe = THREE.MathUtils.clamp(keyStrafe + this.virtualMoveStrafe, -1, 1);

      if (fwd !== 0 || strafe !== 0) {
        const speed = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') ? 5.6 : 3.2;
        _vFwd.set(-Math.sin(this.walkYaw), 0, -Math.cos(this.walkYaw));
        _vRight.set(Math.cos(this.walkYaw), 0, -Math.sin(this.walkYaw));
        _vMove.set(0, 0, 0).addScaledVector(_vFwd, fwd).addScaledVector(_vRight, strafe);
        if (_vMove.lengthSq() > 0) {
          _vMove.normalize().multiplyScalar(speed * dt);
          const [rx, rz] = slideWalk(
            this.camera.position.x,this.camera.position.z,
            this.camera.position.x + _vMove.x,
            this.camera.position.z + _vMove.z,
            this.floorPlate.getActiveColliders()
          );
          this.camera.position.x = rx;
          this.camera.position.z = rz;
          const room = findRoomAtFt(this.activeFloor,rx/FT,rz/FT).room;
          const wideWalk = room?.kind === 'living' || room?.kind === 'master' || room?.kind === 'bedroom';
          const eyeY = getFloorBaseY(this.activeFloor) + (wideWalk ? EYE_HEIGHT : BUILDING.eyeHeight);
          this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y,eyeY,8,dt);
          this.emitWalkPose();
          this.emitTelemetry();
        }
        keepAnimating = true;
      }
    }

    this.controls.autoRotate = this.orbitPlaying && !this.isTransitioning;
    if (this.roomOrbit) {
      if (this.controls.update(dt)) keepAnimating = true;
      if (this.roomOrbit.update(this.camera, dt)) keepAnimating = true;
      _walkEuler.setFromQuaternion(this.camera.quaternion, 'YXZ');
      this.walkYaw = _walkEuler.y;
      this.walkPitch = _walkEuler.x;
      this.emitWalkPose();
      this.emitTelemetry();
    } else if (this.mode !== 'walkthrough' && this.controls.enableDamping) {
      const changed = this.controls.update(dt);
      if (changed) keepAnimating = true;
    }

    return keepAnimating || this.orbitPlaying;
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync !== 'function') {
      cb();
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        cb();
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  public requestRender() {
    if (this.disposed || this.cinema || document.hidden) return;
    if (this.renderBusy) {
      this.renderDirty = true;
      return;
    }
    this.renderBusy = true;
    this.frameId = requestAnimationFrame(() => {
      if (this.disposed || this.cinema) { this.renderBusy = false; return; }
      this.renderDirty = false;
      const now = performance.now();
      const rawDeltaMs = now - this.lastFrameTime;
      const dt = Math.min(0.05, Math.max(0.001, rawDeltaMs / 1000));
      this.lastFrameTime = now;

      const more = this.updateFrame(dt);
      const active = more || this.renderDirty || this.isDraggingLook;
      if (this.mode === 'isometric' && this.floorPlate.updateDollhouse(this.camera.position, this.controls.target)) this.markShadowsDirty();
      this.updateWalkLighting();
      this.renderer.render(this.scene, this.camera);
      if (!active && this.mode === 'walkthrough' && this.walkInterior?.root.visible) {
        this.walkInterior.finishStill(this.camera);
      }
      if (this.postRenderHook) {
        this.postRenderHook(this.renderer.domElement);
      }
      if (this.showMeasurements) {
        this.emitMeasureTags(!more);
      }
      this.renderedFrames += 1;
      if (!this.readyFired && this.renderedFrames >= 1) {
        this.readyFired = true;
        this.callbacks.onReady?.();
        // Load the shared room lights and environment while the first view is
        // idle. Direct apartment links already start this import on navigation.
        if (!this.walkInterior && !this.loadingWalkInterior) {
          if (typeof window.requestIdleCallback === 'function') {
            this.interiorWarmup = window.requestIdleCallback(() => this.loadWalkInterior(), {timeout: 1200});
          } else {
            this.interiorWarmup = window.setTimeout(() => this.loadWalkInterior(), 350);
          }
        }
      }

      const done = () => {
        this.renderBusy = false;
        if (!this.disposed && (this.renderDirty || more)) {
          this.requestRender();
        }
      };
      if (this.isSoftwareGl) {
        this.afterDraw(done);
      } else {
        done();
      }
    });
  }

  public dispose() {
    this.disposed = true;
    this.closeCinema();
    if (typeof window.cancelIdleCallback === 'function') window.cancelIdleCallback(this.interiorWarmup);
    else window.clearTimeout(this.interiorWarmup);
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    this.resizeObserver?.disconnect();
    window.removeEventListener('resize', this.onResize);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onPointerUp);

    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.onPointerDown);
    dom.removeEventListener('webglcontextlost', this.onContextLost);
    dom.removeEventListener('webglcontextrestored', this.onContextRestored);

    this.controls.dispose();
    this.viewBlend?.remove();
    this.walkInterior?.dispose();
    this.exterior.dispose();
    this.floorPlate.dispose();
    this.site.dispose();
    this.mats.dispose();
    this.skies.forEach(texture => texture.dispose());
    this.studioMap.dispose();
    this.renderer.dispose();
    if (dom.parentElement) dom.parentElement.removeChild(dom);
  }
}
