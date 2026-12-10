import { FLATS, FT, type FlatSpec, type RoomRect } from '../../data/buildingSpec';

export interface WallSpan {
  x: number;
  z: number;
  width: number;
  angle: number; // The local +Z axis points into the room.
  kind: 'solid' | 'window' | 'french';
}

const cache = new WeakMap<RoomRect, WallSpan[]>();

/** Clip the built partitions to this room. Shared walls can belong to the adjoining flat. */
export function roomWallSpans(flat: FlatSpec, room: RoomRect) {
  const cached = cache.get(room);
  if (cached) return cached;
  const result: WallSpan[] = [];
  const neighbors = FLATS.filter(
    (f) => f !== flat && f.x1 <= room.x2 && f.x2 >= room.x1 && f.z1 <= room.z2 && f.z2 >= room.z1,
  );
  for (const owner of [flat, ...neighbors]) {
    for (const wall of owner.walls) {
      const alongX = wall.z1 === wall.z2;
      const fixed = alongX ? wall.z1 : wall.x1;
      const near = alongX ? room.z1 : room.x1;
      const far = alongX ? room.z2 : room.x2;
      if (Math.min(Math.abs(fixed - near), Math.abs(fixed - far)) > 0.35) continue;
      const angle = alongX
        ? fixed < (near + far) / 2
          ? 0
          : Math.PI
        : fixed < (near + far) / 2
          ? Math.PI / 2
          : -Math.PI / 2;
      const start = alongX ? Math.min(wall.x1, wall.x2) : Math.min(wall.z1, wall.z2);
      const end = alongX ? Math.max(wall.x1, wall.x2) : Math.max(wall.z1, wall.z2);
      const clip = (a: number, b: number, kind: WallSpan['kind']) => {
        a = Math.max(a, alongX ? room.x1 : room.z1);
        b = Math.min(b, alongX ? room.x2 : room.z2);
        if (b - a < 0.25) return;
        const mid = (a + b) / 2;
        result.push({
          x: (alongX ? mid : fixed) * FT,
          z: (alongX ? fixed : mid) * FT,
          width: (b - a) * FT,
          angle,
          kind,
        });
      };
      let cursor = start;
      for (const opening of [...(wall.openings ?? [])].sort((a, b) => a.offsetFt - b.offsetFt)) {
        const a = start + opening.offsetFt - opening.widthFt / 2;
        const b = start + opening.offsetFt + opening.widthFt / 2;
        clip(cursor, a, 'solid');
        if (opening.kind === 'window' || opening.kind === 'french') clip(a, b, opening.kind);
        cursor = b;
      }
      clip(cursor, end, 'solid');
    }
  }
  result.sort((a, b) => b.width - a.width);
  cache.set(room, result);
  return result;
}
