import { FLATS, FT } from '../../data/buildingSpec';

export const apartment = FLATS[0];
export const living = apartment.rooms.find((room) => room.kind === 'living')!;
export const centerX = ((living.x1 + living.x2) * FT) / 2;
export const centerZ = ((living.z1 + living.z2) * FT) / 2;
export const halfWidth = ((living.x2 - living.x1) * FT) / 2;
export const halfDepth = ((living.z2 - living.z1) * FT) / 2;

export const moods = {
  morning: 'Morning Daylight',
  golden: 'Golden Hour',
  evening: 'Evening Luxury',
} as const;
export type Mood = keyof typeof moods;
interface Shot {
  label: string;
  eye: [number, number, number];
  target: [number, number, number];
  fov: number;
  mood: Mood;
}
/** Vertical field of view of a full-frame lens; 20 mm gives 62 degrees. */
export const lensFov = (mm: number) => (2 * Math.atan(12 / mm) * 180) / Math.PI;

// Room-local metres (x east, z south). The living room is 5.43 m x 2.87 m clear;
// its longest axis runs east-west. Wide shots stand in a corner at eye height
// (1.55 m) and keep the lens nearly level so verticals stay vertical.
export const shots: Shot[] = [
  {
    // South-east corner by the kitchen opening, diagonal across the full 5.4 m
    // to the TV wall and balcony slider; the sofa and open floor lead the eye.
    label: 'Wide Hero Shot',
    eye: [2.4, 1.55, 0.7],
    target: [-2.45, 1.32, -0.62],
    fov: lensFov(20),
    mood: 'morning',
  },
  {
    label: 'Lounge & Seating',
    eye: [0.2, 1.3, -0.6],
    target: [-1.2, 0.68, 0.95],
    fov: lensFov(22),
    mood: 'golden',
  },
  {
    label: 'Window & Daylight',
    eye: [0.85, 1.5, 0.85],
    target: [-2.5, 1.25, -0.35],
    fov: lensFov(22),
    mood: 'morning',
  },
  {
    // Marble drum side table at the sofa's east arm.
    label: 'Material Detail',
    eye: [1.0, 0.98, 0.32],
    target: [0.3, 0.6, 1.0],
    fov: lensFov(28),
    mood: 'golden',
  },
  {
    // North-west corner by the balcony slider, looking back to the dining nook and foyer.
    label: 'Evening Ambience',
    eye: [-2.2, 1.55, -0.72],
    target: [0.9, 1.15, 0.3],
    fov: lensFov(20),
    mood: 'evening',
  },
];
