export { createLivingDining } from './createLivingDining';
export { createKitchen } from './createKitchen';
export { createBedroom } from './createBedroom';
export { createBathroom } from './createBathroom';
export { createBalconyOrTerrace } from './createBalconyOrTerrace';
export { createPassageAndCore } from './createPassageAndCore';
export type { PassageCoreFloorSpec } from './createPassageAndCore';
export {
  addBox,
  addCylinder,
  addFramedArt,
  addIndoorPlant,
  addRoomFalseCeiling,
  buildWallSegment,
  DOOR_H,
  SILL_H,
  WALL_H_GROUND,
  WALL_H_TYPICAL,
  WIN_TOP_H,
} from './interiorPrimitives';
export type { RoomBuilderOptions, WallCollider } from './interiorPrimitives';
