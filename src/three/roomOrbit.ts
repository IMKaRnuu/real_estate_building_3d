import * as THREE from 'three';
import { FT, type FlatSpec, type RoomRect } from '../data/buildingSpec';
import { loungeView } from './interiors/apartmentLounge';
import { bedroomLayout, bedroomFocus } from './interiors/bedroomLayout';
import { SHOWROOM_LIVING } from './interiors/createLivingDining';

function orbitFocus(flat: FlatSpec, room: RoomRect, base: number, bounds: THREE.Box3, solids: THREE.Box3[]) {
  const center = bounds.getCenter(new THREE.Vector3());
  let subject: { x: number; z: number };
  if (room.kind !== 'living') {
    const bed = bedroomLayout(room, flat);
    subject = bedroomFocus(bed);
  } else if (flat.id === 1) {
    // Between the sofa and the open floor in front of it.
    subject = { x: center.x + SHOWROOM_LIVING.axis * 0.6, z: center.z + 0.3 };
  } else {
    const { target } = loungeView(flat, room);
    subject = { x: target.x * FT, z: target.z * FT };
  }
  const preferred = center.clone().setY(base + 1.06);
  preferred.x = THREE.MathUtils.lerp(center.x, subject.x, 0.48);
  preferred.z = THREE.MathUtils.lerp(center.z, subject.z, 0.48);

  // Keep enough empty air around the point of interest for a turn past a tall
  // wardrobe or headboard. Distance is measured against the fitted room meshes.
  const span = bounds.getSize(new THREE.Vector3());
  const wanted = Math.min(0.94, Math.min(span.x, span.z) * 0.4);
  const point = preferred.clone(), best = preferred.clone();
  let bestScore = -Infinity;
  const divisions = Math.min(span.x, span.z) < 1.6 ? 24 : 10;
  for (let ix = 0; ix <= divisions; ix++) {
    for (let iz = 0; iz <= divisions; iz++) {
      point.x = bounds.min.x + span.x * ix / divisions;
      point.z = bounds.min.z + span.z * iz / divisions;
      let space = Math.min(wanted, point.x - bounds.min.x, bounds.max.x - point.x,
        point.z - bounds.min.z, bounds.max.z - point.z);
      for (const box of solids) {
        if (box.max.y >= point.y && box.min.y <= point.y + 0.8) {
          space = Math.min(space, Math.hypot(Math.max(box.min.x-point.x, point.x-box.max.x, 0),
            Math.max(box.min.z-point.z, point.z-box.max.z, 0)));
        }
      }
      const score = 4 * space - point.distanceTo(preferred);
      if (space > 0 && score > bestScore) { bestScore = score; best.copy(point); }
    }
  }
  return best;
}

/** OrbitControls tracks the requested zoom on a separate camera. The visible
 * lens retracts along the line of sight and can recover that zoom after a turn. */
export class RoomOrbit {
  readonly input = new THREE.PerspectiveCamera();
  readonly bounds: THREE.Box3;
  readonly solids: THREE.Box3[];
  readonly focus: THREE.Vector3;
  readonly home: THREE.Vector3;
  readonly maxDistance: number;
  private radius: number;
  private readonly ray = new THREE.Ray();
  private readonly hit = new THREE.Vector3();
  private readonly offset = new THREE.Vector3();
  private readonly angles = new THREE.Spherical();
  private readonly requested = new THREE.Spherical();
  private readonly lookMatrix = new THREE.Matrix4();
  private readonly rotation = new THREE.Quaternion();
  private framingSettled = false;

  constructor(flat: FlatSpec, readonly room: RoomRect, base: number, boxes: THREE.Box3[], eye: THREE.Vector3) {
    this.bounds = new THREE.Box3(
      new THREE.Vector3(room.x1*FT+0.19, base+0.70, room.z1*FT+0.19),
      new THREE.Vector3(room.x2*FT-0.19, base+2.30, room.z2*FT-0.19),
    );
    const elevation = new THREE.Vector3(0,base,0);
    this.solids = boxes.filter(b => b.max.x >= this.bounds.min.x-0.15 && b.min.x <= this.bounds.max.x+0.15
      && b.max.z >= this.bounds.min.z-0.15 && b.min.z <= this.bounds.max.z+0.15 && b.max.y > 0.75)
      .map(b => b.clone().translate(elevation).expandByScalar(0.15)).filter(b => b.intersectsBox(this.bounds));
    this.focus = orbitFocus(flat, room, base, this.bounds, this.solids);
    this.ray.origin.copy(this.focus);
    const size = this.bounds.getSize(this.offset);
    this.maxDistance = Math.hypot(size.x, size.z);
    this.angles.setFromVector3(this.offset.subVectors(eye, this.focus));
    const entryBearing = this.angles.theta;
    this.angles.phi = THREE.MathUtils.clamp(this.angles.phi, Math.PI * 0.28, Math.PI * 0.47);
    this.radius = this.angles.radius;
    // A low three-quarter view gives furniture depth and keeps wall lines close to vertical.
    const opening = new THREE.Spherical(1, THREE.MathUtils.degToRad(79), entryBearing);
    const preferred = new THREE.Vector3();
    if (room.kind !== 'living') {
      const bed = bedroomLayout(room, flat);
      const foot = bed.point(bed.bx + bed.aisleSide * bed.bedW, bed.bz + bed.bedL);
      preferred.set(foot.x, this.focus.y, foot.z);
    } else if (flat.id !== 1) {
      const {eye: corner} = loungeView(flat, room);
      preferred.set(corner.x * FT, this.focus.y, corner.z * FT);
    } else {
      preferred.copy(eye);
    }
    preferred.sub(this.focus);
    const bearing = Math.atan2(preferred.x, preferred.z);
    const desiredDistance = this.maxDistance * 0.52;
    let bestScore = -Infinity;
    this.home = new THREE.Vector3();
    for (let i = 0; i < 24; i++) {
      opening.theta = bearing + i * Math.PI / 12;
      this.ray.direction.setFromSpherical(opening);
      const distance = this.clearDistance(desiredDistance);
      const score = distance + 0.42 * Math.cos(opening.theta - bearing)
        + 0.12 * Math.abs(Math.sin(2 * opening.theta));
      if (score > bestScore) {
        bestScore = score;
        this.home.copy(this.focus).addScaledVector(this.ray.direction, distance);
      }
    }
    this.input.position.copy(this.home);
  }

  private clearDistance(requested: number) {
    let limit = requested;
    if (this.ray.intersectBox(this.bounds, this.hit)) limit = Math.min(limit, this.focus.distanceTo(this.hit) - 0.012);
    for (const solid of this.solids) {
      if (this.ray.intersectBox(solid, this.hit)) limit = Math.min(limit, this.focus.distanceTo(this.hit) - 0.015);
    }
    return Math.max(0.02, limit);
  }

  update(camera: THREE.PerspectiveCamera, dt: number) {
    this.requested.setFromVector3(this.offset.subVectors(this.input.position, this.focus));
    const turn = this.requested.theta - this.angles.theta;
    const yaw = Math.atan2(Math.sin(turn), Math.cos(turn));
    const pitch = this.requested.phi - this.angles.phi;
    const follow = 1 - Math.exp(-24 * dt);
    this.angles.theta += yaw * follow;
    this.angles.phi += pitch * follow;
    this.angles.radius = 1;
    this.ray.direction.setFromSpherical(this.angles);
    const limit = this.clearDistance(this.requested.radius);
    // Pull in before an obstruction and ease back into the open space beyond it.
    this.radius = Math.min(limit, THREE.MathUtils.damp(this.radius, limit, 8, dt));
    camera.position.copy(this.focus).addScaledVector(this.ray.direction, this.radius);
    this.rotation.setFromRotationMatrix(this.lookMatrix.lookAt(camera.position, this.focus, camera.up));
    if (this.framingSettled) camera.quaternion.copy(this.rotation);
    else {
      camera.quaternion.slerp(this.rotation, 1 - Math.exp(-14 * dt));
      this.framingSettled = camera.quaternion.angleTo(this.rotation) < 0.002;
    }
    return Math.abs(yaw) + Math.abs(pitch) > 0.0002 || Math.abs(this.radius-limit) > 0.001
      || camera.quaternion.angleTo(this.rotation) > 0.0003;
  }
}
