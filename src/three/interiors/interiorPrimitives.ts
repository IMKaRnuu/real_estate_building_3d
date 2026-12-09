import * as THREE from 'three';
import { BUILDING, FT, RoomRect, WallSegmentSpec } from '../../data/buildingSpec';
import { MaterialLibrary } from '../materialLibrary';

export interface WallCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface RoomBuilderOptions {
  ceilingGroup: THREE.Object3D;
  ceilingHeight?: number;
  isShowroom?: boolean;
  isMaster?: boolean;
}

export const WALL_H_TYPICAL = BUILDING.floorH - 0.16; // ~2.74 m clear ceiling height
export const WALL_H_GROUND = BUILDING.groundH - 0.3; // ~3.90 m ground floor retail/lobby
export const DOOR_H = 2.18; // ~7'2" flush laminate door height
export const SILL_H = 0.96; // Kitchen & bath window sill height
export const WIN_TOP_H = 2.24;

export function addBox(
  parent: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  mat: THREE.Material,
  castShadow = false,
  receiveShadow = true
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = castShadow;
  m.receiveShadow = receiveShadow;
  parent.add(m);
  return m;
}

export function addCylinder(
  parent: THREE.Object3D,
  rTop: number,
  rBot: number,
  h: number,
  radialSegments: number,
  x: number,
  y: number,
  z: number,
  mat: THREE.Material,
  castShadow = false,
  receiveShadow = true
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h, radialSegments), mat);
  m.position.set(x, y, z);
  m.castShadow = castShadow;
  m.receiveShadow = receiveShadow;
  parent.add(m);
  return m;
}

/**
 * Architectural Wall-Segment Engine:
 * Builds calibrated wall thickness, floor skirting boards, door frames + threshold trims,
 * open laminated teak door leaves with brass levers, recessed window sills & mullions,
 * double-track aluminum French sliding doors, and cutaway top wall caps.
 */
export function buildWallSegment(
  parent: THREE.Object3D,
  cutCapsGroup: THREE.Group,
  colliders: WallCollider[],
  spec: WallSegmentSpec,
  wallH: number,
  mats: MaterialLibrary
) {
  const dx = spec.x2 - spec.x1;
  const dz = spec.z2 - spec.z1;
  const lenFt = Math.hypot(dx, dz);
  if (lenFt < 0.2) return;

  const isHorizontal = Math.abs(dx) >= Math.abs(dz);
  const thickFt = spec.thickFt ?? (spec.exterior ? BUILDING.extWallThickFt : BUILDING.intWallThickFt);
  const thickM = thickFt * FT;

  const startFt = isHorizontal ? Math.min(spec.x1, spec.x2) : Math.min(spec.z1, spec.z2);
  const fixedFt = isHorizontal ? (spec.z1 + spec.z2) / 2 : (spec.x1 + spec.x2) / 2;
  const fixedM = fixedFt * FT;

  const openings = [...(spec.openings ?? [])]
    .map((o) => {
      const a = Math.max(0.25, o.offsetFt - o.widthFt / 2);
      const b = Math.min(lenFt - 0.25, o.offsetFt + o.widthFt / 2);
      return { ...o, a, b };
    })
    .filter((o) => o.b > o.a + 0.2)
    .sort((u, v) => u.a - v.a);

  const wallMat = spec.glassPartition ? mats.glassPartition : mats.gypsumWall;

  const addSolidSpan = (
    aFt: number,
    bFt: number,
    yBot: number,
    yTop: number,
    addCap: boolean,
    addCol: boolean
  ) => {
    const spanFt = bFt - aFt;
    if (spanFt < 0.08 || yTop <= yBot + 0.02) return;
    const midM = (startFt + (aFt + bFt) / 2) * FT;
    const lenM = spanFt * FT;
    const hM = yTop - yBot;
    const yMid = (yBot + yTop) / 2;

    const w = isHorizontal ? lenM : thickM;
    const d = isHorizontal ? thickM : lenM;
    const x = isHorizontal ? midM : fixedM;
    const z = isHorizontal ? fixedM : midM;

    addBox(parent, w, hM, d, x, yMid, z, wallMat, true, true);

    // Architectural skirting / baseboard molding along wall bases (both faces)
    if (yBot <= 0.01 && hM >= 0.4 && !spec.glassPartition && lenM >= 0.25) {
      const skirtH = 0.095;
      const skirtProud = 0.016;
      addBox(
        parent,
        isHorizontal ? lenM : thickM + skirtProud * 2,
        skirtH,
        isHorizontal ? thickM + skirtProud * 2 : lenM,
        x,
        skirtH / 2 + 0.01,
        z,
        mats.whiteTrim,
        false,
        true
      );
    }

    if (addCap && !spec.glassPartition) {
      addBox(
        cutCapsGroup,
        w + 0.008,
        0.032,
        d + 0.008,
        x,
        yTop + 0.016,
        z,
        mats.cutWallCap,
        false,
        false
      );
    }

    if (addCol) {
      colliders.push({
        minX: x - w / 2 - 0.06,
        maxX: x + w / 2 + 0.06,
        minZ: z - d / 2 - 0.06,
        maxZ: z + d / 2 + 0.06,
      });
    }
  };

  let cursor = 0;
  for (const op of openings) {
    if (op.a > cursor + 0.08) {
      addSolidSpan(cursor, op.a, 0, wallH, true, true);
    }

    const opCenterM = (startFt + (op.a + op.b) / 2) * FT;
    const opLenM = (op.b - op.a) * FT;
    const x = isHorizontal ? opCenterM : fixedM;
    const z = isHorizontal ? fixedM : opCenterM;

    if (op.kind === 'door') {
      addSolidSpan(op.a, op.b, DOOR_H, wallH, false, false);

      // Teakwood architrave jambs, head frame & floor granite threshold trim
      const jambT = 0.058;
      const frameDepth = thickM + 0.036;
      if (isHorizontal) {
        addBox(parent, jambT, DOOR_H, frameDepth, x - opLenM / 2 + jambT / 2, DOOR_H / 2, z, mats.teakWood);
        addBox(parent, jambT, DOOR_H, frameDepth, x + opLenM / 2 - jambT / 2, DOOR_H / 2, z, mats.teakWood);
        addBox(parent, opLenM, jambT, frameDepth, x, DOOR_H - jambT / 2, z, mats.teakWood);
        addBox(parent, opLenM - jambT, 0.016, thickM + 0.04, x, 0.014, z, mats.graniteBlack, false, true);
      } else {
        addBox(parent, frameDepth, DOOR_H, jambT, x, DOOR_H / 2, z - opLenM / 2 + jambT / 2, mats.teakWood);
        addBox(parent, frameDepth, DOOR_H, jambT, x, DOOR_H / 2, z + opLenM / 2 - jambT / 2, mats.teakWood);
        addBox(parent, frameDepth, jambT, opLenM, x, DOOR_H - jambT / 2, z, mats.teakWood);
        addBox(parent, thickM + 0.04, 0.016, opLenM - jambT, x, 0.014, z, mats.graniteBlack, false, true);
      }

      // Open hinged laminated teakwood door leaf with brushed brass lever handle & reveal groove
      const leafW = Math.max(0.55, opLenM - jambT * 2);
      const leafPivot = new THREE.Group();
      const hingeAtStart = (op.hingeEnd ?? 'start') === 'start';
      const swing = op.swingDir ?? 1;
      const openAng = (op.openAngle ?? 0.88) * swing;

      if (isHorizontal) {
        leafPivot.position.set(
          hingeAtStart ? x - opLenM / 2 + jambT : x + opLenM / 2 - jambT,
          0,
          z
        );
        leafPivot.rotation.y = hingeAtStart ? -openAng : openAng;
        const leafDir = hingeAtStart ? 1 : -1;
        addBox(leafPivot, leafW, DOOR_H - 0.04, 0.044, (leafDir * leafW) / 2, (DOOR_H - 0.04) / 2, 0, mats.teakWood, true);
        addBox(leafPivot, 0.13, 0.028, 0.095, leafDir * (leafW - 0.12), 1.02, 0, mats.brassHardware);
      } else {
        leafPivot.position.set(
          x,
          0,
          hingeAtStart ? z - opLenM / 2 + jambT : z + opLenM / 2 - jambT
        );
        leafPivot.rotation.y = hingeAtStart ? openAng : -openAng;
        const leafDir = hingeAtStart ? 1 : -1;
        addBox(leafPivot, 0.044, DOOR_H - 0.04, leafW, 0, (DOOR_H - 0.04) / 2, (leafDir * leafW) / 2, mats.teakWood, true);
        addBox(leafPivot, 0.095, 0.028, 0.13, 0, 1.02, leafDir * (leafW - 0.12), mats.brassHardware);
      }
      parent.add(leafPivot);
    } else if (op.kind === 'open') {
      // Cased open archway with floor threshold transition strip
      addSolidSpan(op.a, op.b, DOOR_H + 0.12, wallH, false, false);
      if (isHorizontal) {
        addBox(parent, opLenM, 0.012, thickM + 0.02, x, 0.012, z, mats.brassHardware, false, true);
      } else {
        addBox(parent, thickM + 0.02, 0.012, opLenM, x, 0.012, z, mats.brassHardware, false, true);
      }
    } else if (op.kind === 'window') {
      // Lower sill wall + stone window sill ledge + anodized aluminum sliding window
      addSolidSpan(op.a, op.b, 0, SILL_H, false, true);
      addSolidSpan(op.a, op.b, WIN_TOP_H, wallH, true, false);
      const winH = WIN_TOP_H - SILL_H;
      const winY = (SILL_H + WIN_TOP_H) / 2;

      if (isHorizontal) {
        addBox(parent, opLenM + 0.06, 0.032, thickM + 0.06, x, SILL_H + 0.016, z, mats.graniteBlack);
        addBox(parent, opLenM, 0.05, thickM * 0.72, x, SILL_H + 0.04, z, mats.darkBronze);
        addBox(parent, opLenM, 0.05, thickM * 0.72, x, WIN_TOP_H - 0.025, z, mats.darkBronze);
        addBox(parent, 0.05, winH, thickM * 0.6, x, winY, z, mats.darkBronze);
        addBox(parent, opLenM - 0.06, winH - 0.08, 0.03, x, winY, z, mats.windowGlass, false, false);
      } else {
        addBox(parent, thickM + 0.06, 0.032, opLenM + 0.06, x, SILL_H + 0.016, z, mats.graniteBlack);
        addBox(parent, thickM * 0.72, 0.05, opLenM, x, SILL_H + 0.04, z, mats.darkBronze);
        addBox(parent, thickM * 0.72, 0.05, opLenM, x, WIN_TOP_H - 0.025, z, mats.darkBronze);
        addBox(parent, thickM * 0.6, winH, 0.05, x, winY, z, mats.darkBronze);
        addBox(parent, 0.03, winH - 0.08, opLenM - 0.06, x, winY, z, mats.windowGlass, false, false);
      }
    } else if (op.kind === 'french') {
      const frenchH = Math.min(wallH - 0.28, 2.34);
      addSolidSpan(op.a, op.b, frenchH, wallH, true, false);
      if (spec.exterior) {
        // Exterior balcony MS/bronze railing parapet with safety glass & vertical balusters
        addSolidSpan(op.a, op.b, 0, 0.04, false, true);
        const railH = 1.04;
        const postCount = Math.max(2, Math.floor(opLenM / 0.95) + 1);
        if (isHorizontal) {
          addBox(parent, opLenM, 0.055, 0.055, x, railH, z, mats.darkBronze);
          addBox(parent, opLenM, 0.04, 0.04, x, 0.08, z, mats.darkBronze);
          addBox(parent, opLenM, railH - 0.1, 0.028, x, railH / 2 + 0.02, z, mats.windowGlass, false, false);
          for (let p = 0; p < postCount; p++) {
            const px = x - opLenM / 2 + (p / (postCount - 1)) * opLenM;
            addBox(parent, 0.036, railH, 0.036, px, railH / 2, z, mats.darkBronze);
          }
        } else {
          addBox(parent, 0.055, 0.055, opLenM, x, railH, z, mats.darkBronze);
          addBox(parent, 0.04, 0.04, opLenM, x, 0.08, z, mats.darkBronze);
          addBox(parent, 0.028, railH - 0.1, opLenM, x, railH / 2 + 0.02, z, mats.windowGlass, false, false);
          for (let p = 0; p < postCount; p++) {
            const pz = z - opLenM / 2 + (p / (postCount - 1)) * opLenM;
            addBox(parent, 0.036, railH, 0.036, x, railH / 2, pz, mats.darkBronze);
          }
        }
      } else {
        // Interior anodized aluminum French sliding doors onto balcony/AT (center walkable!)
        const panelLen = opLenM * 0.34;
        if (isHorizontal) {
          addBox(parent, opLenM, 0.026, 0.09, x, 0.015, z, mats.darkBronze);
          addBox(parent, opLenM, 0.05, 0.095, x, frenchH - 0.025, z, mats.darkBronze);
          for (const side of [-1, 1]) {
            const px = x + side * (opLenM / 2 - panelLen / 2);
            addBox(parent, panelLen, frenchH - 0.08, 0.036, px, frenchH / 2, z + side * 0.02, mats.windowGlass, false, false);
            addBox(parent, 0.045, frenchH - 0.06, 0.055, px - side * (panelLen / 2), frenchH / 2, z + side * 0.02, mats.darkBronze);
          }
        } else {
          addBox(parent, 0.09, 0.026, opLenM, x, 0.015, z, mats.darkBronze);
          addBox(parent, 0.095, 0.05, opLenM, x, frenchH - 0.025, z, mats.darkBronze);
          for (const side of [-1, 1]) {
            const pz = z + side * (opLenM / 2 - panelLen / 2);
            addBox(parent, 0.036, frenchH - 0.08, panelLen, x + side * 0.02, frenchH / 2, pz, mats.windowGlass, false, false);
            addBox(parent, 0.055, frenchH - 0.06, 0.045, x + side * 0.02, frenchH / 2, pz - side * (panelLen / 2), mats.darkBronze);
          }
        }
      }
    }

    cursor = op.b;
  }

  if (lenFt - cursor > 0.08) {
    addSolidSpan(cursor, lenFt, 0, wallH, true, true);
  }
}

export function addFramedArt(
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  rotY: number,
  artVariant: 1 | 2,
  mats: MaterialLibrary
) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  addBox(g, w + 0.05, h + 0.05, 0.028, 0, 0, 0, mats.brassHardware, false, false);
  addBox(g, w, h, 0.032, 0, 0, 0.004, artVariant === 1 ? mats.artFrame1 : mats.artFrame2, false, false);
  parent.add(g);
}

export function addArchedFloorLamp(
  parent: THREE.Object3D,
  x: number,
  z: number,
  rotY: number,
  mats: MaterialLibrary
) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rotY;
  addCylinder(g, 0.17, 0.19, 0.05, 12, 0, 0.025, 0, mats.calacattaMarble);
  addCylinder(g, 0.015, 0.019, 1.72, 8, 0, 0.88, 0, mats.brassHardware);
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.45, 8), mats.brassHardware);
  arm.position.set(0.16, 1.78, 0);
  arm.rotation.z = -1.15;
  const shade = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), mats.warmLampGlow);
  shade.position.set(0.36, 1.66, 0);
  g.add(arm, shade);
  parent.add(g);
}

export function addCeilingFan(
  parent: THREE.Object3D,
  x: number,
  z: number,
  ceilY: number,
  mats: MaterialLibrary
) {
  const g = new THREE.Group();
  g.position.set(x, ceilY - 0.24, z);
  addCylinder(g, 0.018, 0.018, 0.24, 8, 0, 0.12, 0, mats.darkBronze);
  addCylinder(g, 0.12, 0.12, 0.07, 12, 0, 0, 0, mats.brassHardware);
  addCylinder(g, 0.08, 0.08, 0.02, 10, 0, -0.04, 0, mats.warmLampGlow);
  for (let i = 0; i < 3; i++) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.016, 0.11), mats.teakWood);
    const a = (i * Math.PI * 2) / 3 + 0.4;
    blade.position.set(Math.cos(a) * 0.34, 0, Math.sin(a) * 0.34);
    blade.rotation.y = -a;
    g.add(blade);
  }
  parent.add(g);
}

export function addRoomFalseCeiling(
  ceilingGroup: THREE.Object3D,
  r: RoomRect,
  ceilY: number,
  addFan: boolean,
  mats: MaterialLibrary
) {
  const wM = (r.x2 - r.x1) * FT;
  const dM = (r.z2 - r.z1) * FT;
  const cx = ((r.x1 + r.x2) / 2) * FT;
  const cz = ((r.z1 + r.z2) / 2) * FT;
  if (wM < 2.2 || dM < 2.2) return;

  // Recessed perimeter gypsum tray soffit with glowing 3000K warm LED cove strip
  const border = 0.34;
  const trayH = 0.11;
  const yTray = ceilY - trayH / 2;
  addBox(ceilingGroup, wM - 0.16, trayH, border, cx, yTray, r.z1 * FT + border / 2 + 0.08, mats.ceilingWhite, false, false);
  addBox(ceilingGroup, wM - 0.16, trayH, border, cx, yTray, r.z2 * FT - border / 2 - 0.08, mats.ceilingWhite, false, false);
  addBox(ceilingGroup, border, trayH, dM - border * 2 - 0.16, r.x1 * FT + border / 2 + 0.08, yTray, cz, mats.ceilingWhite, false, false);
  addBox(ceilingGroup, border, trayH, dM - border * 2 - 0.16, r.x2 * FT - border / 2 - 0.08, yTray, cz, mats.ceilingWhite, false, false);

  const coveW = Math.max(0.4, wM - border * 2 - 0.18);
  const coveD = Math.max(0.4, dM - border * 2 - 0.18);
  const yLed = ceilY - 0.05;
  addBox(ceilingGroup, coveW, 0.025, 0.04, cx, yLed, cz - coveD / 2, mats.coveLedWarm, false, false);
  addBox(ceilingGroup, coveW, 0.025, 0.04, cx, yLed, cz + coveD / 2, mats.coveLedWarm, false, false);
  addBox(ceilingGroup, 0.04, 0.025, coveD, cx - coveW / 2, yLed, cz, mats.coveLedWarm, false, false);
  addBox(ceilingGroup, 0.04, 0.025, coveD, cx + coveW / 2, yLed, cz, mats.coveLedWarm, false, false);

  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      addCylinder(
        ceilingGroup,
        0.055,
        0.055,
        0.02,
        10,
        cx + sx * (wM * 0.36),
        ceilY - trayH - 0.008,
        cz + sz * (dM * 0.36),
        mats.warmLampGlow,
        false,
        false
      );
    }
  }

  if (addFan) {
    addCeilingFan(ceilingGroup, cx, cz, ceilY, mats);
  }
}

export function addIndoorPlant(
  parent: THREE.Object3D,
  x: number,
  z: number,
  scale: number,
  mats: MaterialLibrary
) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  addCylinder(g, 0.18 * scale, 0.14 * scale, 0.36 * scale, 12, 0, 0.18 * scale, 0, mats.terracottaPot, true);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.18 * scale, 0.018 * scale, 6, 12), mats.terracottaPot);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.36 * scale;
  g.add(rim);

  addCylinder(g, 0.02 * scale, 0.026 * scale, 0.58 * scale, 6, 0, 0.46 * scale, 0, mats.palmTrunk);

  const offsets: Array<[number, number, number, number]> = [
    [0, 0.82, 0, 1.15],
    [0.15, 0.66, 0.1, 0.88],
    [-0.15, 0.7, -0.09, 0.9],
    [0.08, 0.6, -0.15, 0.8],
    [-0.08, 0.9, 0.12, 0.74],
  ];
  for (const [ox, oy, oz, s] of offsets) {
    const leaf = new THREE.Mesh(new THREE.DodecahedronGeometry(0.22 * scale, 0), mats.plantLeaf);
    leaf.position.set(ox * scale, oy * scale, oz * scale);
    leaf.scale.set(s, s * 0.78, s);
    leaf.castShadow = false;
    g.add(leaf);
  }
  parent.add(g);
}

export function addDiningSet(
  parent: THREE.Object3D,
  ceilingGroup: THREE.Object3D,
  x: number,
  z: number,
  ceilY: number,
  mats: MaterialLibrary
) {
  // Calacatta Marble Dining Table + Brass Apron + Tapered Teak Legs + Ceramic Bowl
  addBox(parent, 1.36, 0.055, 0.86, x, 0.75, z, mats.calacattaMarble, true);
  addBox(parent, 1.24, 0.04, 0.74, x, 0.705, z, mats.brassHardware);
  for (const lx of [-0.54, 0.54]) {
    for (const lz of [-0.32, 0.32]) {
      addCylinder(parent, 0.032, 0.022, 0.72, 8, x + lx, 0.36, z + lz, mats.teakWood);
    }
  }
  addCylinder(parent, 0.15, 0.09, 0.075, 12, x, 0.81, z, mats.terracottaPot);

  // 4 Upholstered Velvet Dining Chairs with 4 slim metal legs each
  for (const cx of [-0.36, 0.36]) {
    for (const cz of [-0.58, 0.58]) {
      const chairX = x + cx;
      const chairZ = z + cz;
      addBox(parent, 0.44, 0.065, 0.42, chairX, 0.45, chairZ, mats.velvetTeal, true);
      addBox(parent, 0.44, 0.42, 0.055, chairX, 0.68, chairZ + (cz > 0 ? 0.19 : -0.19), mats.velvetTeal);
      for (const legX of [-0.18, 0.18]) {
        for (const legZ of [-0.17, 0.17]) {
          addBox(parent, 0.026, 0.43, 0.026, chairX + legX, 0.215, chairZ + legZ, mats.darkBronze);
        }
      }
    }
  }

  // Brass & Opal-Glass Pendant Chandelier suspended above dining table
  addCylinder(ceilingGroup, 0.01, 0.01, 0.62, 6, x, ceilY - 0.31, z, mats.brassHardware, false, false);
  addBox(ceilingGroup, 0.76, 0.025, 0.025, x, ceilY - 0.62, z, mats.brassHardware, false, false);
  for (const gx of [-0.3, 0, 0.3]) {
    const globe = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), mats.warmLampGlow);
    globe.position.set(x + gx, ceilY - 0.7, z);
    ceilingGroup.add(globe);
  }
}
