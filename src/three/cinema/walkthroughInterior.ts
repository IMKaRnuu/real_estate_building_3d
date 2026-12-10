import * as THREE from 'three';
import { ContactOcclusion } from './contactOcclusion';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { FT, type FlatSpec, type RoomRect, type SunPresetId } from '../../data/buildingSpec';
import { bedroomLayout } from '../interiors/bedroomLayout';
import { roomWallSpans } from '../interiors/roomWalls';
import { WALL_H_TYPICAL } from '../interiors/interiorPrimitives';
import { SHOWROOM_LIVING } from '../interiors/createLivingDining';

const moods = {
  noon: { sky: 0xe0ebff, portal: 5.5, sun: 2.3, color: 0xfff4e0, slope: 0.66, lamp: 0.8 },
  golden: { sky: 0xf4ecdf, portal: 4.4, sun: 2.45, color: 0xffdaae, slope: 0.31, lamp: 1.15 },
  dusk: { sky: 0x94ade7, portal: 1.15, sun: 0.12, color: 0xfed1ae, slope: 0.19, lamp: 4.1 },
};

/** The same light sources serve each occupied room, independent of the number of apartments. */
export class WalkthroughInterior {
  readonly root = new THREE.Group();
  environment?: THREE.WebGLRenderTarget;
  private readonly sun = new THREE.DirectionalLight();
  private readonly portals = [new THREE.RectAreaLight(), new THREE.RectAreaLight()];
  private readonly bounce = new THREE.RectAreaLight(0xcbdfff, 1.0);
  private readonly bulbs = [
    new THREE.PointLight(0xffcc9d, 1, 6, 2),
    new THREE.PointLight(0xffc390, 1, 6, 2),
  ];
  private contact?: ContactOcclusion;
  private room: RoomRect | null = null;
  private mood?: SunPresetId;
  private disposed = false;

  constructor(
    private renderer: THREE.WebGLRenderer,
    private scene: THREE.Scene,
    compact: boolean,
    onEnvironmentReady: () => void,
  ) {
    if (!('LTC_FLOAT_1' in THREE.UniformsLib)) RectAreaLightUniformsLib.init();
    this.root.visible = false;
    this.root.add(this.sun, this.sun.target, this.bounce, ...this.portals, ...this.bulbs);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.setScalar(compact ? 512 : 1024);
    Object.assign(this.sun.shadow.camera, {
      left: -5,
      right: 5,
      bottom: -5,
      top: 5,
      near: 0.3,
      far: 21,
    });
    this.sun.shadow.camera.updateProjectionMatrix();
    this.sun.shadow.bias = -0.0001;
    this.sun.shadow.normalBias = 0.008;
    scene.add(this.root);
    new RGBELoader().setDataType(THREE.FloatType).load(
      '/assets/env_koerner_2k.hdr',
      (hdr) => {
        if (!this.disposed) {
          const pixels = hdr.image.data;
          for (let i = 0; i < pixels.length; i += 4) {
            pixels[i] *= 0.34;
            pixels[i + 1] *= 0.34;
            pixels[i + 2] *= 0.34;
          }
          const generator = new THREE.PMREMGenerator(renderer);
          this.environment = generator.fromEquirectangular(hdr);
          generator.dispose();
          onEnvironmentReady();
        }
        hdr.dispose();
      },
      undefined,
      () => { if (!this.disposed) onEnvironmentReady(); },
    );
  }

  setRoom(flat: FlatSpec, room: RoomRect, y: number, id: SunPresetId) {
    this.root.visible = true;
    if (this.room === room && this.mood === id && this.root.position.y === y) return;
    this.room = room;
    this.mood = id;
    this.root.position.y = y;
    const w = (room.x2 - room.x1) * FT,
      d = (room.z2 - room.z1) * FT;
    const x = room.x1 * FT + w / 2,
      z = room.z1 * FT + d / 2;
    const look = moods[id];
    const windows = roomWallSpans(flat, room).filter((span) => span.kind !== 'solid');
    for (const [i, light] of this.portals.entries()) {
      const window = windows[i];
      light.intensity = window ? look.portal : 0;
      if (!window) continue;
      const sill = window.kind === 'window' ? 0.96 : 0.07;
      light.width = Math.max(0.2, window.width - 0.09);
      light.height = 2.28 - sill;
      light.color.setHex(look.sky);
      light.position.set(
        window.x + Math.sin(window.angle) * 0.17,
        sill + light.height / 2,
        window.z + Math.cos(window.angle) * 0.17,
      );
      light.rotation.set(0, window.angle + Math.PI, 0);
    }
    const window = windows[0];
    const angle = window?.angle ?? 0;
    this.sun.target.position.set(x, 0.65, z);
    this.sun.position.set(
      x - Math.sin(angle) * 8 + Math.cos(angle) * 1.7,
      0.65 + look.slope * 8,
      z - Math.cos(angle) * 8 - Math.sin(angle) * 1.7,
    );
    this.sun.intensity = window ? look.sun : 0;
    this.sun.color.setHex(look.color);
    // A broad, cool bounce lifts the shadow side opposite the warm window key and practicals.
    const nx = Math.sin(angle), nz = Math.cos(angle);
    this.bounce.width = Math.min(2.2, Math.abs(nx) > 0.5 ? d*0.65 : w*0.65);
    this.bounce.height = 0.85;
    this.bounce.color.setHex(id === 'dusk' ? 0xc4cfe3 : 0xd4e5f5);
    this.bounce.intensity = id === 'dusk' ? 0.42 : 1.45;
    this.bounce.position.set(x+nx*(w/2-0.2),1.9,z+nz*(d/2-0.2));
    this.bounce.rotation.set(0,angle,0);
    const [first, second] = this.bulbs;
    first.position.set(x - w * 0.36, WALL_H_TYPICAL - 0.16, z - d * 0.36);
    second.position.set(x + w * 0.36, WALL_H_TYPICAL - 0.16, z + d * 0.36);
    if (room.kind === 'master' || room.kind === 'bedroom') {
      const plan = bedroomLayout(room,flat);
      const sideX = plan.bx + plan.bedW/2 + 0.29;
      if (!plan.wallBed && sideX < plan.width-0.28 && (plan.aisleSide < 0 || plan.width-sideX > 1.15)) {
        const lamp = plan.point(sideX,plan.bz-plan.bedL/2+0.20);
        second.position.set(lamp.x,0.86,lamp.z);
      }
    } else if (room.kind === 'kitchen') {
      first.position.set(x, WALL_H_TYPICAL - 0.09, z);
      second.position.set(x, 1.52, room.z1 * FT + 0.42);
    } else if (room.kind === 'living' && flat.id === 1) {
      // Warm practical under the dining-nook pendant on the north wall.
      second.position.set(x + SHOWROOM_LIVING.nookX, WALL_H_TYPICAL - 0.8, z - 1.05);
    }
    first.intensity = look.lamp * 1.7;
    second.intensity = look.lamp * (room.kind === 'kitchen' ? 0.45 : 1.1);
    this.root.updateMatrixWorld(true);
    this.renderer.shadowMap.needsUpdate = true;
  }

  finishStill(camera: THREE.PerspectiveCamera) {
    if (!this.contact) this.contact = new ContactOcclusion(this.scene, camera);
    this.contact.composite(this.renderer);
  }

  releaseContact() {
    this.contact?.dispose();
    this.contact = undefined;
  }

  hide() {
    this.root.visible = false;
    this.room = null;
    this.releaseContact();
  }

  dispose() {
    this.disposed = true;
    this.releaseContact();
    this.root.removeFromParent();
    this.sun.dispose();
    this.environment?.dispose();
  }
}
