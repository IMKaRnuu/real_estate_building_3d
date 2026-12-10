import * as THREE from 'three';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { FT } from '../../data/buildingSpec';
import { WALL_H_TYPICAL, SILL_H, WIN_TOP_H } from '../interiors/interiorPrimitives';
import { apartment, centerX, centerZ, halfWidth, halfDepth, type Mood } from './cameraShots';

const looks = {
  morning: {
    elevation: 0.72,
    sun: 2.25,
    sky: 5.2,
    fill: 0xdce9ff,
    practical: 0.2,
    air: 0.024,
    sunColor: 0xfff4e0,
  },
  golden: {
    elevation: 0.3,
    sun: 3.05,
    sky: 3.4,
    fill: 0xffe2c5,
    practical: 0.36,
    air: 0.046,
    sunColor: 0xffd09a,
  },
  evening: {
    elevation: 0.16,
    sun: 0.08,
    sky: 0.85,
    fill: 0x94afea,
    practical: 1.3,
    air: 0,
    sunColor: 0xffc298,
  },
};

export function createInteriorLighting() {
  if (!('LTC_FLOAT_1' in THREE.UniformsLib)) RectAreaLightUniformsLib.init();
  const root = new THREE.Group();
  const sun = new THREE.DirectionalLight();
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -5.1, right: 5.1, top: 4, bottom: -4, near: 0.5, far: 21 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -0.00009;
  sun.shadow.normalBias = 0.008;
  sun.target.position.set(-0.25, 0.85, 0);
  root.add(sun, sun.target);
  const portals: THREE.RectAreaLight[] = [];
  for (const wall of apartment.walls) {
    for (const opening of wall.openings ?? []) {
      if (opening.kind !== 'window' && !(opening.kind === 'french' && !wall.exterior)) continue;
      const alongX = wall.z1 === wall.z2;
      const x = (Math.min(wall.x1, wall.x2) + (alongX ? opening.offsetFt : 0)) * FT - centerX;
      const z = (Math.min(wall.z1, wall.z2) + (alongX ? 0 : opening.offsetFt)) * FT - centerZ;
      const direction = new THREE.Vector3(
        alongX ? 0 : Math.sign(((apartment.x1 + apartment.x2) * FT) / 2 - centerX - x),
        0,
        alongX ? 1 : 0,
      );
      const sill = opening.kind === 'window' ? SILL_H : 0.04;
      const height = (opening.kind === 'window' ? WIN_TOP_H : 2.34) - sill;
      const portal = new THREE.RectAreaLight(0xffffff, 1, opening.widthFt * FT - 0.08, height);
      portal.position.set(x, sill + height / 2, z).addScaledVector(direction, 0.12);
      portal.lookAt(portal.position.clone().add(direction));
      portals.push(portal);
      root.add(portal);
    }
  }
  const fixtures: Array<{ light: THREE.PointLight | THREE.SpotLight; candela: number }> = [];
  function bulb(x: number, y: number, z: number, candela: number) {
    const light = new THREE.PointLight(0xffc28a, candela, 6, 2);
    light.position.set(x, y, z);
    fixtures.push({ light, candela });
    root.add(light);
  }
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const spot = new THREE.SpotLight(0xffcfaa, 2.3, 6, 0.91, 0.76, 2);
      spot.position.set(sx * halfWidth * 0.72, WALL_H_TYPICAL - 0.034, sz * halfDepth * 0.72);
      spot.target.position.copy(spot.position).y = 0;
      root.add(spot, spot.target);
      fixtures.push({ light: spot, candela: 2.3 });
    }
  }
  bulb(1.62, WALL_H_TYPICAL - 0.73, 0.16, 2.7);
  bulb(-0.52, 2.36, -halfDepth + 0.23, 0.62);
  const cove = new THREE.RectAreaLight(0xffc598, 1, halfWidth * 1.6, 0.08);
  cove.position.set(0, WALL_H_TYPICAL - 0.1, halfDepth - 0.48);
  cove.lookAt(0, WALL_H_TYPICAL + 0.42, 0);
  root.add(cove);

  const air = new THREE.ShaderMaterial({
    uniforms: { opacity: { value: 0 }, tint: { value: new THREE.Color(0xffe1b2) } },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    vertexShader:
      'varying vec2 v; void main(){v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:
      'varying vec2 v; uniform float opacity; uniform vec3 tint; void main(){float edge=sin(3.14159*v.x);float fade=sin(3.14159*v.y)*pow(1.-v.y,1.5);gl_FragColor=vec4(tint,opacity*edge*edge*fade);}',
  });
  const beam = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), air);
  beam.renderOrder = 3;
  root.add(beam);
  const seed = new Float32Array(72 * 3);
  for (let i = 0; i < seed.length; i++)
    seed[i] = THREE.MathUtils.euclideanModulo(Math.sin(i * 78.233 + 1) * 43758.5453, 1);
  const dustGeometry = new THREE.BufferGeometry();
  dustGeometry.setAttribute('position', new THREE.BufferAttribute(seed, 3));
  const dustMaterial = new THREE.ShaderMaterial({
    uniforms: { t: { value: 0 }, slope: { value: 0.4 }, alpha: { value: 0.18 } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `uniform float t,slope; varying float fade;
    void main(){vec3 p=position;float phase=fract(p.y+t*0.018);float x=p.x*2.7;
    vec3 q=vec3(x,1.35+phase*0.75-x*slope,(p.z-.5)*1.9+0.035*sin(t*.3+p.x*9.));
    vec4 v=modelViewMatrix*vec4(q,1.);gl_Position=projectionMatrix*v;gl_PointSize=clamp(2./-v.z,1.,2.3);
    fade=sin(phase*3.14159)*sin(p.x*3.14159);}`,
    fragmentShader:
      'uniform float alpha; varying float fade; void main(){float a=1.-smoothstep(.05,.5,length(gl_PointCoord-.5));gl_FragColor=vec4(1.,.9,.74,a*fade*alpha);}',
  });
  const dust = new THREE.Points(dustGeometry, dustMaterial);
  dust.frustumCulled = false;
  dust.position.x = -halfWidth + 0.15;
  root.add(dust);
  return {
    root,
    beam,
    sun,
    update(time: number) {
      dustMaterial.uniforms.t.value = time;
    },
    setMood(mood: Mood) {
      const look = looks[mood];
      sun.color.setHex(look.sunColor);
      sun.position.copy(sun.target.position).add(new THREE.Vector3(-10, look.elevation * 10, -1.8));
      sun.intensity = look.sun;
      for (const portal of portals) {
        portal.color.setHex(look.fill);
        portal.intensity = look.sky;
      }
      for (const { light, candela } of fixtures) light.intensity = candela * look.practical;
      cove.intensity = look.practical * 4;
      const reach = Math.min(4.2, 1.9 / look.elevation);
      const pos = beam.geometry.attributes.position;
      const uv = beam.geometry.attributes.uv;
      for (let i = 0; i < pos.count; i++) {
        const t = uv.getY(i);
        pos.setXYZ(
          i,
          -halfWidth + 0.13 + reach * t,
          2.08 - reach * t * look.elevation,
          (uv.getX(i) - 0.5) * 1.95 + reach * t * 0.18,
        );
      }
      pos.needsUpdate = true;
      beam.geometry.computeBoundingSphere();
      air.uniforms.opacity.value = look.air;
      beam.visible = dust.visible = mood !== 'evening';
      dustMaterial.uniforms.slope.value = look.elevation;
    },
    dispose() {
      sun.shadow.dispose();
      beam.geometry.dispose();
      air.dispose();
      dustGeometry.dispose();
      dustMaterial.dispose();
    },
  };
}
