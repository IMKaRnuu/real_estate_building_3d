import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { addVaseSprigs } from './vaseSprigs';
import { furnishApartmentLounge } from './apartmentLounge';
import { seatCushion, scatterCushion } from './upholstery';
import { BUILDING, FT, RoomRect } from '../../data/buildingSpec';
import { MaterialLibrary } from '../materialLibrary';
import {
  addBox,
  addCylinder,
  addFramedArt,
  addRoomFalseCeiling,
  RoomBuilderOptions,
  WALL_H_TYPICAL,
} from './interiorPrimitives';

/** Showroom (Flat 1) living layout, in metres from the living room's centre. */
export const SHOWROOM_LIVING = {
  /** Shared centre line of the TV wall, rug and sofa. */
  axis: -1.0,
  sofaWidth: 2.0,
  sofaDepth: 0.84,
  consoleDepth: 0.3,
  sideTableRadius: 0.24,
  /** Centre of the two-seat dining nook on the north wall, west of the foyer. */
  nookX: 0.92,
} as const;

/** A 1.0 m x 0.55 m marble table against the wall, two chairs half tucked under it. */
function addDiningNook(
  parent: THREE.Object3D,
  ceilingGroup: THREE.Object3D,
  x: number,
  wallFace: number,
  ceilY: number,
  mats: MaterialLibrary,
) {
  const width = 1.0, depth = 0.55;
  const z = wallFace + 0.01 + depth / 2;
  addBox(parent, width, 0.04, depth, x, 0.755, z, mats.calacattaMarble, true);
  addBox(parent, width - 0.1, 0.035, depth - 0.1, x, 0.7175, z, mats.brassHardware);
  for (const lx of [-1, 1]) {
    for (const lz of [-1, 1]) {
      addCylinder(parent, 0.026, 0.018, 0.70, 8, x + lx * (width / 2 - 0.07), 0.35, z + lz * (depth / 2 - 0.07), mats.teakWood);
    }
  }
  const bowlProfile = [[0,0], [0.054,0], [0.1,0.023], [0.13,0.056], [0.124,0.058], [0.094,0.028], [0.048,0.008], [0,0.008]];
  const bowl = new THREE.Mesh(new THREE.LatheGeometry(bowlProfile.map(([r,h]) => new THREE.Vector2(r,h)), 36), mats.terracottaPot);
  bowl.position.set(x + 0.18, 0.775, z - 0.04);
  bowl.castShadow = true;
  parent.add(bowl);

  const seats = new THREE.InstancedMesh(new RoundedBoxGeometry(0.44, 0.065, 0.42, 2, 0.026), mats.velvetTeal, 2);
  const backs = new THREE.InstancedMesh(new RoundedBoxGeometry(0.44, 0.42, 0.065, 2, 0.028), mats.velvetTeal, 2);
  const legs = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.015, 0.010, 0.4175, 10), mats.darkBronze, 8);
  const matrix = new THREE.Matrix4();
  // Seat front edge sits 1 cm proud of the table edge, clear of the table legs.
  const seatZ = z + depth / 2 + 0.01 + 0.21;
  let leg = 0;
  for (const [chair, dx] of [-0.26, 0.26].entries()) {
    seats.setMatrixAt(chair, matrix.makeTranslation(x + dx, 0.45, seatZ));
    backs.setMatrixAt(chair, matrix.makeTranslation(x + dx, 0.6925, seatZ + 0.19));
    for (const lx of [-0.18, 0.18]) for (const lz of [-0.17, 0.17]) {
      legs.setMatrixAt(leg++, matrix.makeTranslation(x + dx + lx, 0.20875, seatZ + lz));
    }
  }
  for (const part of [seats, backs, legs]) {
    part.castShadow = part.receiveShadow = true;
    parent.add(part);
  }

  // Two-globe brass pendant centred over the table.
  addCylinder(ceilingGroup, 0.008, 0.008, 0.62, 6, x, ceilY - 0.31, z, mats.brassHardware, false, false);
  addBox(ceilingGroup, 0.56, 0.022, 0.022, x, ceilY - 0.62, z, mats.brassHardware, false, false);
  for (const gx of [-0.22, 0.22]) {
    const globe = new THREE.Mesh(new THREE.SphereGeometry(0.07, 24, 16), mats.warmLampGlow);
    globe.position.set(x + gx, ceilY - 0.70, z);
    ceilingGroup.add(globe);
  }
}

/**
 * Modular Living & Dining Space Builder:
 * Generates multi-part three-seat sofa (segmented cushions, angled backs, armrests,
 * pillows, tapered legs), marble & brass coffee table with decor books/vase,
 * backlit fluted-oak + marble TV feature wall, floating console with soundbar & ambient OLED TV,
 * woven designer rug, framed art, planters, curtains, false ceiling cove, and dining set.
 */
export function createLivingDining(
  roomSpec: RoomRect,
  materials: MaterialLibrary,
  options: RoomBuilderOptions
): THREE.Group {
  const g = new THREE.Group();
  g.name = `LivingDining_${roomSpec.id}`;

  const ceilY = options.ceilingHeight ?? WALL_H_TYPICAL;
  const cx = ((roomSpec.x1 + roomSpec.x2) / 2) * FT;

  addRoomFalseCeiling(options.ceilingGroup, roomSpec, ceilY, true, materials);

  if (options.isShowroom) {
    // FLAGSHIP UNIT 1 LIVING & DINING SHOWROOM
    // The room is 5.43 m x 2.87 m between finished faces and its east end is the flat's
    // circulation hub (foyer, kitchen and bedroom hallway all open onto it). Everything is
    // placed from the finished wall faces so the main routes keep >= 0.9 m clear width:
    //   foyer -> balcony door, foyer -> hallway, foyer -> kitchen.
    const L = SHOWROOM_LIVING;
    const north = roomSpec.z1 * FT + BUILDING.extWallThickFt * FT / 2; // exterior wall face
    const south = roomSpec.z2 * FT - BUILDING.intWallThickFt * FT / 2; // bedroom partition face
    const west = roomSpec.x1 * FT + BUILDING.extWallThickFt * FT / 2; // balcony wall face
    const axis = cx + L.axis;

    // 1. Backlit Calacatta Marble & Vertical Fluted-Oak TV Feature Wall, built out from the wall face.
    addBox(g, 2.4, 2.38, 0.03, axis, 1.24, north + 0.015, materials.flutedOak, true);
    addBox(g, 1.58, 2.24, 0.012, axis, 1.24, north + 0.036, materials.coveLedWarm, false, false);
    addBox(g, 1.5, 2.16, 0.03, axis, 1.24, north + 0.057, materials.calacattaMarble, true);

    const fins = new THREE.InstancedMesh(new THREE.BoxGeometry(0.018, 2.38, 0.016), materials.teakWood, 20);
    const finPose = new THREE.Matrix4();
    for (let i = 0; i < 10; i++) {
      const offset = 0.81 + 0.036 * i;
      for (const [j, side] of [-1, 1].entries()) {
        fins.setMatrixAt(i * 2 + j, finPose.makeTranslation(axis + side * offset, 1.24, north + 0.038));
      }
    }
    fins.castShadow = fins.receiveShadow = true;
    g.add(fins);

    // Slim floating media console (30 cm deep) + soundbar + 65" OLED ambient art display.
    const consoleZ = north + 0.075 + L.consoleDepth / 2;
    addBox(g, 1.9, 0.28, L.consoleDepth, axis, 0.46, consoleZ, materials.glossyCabinetWhite, true);
    addBox(g, 1.9, 0.02, L.consoleDepth + 0.01, axis, 0.61, consoleZ, materials.calacattaMarble);
    addBox(g, 1.8, 0.014, 0.012, axis, 0.46, consoleZ + L.consoleDepth / 2 + 0.006, materials.brassHardware);
    addBox(g, 0.84, 0.06, 0.08, axis, 0.65, north + 0.135, materials.darkBronze);
    addBox(g, 1.62, 0.92, 0.035, axis, 1.40, north + 0.0995, materials.darkBronze);
    addBox(g, 1.56, 0.86, 0.006, axis, 1.40, north + 0.12, materials.tvAmbientScreen, false, false);

    // 2. Woven Geometric Designer Area Rug: anchors the seating, leaves the walkway as open floor.
    addBox(g, 2.3, 0.012, 1.5, axis, 0.016, south - 0.86, materials.designerRug, false, true);

    // 3. Compact three-seat sofa (2.0 m x 0.84 m), backed onto the partition face.
    const sofaZ = south - 0.02 - L.sofaDepth / 2;
    const halfW = L.sofaWidth / 2;
    addBox(g, L.sofaWidth - 0.02, 0.14, L.sofaDepth - 0.02, axis, 0.17, sofaZ, materials.teakWood, true);
    for (const lx of [-(halfW - 0.1), 0, halfW - 0.1]) {
      for (const lz of [-1, 1]) {
        addCylinder(g, 0.024, 0.018, 0.1, 6, axis + lx, 0.05, sofaZ + lz * (L.sofaDepth / 2 - 0.07), materials.darkBronze);
      }
    }
    const seatW = (L.sofaWidth - 0.26) / 3;
    for (let i = -1; i <= 1; i++) {
      const cushion = seatCushion(seatW - 0.01, 0.64, 0.16, materials.sofaFabric);
      cushion.position.set(axis + i * seatW, 0.32, sofaZ - 0.08);
      g.add(cushion);
      addBox(g, seatW - 0.02, 0.42, 0.16, axis + i * seatW, 0.58, sofaZ + L.sofaDepth / 2 - 0.1, materials.sofaFabric);
    }
    for (const side of [-1, 1]) {
      addBox(g, 0.13, 0.5, L.sofaDepth, axis + side * (halfW - 0.065), 0.35, sofaZ, materials.sofaFabric, true);
    }
    const bolster = addCylinder(g, 0.07, 0.07, 0.5, 24, axis + halfW - 0.2, 0.47, sofaZ - 0.02, materials.cushionAccent);
    bolster.rotation.x = Math.PI / 2;
    for (const [i, x] of [-0.62, 0.3].entries()) {
      const pillow = scatterCushion(0.38, 0.34, 0.15, i === 1 ? materials.cushionAccent : materials.velvetTeal);
      pillow.position.set(axis + x, 0.565, sofaZ + 0.19);
      pillow.rotation.set(0.19, -0.16 + i * 0.1, (i - 1) * 0.12);
      g.add(pillow);
    }

    // 4. Marble drum side table at the sofa's east arm with books + sculptural vase.
    // It replaces the centre coffee table, which left only ~0.15 m of legroom and
    // pinched the TV-side walkway; the floor in front of the sofa now stays open.
    const table = new THREE.Group();
    table.position.set(axis + halfW + 0.03 + L.sideTableRadius, 0, sofaZ + 0.05);
    g.add(table);
    addCylinder(table, 0.15, 0.18, 0.46, 32, 0, 0.23, 0, materials.flutedOak, true);
    addCylinder(table, L.sideTableRadius, L.sideTableRadius - 0.01, 0.04, 48, 0, 0.48, 0, materials.calacattaMarble, true);
    const top = 0.5;
    const bookGeometry = new THREE.BoxGeometry(1, 1, 1);
    const covers = new THREE.InstancedMesh(bookGeometry, materials.bedLinen, 4);
    const pages = new THREE.InstancedMesh(bookGeometry, materials.ceilingWhite, 2);
    const bookPose = new THREE.Object3D();
    for (let book = 0; book < 2; book++) {
      const width = 0.24 - book * 0.05;
      const depth = 0.17 - book * 0.03;
      const base = top + book * 0.033;
      const cloth = new THREE.Color(book === 0 ? 0x405553 : 0xad8564);
      bookPose.rotation.y = 0.35 + book * 0.09;
      for (const [side, offset] of [0.002, 0.031].entries()) {
        bookPose.position.set(-0.05, base + offset, 0.06);
        bookPose.scale.set(width, 0.004, depth);
        bookPose.updateMatrix();
        covers.setMatrixAt(book * 2 + side, bookPose.matrix);
        covers.setColorAt(book * 2 + side, cloth);
      }
      bookPose.position.y = base + 0.0165;
      bookPose.scale.set(width - 0.008, 0.025, depth - 0.006);
      bookPose.updateMatrix();
      pages.setMatrixAt(book, bookPose.matrix);
    }
    covers.castShadow = pages.castShadow = true;
    covers.receiveShadow = pages.receiveShadow = true;
    table.add(covers, pages);
    const vaseProfile = [[0.052, 0], [0.084, 0.028], [0.096, 0.105], [0.073, 0.16],
      [0.035, 0.195], [0.035, 0.217], [0.028, 0.217], [0.028, 0.192]];
    const vase = new THREE.Mesh(new THREE.LatheGeometry(vaseProfile.map(([r,y]) => new THREE.Vector2(r,y)), 32), materials.ceramicWhite);
    vase.position.set(0.09, top, -0.08);
    vase.castShadow = true;
    table.add(vase);
    addVaseSprigs(table, 0.09, top + 0.2155, -0.08, materials);

    // 5. Curated Framed Wall Art above the sofa + wall-hugging two-seat dining nook.
    // A free-standing 4-seat set in the hub cut every route below 0.7 m.
    addFramedArt(g, axis - 0.38, 1.54, south - 0.019, 0.62, 0.82, Math.PI, 'right', materials);
    addFramedArt(g, axis + 0.38, 1.54, south - 0.019, 0.62, 0.82, Math.PI, 'left', materials);
    addDiningNook(g, options.ceilingGroup, cx + L.nookX, north, ceilY, materials);

    // 6. Double-layer sheer & taupe drapery stacked clear of the balcony slider.
    for (const [face, dir] of [[north, 1], [south, -1]] as const) {
      addBox(g, 0.06, 2.36, 0.46, west + 0.05, 1.2, face + dir * 0.25, materials.sheerCurtain);
      addBox(g, 0.1, 2.36, 0.26, west + 0.14, 1.2, face + dir * 0.14, materials.draperyTaupe);
    }
    return g;
  }

  furnishApartmentLounge(g, options.ceilingGroup, options.flat, roomSpec, ceilY, materials);
  return g;
}
