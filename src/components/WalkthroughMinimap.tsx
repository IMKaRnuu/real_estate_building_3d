import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  FIRST_FLOOR_OFFICES,
  FLATS,
  FlatSpec,
  getFlatUnitLabel,
  getFloorShortLabel,
  GROUND_ROOMS,
  RoomRect,
  TYPICAL_CORE_RECTS,
} from '../data/buildingSpec';
import { CameraTelemetry } from '../three/GajvakraScene';

export type WalkPoseListener = (xFt: number, zFt: number, yawRad: number) => void;

interface WalkthroughMinimapProps {
  visible: boolean;
  activeFloor: number;
  selectedFlatId: number;
  telemetry: CameraTelemetry;
  poseListenerRef: React.MutableRefObject<WalkPoseListener | null>;
  onEnterRoom: (flatId: number, roomId: string) => void;
  onTeleport: (xFt: number, zFt: number, flatId?: number) => void;
  onOpenFullPlan: () => void;
}

const CARDINALS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'] as const;

function yawToCompass(yawRad: number): { deg: number; cardinal: string; svgDeg: number } {
  const svgDeg = -(yawRad * 180) / Math.PI;
  const deg = Math.round(((svgDeg % 360) + 360) % 360) % 360;
  const idx = Math.round(deg / 45) % 8;
  return { deg, cardinal: CARDINALS[idx], svgDeg };
}

function shortRoomName(room: RoomRect): string {
  const l = room.label;
  if (/master bedroom 2/i.test(l)) return 'M.Bed 2';
  if (/master bedroom 1/i.test(l)) return 'M.Bed 1';
  if (/master bedroom/i.test(l)) return 'M.Bed';
  if (/bedroom/i.test(l)) return 'Bed';
  if (/living/i.test(l)) return 'Living';
  if (/kitchen/i.test(l)) return 'Kitchen';
  if (/balcony/i.test(l)) return 'Balc';
  if (/attached terrace|\bAT\b/i.test(l)) return 'AT';
  if (/wc/i.test(l)) return 'WC';
  if (/toilet|bath/i.test(l)) return 'Bath';
  if (/passage|foyer/i.test(l)) return 'Hall';
  return l.slice(0, 8);
}

function getRoomFill(room: RoomRect, isCurrent: boolean): string {
  if (isCurrent) return 'rgba(212, 163, 106, 0.36)';
  switch (room.kind) {
    case 'balcony':
      return 'rgba(118, 168, 126, 0.22)';
    case 'bathroom':
      return 'rgba(128, 160, 188, 0.20)';
    case 'kitchen':
      return 'rgba(212, 163, 106, 0.14)';
    case 'living':
      return 'rgba(235, 224, 206, 0.15)';
    case 'master':
    case 'bedroom':
      return 'rgba(235, 224, 206, 0.11)';
    default:
      return 'rgba(235, 224, 206, 0.08)';
  }
}

export const WalkthroughMinimap: React.FC<WalkthroughMinimapProps> = React.memo(({
  visible,
  activeFloor,
  selectedFlatId,
  telemetry,
  poseListenerRef,
  onEnterRoom,
  onTeleport,
  onOpenFullPlan,
}) => {
  const [scope, setScope] = useState<'flat' | 'floor'>('flat');
  const [minimized, setMinimized] = useState(() =>
    window.matchMedia('(max-width: 650px), (pointer: coarse) and (max-height: 540px)').matches);

  const playerGroupRef = useRef<SVGGElement | null>(null);
  const trailLineRef = useRef<SVGPolylineElement | null>(null);
  const headingRef = useRef<HTMLSpanElement | null>(null);
  const miniHeadingRef = useRef<HTMLSpanElement | null>(null);
  const trailPtsRef = useRef<Array<[number, number]>>([]);
  const lastPoseRef = useRef<{ xFt: number; zFt: number; yawRad: number }>({
    xFt: telemetry.xFt,
    zFt: telemetry.zFt,
    yawRad: telemetry.yawRad,
  });

  // Determine which flat to frame in 'flat' zoom mode
  const activeFlatId = telemetry.flatId ?? selectedFlatId;
  const activeFlat: FlatSpec | null = useMemo(() => {
    if (activeFloor === 0) return null;
    const match = FLATS.find((f) => f.id === activeFlatId);
    if (match && (activeFloor !== 1 || match.availableOnFirstFloor)) return match;
    return FLATS[0];
  }, [activeFloor, activeFlatId]);

  // If on Ground Floor, force full-floor radar; otherwise respect user scope choice
  const effectiveScope: 'flat' | 'floor' = activeFloor === 0 || !activeFlat ? 'floor' : scope;

  // Compute SVG viewBox and marker scale factor so the player chevron & FOV cone always look crisp
  const mapMetrics = useMemo(() => {
    if (effectiveScope === 'flat' && activeFlat) {
      const pad = 4.2;
      const w = activeFlat.x2 - activeFlat.x1 + pad * 2;
      const h = activeFlat.z2 - activeFlat.z1 + pad * 2;
      const side = Math.max(w, h);
      const cx = (activeFlat.x1 + activeFlat.x2) / 2;
      const cz = (activeFlat.z1 + activeFlat.z2) / 2;
      const minX = cx - side / 2;
      const minZ = cz - side / 2;
      return {
        viewBox: `${minX} ${minZ} ${side} ${side}`,
        minX,
        minZ,
        span: side,
        markerScale: side / 42,
        gridStep: 5,
      };
    }
    return {
      viewBox: '-52 -46 104 92',
      minX: -52,
      minZ: -46,
      span: 104,
      markerScale: 2.3,
      gridStep: 12,
    };
  }, [effectiveScope, activeFlat]);

  const gridLines = useMemo(() => {
    const xs: number[] = [];
    const zs: number[] = [];
    const step = mapMetrics.gridStep;
    const startX = Math.ceil(mapMetrics.minX / step) * step;
    const endX = mapMetrics.minX + mapMetrics.span;
    for (let x = startX; x <= endX; x += step) xs.push(x);
    const startZ = Math.ceil(mapMetrics.minZ / step) * step;
    const endZ = mapMetrics.minZ + mapMetrics.span;
    for (let z = startZ; z <= endZ; z += step) zs.push(z);
    return { xs, zs };
  }, [mapMetrics]);

  // Reset breadcrumb trail when changing floor or flat
  useEffect(() => {
    trailPtsRef.current = [];
    if (trailLineRef.current) {
      trailLineRef.current.setAttribute('points', '');
    }
  }, [activeFloor, activeFlatId]);

  // Imperative 60fps pose updates (zero React re-renders while walking/turning!)
  useEffect(() => {
    if (!visible) {
      poseListenerRef.current = null;
      return;
    }

    const applyPose = (xFt: number, zFt: number, yawRad: number) => {
      lastPoseRef.current = { xFt, zFt, yawRad };
      const { deg, cardinal, svgDeg } = yawToCompass(yawRad);

      if (playerGroupRef.current) {
        playerGroupRef.current.setAttribute(
          'transform',
          `translate(${xFt.toFixed(2)}, ${zFt.toFixed(2)}) rotate(${svgDeg.toFixed(1)})`
        );
      }

      const degStr = String(deg).padStart(3, '0');
      if (headingRef.current) {
        headingRef.current.textContent = `${cardinal} ${degStr}°`;
      }
      if (miniHeadingRef.current) {
        miniHeadingRef.current.textContent = cardinal;
      }

      // Append breadcrumb point if moved at least 1.1 ft from previous sample
      const pts = trailPtsRef.current;
      const prev = pts[pts.length - 1];
      if (!prev || Math.hypot(xFt - prev[0], zFt - prev[1]) >= 1.1) {
        pts.push([xFt, zFt]);
        if (pts.length > 26) pts.shift();
        if (trailLineRef.current) {
          trailLineRef.current.setAttribute(
            'points',
            pts.map(([px, pz]) => `${px.toFixed(1)},${pz.toFixed(1)}`).join(' ')
          );
        }
      }
    };

    poseListenerRef.current = applyPose;
    // Sync immediately on mount or scope/minimize toggle
    applyPose(lastPoseRef.current.xFt, lastPoseRef.current.zFt, lastPoseRef.current.yawRad);

    return () => {
      poseListenerRef.current = null;
    };
  }, [visible, minimized, effectiveScope, poseListenerRef]);

  // Keep lastPoseRef synced when telemetry changes via discrete room jumps
  useEffect(() => {
    if (!visible) return;
    lastPoseRef.current = { xFt: telemetry.xFt, zFt: telemetry.zFt, yawRad: telemetry.yawRad };
    poseListenerRef.current?.(telemetry.xFt, telemetry.zFt, telemetry.yawRad);
  }, [visible, telemetry.xFt, telemetry.zFt, telemetry.yawRad, poseListenerRef]);

  if (!visible) return null;

  const initialCompass = yawToCompass(lastPoseRef.current.yawRad);
  const unitNo = activeFloor >= 1 && activeFlat ? getFlatUnitLabel(activeFloor, activeFlat.id) : null;
  const locationContext =
    activeFloor === 0
      ? 'Ground Floor · Retail & Lobby'
      : unitNo
      ? `Flat ${unitNo} · ${getFloorShortLabel(activeFloor)}`
      : `${getFloorShortLabel(activeFloor)} · Common Core`;

  const visibleFloorFlats =
    activeFloor === 0
      ? []
      : activeFloor === 1
      ? FLATS.filter((f) => f.availableOnFirstFloor)
      : FLATS;

  if (minimized) {
    return (
      <button
        type="button"
        id="walk-minimap-pill"
        onClick={() => setMinimized(false)}
        title="Expand live navigation mini-map"
        aria-label="Expand live navigation mini-map"
      >
        <span className="minimap-compass-chip hud-mono" ref={miniHeadingRef}>
          {initialCompass.cardinal}
        </span>
        <span className="minimap-pill-label">Map</span>
        <span className="minimap-pill-room">{telemetry.roomLabel}</span>
        {unitNo && <span className="minimap-pill-unit">· Flat {unitNo}</span>}
        <span className="minimap-pill-expand" aria-hidden="true">+</span>
      </button>
    );
  }

  const ms = mapMetrics.markerScale;

  return (
    <aside
      id="walk-minimap"
      aria-label="Live Navigation Mini-Map"
      onPointerDown={(e) => e.stopPropagation()}
    >
      {/* Top Tactical Header: Live Compass Heading + Flat/Floor Zoom + Minimize */}
      <div className="minimap-header">
        <div className="minimap-heading-wrap" title="Current compass facing direction">
          <span className="minimap-heading-text hud-mono" ref={headingRef}>
            {initialCompass.cardinal} {String(initialCompass.deg).padStart(3, '0')}&deg;
          </span>
        </div>

        <div className="minimap-actions">
          {activeFloor >= 1 && (
            <button
              type="button"
              className="minimap-action-btn"
              onClick={() => setScope((s) => (s === 'flat' ? 'floor' : 'flat'))}
              title={effectiveScope === 'flat' ? 'Zoom out to full floor radar' : 'Zoom in to current flat'}
            >
              {effectiveScope === 'flat' ? 'Floor' : 'Flat'}
            </button>
          )}
          <button
            type="button"
            className="minimap-action-btn minimap-icon-btn"
            onClick={() => setMinimized(true)}
            title="Minimize mini-map"
            aria-label="Minimize mini-map"
          >
            &minus;
          </button>
        </div>
      </div>

      {/* Live Radar Blueprint Frame */}
      <div className="minimap-canvas-frame">
        <span className="minimap-cardinal cardinal-n" aria-hidden="true">N</span>
        <span className="minimap-cardinal cardinal-e" aria-hidden="true">E</span>
        <span className="minimap-cardinal cardinal-s" aria-hidden="true">S</span>
        <span className="minimap-cardinal cardinal-w" aria-hidden="true">W</span>

        <svg
          className="minimap-svg"
          viewBox={mapMetrics.viewBox}
          preserveAspectRatio="xMidYMid meet"
          role="img"
          aria-label={effectiveScope === 'flat' ? `Flat ${unitNo} radar map` : 'Full floor radar map'}
        >
          <defs>
            <linearGradient id="minimap-fov-grad" x1="0" y1="1" x2="0" y2="0">
              <stop offset="0%" stopColor="#E7BC86" stopOpacity="0.58" />
              <stop offset="100%" stopColor="#E7BC86" stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {/* Subtle Architectural Grid */}
          <g stroke="rgba(235, 224, 206, 0.06)" strokeWidth={0.14 * ms}>
            {gridLines.xs.map((x) => (
              <line key={`gx-${x}`} x1={x} y1={mapMetrics.minZ} x2={x} y2={mapMetrics.minZ + mapMetrics.span} />
            ))}
            {gridLines.zs.map((z) => (
              <line key={`gz-${z}`} x1={mapMetrics.minX} y1={z} x2={mapMetrics.minX + mapMetrics.span} y2={z} />
            ))}
          </g>

          {/* FLAT ZOOM MODE: Detailed Room-by-Room Blueprint */}
          {effectiveScope === 'flat' && activeFlat && (
            <g>
              {/* Flat Outer Shell */}
              <rect
                x={activeFlat.x1}
                y={activeFlat.z1}
                width={activeFlat.x2 - activeFlat.x1}
                height={activeFlat.z2 - activeFlat.z1}
                fill="rgba(24, 23, 21, 0.72)"
                stroke="rgba(235, 224, 206, 0.55)"
                strokeWidth={0.34 * ms}
              />

              {/* Individual Clickable Rooms */}
              {activeFlat.rooms.map((room) => {
                const rw = room.x2 - room.x1;
                const rd = room.z2 - room.z1;
                const cx = (room.x1 + room.x2) / 2;
                const cz = (room.z1 + room.z2) / 2;
                const isCurrent = telemetry.roomId === room.id;
                const showLabel = rw >= 4.2 && rd >= 3.0;
                return (
                  <g
                    key={room.id}
                    className="minimap-room-hit"
                    onClick={() => onEnterRoom(activeFlat.id, room.id)}
                  >
                    <title>{`${room.label}${room.dimLabel ? ` (${room.dimLabel})` : ''} · Click to go here`}</title>
                    <rect
                      x={room.x1}
                      y={room.z1}
                      width={rw}
                      height={rd}
                      fill={getRoomFill(room, isCurrent)}
                      stroke={isCurrent ? '#E7BC86' : 'rgba(235, 224, 206, 0.34)'}
                      strokeWidth={(isCurrent ? 0.36 : 0.18) * ms}
                    />
                    {showLabel && (
                      <text
                        x={cx}
                        y={cz + 0.55 * ms}
                        textAnchor="middle"
                        fill={isCurrent ? '#FFFFFF' : 'rgba(245, 241, 233, 0.78)'}
                        fontSize={1.65 * ms}
                        fontWeight={isCurrent ? '700' : '500'}
                        style={{ pointerEvents: 'none' }}
                      >
                        {shortRoomName(room)}
                      </text>
                    )}
                  </g>
                );
              })}

              {/* Main Entry Door Marker */}
              <circle
                cx={activeFlat.entryX}
                cy={activeFlat.entryZ}
                r={0.55 * ms}
                fill="#8BB5A6"
                stroke="#141312"
                strokeWidth={0.18 * ms}
              >
                <title>Flat Main Entrance</title>
              </circle>
            </g>
          )}

          {/* FULL FLOOR RADAR MODE: Entire Floor Plate (Ground / 1st / 2nd–12th) */}
          {effectiveScope === 'floor' && (
            <g>
              <rect
                x={-48}
                y={-42}
                width={96}
                height={84}
                fill="rgba(22, 21, 19, 0.78)"
                stroke="rgba(235, 224, 206, 0.42)"
                strokeWidth={0.6}
              />

              {activeFloor === 0 &&
                GROUND_ROOMS.map((r) => {
                  const isCurrent = telemetry.roomId === r.id;
                  return (
                    <g
                      key={r.id}
                      className="minimap-room-hit"
                      onClick={() => onTeleport((r.x1 + r.x2) / 2, (r.z1 + r.z2) / 2)}
                    >
                      <title>{`${r.label} (${r.dimLabel})`}</title>
                      <rect
                        x={r.x1}
                        y={r.z1}
                        width={r.x2 - r.x1}
                        height={r.z2 - r.z1}
                        fill={
                          isCurrent
                            ? 'rgba(212, 163, 106, 0.42)'
                            : r.kind === 'shop'
                            ? 'rgba(212, 163, 106, 0.18)'
                            : r.kind === 'lobby'
                            ? 'rgba(235, 224, 206, 0.24)'
                            : 'rgba(180, 175, 165, 0.10)'
                        }
                        stroke={isCurrent ? '#E7BC86' : 'rgba(235, 224, 206, 0.26)'}
                        strokeWidth={isCurrent ? 0.6 : 0.3}
                      />
                    </g>
                  );
                })}

              {activeFloor >= 1 &&
                TYPICAL_CORE_RECTS.map((r) => (
                  <rect
                    key={r.id}
                    className="minimap-room-hit"
                    x={r.x1}
                    y={r.z1}
                    width={r.x2 - r.x1}
                    height={r.z2 - r.z1}
                    fill={
                      r.kind === 'lift'
                        ? 'rgba(180, 100, 74, 0.34)'
                        : r.kind === 'shaft'
                        ? 'rgba(10, 10, 10, 0.85)'
                        : 'rgba(235, 224, 206, 0.12)'
                    }
                    stroke="rgba(235, 224, 206, 0.25)"
                    strokeWidth={0.28}
                    onClick={() => onTeleport((r.x1 + r.x2) / 2, (r.z1 + r.z2) / 2)}
                  />
                ))}

              {activeFloor === 1 &&
                FIRST_FLOOR_OFFICES.map((r) => {
                  const isCurrent = telemetry.roomId === r.id;
                  return (
                    <rect
                      key={r.id}
                      className="minimap-room-hit"
                      x={r.x1}
                      y={r.z1}
                      width={r.x2 - r.x1}
                      height={r.z2 - r.z1}
                      fill={isCurrent ? 'rgba(212, 163, 106, 0.42)' : 'rgba(92, 168, 148, 0.22)'}
                      stroke={isCurrent ? '#E7BC86' : 'rgba(104, 181, 160, 0.5)'}
                      strokeWidth={isCurrent ? 0.6 : 0.32}
                      onClick={() => onTeleport((r.x1 + r.x2) / 2, (r.z1 + r.z2) / 2)}
                    />
                  );
                })}

              {visibleFloorFlats.map((flat) => {
                const isHere = flat.id === activeFlatId;
                const fx = (flat.x1 + flat.x2) / 2;
                const fz = (flat.z1 + flat.z2) / 2;
                const flUnit = getFlatUnitLabel(activeFloor, flat.id);
                return (
                  <g
                    key={flat.id}
                    className="minimap-room-hit"
                    onClick={() => onTeleport(fx, fz, flat.id)}
                  >
                    <title>{`Flat ${flUnit} · ${flat.bhk}`}</title>
                    <rect
                      x={flat.x1}
                      y={flat.z1}
                      width={flat.x2 - flat.x1}
                      height={flat.z2 - flat.z1}
                      fill={isHere ? 'rgba(212, 163, 106, 0.28)' : 'rgba(235, 224, 206, 0.10)'}
                      stroke={isHere ? '#E7BC86' : 'rgba(235, 224, 206, 0.32)'}
                      strokeWidth={isHere ? 0.75 : 0.36}
                    />
                    <text
                      x={fx}
                      y={fz + 1.1}
                      textAnchor="middle"
                      fill={isHere ? '#FFFFFF' : 'rgba(245, 241, 233, 0.76)'}
                      fontSize="3.4"
                      fontWeight={isHere ? '700' : '500'}
                      style={{ pointerEvents: 'none' }}
                    >
                      {flUnit}
                    </text>
                  </g>
                );
              })}
            </g>
          )}

          {/* Live Walking Breadcrumb Trail */}
          <polyline
            ref={trailLineRef}
            fill="none"
            stroke="rgba(231, 188, 134, 0.55)"
            strokeWidth={0.28 * ms}
            strokeDasharray={`${0.6 * ms} ${0.55 * ms}`}
            strokeLinecap="round"
            strokeLinejoin="round"
            style={{ pointerEvents: 'none' }}
          />

          {/* Live 60fps Player Chevron + Vision FOV Cone */}
          <g
            ref={playerGroupRef}
            transform={`translate(${lastPoseRef.current.xFt.toFixed(2)}, ${lastPoseRef.current.zFt.toFixed(2)}) rotate(${initialCompass.svgDeg.toFixed(1)})`}
            style={{ pointerEvents: 'none' }}
          >
            {/* Vision Cone */}
            <path
              d={`M 0 0 L ${(-3.2 * ms).toFixed(2)} ${(-6.8 * ms).toFixed(2)} A ${(7.5 * ms).toFixed(2)} ${(7.5 * ms).toFixed(2)} 0 0 1 ${(3.2 * ms).toFixed(2)} ${(-6.8 * ms).toFixed(2)} Z`}
              fill="url(#minimap-fov-grad)"
            />
            {/* PUBG-style Directional Player Arrow */}
            <polygon
              points={`0,${(-1.55 * ms).toFixed(2)} ${(1.15 * ms).toFixed(2)},${(1.15 * ms).toFixed(2)} 0,${(0.45 * ms).toFixed(2)} ${(-1.15 * ms).toFixed(2)},${(1.15 * ms).toFixed(2)}`}
              fill="#FFFFFF"
              stroke="#141312"
              strokeWidth={(0.32 * ms).toFixed(2)}
              strokeLinejoin="round"
            />
            <circle cx={0} cy={0} r={(0.36 * ms).toFixed(2)} fill="#E7BC86" />
          </g>
        </svg>
      </div>

      {/* Bottom Location Readout: Current Room + Exact Dimensions + Flat/Floor */}
      <div className="minimap-footer">
        <div className="minimap-room-line">
          <span className="minimap-room-name">{telemetry.roomLabel}</span>
          {telemetry.dimLabel && (
            <span className="minimap-room-dim hud-mono">{telemetry.dimLabel}</span>
          )}
        </div>
        <div className="minimap-sub-line">
          <span className="minimap-context">{locationContext}</span>
          <button
            type="button"
            className="minimap-full-btn"
            onClick={onOpenFullPlan}
            title="Open full interactive floor plan (M)"
          >
            Full Plan
          </button>
        </div>
      </div>
    </aside>
  );
});
