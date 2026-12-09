import * as THREE from 'three';
import {
  BUILDING,
  FIRST_FLOOR_OFFICES,
  FLATS,
  FlatSpec,
  FT,
  getFloorBaseY,
  getFloorCeilingH,
  GROUND_ROOMS,
  TYPICAL_CORE_RECTS,
} from '../data/buildingSpec';
import { MaterialLibrary } from './materialLibrary';
import { mergeStaticMeshesInGroup } from './geometryBatcher';
import {
  addBox,
  buildWallSegment,
  createBalconyOrTerrace,
  createBathroom,
  createBedroom,
  createKitchen,
  createLivingDining,
  createPassageAndCore,
  WALL_H_GROUND,
  WALL_H_TYPICAL,
  WallCollider,
} from './interiors';

export type { WallCollider };

export interface FloorPlateRig {
  root: THREE.Group;
  clickTargets: THREE.Object3D[];
  getActiveColliders: () => WallCollider[];
  configureState: (
    floorNum: number,
    ceilingVisible: boolean,
    isolatedFlatId: number | null,
    enableInteriorLights?: boolean
  ) => void;
  getFlatCenterMeters: (flatId: number) => THREE.Vector3;
  dispose: () => void;
}

// ============================================================================
// BUILD A COMPLETE WALLED APARTMENT UNIT (1..9) USING MODULAR INTERIOR BUILDERS
// ============================================================================
function buildFlatGroup(
  flat: FlatSpec,
  mats: MaterialLibrary,
  cutCapsList: THREE.Object3D[],
  ceilingDecorsList: THREE.Object3D[],
  clickTargets: THREE.Object3D[]
): { group: THREE.Group; colliders: WallCollider[] } {
  const group = new THREE.Group();
  group.name = `FlatUnit_${flat.id}`;
  const colliders: WallCollider[] = [];
  const isShowroom = flat.id === 1;
  const flatClickSet = new Set<THREE.Object3D>();

  // Dedicated ceiling millwork group (recessed trays, warm LED coves, fans, chandeliers)
  const ceilingGroup = new THREE.Group();
  ceilingGroup.name = `CeilingMillwork_${flat.id}`;
  group.add(ceilingGroup);
  ceilingDecorsList.push(ceilingGroup);

  // Dedicated cut-wall caps group (merged to a single draw call per flat!)
  const cutCapsGroup = new THREE.Group();
  cutCapsGroup.name = `CutCaps_${flat.id}`;
  group.add(cutCapsGroup);
  cutCapsList.push(cutCapsGroup);

  // 1. Per-Room Floor Slabs & Modular Space Builders
  for (const room of flat.rooms) {
    const rw = (room.x2 - room.x1) * FT;
    const rd = (room.z2 - room.z1) * FT;
    const rx = ((room.x1 + room.x2) / 2) * FT;
    const rz = ((room.z1 + room.z2) / 2) * FT;

    const floorMat =
      room.kind === 'balcony'
        ? mats.balconyTile
        : room.kind === 'bathroom'
        ? mats.bathFloor
        : mats.vitrifiedFloor;

    const tile = addBox(group, rw, 0.06, rd, rx, -0.02, rz, floorMat, false, true);
    tile.userData.flatId = flat.id;
    tile.userData.roomId = room.id;
    tile.userData.roomLabel = room.label;
    tile.userData.roomDim = room.dimLabel;
    clickTargets.push(tile);
    flatClickSet.add(tile);

    // Dark architectural slab underside (crisp isometric plinth edge)
    addBox(group, rw + 0.02, 0.12, rd + 0.02, rx, -0.11, rz, mats.cutWallCap, false, false);

    // Delegate furnishing to clean modular ES space builders
    const opts = { ceilingGroup, ceilingHeight: WALL_H_TYPICAL, isShowroom };
    if (room.kind === 'living') {
      group.add(createLivingDining(room, mats, opts));
    } else if (room.kind === 'kitchen') {
      group.add(createKitchen(room, mats, opts));
    } else if (room.kind === 'bedroom') {
      group.add(createBedroom(room, mats, { ...opts, isMaster: false }));
    } else if (room.kind === 'master') {
      group.add(createBedroom(room, mats, { ...opts, isMaster: true }));
    } else if (room.kind === 'bathroom') {
      group.add(createBathroom(room, mats, opts));
    } else if (room.kind === 'balcony') {
      group.add(createBalconyOrTerrace(room, mats));
    }
  }

  // 2. Explicit Architectural Partition & Exterior Walls (with skirting, thresholds, doors, windows & cut-caps)
  for (const wall of flat.walls) {
    buildWallSegment(group, cutCapsGroup, colliders, wall, WALL_H_TYPICAL, mats);
  }

  // Batch static flat meshes per material while preserving interactive floor tiles & toggleable sub-groups
  mergeStaticMeshesInGroup(ceilingGroup);
  mergeStaticMeshesInGroup(cutCapsGroup);
  mergeStaticMeshesInGroup(group, {
    excludeRoots: [ceilingGroup, cutCapsGroup],
    excludeObjects: flatClickSet,
  });

  return { group, colliders };
}

// ============================================================================
// BUILD FIRST FLOOR COMMERCIAL OFFICE WING (Brochure Page 5: 6'7" Passage + Offices 1–10)
// ============================================================================
function buildFirstFloorOffices(
  mats: MaterialLibrary,
  cutCapsList: THREE.Object3D[],
  colliders: WallCollider[]
): THREE.Group {
  const g = new THREE.Group();
  g.name = 'FirstFloorCommercialOffices';
  const cutCapsGroup = new THREE.Group();
  g.add(cutCapsGroup);
  cutCapsList.push(cutCapsGroup);
  const wallH = getFloorCeilingH(1);

  // Solid acoustic separation wall between Rear Residential Wing (101-106) and Commercial Office Corridor
  buildWallSegment(
    g,
    cutCapsGroup,
    colliders,
    { x1: -48, z1: 17.6, x2: 48, z2: 17.6, exterior: true },
    wallH,
    mats
  );

  for (const r of FIRST_FLOOR_OFFICES) {
    const rw = (r.x2 - r.x1) * FT;
    const rd = (r.z2 - r.z1) * FT;
    const rx = ((r.x1 + r.x2) / 2) * FT;
    const rz = ((r.z1 + r.z2) / 2) * FT;

    addBox(g, rw, 0.06, rd, rx, -0.02, rz, r.kind === 'passage' ? mats.vitrifiedFloor : mats.officeFloor);
    addBox(g, rw, 0.12, rd, rx, -0.11, rz, mats.cutWallCap, false, false);

    if (r.kind === 'office') {
      buildWallSegment(
        g,
        cutCapsGroup,
        colliders,
        {
          x1: r.x1,
          z1: r.z1,
          x2: r.x2,
          z2: r.z1,
          glassPartition: true,
          openings: [{ offsetFt: (r.x2 - r.x1) / 2, widthFt: 3.1, kind: 'open' }],
        },
        wallH,
        mats
      );
      buildWallSegment(
        g,
        cutCapsGroup,
        colliders,
        { x1: r.x2, z1: r.z1, x2: r.x2, z2: r.z2 },
        wallH,
        mats
      );
      buildWallSegment(
        g,
        cutCapsGroup,
        colliders,
        {
          x1: r.x1,
          z1: r.z2,
          x2: r.x2,
          z2: r.z2,
          exterior: true,
          openings: [{ offsetFt: (r.x2 - r.x1) / 2, widthFt: Math.max(4, r.x2 - r.x1 - 1.8), kind: 'french' }],
        },
        wallH,
        mats
      );

      // Executive Office Desk + Monitor + Ergonomic Chair
      addBox(g, 1.55, 0.74, 0.76, rx, 0.37, rz + 0.4, mats.teakWood, true);
      addBox(g, 0.56, 0.36, 0.05, rx, 0.94, rz + 0.25, mats.oledScreen);
      addBox(g, 0.54, 0.88, 0.52, rx, 0.44, rz + 1.05, mats.darkBronze);
    }
  }

  buildWallSegment(g, cutCapsGroup, colliders, { x1: -48, z1: 17.6, x2: -48, z2: 42, exterior: true }, wallH, mats);
  buildWallSegment(g, cutCapsGroup, colliders, { x1: 48, z1: 17.6, x2: 48, z2: 42, exterior: true }, wallH, mats);

  mergeStaticMeshesInGroup(cutCapsGroup);
  mergeStaticMeshesInGroup(g, { excludeRoots: [cutCapsGroup] });
  return g;
}

// ============================================================================
// BUILD GROUND FLOOR RIG (Brochure Page 4: Shops 1-6, Lobby, Society Office, Activity Room, Stilt)
// ============================================================================
function buildGroundFloorRig(
  mats: MaterialLibrary,
  cutCapsList: THREE.Object3D[],
  colliders: WallCollider[]
): THREE.Group {
  const g = new THREE.Group();
  g.name = 'GroundFloorInteriorRig';
  const cutCapsGroup = new THREE.Group();
  g.add(cutCapsGroup);
  cutCapsList.push(cutCapsGroup);

  for (const r of GROUND_ROOMS) {
    const rw = (r.x2 - r.x1) * FT;
    const rd = (r.z2 - r.z1) * FT;
    const rx = ((r.x1 + r.x2) / 2) * FT;
    const rz = ((r.z1 + r.z2) / 2) * FT;

    const fMat =
      r.kind === 'parking'
        ? mats.paverSidewalk
        : r.kind === 'lobby'
        ? mats.vitrifiedFloor
        : r.kind === 'shop'
        ? mats.officeFloor
        : mats.vitrifiedFloor;
    addBox(g, rw, 0.08, rd, rx, -0.02, rz, fMat, false, true);

    if (r.kind === 'shop') {
      buildWallSegment(g, cutCapsGroup, colliders, { x1: r.x1, z1: r.z1, x2: r.x2, z2: r.z1, exterior: true }, WALL_H_GROUND, mats);
      buildWallSegment(g, cutCapsGroup, colliders, { x1: r.x1, z1: r.z1, x2: r.x1, z2: r.z2 }, WALL_H_GROUND, mats);
      buildWallSegment(g, cutCapsGroup, colliders, { x1: r.x2, z1: r.z1, x2: r.x2, z2: r.z2 }, WALL_H_GROUND, mats);
      buildWallSegment(
        g,
        cutCapsGroup,
        colliders,
        {
          x1: r.x1,
          z1: r.z2,
          x2: r.x2,
          z2: r.z2,
          exterior: true,
          openings: [{ offsetFt: (r.x2 - r.x1) / 2, widthFt: (r.x2 - r.x1) * 0.72, kind: 'french' }],
        },
        WALL_H_GROUND,
        mats
      );
      addBox(g, Math.min(2.8, rw * 0.55), 0.96, 0.65, rx, 0.48, rz - rd * 0.15, mats.glossyCabinetWhite, true);
    } else if (r.kind === 'lobby') {
      buildWallSegment(g, cutCapsGroup, colliders, { x1: r.x1, z1: r.z1, x2: r.x2, z2: r.z1 }, WALL_H_GROUND, mats);
      buildWallSegment(g, cutCapsGroup, colliders, { x1: r.x1, z1: r.z2, x2: r.x2, z2: r.z2 }, WALL_H_GROUND, mats);
      addBox(g, 2.4, 1.05, 0.72, rx - 0.8, 0.525, rz - 0.8, mats.teakWood, true);
      addBox(g, 2.46, 0.06, 0.78, rx - 0.8, 1.06, rz - 0.8, mats.graniteBlack);
      addBox(g, 2.1, 0.42, 0.76, rx + 1.2, 0.21, rz + 0.95, mats.sofaFabric, true);
    } else if (r.id === 'g-activity') {
      buildWallSegment(
        g,
        cutCapsGroup,
        colliders,
        { x1: r.x2, z1: r.z1, x2: r.x2, z2: r.z2, openings: [{ offsetFt: 6.0, widthFt: 3.6, kind: 'open' }] },
        WALL_H_GROUND,
        mats
      );
      buildWallSegment(g, cutCapsGroup, colliders, { x1: r.x1, z1: r.z1, x2: r.x2, z2: r.z1 }, WALL_H_GROUND, mats);
      buildWallSegment(g, cutCapsGroup, colliders, { x1: r.x1, z1: r.z2, x2: r.x2, z2: r.z2 }, WALL_H_GROUND, mats);
      buildWallSegment(g, cutCapsGroup, colliders, { x1: r.x1, z1: r.z1, x2: r.x1, z2: r.z2, exterior: true }, WALL_H_GROUND, mats);

      addBox(g, 1.12, 0.74, 1.12, rx - 1.4, 0.37, rz, mats.teakWood, true);
      addBox(g, 0.88, 0.06, 0.88, rx - 1.4, 0.77, rz, mats.stuccoCream);
      addBox(g, 0.94, 0.08, 0.05, rx - 1.4, 0.78, rz - 0.44, mats.darkBronze);
      addBox(g, 0.94, 0.08, 0.05, rx - 1.4, 0.78, rz + 0.44, mats.darkBronze);

      addBox(g, 0.96, 0.74, 0.96, rx + 1.2, 0.37, rz, mats.wardrobeWood, true);
      addBox(g, 0.56, 0.03, 0.56, rx + 1.2, 0.76, rz, mats.graniteBlack);
      addBox(g, 0.52, 0.45, 0.52, rx + 0.3, 0.24, rz, mats.sofaFabric);
      addBox(g, 0.52, 0.45, 0.52, rx + 2.1, 0.24, rz, mats.sofaFabric);
    } else if (r.id === 'g-society') {
      buildWallSegment(
        g,
        cutCapsGroup,
        colliders,
        { x1: r.x2, z1: r.z1, x2: r.x2, z2: r.z2, openings: [{ offsetFt: 5.0, widthFt: 3.1, kind: 'door', swingDir: -1 }] },
        WALL_H_GROUND,
        mats
      );
      buildWallSegment(g, cutCapsGroup, colliders, { x1: r.x1, z1: r.z1, x2: r.x2, z2: r.z1, exterior: true }, WALL_H_GROUND, mats);
      buildWallSegment(g, cutCapsGroup, colliders, { x1: r.x1, z1: r.z1, x2: r.x1, z2: r.z2, exterior: true }, WALL_H_GROUND, mats);
      addBox(g, 1.9, 0.75, 0.82, rx, 0.375, rz, mats.teakWood, true);
    } else if (r.kind === 'lift') {
      addBox(g, rw, WALL_H_GROUND, rd, rx, WALL_H_GROUND / 2, rz, mats.gypsumWall, true);
      addBox(g, 1.24, 2.15, 0.08, rx, 1.08, r.z2 * FT + 0.04, mats.liftDoorSteel);
      colliders.push({ minX: rx - rw / 2, maxX: rx + rw / 2, minZ: rz - rd / 2, maxZ: rz + rd / 2 });
    } else if (r.kind === 'stair') {
      addBox(g, rw, 0.12, rd, rx, 0.02, rz, mats.stairTile);
      addBox(g, rw - 0.6, 0.05, 0.05, rx, 0.96, rz, mats.brushedChrome);
    }
  }

  for (const px of [-36, -18, 0, 18, 36]) {
    for (const pz of [-36, -24]) {
      addBox(g, 0.55, WALL_H_GROUND, 0.55, px * FT, WALL_H_GROUND / 2, pz * FT, mats.whiteColumn, true);
    }
  }

  mergeStaticMeshesInGroup(cutCapsGroup);
  mergeStaticMeshesInGroup(g, { excludeRoots: [cutCapsGroup] });
  return g;
}

// ============================================================================
// MAIN FLOOR PLATE BUILDER (Ground + 1st Mixed + Typical Floors 2–12 + Isometric Isolate)
// ============================================================================
export function createFloorPlate(mats: MaterialLibrary): FloorPlateRig {
  const root = new THREE.Group();
  root.name = 'GajvakraMultiFloorPlate';

  const clickTargets: THREE.Object3D[] = [];
  const cutCapsList: THREE.Object3D[] = [];
  const ceilingDecorsList: THREE.Object3D[] = [];

  // 1. Typical Residential Rig (Units 1-9 + Modular Core Circulation)
  const typicalRoot = new THREE.Group();
  const flatGroups = new Map<number, THREE.Group>();
  const flatColliders = new Map<number, WallCollider[]>();
  const flatCenters = new Map<number, THREE.Vector3>();

  for (const flat of FLATS) {
    const { group, colliders } = buildFlatGroup(flat, mats, cutCapsList, ceilingDecorsList, clickTargets);
    flatGroups.set(flat.id, group);
    flatColliders.set(flat.id, colliders);
    flatCenters.set(
      flat.id,
      new THREE.Vector3(((flat.x1 + flat.x2) / 2) * FT, 0, ((flat.z1 + flat.z2) / 2) * FT)
    );
    typicalRoot.add(group);
  }

  const coreColliders: WallCollider[] = [];
  const coreCutCaps = new THREE.Group();
  const coreGroup = createPassageAndCore(
    {
      rects: TYPICAL_CORE_RECTS,
      wallHeight: WALL_H_TYPICAL,
      cutCapsGroup: coreCutCaps,
      colliders: coreColliders,
    },
    mats
  );
  coreGroup.add(coreCutCaps);
  cutCapsList.push(coreCutCaps);
  mergeStaticMeshesInGroup(coreCutCaps);
  mergeStaticMeshesInGroup(coreGroup, { excludeRoots: [coreCutCaps] });
  typicalRoot.add(coreGroup);

  // Typical Ceiling Slab (toggled cleanly via Cutaway / Roof-Hide)
  const W = BUILDING.widthFt * FT;
  const D = BUILDING.depthFt * FT;
  const typicalCeiling = addBox(
    typicalRoot,
    W,
    0.12,
    D,
    0,
    WALL_H_TYPICAL + 0.06,
    0,
    mats.ceilingWhite,
    false,
    false
  );

  // Soft neutral interior fill lights (warm-white 0xfff6ea)
  const interiorLights = new THREE.Group();
  const lightSpots: Array<[number, number]> = [
    [-34, -8],
    [-22, 26],
    [22, 26],
    [34, -26],
    [0, -15],
  ];
  for (const [lx, lz] of lightSpots) {
    const pl = new THREE.PointLight(0xfff6ea, 1.45, 22, 1.5);
    pl.position.set(lx * FT, 2.35, lz * FT);
    interiorLights.add(pl);
  }
  typicalRoot.add(interiorLights);
  root.add(typicalRoot);

  // 2. First Floor Commercial Office Wing (shown ONLY on Floor 1 alongside Units 1–6)
  const officeColliders: WallCollider[] = [];
  const firstOfficeGroup = buildFirstFloorOffices(mats, cutCapsList, officeColliders);
  const firstOfficeCeiling = addBox(
    firstOfficeGroup,
    W,
    0.12,
    25 * FT,
    0,
    getFloorCeilingH(1) + 0.06,
    29.5 * FT,
    mats.ceilingWhite,
    false,
    false
  );
  firstOfficeGroup.visible = false;
  root.add(firstOfficeGroup);

  // 3. Ground Floor Rig (shown ONLY on Floor 0)
  const groundColliders: WallCollider[] = [];
  const groundGroup = buildGroundFloorRig(mats, cutCapsList, groundColliders);
  const groundCeiling = addBox(
    groundGroup,
    W,
    0.14,
    D,
    0,
    WALL_H_GROUND + 0.07,
    0,
    mats.ceilingWhite,
    false,
    false
  );
  groundGroup.visible = false;
  root.add(groundGroup);

  let activeFloorNum = 6;
  let activeIsoFlat: number | null = null;
  let cachedActiveColliders: WallCollider[] = [];

  function rebuildActiveColliders() {
    if (activeFloorNum === 0) {
      cachedActiveColliders = groundColliders;
      return;
    }
    if (activeIsoFlat !== null) {
      cachedActiveColliders = flatColliders.get(activeIsoFlat) ?? [];
      return;
    }
    const list: WallCollider[] = [...coreColliders];
    for (const flat of FLATS) {
      if (activeFloorNum === 1 && !flat.availableOnFirstFloor) continue;
      const fc = flatColliders.get(flat.id);
      if (fc) list.push(...fc);
    }
    if (activeFloorNum === 1) {
      list.push(...officeColliders);
    }
    cachedActiveColliders = list;
  }

  function configureState(
    floorNum: number,
    ceilingVisible: boolean,
    isolatedFlatId: number | null,
    enableInteriorLights = true
  ) {
    activeFloorNum = floorNum;
    activeIsoFlat = isolatedFlatId;
    root.position.y = getFloorBaseY(floorNum);
    rebuildActiveColliders();

    const showCaps = !ceilingVisible;
    for (let i = 0; i < cutCapsList.length; i++) {
      cutCapsList[i].visible = showCaps;
    }
    for (let i = 0; i < ceilingDecorsList.length; i++) {
      ceilingDecorsList[i].visible = ceilingVisible;
    }

    if (isolatedFlatId !== null) {
      groundGroup.visible = false;
      firstOfficeGroup.visible = false;
      typicalRoot.visible = true;
      coreGroup.visible = false;
      typicalCeiling.visible = false;
      interiorLights.visible = false;
      for (const [id, fg] of flatGroups.entries()) {
        fg.visible = id === isolatedFlatId;
      }
      return;
    }

    interiorLights.visible = enableInteriorLights;

    if (floorNum === 0) {
      groundGroup.visible = true;
      groundCeiling.visible = ceilingVisible;
      typicalRoot.visible = false;
      firstOfficeGroup.visible = false;
      return;
    }

    if (floorNum === 1) {
      groundGroup.visible = false;
      typicalRoot.visible = true;
      coreGroup.visible = true;
      typicalCeiling.visible = ceilingVisible;
      firstOfficeGroup.visible = true;
      firstOfficeCeiling.visible = ceilingVisible;
      for (const flat of FLATS) {
        const fg = flatGroups.get(flat.id);
        if (fg) fg.visible = flat.availableOnFirstFloor;
      }
      return;
    }

    groundGroup.visible = false;
    firstOfficeGroup.visible = false;
    typicalRoot.visible = true;
    coreGroup.visible = true;
    typicalCeiling.visible = ceilingVisible;
    for (const fg of flatGroups.values()) {
      fg.visible = true;
    }
  }

  function getActiveColliders(): WallCollider[] {
    return cachedActiveColliders;
  }

  function getFlatCenterMeters(flatId: number): THREE.Vector3 {
    return (flatCenters.get(flatId) ?? new THREE.Vector3()).clone();
  }

  return {
    root,
    clickTargets,
    getActiveColliders,
    configureState,
    getFlatCenterMeters,
    dispose() {
      root.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          (obj as THREE.Mesh).geometry.dispose();
        }
      });
    },
  };
}
