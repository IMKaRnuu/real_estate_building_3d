import * as THREE from 'three';
import { FT, RoomRect } from '../../data/buildingSpec';
import { MaterialLibrary } from '../materialLibrary';
import {
  addBox,
  addCylinder,
  addFramedArt,
  addIndoorPlant,
  addRoomFalseCeiling,
  RoomBuilderOptions,
  WALL_H_TYPICAL,
} from './interiorPrimitives';

/**
 * Flush Floor-to-Ceiling Sliding Wardrobe Cabinet (dimension-checked to avoid blocking walkways/doors)
 */
function addSlidingWardrobe(
  parent: THREE.Object3D,
  x: number,
  z: number,
  widthM: number,
  depthM: number,
  heightM: number,
  mats: MaterialLibrary
) {
  // Carcass + top valance + recessed toe-kick plinth
  addBox(parent, widthM, heightM - 0.08, depthM - 0.04, x, (heightM + 0.08) / 2, z, mats.wardrobeWood, true);
  addBox(parent, widthM, 0.08, depthM - 0.08, x, 0.04, z + 0.01, mats.darkBronze);

  // Two flush sliding door panels facing North (-Z) into the bedroom with dark bronze track & recessed pulls
  const doorW = widthM / 2 - 0.018;
  const doorH = heightM - 0.14;
  const frontZ = z - depthM / 2 + 0.01;
  addBox(parent, doorW, doorH, 0.026, x - widthM / 4, 0.08 + doorH / 2, frontZ, mats.flutedOak, false, true);
  addBox(parent, doorW, doorH, 0.026, x + widthM / 4, 0.08 + doorH / 2, frontZ - 0.018, mats.wardrobeWood, false, true);

  // Top & bottom anodized aluminum sliding rails + center vertical divider + slim brass handles
  addBox(parent, widthM + 0.01, 0.032, 0.055, x, heightM - 0.02, frontZ - 0.008, mats.darkBronze);
  addBox(parent, widthM + 0.01, 0.026, 0.055, x, 0.082, frontZ - 0.008, mats.darkBronze);
  addBox(parent, 0.016, 0.62, 0.024, x - 0.065, 1.18, frontZ - 0.02, mats.brassHardware);
  addBox(parent, 0.016, 0.62, 0.024, x + 0.065, 1.18, frontZ - 0.036, mats.brassHardware);
}

/**
 * Modular Bedroom Interior Builder:
 * Generates platform bed frame, cotton mattress, folded duvet blanket, layered pillows & bolster,
 * fluted-oak + velvet headboard wall with warm LED uplight, twin floating nightstands with warm
 * brass lamps, flush sliding wardrobe cabinet, framed artwork, area rug, curtains, and ceiling cove.
 */
export function createBedroom(
  roomSpec: RoomRect,
  materials: MaterialLibrary,
  options: RoomBuilderOptions
): THREE.Group {
  const g = new THREE.Group();
  g.name = `Bedroom_${roomSpec.id}`;

  const ceilY = options.ceilingHeight ?? WALL_H_TYPICAL;
  const isMaster = options.isMaster ?? roomSpec.kind === 'master';
  const cx = ((roomSpec.x1 + roomSpec.x2) / 2) * FT;
  const cz = ((roomSpec.z1 + roomSpec.z2) / 2) * FT;
  const wM = (roomSpec.x2 - roomSpec.x1) * FT;
  const dM = (roomSpec.z2 - roomSpec.z1) * FT;

  addRoomFalseCeiling(options.ceilingGroup, roomSpec, ceilY, true, materials);

  const bedW = Math.min(isMaster ? 1.84 : 1.56, wM * 0.52);
  const bedL = Math.min(2.0, dM * 0.66);
  const bx = cx - 0.14;
  // Pull headboard cleanly near the North wall so ample circulation remains in front of the South wardrobe
  const bz = roomSpec.z1 * FT + bedL / 2 + 0.24;

  // Woven Geometric Bedroom Area Rug
  addBox(g, bedW + 0.86, 0.016, Math.min(dM - 0.5, bedL + 0.45), bx, 0.016, bz + 0.12, materials.designerRug);

  // Full-Width Architectural Fluted-Oak & Upholstered Headboard Feature Wall + Warm LED Uplight
  const hbZ = bz - bedL / 2 - 0.09;
  addBox(g, Math.min(wM - 0.4, bedW + 0.94), 2.18, 0.045, bx, 1.12, hbZ, materials.flutedOak, true);
  addBox(g, Math.min(wM - 0.38, bedW + 0.96), 0.025, 0.03, bx, 2.22, hbZ + 0.01, materials.coveLedWarm, false, false);
  addBox(g, 0.025, 2.18, 0.052, bx - (bedW / 2 + 0.12), 1.12, hbZ + 0.005, materials.brassHardware);
  addBox(g, 0.025, 2.18, 0.052, bx + (bedW / 2 + 0.12), 1.12, hbZ + 0.005, materials.brassHardware);
  addBox(
    g,
    bedW + 0.16,
    1.04,
    0.1,
    bx,
    0.62,
    bz - bedL / 2 - 0.04,
    isMaster ? materials.velvetTeal : materials.sofaFabric
  );

  // Plush Multi-Part Platform Bed (Teak Plinth, Cotton Mattress, Folded Duvet, 4 Pillows, Lumbar Bolster)
  addBox(g, bedW + 0.1, 0.26, bedL + 0.1, bx, 0.13, bz, materials.teakWood, true);
  addBox(g, bedW, 0.24, bedL, bx, 0.38, bz, materials.bedLinen, true);
  // Folded duvet/blanket runner across foot of mattress
  addBox(
    g,
    bedW + 0.05,
    0.07,
    bedL * 0.46,
    bx,
    0.51,
    bz + bedL * 0.24,
    isMaster ? materials.velvetTeal : materials.bedBlanket
  );
  // Layered sleeping pillows + accent lumbar bolster
  for (const px of [-bedW * 0.24, bedW * 0.24]) {
    addBox(g, bedW * 0.4, 0.14, 0.42, bx + px, 0.55, bz - bedL / 2 + 0.29, materials.bedLinen);
    addBox(g, bedW * 0.34, 0.14, 0.26, bx + px, 0.59, bz - bedL / 2 + 0.47, materials.sofaFabric);
  }
  addBox(g, bedW * 0.32, 0.15, 0.15, bx, 0.57, bz - bedL / 2 + 0.62, materials.cushionAccent);

  // Framed Artwork centered above headboard
  addFramedArt(g, bx, 1.66, hbZ + 0.04, 0.72, 0.58, 0, isMaster ? 1 : 2, materials);

  // Twin Floating Walnut Nightstands + Calacatta Tops + Sculptural Brass Bedside Lamps
  for (const side of [-1, 1]) {
    const nx = bx + side * (bedW / 2 + 0.29);
    const nz = bz - bedL / 2 + 0.2;
    if (nx > roomSpec.x1 * FT + 0.28 && nx < roomSpec.x2 * FT - 0.28) {
      addBox(g, 0.42, 0.24, 0.36, nx, 0.42, nz, materials.teakWood, true);
      addBox(g, 0.43, 0.02, 0.37, nx, 0.545, nz, materials.calacattaMarble);
      addCylinder(g, 0.052, 0.072, 0.16, 10, nx, 0.63, nz, materials.brassHardware);
      addCylinder(g, 0.082, 0.12, 0.2, 10, nx, 0.8, nz, materials.warmLampGlow, false, false);
    }
  }

  // Sliding Floor-to-Ceiling Wardrobe Cabinet tucked flush along the South wall with clear walkway
  const southGapM = roomSpec.z2 * FT - (bz + bedL / 2);
  if (wM >= 2.6 && southGapM >= 0.72) {
    const wardW = Math.min(isMaster ? 1.54 : 1.38, wM * 0.4);
    const wardD = Math.min(0.54, southGapM * 0.52);
    const wardX = options.isShowroom && isMaster ? roomSpec.x2 * FT - wardW / 2 - 0.26 : cx + wM * 0.16;
    const clampedWardX = Math.max(
      roomSpec.x1 * FT + wardW / 2 + 0.24,
      Math.min(roomSpec.x2 * FT - wardW / 2 - 0.22, wardX)
    );
    addSlidingWardrobe(
      g,
      clampedWardX,
      roomSpec.z2 * FT - wardD / 2 - 0.08,
      wardW,
      wardD,
      Math.min(2.28, ceilY - 0.22),
      materials
    );
  }

  // Flagship Master Suite Dressing Vanity, Backlit Circular Mirror, Ottoman, Curtains & Planter
  if (options.isShowroom && isMaster) {
    const vanX = roomSpec.x1 * FT + 1.18;
    const vanZ = roomSpec.z2 * FT - 0.26;
    addBox(g, 0.96, 0.08, 0.4, vanX, 0.74, vanZ, materials.calacattaMarble, true);
    const mirGlow = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.02, 18), materials.coveLedWarm);
    mirGlow.rotation.x = Math.PI / 2;
    mirGlow.position.set(vanX, 1.36, roomSpec.z2 * FT - 0.09);
    const mirFace = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.29, 0.025, 18), materials.mirrorGlass);
    mirFace.rotation.x = Math.PI / 2;
    mirFace.position.set(vanX, 1.36, roomSpec.z2 * FT - 0.11);
    const stool = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.17, 0.42, 12), materials.velvetTeal);
    stool.position.set(vanX, 0.21, vanZ - 0.36);
    g.add(mirGlow, mirFace, stool);

    addBox(g, 0.08, 2.34, 0.36, roomSpec.x1 * FT + 0.14, 1.18, roomSpec.z1 * FT + 0.3, materials.sheerCurtain);
    addBox(g, 0.08, 2.34, 0.36, roomSpec.x1 * FT + 0.14, 1.18, roomSpec.z2 * FT - 0.3, materials.sheerCurtain);
    addIndoorPlant(g, roomSpec.x1 * FT + 0.42, roomSpec.z2 * FT - 0.44, 0.94, materials);
  } else if (isMaster) {
    addIndoorPlant(g, roomSpec.x1 * FT + 0.42, roomSpec.z2 * FT - 0.42, 0.9, materials);
  }

  return g;
}
