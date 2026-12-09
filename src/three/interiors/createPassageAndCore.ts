import * as THREE from 'three';
import { FT, RoomRect, WallSegmentSpec } from '../../data/buildingSpec';
import { MaterialLibrary } from '../materialLibrary';
import { addBox, buildWallSegment, WallCollider } from './interiorPrimitives';

export interface PassageCoreFloorSpec {
  rects: RoomRect[];
  wallHeight: number;
  cutCapsGroup: THREE.Group;
  colliders: WallCollider[];
}

/**
 * Modular Core Circulation Builder (Corridors, Lifts, Dog-Legged Stairs, Light Shafts, Safety):
 * Builds 5'0" residential passageways with recessed LED coves, brushed-steel double lift doors
 * with frames & digital floor displays, intercom call panels, dog-legged staircases with mid-landing
 * & brushed SS handrails, fire-fighting cabinets, CCTV dome cameras, and unit/floor directional plaques.
 */
export function createPassageAndCore(
  floorSpec: PassageCoreFloorSpec,
  materials: MaterialLibrary
): THREE.Group {
  const g = new THREE.Group();
  g.name = 'TypicalCoreCirculation';

  const { rects, wallHeight, cutCapsGroup, colliders } = floorSpec;

  for (const r of rects) {
    const rw = (r.x2 - r.x1) * FT;
    const rd = (r.z2 - r.z1) * FT;
    const rx = ((r.x1 + r.x2) / 2) * FT;
    const rz = ((r.z1 + r.z2) / 2) * FT;

    if (r.kind === 'passage') {
      addBox(g, rw, 0.06, rd, rx, -0.02, rz, materials.vitrifiedFloor, false, true);
      // Recessed warm LED corridor cove strips
      const isHoriz = rw >= rd;
      addBox(
        g,
        isHoriz ? rw * 0.84 : 0.14,
        0.03,
        isHoriz ? 0.14 : rd * 0.84,
        rx,
        wallHeight - 0.02,
        rz,
        materials.coveLedWarm,
        false,
        false
      );
      // Corridor floor brass accent border strip
      addBox(
        g,
        isHoriz ? rw * 0.92 : 0.04,
        0.008,
        isHoriz ? 0.04 : rd * 0.92,
        rx,
        0.012,
        rz,
        materials.brassHardware,
        false,
        true
      );
    } else if (r.kind === 'lift') {
      // Brushed stainless-steel Elevator Shaft + Jamb Frame + Double Sliding Doors + Floor Display + Intercom
      addBox(g, rw, wallHeight, rd, rx, wallHeight / 2, rz, materials.gypsumWall, true, true);
      addBox(cutCapsGroup, rw + 0.01, 0.032, rd + 0.01, rx, wallHeight + 0.016, rz, materials.cutWallCap, false, false);

      const isNorthLift = r.id === 'lift-1';
      const doorFaceZ = isNorthLift ? r.z1 * FT - 0.04 : r.z2 * FT + 0.04;
      const frameSign = isNorthLift ? -1 : 1;

      // Dark bronze elevator portal frame
      addBox(g, 1.44, 2.24, 0.1, rx, 1.12, doorFaceZ, materials.darkBronze);
      // Double brushed-steel sliding lift doors + center parting seam
      addBox(g, 1.24, 2.15, 0.08, rx, 1.08, doorFaceZ + frameSign * 0.015, materials.liftDoorSteel);
      addBox(g, 0.026, 2.15, 0.1, rx, 1.08, doorFaceZ + frameSign * 0.02, materials.darkBronze);
      // Digital LED floor indicator + brushed chrome call/intercom plate
      addBox(g, 0.28, 0.12, 0.05, rx, 2.34, doorFaceZ + frameSign * 0.02, materials.oledScreen);
      addBox(g, 0.14, 0.28, 0.04, rx + 0.84, 1.28, doorFaceZ + frameSign * 0.02, materials.brushedChrome);
      // Architectural directional unit signage plaque beside lift lobby
      addBox(g, 0.42, 0.18, 0.025, rx - 0.92, 1.62, doorFaceZ + frameSign * 0.02, materials.brassHardware);

      colliders.push({
        minX: rx - rw / 2 - 0.1,
        maxX: rx + rw / 2 + 0.1,
        minZ: rz - rd / 2 - 0.1,
        maxZ: rz + rd / 2 + 0.1,
      });
    } else if (r.kind === 'stair') {
      // Dog-legged U-shaped staircase with anti-skid treads, return flight, mid-landing & brushed SS handrails
      addBox(g, rw, 0.08, rd, rx, -0.02, rz, materials.stairTile);
      const steps = 9;
      const stepW = (rw - 0.8) / steps;
      for (let s = 0; s < steps; s++) {
        const sy1 = 0.12 + s * (wallHeight / (steps * 2));
        const sx = r.x1 * FT + 0.4 + s * stepW;
        addBox(g, stepW + 0.04, 0.16, rd * 0.44, sx, sy1, rz - rd * 0.24, materials.stairTile, true);
        // Upper return flight descending back
        const sy2 = wallHeight * 0.5 + 0.12 + (steps - 1 - s) * (wallHeight / (steps * 2));
        addBox(g, stepW + 0.04, 0.16, rd * 0.44, sx, sy2, rz + rd * 0.24, materials.stairTile, false);
      }
      // Mid-landing slab + central brushed stainless-steel handrail & balusters
      addBox(g, 1.05, 0.14, rd * 0.92, r.x2 * FT - 0.55, wallHeight * 0.5, rz, materials.stairTile);
      addBox(g, rw - 0.6, 0.05, 0.05, rx, 0.96, rz, materials.brushedChrome);
      for (let p = 0; p < 4; p++) {
        const px = r.x1 * FT + 0.45 + (p / 3) * (rw - 0.9);
        addBox(g, 0.032, 0.96, 0.032, px, 0.48, rz, materials.brushedChrome);
      }

      colliders.push({
        minX: rx - rw / 2,
        maxX: rx + rw / 2,
        minZ: rz - rd / 2,
        maxZ: rz + rd / 2,
      });
    } else if (r.kind === 'shaft') {
      const wallSpecs: WallSegmentSpec[] = [
        { x1: r.x1, z1: r.z1, x2: r.x2, z2: r.z1 },
        { x1: r.x2, z1: r.z1, x2: r.x2, z2: r.z2 },
        { x1: r.x2, z1: r.z2, x2: r.x1, z2: r.z2 },
        { x1: r.x1, z1: r.z2, x2: r.x1, z2: r.z1 },
      ];
      for (const ws of wallSpecs) {
        buildWallSegment(g, cutCapsGroup, colliders, ws, wallHeight, materials);
      }
    }
  }

  // Brochure-specified Common Passage Amenities: Red Fire-Fighting Cabinets + Ceiling CCTV Dome Cameras
  for (const [fx, fz] of [
    [-11.5, -13.2],
    [18.8, 2.0],
  ]) {
    addBox(g, 0.68, 0.92, 0.22, fx * FT, 1.38, fz * FT, materials.fireCabinetRed, true);
    addBox(g, 0.42, 0.52, 0.04, fx * FT, 1.44, fz * FT + 0.12, materials.windowGlass, false, false);
  }
  for (const [cx, cz] of [
    [-16, -15.5],
    [21.5, -15.5],
    [21.5, 16.5],
  ]) {
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), materials.oledScreen);
    dome.position.set(cx * FT, wallHeight - 0.08, cz * FT);
    g.add(dome);
  }

  return g;
}
