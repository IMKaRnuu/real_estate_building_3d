import * as THREE from 'three';
import { RoomRect } from '../../data/buildingSpec';
import { bedroomLayout } from './bedroomLayout';
import { bedRunner, scatterCushion } from './upholstery';
import { MaterialLibrary } from '../materialLibrary';
import {
  addBox,
  addCylinder,
  addFramedArt,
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
  const root = new THREE.Group();
  root.name = `Bedroom_${roomSpec.id}`;
  const ceilY = options.ceilingHeight ?? WALL_H_TYPICAL;
  const isMaster = options.isMaster ?? roomSpec.kind === 'master';
  const {width:wM,depth:dM,bedW,bedL,bx,bz,rail,point,angle,wallBed,aisleSide} = bedroomLayout(roomSpec,options.flat);
  addRoomFalseCeiling(options.ceilingGroup, roomSpec, ceilY, true, materials);
  if (wallBed) {
    // A horizontal fold-down single leaves the route to the window open in daytime.
    const cabinet = new THREE.Group();
    cabinet.name = 'Fold-down single bed (closed)';
    cabinet.position.set(wallBed.x, 0.01, wallBed.z);
    cabinet.rotation.y = wallBed.angle;
    root.add(cabinet);
    addBox(cabinet, 2.12, 1.16, 0.34, 0, 0.58, 0.28, materials.teakWood, true);
    addBox(cabinet, 2.05, 1.05, 0.024, 0, 0.595, 0.462, materials.flutedOak, true);
    addBox(cabinet, 0.42, 0.025, 0.032, 0, 1.01, 0.49, materials.brassHardware);
    addFramedArt(cabinet, 0, 1.75, 0.13, 1.18, 0.49, 0, 'landscape', materials);
    return root;
  }
  const g = new THREE.Group();
  const origin = point(0,0);
  g.position.set(origin.x,0,origin.z);
  g.rotation.y = angle;
  root.add(g);

  // Woven Geometric Bedroom Area Rug
  addBox(g, Math.min(bedW + 0.58, 2 * Math.min(bx, wM-bx) - 0.12), 0.016, Math.min(dM - 0.5, bedL + 0.45), bx, 0.016, bz + 0.12, materials.designerRug);

  // Full-Width Architectural Fluted-Oak & Upholstered Headboard Feature Wall + Warm LED Uplight
  const hbZ = bz - bedL / 2 - 0.09;
  addBox(g, Math.min(2*Math.min(bx,wM-bx)-0.12, bedW + 0.94), 2.18, 0.045, bx, 1.12, hbZ, materials.flutedOak, true);
  addBox(g, Math.min(2*Math.min(bx,wM-bx)-0.10, bedW + 0.96), 0.025, 0.03, bx, 2.22, hbZ + 0.01, materials.coveLedWarm, false, false);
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
  addBox(g, bedW + rail*2, 0.26, bedL + rail*2, bx, 0.13, bz, materials.teakWood, true);
  addBox(g, bedW, 0.24, bedL, bx, 0.38, bz, materials.bedLinen, true);
  const duvet = scatterCushion(bedW + 0.035, 0.115, bedL * 0.75, materials.bedLinen);
  duvet.position.set(bx, 0.494, bz + bedL * 0.12);
  g.add(duvet);
  const runner = bedRunner(bedW, bedL * 0.31, isMaster ? materials.velvetTeal : materials.bedBlanket);
  runner.position.set(bx, 0.55, bz + bedL * 0.27);
  g.add(runner);
  for (const side of [-1,1]) {
    const pillow = scatterCushion(bedW * 0.43, 0.24, 0.40, materials.bedLinen);
    pillow.position.set(bx + side * bedW * 0.235, 0.605, bz - bedL / 2 + 0.25);
    pillow.rotation.set(-0.46, side * 0.04, 0);
    g.add(pillow);
  }
  const lumbar = scatterCushion(bedW * 0.49, 0.22, 0.20, materials.cushionAccent);
  lumbar.position.set(bx, 0.59, bz - bedL / 2 + 0.48);
  g.add(lumbar);

  // Framed Artwork centered above headboard
  addFramedArt(g, bx, 1.66, hbZ + 0.04, 0.72, 0.58, 0, isMaster ? 'landscape' : 2, materials);

  // Twin Floating Walnut Nightstands + Calacatta Tops + Sculptural Brass Bedside Lamps
  for (const side of [-1, 1]) {
    const nx = bx + side * (bedW / 2 + 0.29);
    const nz = bz - bedL / 2 + 0.2;
    if ((side !== aisleSide || Math.abs((side>0 ? wM : 0)-nx)>1.15) && nx > 0.28 && nx < wM - 0.28) {
      addBox(g, 0.42, 0.24, 0.36, nx, 0.42, nz, materials.teakWood, true);
      addBox(g, 0.43, 0.02, 0.37, nx, 0.545, nz, materials.calacattaMarble);
      addCylinder(g, 0.052, 0.072, 0.16, 10, nx, 0.63, nz, materials.brassHardware);
      addCylinder(g, 0.082, 0.12, 0.2, 10, nx, 0.8, nz, materials.warmLampGlow, false, false);
    }
  }

  // Full-depth cabinetry goes into a real pocket beside the headboard or beyond the foot aisle.
  const footGap = dM - (bz + bedL / 2 + rail);
  const leftPocket = bx - bedW / 2 - 0.62;
  if (footGap >= 1.67) {
    addSlidingWardrobe(g, wM - 0.84, dM - 0.38, 1.36, 0.56, 2.23, materials);
  } else if (aisleSide > 0 && leftPocket >= 0.65) {
    const wardrobe = new THREE.Group();
    wardrobe.position.set(0.11 + leftPocket/2, 0, 0.39);
    wardrobe.rotation.y = Math.PI;
    addSlidingWardrobe(wardrobe, 0, 0, leftPocket, 0.56, 2.23, materials);
    g.add(wardrobe);
  }
  return root;
}
