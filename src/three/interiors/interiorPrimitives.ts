import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { BUILDING, FT, FlatSpec, RoomRect, WallSegmentSpec } from '../../data/buildingSpec';
import { MaterialLibrary } from '../materialLibrary';

export interface WallCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface RoomBuilderOptions {
  flat: FlatSpec;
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
  let geometry: THREE.BufferGeometry;
  if (mat.userData.pleats && h > 1) {
    const alongZ = d > w;
    geometry = new THREE.PlaneGeometry(Math.max(w, d), h, 40, 4);
    const pos = geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const u = geometry.attributes.uv.getX(i);
      const v = geometry.attributes.uv.getY(i);
      const fold = Math.sin(u * Math.PI * 9 + 0.26 * v) * Math.min(w, d) * 0.48;
      pos.setZ(i, fold);
    }
    if (alongZ) geometry.rotateY(Math.PI / 2);
    geometry.computeVertexNormals();
  } else if (mat.userData.edgeRadius) {
    const radius = Math.min(mat.userData.edgeRadius, Math.min(w, h, d) * 0.42);
    geometry = new RoundedBoxGeometry(w, h, d, 1, radius);
  } else {
    geometry = new THREE.BoxGeometry(w, h, d);
  }
  const m = new THREE.Mesh(geometry, mat);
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
      // Short bounds follow the open leaf, leaving the other side of the doorway usable.
      const leaf = leafPivot.children[0] as THREE.Mesh;
      leaf.updateWorldMatrix(true,false);
      const steps = Math.ceil(leafW/0.09);
      const sample = new THREE.Vector3();
      for (let i=0; i<steps; i++) {
        const offset = ((i+0.5)/steps-0.5)*leafW;
        sample.set(isHorizontal ? offset : 0, 0, isHorizontal ? 0 : offset).applyMatrix4(leaf.matrixWorld);
        colliders.push({minX:sample.x-0.052,maxX:sample.x+0.052,minZ:sample.z-0.052,maxZ:sample.z+0.052});
      }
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
        const panelLen = opLenM * 0.31;
        for (const side of [-1,1]) {
          const mid = side*(opLenM-panelLen)/2;
          const px = x+(isHorizontal?mid:0), pz = z+(isHorizontal?0:mid);
          const hx = isHorizontal ? panelLen/2 : 0.035, hz = isHorizontal ? 0.035 : panelLen/2;
          colliders.push({minX:px-hx,maxX:px+hx,minZ:pz-hz,maxZ:pz+hz});
        }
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
  artVariant: 1 | 2 | 'left' | 'right' | 'landscape',
  mats: MaterialLibrary
) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  addBox(g, w + 0.035, h + 0.035, 0.036, 0, 0, 0, mats.teakWood);
  addBox(g, w, h, 0.004, 0, 0, 0.019, mats.bedLinen);
  const paper = new THREE.PlaneGeometry(w * 0.89, h * 0.89);
  let surface = mats.landscapePrint;
  if (artVariant === 1 || artVariant === 2) {
    surface = artVariant === 1 ? mats.artFrame1 : mats.artFrame2;
  } else if (artVariant !== 'landscape') {
    const uv = paper.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setX(i, (uv.getX(i) + (artVariant === 'right' ? 1 : 0)) / 2);
  }
  const print = new THREE.Mesh(paper, surface);
  print.position.z = 0.022;
  g.add(print);
  const glazing = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mats.windowGlass);
  glazing.position.z = 0.026;
  g.add(glazing);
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
  addCylinder(g, 0.012, 0.012, 0.09, 10, 0.36, 1.827, 0, mats.brassHardware);
  addCylinder(g, 0.031, 0.044, 0.026, 16, 0.36, 1.789, 0, mats.brassHardware);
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

  const insetY = ceilY - (Math.min(wM,dM) * 0.14 <= border + 0.08 ? trayH : 0);
  const downlights = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.055, 0.055, 0.02, 12), mats.warmLampGlow, 4);
  let index = 0;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      downlights.setMatrixAt(index++, new THREE.Matrix4().makeTranslation(
        cx + sx * wM * 0.36, insetY - 0.008, cz + sz * dM * 0.36));
    }
  }
  ceilingGroup.add(downlights);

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

  const blade = new THREE.PlaneGeometry(1, 1, 6, 8);
  const pos = blade.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const t = blade.attributes.uv.getY(i);
    const x = pos.getX(i);
    const width = Math.pow(Math.sin(Math.PI * t), 0.72);
    pos.setXYZ(i, x * width * 0.24, t * 0.17 - t * t * 0.14 + Math.abs(x) * width * 0.045, t * 0.30);
  }
  blade.computeVertexNormals();
  const leaves = new THREE.InstancedMesh(blade, mats.plantLeaf, 23);
  const pose = new THREE.Object3D();
  const color = new THREE.Color();
  for (let i = 0; i < leaves.count; i++) {
    pose.position.set(0, scale * (0.48 + i * 0.022), 0);
    pose.rotation.set(-0.2 - (i % 4) * 0.14, i * 2.39996, 0, 'YXZ');
    pose.scale.setScalar(scale * (0.72 + 0.28 * Math.sin(i * 1.4)));
    pose.updateMatrix();
    leaves.setMatrixAt(i, pose.matrix);
    leaves.setColorAt(i, color.setRGB(0.72 + (i % 4) * 0.08, 0.8 + (i % 3) * 0.08, 0.7));
  }
  addCylinder(g, 0.008 * scale, 0.012 * scale, 0.55 * scale, 6, 0, 0.78 * scale, 0, mats.teakWood);
  g.add(leaves);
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
  const bowlProfile = [[0,0], [0.064,0], [0.12,0.027], [0.157,0.066],
    [0.15,0.068], [0.113,0.033], [0.058,0.009], [0,0.009]];
  const bowl = new THREE.Mesh(new THREE.LatheGeometry(bowlProfile.map(([r,h]) => new THREE.Vector2(r,h)), 36), mats.terracottaPot);
  bowl.position.set(x, 0.7775, z);
  bowl.castShadow = true;
  parent.add(bowl);

  // The four dining chairs share one draw for each upholstered part and one for their legs.
  const seats = new THREE.InstancedMesh(new RoundedBoxGeometry(0.44, 0.065, 0.42, 2, 0.026), mats.velvetTeal, 4);
  const backs = new THREE.InstancedMesh(new RoundedBoxGeometry(0.44, 0.42, 0.065, 2, 0.028), mats.velvetTeal, 4);
  const legs = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.015, 0.010, 0.4075, 10), mats.darkBronze, 16);
  const matrix = new THREE.Matrix4();
  let chair = 0, leg = 0;
  for (const dx of [-0.36, 0.36]) {
    for (const dz of [-0.58, 0.58]) {
      seats.setMatrixAt(chair, matrix.makeTranslation(x+dx, 0.45, z+dz));
      backs.setMatrixAt(chair++, matrix.makeTranslation(x+dx, 0.68, z+dz+Math.sign(dz)*0.19));
      for (const lx of [-0.18,0.18]) for (const lz of [-0.17,0.17]) {
        legs.setMatrixAt(leg++, matrix.makeTranslation(x+dx+lx, 0.21375, z+dz+lz));
      }
    }
  }
  for (const part of [seats,backs,legs]) {
    part.castShadow = part.receiveShadow = true;
    parent.add(part);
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
