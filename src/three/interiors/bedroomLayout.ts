import type { Box3 } from 'three';
import { FT, type FlatSpec, type RoomRect } from '../../data/buildingSpec';
import { roomWallSpans, type WallSpan } from './roomWalls';

interface BedPlan {
  width: number;
  depth: number;
  bedW: number;
  bedL: number;
  bx: number;
  bz: number;
  rail: number;
  angle: number;
  wallBed?: WallSpan;
  aisleSide: number;
  aisleWidth: number;
  point: (x: number, z: number) => { x: number; z: number };
}

const plans = new WeakMap<RoomRect, BedPlan>();

export function bedroomLayout(room: RoomRect, flat: FlatSpec, obstacles?: Box3[]): BedPlan {
  const existing = plans.get(room);
  if (existing && !obstacles) return existing;
  const solids = (obstacles ?? []).filter(
    (b) =>
      b.min.y < 1.72 &&
      b.max.y > 0.15 &&
      b.max.x >= room.x1 * FT &&
      b.min.x <= room.x2 * FT &&
      b.max.z >= room.z1 * FT &&
      b.min.z <= room.z2 * FT,
  );
  const w = (room.x2 - room.x1) * FT,
    d = (room.z2 - room.z1) * FT;
  const walls = roomWallSpans(flat, room);
  const wallBed = Math.min(w, d) < 2.15
    ? walls.find(span => span.kind === 'solid' && span.width >= 2.14) : undefined;
  let best: BedPlan | undefined,
    bestScore = -Infinity;
  for (const turn of [0, 1, 2, 3]) {
    const width = turn % 2 ? d : w,
      depth = turn % 2 ? w : d;
    if (depth < 2.28) continue;
    const angle = (turn * Math.PI) / 2,
      cos = Math.round(Math.cos(angle)),
      sin = Math.round(Math.sin(angle));
    const ox = (turn < 2 ? room.x1 : room.x2) * FT,
      oz = (turn === 0 || turn === 3 ? room.z1 : room.z2) * FT;
    const point = (x: number, z: number) => ({ x: ox + x * cos + z * sin, z: oz - x * sin + z * cos });
    const local = solids.map((b) => {
      const x1 = (b.min.x - ox) * cos - (b.min.z - oz) * sin,
        x2 = (b.max.x - ox) * cos - (b.max.z - oz) * sin;
      const z1 = (b.min.x - ox) * sin + (b.min.z - oz) * cos,
        z2 = (b.max.x - ox) * sin + (b.max.z - oz) * cos;
      return { x1: Math.min(x1, x2), x2: Math.max(x1, x2), z1: Math.min(z1, z2), z2: Math.max(z1, z2) };
    });
    const sides = local.filter((b) => b.z2 > 0.8 && b.z1 < 2.25);
    const bedDepth = local.filter((b) => b.z2 > 0.19 && b.z1 < 2.21);
    const sizes = room.kind === 'master' ? [1.6, 1.4, 0.95, 0.8] : [1.4, 0.95, 0.8];
    for (const bedW of sizes) {
      for (let left = 0.085; left + bedW + 0.085 < width; left += 0.02) {
        const right = left + bedW,
          bx = (left + right) / 2;
        const overlaps = bedDepth.some((b) => b.x1 < right + 0.012 && b.x2 > left - 0.012);
        const head = point(bx, 0);
        const supported = walls.some(
          (span) =>
            span.kind === 'solid' &&
            Math.cos(span.angle - angle) > 0.99 &&
            Math.hypot(span.x - head.x, span.z - head.z) + bedW / 2 <= span.width / 2 + 0.04,
        );
        for (const side of [-1, 1]) {
          let limit = side > 0 ? width - 0.09 : 0.09;
          for (const b of sides) {
            if (side > 0 && b.x2 > right) limit = Math.min(limit, Math.max(right, b.x1));
            if (side < 0 && b.x1 < left) limit = Math.max(limit, Math.min(left, b.x2));
          }
          const clearance = Math.max(
            0,
            (side > 0 ? limit - right : left - limit) - (width < 2.15 ? 0.024 : 0.052),
          );
          const score =
            -180 * Math.max(0, 0.95 - clearance) -
            (overlaps ? 250 : 0) +
            bedW * 8 +
            (supported ? 2.0 : 0) +
            (turn === 0 ? 1.1 : 0) +
            Math.min(0.97, clearance) -
            0.46 * Math.abs(bx - width / 2);
          if (score <= bestScore) continue;
          bestScore = score;
          best = {
            width,
            depth,
            bedW,
            bedL: 2,
            bx,
            bz: 1.19,
            rail: 0.012,
            point,
            angle,
            wallBed,
            aisleSide: side,
            aisleWidth: clearance,
          };
        }
      }
    }
  }
  if (!best) throw new Error('No full-length bed fits ' + room.id);
  plans.set(room, best);
  return best;
}


export function bedroomFocus(plan: BedPlan) {
  const wall = plan.wallBed;
  return wall ? { x: wall.x + Math.sin(wall.angle) * 0.46, z: wall.z + Math.cos(wall.angle) * 0.46 }
    : plan.point(plan.bx, plan.bz - 0.28);
}
