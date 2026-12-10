import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { FT, getFloorBaseY } from '../../data/buildingSpec';
import { WALL_H_TYPICAL } from '../interiors/interiorPrimitives';
import type { MaterialLibrary } from '../materialLibrary';
import { apartment, centerX, centerZ, halfDepth, halfWidth, shots, type Mood } from './cameraShots';
import { createInteriorLighting } from './interiorLighting';
import { slideOrbitEye } from '../roomNavigation';
import { createInteriorPost } from './interiorPost';

export interface CinemaState {
  shot: number;
  mood: Mood;
  playing: boolean;
  focus: boolean;
}
const skyFile = { morning: 'noon', golden: 'golden', evening: 'dusk' };
const endEye = new THREE.Vector3(),
  endTarget = new THREE.Vector3();
const size = new THREE.Vector2();

export class InteriorPresentation {
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(shots[0].fov, 1, 0.045, 410);
  private controls: OrbitControls;
  private lights = createInteriorLighting();
  private post: ReturnType<typeof createInteriorPost>;
  private palette = new Map<THREE.Material, THREE.Material>();
  private owned: Array<{ dispose(): void }> = [];
  private skies = new Map<Mood, THREE.Texture>();
  private state: CinemaState = { shot: 0, mood: 'morning', playing: false, focus: false };
  private fromEye = new THREE.Vector3();
  private fromLook = new THREE.Vector3();
  private fromFov = shots[0].fov;
  private move = 1;
  private duration = 1.5;
  private tourTime = 0;
  private time = 0;
  private frame = 0;
  private last = 0;
  private closed = false;
  private prevExposure: number;
  private lastEye = new THREE.Vector3();
  private solids: THREE.Box3[];
  constructor(
    private renderer: THREE.WebGLRenderer,
    flat: THREE.Object3D,
    landscape: THREE.Group,
    private mats: MaterialLibrary,
    fallbackEnv: THREE.Texture,
    cameraBounds: THREE.Box3[],
    private notify: (s: CinemaState) => void,
  ) {
    this.prevExposure = renderer.toneMappingExposure;
    const model = flat.clone(true);
    model.visible = true;
    model.getObjectByName('Partitions_1')!.visible = true;
    const offset = new THREE.Vector3(-centerX,0,-centerZ);
    this.solids = cameraBounds.map(b => b.clone().translate(offset).expandByScalar(0.085))
      .filter(b => b.max.x >= -halfWidth && b.min.x <= halfWidth && b.max.z >= -halfDepth && b.min.z <= halfDepth);
    model.getObjectByName('Furnishings_1')!.visible = true;
    model.position.set(-centerX, 0, -centerZ);
    model.getObjectByName('CeilingMillwork_1')!.visible = true;
    model.getObjectByName('CutCaps_1')!.visible = false;
    model.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh) || Array.isArray(obj.material)) return;
      const source = obj.material;
      if (!this.palette.has(source)) this.palette.set(source, source.clone());
      obj.material = this.palette.get(source)!;
      if (obj instanceof THREE.InstancedMesh) this.owned.push(obj);
    });
    this.scene.add(model, this.lights.root);
    // The normal floor-plate ceiling spans multiple flats. Close only this flat's interior rooms.
    for (const room of apartment.rooms.filter((r) => r.kind !== 'balcony')) {
      const geometry = new THREE.BoxGeometry((room.x2 - room.x1) * FT, 0.1, (room.z2 - room.z1) * FT);
      const lid = new THREE.Mesh(geometry, this.palette.get(mats.ceilingWhite) ?? mats.ceilingWhite);
      lid.position.set(
        ((room.x1 + room.x2) * FT) / 2 - centerX,
        WALL_H_TYPICAL + 0.05,
        ((room.z1 + room.z2) * FT) / 2 - centerZ,
      );
      lid.castShadow = lid.receiveShadow = true;
      this.scene.add(lid);
      this.owned.push(geometry);
    }
    const view = new THREE.Group();
    for (const child of landscape.children.filter((object) => object.userData.interiorVista)) {
      const mesh = child.clone();
      if (mesh instanceof THREE.InstancedMesh) this.owned.push(mesh);
      view.add(mesh);
    }
    view.position.set(-centerX, -getFloorBaseY(10), -centerZ);
    this.scene.add(view);
    this.scene.environment = fallbackEnv;
    this.scene.fog = new THREE.FogExp2(0xc3cdcf, 0.0036);
    this.controls = new OrbitControls(this.camera, renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.05;
    this.controls.enablePan = false;
    this.controls.rotateSpeed = 0.45;
    this.controls.minPolarAngle = 0.55;
    this.controls.maxPolarAngle = Math.PI * 0.495;
    this.controls.addEventListener('start', this.takeControl);
    this.post = createInteriorPost(renderer, this.scene, this.camera);
    this.camera.position.fromArray(shots[0].eye);
    this.lastEye.copy(this.camera.position);
    this.controls.target.fromArray(shots[0].target);
    this.controls.update();
    this.limitOrbit();
    this.resize();
    this.setMood('morning');
    new RGBELoader().load('/assets/env_koerner_2k.hdr', (hdr) => {
      if (this.closed) {
        hdr.dispose();
        return;
      }
      const generator = new THREE.PMREMGenerator(renderer);
      hdr.mapping = THREE.EquirectangularReflectionMapping;
      const environment = generator.fromEquirectangular(hdr);
      this.scene.environment = environment.texture;
      this.owned.push(environment);
      generator.dispose();
      hdr.dispose();
    });
    this.frame = requestAnimationFrame(this.draw);
  }

  private emit() {
    this.notify({ ...this.state });
  }
  private takeControl = () => {
    this.move = 1;
    this.state.playing = false;
    this.limitOrbit();
    this.emit();
  };

  private limitOrbit() {
    this.controls.minDistance = this.state.shot === 3 ? 0.48 : 0.82;
    this.controls.maxDistance = Math.hypot(halfWidth*2, halfDepth*2) - 0.24;
  }

  setMood(mood: Mood) {
    this.state.mood = mood;
    this.lights.setMood(mood);
    this.renderer.shadowMap.needsUpdate = true;
    const evening = mood === 'evening';
    this.renderer.toneMappingExposure = evening ? 1.1 : 1.03;
    this.scene.backgroundIntensity = evening ? 0.44 : 0.9;
    const sky = this.skies.get(mood);
    this.scene.background = sky?.image ? sky : new THREE.Color(evening ? 0x707c93 : 0xd4e1ef);
    if (!sky) {
      const texture = new THREE.TextureLoader().load('/assets/skies/' + skyFile[mood] + '.jpg', (t) => {
        if (!this.closed && this.state.mood === mood) this.scene.background = t;
      });
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.mapping = THREE.EquirectangularReflectionMapping;
      this.skies.set(mood, texture);
    }
    for (const [original, clone] of this.palette) {
      if (
        clone instanceof THREE.MeshStandardMaterial &&
        original instanceof THREE.MeshStandardMaterial
      ) {
        clone.envMapIntensity = original.envMapIntensity * (evening ? 0.13 : 0.42);
      }
    }
    for (const material of [this.mats.coveLedWarm, this.mats.warmLampGlow]) {
      const fixture = this.palette.get(material) as THREE.MeshStandardMaterial;
      fixture.emissive.setHex(evening ? 0xffbc81 : 0xffddb0);
      fixture.emissiveIntensity = evening ? 2.8 : 0.68;
    }
    this.emit();
  }

  selectShot(index: number, touring = false) {
    this.fromEye.copy(this.camera.position);
    this.fromLook.copy(this.controls.target);
    this.fromFov = this.camera.fov;
    this.move = 0;
    this.duration = touring ? 4.8 : 1.65;
    this.tourTime = 0;
    this.state.shot = index;
    this.limitOrbit();
    this.state.playing = touring;
    this.post.detail.enabled = index === 3 && this.state.focus;
    if (touring || index === 4) this.setMood(shots[index].mood);
    else this.emit();
  }

  toggleTour() {
    if (this.state.playing) {
      this.state.playing = false;
      this.emit();
    } else if (this.move < 1 && this.duration === 4.8) {
      this.state.playing = true;
      this.emit();
    } else this.selectShot((this.state.shot + 1) % shots.length, true);
  }

  toggleFocus() {
    this.state.focus = !this.state.focus;
    this.post.detail.enabled = this.state.shot === 3 && this.state.focus;
    this.emit();
  }

  resize() {
    this.renderer.getSize(size);
    this.camera.aspect = size.x / size.y;
    this.camera.updateProjectionMatrix();
    this.renderer.getDrawingBufferSize(size);
    this.post.resize(size.x, size.y);
  }

  private draw = (now: number) => {
    this.frame = requestAnimationFrame(this.draw);
    if (document.hidden) {
      this.last = 0;
      return;
    }
    const elapsed = this.last ? (now - this.last) / 1000 : 0;
    this.last = now;
    const dt = Math.min(elapsed, 0.08);
    this.time += dt;
    if (this.state.playing) this.tourTime += dt;
    if (this.tourTime >= 6.8 && this.state.playing)
      this.selectShot((this.state.shot + 1) % shots.length, true);
    const shot = shots[this.state.shot];
    if (this.move < 1 && (this.state.playing || this.duration !== 4.8)) {
      this.move = Math.min(1, this.move + dt / this.duration);
      const t = THREE.MathUtils.smootherstep(this.move, 0, 1);
      this.camera.position.lerpVectors(this.fromEye, endEye.fromArray(shot.eye), t);
      this.controls.target.lerpVectors(this.fromLook, endTarget.fromArray(shot.target), t);
      this.camera.fov = THREE.MathUtils.lerp(this.fromFov, shot.fov, t);
      this.camera.updateProjectionMatrix();
      if (this.move === 1) this.limitOrbit();
    }
    this.controls.update();
    this.camera.position.clamp(this.minEye, this.maxEye);
    // The foyer door opens into the north-east corner of the living room.
    if (this.camera.position.x > 1.55) this.camera.position.z = Math.max(-0.7, this.camera.position.z);
    slideOrbitEye(this.lastEye,this.camera.position,this.solids);
    this.lastEye.copy(this.camera.position);
    this.camera.lookAt(this.controls.target);
    this.post.detail.materialBokeh.uniforms.focus.value = this.camera.position.distanceTo(
      this.controls.target,
    );
    this.lights.update(this.time);
    this.post.render();
  };
  private minEye = new THREE.Vector3(-halfWidth + 0.18, 0.48, -halfDepth + 0.18);
  private maxEye = new THREE.Vector3(halfWidth - 0.18, WALL_H_TYPICAL - 0.2, halfDepth - 0.18);

  dispose() {
    this.closed = true;
    cancelAnimationFrame(this.frame);
    this.controls.dispose();
    this.post.dispose();
    this.lights.dispose();
    this.owned.forEach((resource) => resource.dispose());
    this.palette.forEach((material) => material.dispose());
    this.skies.forEach((texture) => texture.dispose());
    this.renderer.setRenderTarget(null);
    this.renderer.toneMappingExposure = this.prevExposure;
    this.renderer.shadowMap.needsUpdate = true;
  }
}
