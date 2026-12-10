import * as THREE from 'three';
import { FT, type FlatSpec } from '../data/buildingSpec';
import { buildWallSegment, WALL_H_TYPICAL } from './interiors/interiorPrimitives';
import { mergeStaticMeshesInGroup } from './geometryBatcher';
import type { MaterialLibrary } from './materialLibrary';

/** Keep the solid top cap on the low camera-side walls. Doors and trims follow their partition. */
export function createDollhouseWalls(flat: FlatSpec, mats: MaterialLibrary) {
  const root = new THREE.Group();
  const walls = flat.walls.map((spec) => {
    const segment = new THREE.Group();
    buildWallSegment(segment, segment, [], spec, WALL_H_TYPICAL, mats);
    mergeStaticMeshesInGroup(segment);
    root.add(segment);
    const alongX = spec.z1 === spec.z2;
    return { segment, alongX, plane: (alongX ? spec.z1 : spec.x1) * FT };
  });
  return {
    root,
    update(eye: THREE.Vector3, target: THREE.Vector3) {
      let changed = false;
      for (const { segment, alongX, plane } of walls) {
        const cameraSide = (alongX ? eye.z : eye.x) - plane;
        const targetSide = (alongX ? target.z : target.x) - plane;
        const height = cameraSide * targetSide < -0.01 ? 0.17 : 1;
        if (segment.scale.y !== height) { segment.scale.y = height; changed = true; }
      }
      return changed;
    },
  };
}
