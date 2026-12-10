import {
  BUILDING,
  findRoomAtFt,
  FLATS,
  FT,
  getFloorBaseY,
  getFlatUnitLabel,
  SunPresetId,
  ViewMode,
} from '../data/buildingSpec';
import { loungeView } from './interiors/apartmentLounge';
import { FocalLengthMm, GajvakraScene } from './GajvakraScene';

export interface DemoChapter {
  id: string;
  index: number;
  title: string;
  subtitle: string;
  startSec: number;
  endSec: number;
  mode: ViewMode;
  floorNum: number;
  flatId: number;
  sunPreset: SunPresetId;
  focalMm: FocalLengthMm;
  showMeasurements: boolean;
  /** Returns world-space [pos, lookAt] in meters at normalized chapter progress t in [0, 1] */
  evalCamera: (t: number) => { pos: [number, number, number]; look: [number, number, number] };
}

export interface DemoProgressState {
  running: boolean;
  paused: boolean;
  recording: boolean;
  elapsedSec: number;
  totalSec: number;
  chapterIndex: number;
  chapterCount: number;
  chapterTitle: string;
  chapterSubtitle: string;
}

export interface RecordedDemoResult {
  blob: Blob;
  url: string;
  filename: string;
  mimeType: string;
  durationSec: number;
}

export interface DemoDirectorCallbacks {
  onChapterEnter: (ch: DemoChapter) => void;
  onProgress: (state: DemoProgressState) => void;
  onFinished: (video: RecordedDemoResult | null, reason: 'completed' | 'stopped' | 'unsupported') => void;
}

function smoothstep(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerp3(
  a: [number, number, number],
  b: [number, number, number],
  t: number
): [number, number, number] {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}

const FLOOR10_BASE_Y = getFloorBaseY(10);
const FLOOR1_BASE_Y = getFloorBaseY(1);
const UNIT1_CENTER_X = -30.25 * FT;
const UNIT1_CENTER_Z = 1.75 * FT;
const suite = FLATS.find(flat => flat.id === 8)!;
const suiteView = loungeView(suite, suite.rooms.find(room => room.kind === 'living')!);

function walkShot(floor: number, eye: [number,number,number], end: [number,number,number],
  target: [number,number,number], t: number): ReturnType<DemoChapter['evalCamera']> {
  const eyeY = getFloorBaseY(floor) + BUILDING.eyeHeight;
  const [x,y,z] = lerp3(eye,end,smoothstep(t));
  return {pos: [x * FT, eyeY + y, z * FT],
    look: [target[0] * FT, eyeY + target[1], target[2] * FT]};
}

export const DEMO_CHAPTERS: DemoChapter[] = [
  {
    id: 'hero-orbit',
    index: 1,
    title: 'Gajvakra Heights, Karjat',
    subtitle: 'Ground + 12 · Neoclassical Tower · RERA A51700004111',
    startSec: 0,
    endSec: 5.5,
    mode: 'exterior',
    floorNum: 10,
    flatId: 1,
    sunPreset: 'golden',
    focalMm: 35,
    showMeasurements: false,
    evalCamera: (t) => {
      const e = smoothstep(t);
      const angle = lerp(-0.58, -0.26, e);
      const radius = lerp(104, 93, e);
      const y = lerp(22, 31, e);
      return {
        pos: [Math.sin(angle) * radius, y, Math.cos(angle) * radius],
        look: [0, lerp(20, 22, e), 0],
      };
    },
  },
  {
    id: 'podium-retail',
    index: 2,
    title: 'Ground Floor Retail & Grand Lobby',
    subtitle: "6 Street-Facing Shops · 25'11\" × 10'5\" Lobby · Doric Colonnade",
    startSec: 5.5,
    endSec: 9.5,
    mode: 'exterior',
    floorNum: 0,
    flatId: 1,
    sunPreset: 'golden',
    focalMm: 35,
    showMeasurements: false,
    evalCamera: (t) => {
      const e = smoothstep(t);
      return {
        pos: lerp3([-14, 5.2, 30], [18, 6.2, 26], e),
        look: lerp3([-4, 4.4, 10], [8, 4.0, 6], e),
      };
    },
  },
  {
    id: 'floor10-cutaway',
    index: 3,
    title: 'Interactive All-Floor Cutaway (G–12)',
    subtitle: "10th Floor Plate · Flats 1001–1009 around 5'0\" Passage & Dual Lifts",
    startSec: 9.5,
    endSec: 14.5,
    mode: 'cutaway',
    floorNum: 10,
    flatId: 1,
    sunPreset: 'golden',
    focalMm: 35,
    showMeasurements: false,
    evalCamera: (t) => {
      const e = smoothstep(t);
      const angle = lerp(-0.34, 0.38, e);
      const r = lerp(28, 25, e);
      return {
        pos: [Math.sin(angle) * r, FLOOR10_BASE_Y + lerp(32, 27, e), Math.cos(angle) * r],
        look: [0, FLOOR10_BASE_Y + 0.8, 0],
      };
    },
  },
  {
    id: 'floor1-mixed',
    index: 4,
    title: '1st Floor · Commercial Offices & Flats',
    subtitle: '10 Glass-Partitioned Offices + Rear Residential Wing (Flats 101–106)',
    startSec: 14.5,
    endSec: 18.0,
    mode: 'cutaway',
    floorNum: 1,
    flatId: 1,
    sunPreset: 'golden',
    focalMm: 35,
    showMeasurements: false,
    evalCamera: (t) => {
      const e = smoothstep(t);
      const angle = lerp(0.32, -0.26, e);
      const r = 27;
      return {
        pos: [Math.sin(angle) * r, FLOOR1_BASE_Y + 29, Math.cos(angle) * r],
        look: [0, FLOOR1_BASE_Y + 0.8, 1.5],
      };
    },
  },
  {
    id: 'flat-isometric-measures',
    index: 5,
    title: 'Flat 1001 · 2 BHK Isometric & Measurements',
    subtitle: '895 sq. ft. · Clickable Rooms, Modular Kitchen & Exact Brochure Dimensions',
    startSec: 18.0,
    endSec: 23.5,
    mode: 'isometric',
    floorNum: 10,
    flatId: 1,
    sunPreset: 'golden',
    focalMm: 50,
    showMeasurements: true,
    evalCamera: (t) => {
      const e = smoothstep(t);
      const angle = lerp(-0.22, 0.56, e);
      const r = lerp(14.8, 13.6, e);
      return {
        pos: [
          UNIT1_CENTER_X + Math.sin(angle) * r,
          lerp(13.6, 12.2, e),
          UNIT1_CENTER_Z + Math.cos(angle) * r,
        ],
        look: [UNIT1_CENTER_X, 0.9, UNIT1_CENTER_Z],
      };
    },
  },
  {
    id: 'walk-living',
    index: 6,
    title: 'Flat 1001 · Living & Dining',
    subtitle: 'A west-facing lounge opening onto the Karjat hills',
    startSec: 23.5, endSec: 28,
    mode: 'walkthrough', floorNum: 10, flatId: 1, sunPreset: 'golden', focalMm: 24, showMeasurements: false,
    evalCamera: t => walkShot(10, [-26.65,-0.08,-10.05], [-28.5,-0.17,-10.5], [-38.1,-0.61,-7.65], t),
  },
  {
    id: 'walk-kitchen',
    index: 7,
    title: 'Flat 1001 · Modular Kitchen',
    subtitle: 'Walnut joinery, granite worktops and warm task lighting',
    startSec: 28, endSec: 32,
    mode: 'walkthrough', floorNum: 10, flatId: 1, sunPreset: 'noon', focalMm: 24, showMeasurements: false,
    evalCamera: t => walkShot(10, [-24.2,-0.07,-5.8], [-22.5,-0.13,-5.8], [-17.2,-0.50,-11.4], t),
  },
  {
    id: 'walk-master',
    index: 8,
    title: 'Flat 1001 · Primary Suite',
    subtitle: 'Layered linen, a fluted oak headboard and terrace light',
    startSec: 32, endSec: 36.5,
    mode: 'walkthrough', floorNum: 10, flatId: 1, sunPreset: 'golden', focalMm: 24, showMeasurements: false,
    evalCamera: t => walkShot(10, [-32.9,-0.06,13.6], [-34.3,-0.12,13.9], [-40.6,-0.57,8.3], t),
  },
  {
    id: 'walk-grand-lounge',
    index: 9,
    title: 'Flat 908 · Three-Bedroom Residence',
    subtitle: 'Evening light in the lounge and dining room',
    startSec: 36.5, endSec: 41.5,
    mode: 'walkthrough', floorNum: 9, flatId: 8, sunPreset: 'dusk', focalMm: 24, showMeasurements: false,
    evalCamera: t => {
      const {eye, target} = suiteView;
      return walkShot(9, [eye.x,0,eye.z],
        [lerp(eye.x,target.x,0.09),-0.06,lerp(eye.z,target.z,0.09)], [target.x,-0.61,target.z],t);
    },
  },
  {
    id: 'dusk-finale',
    index: 10,
    title: 'Gajvakra Heights · Interactive 3D Experience',
    subtitle: 'Karjat at dusk',
    startSec: 41.5,
    endSec: 46,
    mode: 'exterior',
    floorNum: 10,
    flatId: 1,
    sunPreset: 'dusk',
    focalMm: 35,
    showMeasurements: false,
    evalCamera: (t) => {
      const e = smoothstep(t);
      const angle = lerp(-0.55, -0.22, e);
      const r = lerp(77, 102, e);
      return {
        pos: [Math.sin(angle) * r, lerp(36, 26, e), Math.cos(angle) * r],
        look: [0, lerp(34, 22, e), 0],
      };
    },
  },
];

export const DEMO_TOTAL_SEC = DEMO_CHAPTERS[DEMO_CHAPTERS.length - 1].endSec;

function pickBestMimeType(): { mimeType: string; ext: string } | null {
  if (typeof window === 'undefined' || typeof MediaRecorder === 'undefined') return null;
  const candidates: Array<{ mimeType: string; ext: string }> = [
    { mimeType: 'video/mp4;codecs=avc1.42E01E', ext: 'mp4' },
    { mimeType: 'video/mp4', ext: 'mp4' },
    { mimeType: 'video/webm;codecs=vp9', ext: 'webm' },
    { mimeType: 'video/webm;codecs=vp8', ext: 'webm' },
    { mimeType: 'video/webm', ext: 'webm' },
  ];
  for (const c of candidates) {
    try {
      if (MediaRecorder.isTypeSupported(c.mimeType)) return c;
    } catch {
      // continue
    }
  }
  return { mimeType: '', ext: 'webm' };
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export class DemoDirector {
  private scene: GajvakraScene;
  private callbacks: DemoDirectorCallbacks;

  private running = false;
  private paused = false;
  private recording = false;
  private rafId = 0;
  private lastTickMs = 0;
  private elapsedSec = 0;
  private activeChapterIdx = -1;
  private lastProgressEmitMs = 0;

  // Live 2D HD video compositing canvas + MediaRecorder
  private recordCanvas: HTMLCanvasElement | null = null;
  private recordCtx: CanvasRenderingContext2D | null = null;
  private recorder: MediaRecorder | null = null;
  private chunks: BlobPart[] = [];
  private recordMime = 'video/webm';
  private recordExt = 'webm';
  private trailPts: Array<[number, number]> = [];
  private livePose = { xFt: -38, zFt: -8, yawRad: 0 };

  constructor(scene: GajvakraScene, callbacks: DemoDirectorCallbacks) {
    this.scene = scene;
    this.callbacks = callbacks;
  }

  public start(withRecording = true): boolean {
    if (this.running) return false;
    this.running = true;
    this.paused = false;
    this.elapsedSec = 0;
    this.activeChapterIdx = -1;
    this.trailPts = [];
    this.chunks = [];

    if (withRecording) {
      this.initRecorder();
    }

    // Hook synchronous post-render compositing so recorded frames are 100% crisp without preserveDrawingBuffer
    this.scene.setPostRenderHook((webglCanvas) => {
      this.compositeFrame(webglCanvas);
    });

    this.lastTickMs = performance.now();
    this.tick(this.lastTickMs);
    return true;
  }

  private initRecorder() {
    const picked = pickBestMimeType();
    if (!picked) {
      this.recording = false;
      return;
    }
    const isMobile =
      window.matchMedia?.('(pointer: coarse)').matches || window.innerWidth < 760;
    const fullHD = !isMobile && window.innerWidth >= 1920 && window.innerHeight >= 1080;
    const width = fullHD ? 1920 : isMobile ? 960 : 1280;
    const height = width * 9 / 16;

    const c = document.createElement('canvas');
    c.width = width;
    c.height = height;
    const ctx = c.getContext('2d', { alpha: false });
    if (!ctx || typeof c.captureStream !== 'function') {
      this.recording = false;
      return;
    }

    this.recordCanvas = c;
    this.recordCtx = ctx;
    this.recordMime = picked.mimeType || 'video/webm';
    this.recordExt = picked.ext;

    try {
      const stream = c.captureStream(30);
      const opts: MediaRecorderOptions = { videoBitsPerSecond: fullHD ? 9_000_000 : isMobile ? 3_200_000 : 5_500_000 };
      if (picked.mimeType) opts.mimeType = picked.mimeType;
      const rec = new MediaRecorder(stream, opts);
      rec.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          this.chunks.push(ev.data);
        }
      };
      rec.start(250);
      this.recorder = rec;
      this.recording = true;
    } catch {
      this.recording = false;
      this.recorder = null;
    }
  }

  public togglePause(): boolean {
    if (!this.running) return false;
    this.paused = !this.paused;
    if (this.recorder) {
      try {
        if (this.paused && this.recorder.state === 'recording') this.recorder.pause();
        else if (!this.paused && this.recorder.state === 'paused') this.recorder.resume();
      } catch {
        // Ignore browsers without pause/resume support
      }
    }
    if (!this.paused) {
      this.lastTickMs = performance.now();
    }
    this.emitProgress(true);
    return this.paused;
  }

  public stop(saveVideo: boolean) {
    if (!this.running) return;
    this.finish(saveVideo ? 'stopped' : 'unsupported', saveVideo);
  }

  private tick = (nowMs: number) => {
    if (!this.running) return;

    const dt = Math.min(0.05, Math.max(0, (nowMs - this.lastTickMs) / 1000));
    this.lastTickMs = nowMs;

    if (!this.paused) {
      this.elapsedSec += dt;
      if (this.elapsedSec >= DEMO_TOTAL_SEC) {
        this.elapsedSec = DEMO_TOTAL_SEC;
        this.applyTime(this.elapsedSec);
        this.finish('completed', true);
        return;
      }
      this.applyTime(this.elapsedSec);
    }

    this.emitProgress(false);
    this.rafId = requestAnimationFrame(this.tick);
  };

  private applyTime(sec: number) {
    let idx = DEMO_CHAPTERS.findIndex((c) => sec >= c.startSec && sec < c.endSec);
    if (idx === -1) idx = DEMO_CHAPTERS.length - 1;
    const ch = DEMO_CHAPTERS[idx];

    if (idx !== this.activeChapterIdx) {
      this.activeChapterIdx = idx;
      if (ch.mode === 'walkthrough') {
        this.trailPts = [];
      }
      this.callbacks.onChapterEnter(ch);
      this.emitProgress(true);
    }

    const span = Math.max(0.001, ch.endSec - ch.startSec);
    const t = Math.max(0, Math.min(1, (sec - ch.startSec) / span));
    const { pos, look } = ch.evalCamera(t);

    if (ch.mode === 'walkthrough') {
      const dx = look[0] - pos[0];
      const dz = look[2] - pos[2];
      const xFt = pos[0] / FT;
      const zFt = pos[2] / FT;
      const yawRad = Math.atan2(-dx, -dz);
      this.livePose = { xFt, zFt, yawRad };
      const prev = this.trailPts[this.trailPts.length - 1];
      if (!prev || Math.hypot(xFt - prev[0], zFt - prev[1]) >= 0.8) {
        this.trailPts.push([xFt, zFt]);
        if (this.trailPts.length > 28) this.trailPts.shift();
      }
    }

    this.scene.setDemoCameraPose(pos, look);
  }

  private compositeFrame(webglCanvas: HTMLCanvasElement) {
    const ctx = this.recordCtx;
    const rc = this.recordCanvas;
    if (!ctx || !rc || !this.recording || this.paused) return;

    const outW = rc.width;
    const outH = rc.height;
    const srcW = webglCanvas.width;
    const srcH = webglCanvas.height;
    if (srcW < 2 || srcH < 2) return;

    // Aspect-preserving "cover" draw into 16:9 HD recording canvas
    const srcAspect = srcW / srcH;
    const outAspect = outW / outH;
    let sx = 0;
    let sy = 0;
    let sw = srcW;
    let sh = srcH;
    if (srcAspect > outAspect) {
      sw = srcH * outAspect;
      sx = (srcW - sw) / 2;
    } else {
      sh = srcW / outAspect;
      sy = (srcH - sh) / 2;
    }
    ctx.drawImage(webglCanvas, sx, sy, sw, sh, 0, 0, outW, outH);

    const ch = DEMO_CHAPTERS[Math.max(0, this.activeChapterIdx)];
    const scale = outW / 1280;

    // Draw live measurement callout badges directly into the HD video during Isometric Measurements chapter
    if (ch.showMeasurements) {
      const tags = this.scene.getLastMeasureTags();
      const clientW = webglCanvas.clientWidth || srcW;
      const clientH = webglCanvas.clientHeight || srcH;
      const sxRatio = srcW / clientW;
      const syRatio = srcH / clientH;

      ctx.save();
      for (const tag of tags) {
        const pxSrc = tag.x * sxRatio;
        const pySrc = tag.y * syRatio;
        const vx = ((pxSrc - sx) / sw) * outW;
        const vy = ((pySrc - sy) / sh) * outH;
        if (vx < 60 * scale || vx > outW - 60 * scale || vy < 48 * scale || vy > outH - 125 * scale) {
          continue;
        }
        ctx.font = `600 ${Math.round(11 * scale)}px "Google Sans", sans-serif`;
        const w1 = ctx.measureText(tag.label).width;
        ctx.font = `500 ${Math.round(12 * scale)}px "Google Sans Code", monospace`;
        const w2 = ctx.measureText(tag.dimLabel).width;
        const bw = Math.max(w1, w2) + 20 * scale;
        const bh = 36 * scale;
        const bx = vx - bw / 2;
        const by = vy - bh / 2;

        drawRoundedRect(ctx, bx, by, bw, bh, 7 * scale);
        ctx.fillStyle = 'rgba(20, 19, 18, 0.90)';
        ctx.fill();
        ctx.strokeStyle =
          tag.kind === 'balcony' ? 'rgba(139, 181, 166, 0.72)' : 'rgba(231, 188, 134, 0.52)';
        ctx.lineWidth = 1.2 * scale;
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = 'rgba(250, 249, 246, 0.90)';
        ctx.font = `600 ${Math.round(11 * scale)}px "Google Sans", sans-serif`;
        ctx.fillText(tag.label, vx, by + 12 * scale);

        ctx.fillStyle = '#E7BC86';
        ctx.font = `500 ${Math.round(12 * scale)}px "Google Sans Code", monospace`;
        ctx.fillText(tag.dimLabel, vx, by + 25.5 * scale);
      }
      ctx.restore();
    }

    // Draw PUBG-style live top-right navigation mini-map directly into video during Walkthrough chapters
    if (ch.mode === 'walkthrough') {
      this.drawVideoMinimap(ctx, outW, scale, ch);
    }

    // Subtle cinema lower scrim for 4.5:1+ caption readability
    const scrimH = 148 * scale;
    const grad = ctx.createLinearGradient(0, outH - scrimH, 0, outH);
    grad.addColorStop(0, 'rgba(14, 13, 12, 0)');
    grad.addColorStop(0.55, 'rgba(14, 13, 12, 0.56)');
    grad.addColorStop(1, 'rgba(14, 13, 12, 0.88)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, outH - scrimH, outW, scrimH);

    // Top-left subtle architectural brand lockup
    const padX = 34 * scale;
    const topY = 26 * scale;
    drawRoundedRect(ctx, padX, topY, 272 * scale, 34 * scale, 8 * scale);
    ctx.fillStyle = 'rgba(20, 19, 18, 0.78)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(212, 163, 106, 0.36)';
    ctx.lineWidth = 1 * scale;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#FAF9F6';
    ctx.font = `600 ${Math.round(14 * scale)}px Georgia, serif`;
    ctx.fillText('Gajvakra Heights', padX + 14 * scale, topY + 17 * scale);
    ctx.fillStyle = '#E7BC86';
    ctx.font = `500 ${Math.round(11 * scale)}px "Google Sans", sans-serif`;
    ctx.fillText('· Karjat · G+12', padX + 142 * scale, topY + 17.5 * scale);

    // Bottom-left broadcast lower-third chapter title & subtitle
    const baseY = outH - 42 * scale;
    ctx.fillStyle = '#E7BC86';
    ctx.font = `600 ${Math.round(12 * scale)}px "Google Sans Code", monospace`;
    ctx.fillText(
      `${String(ch.index).padStart(2, '0')} / ${DEMO_CHAPTERS.length}   ·   LIVE 3D WALKTHROUGH DEMO`,
      padX,
      baseY - 46 * scale
    );

    ctx.fillStyle = '#FAF9F6';
    ctx.font = `600 ${Math.round(28 * scale)}px Georgia, serif`;
    ctx.fillText(ch.title, padX, baseY - 18 * scale);

    ctx.fillStyle = 'rgba(230, 224, 214, 0.88)';
    ctx.font = `400 ${Math.round(14.5 * scale)}px "Google Sans", sans-serif`;
    ctx.fillText(ch.subtitle, padX, baseY + 12 * scale);

    // Crisp bottom progress bar
    const progress = Math.max(0, Math.min(1, this.elapsedSec / DEMO_TOTAL_SEC));
    ctx.fillStyle = 'rgba(250, 249, 246, 0.16)';
    ctx.fillRect(0, outH - 4 * scale, outW, 4 * scale);
    ctx.fillStyle = '#D4A36A';
    ctx.fillRect(0, outH - 4 * scale, outW * progress, 4 * scale);
  }

  private drawVideoMinimap(ctx: CanvasRenderingContext2D, outW: number, scale: number, ch: DemoChapter) {
    const flat = FLATS.find(f => f.id === ch.flatId)!;
    const boxW = 196 * scale;
    const headerH = 26 * scale;
    const footerH = 42 * scale;
    const mapSize = boxW;
    const totalH = headerH + mapSize + footerH;
    const x0 = outW - boxW - 26 * scale;
    const y0 = 24 * scale;

    ctx.save();
    drawRoundedRect(ctx, x0, y0, boxW, totalH, 10 * scale);
    ctx.fillStyle = 'rgba(20, 19, 18, 0.90)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(212, 163, 106, 0.45)';
    ctx.lineWidth = 1.2 * scale;
    ctx.stroke();

    // Header compass heading
    const svgDeg = -(this.livePose.yawRad * 180) / Math.PI;
    const deg = Math.round(((svgDeg % 360) + 360) % 360) % 360;
    const cardinals = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
    const card = cardinals[Math.round(deg / 45) % 8];

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#E7BC86';
    ctx.font = `600 ${Math.round(11 * scale)}px "Google Sans Code", monospace`;
    ctx.fillText(`${card} ${String(deg).padStart(3, '0')}°`, x0 + 10 * scale, y0 + headerH / 2);

    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(214, 211, 201, 0.72)';
    ctx.font = `500 ${Math.round(10 * scale)}px "Google Sans", sans-serif`;
    ctx.fillText(`FLAT ${getFlatUnitLabel(ch.floorNum, ch.flatId)}`, x0 + boxW - 10 * scale, y0 + headerH / 2);

    // Map viewport transform
    const mapY = y0 + headerH;
    ctx.fillStyle = '#121110';
    ctx.fillRect(x0 + 1, mapY, boxW - 2, mapSize);

    const pad = 4.2;
    const wFt = flat.x2 - flat.x1 + pad * 2;
    const hFt = flat.z2 - flat.z1 + pad * 2;
    const sideFt = Math.max(wFt, hFt);
    const cxFt = (flat.x1 + flat.x2) / 2;
    const czFt = (flat.z1 + flat.z2) / 2;
    const minX = cxFt - sideFt / 2;
    const minZ = czFt - sideFt / 2;
    const toPxX = (ftX: number) => x0 + ((ftX - minX) / sideFt) * mapSize;
    const toPxY = (ftZ: number) => mapY + ((ftZ - minZ) / sideFt) * mapSize;

    const hit = findRoomAtFt(ch.floorNum, this.livePose.xFt, this.livePose.zFt);

    // Draw flat rooms
    for (const r of flat.rooms) {
      const rx = toPxX(r.x1);
      const ry = toPxY(r.z1);
      const rw = ((r.x2 - r.x1) / sideFt) * mapSize;
      const rh = ((r.z2 - r.z1) / sideFt) * mapSize;
      const isCurr = hit.room?.id === r.id;

      ctx.fillStyle = isCurr
        ? 'rgba(212, 163, 106, 0.36)'
        : r.kind === 'balcony'
        ? 'rgba(118, 168, 126, 0.22)'
        : r.kind === 'bathroom'
        ? 'rgba(128, 160, 188, 0.20)'
        : 'rgba(235, 224, 206, 0.12)';
      ctx.fillRect(rx, ry, rw, rh);
      ctx.strokeStyle = isCurr ? '#E7BC86' : 'rgba(235, 224, 206, 0.34)';
      ctx.lineWidth = (isCurr ? 1.5 : 0.8) * scale;
      ctx.strokeRect(rx, ry, rw, rh);
    }

    // Draw breadcrumb trail
    if (this.trailPts.length >= 2) {
      ctx.beginPath();
      this.trailPts.forEach(([px, pz], i) => {
        if (i === 0) ctx.moveTo(toPxX(px), toPxY(pz));
        else ctx.lineTo(toPxX(px), toPxY(pz));
      });
      ctx.strokeStyle = 'rgba(231, 188, 134, 0.62)';
      ctx.lineWidth = 1.4 * scale;
      ctx.setLineDash([3 * scale, 3 * scale]);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Draw live player chevron + vision cone
    const px = toPxX(this.livePose.xFt);
    const py = toPxY(this.livePose.zFt);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate((svgDeg * Math.PI) / 180);

    const coneLen = 30 * scale;
    const coneHalf = 14 * scale;
    const coneGrad = ctx.createLinearGradient(0, 0, 0, -coneLen);
    coneGrad.addColorStop(0, 'rgba(231, 188, 134, 0.62)');
    coneGrad.addColorStop(1, 'rgba(231, 188, 134, 0.02)');
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-coneHalf, -coneLen);
    ctx.lineTo(coneHalf, -coneLen);
    ctx.closePath();
    ctx.fillStyle = coneGrad;
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(0, -7 * scale);
    ctx.lineTo(5 * scale, 5 * scale);
    ctx.lineTo(0, 2 * scale);
    ctx.lineTo(-5 * scale, 5 * scale);
    ctx.closePath();
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = '#141312';
    ctx.lineWidth = 1.4 * scale;
    ctx.stroke();
    ctx.restore();

    // Footer current room & dimension
    const footY = mapY + mapSize;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#FAF9F6';
    ctx.font = `600 ${Math.round(11.5 * scale)}px "Google Sans", sans-serif`;
    ctx.fillText(hit.room?.label ?? 'Living Room', x0 + 10 * scale, footY + 14 * scale);

    ctx.fillStyle = '#E7BC86';
    ctx.font = `500 ${Math.round(10 * scale)}px "Google Sans Code", monospace`;
    ctx.fillText(hit.room?.dimLabel ?? "17'9\" × 9'10\"", x0 + 10 * scale, footY + 30 * scale);
    ctx.restore();
  }

  private emitProgress(force: boolean) {
    const now = performance.now();
    if (!force && now - this.lastProgressEmitMs < 150) return;
    this.lastProgressEmitMs = now;
    const ch = DEMO_CHAPTERS[Math.max(0, this.activeChapterIdx)] ?? DEMO_CHAPTERS[0];
    this.callbacks.onProgress({
      running: this.running,
      paused: this.paused,
      recording: this.recording,
      elapsedSec: this.elapsedSec,
      totalSec: DEMO_TOTAL_SEC,
      chapterIndex: ch.index,
      chapterCount: DEMO_CHAPTERS.length,
      chapterTitle: ch.title,
      chapterSubtitle: ch.subtitle,
    });
  }

  private finish(reason: 'completed' | 'stopped' | 'unsupported', produceBlob: boolean) {
    this.running = false;
    cancelAnimationFrame(this.rafId);
    this.scene.setPostRenderHook(null);

    const rec = this.recorder;
    const durationSec = Math.round(this.elapsedSec);
    this.recorder = null;
    this.recording = false;

    if (rec && produceBlob && rec.state !== 'inactive') {
      rec.onstop = () => {
        const blob = new Blob(this.chunks, { type: this.recordMime });
        this.chunks = [];
        this.recordCanvas = null;
        this.recordCtx = null;
        if (blob.size > 0) {
          const url = URL.createObjectURL(blob);
          this.callbacks.onFinished(
            {
              blob,
              url,
              filename: `Gajvakra-Heights-3D-Demo.${this.recordExt}`,
              mimeType: this.recordMime,
              durationSec,
            },
            reason
          );
        } else {
          this.callbacks.onFinished(null, 'unsupported');
        }
      };
      try {
        rec.stop();
      } catch {
        this.callbacks.onFinished(null, 'unsupported');
      }
    } else {
      if (rec && rec.state !== 'inactive') {
        try {
          rec.stop();
        } catch {
          // ignore
        }
      }
      this.chunks = [];
      this.recordCanvas = null;
      this.recordCtx = null;
      this.callbacks.onFinished(null, reason);
    }
  }

  public dispose() {
    if (this.running) {
      this.finish('unsupported', false);
    }
  }
}
