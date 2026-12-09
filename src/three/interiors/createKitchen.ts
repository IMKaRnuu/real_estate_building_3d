import * as THREE from 'three';
import { FT, RoomRect } from '../../data/buildingSpec';
import { MaterialLibrary } from '../materialLibrary';
import { addBox, RoomBuilderOptions, WALL_H_TYPICAL } from './interiorPrimitives';

/**
 * Modular Kitchen Interior Builder:
 * Generates handleless modular base cabinets with recessed shadow toe-kick, polished black granite
 * countertop, designer ceramic dado backsplash, under-cabinet warm LED task strip, stainless steel
 * sink basin with curved chrome faucet, 4-burner glass cooktop hob, glass/steel chimney hood,
 * overhead cabinets, wall-mounted RO water purifier, exhaust fan, and brushed-steel refrigerator.
 */
export function createKitchen(
  roomSpec: RoomRect,
  materials: MaterialLibrary,
  options: RoomBuilderOptions
): THREE.Group {
  const g = new THREE.Group();
  g.name = `Kitchen_${roomSpec.id}`;

  const ceilY = options.ceilingHeight ?? WALL_H_TYPICAL;
  const wM = (roomSpec.x2 - roomSpec.x1) * FT;
  const dM = (roomSpec.z2 - roomSpec.z1) * FT;
  const northZ = roomSpec.z1 * FT + 0.44;
  const eastX = roomSpec.x2 * FT - 0.38;
  const cx = ((roomSpec.x1 + roomSpec.x2) / 2) * FT;
  const cz = ((roomSpec.z1 + roomSpec.z2) / 2) * FT;

  // Recessed kitchen ceiling linear LED fixture
  addBox(
    options.ceilingGroup,
    Math.max(0.8, wM * 0.68),
    0.025,
    0.12,
    cx,
    ceilY - 0.02,
    cz,
    materials.warmLampGlow,
    false,
    false
  );

  if (options.isShowroom) {
    const counterLen = wM - 0.95;
    const counterX = roomSpec.x1 * FT + counterLen / 2 + 0.18;

    // Base cabinets + recessed dark toe-kick plinth + subtle horizontal drawer groove
    addBox(g, counterLen, 0.78, 0.66, counterX, 0.45, northZ, materials.glossyCabinetWhite, true);
    addBox(g, counterLen, 0.08, 0.6, counterX, 0.04, northZ + 0.02, materials.darkBronze);
    addBox(g, counterLen - 0.04, 0.012, 0.014, counterX, 0.54, northZ + 0.335, materials.darkBronze);

    // Polished black granite worktop + designer dado backsplash + under-cabinet LED strip
    addBox(g, counterLen + 0.04, 0.05, 0.72, counterX, 0.865, northZ, materials.graniteBlack, true);
    addBox(g, counterLen, 0.72, 0.03, counterX, 1.24, roomSpec.z1 * FT + 0.11, materials.bathWall);
    addBox(g, counterLen * 0.86, 0.02, 0.03, counterX, 1.56, roomSpec.z1 * FT + 0.18, materials.coveLedWarm, false, false);

    // Recessed Double Stainless-Steel Sink Basin + Curved Chrome Gooseneck Faucet
    addBox(g, 0.78, 0.03, 0.46, counterX - 0.62, 0.892, northZ, materials.brushedChrome);
    addBox(g, 0.7, 0.015, 0.38, counterX - 0.62, 0.902, northZ, materials.darkBronze);
    addBox(g, 0.035, 0.36, 0.035, counterX - 0.62, 1.07, northZ - 0.22, materials.brushedChrome);
    addBox(g, 0.035, 0.035, 0.17, counterX - 0.62, 1.24, northZ - 0.14, materials.brushedChrome);
    addBox(g, 0.03, 0.06, 0.03, counterX - 0.62, 1.21, northZ - 0.06, materials.brushedChrome);

    // 4-Burner Glass Cooktop Hob + Burner Grates + Curved Glass & Steel Chimney Hood
    addBox(g, 0.7, 0.04, 0.52, counterX + 0.55, 0.9, northZ, materials.oledScreen);
    for (const bx of [-0.17, 0.17]) {
      for (const bz of [-0.12, 0.12]) {
        addBox(g, 0.13, 0.018, 0.13, counterX + 0.55 + bx, 0.925, northZ + bz, materials.darkBronze);
      }
    }
    addBox(g, 0.78, 0.08, 0.5, counterX + 0.55, 1.74, northZ - 0.04, materials.glassPartition, false, false);
    addBox(g, 0.74, 0.12, 0.44, counterX + 0.55, 1.8, northZ - 0.06, materials.brushedChrome);
    addBox(g, 0.28, 0.68, 0.26, counterX + 0.55, 2.2, northZ - 0.14, materials.brushedChrome);

    // Overhead cabinets flanking chimney + Espresso machine + Teak chopping board
    addBox(g, 0.74, 0.62, 0.36, counterX - 0.08, 1.9, northZ - 0.14, materials.glossyCabinetWhite);
    addBox(g, 0.26, 0.32, 0.24, counterX - 0.05, 1.04, northZ - 0.12, materials.darkBronze);
    addBox(g, 0.34, 0.025, 0.24, counterX + 0.05, 0.905, northZ + 0.12, materials.teakWood);

    // Brochure Wall-Mounted RO Water Purifier + Exhaust Fan
    addBox(g, 0.34, 0.46, 0.22, counterX - 1.18, 1.56, roomSpec.z1 * FT + 0.2, materials.applianceWhite);
    addBox(g, 0.28, 0.28, 0.12, counterX + 1.15, 2.18, roomSpec.z1 * FT + 0.15, materials.brushedChrome);

    // Full-Height Modular Pantry Tower + Built-In Oven/Microwave + Double-Door Brushed-Steel Refrigerator
    addBox(g, 0.58, 2.24, dM - 1.15, eastX, 1.12, roomSpec.z1 * FT + (dM - 1.15) / 2 + 0.2, materials.glossyCabinetWhite, true);
    addBox(g, 0.04, 0.52, 0.58, eastX - 0.29, 1.24, cz - 0.1, materials.oledScreen);
    addBox(g, 0.04, 0.36, 0.54, eastX - 0.29, 1.72, cz - 0.1, materials.oledScreen);
    addBox(g, 0.66, 1.88, 0.68, eastX - 0.04, 0.94, roomSpec.z2 * FT - 0.5, materials.liftDoorSteel, true);
    addBox(g, 0.03, 0.92, 0.03, eastX - 0.38, 1.1, roomSpec.z2 * FT - 0.52, materials.brushedChrome);
    addBox(g, 0.03, 0.92, 0.03, eastX - 0.38, 1.1, roomSpec.z2 * FT - 0.46, materials.brushedChrome);
    return g;
  }

  // STANDARD MODULAR KITCHEN FOR UNITS 2–9
  const platLen = Math.max(1.4, wM - 0.55);
  addBox(g, platLen, 0.78, 0.62, cx, 0.45, northZ, materials.glossyCabinetWhite, true);
  addBox(g, platLen, 0.08, 0.56, cx, 0.04, northZ + 0.02, materials.darkBronze);
  addBox(g, platLen + 0.03, 0.05, 0.68, cx, 0.865, northZ, materials.graniteBlack);
  addBox(g, platLen, 0.66, 0.03, cx, 1.22, roomSpec.z1 * FT + 0.11, materials.bathWall);
  addBox(g, platLen * 0.82, 0.02, 0.03, cx, 1.56, roomSpec.z1 * FT + 0.16, materials.coveLedWarm, false, false);
  addBox(g, platLen * 0.58, 0.58, 0.36, cx - platLen * 0.15, 1.88, northZ - 0.12, materials.glossyCabinetWhite);

  // Sink + chrome gooseneck tap
  addBox(g, 0.58, 0.03, 0.42, cx - platLen * 0.24, 0.892, northZ, materials.brushedChrome);
  addBox(g, 0.03, 0.32, 0.03, cx - platLen * 0.24, 1.05, northZ - 0.19, materials.brushedChrome);
  addBox(g, 0.03, 0.03, 0.14, cx - platLen * 0.24, 1.2, northZ - 0.12, materials.brushedChrome);

  // Cooktop hob + chimney hood
  addBox(g, 0.6, 0.04, 0.46, cx + platLen * 0.22, 0.895, northZ, materials.oledScreen);
  addBox(g, 0.66, 0.14, 0.44, cx + platLen * 0.22, 1.74, northZ - 0.06, materials.brushedChrome);
  addBox(g, 0.24, 0.6, 0.24, cx + platLen * 0.22, 2.1, northZ - 0.12, materials.brushedChrome);

  // RO Purifier + Exhaust Fan + Refrigerator bay
  addBox(g, 0.3, 0.42, 0.2, cx - platLen * 0.38, 1.5, northZ - 0.18, materials.applianceWhite);
  addBox(g, 0.26, 0.26, 0.1, cx + platLen * 0.38, 2.12, northZ - 0.22, materials.brushedChrome);
  if (dM > 2.0) {
    addBox(g, 0.64, 1.84, 0.64, roomSpec.x2 * FT - 0.44, 0.92, cz + dM * 0.22, materials.liftDoorSteel, true);
    addBox(g, 0.03, 0.85, 0.03, roomSpec.x2 * FT - 0.77, 1.08, cz + dM * 0.2, materials.brushedChrome);
  }

  return g;
}
