import * as THREE from 'three';
import { FT, RoomRect } from '../../data/buildingSpec';
import { MaterialLibrary } from '../materialLibrary';
import {
  addArchedFloorLamp,
  addBox,
  addCylinder,
  addDiningSet,
  addFramedArt,
  addIndoorPlant,
  addRoomFalseCeiling,
  RoomBuilderOptions,
  WALL_H_TYPICAL,
} from './interiorPrimitives';

/**
 * Modular Living & Dining Space Builder:
 * Generates multi-part L-shaped sectional sofa (segmented cushions, angled backs, armrests,
 * throw blanket, pillows, tapered legs), marble & brass coffee table with decor books/vase,
 * backlit fluted-oak + marble TV feature wall, floating console with soundbar & ambient OLED TV,
 * woven designer rug, framed art, floor lamp, planters, curtains, false ceiling cove, and dining set.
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
  const cz = ((roomSpec.z1 + roomSpec.z2) / 2) * FT;
  const wM = (roomSpec.x2 - roomSpec.x1) * FT;
  const dM = (roomSpec.z2 - roomSpec.z1) * FT;

  addRoomFalseCeiling(options.ceilingGroup, roomSpec, ceilY, true, materials);

  if (options.isShowroom) {
    // FLAGSHIP UNIT 1 LIVING & DINING SHOWROOM
    const northWallZ = roomSpec.z1 * FT + 0.24;

    // 1. Backlit Calacatta Marble & Vertical Fluted-Oak TV Feature Wall
    addBox(g, 2.86, 2.38, 0.045, cx - 0.52, 1.24, roomSpec.z1 * FT + 0.1, materials.flutedOak, true);
    addBox(g, 1.98, 2.24, 0.03, cx - 0.52, 1.24, roomSpec.z1 * FT + 0.13, materials.coveLedWarm, false, false);
    addBox(g, 1.9, 2.18, 0.045, cx - 0.52, 1.24, roomSpec.z1 * FT + 0.145, materials.calacattaMarble, true);

    // Floating Media Console + Soundbar + 65" OLED Ambient Art Display
    addBox(g, 2.48, 0.28, 0.4, cx - 0.52, 0.46, northWallZ + 0.02, materials.glossyCabinetWhite, true);
    addBox(g, 2.48, 0.02, 0.41, cx - 0.52, 0.605, northWallZ + 0.02, materials.calacattaMarble);
    addBox(g, 2.36, 0.014, 0.02, cx - 0.52, 0.46, northWallZ + 0.225, materials.brassHardware);
    addBox(g, 0.84, 0.06, 0.08, cx - 0.52, 0.65, northWallZ - 0.04, materials.darkBronze);
    addBox(g, 1.62, 0.92, 0.035, cx - 0.52, 1.36, roomSpec.z1 * FT + 0.18, materials.darkBronze);
    addBox(g, 1.56, 0.86, 0.04, cx - 0.52, 1.36, roomSpec.z1 * FT + 0.188, materials.tvAmbientScreen, false, false);

    // 2. Woven Geometric Designer Area Rug
    addBox(g, 2.9, 0.016, 1.92, cx - 0.52, 0.018, cz + 0.2, materials.designerRug, false, true);

    // 3. Multi-Part L-Shaped Sectional Sofa (Base Plinth, Tapered Legs, 3 Seat Cushions, Backrests, Arm Bolsters & Chaise)
    const sofaCx = cx - 0.48;
    const sofaZ = cz + 0.68;
    // Walnut base rail & tapered legs
    addBox(g, 2.48, 0.1, 0.88, sofaCx, 0.15, sofaZ, materials.teakWood, true);
    for (const lx of [-1.14, 0, 1.14]) {
      for (const lz of [-0.36, 0.36]) {
        addCylinder(g, 0.024, 0.018, 0.12, 6, sofaCx + lx, 0.06, sofaZ + lz, materials.darkBronze);
      }
    }
    // 3 distinct plush seat cushions
    for (let i = -1; i <= 1; i++) {
      addBox(g, 0.78, 0.16, 0.8, sofaCx + i * 0.8, 0.32, sofaZ - 0.02, materials.sofaFabric, true);
      // Angled backrest cushions
      addBox(g, 0.76, 0.42, 0.16, sofaCx + i * 0.8, 0.58, sofaZ + 0.34, materials.sofaFabric);
    }
    // Right armrest + bolster cushion
    addBox(g, 0.18, 0.5, 0.88, sofaCx + 1.21, 0.35, sofaZ, materials.sofaFabric, true);
    addCylinder(g, 0.075, 0.075, 0.56, 10, sofaCx + 1.07, 0.48, sofaZ + 0.02, materials.cushionAccent);
    // Left lounge chaise extension + draped throw blanket
    addBox(g, 0.86, 0.1, 1.04, cx - 1.28, 0.15, cz + 0.02, materials.teakWood);
    addBox(g, 0.86, 0.18, 1.04, cx - 1.28, 0.32, cz + 0.02, materials.sofaFabric, true);
    addBox(g, 0.74, 0.04, 0.5, cx - 1.28, 0.42, cz - 0.14, materials.cushionAccent);
    // Accent throw pillows
    addBox(g, 0.38, 0.32, 0.14, cx - 1.04, 0.56, cz + 0.88, materials.velvetTeal);
    addBox(g, 0.38, 0.32, 0.14, cx - 0.44, 0.56, cz + 0.88, materials.cushionAccent);
    addBox(g, 0.38, 0.32, 0.14, cx + 0.2, 0.56, cz + 0.88, materials.velvetTeal);

    // 4. Calacatta Marble & Brushed-Brass Coffee Table + Books & Sculptural Ceramic Vase
    addBox(g, 1.12, 0.045, 0.62, cx - 0.3, 0.39, cz - 0.02, materials.calacattaMarble, true);
    addBox(g, 1.0, 0.03, 0.5, cx - 0.3, 0.35, cz - 0.02, materials.brassHardware);
    for (const lx of [-0.46, 0.46]) {
      for (const lz of [-0.22, 0.22]) {
        addBox(g, 0.025, 0.34, 0.025, cx - 0.3 + lx, 0.18, cz - 0.02 + lz, materials.brassHardware);
      }
    }
    addBox(g, 0.28, 0.04, 0.22, cx - 0.48, 0.43, cz - 0.05, materials.velvetTeal);
    addBox(g, 0.24, 0.035, 0.18, cx - 0.46, 0.465, cz - 0.04, materials.terracottaPot);
    addCylinder(g, 0.055, 0.085, 0.2, 12, cx - 0.06, 0.51, cz + 0.02, materials.ceramicWhite);

    // 5. Curated Framed Wall Art + Arched Brass Floor Lamp + 4-Seater Dining Nook
    addFramedArt(g, cx - 0.88, 1.54, roomSpec.z2 * FT - 0.12, 0.62, 0.82, Math.PI, 1, materials);
    addFramedArt(g, cx - 0.12, 1.54, roomSpec.z2 * FT - 0.12, 0.62, 0.82, Math.PI, 2, materials);
    addArchedFloorLamp(g, cx + 0.88, cz + 0.88, Math.PI * 0.78, materials);
    addDiningSet(g, options.ceilingGroup, cx + 1.62, cz + 0.16, ceilY, materials);

    // 6. Indoor Fiddle-Leaf Fig Planter + Double-Layer Sheer & Taupe Blackout Drapery
    addIndoorPlant(g, roomSpec.x1 * FT + 0.44, roomSpec.z1 * FT + 0.46, 1.18, materials);
    addBox(g, 0.08, 2.36, 0.46, roomSpec.x1 * FT + 0.15, 1.2, roomSpec.z1 * FT + 0.34, materials.sheerCurtain);
    addBox(g, 0.1, 2.36, 0.26, roomSpec.x1 * FT + 0.18, 1.2, roomSpec.z1 * FT + 0.2, materials.draperyTaupe);
    addBox(g, 0.08, 2.36, 0.46, roomSpec.x1 * FT + 0.15, 1.2, roomSpec.z2 * FT - 0.34, materials.sheerCurtain);
    addBox(g, 0.1, 2.36, 0.26, roomSpec.x1 * FT + 0.18, 1.2, roomSpec.z2 * FT - 0.2, materials.draperyTaupe);
    return g;
  }

  // STANDARD SHOWROOM LIVING & DINING FOR UNITS 2–9 (Dimension-Responsive)
  const sofaW = Math.min(2.48, wM * 0.64);
  const sofaZ = cz + dM * 0.16;

  // Area rug
  addBox(g, Math.min(wM * 0.8, 2.85), 0.016, Math.min(dM * 0.58, 2.15), cx, 0.018, cz + dM * 0.04, materials.designerRug);

  // Multi-part sofa (plinth, seat cushions, backrest, arms, accent cushions)
  addBox(g, sofaW, 0.12, 0.86, cx, 0.14, sofaZ, materials.teakWood);
  addBox(g, sofaW - 0.28, 0.18, 0.82, cx, 0.3, sofaZ - 0.02, materials.sofaFabric, true);
  addBox(g, sofaW, 0.44, 0.16, cx, 0.55, sofaZ + 0.35, materials.sofaFabric);
  addBox(g, 0.15, 0.46, 0.86, cx - sofaW / 2 + 0.075, 0.34, sofaZ, materials.sofaFabric);
  addBox(g, 0.15, 0.46, 0.86, cx + sofaW / 2 - 0.075, 0.34, sofaZ, materials.sofaFabric);
  addBox(g, 0.36, 0.3, 0.14, cx - sofaW * 0.28, 0.54, sofaZ + 0.22, materials.velvetTeal);
  addBox(g, 0.36, 0.3, 0.14, cx + sofaW * 0.28, 0.54, sofaZ + 0.22, materials.cushionAccent);

  // Marble & Brass Coffee Table + Decor Books
  const ctW = Math.min(1.1, sofaW * 0.54);
  addBox(g, ctW, 0.045, 0.56, cx, 0.38, cz - dM * 0.05, materials.calacattaMarble, true);
  for (const lx of [-ctW * 0.42, ctW * 0.42]) {
    for (const lz of [-0.2, 0.2]) {
      addBox(g, 0.024, 0.34, 0.024, cx + lx, 0.18, cz - dM * 0.05 + lz, materials.brassHardware);
    }
  }
  addBox(g, 0.28, 0.04, 0.22, cx - 0.12, 0.42, cz - dM * 0.05, materials.terracottaPot);

  // Fluted-Oak & Marble TV Feature Wall + Floating Console + OLED Display
  const tvW = Math.min(2.15, wM * 0.58);
  addBox(g, tvW + 0.36, 2.25, 0.045, cx, 1.2, cz - dM * 0.38, materials.flutedOak);
  addBox(g, tvW * 0.82, 2.08, 0.05, cx, 1.2, cz - dM * 0.365, materials.calacattaMarble);
  addBox(g, tvW, 0.28, 0.36, cx, 0.42, cz - dM * 0.32, materials.glossyCabinetWhite);
  addBox(g, tvW * 0.72, 0.78, 0.04, cx, 1.26, cz - dM * 0.34, materials.tvAmbientScreen, false, false);

  // Arched brass floor lamp + framed wall art + indoor planter
  addArchedFloorLamp(g, cx + sofaW / 2 + 0.24, sofaZ + 0.16, Math.PI, materials);
  if (dM >= 4.4) {
    addDiningSet(g, options.ceilingGroup, cx, roomSpec.z1 * FT + 1.15, ceilY, materials);
  }
  addIndoorPlant(g, roomSpec.x1 * FT + 0.45, roomSpec.z2 * FT - 0.45, 1.02, materials);

  return g;
}
