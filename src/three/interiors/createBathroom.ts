import * as THREE from 'three';
import { FT, RoomRect } from '../../data/buildingSpec';
import { roomWallSpans } from './roomWalls';
import { MaterialLibrary } from '../materialLibrary';
import { addBox, addCylinder, RoomBuilderOptions, WALL_H_TYPICAL } from './interiorPrimitives';

/**
 * Modular Bathroom & Toilet Interior Builder:
 * Generates full-height designer wall tile dado, floating fluted-oak vanity with marble counter,
 * ceramic vessel basin + chrome mixer tap, backlit LED mirror, frameless glass shower enclosure
 * with overhead rainfall shower & illuminated shampoo niche, wall-hung ceramic WC with concealed
 * cistern & dual-flush plate, towel rail with folded ivory towel, storage geyser, and exhaust fan.
 */
export function createBathroom(
  roomSpec: RoomRect,
  materials: MaterialLibrary,
  options: RoomBuilderOptions
): THREE.Group {
  const g = new THREE.Group();
  g.name = `Bathroom_${roomSpec.id}`;

  const ceilY = options.ceilingHeight ?? WALL_H_TYPICAL;
  const cx = ((roomSpec.x1 + roomSpec.x2) / 2) * FT;
  const cz = ((roomSpec.z1 + roomSpec.z2) / 2) * FT;
  const wM = (roomSpec.x2 - roomSpec.x1) * FT;
  const dM = (roomSpec.z2 - roomSpec.z1) * FT;

  // Recessed warm bathroom ceiling spotlight
  addCylinder(options.ceilingGroup, 0.06, 0.06, 0.02, 10, cx, ceilY - 0.02, cz, materials.warmLampGlow, false, false);

  // Full-height ceramic spa tile dado detailing along wet walls
  for (const span of roomWallSpans(options.flat, roomSpec)) {
    if (span.kind !== 'solid' || (span.angle !== 0 && span.angle !== -Math.PI / 2)) continue;
    const panel = addBox(g, span.width - 0.012, 2.35, 0.016,
      span.x + Math.sin(span.angle) * 0.117, 1.185, span.z + Math.cos(span.angle) * 0.117, materials.bathWall);
    panel.rotation.y = span.angle;
  }

  // 1. Floating Fluted-Oak Vanity + Calacatta Counter + Vessel Washbasin + Chrome Mixer + Backlit Mirror
  const northZ = roomSpec.z1 * FT + 0.26;
  const vanW = Math.min(0.68, wM * 0.64);
  addBox(g, vanW, 0.34, 0.4, cx, 0.65, northZ, materials.flutedOak, true);
  addBox(g, vanW + 0.02, 0.04, 0.42, cx, 0.83, northZ, materials.calacattaMarble);
  const basinProfile = [[0,0],[0.103,0],[0.153,0.027],[0.182,0.082],[0.183,0.105],
    [0.171,0.105],[0.161,0.071],[0.118,0.031],[0.025,0.019],[0,0.019]];
  const basin = new THREE.Mesh(new THREE.LatheGeometry(basinProfile.map(([r,y]) => new THREE.Vector2(r,y)), 48), materials.ceramicWhite);
  basin.scale.z = 0.78;
  basin.position.set(cx, 0.85, northZ + 0.031);
  basin.castShadow = true;
  g.add(basin);
  addCylinder(g, 0.014, 0.014, 0.003, 16, cx, 0.871, northZ + 0.031, materials.brushedChrome);
  addBox(g, 0.028, 0.18, 0.028, cx, 0.96, northZ - 0.15, materials.brushedChrome);
  addBox(g, 0.026, 0.024, 0.1, cx, 1.04, northZ - 0.1, materials.brushedChrome);
  addBox(g, Math.min(0.64, wM * 0.6), 0.82, 0.025, cx, 1.48, roomSpec.z1 * FT + 0.11, materials.coveLedWarm, false, false);
  addBox(g, Math.min(0.58, wM * 0.54), 0.76, 0.03, cx, 1.48, roomSpec.z1 * FT + 0.13, materials.mirrorGlass);

  // 2. Frameless Tempered Glass Shower Partition + Chrome Trim + Overhead Rainfall Shower + Shampoo Niche
  const showerZ = cz - dM * 0.08;
  addBox(g, wM * 0.74, 2.02, 0.03, cx + wM * 0.08, 1.01, showerZ, materials.glassPartition, false, false);
  addBox(g, 0.04, 2.02, 0.04, cx - wM * 0.28, 1.01, showerZ, materials.brushedChrome);
  addBox(g, 0.22, 0.03, 0.22, cx + wM * 0.22, 2.12, showerZ - 0.22, materials.brushedChrome);
  addBox(g, 0.03, 0.22, 0.03, cx + wM * 0.22, 2.23, showerZ - 0.22, materials.brushedChrome);
  addBox(g, 0.03, 0.42, 0.28, roomSpec.x2 * FT - 0.12, 1.38, showerZ - 0.28, materials.coveLedWarm, false, false);

  // 3. Wall-Hung Ceramic WC + Concealed Cistern Ledge + Chrome Dual-Flush Plate
  const wcZ = roomSpec.z2 * FT - 0.52;
  const wcProfile = [[0.11,0],[0.14,0.013],[0.17,0.12],[0.211,0.25],[0.213,0.285],
    [0.20,0.302],[0.165,0.302],[0.158,0.263],[0.118,0.20],[0.053,0.146],[0,0.146]];
  const wc = new THREE.Mesh(new THREE.LatheGeometry(wcProfile.map(([r,y]) => new THREE.Vector2(r,y)), 40), materials.ceramicWhite);
  wc.scale.z = 1.42;
  wc.position.set(cx + wM * 0.12, 0.14, wcZ);
  wc.castShadow = wc.receiveShadow = true;
  g.add(wc);
  addBox(g, 0.48, 0.94, 0.16, cx + wM * 0.12, 0.48, roomSpec.z2 * FT - 0.18, materials.ceramicWhite);
  addBox(g, 0.18, 0.1, 0.02, cx + wM * 0.12, 0.84, roomSpec.z2 * FT - 0.27, materials.brushedChrome);

  // 4. Chrome Towel Rail with Folded Ivory Spa Towel + Storage Water Heater (Geyser) + Exhaust Fan
  addBox(g, 0.04, 0.04, 0.52, roomSpec.x1 * FT + 0.12, 1.24, cz + 0.2, materials.brushedChrome);
  addBox(g, 0.08, 0.42, 0.34, roomSpec.x1 * FT + 0.15, 1.08, cz + 0.2, materials.towelIvory);
  addCylinder(g, 0.15, 0.15, 0.46, 12, roomSpec.x2 * FT - 0.28, 2.08, northZ + 0.2, materials.applianceWhite);
  addBox(g, 0.24, 0.24, 0.08, roomSpec.x2 * FT - 0.12, 2.22, cz, materials.brushedChrome);

  return g;
}
