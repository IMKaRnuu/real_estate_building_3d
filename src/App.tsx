import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CAMERA_PRESETS,
  FLATS,
  getFlatUnitLabel,
  getFloorShortLabel,
  getFloorTabLabel,
  RoomRect,
  SUN_PRESETS,
  SunPresetId,
  ViewMode,
} from './data/buildingSpec';
import {
  CameraTelemetry,
  CameraViewStyle,
  FocalLengthMm,
  GajvakraScene,
  HoverFloorInfo,
  HoverInfo,
  HoverRoomInfo,
  ProjectedMeasureTag,
  RoomAnglePreset,
} from './three/GajvakraScene';
import { RoomViews, type RoomView } from './components/RoomViews';
import { InteriorCinemaHud } from './components/InteriorCinemaHud';
import { FloorPlanPopover } from './components/FloorPlanPopover';
import { MeasurementPanel } from './components/MeasurementPanel';
import { WalkthroughMinimap, WalkPoseListener } from './components/WalkthroughMinimap';
import { DemoVideoOverlay } from './components/DemoVideoOverlay';
import {
  DemoChapter,
  DemoDirector,
  DemoProgressState,
  RecordedDemoResult,
} from './three/demoDirector';

const ALL_FLOORS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const SUN_ORDER: SunPresetId[] = ['golden', 'noon', 'dusk'];
const LENS_ORDER: FocalLengthMm[] = [24, 35, 50];
const MODE_ORDER: ViewMode[] = ['exterior', 'cutaway', 'isometric', 'walkthrough'];

const MODE_LABEL: Record<ViewMode, string> = {
  exterior: 'Building',
  cutaway: 'Floor Cutaway',
  isometric: 'Flat Isometric',
  walkthrough: 'Walkthrough',
};

const CAMERA_STYLE_LABEL: Record<CameraViewStyle, string> = {
  'human-eye': 'Human Eye',
  orbit: 'Orbit',
  'top-down': 'Top-Down',
};

const ANGLE_PRESETS: Array<{ id: RoomAnglePreset; label: string; title: string }> = [
  { id: 'entry', label: 'Entry', title: 'Entry View — natural human arrival perspective' },
  { id: 'center', label: 'Center', title: 'Center Room Overview — panoramic standing view' },
  { id: 'balcony', label: 'Window', title: 'Window / Balcony View — looking out toward Karjat hills' },
  { id: 'corner', label: 'Corner', title: 'Corner-to-Corner Pan — widest diagonal room sightline' },
];

const QUICK_EXTERIOR_IDS = [
  'ext-hero',
  'ext-podium',
  'ext-crown',
  'iso-flat-1001',
];

function getFloorHoverSummary(floorNum: number): string {
  if (floorNum === 0) return 'Ground Floor · Shops 1–6, Lobby, Activity Room & 24 Parking · Click for cutaway';
  if (floorNum === 1) return '1st Floor · 10 Commercial Offices + Flats 101–106 · Click for cutaway';
  return `${getFloorShortLabel(floorNum)} · Flats ${floorNum}01–${floorNum}09 (9 Residences) · Click for cutaway`;
}

function getTourableFlatRooms(rooms: RoomRect[]): Array<{ room: RoomRect; shortLabel: string }> {
  const result: Array<{ room: RoomRect; shortLabel: string }> = [];
  let bedCount = 0;
  let bathAdded = false;

  for (const r of rooms) {
    if (r.kind === 'living') {
      result.push({ room: r, shortLabel: 'Living' });
    } else if (r.kind === 'kitchen') {
      result.push({ room: r, shortLabel: 'Kitchen' });
    } else if (r.kind === 'master') {
      result.push({ room: r, shortLabel: 'Master Bed' });
    } else if (r.kind === 'bedroom') {
      bedCount += 1;
      result.push({ room: r, shortLabel: bedCount === 1 ? 'Bedroom' : `Bedroom ${bedCount}` });
    } else if (r.kind === 'bathroom' && !bathAdded) {
      bathAdded = true;
      result.push({ room: r, shortLabel: 'Bath' });
    }
  }

  // Pick the widest / primary balcony so customers can enjoy the Karjat view
  const balconies = rooms.filter((r) => r.kind === 'balcony');
  if (balconies.length > 0) {
    const primaryBalcony = balconies.reduce((best, curr) => {
      const bestArea = (best.x2 - best.x1) * (best.z2 - best.z1);
      const currArea = (curr.x2 - curr.x1) * (curr.z2 - curr.z1);
      return currArea > bestArea ? curr : best;
    }, balconies[0]);
    result.push({ room: primaryBalcony, shortLabel: 'Balcony' });
  }

  return result;
}

export const App: React.FC = () => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<GajvakraScene | null>(null);
  const demoRef = useRef<DemoDirector | null>(null);
  const lastDemoCtxRef = useRef<{ mode: ViewMode; floorNum: number; flatId: number } | null>(null);
  const idleTimerRef = useRef<number | null>(null);
  const hudIdleRef = useRef<boolean>(false);
  const lastWakeRef = useRef<number>(0);
  const planOpenRef = useRef<boolean>(false);
  const poseListenerRef = useRef<WalkPoseListener | null>(null);

  const [isTouchDevice] = useState<boolean>(() =>
    typeof window !== 'undefined' &&
    (window.matchMedia?.('(pointer: coarse)').matches ||
      /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent))
  );
  const [cinemaOpen, setCinemaOpen] = useState(() => new URLSearchParams(window.location.search).get('view') === 'interior');
  const [ready, setReady] = useState<boolean>(false);
  const [curtainHidden, setCurtainHidden] = useState<boolean>(false);
  const [hudIdle, setHudIdle] = useState<boolean>(false);
  const [mode, setMode] = useState<ViewMode>('exterior');
  const [activeFloor, setActiveFloor] = useState<number>(10);
  const [selectedFlatId, setSelectedFlatId] = useState<number>(1);
  const [activePresetId, setActivePresetId] = useState<string>('ext-hero');
  const [sunPreset, setSunPreset] = useState<SunPresetId>('golden');
  const [focalMm, setFocalMm] = useState<FocalLengthMm>(35);
  const [planOpen, setPlanOpen] = useState<boolean>(false);
  const [showMeasurements, setShowMeasurements] = useState<boolean>(false);
  const [measureTags, setMeasureTags] = useState<ProjectedMeasureTag[]>([]);
  const [dockCollapsed, setDockCollapsed] = useState<boolean>(false);
  const [hoverInfo, setHoverInfo] = useState<HoverInfo | null>(null);
  const [hoverFloorInfo, setHoverFloorInfo] = useState<HoverFloorInfo | null>(null);
  const [hoverRoomInfo, setHoverRoomInfo] = useState<HoverRoomInfo | null>(null);
  const [contextLost, setContextLost] = useState<boolean>(false);
  const [demoProgress, setDemoProgress] = useState<DemoProgressState | null>(null);
  const [recordedVideo, setRecordedVideo] = useState<RecordedDemoResult | null>(null);
  const [cameraStyle, setCameraStyle] = useState<CameraViewStyle>('orbit');
  const [orbitPlaying, setOrbitPlaying] = useState(false);
  const [roofVisible, setRoofVisible] = useState<boolean>(false);
  const [activeAnglePreset, setActiveAnglePreset] = useState<RoomAnglePreset | null>(null);

  const [telemetry, setTelemetry] = useState<CameraTelemetry>({
    xFt: 0,
    zFt: 0,
    yawRad: 0,
    flatId: null,
    roomId: null,
    roomLabel: 'Ground + 12 Elevation',
    dimLabel: '',
  });

  useEffect(() => {
    planOpenRef.current = planOpen;
  }, [planOpen]);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const controller = new GajvakraScene(el, {
      onOrbitPlayback: setOrbitPlaying,
      onResumeWalk: () => setCameraStyle('human-eye'),
      onWalkPose: (xFt, zFt, yawRad) => {
        poseListenerRef.current?.(xFt, zFt, yawRad);
      },
      onTelemetry: (t) => {
        setTelemetry((prev) => {
          if (
            !planOpenRef.current &&
            prev.flatId === t.flatId &&
            prev.roomId === t.roomId &&
            prev.roomLabel === t.roomLabel &&
            prev.dimLabel === t.dimLabel
          ) {
            return prev;
          }
          return t;
        });
        if (t.flatId) {
          setSelectedFlatId((prev) => (prev === t.flatId ? prev : (t.flatId as number)));
        }
      },
      onSelectFloorFrom3D: (floorNum) => {
        setHoverFloorInfo(null);
        setHoverInfo(null);
        setHoverRoomInfo(null);
        setActiveFloor(floorNum);
        setMode('cutaway');
        setCameraStyle('orbit');
        setRoofVisible(false);
        setActiveAnglePreset(null);
        setFocalMm(35);
        controller.setCeilingVisible(null);
      },
      onHoverFloor: (info) => setHoverFloorInfo(info),
      onSelectFlatFrom3D: (flatId) => {
        // Clicking any flat in Floor Cutaway opens that flat in Isometric 3D with a 1-click Walk 5'6" toggle!
        setHoverInfo(null);
        setHoverFloorInfo(null);
        setHoverRoomInfo(null);
        setSelectedFlatId(flatId);
        setMode('isometric');
        setCameraStyle('orbit');
        setRoofVisible(false);
        setActiveAnglePreset(null);
        setFocalMm(24);
        controller.setCeilingVisible(null);
        controller.inspectFlatIsometric(flatId);
      },
      onHoverFlat: (info) => setHoverInfo(info),
      onHoverRoom: (info) => setHoverRoomInfo(info),
      onSelectRoomFromIso: (flatId) => {
        setHoverRoomInfo(null);
        setHoverInfo(null);
        setHoverFloorInfo(null);
        setSelectedFlatId(flatId);
        setMode('walkthrough');
        setCameraStyle('human-eye');
        setRoofVisible(true);
        setActiveAnglePreset(null);
        setFocalMm(24);
        controller.setCeilingVisible(null);
      },
      onMeasureTags: (tags) => setMeasureTags(tags),
      onReady: () => {
        setReady(true);
        window.setTimeout(() => setCurtainHidden(true), 420);
      },
      onContextLost: (lost) => setContextLost(lost),
    });

    sceneRef.current = controller;
    const initialView = new URLSearchParams(window.location.search).get('view');
    if (initialView === 'walkthrough' || initialView === 'orbit') {
      const living = CAMERA_PRESETS.find(p => p.id === 'u1-living-pov')!;
      controller.goToPreset(living);
      const orbiting = initialView === 'orbit' && controller.orbitCurrentRoom();
      setActivePresetId(living.id);
      setMode('walkthrough');
      setCameraStyle(orbiting ? 'orbit' : 'human-eye');
      setFocalMm(24);
      setRoofVisible(true);
    }
    const fallbackTimer = window.setTimeout(() => {
      setReady(true);
      setCurtainHidden(true);
    }, 1800);

    return () => {
      window.clearTimeout(fallbackTimer);
      demoRef.current?.dispose();
      demoRef.current = null;
      controller.dispose();
      sceneRef.current = null;
    };
  }, []);

  // Revoke previous video object URL when replaced or unmounted
  useEffect(() => {
    return () => {
      if (recordedVideo?.url) {
        URL.revokeObjectURL(recordedVideo.url);
      }
    };
  }, [recordedVideo]);

  // Gentle Koerner-Hall-style idle fade for bottom capsule (throttled so pointermove never churns timers)
  useEffect(() => {
    const wakeHud = () => {
      const now = performance.now();
      if (!hudIdleRef.current && now - lastWakeRef.current < 450) return;
      lastWakeRef.current = now;
      if (hudIdleRef.current) {
        hudIdleRef.current = false;
        setHudIdle(false);
      }
      if (idleTimerRef.current) window.clearTimeout(idleTimerRef.current);
      idleTimerRef.current = window.setTimeout(() => {
        if (!planOpenRef.current) {
          hudIdleRef.current = true;
          setHudIdle(true);
        }
      }, 4500);
    };
    wakeHud();
    window.addEventListener('pointermove', wakeHud, { passive: true });
    window.addEventListener('pointerdown', wakeHud, { passive: true });
    window.addEventListener('keydown', wakeHud);
    return () => {
      if (idleTimerRef.current) window.clearTimeout(idleTimerRef.current);
      window.removeEventListener('pointermove', wakeHud);
      window.removeEventListener('pointerdown', wakeHud);
      window.removeEventListener('keydown', wakeHud);
    };
  }, [planOpen]);

  // Global keyboard shortcuts (H = hide/show controls, M = Floor Plan, P = cycle mode, Escape = close)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (cinemaOpen) {
        if (e.key === 'Escape') setCinemaOpen(false);
        return;
      }
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      if (e.key === 'h' || e.key === 'H') {
        setDockCollapsed((v) => !v);
      } else if (e.key === 'm' || e.key === 'M') {
        setPlanOpen((v) => !v);
      } else if (e.key === 'd' || e.key === 'D') {
        setShowMeasurements((prev) => {
          const next = !prev;
          sceneRef.current?.setShowMeasurements(next);
          if (!next) setMeasureTags([]);
          return next;
        });
      } else if (e.key === 'p' || e.key === 'P') {
        setMode((curr) => {
          const next = MODE_ORDER[(MODE_ORDER.indexOf(curr) + 1) % MODE_ORDER.length];
          setHoverInfo(null);
          setHoverFloorInfo(null);
          if (next === 'exterior') {
            setActivePresetId('ext-hero');
            setCameraStyle('orbit');
            setRoofVisible(false);
            setActiveAnglePreset(null);
            setFocalMm(35);
          } else if (next === 'cutaway') {
            setActivePresetId('cutaway-typical');
            setCameraStyle('orbit');
            setRoofVisible(false);
            setActiveAnglePreset(null);
            setFocalMm(35);
          } else if (next === 'isometric') {
            setActivePresetId('iso-flat-1001');
            setCameraStyle('orbit');
            setRoofVisible(false);
            setActiveAnglePreset(null);
            setFocalMm(24);
          } else {
            setActivePresetId('u1-living-pov');
            setCameraStyle('human-eye');
            setRoofVisible(true);
            setActiveAnglePreset(null);
            setFocalMm(24);
          }
          sceneRef.current?.setCeilingVisible(null);
          sceneRef.current?.setMode(next);
          return next;
        });
      } else if (e.key === 'Escape') {
        setPlanOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [cinemaOpen]);

  const handleCycleMode = () => {
    const next = MODE_ORDER[(MODE_ORDER.indexOf(mode) + 1) % MODE_ORDER.length];
    setMode(next);
    setHoverInfo(null);
    setHoverFloorInfo(null);
    setHoverRoomInfo(null);
    setActiveAnglePreset(null);
    sceneRef.current?.setCeilingVisible(null);
    if (next === 'exterior') {
      setActivePresetId('ext-hero');
      setCameraStyle('orbit');
      setRoofVisible(false);
      setFocalMm(35);
      sceneRef.current?.setMode('exterior');
    } else if (next === 'cutaway') {
      setCameraStyle('orbit');
      setRoofVisible(false);
      setFocalMm(35);
      sceneRef.current?.openFloorCutaway(activeFloor);
    } else if (next === 'isometric') {
      setCameraStyle('orbit');
      setRoofVisible(false);
      setFocalMm(24);
      sceneRef.current?.inspectFlatIsometric(selectedFlatId, activeFloor === 0 ? 10 : activeFloor);
    } else {
      setCameraStyle('human-eye');
      setRoofVisible(true);
      setFocalMm(24);
      sceneRef.current?.jumpToFlat(selectedFlatId);
    }
  };

  const handleOpenFloorCutaway = (fl: number) => {
    setActiveFloor(fl);
    setMode('cutaway');
    setCameraStyle('orbit');
    setRoofVisible(false);
    setActiveAnglePreset(null);
    setFocalMm(35);
    setHoverInfo(null);
    setHoverFloorInfo(null);
    setHoverRoomInfo(null);
    sceneRef.current?.setCeilingVisible(null);
    sceneRef.current?.openFloorCutaway(fl);
  };

  const handleFloorChange = (fl: number) => {
    setActiveFloor(fl);
    setActiveAnglePreset(null);
    if (mode === 'exterior') {
      setMode('cutaway');
      setCameraStyle('orbit');
      setRoofVisible(false);
      setFocalMm(35);
      sceneRef.current?.setCeilingVisible(null);
      sceneRef.current?.openFloorCutaway(fl);
    } else {
      sceneRef.current?.setActiveFloor(fl);
    }
  };

  const handlePresetChange = (presetId: string) => {
    const preset = CAMERA_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setActivePresetId(preset.id);
    setMode(preset.mode);
    setCameraStyle(preset.mode === 'walkthrough' ? 'human-eye' : 'orbit');
    setRoofVisible(preset.mode === 'walkthrough');
    setActiveAnglePreset(null);
    setHoverInfo(null);
    setHoverFloorInfo(null);
    setHoverRoomInfo(null);
    if (preset.floorNum !== undefined) setActiveFloor(preset.floorNum);
    if (preset.flatId !== undefined) setSelectedFlatId(preset.flatId);
    if (preset.focalMm) setFocalMm(preset.focalMm);
    sceneRef.current?.setCeilingVisible(null);
    sceneRef.current?.goToPreset(preset);
  };

  const handleInspectIso = (flatId: number, fl = activeFloor || 10) => {
    setActivePresetId(flatId === 1 && fl === 10 ? 'iso-flat-1001' : '');
    setActiveFloor(fl);
    setSelectedFlatId(flatId);
    setMode('isometric');
    setCameraStyle('orbit');
    setRoofVisible(false);
    setActiveAnglePreset(null);
    setFocalMm(24);
    setHoverInfo(null);
    setHoverFloorInfo(null);
    setHoverRoomInfo(null);
    sceneRef.current?.setCeilingVisible(null);
    sceneRef.current?.inspectFlatIsometric(flatId, fl);
  };

  const handleTopDownView = (flatId?: number) => {
    const fl = flatId !== undefined && activeFloor === 0 ? 10 : activeFloor;
    if (flatId !== undefined) {
      setActiveFloor(fl);
      setSelectedFlatId(flatId);
      setMode('isometric');
    } else {
      setMode('cutaway');
    }
    setCameraStyle('top-down');
    setRoofVisible(false);
    setActiveAnglePreset(null);
    setFocalMm(50);
    setHoverInfo(null);
    setHoverFloorInfo(null);
    setHoverRoomInfo(null);
    sceneRef.current?.setTopDownView(flatId);
  };

  const handleToggleRoof = () => {
    setRoofVisible((prev) => {
      const next = !prev;
      sceneRef.current?.setCeilingVisible(next);
      return next;
    });
  };

  const handleApplyAnglePreset = (preset: RoomAnglePreset) => {
    const fl = activeFloor === 0 ? 10 : activeFloor;
    setActiveFloor(fl);
    setMode('walkthrough');
    setCameraStyle('human-eye');
    setRoofVisible(true);
    setActiveAnglePreset(preset);
    setFocalMm(24);
    setHoverInfo(null);
    setHoverFloorInfo(null);
    setHoverRoomInfo(null);
    sceneRef.current?.setCeilingVisible(null);
    sceneRef.current?.applyRoomAnglePreset(preset, selectedFlatId, telemetry.roomId);
  };

  const handleWalkSelectedFlat = (flatId: number) => {
    const fl = activeFloor === 0 ? 10 : activeFloor;
    setActiveFloor(fl);
    setSelectedFlatId(flatId);
    const preset = CAMERA_PRESETS.find(p => p.flatId === flatId && p.mode === 'walkthrough');
    setActivePresetId(preset?.floorNum === fl ? preset.id : '');
    setMode('walkthrough');
    setCameraStyle('human-eye');
    setRoofVisible(true);
    setActiveAnglePreset(null);
    setFocalMm(24);
    setHoverInfo(null);
    setHoverFloorInfo(null);
    setHoverRoomInfo(null);
    sceneRef.current?.setCeilingVisible(null);
    sceneRef.current?.jumpToFlat(flatId);
  };

  const handleEnterRoom = (flatId: number, roomId: string, fl = activeFloor || 10) => {
    setActiveFloor(fl);
    setSelectedFlatId(flatId);
    const preset = CAMERA_PRESETS.find(p => p.roomId === roomId && p.flatId === flatId);
    setActivePresetId(preset?.floorNum === fl ? preset.id : '');
    setMode('walkthrough');
    setCameraStyle('human-eye');
    setRoofVisible(true);
    setActiveAnglePreset(null);
    setFocalMm(24);
    setHoverInfo(null);
    setHoverFloorInfo(null);
    setHoverRoomInfo(null);
    sceneRef.current?.setCeilingVisible(null);
    sceneRef.current?.enterRoomInFlat(flatId, roomId);
  };

  const handleRoomView = (view: RoomView) => {
    const id = cinemaOpen ? 1 : selectedFlatId;
    const floor = cinemaOpen ? 10 : activeFloor || 10;
    if (cinemaOpen) {
      sceneRef.current?.closeCinema();
      setCinemaOpen(false);
      sceneRef.current?.setActiveFloor(floor);
    }
    if (view === 'overview') {
      handleInspectIso(id,floor);
      return;
    }
    const flat = FLATS.find(f => f.id === id)!;
    const room = view === 'living' ? flat.rooms.find(r => r.kind === 'living')
      : flat.rooms.find(r => r.kind === 'master') ?? flat.rooms.find(r => r.kind === 'bedroom');
    if (room) handleEnterRoom(id,room.id,floor);
  };

  const handleCycleSun = () => {
    const idx = SUN_ORDER.indexOf(sunPreset);
    const next = SUN_ORDER[(idx + 1) % SUN_ORDER.length];
    setSunPreset(next);
    sceneRef.current?.setSunPreset(next);
  };

  const handleCycleLens = () => {
    const idx = LENS_ORDER.indexOf(focalMm);
    const next = LENS_ORDER[(idx + 1) % LENS_ORDER.length];
    setFocalMm(next);
    sceneRef.current?.setFocalLength(next);
  };

  const handleToggleMeasurements = () => {
    setShowMeasurements((prev) => {
      const next = !prev;
      sceneRef.current?.setShowMeasurements(next);
      if (!next) setMeasureTags([]);
      return next;
    });
  };

  const handleMeasureTagClick = (tag: ProjectedMeasureTag) => {
    if (tag.flatId !== undefined && tag.roomId) {
      handleEnterRoom(tag.flatId, tag.roomId);
    } else if (tag.flatId !== undefined) {
      handleInspectIso(tag.flatId);
    } else if (tag.xFt !== undefined && tag.zFt !== undefined) {
      handleTeleport(tag.xFt, tag.zFt);
    }
  };

  const handleTeleport = (xFt: number, zFt: number, flatId?: number) => {
    setMode('walkthrough');
    setCameraStyle('human-eye');
    setRoofVisible(true);
    setActiveAnglePreset(null);
    setFocalMm(24);
    setHoverInfo(null);
    setHoverFloorInfo(null);
    if (flatId) {
      setSelectedFlatId(flatId);
      const match = CAMERA_PRESETS.find((p) => p.mode === 'walkthrough' && p.flatId === flatId);
      if (match) setActivePresetId(match.id);
    }
    sceneRef.current?.setCeilingVisible(null);
    sceneRef.current?.teleportToFloorPoint(xFt, zFt);
  };

  const handleStartDemoVideo = () => {
    const controller = sceneRef.current;
    if (!controller) return;
    if (demoRef.current) {
      demoRef.current.stop(false);
      demoRef.current = null;
    }
    setRecordedVideo(null);
    setPlanOpen(false);
    setHoverInfo(null);
    setHoverFloorInfo(null);
    setHoverRoomInfo(null);
    lastDemoCtxRef.current = null;

    const director = new DemoDirector(controller, {
      onChapterEnter: (ch: DemoChapter) => {
        const prev = lastDemoCtxRef.current;
        const needsRigSwitch =
          !prev ||
          prev.mode !== ch.mode ||
          prev.floorNum !== ch.floorNum ||
          prev.flatId !== ch.flatId;

        lastDemoCtxRef.current = {
          mode: ch.mode,
          floorNum: ch.floorNum,
          flatId: ch.flatId,
        };

        setMode(ch.mode);
        setActiveFloor(ch.floorNum);
        setSelectedFlatId(ch.flatId);
        setSunPreset(ch.sunPreset);
        setFocalMm(ch.focalMm);
        setShowMeasurements(ch.showMeasurements);
        if (!ch.showMeasurements) setMeasureTags([]);

        if (needsRigSwitch) {
          if (ch.mode === 'exterior') {
            controller.setMode('exterior');
          } else if (ch.mode === 'cutaway') {
            controller.openFloorCutaway(ch.floorNum);
          } else if (ch.mode === 'isometric') {
            controller.inspectFlatIsometric(ch.flatId, ch.floorNum);
          } else {
            controller.setActiveFloor(ch.floorNum);
            controller.jumpToFlat(ch.flatId);
          }
        }
        controller.setSunPreset(ch.sunPreset);
        controller.setFocalLength(ch.focalMm);
        controller.setShowMeasurements(ch.showMeasurements);
      },
      onProgress: (state) => {
        setDemoProgress(state);
      },
      onFinished: (video) => {
        setDemoProgress(null);
        demoRef.current = null;
        if (video) {
          setRecordedVideo(video);
        }
      },
    });

    demoRef.current = director;
    director.start(true);
  };

  const handleToggleDemoPause = () => {
    demoRef.current?.togglePause();
  };

  const handleStopAndSaveDemo = () => {
    demoRef.current?.stop(true);
  };

  const handleCancelDemo = () => {
    demoRef.current?.stop(false);
    demoRef.current = null;
    setDemoProgress(null);
  };

  const groupedPresets = useMemo(() => {
    const map = new Map<string, typeof CAMERA_PRESETS>();
    for (const p of CAMERA_PRESETS) {
      const arr = map.get(p.category) ?? [];
      arr.push(p);
      map.set(p.category, arr);
    }
    return Array.from(map.entries());
  }, []);

  const exteriorQuickPresets = useMemo(() => {
    return QUICK_EXTERIOR_IDS.map((id) => CAMERA_PRESETS.find((p) => p.id === id)).filter(
      (p): p is NonNullable<typeof p> => Boolean(p)
    );
  }, []);

  const displayFloorForFlat = activeFloor === 0 ? 10 : activeFloor;
  const activeFlatSpec = FLATS.find((f) => f.id === (telemetry.flatId ?? selectedFlatId)) ?? FLATS[0];
  const selectedFlatSpec = FLATS.find((f) => f.id === selectedFlatId) ?? FLATS[0];
  const isRoomOrbit = mode === 'walkthrough' && cameraStyle === 'orbit';
  const canOrbitRoom = mode === 'walkthrough' && selectedFlatSpec.rooms.some(
    room => room.id === telemetry.roomId && ['living', 'bedroom', 'master'].includes(room.kind)
  );
  const handleOrbitRoom = () => {
    if (canOrbitRoom && sceneRef.current?.orbitCurrentRoom()) {
      setCameraStyle('orbit');
      setActiveAnglePreset(null);
      setFocalMm(24);
    } else handleInspectIso(selectedFlatId);
  };
  const tourableRooms = useMemo(() => getTourableFlatRooms(selectedFlatSpec.rooms), [selectedFlatSpec]);
  const visibleUnitsOnFloor = useMemo(
    () => (activeFloor === 1 ? FLATS.filter((f) => f.availableOnFirstFloor) : FLATS),
    [activeFloor]
  );

  const floorBtnLabel = useMemo(() => {
    if (mode === 'isometric') {
      return `Flat ${getFlatUnitLabel(displayFloorForFlat, selectedFlatId)} · ${activeFlatSpec.bhk} (${activeFlatSpec.areaSqFt} sq.ft.)`;
    }
    if (activeFloor === 0) {
      return mode === 'walkthrough' ? `Ground · ${telemetry.roomLabel}` : 'Ground · 6 Shops & Lobby';
    }
    if (activeFloor === 1) {
      if (mode === 'walkthrough' && telemetry.flatId) {
        const dimSuffix = telemetry.dimLabel ? ` (${telemetry.dimLabel})` : '';
        return `Flat ${getFlatUnitLabel(1, telemetry.flatId)} · ${telemetry.roomLabel}${dimSuffix}`;
      }
      return mode === 'walkthrough' ? `1st Fl · ${telemetry.roomLabel}` : '1st Fl · 10 Offices + 6 Flats';
    }
    if (mode === 'walkthrough' && telemetry.flatId) {
      const dimSuffix = telemetry.dimLabel ? ` (${telemetry.dimLabel})` : '';
      return `Flat ${getFlatUnitLabel(activeFloor, telemetry.flatId)} · ${telemetry.roomLabel}${dimSuffix}`;
    }
    if (mode === 'walkthrough') {
      return `${getFloorShortLabel(activeFloor)} · ${telemetry.roomLabel}`;
    }
    return `${getFloorShortLabel(activeFloor)} · Flats ${activeFloor}01–${activeFloor}09`;
  }, [
    mode,
    activeFloor,
    displayFloorForFlat,
    selectedFlatId,
    activeFlatSpec.bhk,
    activeFlatSpec.areaSqFt,
    telemetry.flatId,
    telemetry.roomLabel,
    telemetry.dimLabel,
  ]);

  const hoveredFlat = hoverInfo ? FLATS.find((f) => f.id === hoverInfo.flatId) : null;

  return (
    <div className={cinemaOpen ? "viewport-shell cinema-open" : "viewport-shell"}>
      {/* 100% Unobstructed Full-Bleed WebGL2 Architectural Canvas */}
      <div ref={mountRef} className="webgl-mount" aria-label="Gajvakra Heights 3D WebGL2 Viewport" />

      {ready && cinemaOpen && sceneRef.current && (
        <InteriorCinemaHud scene={sceneRef.current} onClose={() => setCinemaOpen(false)} onRoomView={handleRoomView} />
      )}
      {ready && !cinemaOpen && !demoProgress?.running && !planOpen && !recordedVideo && (
        <nav className="presentation-entries" aria-label="Apartment presentations">
          {(mode === 'walkthrough' || mode === 'isometric') && activeFloor > 0 && <RoomViews onSelect={handleRoomView} onOrbit={canOrbitRoom ? handleOrbitRoom : undefined} orbitActive={isRoomOrbit} />}
          {mode !== 'walkthrough' && mode !== 'isometric' && <button className="cinema-entry" type="button" onClick={() => handleWalkSelectedFlat(selectedFlatId)}>Walk apartment</button>}
          <button className="cinema-entry" type="button" onClick={() => setCinemaOpen(true)}>Interior cinema <span aria-hidden="true">↗</span></button>
        </nav>
      )}

      {contextLost && (
        <div className="context-fallback" role="alert">
          <h3>WebGL Context Paused</h3>
          <p>Graphics hardware reset detected. Reload to resume Gajvakra Heights walkthrough.</p>
        </div>
      )}

      {/* Subtle 3D Floor Hover Tooltip when hovering ANY floor on the building (hidden at rest) */}
      {hoverFloorInfo && (mode === 'exterior' || mode === 'cutaway') && !hoverInfo && (
        <div
          id="flat-hover-tooltip"
          style={{ transform: `translate3d(${hoverFloorInfo.x + 14}px, ${hoverFloorInfo.y - 12}px, 0)` }}
          aria-hidden="true"
        >
          {getFloorHoverSummary(hoverFloorInfo.floorNum)}
        </div>
      )}

      {/* Subtle 3D Flat Hover Tooltip in Cutaway Mode */}
      {hoverInfo && hoveredFlat && mode === 'cutaway' && activeFloor >= 1 && (
        <div
          id="flat-hover-tooltip"
          style={{ transform: `translate3d(${hoverInfo.x + 14}px, ${hoverInfo.y - 12}px, 0)` }}
          aria-hidden="true"
        >
          Flat {getFlatUnitLabel(activeFloor, hoveredFlat.id)} &middot; {hoveredFlat.bhk} ({hoveredFlat.areaSqFt} sq. ft.) &middot; Click for Isometric / Walk
        </div>
      )}

      {/* Subtle 3D Room Hover Tooltip in Flat Isometric Mode */}
      {hoverRoomInfo && mode === 'isometric' && !showMeasurements && (
        <div
          id="flat-hover-tooltip"
          style={{ transform: `translate3d(${hoverRoomInfo.x + 14}px, ${hoverRoomInfo.y - 12}px, 0)` }}
          aria-hidden="true"
        >
          {hoverRoomInfo.roomLabel}
          {hoverRoomInfo.roomDim ? ` · ${hoverRoomInfo.roomDim}` : ''} &middot; Click to step inside
        </div>
      )}

      {/* Live 3D Architectural Measurement Pins (GPU-composited translate3d for 60fps+) */}
      {showMeasurements && measureTags.length > 0 && (
        <div className="measure-overlay-layer" aria-label="3D Room and Balcony Measurements">
          {measureTags.map((tag) => {
            const isInteractive = Boolean(tag.flatId || tag.xFt !== undefined);
            const isCurrent = mode === 'walkthrough' && Boolean(tag.roomId && telemetry.roomId === tag.roomId);
            return (
              <button
                key={tag.id}
                type="button"
                className={`measure-pin ${tag.kind === 'balcony' ? 'balcony' : ''} ${isCurrent ? 'active' : ''}`}
                style={{ transform: `translate3d(${tag.x}px, ${tag.y}px, 0) translate(-50%, -50%)` }}
                onClick={() => isInteractive && handleMeasureTagClick(tag)}
                disabled={!isInteractive}
                title={`${tag.label} · ${tag.dimLabel}`}
              >
                <span className="measure-pin-name">{tag.label}</span>
                <span className="measure-pin-dim hud-mono">{tag.dimLabel}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Mobile-Only Compact Touch Walk Pad in Walk 5'6" Mode (Hidden on Desktop) */}
      {isTouchDevice && mode === 'walkthrough' && !isRoomOrbit && !planOpen && !dockCollapsed && (
        <div
          className="mobile-walk-pad"
          role="group"
          aria-label="Touch Walk Controls"
          onPointerUp={() => sceneRef.current?.setVirtualMove(0, 0)}
          onPointerCancel={() => sceneRef.current?.setVirtualMove(0, 0)}
          onPointerLeave={() => sceneRef.current?.setVirtualMove(0, 0)}
        >
          <button
            type="button"
            className="walk-pad-btn walk-up"
            aria-label="Walk forward"
            onPointerDown={(e) => {
              e.stopPropagation();
              sceneRef.current?.setVirtualMove(1, 0);
            }}
          >
            &#9650;
          </button>
          <button
            type="button"
            className="walk-pad-btn walk-left"
            aria-label="Strafe left"
            onPointerDown={(e) => {
              e.stopPropagation();
              sceneRef.current?.setVirtualMove(0, -1);
            }}
          >
            &#9664;
          </button>
          <button
            type="button"
            className="walk-pad-btn walk-right"
            aria-label="Strafe right"
            onPointerDown={(e) => {
              e.stopPropagation();
              sceneRef.current?.setVirtualMove(0, 1);
            }}
          >
            &#9654;
          </button>
          <button
            type="button"
            className="walk-pad-btn walk-down"
            aria-label="Walk backward"
            onPointerDown={(e) => {
              e.stopPropagation();
              sceneRef.current?.setVirtualMove(-1, 0);
            }}
          >
            &#9660;
          </button>
        </div>
      )}

      {/* Top-Right Live Navigation Mini-Map while roaming in Walk 5'6" Mode */}
      <WalkthroughMinimap
        visible={mode === 'walkthrough' && !planOpen}
        activeFloor={activeFloor}
        selectedFlatId={selectedFlatId}
        telemetry={telemetry}
        poseListenerRef={poseListenerRef}
        onEnterRoom={handleEnterRoom}
        onTeleport={handleTeleport}
        onOpenFullPlan={() => setPlanOpen(true)}
      />

      {/* Live Demo Director Bar & Sample Video Preview / Download Modal */}
      <DemoVideoOverlay
        progress={demoProgress}
        recordedVideo={recordedVideo}
        onTogglePause={handleToggleDemoPause}
        onStopAndSave={handleStopAndSaveDemo}
        onCancel={handleCancelDemo}
        onRecordAgain={handleStartDemoVideo}
        onClosePreview={() => setRecordedVideo(null)}
      />

      {/* Unobtrusive Interior Status HUD: Floor · Unit · Room & Dimensions · Camera Mode */}
      {mode !== 'exterior' &&
        !planOpen &&
        !demoProgress?.running &&
        !(showMeasurements && mode === 'walkthrough') && (
          <div id="interior-hud-strip" role="status" aria-live="polite" aria-label="Current Interior Location">
            <span className="ihud-floor">{getFloorShortLabel(activeFloor)}</span>
            <span className="ihud-dot" aria-hidden="true">&middot;</span>
            {mode === 'cutaway' ? (
              <span className="ihud-unit">
                {activeFloor === 0
                  ? 'Ground Shops, Lobby & Parking'
                  : activeFloor === 1
                  ? '10 Offices + Flats 101–106'
                  : `Flats ${activeFloor}01–${activeFloor}09`}
              </span>
            ) : (
              <>
                <span className="ihud-unit">
                  Flat {getFlatUnitLabel(displayFloorForFlat, selectedFlatId)} ({activeFlatSpec.bhk})
                </span>
                <span className="ihud-dot" aria-hidden="true">&middot;</span>
                <span className="ihud-room">
                  {mode === 'walkthrough' ? telemetry.roomLabel : `${activeFlatSpec.areaSqFt} sq.ft. Carpet`}
                </span>
                {mode === 'walkthrough' && telemetry.dimLabel && (
                  <span className="ihud-dim hud-mono">{telemetry.dimLabel}</span>
                )}
              </>
            )}
            <span className="ihud-sep" aria-hidden="true" />
            <span className="ihud-camera">{CAMERA_STYLE_LABEL[cameraStyle]}</span>
          </div>
        )}

      {/* Structured Brochure Plan Measurement Schedule Panel (Shown when Measurements ON) */}
      <MeasurementPanel
        open={showMeasurements && !planOpen && !demoProgress?.running}
        mode={mode}
        activeFloor={activeFloor}
        selectedFlatId={selectedFlatId}
        activeRoomId={telemetry.roomId}
        shiftLeft={mode === 'walkthrough'}
        onClose={handleToggleMeasurements}
        onEnterRoom={handleEnterRoom}
        onInspectFlat={handleInspectIso}
        onTeleportPoint={(xFt, zFt) => handleTeleport(xFt, zFt)}
      />

      {/* Click-outside-to-close Compact 2D Floor Plan Popover (Ground + 12 Stories) */}
      <FloorPlanPopover
        open={planOpen}
        activeFloor={activeFloor}
        mode={mode}
        telemetry={telemetry}
        onClose={() => setPlanOpen(false)}
        onSelectFloor={handleFloorChange}
        onTeleport={handleTeleport}
        onInspectIso={handleInspectIso}
      />

      {/* Contextual Action Bar above HUD Capsule */}
      {!dockCollapsed && !planOpen && (
        <div
          id="context-view-bar"
          className={hudIdle ? 'idle' : ''}
          role="toolbar"
          aria-label="Contextual Architectural Controls"
        >
          {(mode === 'exterior' || isRoomOrbit) && !demoProgress && (
            <button
              type="button"
              className={`ctx-preset-btn ${orbitPlaying ? 'active' : ''}`}
              aria-pressed={orbitPlaying}
              onClick={() => {
                if (!orbitPlaying && mode === 'exterior') setActivePresetId('ext-hero');
                sceneRef.current?.setOrbitPlaying(!orbitPlaying);
              }}
              title="Play or pause a slow orbit. Drag or zoom to take control."
            >
              {orbitPlaying ? 'Pause orbit' : 'Play orbit'}
            </button>
          )}
          {/* EXTERIOR MODE: Quick camera angles + instant click-any-floor hint */}
          {mode === 'exterior' && (
            <>
              {exteriorQuickPresets.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className={`ctx-preset-btn ${activePresetId === p.id ? 'active' : ''}`}
                  onClick={() => handlePresetChange(p.id)}
                  title={p.subtitle}
                >
                  {p.label.replace('Hero ', '')}
                </button>
              ))}
              <span className="hud-sep" aria-hidden="true" />
              <button
                type="button"
                className="ctx-return-btn"
                onClick={() => handleOpenFloorCutaway(activeFloor)}
                title="Or click directly on any floor on the 3D building!"
              >
                Slice Any Floor (G–12)
              </button>
            </>
          )}

          {/* CUTAWAY MODE: Instant G through 12 Floor Slice Selector + Orbit / Top-Down + Roof Toggle */}
          {mode === 'cutaway' && (
            <>
              {ALL_FLOORS.map((fl) => (
                <button
                  key={fl}
                  type="button"
                  className={`ctx-preset-btn ${activeFloor === fl ? 'active' : ''}`}
                  onClick={() => handleOpenFloorCutaway(fl)}
                  title={getFloorHoverSummary(fl)}
                >
                  {getFloorTabLabel(fl)}
                </button>
              ))}
              <span className="hud-sep" aria-hidden="true" />
              <button
                type="button"
                className={`ctx-preset-btn ${cameraStyle === 'orbit' ? 'active' : ''}`}
                onClick={() => handleOpenFloorCutaway(activeFloor)}
                title="3D Architectural Orbit over active floor"
              >
                Orbit
              </button>
              <button
                type="button"
                className={`ctx-preset-btn ${cameraStyle === 'top-down' ? 'active' : ''}`}
                onClick={() => handleTopDownView()}
                title="Top-Down Architectural Plan View"
              >
                Top-Down
              </button>
              <button
                type="button"
                className={`ctx-preset-btn ${roofVisible ? 'active' : ''}`}
                onClick={handleToggleRoof}
                aria-pressed={roofVisible}
                title="Toggle false ceiling / roof visibility"
              >
                {roofVisible ? 'Roof On' : 'Cutaway'}
              </button>
              <span className="hud-sep" aria-hidden="true" />
              {activeFloor >= 1 && (
                <button
                  type="button"
                  className="ctx-preset-btn"
                  onClick={() => handleInspectIso(selectedFlatId)}
                  title="Inspect flat in 3D Isometric Cutaway"
                >
                  Flat {getFlatUnitLabel(activeFloor, selectedFlatId)} Iso
                </button>
              )}
              <button
                type="button"
                className="ctx-return-btn"
                onClick={() => handlePresetChange('ext-hero')}
              >
                Building
              </button>
            </>
          )}

          {/* FLAT SELECTED (ISOMETRIC or WALKTHROUGH): Camera Modes + Roof Toggle + Room Tour + Angle Presets + Flat Switcher */}
          {(mode === 'isometric' || mode === 'walkthrough') && (
            <>
              {activeFloor >= 1 && (
                <>
                  <button
                    type="button"
                    className={`ctx-preset-btn ${cameraStyle === 'human-eye' ? 'active' : ''}`}
                    onClick={() => isRoomOrbit ? sceneRef.current?.resumeRoomWalk() : handleWalkSelectedFlat(selectedFlatId)}
                    title={isRoomOrbit ? 'Continue walking in this room' : `Walk inside Flat ${getFlatUnitLabel(displayFloorForFlat, selectedFlatId)} at eye level`}
                  >
                    {isRoomOrbit ? 'Walk here' : 'Human Eye'}
                  </button>
                  <button
                    type="button"
                    className={`ctx-preset-btn ${cameraStyle === 'orbit' ? 'active' : ''}`}
                    onClick={handleOrbitRoom}
                    title={isRoomOrbit ? 'Restore the opening orbit angle and zoom' : 'Drag to orbit and scroll or pinch to zoom'}
                  >
                    {isRoomOrbit ? 'Reset orbit' : canOrbitRoom ? 'Orbit room' : 'Orbit'}
                  </button>
                  <button
                    type="button"
                    className={`ctx-preset-btn ${cameraStyle === 'top-down' ? 'active' : ''}`}
                    onClick={() => handleTopDownView(selectedFlatId)}
                    title={`View Flat ${getFlatUnitLabel(displayFloorForFlat, selectedFlatId)} from Top-Down plan angle`}
                  >
                    Top-Down
                  </button>
                  <button
                    type="button"
                    className={`ctx-preset-btn ${roofVisible ? 'active' : ''}`}
                    onClick={handleToggleRoof}
                    aria-pressed={roofVisible}
                    title="Toggle ceiling / roof cutaway visibility"
                  >
                    {roofVisible ? 'Roof On' : 'Cutaway'}
                  </button>
                  <span className="hud-sep" aria-hidden="true" />
                  {tourableRooms.map(({ room, shortLabel }) => {
                    const isCurrRoom = mode === 'walkthrough' && telemetry.roomId === room.id;
                    return (
                      <button
                        key={room.id}
                        type="button"
                        className={`ctx-preset-btn ${isCurrRoom ? 'active' : ''}`}
                        onClick={() => handleEnterRoom(selectedFlatId, room.id)}
                        title={`${room.label}${room.dimLabel ? ` (${room.dimLabel})` : ''} · Click to experience at eye level`}
                      >
                        {shortLabel}
                      </button>
                    );
                  })}
                  <span className="hud-sep" aria-hidden="true" />
                  {ANGLE_PRESETS.map((ap) => (
                    <button
                      key={ap.id}
                      type="button"
                      className={`ctx-preset-btn ${activeAnglePreset === ap.id ? 'active' : ''}`}
                      onClick={() => handleApplyAnglePreset(ap.id)}
                      title={ap.title}
                    >
                      {ap.label}
                    </button>
                  ))}
                  <span className="hud-sep" aria-hidden="true" />
                  <select
                    className="ctx-flat-select"
                    value={selectedFlatId}
                    onChange={(e) => {
                      const nextId = Number(e.target.value);
                      if (mode === 'isometric') {
                        if (cameraStyle === 'top-down') {
                          handleTopDownView(nextId);
                        } else {
                          handleInspectIso(nextId);
                        }
                      } else {
                        handleWalkSelectedFlat(nextId);
                      }
                    }}
                    aria-label="Switch flat on this floor"
                    title="Switch to another flat on this floor"
                  >
                    {visibleUnitsOnFloor.map((f) => {
                      const unitNo = getFlatUnitLabel(displayFloorForFlat, f.id);
                      return (
                        <option key={f.id} value={f.id}>
                          Flat {unitNo} · {f.bhk}
                        </option>
                      );
                    })}
                  </select>
                  <span className="hud-sep" aria-hidden="true" />
                </>
              )}
              <button
                type="button"
                className="ctx-return-btn"
                onClick={() => handleOpenFloorCutaway(activeFloor)}
              >
                Floor {getFloorTabLabel(activeFloor)} Cutaway
              </button>
              <button
                type="button"
                className="ctx-return-btn"
                onClick={() => handlePresetChange('ext-hero')}
              >
                Building
              </button>
            </>
          )}
        </div>
      )}

      {/* STRICT COMPACT FLOATING HUD CAPSULE (Koerner Hall Reference Style) */}
      <div className={`capsule-wrap ${dockCollapsed ? 'collapsed' : ''}`}>
        <button
          type="button"
          className="capsule-toggle-tab"
          onClick={() => setDockCollapsed((v) => !v)}
          aria-expanded={!dockCollapsed}
          title="Hide / Show Controls (H)"
        >
          {dockCollapsed ? '▴ Gajvakra Heights' : '▾ Hide'}
        </button>

        <div
          id="hud-capsule"
          className={hudIdle && !planOpen ? 'idle' : ''}
          role="toolbar"
          aria-label="Gajvakra Heights Architectural Navigation"
        >
          <span className="hud-brand-text" title="Gajvakra Heights · Karjat · RERA A51700004111">
            Gajvakra Heights
          </span>
          <span className="hud-sep" aria-hidden="true" />

          <select
            id="hud-view-select"
            className="hud-select"
            value={activePresetId}
            onChange={(e) => handlePresetChange(e.target.value)}
            aria-label="Select architectural view or room"
            title="Jump to Building View, Floor Cutaway, Flat Isometric, or Walkthrough"
          >
            {!activePresetId && <option value="">{telemetry.roomLabel}</option>}
            {groupedPresets.map(([groupName, presets]) => (
              <optgroup key={groupName} label={groupName}>
                {presets.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>

          <span className="hud-sep" aria-hidden="true" />

          <button
            type="button"
            id="hud-floorplan-btn"
            className={`hud-btn hud-seat-readout ${planOpen ? 'active' : ''}`}
            onClick={() => setPlanOpen((v) => !v)}
            title="Open Ground + 12 calibrated floor plans (M)"
          >
            {floorBtnLabel} &#9652;
          </button>

          <span className="hud-sep" aria-hidden="true" />

          <button
            type="button"
            className="hud-btn"
            onClick={handleCycleMode}
            title="Cycle Building / Floor Cutaway / Flat Isometric / Walkthrough (P)"
          >
            {MODE_LABEL[mode]}
          </button>

          <span className="hud-sep" aria-hidden="true" />

          <button
            type="button"
            className={`hud-btn ${showMeasurements ? 'active' : ''}`}
            onClick={handleToggleMeasurements}
            aria-pressed={showMeasurements}
            title="Show exact room, balcony & plan measurements (D)"
          >
            Measures
          </button>

          <span className="hud-sep" aria-hidden="true" />

          <button
            type="button"
            className={`hud-btn ${demoProgress?.running ? 'active' : ''}`}
            onClick={demoProgress?.running ? handleStopAndSaveDemo : handleStartDemoVideo}
            title="Play automated 3D demo tour & record downloadable HD sample video"
          >
            {demoProgress?.running ? 'Save Demo' : 'Demo Video'}
          </button>

          <span className="hud-sep" aria-hidden="true" />

          <button
            type="button"
            className="hud-btn"
            onClick={handleCycleSun}
            title="Cycle Karjat lighting preset"
          >
            {SUN_PRESETS[sunPreset].label}
          </button>

          <span className="hud-sep" aria-hidden="true" />

          <button
            type="button"
            className="hud-btn hud-mono"
            onClick={handleCycleLens}
            title="Toggle 24mm / 35mm / 50mm architectural lens"
          >
            {/* Indoors the wide preset is the 62 deg (20 mm) architectural lens. */}
            {focalMm === 24 && (mode === 'walkthrough' || mode === 'isometric') ? 20 : focalMm}mm
          </button>
        </div>
      </div>

      {/* Minimal Warm-Carbon Loading Curtain */}
      {!curtainHidden && (
        <div id="loading-curtain" className={ready ? 'fade-out' : ''}>
          <div className="curtain-inner">
            <div className="curtain-kicker">KARJAT &middot; GROUND + 12 STORIES &middot; RERA A51700004111</div>
            <div className="curtain-title">Gajvakra Heights</div>
            <div className="curtain-status">
              Initializing Ground + 12 neoclassical tower, floor cutaways &amp; designer interiors&hellip;
            </div>
            <div className="curtain-bar-track">
              <div className="curtain-bar-fill" />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default App;
