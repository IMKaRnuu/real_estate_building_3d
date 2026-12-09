import React from 'react';
import {
  FIRST_FLOOR_OFFICES,
  FLATS,
  getFlatUnitLabel,
  getFloorShortLabel,
  GROUND_ROOMS,
  RoomRect,
  TYPICAL_CORE_RECTS,
  ViewMode,
} from '../data/buildingSpec';

interface MeasurementPanelProps {
  open: boolean;
  mode: ViewMode;
  activeFloor: number;
  selectedFlatId: number;
  activeRoomId: string | null;
  shiftLeft?: boolean;
  onClose: () => void;
  onEnterRoom: (flatId: number, roomId: string) => void;
  onInspectFlat: (flatId: number) => void;
  onTeleportPoint: (xFt: number, zFt: number) => void;
}

interface MeasureRow {
  id: string;
  label: string;
  dimLabel: string;
  active?: boolean;
  onClick?: () => void;
}

interface MeasureSection {
  title: string;
  rows: MeasureRow[];
}

export const MeasurementPanel: React.FC<MeasurementPanelProps> = React.memo(({
  open,
  mode,
  activeFloor,
  selectedFlatId,
  activeRoomId,
  shiftLeft = false,
  onClose,
  onEnterRoom,
  onInspectFlat,
  onTeleportPoint,
}) => {
  if (!open) return null;

  const displayFloor = activeFloor === 0 ? 10 : activeFloor;
  const flatSpec = FLATS.find((f) => f.id === selectedFlatId) ?? FLATS[0];
  const isFlatContext = (mode === 'isometric' || mode === 'walkthrough') && activeFloor >= 1;

  let headerTitle = '';
  let headerMeta = '';
  const sections: MeasureSection[] = [];

  if (isFlatContext) {
    const unitNo = getFlatUnitLabel(displayFloor, flatSpec.id);
    headerTitle = `Flat ${unitNo} Measurements`;
    headerMeta = `${flatSpec.bhk} · ${flatSpec.areaSqFt} sq. ft. Carpet · Click any row to step inside`;

    const mainRooms: RoomRect[] = [];
    const balconies: RoomRect[] = [];
    const bathsAndUtility: RoomRect[] = [];

    for (const r of flatSpec.rooms) {
      if (r.kind === 'balcony') {
        balconies.push(r);
      } else if (r.kind === 'bathroom' || r.kind === 'passage') {
        bathsAndUtility.push(r);
      } else {
        mainRooms.push(r);
      }
    }

    const toRow = (r: RoomRect): MeasureRow => ({
      id: r.id,
      label: r.label,
      dimLabel: r.dimLabel,
      active: mode === 'walkthrough' && activeRoomId === r.id,
      onClick: () => onEnterRoom(flatSpec.id, r.id),
    });

    if (mainRooms.length > 0) {
      sections.push({ title: 'Living, Kitchen & Bedrooms', rows: mainRooms.map(toRow) });
    }
    if (balconies.length > 0) {
      sections.push({ title: 'Balconies & Attached Terraces', rows: balconies.map(toRow) });
    }
    if (bathsAndUtility.length > 0) {
      sections.push({ title: 'Toilets & Internal Passage', rows: bathsAndUtility.map(toRow) });
    }
  } else if (activeFloor === 0) {
    headerTitle = 'Ground Floor Measurements';
    headerMeta = 'Shops 1–6 · Grand Lobby · 24 Parking Slots';

    const shops = GROUND_ROOMS.filter((r) => r.kind === 'shop');
    const lobbyAndAmenity = GROUND_ROOMS.filter(
      (r) => r.kind === 'lobby' || r.kind === 'amenity' || r.kind === 'passage'
    );
    const parkingAndCore = GROUND_ROOMS.filter(
      (r) => r.kind === 'parking' || r.kind === 'lift' || r.kind === 'stair'
    );

    const toGroundRow = (r: RoomRect): MeasureRow => ({
      id: r.id,
      label: r.label,
      dimLabel: r.dimLabel,
      active: mode === 'walkthrough' && activeRoomId === r.id,
      onClick: () => onTeleportPoint((r.x1 + r.x2) / 2, (r.z1 + r.z2) / 2),
    });

    sections.push({ title: 'Front Retail Shops (1–6)', rows: shops.map(toGroundRow) });
    if (lobbyAndAmenity.length > 0) {
      sections.push({ title: 'Lobby, Society Office & Amenities', rows: lobbyAndAmenity.map(toGroundRow) });
    }
    if (parkingAndCore.length > 0) {
      sections.push({ title: 'Driveway, Parking & Cores', rows: parkingAndCore.map(toGroundRow) });
    }
  } else if (activeFloor === 1) {
    headerTitle = '1st Floor Measurements';
    headerMeta = '10 Commercial Offices + Flats 101–106';

    sections.push({
      title: 'Commercial Office Wing',
      rows: FIRST_FLOOR_OFFICES.map((o) => ({
        id: o.id,
        label: o.label,
        dimLabel: o.dimLabel,
        onClick: () => onTeleportPoint((o.x1 + o.x2) / 2, (o.z1 + o.z2) / 2),
      })),
    });

    sections.push({
      title: 'Residential Wing (Click for Room Sizes)',
      rows: FLATS.filter((f) => f.availableOnFirstFloor).map((f) => ({
        id: `fl1-u${f.id}`,
        label: `Flat ${getFlatUnitLabel(1, f.id)} · ${f.bhk}`,
        dimLabel: `${f.areaSqFt} sq. ft.`,
        onClick: () => onInspectFlat(f.id),
      })),
    });
  } else {
    headerTitle = `${getFloorShortLabel(activeFloor)} Plan Measurements`;
    headerMeta = `Flats ${activeFloor}01–${activeFloor}09 · Click any flat for room & balcony sizes`;

    sections.push({
      title: 'Residences on This Floor',
      rows: FLATS.map((f) => ({
        id: `fl-u${f.id}`,
        label: `Flat ${getFlatUnitLabel(activeFloor, f.id)} · ${f.bhk}`,
        dimLabel: `${f.areaSqFt} sq. ft.`,
        onClick: () => onInspectFlat(f.id),
      })),
    });

    sections.push({
      title: 'Common Core & Circulation',
      rows: TYPICAL_CORE_RECTS.filter((c) => c.kind !== 'shaft').map((c) => ({
        id: c.id,
        label: c.label,
        dimLabel: c.dimLabel,
      })),
    });
  }

  return (
    <aside
      id="measure-schedule-panel"
      className={shiftLeft ? 'pos-left' : undefined}
      role="region"
      aria-label="Architectural Plan Measurements"
    >
      <div className="measure-panel-header">
        <div className="measure-panel-headings">
          <div className="measure-panel-title">{headerTitle}</div>
          <div className="measure-panel-sub">{headerMeta}</div>
        </div>
        <button
          type="button"
          className="popover-close"
          onClick={onClose}
          aria-label="Hide measurements"
          title="Close measurements (D)"
        >
          &times;
        </button>
      </div>

      <div className="measure-panel-body">
        {sections.map((sec) => (
          <div key={sec.title} className="measure-section">
            <div className="measure-section-title">{sec.title}</div>
            <div className="measure-rows">
              {sec.rows.map((row) => (
                <button
                  key={row.id}
                  type="button"
                  className={`measure-row ${row.active ? 'active' : ''} ${row.onClick ? 'clickable' : ''}`}
                  onClick={row.onClick}
                  disabled={!row.onClick}
                >
                  <span className="measure-row-label">{row.label}</span>
                  <span className="measure-row-dim hud-mono">{row.dimLabel}</span>
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </aside>
  );
});
