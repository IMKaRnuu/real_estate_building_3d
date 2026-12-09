import React, { useEffect, useRef, useState } from 'react';
import {
  BUILDING,
  FIRST_FLOOR_OFFICES,
  FLATS,
  FlatSpec,
  getFlatUnitLabel,
  getFloorTabLabel,
  GROUND_ROOMS,
  RoomRect,
  TYPICAL_CORE_RECTS,
  ViewMode,
} from '../data/buildingSpec';
import { CameraTelemetry } from '../three/GajvakraScene';

interface FloorPlanPopoverProps {
  open: boolean;
  activeFloor: number;
  mode: ViewMode;
  telemetry: CameraTelemetry;
  onClose: () => void;
  onSelectFloor: (floor: number) => void;
  onTeleport: (xFt: number, zFt: number, flatId?: number) => void;
  onInspectIso: (flatId: number) => void;
}

const ALL_FLOORS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

const BHK_FILL: Record<FlatSpec['bhk'], string> = {
  '1 BHK': 'rgba(212, 163, 106, 0.22)',
  '2 BHK': 'rgba(138, 178, 164, 0.22)',
  '3 BHK': 'rgba(235, 224, 206, 0.24)',
};

const BHK_STROKE: Record<FlatSpec['bhk'], string> = {
  '1 BHK': '#D4A36A',
  '2 BHK': '#8BB5A6',
  '3 BHK': '#E8DEC8',
};

export const FloorPlanPopover: React.FC<FloorPlanPopoverProps> = React.memo(({
  open,
  activeFloor,
  mode,
  telemetry,
  onClose,
  onSelectFloor,
  onTeleport,
  onInspectIso,
}) => {
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const [hoveredText, setHoveredText] = useState<string>(
    'Gajvakra Heights · Ground + 12 Stories · Click any room to walk inside'
  );

  useEffect(() => {
    if (!open) return;
    const handleDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (popoverRef.current?.contains(target)) return;
      if (target.closest('#hud-floorplan-btn')) return;
      onClose();
    };
    document.addEventListener('pointerdown', handleDown);
    return () => document.removeEventListener('pointerdown', handleDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleRoomClick = (room: RoomRect, flat?: FlatSpec) => {
    const cx = (room.x1 + room.x2) / 2;
    const cz = (room.z1 + room.z2) / 2;
    onTeleport(cx, cz, flat?.id);
    onClose();
  };

  const showCamDot =
    mode === 'walkthrough' &&
    Math.abs(telemetry.xFt) <= BUILDING.halfWFt + 2 &&
    Math.abs(telemetry.zFt) <= BUILDING.halfDFt + 2;

  const coneDeg = -(telemetry.yawRad * 180) / Math.PI;

  const visibleFlats =
    activeFloor === 0
      ? []
      : activeFloor === 1
      ? FLATS.filter((f) => f.availableOnFirstFloor)
      : FLATS;

  return (
    <div
      id="floorplan-popover"
      ref={popoverRef}
      role="dialog"
      aria-label="Gajvakra Heights Ground + 12 Interactive Floor Plan"
    >
      <div className="popover-header">
        <div className="popover-tabs" role="tablist" aria-label="Building Floors">
          {ALL_FLOORS.map((fl) => (
            <button
              key={fl}
              type="button"
              role="tab"
              aria-selected={activeFloor === fl}
              className={`tier-tab ${activeFloor === fl ? 'active' : ''}`}
              onClick={() => onSelectFloor(fl)}
              title={
                fl === 0
                  ? 'Ground Floor: Shops 1-6, Lobby, Activity Room & 24 Parking'
                  : fl === 1
                  ? '1st Floor: 10 Commercial Offices + Flats 101-106'
                  : `Floor ${fl}: Flats ${fl}01–${fl}09`
              }
            >
              {getFloorTabLabel(fl)}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="popover-close"
          onClick={onClose}
          aria-label="Close floor plan"
        >
          &times;
        </button>
      </div>

      <div className="popover-map-wrap">
        <svg
          id="floorplan-svg"
          viewBox="-56 -48 112 96"
          preserveAspectRatio="xMidYMid meet"
          role="img"
          aria-label="Interactive Architectural Floor Plan"
        >
          {/* Building Footprint Outline */}
          <rect
            x={-48}
            y={-42}
            width={96}
            height={84}
            rx={0.6}
            fill="#171615"
            stroke="rgba(235, 224, 206, 0.38)"
            strokeWidth={0.5}
          />

          <text x={0} y={-44.2} textAnchor="middle" fill="#A8A196" fontSize="2.2" fontWeight="500">
            NORTH · SAHYADRI VIEW {activeFloor === 0 ? '· 15\'10" PERIMETER DRIVEWAY & PARKING' : ''}
          </text>
          <text x={0} y={46.0} textAnchor="middle" fill="#A8A196" fontSize="2.2" fontWeight="500">
            SOUTH · {activeFloor === 0 ? 'SHOPS 1–6 & KARJAT AVENUE' : activeFloor === 1 ? 'COMMERCIAL OFFICES 1–10' : 'GRAND BALCONIES & MAIN AVENUE'}
          </text>

          {/* GROUND FLOOR PLAN (Page 4) */}
          {activeFloor === 0 &&
            GROUND_ROOMS.map((r) => (
              <g
                key={r.id}
                className="plan-clickable"
                onMouseEnter={() => setHoveredText(`${r.label} · ${r.dimLabel}`)}
                onClick={() => handleRoomClick(r)}
              >
                <rect
                  x={r.x1}
                  y={r.z1}
                  width={r.x2 - r.x1}
                  height={r.z2 - r.z1}
                  fill={
                    r.kind === 'shop'
                      ? 'rgba(212, 163, 106, 0.24)'
                      : r.kind === 'lobby'
                      ? 'rgba(235, 224, 206, 0.28)'
                      : r.kind === 'amenity'
                      ? 'rgba(138, 178, 164, 0.25)'
                      : r.kind === 'parking'
                      ? 'rgba(140, 148, 156, 0.14)'
                      : r.kind === 'lift'
                      ? 'rgba(180, 100, 74, 0.32)'
                      : 'rgba(235, 224, 206, 0.08)'
                  }
                  stroke="rgba(235, 224, 206, 0.32)"
                  strokeWidth={0.28}
                />
                <text
                  x={(r.x1 + r.x2) / 2}
                  y={(r.z1 + r.z2) / 2}
                  textAnchor="middle"
                  fill="#FAF9F6"
                  fontSize={r.kind === 'shop' ? '2.4' : '2.1'}
                  fontWeight="600"
                >
                  {r.label.replace(' (Corner Anchor)', '').replace(' (Anchor)', '').replace(' (Carrom & Chess)', '')}
                </text>
                <text
                  x={(r.x1 + r.x2) / 2}
                  y={(r.z1 + r.z2) / 2 + 2.8}
                  textAnchor="middle"
                  fill="#CFC8BC"
                  fontSize="1.65"
                >
                  {r.dimLabel}
                </text>
              </g>
            ))}

          {/* TYPICAL & 1ST FLOOR RESIDENTIAL CORE (5'0" Passage, 2 Lifts, 2 Stairs, Shafts) */}
          {activeFloor >= 1 &&
            TYPICAL_CORE_RECTS.map((r) => (
              <g
                key={r.id}
                className="plan-clickable"
                onMouseEnter={() => setHoveredText(`${r.label} · ${r.dimLabel}`)}
                onClick={() => handleRoomClick(r)}
              >
                <rect
                  x={r.x1}
                  y={r.z1}
                  width={r.x2 - r.x1}
                  height={r.z2 - r.z1}
                  fill={
                    r.kind === 'lift'
                      ? 'rgba(180, 100, 74, 0.30)'
                      : r.kind === 'stair'
                      ? 'rgba(180, 175, 165, 0.22)'
                      : r.kind === 'shaft'
                      ? 'rgba(20, 22, 24, 0.85)'
                      : 'rgba(235, 224, 206, 0.10)'
                  }
                  stroke="rgba(235, 224, 206, 0.28)"
                  strokeWidth={0.22}
                />
                {r.kind === 'shaft' && (
                  <>
                    <line x1={r.x1} y1={r.z1} x2={r.x2} y2={r.z2} stroke="rgba(255,255,255,0.22)" strokeWidth={0.18} />
                    <line x1={r.x2} y1={r.z1} x2={r.x1} y2={r.z2} stroke="rgba(255,255,255,0.22)" strokeWidth={0.18} />
                  </>
                )}
                {(r.kind === 'lift' || r.kind === 'stair' || r.id === 'passage-upper') && (
                  <text
                    x={(r.x1 + r.x2) / 2}
                    y={(r.z1 + r.z2) / 2 + 0.8}
                    textAnchor="middle"
                    fill="#FAF9F6"
                    fontSize={r.id === 'passage-upper' ? '2.0' : '1.8'}
                    fontWeight="600"
                  >
                    {r.id === 'passage-upper' ? "5'0\" RESIDENTIAL PASSAGE" : r.kind === 'lift' ? 'LIFT' : 'UP'}
                  </text>
                )}
              </g>
            ))}

          {/* FIRST FLOOR SOUTH COMMERCIAL OFFICES (Page 5: 6'7" Passage + Offices 1-10) */}
          {activeFloor === 1 &&
            FIRST_FLOOR_OFFICES.map((r) => (
              <g
                key={r.id}
                className="plan-clickable"
                onMouseEnter={() => setHoveredText(`${r.label} · ${r.dimLabel}`)}
                onClick={() => handleRoomClick(r)}
              >
                <rect
                  x={r.x1}
                  y={r.z1}
                  width={r.x2 - r.x1}
                  height={r.z2 - r.z1}
                  fill={r.kind === 'passage' ? 'rgba(235, 224, 206, 0.14)' : 'rgba(92, 168, 148, 0.24)'}
                  stroke="#68B5A0"
                  strokeWidth={0.28}
                />
                <text
                  x={(r.x1 + r.x2) / 2}
                  y={(r.z1 + r.z2) / 2 + 0.7}
                  textAnchor="middle"
                  fill="#FAF9F6"
                  fontSize={r.kind === 'passage' ? '2.1' : '1.9'}
                  fontWeight="600"
                >
                  {r.kind === 'passage' ? "6'7\" COMMERCIAL OFFICE PASSAGE" : r.label.replace('Office-', 'Off-')}
                </text>
              </g>
            ))}

          {/* RESIDENTIAL UNITS (Flats 101-106 on 1st Floor, Flats 201-1209 on Typical Floors) */}
          {visibleFlats.map((flat) => {
            const isSelected = telemetry.flatId === flat.id;
            const unitNo = getFlatUnitLabel(activeFloor, flat.id);
            const fx = (flat.x1 + flat.x2) / 2;
            const fz = (flat.z1 + flat.z2) / 2;
            return (
              <g key={flat.id}>
                <rect
                  x={flat.x1}
                  y={flat.z1}
                  width={flat.x2 - flat.x1}
                  height={flat.z2 - flat.z1}
                  fill={BHK_FILL[flat.bhk]}
                  stroke={isSelected ? '#FFFFFF' : BHK_STROKE[flat.bhk]}
                  strokeWidth={isSelected ? 0.65 : 0.36}
                />
                {flat.rooms.map((room) => (
                  <rect
                    key={room.id}
                    className="plan-clickable"
                    x={room.x1}
                    y={room.z1}
                    width={room.x2 - room.x1}
                    height={room.z2 - room.z1}
                    fill={
                      room.kind === 'balcony'
                        ? 'rgba(118, 168, 126, 0.24)'
                        : room.kind === 'bathroom'
                        ? 'rgba(138, 168, 194, 0.18)'
                        : 'transparent'
                    }
                    stroke="rgba(255, 250, 240, 0.22)"
                    strokeWidth={0.16}
                    onMouseEnter={() =>
                      setHoveredText(
                        `Flat ${unitNo} (${flat.bhk} · ${flat.areaSqFt} sq. ft.) · ${room.label} (${room.dimLabel})`
                      )
                    }
                    onClick={() => handleRoomClick(room, flat)}
                  />
                ))}
                <circle cx={flat.entryX} cy={flat.entryZ} r={0.75} fill="#E7BC86" />
                <g style={{ pointerEvents: 'none' }}>
                  <text
                    x={fx}
                    y={fz - 0.6}
                    textAnchor="middle"
                    fill="#FAF9F6"
                    fontSize="2.7"
                    fontWeight="700"
                  >
                    Flat {unitNo}
                  </text>
                  <text
                    x={fx}
                    y={fz + 2.2}
                    textAnchor="middle"
                    fill="#DDD5C7"
                    fontSize="2.0"
                    fontWeight="500"
                  >
                    {flat.bhk} · {flat.areaSqFt} sf
                  </text>
                </g>
              </g>
            );
          })}

          {showCamDot && (
            <g transform={`translate(${telemetry.xFt}, ${telemetry.zFt}) rotate(${coneDeg})`}>
              <path d="M 0 0 L -3.6 -7.6 A 8 8 0 0 1 3.6 -7.6 Z" fill="rgba(231, 188, 134, 0.48)" />
              <circle cx={0} cy={0} r={1.1} fill="#E7BC86" stroke="#18181B" strokeWidth={0.35} />
            </g>
          )}
        </svg>
      </div>

      <div className="popover-footer">
        <span className="popover-summary">{hoveredText}</span>
        {activeFloor >= 1 ? (
          <button
            type="button"
            className="tier-tab active"
            onClick={() => {
              onInspectIso(telemetry.flatId ?? 1);
              onClose();
            }}
          >
            Inspect Flat {getFlatUnitLabel(activeFloor, telemetry.flatId ?? 1)} in 3D Isometric
          </button>
        ) : (
          <span className="popover-legend-text">6 Retail Shops · 25&apos;11&quot;×10&apos;5&quot; Lobby · 24 Parking Slots</span>
        )}
      </div>
    </div>
  );
});
