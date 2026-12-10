import * as THREE from 'three';
import type { MaterialLibrary } from '../materialLibrary';

/** Slender olive branches start inside the ceramic neck and lean out over the table. */
export function addVaseSprigs(
  parent: THREE.Group,
  x: number,
  y: number,
  z: number,
  mats: MaterialLibrary,
) {
  const spray = new THREE.Group();
  spray.position.set(x, y, z);
  const leaf = new THREE.PlaneGeometry(1, 1, 2, 5);
  const { position, uv } = leaf.attributes;
  for (let i = 0; i < position.count; i++) {
    const t = uv.getY(i);
    const width = Math.sin(Math.PI * t);
    position.setXYZ(i, (uv.getX(i) - 0.5) * width * 0.022, t * 0.027 - t * t * 0.012, t * 0.058);
  }
  leaf.computeVertexNormals();
  const leaves = new THREE.InstancedMesh(leaf, mats.plantLeaf, 30);
  const pose = new THREE.Object3D();
  let index = 0;
  for (let stem = 0; stem < 3; stem++) {
    const angle = stem * 2.4 + 0.3;
    const h = 0.23 + stem * 0.043;
    const radial = 0.13 + stem * 0.016;
    const curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(0, -0.022, 0),
      new THREE.Vector3(0, h * 0.56, 0),
      new THREE.Vector3(radial * Math.cos(angle), h, radial * Math.sin(angle)),
    );
    spray.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 8, 0.0023, 5, false), mats.teakWood));
    for (let node = 0; node < 5; node++) {
      for (const side of [-1, 1]) {
        curve.getPoint(0.38 + node * 0.13, pose.position);
        pose.rotation.set(-0.32 - node * 0.06, Math.PI / 2 - angle + side * 0.94, side * 0.28, 'YXZ');
        pose.scale.setScalar(1 - node * 0.075);
        pose.updateMatrix();
        leaves.setMatrixAt(index++, pose.matrix);
      }
    }
  }
  leaves.castShadow = true;
  spray.add(leaves);
  parent.add(spray);
}
