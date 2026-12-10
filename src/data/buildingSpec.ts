// Gajvakra Heights, Karjat (Revised Brochure Edition — Ground + 12 Stories)
// RERA No. A51700004111 | By Gajvakra Realty Pvt. Ltd.
// All floor-plan coordinates are in feet (X: West -48 to East +48, Z: North -42 to South +42).
// 1 foot = 0.3048 meters.

export const FT = 0.3048;

export const BUILDING = {
  widthFt: 96, // 29.26 m (X: -48 to +48)
  depthFt: 84, // 25.60 m (Z: -42 to +42)
  halfWFt: 48,
  halfDFt: 42,
  groundH: 4.2, // Ground floor retail podium & 25'11"x10'5" grand lobby (Y: 0 -> 4.2m)
  firstH: 3.3, // First floor commercial offices + flats 101-106 (Y: 4.2 -> 7.5m)
  floorH: 2.9, // Typical residential slab-to-slab (~9'6", Y: 7.5 -> 39.4m)
  numTypicalFloors: 11, // Floors 2 through 12 (11 identical typical residential stories)
  minFloor: 0, // 0 = Ground Floor
  maxFloor: 12, // 12 = 12th Floor
  firstBaseY: 4.2,
  typicalBaseY: 7.5, // 4.2 + 3.3
  crownBaseY: 7.5 + 11 * 2.9, // 39.4 m
  crownH: 5.4, // Rooftop colonnade, pediments & solar terrace (~44.8 m total)
  eyeHeight: 5.5 * FT, // 5'6" = 1.6764 m human-eye-level camera height
  slabThickness: 0.16,
  extWallThickFt: 0.58,
  intWallThickFt: 0.38,
};

export function getFloorBaseY(floorNum: number): number {
  if (floorNum <= 0) return 0.18; // Ground floor finished plinth level
  if (floorNum === 1) return BUILDING.firstBaseY;
  const clamped = Math.max(2, Math.min(BUILDING.maxFloor, floorNum));
  return BUILDING.typicalBaseY + (clamped - 2) * BUILDING.floorH;
}

export function getFloorCeilingH(floorNum: number): number {
  if (floorNum <= 0) return BUILDING.groundH - 0.25;
  if (floorNum === 1) return BUILDING.firstH - 0.15;
  return BUILDING.floorH - 0.14;
}

export function getFloorShortLabel(floorNum: number): string {
  if (floorNum === 0) return 'Ground';
  if (floorNum === 1) return '1st Fl';
  return `${floorNum}th Fl`.replace('2th', '2nd').replace('3th', '3rd');
}

export function getFloorTabLabel(floorNum: number): string {
  if (floorNum === 0) return 'G';
  return `${floorNum}`;
}

export type RoomKind =
  | 'living'
  | 'kitchen'
  | 'bedroom'
  | 'master'
  | 'bathroom'
  | 'balcony'
  | 'passage'
  | 'lift'
  | 'stair'
  | 'shaft'
  | 'shop'
  | 'office'
  | 'lobby'
  | 'amenity'
  | 'parking';

export interface RoomRect {
  id: string;
  label: string;
  dimLabel: string;
  kind: RoomKind;
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  balconyEdge?: 'N' | 'S' | 'E' | 'W';
  hasDoorOn?: Array<{
    edge: 'N' | 'S' | 'E' | 'W';
    posFt: number; // position along that wall (X if N/S, Z if E/W)
    widthFt?: number;
    swing?: 'in' | 'out';
    openAngle?: number;
  }>;
  hasWindowOn?: Array<{
    edge: 'N' | 'S' | 'E' | 'W';
    fromFt: number;
    toFt: number;
    sliding?: boolean; // Full-height French sliding door vs sill window
  }>;
}

export interface WallOpening {
  offsetFt: number; // Center offset from wall start (in feet)
  widthFt: number;
  kind: 'door' | 'open' | 'window' | 'french';
  swingDir?: 1 | -1; // Door leaf swing side
  hingeEnd?: 'start' | 'end';
  openAngle?: number; // Radians open (default ~0.85 rad for isometric readability)
}

export interface WallSegmentSpec {
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  exterior?: boolean;
  thickFt?: number;
  glassPartition?: boolean;
  openings?: WallOpening[];
}

export interface FlatSpec {
  id: number; // 1..9
  code: string; // 'Unit 1' .. 'Unit 9'
  bhk: '1 BHK' | '2 BHK' | '3 BHK';
  areaSqFt: number;
  availableOnFirstFloor: boolean; // Units 1-6 exist on 1st floor (101-106)
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  entryX: number;
  entryZ: number;
  entryFace: 'N' | 'S' | 'E' | 'W';
  accentColor: string;
  rooms: RoomRect[];
  walls: WallSegmentSpec[];
}

export function getFlatUnitLabel(floorNum: number, unitId: number): string {
  const fl = Math.max(1, Math.min(12, floorNum));
  return `${fl}${String(unitId).padStart(2, '0')}`;
}

// ============================================================================
// CORE CIRCULATION & SHAFTS (Typical Floors 2-12 & 1st Floor Residential Wing)
// ============================================================================
export const TYPICAL_CORE_RECTS: RoomRect[] = [
  // L-Shaped 5'0" Wide Central Passage
  {
    id: 'passage-upper',
    label: "5'0\" Residential Passage (Upper)",
    dimLabel: "5'0\" Wide",
    kind: 'passage',
    x1: -29,
    z1: -18,
    x2: 24,
    z2: -13,
  },
  {
    id: 'passage-vertical',
    label: "5'0\" Residential Passage (East)",
    dimLabel: "5'0\" Wide",
    kind: 'passage',
    x1: 19,
    z1: -13,
    x2: 24,
    z2: 20,
  },
  {
    id: 'passage-lower',
    label: "5'0\" South Lobby Passage",
    dimLabel: "5'0\" Wide",
    kind: 'passage',
    x1: -6,
    z1: 15,
    x2: 19,
    z2: 20,
  },
  // Two Passenger/Service Lifts (24-hr backup) & Two Dog-Legged Staircases
  {
    id: 'lift-1',
    label: 'Elevator Core 1 (24-Hr Backup)',
    dimLabel: "7'0\" × 8'0\"",
    kind: 'lift',
    x1: -10,
    z1: -12,
    x2: -3,
    z2: -4,
  },
  {
    id: 'stair-1',
    label: 'North Dog-Legged Staircase (UP)',
    dimLabel: "11'0\" × 10'0\"",
    kind: 'stair',
    x1: -3,
    z1: -12,
    x2: 8,
    z2: -2,
  },
  {
    id: 'shaft-center',
    label: 'Central Light & Ventilation Shaft',
    dimLabel: "9'0\" × 14'0\"",
    kind: 'shaft',
    x1: 9,
    z1: -12,
    x2: 18,
    z2: 2,
  },
  {
    id: 'lift-2',
    label: 'Elevator Core 2 (Stretcher/Service)',
    dimLabel: "7'0\" × 8'6\"",
    kind: 'lift',
    x1: -10,
    z1: 4,
    x2: -3,
    z2: 13,
  },
  {
    id: 'stair-2',
    label: 'South Dog-Legged Staircase (UP)',
    dimLabel: "11'0\" × 10'0\"",
    kind: 'stair',
    x1: -3,
    z1: 3,
    x2: 8,
    z2: 14,
  },
  {
    id: 'duct-south',
    label: 'Fire & MEP Service Duct',
    dimLabel: "8'0\" × 9'0\"",
    kind: 'shaft',
    x1: 9,
    z1: 4,
    x2: 18,
    z2: 13,
  },
];

// ============================================================================
// EXACT 9 FLATS PER TYPICAL FLOOR (Units 1-9 | Brochure Pages 6-10)
// Unit 1 (Flats 101-1201, highlighted at Flat 1001) matches Isometric_Apartment_Floor_Plan.png!
// ============================================================================
export const FLATS: FlatSpec[] = [
  // --------------------------------------------------------------------------
  // UNIT 1 (Flats 101–1201 — 2 BHK | Exact wall-for-wall match to Isometric_Apartment_Floor_Plan.png)
  // Living 17'9"x9'10", Kitchen 12'10"x7'11", Bed 12'6"x9'0", M.Bed 13'9"x9'0", 2 Toilets, ATs + 4'11" Balcony
  // --------------------------------------------------------------------------
  {
    id: 1,
    code: 'Unit 1',
    bhk: '2 BHK',
    areaSqFt: 667,
    availableOnFirstFloor: true,
    x1: -48,
    z1: -13,
    x2: -12,
    z2: 17,
    entryX: -27.2,
    entryZ: -13,
    entryFace: 'N',
    accentColor: '#8BB5A6',
    rooms: [
      {
        id: 'u1-bal',
        label: "4'11\" West Balcony",
        dimLabel: "4'11\" × 9'10\"",
        kind: 'balcony',
        balconyEdge: 'W',
        x1: -48,
        z1: -13,
        x2: -43.1,
        z2: -3.1,
      },
      {
        id: 'u1-liv',
        label: 'Living & Dining',
        dimLabel: "17'9\" × 9'10\"",
        kind: 'living',
        x1: -43.1,
        z1: -13,
        x2: -25.3,
        z2: -3.1,
      },
      {
        id: 'u1-kit',
        label: 'Modular Kitchen',
        dimLabel: "12'10\" × 7'11\"",
        kind: 'kitchen',
        x1: -25.3,
        z1: -12.6,
        x2: -12.5,
        z2: -4.6,
      },
      {
        id: 'u1-at1',
        label: "2'6\" Attached Terrace",
        dimLabel: "2'6\" × 9'0\"",
        kind: 'balcony',
        balconyEdge: 'W',
        x1: -48,
        z1: -3.1,
        x2: -45.5,
        z2: 6.2,
      },
      {
        id: 'u1-bed',
        label: 'Bedroom',
        dimLabel: "12'6\" × 9'0\"",
        kind: 'bedroom',
        x1: -45.5,
        z1: -3.1,
        x2: -33.0,
        z2: 6.2,
      },
      {
        id: 'u1-at2',
        label: "2'6\" Attached Terrace",
        dimLabel: "2'6\" × 9'0\"",
        kind: 'balcony',
        balconyEdge: 'W',
        x1: -48,
        z1: 6.2,
        x2: -45.5,
        z2: 16.5,
      },
      {
        id: 'u1-mbed',
        label: 'Master Bedroom',
        dimLabel: "13'9\" × 9'0\"",
        kind: 'master',
        x1: -45.5,
        z1: 6.2,
        x2: -31.7,
        z2: 16.5,
      },
      {
        id: 'u1-hall',
        label: 'Internal Passage',
        dimLabel: "4'0\" × 19'0\"",
        kind: 'passage',
        x1: -31.7,
        z1: -3.1,
        x2: -27.5,
        z2: 16.5,
      },
      {
        id: 'u1-t1',
        label: 'Common Toilet',
        dimLabel: "3'11\" × 8'1\"",
        kind: 'bathroom',
        x1: -27.5,
        z1: -3.1,
        x2: -23.3,
        z2: 5.5,
      },
      {
        id: 'u1-t2',
        label: 'Master Toilet',
        dimLabel: "3'11\" × 7'11\"",
        kind: 'bathroom',
        x1: -27.5,
        z1: 5.5,
        x2: -23.3,
        z2: 14.5,
      },
    ],
    // EXPLICIT ARCHITECTURAL WALLS MATCHING Isometric_Apartment_Floor_Plan.png
    walls: [
      // North perimeter wall of Balcony + Living (with foyer inset + hinged main entrance door!)
      { x1: -48, z1: -13, x2: -29.0, z2: -13, exterior: true },
      { x1: -29.0, z1: -13, x2: -29.0, z2: -14.2, exterior: true },
      {
        x1: -29.0,
        z1: -13.6,
        x2: -25.4,
        z2: -13.6,
        exterior: true,
        // Hinged on the east jamb and opened ~88 deg so the leaf parks flat against it,
        // instead of standing diagonally across the living room's north-east corner.
        openings: [{ offsetFt: 1.8, widthFt: 3.1, kind: 'door', swingDir: 1, hingeEnd: 'end', openAngle: 1.53 }],
      },
      { x1: -25.4, z1: -14.2, x2: -25.4, z2: -12.6, exterior: true },
      // Kitchen North exterior wall (with wide sliding window above sink & hob)
      {
        x1: -25.4,
        z1: -12.6,
        x2: -12.5,
        z2: -12.6,
        exterior: true,
        openings: [{ offsetFt: 6.2, widthFt: 5.2, kind: 'window' }],
      },
      // Kitchen East exterior wall
      { x1: -12.5, z1: -12.6, x2: -12.5, z2: -4.6, exterior: true },
      // Kitchen South wall returning to Toilets
      { x1: -12.5, z1: -4.6, x2: -23.3, z2: -4.6, exterior: true },
      // East shaft wall of Toilet 1 & Toilet 2 (with frosted ventilation windows)
      {
        x1: -23.3,
        z1: -4.6,
        x2: -23.3,
        z2: 14.5,
        exterior: true,
        openings: [
          { offsetFt: 6.2, widthFt: 2.2, kind: 'window' },
          { offsetFt: 14.2, widthFt: 2.2, kind: 'window' },
        ],
      },
      // Toilet 2 South return wall to Master Bedroom
      { x1: -23.3, z1: 14.5, x2: -27.5, z2: 14.5, exterior: true },
      { x1: -27.5, z1: 14.5, x2: -27.5, z2: 16.5, exterior: true },
      // Master Bedroom South exterior wall
      { x1: -27.5, z1: 16.5, x2: -48.0, z2: 16.5, exterior: true },
      // West Balcony / AT outer parapet & sliding window facade
      {
        x1: -48.0,
        z1: -13.0,
        x2: -48.0,
        z2: -3.1,
        exterior: true,
        openings: [{ offsetFt: 5.0, widthFt: 7.4, kind: 'french' }],
      },
      {
        x1: -48.0,
        z1: -3.1,
        x2: -48.0,
        z2: 6.2,
        exterior: true,
        openings: [{ offsetFt: 4.65, widthFt: 7.0, kind: 'french' }],
      },
      {
        x1: -48.0,
        z1: 6.2,
        x2: -48.0,
        z2: 16.5,
        exterior: true,
        openings: [{ offsetFt: 5.15, widthFt: 7.4, kind: 'french' }],
      },
      // Living <-> West Balcony French sliding wall
      {
        x1: -43.1,
        z1: -13.0,
        x2: -43.1,
        z2: -3.1,
        openings: [{ offsetFt: 5.0, widthFt: 7.2, kind: 'french' }],
      },
      // Bedroom <-> AT1 & M.Bedroom <-> AT2 French sliding walls
      {
        x1: -45.5,
        z1: -3.1,
        x2: -45.5,
        z2: 6.2,
        openings: [{ offsetFt: 4.65, widthFt: 6.8, kind: 'french' }],
      },
      {
        x1: -45.5,
        z1: 6.2,
        x2: -45.5,
        z2: 16.5,
        openings: [{ offsetFt: 5.15, widthFt: 7.2, kind: 'french' }],
      },
      // Living / Bedroom divider wall
      { x1: -48.0, z1: -3.1, x2: -32.2, z2: -3.1 },
      // Bedroom East partition wall (with open hinged bedroom door into hallway!)
      {
        x1: -32.2,
        z1: -3.1,
        x2: -32.2,
        z2: 6.2,
        openings: [{ offsetFt: 4.4, widthFt: 2.9, kind: 'door', swingDir: 1, hingeEnd: 'start', openAngle: 0.9 }],
      },
      // Bedroom / Master Bedroom divider wall (runs all the way across AT1/AT2)
      { x1: -48.0, z1: 6.2, x2: -32.2, z2: 6.2 },
      // Toilet 1 & Toilet 2 West partition wall (with two open hinged bathroom doors!)
      {
        x1: -27.5,
        z1: -4.6,
        x2: -27.5,
        z2: 14.5,
        openings: [
          { offsetFt: 6.0, widthFt: 2.5, kind: 'door', swingDir: 1, hingeEnd: 'end', openAngle: 0.85 },
          { offsetFt: 14.2, widthFt: 2.5, kind: 'door', swingDir: 1, hingeEnd: 'end', openAngle: 0.85 },
        ],
      },
      // Toilet 1 North wall & Toilet 1/2 shared divider wall
      { x1: -27.5, z1: -4.6, x2: -23.3, z2: -4.6 },
      { x1: -27.5, z1: 5.5, x2: -23.3, z2: 5.5 },
    ],
  },

  // --------------------------------------------------------------------------
  // UNIT 2 (Flats 102–1202 — 1 BHK, North-West Corner, Page 7 top)
  // Living 9'10"x15'9", Kitchen 8'10"x7'1", M.Bed 11'10"x9'0", 2 Toilets (8'6"x3'11" & 3'11"x7'11")
  // --------------------------------------------------------------------------
  {
    id: 2,
    code: 'Unit 2',
    bhk: '1 BHK',
    areaSqFt: 452,
    availableOnFirstFloor: true,
    x1: -48,
    z1: -42,
    x2: -24,
    z2: -18,
    entryX: -24,
    entryZ: -20.5,
    entryFace: 'E',
    accentColor: '#D4A36A',
    rooms: [
      {
        id: 'u2-at-w',
        label: "2'6\" West AT",
        dimLabel: "2'6\" × 15'9\"",
        kind: 'balcony',
        balconyEdge: 'W',
        x1: -48,
        z1: -34,
        x2: -45.5,
        z2: -18,
      },
      {
        id: 'u2-liv',
        label: 'Living Room',
        dimLabel: "9'10\" × 15'9\"",
        kind: 'living',
        x1: -45.5,
        z1: -34,
        x2: -35.5,
        z2: -18,
      },
      {
        id: 'u2-kit',
        label: 'Kitchen',
        dimLabel: "8'10\" × 7'1\"",
        kind: 'kitchen',
        x1: -35.5,
        z1: -25.5,
        x2: -24,
        z2: -18,
      },
      {
        id: 'u2-at-n',
        label: "2'6\" North AT",
        dimLabel: "2'6\" × 11'10\"",
        kind: 'balcony',
        balconyEdge: 'N',
        x1: -45.5,
        z1: -42,
        x2: -33.5,
        z2: -39.5,
      },
      {
        id: 'u2-mbed',
        label: 'Master Bedroom',
        dimLabel: "11'10\" × 9'0\"",
        kind: 'master',
        x1: -45.5,
        z1: -39.5,
        x2: -33.5,
        z2: -30.5,
      },
      {
        id: 'u2-t1',
        label: 'Common Toilet',
        dimLabel: "8'6\" × 3'11\"",
        kind: 'bathroom',
        x1: -33.5,
        z1: -30.5,
        x2: -24,
        z2: -25.5,
      },
      {
        id: 'u2-t2',
        label: 'Attached Toilet',
        dimLabel: "3'11\" × 7'11\"",
        kind: 'bathroom',
        x1: -33.5,
        z1: -39.5,
        x2: -24,
        z2: -30.5,
      },
    ],
    walls: [
      {
        x1: -48,
        z1: -42,
        x2: -24,
        z2: -42,
        exterior: true,
        openings: [{ offsetFt: 8.5, widthFt: 9.0, kind: 'french' }],
      },
      {
        x1: -48,
        z1: -42,
        x2: -48,
        z2: -18,
        exterior: true,
        openings: [{ offsetFt: 16.0, widthFt: 9.5, kind: 'french' }],
      },
      { x1: -48, z1: -18, x2: -24, z2: -18, exterior: true },
      {
        x1: -24,
        z1: -42,
        x2: -24,
        z2: -18,
        exterior: true,
        openings: [{ offsetFt: 21.5, widthFt: 3.1, kind: 'door', swingDir: -1, hingeEnd: 'end', openAngle: 0.85 }],
      },
      {
        x1: -45.5,
        z1: -34,
        x2: -45.5,
        z2: -18,
        openings: [{ offsetFt: 8.0, widthFt: 8.5, kind: 'french' }],
      },
      {
        x1: -45.5,
        z1: -39.5,
        x2: -33.5,
        z2: -39.5,
        openings: [{ offsetFt: 6.0, widthFt: 7.0, kind: 'french' }],
      },
      {
        x1: -45.5,
        z1: -30.5,
        x2: -33.5,
        z2: -30.5,
        openings: [{ offsetFt: 9.8, widthFt: 2.8, kind: 'door', swingDir: -1, hingeEnd: 'end', openAngle: 0.8 }],
      },
      {
        x1: -35.5,
        z1: -25.5,
        x2: -24,
        z2: -25.5,
        openings: [{ offsetFt: 2.2, widthFt: 3.4, kind: 'open' }],
      },
      {
        x1: -33.5,
        z1: -39.5,
        x2: -33.5,
        z2: -25.5,
        openings: [
          { offsetFt: 5.5, widthFt: 2.4, kind: 'door', swingDir: 1, hingeEnd: 'start', openAngle: 0.75 },
          { offsetFt: 11.5, widthFt: 2.4, kind: 'door', swingDir: 1, hingeEnd: 'start', openAngle: 0.75 },
        ],
      },
      { x1: -33.5, z1: -30.5, x2: -24, z2: -30.5 },
    ],
  },

  // --------------------------------------------------------------------------
  // UNIT 3 (Flats 103–1203 — 1 BHK, North-Center-West, Page 7 bottom)
  // Living 9'10"x15'7", Kitchen 7'1"x8'10", M.Bed 9'0"x11'10", 2 Toilets (7'11"x3'11" & 8'2"x3'11")
  // --------------------------------------------------------------------------
  {
    id: 3,
    code: 'Unit 3',
    bhk: '1 BHK',
    areaSqFt: 452,
    availableOnFirstFloor: true,
    x1: -24,
    z1: -42,
    x2: -2,
    z2: -18,
    entryX: -18.5,
    entryZ: -18,
    entryFace: 'S',
    accentColor: '#D4A36A',
    rooms: [
      {
        id: 'u3-at',
        label: "2'6\" North Attached Terrace",
        dimLabel: "2'6\" × 22'0\"",
        kind: 'balcony',
        balconyEdge: 'N',
        x1: -24,
        z1: -42,
        x2: -2,
        z2: -39.5,
      },
      {
        id: 'u3-liv',
        label: 'Living Room',
        dimLabel: "9'10\" × 15'7\"",
        kind: 'living',
        x1: -24,
        z1: -39.5,
        x2: -14,
        z2: -18,
      },
      {
        id: 'u3-kit',
        label: 'Kitchen',
        dimLabel: "7'1\" × 8'10\"",
        kind: 'kitchen',
        x1: -14,
        z1: -39.5,
        x2: -7,
        z2: -30,
      },
      {
        id: 'u3-mbed',
        label: 'Master Bedroom',
        dimLabel: "9'0\" × 11'10\"",
        kind: 'master',
        x1: -11,
        z1: -30,
        x2: -2,
        z2: -18,
      },
      {
        id: 'u3-t1',
        label: 'Common Toilet',
        dimLabel: "7'11\" × 3'11\"",
        kind: 'bathroom',
        x1: -14,
        z1: -26,
        x2: -11,
        z2: -18,
      },
      {
        id: 'u3-t2',
        label: 'Attached Toilet',
        dimLabel: "8'2\" × 3'11\"",
        kind: 'bathroom',
        x1: -7,
        z1: -39.5,
        x2: -2,
        z2: -30,
      },
    ],
    walls: [
      {
        x1: -24,
        z1: -42,
        x2: -2,
        z2: -42,
        exterior: true,
        openings: [
          { offsetFt: 5.0, widthFt: 7.0, kind: 'french' },
          { offsetFt: 14.5, widthFt: 6.5, kind: 'french' },
        ],
      },
      {
        x1: -24,
        z1: -18,
        x2: -2,
        z2: -18,
        exterior: true,
        openings: [{ offsetFt: 5.2, widthFt: 3.1, kind: 'door', swingDir: -1, hingeEnd: 'start', openAngle: 0.9 }],
      },
      { x1: -2, z1: -42, x2: -2, z2: -18, exterior: true },
      {
        x1: -24,
        z1: -39.5,
        x2: -2,
        z2: -39.5,
        openings: [
          { offsetFt: 5.0, widthFt: 6.8, kind: 'french' },
          { offsetFt: 13.5, widthFt: 4.5, kind: 'window' },
        ],
      },
      {
        x1: -14,
        z1: -39.5,
        x2: -14,
        z2: -18,
        openings: [
          { offsetFt: 5.5, widthFt: 3.4, kind: 'open' },
          { offsetFt: 12.2, widthFt: 2.8, kind: 'door', swingDir: 1, hingeEnd: 'start', openAngle: 0.85 },
          { offsetFt: 17.5, widthFt: 2.4, kind: 'door', swingDir: 1, hingeEnd: 'end', openAngle: 0.75 },
        ],
      },
      {
        x1: -14,
        z1: -30,
        x2: -2,
        z2: -30,
        openings: [{ offsetFt: 9.2, widthFt: 2.4, kind: 'door', swingDir: -1, hingeEnd: 'end', openAngle: 0.75 }],
      },
      { x1: -7, z1: -39.5, x2: -7, z2: -30 },
      { x1: -11, z1: -30, x2: -11, z2: -18 },
    ],
  },

  // --------------------------------------------------------------------------
  // UNIT 4 (Flats 104–1204 — 2 BHK, North-Center-East, Page 9 top)
  // Living 9'10"x19'8", Kitchen 8'1"x9'6", Bed 8'10"x11'2", M.Bed 11'4"x12'8", 2 Toilets
  // --------------------------------------------------------------------------
  {
    id: 4,
    code: 'Unit 4',
    bhk: '2 BHK',
    areaSqFt: 632,
    availableOnFirstFloor: true,
    x1: -2,
    z1: -42,
    x2: 24,
    z2: -18,
    entryX: 3.5,
    entryZ: -18,
    entryFace: 'S',
    accentColor: '#8BB5A6',
    rooms: [
      {
        id: 'u4-at',
        label: "2'6\" North Attached Terrace",
        dimLabel: "2'6\" × 26'0\"",
        kind: 'balcony',
        balconyEdge: 'N',
        x1: -2,
        z1: -42,
        x2: 24,
        z2: -39.5,
      },
      {
        id: 'u4-liv',
        label: 'Living & Dining',
        dimLabel: "9'10\" × 19'8\"",
        kind: 'living',
        x1: -2,
        z1: -39.5,
        x2: 8,
        z2: -18,
      },
      {
        id: 'u4-kit',
        label: 'Kitchen',
        dimLabel: "8'1\" × 9'6\"",
        kind: 'kitchen',
        x1: 8,
        z1: -39.5,
        x2: 16,
        z2: -30,
      },
      {
        id: 'u4-bed',
        label: 'Bedroom',
        dimLabel: "8'10\" × 11'2\"",
        kind: 'bedroom',
        x1: 16,
        z1: -39.5,
        x2: 24,
        z2: -28,
      },
      {
        id: 'u4-t1',
        label: 'Common Toilet',
        dimLabel: "9'6\" × 3'11\"",
        kind: 'bathroom',
        x1: 8,
        z1: -30,
        x2: 12.5,
        z2: -22.5,
      },
      {
        id: 'u4-mbed',
        label: 'Master Bedroom',
        dimLabel: "11'4\" × 12'8\"",
        kind: 'master',
        x1: 12.5,
        z1: -28,
        x2: 24,
        z2: -18,
      },
      {
        id: 'u4-t2',
        label: 'Master Toilet',
        dimLabel: "8'1\" × 3'11\"",
        kind: 'bathroom',
        x1: 8,
        z1: -22.5,
        x2: 12.5,
        z2: -18,
      },
    ],
    walls: [
      {
        x1: -2,
        z1: -42,
        x2: 24,
        z2: -42,
        exterior: true,
        openings: [
          { offsetFt: 5.0, widthFt: 7.0, kind: 'french' },
          { offsetFt: 20.0, widthFt: 6.5, kind: 'french' },
        ],
      },
      {
        x1: -2,
        z1: -18,
        x2: 24,
        z2: -18,
        exterior: true,
        openings: [{ offsetFt: 5.0, widthFt: 3.1, kind: 'door', swingDir: -1, hingeEnd: 'start', openAngle: 0.9 }],
      },
      { x1: 24, z1: -42, x2: 24, z2: -18, exterior: true },
      {
        x1: -2,
        z1: -39.5,
        x2: 24,
        z2: -39.5,
        openings: [
          { offsetFt: 5.0, widthFt: 7.0, kind: 'french' },
          { offsetFt: 14.0, widthFt: 4.4, kind: 'window' },
          { offsetFt: 22.0, widthFt: 5.5, kind: 'french' },
        ],
      },
      {
        x1: 8,
        z1: -39.5,
        x2: 8,
        z2: -18,
        openings: [
          { offsetFt: 5.2, widthFt: 3.4, kind: 'open' },
          { offsetFt: 13.0, widthFt: 2.4, kind: 'door', swingDir: 1, hingeEnd: 'start', openAngle: 0.8 },
        ],
      },
      {
        x1: 16,
        z1: -39.5,
        x2: 16,
        z2: -28,
        openings: [{ offsetFt: 9.2, widthFt: 2.8, kind: 'door', swingDir: 1, hingeEnd: 'end', openAngle: 0.8 }],
      },
      {
        x1: 8,
        z1: -28,
        x2: 24,
        z2: -28,
        openings: [{ offsetFt: 6.5, widthFt: 2.8, kind: 'door', swingDir: 1, hingeEnd: 'start', openAngle: 0.8 }],
      },
      {
        x1: 12.5,
        z1: -28,
        x2: 12.5,
        z2: -18,
        openings: [{ offsetFt: 7.5, widthFt: 2.4, kind: 'door', swingDir: -1, hingeEnd: 'end', openAngle: 0.8 }],
      },
      { x1: 8, z1: -22.5, x2: 12.5, z2: -22.5 },
    ],
  },

  // --------------------------------------------------------------------------
  // UNIT 5 (Flats 105–1205 — 2 BHK, North-East Corner, Page 8 bottom)
  // Living 16'7"x9'10", Kitchen 9'4"x10'4", Bed 11'4"x9'0", M.Bed 12'2"x9'8", 2 Toilets
  // --------------------------------------------------------------------------
  {
    id: 5,
    code: 'Unit 5',
    bhk: '2 BHK',
    areaSqFt: 632,
    availableOnFirstFloor: true,
    x1: 24,
    z1: -42,
    x2: 48,
    z2: -13,
    entryX: 24,
    entryZ: -16,
    entryFace: 'W',
    accentColor: '#8BB5A6',
    rooms: [
      {
        id: 'u5-at-e',
        label: "2'6\" East Attached Terrace",
        dimLabel: "2'6\" × 29'0\"",
        kind: 'balcony',
        balconyEdge: 'E',
        x1: 45.5,
        z1: -42,
        x2: 48,
        z2: -13,
      },
      {
        id: 'u5-mbed',
        label: 'Master Bedroom',
        dimLabel: "12'2\" × 9'8\"",
        kind: 'master',
        x1: 33,
        z1: -42,
        x2: 45.5,
        z2: -32,
      },
      {
        id: 'u5-t2',
        label: 'Master Toilet',
        dimLabel: "3'11\" × 7'11\"",
        kind: 'bathroom',
        x1: 24,
        z1: -42,
        x2: 33,
        z2: -35,
      },
      {
        id: 'u5-bed',
        label: 'Bedroom',
        dimLabel: "11'4\" × 9'0\"",
        kind: 'bedroom',
        x1: 33,
        z1: -32,
        x2: 45.5,
        z2: -23,
      },
      {
        id: 'u5-t1',
        label: 'Common Toilet',
        dimLabel: "3'11\" × 7'7\"",
        kind: 'bathroom',
        x1: 24,
        z1: -35,
        x2: 30,
        z2: -25,
      },
      {
        id: 'u5-kit',
        label: 'Kitchen',
        dimLabel: "9'4\" × 10'4\"",
        kind: 'kitchen',
        x1: 24,
        z1: -25,
        x2: 33,
        z2: -13,
      },
      {
        id: 'u5-liv',
        label: 'Living & Dining',
        dimLabel: "16'7\" × 9'10\"",
        kind: 'living',
        x1: 33,
        z1: -23,
        x2: 45.5,
        z2: -13,
      },
    ],
    walls: [
      { x1: 24, z1: -42, x2: 48, z2: -42, exterior: true },
      {
        x1: 48,
        z1: -42,
        x2: 48,
        z2: -13,
        exterior: true,
        openings: [
          { offsetFt: 5.5, widthFt: 7.0, kind: 'french' },
          { offsetFt: 15.0, widthFt: 6.5, kind: 'french' },
          { offsetFt: 24.0, widthFt: 7.5, kind: 'french' },
        ],
      },
      { x1: 24, z1: -13, x2: 48, z2: -13, exterior: true },
      {
        x1: 24,
        z1: -42,
        x2: 24,
        z2: -13,
        exterior: true,
        openings: [{ offsetFt: 25.5, widthFt: 3.1, kind: 'door', swingDir: 1, hingeEnd: 'end', openAngle: 0.9 }],
      },
      {
        x1: 45.5,
        z1: -42,
        x2: 45.5,
        z2: -13,
        openings: [
          { offsetFt: 5.5, widthFt: 6.8, kind: 'french' },
          { offsetFt: 15.0, widthFt: 6.4, kind: 'french' },
          { offsetFt: 24.0, widthFt: 7.2, kind: 'french' },
        ],
      },
      {
        x1: 33,
        z1: -42,
        x2: 33,
        z2: -13,
        openings: [
          { offsetFt: 4.0, widthFt: 2.4, kind: 'door', swingDir: -1, hingeEnd: 'start', openAngle: 0.75 },
          { offsetFt: 15.0, widthFt: 2.8, kind: 'door', swingDir: 1, hingeEnd: 'start', openAngle: 0.8 },
          { offsetFt: 24.5, widthFt: 4.0, kind: 'open' },
        ],
      },
      { x1: 33, z1: -32, x2: 45.5, z2: -32 },
      { x1: 33, z1: -23, x2: 45.5, z2: -23 },
      { x1: 24, z1: -35, x2: 33, z2: -35 },
      { x1: 24, z1: -25, x2: 33, z2: -25 },
    ],
  },

  // --------------------------------------------------------------------------
  // UNIT 6 (Flats 106–1206 — Compact 1 BHK, Mid-East, Page 8 top)
  // Living 15'9"x9'10" + 4'9" Balcony, Kitchen 6'9"x10'0", Bed 12'0"x10'2", Bath 5'11"x3'7", WC 4'5"x2'11"
  // --------------------------------------------------------------------------
  {
    id: 6,
    code: 'Unit 6',
    bhk: '1 BHK',
    areaSqFt: 452,
    availableOnFirstFloor: true,
    x1: 24,
    z1: -13,
    x2: 48,
    z2: 3,
    entryX: 24,
    entryZ: -9.5,
    entryFace: 'W',
    accentColor: '#D4A36A',
    rooms: [
      {
        id: 'u6-bal',
        label: "4'9\" East Balcony",
        dimLabel: "4'9\" × 9'10\"",
        kind: 'balcony',
        balconyEdge: 'E',
        x1: 43.2,
        z1: -13,
        x2: 48,
        z2: -3,
      },
      {
        id: 'u6-liv',
        label: 'Living Room',
        dimLabel: "15'9\" × 9'10\"",
        kind: 'living',
        x1: 24,
        z1: -13,
        x2: 43.2,
        z2: -3,
      },
      {
        id: 'u6-kit',
        label: 'Kitchen',
        dimLabel: "6'9\" × 10'0\"",
        kind: 'kitchen',
        x1: 24,
        z1: -3,
        x2: 31,
        z2: 3,
      },
      {
        id: 'u6-bath',
        label: 'Bath & WC',
        dimLabel: "5'11\"×3'7\" / 4'5\"×2'11\"",
        kind: 'bathroom',
        x1: 31,
        z1: -3,
        x2: 36,
        z2: 3,
      },
      {
        id: 'u6-bed',
        label: 'Bedroom',
        dimLabel: "12'0\" × 10'2\"",
        kind: 'master',
        x1: 36,
        z1: -3,
        x2: 48,
        z2: 3,
      },
    ],
    walls: [
      { x1: 24, z1: -13, x2: 48, z2: -13, exterior: true },
      {
        x1: 48,
        z1: -13,
        x2: 48,
        z2: 3,
        exterior: true,
        openings: [
          { offsetFt: 5.0, widthFt: 7.0, kind: 'french' },
          { offsetFt: 13.0, widthFt: 4.2, kind: 'window' },
        ],
      },
      { x1: 24, z1: 3, x2: 48, z2: 3, exterior: true },
      {
        x1: 24,
        z1: -13,
        x2: 24,
        z2: 3,
        exterior: true,
        openings: [{ offsetFt: 3.5, widthFt: 3.1, kind: 'door', swingDir: 1, hingeEnd: 'start', openAngle: 0.9 }],
      },
      {
        x1: 43.2,
        z1: -13,
        x2: 43.2,
        z2: -3,
        openings: [{ offsetFt: 5.0, widthFt: 7.0, kind: 'french' }],
      },
      {
        x1: 24,
        z1: -3,
        x2: 48,
        z2: -3,
        openings: [
          { offsetFt: 4.0, widthFt: 3.2, kind: 'open' },
          { offsetFt: 9.5, widthFt: 2.3, kind: 'door', swingDir: 1, hingeEnd: 'start', openAngle: 0.75 },
          { offsetFt: 14.5, widthFt: 2.8, kind: 'door', swingDir: 1, hingeEnd: 'start', openAngle: 0.8 },
        ],
      },
      { x1: 31, z1: -3, x2: 31, z2: 3 },
      { x1: 36, z1: -3, x2: 36, z2: 3 },
    ],
  },

  // --------------------------------------------------------------------------
  // UNIT 7 (Flats 207–1207 — Compact 1 BHK, Lower-Mid-East, Mirrored South of Unit 6)
  // --------------------------------------------------------------------------
  {
    id: 7,
    code: 'Unit 7',
    bhk: '1 BHK',
    areaSqFt: 452,
    availableOnFirstFloor: false,
    x1: 24,
    z1: 3,
    x2: 48,
    z2: 19,
    entryX: 24,
    entryZ: 15.5,
    entryFace: 'W',
    accentColor: '#D4A36A',
    rooms: [
      {
        id: 'u7-kit',
        label: 'Kitchen',
        dimLabel: "6'9\" × 10'0\"",
        kind: 'kitchen',
        x1: 24,
        z1: 3,
        x2: 31,
        z2: 9,
      },
      {
        id: 'u7-bath',
        label: 'Bath & WC',
        dimLabel: "5'11\"×3'7\" / 4'5\"×2'11\"",
        kind: 'bathroom',
        x1: 31,
        z1: 3,
        x2: 36,
        z2: 9,
      },
      {
        id: 'u7-bed',
        label: 'Bedroom',
        dimLabel: "12'0\" × 10'2\"",
        kind: 'master',
        x1: 36,
        z1: 3,
        x2: 48,
        z2: 9,
      },
      {
        id: 'u7-liv',
        label: 'Living Room',
        dimLabel: "15'9\" × 9'10\"",
        kind: 'living',
        x1: 24,
        z1: 9,
        x2: 43.2,
        z2: 19,
      },
      {
        id: 'u7-bal',
        label: "4'9\" East Balcony",
        dimLabel: "4'9\" × 9'10\"",
        kind: 'balcony',
        balconyEdge: 'E',
        x1: 43.2,
        z1: 9,
        x2: 48,
        z2: 19,
      },
    ],
    walls: [
      { x1: 24, z1: 3, x2: 48, z2: 3, exterior: true },
      {
        x1: 48,
        z1: 3,
        x2: 48,
        z2: 19,
        exterior: true,
        openings: [
          { offsetFt: 3.0, widthFt: 4.2, kind: 'window' },
          { offsetFt: 11.0, widthFt: 7.0, kind: 'french' },
        ],
      },
      { x1: 24, z1: 19, x2: 48, z2: 19, exterior: true },
      {
        x1: 24,
        z1: 3,
        x2: 24,
        z2: 19,
        exterior: true,
        openings: [{ offsetFt: 12.5, widthFt: 3.1, kind: 'door', swingDir: 1, hingeEnd: 'end', openAngle: 0.9 }],
      },
      {
        x1: 43.2,
        z1: 9,
        x2: 43.2,
        z2: 19,
        openings: [{ offsetFt: 5.0, widthFt: 7.0, kind: 'french' }],
      },
      {
        x1: 24,
        z1: 9,
        x2: 48,
        z2: 9,
        openings: [
          { offsetFt: 4.0, widthFt: 3.2, kind: 'open' },
          { offsetFt: 9.5, widthFt: 2.3, kind: 'door', swingDir: -1, hingeEnd: 'start', openAngle: 0.75 },
          { offsetFt: 14.5, widthFt: 2.8, kind: 'door', swingDir: -1, hingeEnd: 'start', openAngle: 0.8 },
        ],
      },
      { x1: 31, z1: 3, x2: 31, z2: 9 },
      { x1: 36, z1: 3, x2: 36, z2: 9 },
    ],
  },

  // --------------------------------------------------------------------------
  // UNIT 8 (Flats 208–1208 — 3 BHK Luxury, South-East Corner, Page 10 top)
  // Living 11'10"x19'8" + 11'8"x6'7" Balcony, Kitchen 7'11"x11'10", Bed 9'6"x11'6",
  // M.Bed 13'4"x9'10", M.Bed 10'10"x13'4" + 3'11" Balcony, 3 Toilets
  // --------------------------------------------------------------------------
  {
    id: 8,
    code: 'Unit 8',
    bhk: '3 BHK',
    areaSqFt: 944,
    availableOnFirstFloor: false,
    x1: 0,
    z1: 20,
    x2: 48,
    z2: 42,
    entryX: 6.5,
    entryZ: 20,
    entryFace: 'N',
    accentColor: '#E8DEC8',
    rooms: [
      {
        id: 'u8-liv',
        label: 'Grand Living & Dining',
        dimLabel: "11'10\" × 19'8\"",
        kind: 'living',
        x1: 0,
        z1: 20,
        x2: 14,
        z2: 35.5,
      },
      {
        id: 'u8-bal-main',
        label: "6'7\" Grand Balcony",
        dimLabel: "11'8\" × 6'7\"",
        kind: 'balcony',
        balconyEdge: 'S',
        x1: 0,
        z1: 35.5,
        x2: 14,
        z2: 42,
      },
      {
        id: 'u8-kit',
        label: 'Modular Kitchen',
        dimLabel: "7'11\" × 11'10\"",
        kind: 'kitchen',
        x1: 14,
        z1: 20,
        x2: 23,
        z2: 32,
      },
      {
        id: 'u8-t1',
        label: 'Common Toilet',
        dimLabel: "8'6\" × 3'11\"",
        kind: 'bathroom',
        x1: 14,
        z1: 32,
        x2: 23,
        z2: 36.5,
      },
      {
        id: 'u8-bed',
        label: 'Guest Bedroom',
        dimLabel: "9'6\" × 11'6\"",
        kind: 'bedroom',
        x1: 23,
        z1: 20,
        x2: 33,
        z2: 31.5,
      },
      {
        id: 'u8-t2',
        label: 'Toilet 2',
        dimLabel: "3'11\" × 7'11\"",
        kind: 'bathroom',
        x1: 23,
        z1: 31.5,
        x2: 28,
        z2: 38.5,
      },
      {
        id: 'u8-mbed1',
        label: 'Master Suite 1',
        dimLabel: "13'4\" × 9'10\"",
        kind: 'master',
        x1: 33,
        z1: 20,
        x2: 45.5,
        z2: 30,
      },
      {
        id: 'u8-mbed2',
        label: 'Master Suite 2',
        dimLabel: "10'10\" × 13'4\"",
        kind: 'master',
        x1: 28,
        z1: 30,
        x2: 41.5,
        z2: 38.2,
      },
      {
        id: 'u8-t3',
        label: 'Master Toilet',
        dimLabel: "10'0\" × 3'11\"",
        kind: 'bathroom',
        x1: 41.5,
        z1: 30,
        x2: 45.5,
        z2: 38.2,
      },
      {
        id: 'u8-bal-s',
        label: "3'11\" South Balcony",
        dimLabel: "3'11\" Wide",
        kind: 'balcony',
        balconyEdge: 'S',
        x1: 14,
        z1: 38.2,
        x2: 45.5,
        z2: 42,
      },
      {
        id: 'u8-at-e',
        label: "2'6\" East AT",
        dimLabel: "2'6\" Wide",
        kind: 'balcony',
        balconyEdge: 'E',
        x1: 45.5,
        z1: 20,
        x2: 48,
        z2: 42,
      },
    ],
    walls: [
      {
        x1: 0,
        z1: 20,
        x2: 48,
        z2: 20,
        exterior: true,
        openings: [{ offsetFt: 6.5, widthFt: 3.3, kind: 'door', swingDir: 1, hingeEnd: 'start', openAngle: 0.9 }],
      },
      {
        x1: 48,
        z1: 20,
        x2: 48,
        z2: 42,
        exterior: true,
        openings: [{ offsetFt: 5.5, widthFt: 7.5, kind: 'french' }],
      },
      {
        x1: 0,
        z1: 42,
        x2: 48,
        z2: 42,
        exterior: true,
        openings: [
          { offsetFt: 7.0, widthFt: 9.5, kind: 'french' },
          { offsetFt: 34.5, widthFt: 9.0, kind: 'french' },
        ],
      },
      { x1: 0, z1: 20, x2: 0, z2: 42, exterior: true },
      {
        x1: 0,
        z1: 35.5,
        x2: 14,
        z2: 35.5,
        openings: [{ offsetFt: 7.0, widthFt: 9.5, kind: 'french' }],
      },
      {
        x1: 14,
        z1: 38.2,
        x2: 45.5,
        z2: 38.2,
        openings: [{ offsetFt: 20.5, widthFt: 8.5, kind: 'french' }],
      },
      {
        x1: 45.5,
        z1: 20,
        x2: 45.5,
        z2: 38.2,
        openings: [{ offsetFt: 5.0, widthFt: 7.0, kind: 'french' }],
      },
      {
        x1: 14,
        z1: 20,
        x2: 14,
        z2: 38.2,
        openings: [
          { offsetFt: 5.0, widthFt: 4.0, kind: 'open' },
          { offsetFt: 14.0, widthFt: 2.4, kind: 'door', swingDir: 1, hingeEnd: 'start', openAngle: 0.75 },
        ],
      },
      {
        x1: 23,
        z1: 20,
        x2: 23,
        z2: 38.2,
        openings: [
          { offsetFt: 6.0, widthFt: 2.9, kind: 'door', swingDir: 1, hingeEnd: 'start', openAngle: 0.8 },
          { offsetFt: 14.5, widthFt: 2.4, kind: 'door', swingDir: 1, hingeEnd: 'end', openAngle: 0.75 },
        ],
      },
      {
        x1: 33,
        z1: 20,
        x2: 33,
        z2: 30,
        openings: [{ offsetFt: 7.5, widthFt: 2.9, kind: 'door', swingDir: 1, hingeEnd: 'end', openAngle: 0.8 }],
      },
      {
        x1: 28,
        z1: 30,
        x2: 45.5,
        z2: 30,
        openings: [{ offsetFt: 4.5, widthFt: 2.9, kind: 'door', swingDir: 1, hingeEnd: 'start', openAngle: 0.8 }],
      },
      { x1: 14, z1: 32, x2: 23, z2: 32 },
      { x1: 28, z1: 30, x2: 28, z2: 38.2 },
      {
        x1: 41.5,
        z1: 30,
        x2: 41.5,
        z2: 38.2,
        openings: [{ offsetFt: 4.0, widthFt: 2.4, kind: 'door', swingDir: 1, hingeEnd: 'start', openAngle: 0.75 }],
      },
    ],
  },

  // --------------------------------------------------------------------------
  // UNIT 9 (Flats 209–1209 — 3 BHK Luxury, South-West Corner, Page 10 bottom)
  // Living 11'10"x19'8" + 6'7" South Balcony, Kitchen 7'11"x12'6", Bed 9'0"x12'2",
  // M.Bed 9'10"x13'4" + 4'7" Balcony, M.Bed 13'9"x9'10" + 5'5" West Balcony, 3 Toilets
  // --------------------------------------------------------------------------
  {
    id: 9,
    code: 'Unit 9',
    bhk: '3 BHK',
    areaSqFt: 925,
    availableOnFirstFloor: false,
    x1: -48,
    z1: 18,
    x2: 0,
    z2: 42,
    entryX: -6.5,
    entryZ: 18,
    entryFace: 'N',
    accentColor: '#E8DEC8',
    rooms: [
      {
        id: 'u9-bal-w',
        label: "5'5\" West Balcony",
        dimLabel: "5'5\" × 15'0\"",
        kind: 'balcony',
        balconyEdge: 'W',
        x1: -48,
        z1: 18,
        x2: -42.5,
        z2: 37.4,
      },
      {
        id: 'u9-mbed1',
        label: 'West Master Suite',
        dimLabel: "13'9\" × 9'10\"",
        kind: 'master',
        x1: -42.5,
        z1: 18,
        x2: -28.5,
        z2: 28.5,
      },
      {
        id: 'u9-t1',
        label: 'Master Toilet 1',
        dimLabel: "8'6\" × 3'11\"",
        kind: 'bathroom',
        x1: -42.5,
        z1: 28.5,
        x2: -38,
        z2: 37.4,
      },
      {
        id: 'u9-mbed2',
        label: 'South Master Suite',
        dimLabel: "9'10\" × 13'4\"",
        kind: 'master',
        x1: -38,
        z1: 28.5,
        x2: -24.5,
        z2: 37.4,
      },
      {
        id: 'u9-bal-s2',
        label: "4'7\" South Balcony",
        dimLabel: "4'7\" Wide",
        kind: 'balcony',
        balconyEdge: 'S',
        x1: -42.5,
        z1: 37.4,
        x2: -14,
        z2: 42,
      },
      {
        id: 'u9-bed',
        label: 'Bedroom',
        dimLabel: "9'0\" × 12'2\"",
        kind: 'bedroom',
        x1: -28.5,
        z1: 18,
        x2: -19,
        z2: 28.5,
      },
      {
        id: 'u9-t2',
        label: 'Toilet 2',
        dimLabel: "3'11\" × 9'10\"",
        kind: 'bathroom',
        x1: -24.5,
        z1: 28.5,
        x2: -19,
        z2: 37.4,
      },
      {
        id: 'u9-kit',
        label: 'Modular Kitchen',
        dimLabel: "7'11\" × 12'6\"",
        kind: 'kitchen',
        x1: -19,
        z1: 18,
        x2: -11.5,
        z2: 31.5,
      },
      {
        id: 'u9-t3',
        label: 'Common Toilet',
        dimLabel: "8'6\" × 3'11\"",
        kind: 'bathroom',
        x1: -19,
        z1: 31.5,
        x2: -11.5,
        z2: 37.4,
      },
      {
        id: 'u9-liv',
        label: 'Grand Living & Dining',
        dimLabel: "11'10\" × 19'8\"",
        kind: 'living',
        x1: -11.5,
        z1: 18,
        x2: 0,
        z2: 35.4,
      },
      {
        id: 'u9-bal-main',
        label: "6'7\" Grand Balcony",
        dimLabel: "11'6\" × 6'7\"",
        kind: 'balcony',
        balconyEdge: 'S',
        x1: -11.5,
        z1: 35.4,
        x2: 0,
        z2: 42,
      },
    ],
    walls: [
      {
        x1: -48,
        z1: 18,
        x2: 0,
        z2: 18,
        exterior: true,
        openings: [{ offsetFt: 41.5, widthFt: 3.3, kind: 'door', swingDir: 1, hingeEnd: 'end', openAngle: 0.9 }],
      },
      {
        x1: -48,
        z1: 18,
        x2: -48,
        z2: 42,
        exterior: true,
        openings: [{ offsetFt: 6.0, widthFt: 8.5, kind: 'french' }],
      },
      {
        x1: -48,
        z1: 42,
        x2: 0,
        z2: 42,
        exterior: true,
        openings: [
          { offsetFt: 16.5, widthFt: 9.0, kind: 'french' },
          { offsetFt: 42.0, widthFt: 9.2, kind: 'french' },
        ],
      },
      { x1: 0, z1: 18, x2: 0, z2: 42, exterior: true },
      {
        x1: -42.5,
        z1: 18,
        x2: -42.5,
        z2: 37.4,
        openings: [{ offsetFt: 5.2, widthFt: 7.5, kind: 'french' }],
      },
      {
        x1: -42.5,
        z1: 37.4,
        x2: -11.5,
        z2: 37.4,
        openings: [{ offsetFt: 11.2, widthFt: 8.2, kind: 'french' }],
      },
      {
        x1: -11.5,
        z1: 35.4,
        x2: 0,
        z2: 35.4,
        openings: [{ offsetFt: 5.75, widthFt: 8.8, kind: 'french' }],
      },
      {
        x1: -11.5,
        z1: 18,
        x2: -11.5,
        z2: 37.4,
        openings: [
          { offsetFt: 5.5, widthFt: 4.0, kind: 'open' },
          { offsetFt: 16.0, widthFt: 2.4, kind: 'door', swingDir: -1, hingeEnd: 'end', openAngle: 0.75 },
        ],
      },
      {
        x1: -19,
        z1: 18,
        x2: -19,
        z2: 37.4,
        openings: [
          { offsetFt: 7.5, widthFt: 2.8, kind: 'door', swingDir: -1, hingeEnd: 'end', openAngle: 0.8 },
        ],
      },
      {
        x1: -28.5,
        z1: 18,
        x2: -28.5,
        z2: 28.5,
        openings: [{ offsetFt: 7.5, widthFt: 2.8, kind: 'door', swingDir: -1, hingeEnd: 'end', openAngle: 0.8 }],
      },
      {
        x1: -42.5,
        z1: 28.5,
        x2: -19,
        z2: 28.5,
        openings: [{ offsetFt: 11.5, widthFt: 2.8, kind: 'door', swingDir: 1, hingeEnd: 'start', openAngle: 0.8 }],
      },
      {
        x1: -38,
        z1: 28.5,
        x2: -38,
        z2: 37.4,
        openings: [{ offsetFt: 4.0, widthFt: 2.4, kind: 'door', swingDir: -1, hingeEnd: 'start', openAngle: 0.75 }],
      },
      {
        x1: -24.5,
        z1: 28.5,
        x2: -24.5,
        z2: 37.4,
        openings: [{ offsetFt: 4.5, widthFt: 2.4, kind: 'door', swingDir: 1, hingeEnd: 'start', openAngle: 0.75 }],
      },
      { x1: -19, z1: 31.5, x2: -11.5, z2: 31.5 },
    ],
  },
];

// ============================================================================
// GROUND FLOOR LAYOUT (Brochure Page 4: 6 Shops, Lobby, Society Office, Activity Room, 24 Parking Slots)
// ============================================================================
export const GROUND_ROOMS: RoomRect[] = [
  // Front South Retail Wing (Shops 1 to 6)
  { id: 'shop-1', label: 'Shop-1', dimLabel: "10'0\" × 33'7\"", kind: 'shop', x1: -48, z1: 12, x2: -35, z2: 42 },
  { id: 'shop-2', label: 'Shop-2', dimLabel: "10'0\" × 35'8\"", kind: 'shop', x1: -35, z1: 12, x2: -22, z2: 42 },
  { id: 'shop-3', label: 'Shop-3', dimLabel: "10'0\" × 33'2\"", kind: 'shop', x1: -22, z1: 12, x2: -9, z2: 42 },
  { id: 'shop-4', label: 'Shop-4', dimLabel: "10'0\" × 35'2\"", kind: 'shop', x1: -9, z1: 12, x2: 4, z2: 42 },
  { id: 'shop-5', label: 'Shop-5 (Anchor)', dimLabel: "14'11\" × 48'8\"", kind: 'shop', x1: 4, z1: 10, x2: 26, z2: 42 },
  { id: 'shop-6', label: 'Shop-6 (Corner Anchor)', dimLabel: "14'8\" × 51'7\"", kind: 'shop', x1: 26, z1: 10, x2: 48, z2: 42 },

  // Grand Entrance Lobby & Society Facilities
  { id: 'g-lobby', label: 'Grand Entrance Lobby (Canopy)', dimLabel: "25'11\" × 10'5\"", kind: 'lobby', x1: 20, z1: -3, x2: 48, z2: 9 },
  { id: 'g-society', label: 'Society Office / Driver Room', dimLabel: "24'11\" × 9'4\"", kind: 'amenity', x1: -46, z1: -14, x2: -21, z2: -4 },
  { id: 'g-activity', label: 'Indoor Activity Room (Carrom & Chess)', dimLabel: "22'0\" × 12'0\"", kind: 'amenity', x1: -46, z1: -3, x2: -21, z2: 9 },
  { id: 'g-passage', label: "7'11\" Internal Ground Passage", dimLabel: "7'11\" Wide", kind: 'passage', x1: -21, z1: -14, x2: 20, z2: 10 },
  { id: 'g-lift-1', label: 'Elevator Core 1', dimLabel: "7'0\" × 8'0\"", kind: 'lift', x1: -10, z1: -12, x2: -3, z2: -4 },
  { id: 'g-stair-1', label: 'North Staircase (UP)', dimLabel: "11'0\" × 10'0\"", kind: 'stair', x1: -3, z1: -12, x2: 8, z2: -2 },
  { id: 'g-lift-2', label: 'Elevator Core 2', dimLabel: "7'0\" × 8'6\"", kind: 'lift', x1: -10, z1: 1, x2: -3, z2: 9 },
  { id: 'g-stair-2', label: 'South Staircase (UP)', dimLabel: "11'0\" × 10'0\"", kind: 'stair', x1: -3, z1: 1, x2: 8, z2: 9 },

  // Rear Stilt Parking Zone (Slots 1-14 under tower, Slots 15-24 on perimeter driveways)
  { id: 'g-parking-zone', label: 'Covered Stilt Parking (24 Slots)', dimLabel: "15'10\" Perimeter Driveway", kind: 'parking', x1: -48, z1: -42, x2: 48, z2: -15 },
];

// ============================================================================
// FIRST FLOOR COMMERCIAL WING (Brochure Page 5: 6'7" Passage + 10 Offices)
// Rear wing (z: -42..17) holds Flats 101 to 106 (Units 1-6)
// ============================================================================
export const FIRST_FLOOR_OFFICES: RoomRect[] = [
  { id: 'f1-comm-pass', label: "6'7\" Commercial Office Passage", dimLabel: "6'7\" Wide", kind: 'passage', x1: -48, z1: 18, x2: 48, z2: 24.6 },
  { id: 'off-1', label: 'Office-1', dimLabel: "19'2\" × 10'2\"", kind: 'office', x1: -48, z1: 24.6, x2: -38.4, z2: 42 },
  { id: 'off-2', label: 'Office-2', dimLabel: "9'8\" × 23'6\"", kind: 'office', x1: -38.4, z1: 24.6, x2: -28.8, z2: 42 },
  { id: 'off-3', label: 'Office-3', dimLabel: "10'10\" × 35'9\"", kind: 'office', x1: -28.8, z1: 24.6, x2: -19.2, z2: 42 },
  { id: 'off-4', label: 'Office-4', dimLabel: "9'2\" × 27'0\"", kind: 'office', x1: -19.2, z1: 24.6, x2: -9.6, z2: 42 },
  { id: 'off-5', label: 'Office-5', dimLabel: "9'0\" × 25'3\"", kind: 'office', x1: -9.6, z1: 24.6, x2: 0, z2: 42 },
  { id: 'off-6', label: 'Office-6', dimLabel: "10'6\" × 32'5\"", kind: 'office', x1: 0, z1: 24.6, x2: 9.6, z2: 42 },
  { id: 'off-7', label: 'Office-7', dimLabel: "10'4\" × 30'4\"", kind: 'office', x1: 9.6, z1: 24.6, x2: 19.2, z2: 42 },
  { id: 'off-8', label: 'Office-8', dimLabel: "9'2\" × 28'4\"", kind: 'office', x1: 19.2, z1: 24.6, x2: 28.8, z2: 42 },
  { id: 'off-9', label: 'Office-9', dimLabel: "8'10\" × 26'5\"", kind: 'office', x1: 28.8, z1: 24.6, x2: 38.4, z2: 42 },
  { id: 'off-10', label: 'Office-10', dimLabel: "9'8\" × 31'1\"", kind: 'office', x1: 38.4, z1: 24.6, x2: 48, z2: 42 },
];

// ============================================================================
// LIGHTING PRESETS — Crisp Non-Yellow Karjat Daylight Palette
// ============================================================================
export type SunPresetId = 'golden' | 'noon' | 'dusk';

export interface SunPreset {
  id: SunPresetId;
  label: string;
  timeLabel: string;
  sunPos: [number, number, number];
  sunColor: number;
  sunIntensity: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  skyTop: string;
  skyMid: string;
  skyHorizon: string;
  fogColor: number;
  fogDensity: number;
  exposure: number;
  interiorGlow: number;
  streetLampGlow: number;
}

export const SUN_PRESETS: Record<SunPresetId, SunPreset> = {
  golden: {
    id: 'golden',
    label: 'Golden Hour',
    timeLabel: 'Late afternoon',
    sunPos: [72, 27, 45],
    sunColor: 0xffe2bc,
    sunIntensity: 2.65,
    hemiSky: 0xc2defa,
    hemiGround: 0x868a82,
    hemiIntensity: 1.05,
    skyTop: '#2e63a8',
    skyMid: '#7cb2e0',
    skyHorizon: '#e1ecf6',
    fogColor: 0xb8b6aa,
    fogDensity: 0.0028,
    exposure: 1.02,
    interiorGlow: 0.65,
    streetLampGlow: 0.15,
  },
  noon: {
    id: 'noon',
    label: 'Crisp Noon',
    timeLabel: '12:30 PM IST',
    sunPos: [-22, 92, 34],
    sunColor: 0xffffff,
    sunIntensity: 2.65,
    hemiSky: 0xb8dcfa,
    hemiGround: 0x888f86,
    hemiIntensity: 1.12,
    skyTop: '#245ca6',
    skyMid: '#6faae0',
    skyHorizon: '#d9e8f5',
    fogColor: 0xd4e4f2,
    fogDensity: 0.0034,
    exposure: 1.04,
    interiorGlow: 0.45,
    streetLampGlow: 0.05,
  },
  dusk: {
    id: 'dusk',
    label: 'Blue Hour',
    timeLabel: '6:55 PM IST',
    sunPos: [-80, 14, 38],
    sunColor: 0xffd2ad,
    sunIntensity: 0.62,
    hemiSky: 0x627ea8,
    hemiGround: 0x3b3e45,
    hemiIntensity: 0.72,
    skyTop: '#162542',
    skyMid: '#3c537a',
    skyHorizon: '#b99386',
    fogColor: 0x4b5870,
    fogDensity: 0.0045,
    exposure: 0.98,
    interiorGlow: 2.45,
    streetLampGlow: 2.4,
  },
};

// ============================================================================
// CURATED CAMERA PRESETS (Ground + 12 Brochure Edition + Isometric Flat 1001)
// ============================================================================
export type ViewMode = 'exterior' | 'cutaway' | 'isometric' | 'walkthrough';

export interface CameraPreset {
  roomId?: string;
  id: string;
  label: string;
  subtitle: string;
  category: 'Exterior' | 'Cutaway & Isometric' | 'Ground & 1st Floor' | 'Residences';
  mode: ViewMode;
  floorNum?: number; // Automatically switches to this floor if provided
  flatId?: number; // Highlights/isolates this unit in isometric or jumps inside in walkthrough
  // For 'exterior' / 'cutaway' / 'isometric': world meters [x, y, z] (or relative Y for cutaway)
  // For 'walkthrough': [xFt, eyeOffsetMeters, zFt]
  pos: [number, number, number];
  lookAt: [number, number, number];
  focalMm?: 24 | 35 | 50;
}

export const CAMERA_PRESETS: CameraPreset[] = [
  {
    id: 'ext-hero',
    label: 'Hero G+12 Facade',
    subtitle: 'South-West neoclassical elevation · Ground + 12 stories',
    category: 'Exterior',
    mode: 'exterior',
    pos: [-46, 25, 91],
    lookAt: [0, 18, 0],
    focalMm: 35,
  },
  {
    id: 'ext-podium',
    label: 'Retail Podium & Canopy',
    subtitle: 'Ground colonnade, Shops 1–6 & 1st-floor green glass offices',
    category: 'Exterior',
    mode: 'exterior',
    pos: [24, 5.2, 34],
    lookAt: [4, 5.5, 10],
    focalMm: 35,
  },
  {
    id: 'ext-crown',
    label: 'Pediment Crown & Solar',
    subtitle: 'Rooftop Tuscan colonnade, triangular pediments & solar arrays',
    category: 'Exterior',
    mode: 'exterior',
    pos: [32, 47, 36],
    lookAt: [0, 41.5, 0],
    focalMm: 35,
  },
  {
    id: 'iso-flat-1001',
    label: 'Flat 1001 · 3D Isometric',
    subtitle: 'Exact walled cutaway of Flat 1001 (2 BHK · 667 sq. ft.)',
    category: 'Cutaway & Isometric',
    mode: 'isometric',
    floorNum: 10,
    flatId: 1,
    pos: [-10.2, 13.5, 11.8],
    lookAt: [-10.2, 1.0, 0.5],
    focalMm: 24,
  },
  {
    id: 'cutaway-typical',
    label: '6th Floor · 9-Flat Cutaway',
    subtitle: 'Full typical floor plate (Flats 601–609) · Click any flat',
    category: 'Cutaway & Isometric',
    mode: 'cutaway',
    floorNum: 6,
    pos: [0, 32, 26],
    lookAt: [0, 1.0, 0],
    focalMm: 35,
  },
  {
    id: 'cutaway-first',
    label: '1st Floor · Offices + Flats',
    subtitle: '10 Commercial Offices (South) & Flats 101–106 (North)',
    category: 'Cutaway & Isometric',
    mode: 'cutaway',
    floorNum: 1,
    pos: [0, 32, 26],
    lookAt: [0, 1.0, 2],
    focalMm: 35,
  },
  {
    id: 'cutaway-ground',
    label: 'Ground · Shops & 24 Parking',
    subtitle: 'Shops 1–6, Lobby, Activity Room & 24 numbered parking slots',
    category: 'Cutaway & Isometric',
    mode: 'cutaway',
    floorNum: 0,
    pos: [0, 34, 28],
    lookAt: [0, 1.0, 2],
    focalMm: 35,
  },
  {
    id: 'ground-lobby',
    label: 'Ground · Entrance Lobby',
    subtitle: "25'11\" × 10'5\" marble lobby & lift core · 5'6\" eye level",
    category: 'Ground & 1st Floor',
    mode: 'walkthrough',
    floorNum: 0,
    pos: [40, 0, 3],
    lookAt: [16, -0.05, 3],
    focalMm: 24,
  },
  {
    id: 'ground-activity',
    label: 'Ground · Activity Room',
    subtitle: 'Indoor carrom board, chess table & society lounge',
    category: 'Ground & 1st Floor',
    mode: 'walkthrough',
    floorNum: 0,
    pos: [-24, 0, 3],
    lookAt: [-38, -0.15, 3],
    focalMm: 24,
  },
  {
    id: 'first-offices',
    label: "1st Fl · 6'7\" Office Corridor",
    subtitle: 'Commercial passage with 10 glass-partitioned offices',
    category: 'Ground & 1st Floor',
    mode: 'walkthrough',
    floorNum: 1,
    pos: [-28, 0, 21.3],
    lookAt: [18, -0.05, 21.3],
    focalMm: 24,
  },
  {
    id: 'u1-living-pov',
    roomId: 'u1-liv',
    label: 'Flat 1001 · 2 BHK Living',
    subtitle: "17'9\" × 9'10\" living room, 4'11\" West balcony & kitchen",
    category: 'Residences',
    mode: 'walkthrough',
    floorNum: 10,
    flatId: 1,
    pos: [-26.65, -0.08, -10.05],
    lookAt: [-38.1, -0.61, -7.65],
    focalMm: 24,
  },
  {
    id: 'u1-kitchen-pov',
    roomId: 'u1-kit',
    label: 'Flat 1001 · Modular Kitchen',
    subtitle: "12'10\" × 7'11\" granite counter, sink, hob, purifier & exhaust",
    category: 'Residences',
    mode: 'walkthrough',
    floorNum: 10,
    flatId: 1,
    pos: [-24.2, -0.07, -5.8],
    lookAt: [-17.2, -0.50, -11.4],
    focalMm: 24,
  },
  {
    id: 'u1-master-pov',
    roomId: 'u1-mbed',
    label: 'Flat 1001 · Master Suite',
    subtitle: "13'9\" × 9'0\" master bedroom, dressing vanity & 2'6\" AT",
    category: 'Residences',
    mode: 'walkthrough',
    floorNum: 10,
    flatId: 1,
    pos: [-32.9, -0.06, 13.6],
    lookAt: [-40.6, -0.57, 8.3],
    focalMm: 24,
  },
  {
    id: 'u8-living-pov',
    roomId: 'u8-liv',
    label: 'Flat 908 · 3 BHK Grand Living',
    subtitle: "11'10\" × 19'8\" living opening onto 11'8\" × 6'7\" balcony",
    category: 'Residences',
    mode: 'walkthrough',
    floorNum: 9,
    flatId: 8,
    pos: [6.8, 0, 23.0],
    lookAt: [7.0, -0.05, 42.0],
    focalMm: 24,
  },
  {
    id: 'u9-living-pov',
    roomId: 'u9-liv',
    label: 'Flat 909 · 3 BHK Corner Suite',
    subtitle: "South-West 3 BHK with 6'7\" South & 5'5\" West balconies",
    category: 'Residences',
    mode: 'walkthrough',
    floorNum: 9,
    flatId: 9,
    pos: [-5.8, 0, 22.0],
    lookAt: [-5.8, -0.05, 42.0],
    focalMm: 24,
  },
  {
    id: 'u4-living-pov',
    roomId: 'u4-liv',
    label: 'Flat 604 · 2 BHK Sahyadri View',
    subtitle: "9'10\" × 19'8\" living facing North Sahyadri hills",
    category: 'Residences',
    mode: 'walkthrough',
    floorNum: 6,
    flatId: 4,
    pos: [3.2, 0, -21.0],
    lookAt: [3.2, -0.05, -42.0],
    focalMm: 24,
  },
  {
    id: 'u6-living-pov',
    roomId: 'u6-liv',
    label: 'Flat 606 · Compact 1 BHK',
    subtitle: "15'9\" × 9'10\" living with 4'9\" East balcony",
    category: 'Residences',
    mode: 'walkthrough',
    floorNum: 6,
    flatId: 6,
    pos: [27.0, 0, -8.0],
    lookAt: [46.0, -0.05, -8.0],
    focalMm: 24,
  },
  {
    id: 'core-passage',
    label: "5'0\" Passage & Lift Core",
    subtitle: 'CCTV dome cameras, intercom, fire cabinets & dual lifts',
    category: 'Residences',
    mode: 'walkthrough',
    floorNum: 6,
    pos: [-18.0, 0, -15.5],
    lookAt: [20.0, -0.04, -15.5],
    focalMm: 24,
  },
];

// Locate which flat or room contains an XZ point (in feet) for a given floor
export function findRoomAtFt(
  floorNum: number,
  xFt: number,
  zFt: number
): { flat: FlatSpec | null; room: RoomRect | null } {
  if (floorNum === 0) {
    for (const r of GROUND_ROOMS) {
      if (xFt >= r.x1 && xFt <= r.x2 && zFt >= r.z1 && zFt <= r.z2) {
        return { flat: null, room: r };
      }
    }
    return { flat: null, room: null };
  }

  if (floorNum === 1) {
    for (const r of FIRST_FLOOR_OFFICES) {
      if (xFt >= r.x1 && xFt <= r.x2 && zFt >= r.z1 && zFt <= r.z2) {
        return { flat: null, room: r };
      }
    }
  }

  for (const flat of FLATS) {
    if (floorNum === 1 && !flat.availableOnFirstFloor) continue;
    if (xFt >= flat.x1 && xFt <= flat.x2 && zFt >= flat.z1 && zFt <= flat.z2) {
      // Some brochure room rectangles overlap. Enclosed rooms take precedence over the lounge
      // rectangle that extends into them (for example the primary suite in Unit 2).
      let hit: RoomRect | undefined;
      let smallest = Infinity;
      for (const room of flat.rooms) {
        if (xFt < room.x1 || xFt > room.x2 || zFt < room.z1 || zFt > room.z2) continue;
        const area = (room.x2 - room.x1) * (room.z2 - room.z1);
        if (area < smallest) {
          hit = room;
          smallest = area;
        }
      }
      return { flat, room: hit ?? flat.rooms[0] };
    }
  }

  for (const r of TYPICAL_CORE_RECTS) {
    if (xFt >= r.x1 && xFt <= r.x2 && zFt >= r.z1 && zFt <= r.z2) {
      return { flat: null, room: r };
    }
  }
  return { flat: null, room: null };
}
