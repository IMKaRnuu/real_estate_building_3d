import * as THREE from 'three';
import { FT, type RoomRect } from '../data/buildingSpec';
import type { WallCollider } from './interiors/interiorPrimitives';

type PlanBounds = Pick<RoomRect, 'x1' | 'x2' | 'z1' | 'z2'>;

export const WALK_RADIUS = 0.21;
/** 20 mm full-frame equivalent (vertical FOV), the architectural wide lens. */
export const WIDE_FOV = 62;
export const EYE_HEIGHT = 1.55;

export function collectFurnitureBounds(root: THREE.Object3D) {
  const boxes: THREE.Box3[] = [];
  const instance = new THREE.Matrix4();
  const world = new THREE.Matrix4();
  root.updateWorldMatrix(true, true);
  root.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    const geometry = node.geometry;
    if (!geometry.boundingBox) geometry.computeBoundingBox();
    const record = (matrix: THREE.Matrix4) => {
      const box = geometry.boundingBox.clone().applyMatrix4(matrix);
      if (box.max.y > 0.13 && box.min.y < 2.55) boxes.push(box);
    };
    if (node instanceof THREE.InstancedMesh) {
      for (let i = 0; i < node.count; i++) {
        node.getMatrixAt(i, instance);
        record(world.multiplyMatrices(node.matrixWorld, instance));
      }
    } else record(node.matrixWorld);
  });
  return boxes;
}

/** Keep only the outer footprint of stacked components such as a mattress and bed frame. */
export function walkFootprints(boxes: THREE.Box3[]): WallCollider[] {
  const result: WallCollider[] = [];
  const area = (b: THREE.Box3) => (b.max.x - b.min.x) * (b.max.z - b.min.z);
  for (const b of boxes.filter((b) => b.min.y < EYE_HEIGHT + 0.16).sort((a, b) => area(b) - area(a))) {
    if (
      result.some(
        (c) => c.minX <= b.min.x && c.maxX >= b.max.x && c.minZ <= b.min.z && c.maxZ >= b.max.z,
      )
    )
      continue;
    result.push({ minX: b.min.x, maxX: b.max.x, minZ: b.min.z, maxZ: b.max.z });
  }
  return result;
}

export function canStand(x: number, z: number, colliders: WallCollider[], radius = WALK_RADIUS) {
  for (const b of colliders) {
    const dx = Math.max(b.minX - x, x - b.maxX, 0);
    const dz = Math.max(b.minZ - z, z - b.maxZ, 0);
    if (dx * dx + dz * dz < radius * radius) return false;
  }
  return true;
}

/** Axis sliding and small steps also stop fast movement crossing a thin panel. */
export function slideWalk(x: number, z: number, nx: number, nz: number, boxes: WallCollider[]) {
  const steps = Math.max(1, Math.ceil(Math.hypot(nx - x, nz - z) / 0.08));
  const dx = (nx - x) / steps,
    dz = (nz - z) / steps;
  for (let i = 0; i < steps; i++) {
    if (canStand(x + dx, z, boxes)) x += dx;
    if (canStand(x, z + dz, boxes)) z += dz;
  }
  return [x, z];
}

export function clearSegment(x: number, z: number, nx: number, nz: number, boxes: WallCollider[]) {
  const steps = Math.ceil(Math.hypot(nx - x, nz - z) / 0.08);
  for (let i = 1; i <= steps; i++)
    if (!canStand(x + ((nx - x) * i) / steps, z + ((nz - z) * i) / steps, boxes)) return false;
  return true;
}

/** Find an actual standing place inside a room, preferring its requested corner. */
export function standingPlace(
  room: PlanBounds,
  x: number,
  z: number,
  boxes: WallCollider[],
  inRoom: (x: number, z: number) => boolean,
) {
  const valid = (px: number, pz: number) => inRoom(px, pz) && canStand(px, pz, boxes);
  if (valid(x, z)) return { x, z };
  const inset = WALK_RADIUS + 0.08;
  const left = room.x1 * FT + inset,
    right = room.x2 * FT - inset;
  const top = room.z1 * FT + inset,
    bottom = room.z2 * FT - inset;
  let best: { x: number; z: number } | undefined,
    distance = Infinity;
  for (let pz = top; pz <= bottom + 0.001; pz += 0.1) {
    for (let px = left; px <= right + 0.001; px += 0.1) {
      const d = (px - x) ** 2 + (pz - z) ** 2;
      if (d < distance && valid(px, pz)) {
        best = { x: px, z: pz };
        distance = d;
      }
    }
  }
  return best;
}

export function fitDollhouse(
  flat: PlanBounds,
  aspect: number,
  fov: number,
  direction = new THREE.Vector3(0.53, 1.11, 0.76).normalize(),
) {
  const center = new THREE.Vector3(
    ((flat.x1 + flat.x2) * FT) / 2,
    0.98,
    ((flat.z1 + flat.z2) * FT) / 2,
  );
  const right = new THREE.Vector3(direction.z, 0, -direction.x).normalize();
  const up = new THREE.Vector3().crossVectors(direction, right);
  const tan = Math.tan(THREE.MathUtils.degToRad(fov) / 2);
  let distance = 0;
  for (const x of [flat.x1 * FT, flat.x2 * FT])
    for (const z of [flat.z1 * FT, flat.z2 * FT])
      for (const y of [-0.2, 2.8]) {
        const corner = new THREE.Vector3(x, y, z).sub(center);
        distance = Math.max(
          distance,
          corner.dot(direction) +
            1.17 *
              Math.max(Math.abs(corner.dot(right)) / (tan * aspect), Math.abs(corner.dot(up)) / tan),
        );
      }
  return { center, eye: center.clone().addScaledVector(direction, distance), distance };
}

/** Rank the clear corners by view depth, diagonal angle and foreground occlusion. */
export function wideCorner(
  room: RoomRect,
  focus: { x: number; z: number },
  preferred: { x: number; z: number },
  boxes: WallCollider[],
  furniture: THREE.Box3[],
  inRoom: (x: number, z: number) => boolean,
) {
  const local = boxes.filter(
    (b) =>
      b.maxX >= room.x1 * FT - 0.3 &&
      b.minX <= room.x2 * FT + 0.3 &&
      b.maxZ >= room.z1 * FT - 0.3 &&
      b.minZ <= room.z2 * FT + 0.3,
  );
  const aim = new THREE.Vector3(focus.x, 1.02, focus.z);
  const ray = new THREE.Ray(),
    intersection = new THREE.Vector3();
  let best: { x: number; z: number } | undefined,
    score = -Infinity;
  for (const x of [room.x1 * FT + 0.34, room.x2 * FT - 0.34])
    for (const z of [room.z1 * FT + 0.34, room.z2 * FT - 0.34]) {
      const eye = standingPlace(room, x, z, local, inRoom);
      if (!eye) continue;
      ray.origin.set(eye.x, EYE_HEIGHT, eye.z);
      ray.direction.subVectors(aim, ray.origin).normalize();
      const length = ray.origin.distanceTo(aim);
      let clear = length;
      for (const b of furniture) {
        if (ray.intersectBox(b, intersection))
          clear = Math.min(clear, ray.origin.distanceTo(intersection));
      }
      const diagonal = Math.min(Math.abs(ray.direction.x), Math.abs(ray.direction.z));
      const value =
        length +
        2.2 * diagonal -
        2.4 * (length - clear) -
        0.27 * Math.hypot(eye.x - preferred.x, eye.z - preferred.z);
      if (value > score) {
        score = value;
        best = eye;
      }
    }
  return best;
}

/** Sweep an orbiting near plane through solid boxes, allowing tangential movement along a face. */
export function slideOrbitEye(previous: THREE.Vector3, proposed: THREE.Vector3, solids: THREE.Box3[]) {
  if (previous.distanceToSquared(proposed) < 1e-12) return;
  const delta = proposed.clone().sub(previous);
  const steps = Math.max(1, Math.ceil(delta.length() / 0.055));
  delta.divideScalar(steps);
  const next = previous.clone();
  for (let i = 0; i < steps; i++)
    for (const axis of ['x', 'y', 'z'] as const) {
      const value = next[axis];
      next[axis] += delta[axis];
      if (solids.some((b) => b.containsPoint(next))) next[axis] = value;
    }
  proposed.copy(next);
}
