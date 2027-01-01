import * as THREE from "three";
import type { fieldShot } from "./camera";
import { petalUV } from "./spider-lily";

const { sin, cos, PI } = Math;
const { smoothstep } = THREE.MathUtils;
const tau = PI * 2;

function randomSequence() {
  let seed = 12731;
  return () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
}

// A much lighter mesh for the middle distance. The whole meadow needs
// one draw call, including the stalks, curved tepals and anthers.
function flowerGeometry() {
  const pos: number[] = [], color: number[] = [], indices: number[] = [];
  function band(segments: number, at: (t: number, side: number) => [number, number, number, number]) {
    const base = pos.length / 3;
    for (let i = 0; i <= segments; i++) {
      for (const side of [-1, 1]) {
        const [x, y, z, tint] = at(i / segments, side);
        pos.push(x, y, z);
        const c = new THREE.Color(tint);
        color.push(c.r, c.g, c.b, 1 - smoothstep(-y, .23, 2.45));
      }
      const k = base + 2 * i;
      if (i) indices.push(k - 2, k, k - 1, k, k + 1, k - 1);
    }
  }
  band(5, (t, side) => [.15 * sin(t * PI) + side * .029 * (1 - t * t), -2.7 * t, 0, t < .2 ? 0x73312b : 0x302728]);
  for (let i = 0; i < 9; i++) {
    const angle = tau * i / 9;
    const dx = cos(angle), dz = sin(angle), variation = .15 * cos(i * 19.8);
    band(5, (t, side) => {
      const curve = t * (PI + .6 + variation);
      const r = .08 + (.43 + variation) * (1 - cos(curve));
      const w = side * (.014 + .178 * sin(t * PI));
      return [dx * r - dz * w, (.58 + variation) * sin(curve) + .1 * r, dz * r + dx * w,
        t < .13 ? 0x842016 : side < 0 ? 0xf13b2d : 0xc0181b];
    });
    band(5, (t, side) => {
      const r = t * (1.24 + variation);
      const thickness = t === 1 ? .024 : .012;
      return [dx * r + side * thickness, r * .28 + t * t * t * (.45 + variation) + side * thickness * dx,
        dz * r, t === 1 ? 0xff7954 : 0xeb3a2c];
    });
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(color, 4));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function meadow() {
  const count = 900, random = randomSequence();
  const mesh = new THREE.InstancedMesh(flowerGeometry(), new THREE.MeshLambertMaterial({
    vertexColors: true, transparent: true, side: THREE.DoubleSide, alphaTest: .025,
  }), count);
  mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.material.forceSinglePass = true;
  mesh.renderOrder = -3;
  // A soft bank underneath the stems, shaped with the same horizon as
  // the plants so the field falls away into mist along its lower edge.
  const bankMaterial = new THREE.ShaderMaterial({
    uniforms: { uHeight: { value: 0 }, uMobile: { value: 0 } },
    vertexShader: `
      varying vec2 coord;
      void main() {
        coord = vec2(uv.x, 1. - uv.y) * 1.6 - .3;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }
    `,
    fragmentShader: `
      uniform float uMobile, uHeight;
      varying vec2 coord;
      void main() {
        float x = coord.x, y = coord.y;
        float grass = .009 * sin(21. * x) + .008 * sin(47. * x);
        float h = .826 - .345 * smoothstep(.29,.73,x) + grass;
        float strength = smoothstep(h - .042, h + .14, y);
        if (uMobile > .5) {
          float ridge = .306 + .021 * sin(x * 9.) - .042 * x + grass * .58;
          strength = smoothstep(ridge - .032, ridge + .055, y) * (1. - smoothstep(ridge + .115, ridge + .215, y));
          strength = max(strength, smoothstep(.74,.97,x) * smoothstep(.33,.56,y));
        }
        gl_FragColor = vec4(.008,.003,.006, strength * uHeight * .81);
        #include <colorspace_fragment>
      }
    `,
    transparent: true, depthWrite: false,
  });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(1,1), bankMaterial);
  ground.renderOrder = -4;
  ground.position.z = -5;
  ground.frustumCulled = false;
  const plants = Array.from({ length: count }, () => {
    const x = random() * 1.12 - .06;
    const d = random();
    const phase = random() * tau;
    const size = (.116 + .405 * d * d) * (.71 + random() * .55);
    // Aerial perspective: the ridge loses saturation before the near stems.
    const v = (.66 + random() * .54) * (.58 + .53 * smoothstep(d,0,.92));
    return { x, d, phase, size, tint:new THREE.Color(v, v * .86, v * .78) };
  });
  mesh.setColorAt(0,plants[0].tint);
  mesh.instanceColor!.setUsage(THREE.DynamicDrawUsage);
  const matrix = new THREE.Object3D();
  const group = new THREE.Group();
  group.add(mesh, ground);
  return {
    mesh: group,
    animate(time: number, width: number, narrow: boolean, shot: ReturnType<typeof fieldShot>, camera: THREE.OrthographicCamera, zoom: number) {
      const arrive = smoothstep(shot.pull, .035, .76);
      const leave = 1 - shot.wide;
      const visible = arrive * (1 - leave);
      ground.visible = mesh.visible = visible > .001;
      bankMaterial.uniforms.uHeight.value = visible;
      bankMaterial.uniforms.uMobile.value = narrow ? 1 : 0;
      if (!mesh.visible) return;
      ground.scale.set(width * 1.6, 16, 1);
      ground.position.y = -4.8 * leave;
      mesh.material.opacity = visible;
      // Bound the rotated viewport in meadow space. Leave room for the
      // full stalk and petals so the cropped edge never pops during a bank.
      const c = Math.abs(cos(camera.rotation.z)), s = Math.abs(sin(camera.rotation.z));
      const halfX = (.5*width*c + 5*s)/(zoom*group.scale.x);
      const halfY = (5*c + .5*width*s)/(zoom*group.scale.y);
      const cx = (camera.position.x-group.position.x)/group.scale.x;
      const cy = (camera.position.y-group.position.y)/group.scale.y;
      let drawn = 0;
      for (let i = 0; i < (narrow ? 630 : count); i++) {
        const { x, d, phase, size } = plants[i];

        const distant = narrow && i < 425;
        const distance = distant ? x : narrow ? .84 + .25 * x + .039 * cos(d * 10 + phase) : x;
        const arc = smoothstep(distance, narrow ? .77 : .29, narrow ? .96 : .73);
        const ridge = (narrow ? .86 : .804) - arc * (narrow ? .47 : .345)
          + .022 * sin(x * 13 + d) + .019 * cos(x * 24);
        const bank = distant
          ? .302 - .042 * x + .155 * d + .021 * sin(x * 9) - .014 * sin(phase)
          : ridge + (1.065 - ridge) * d;
        const y = bank + .043 * (d - .5) * shot.lift + .48 * leave + (distant ? .024 * sin(x * PI) * d : 0);
        const wind = sin(time * 1.14 + 9 * x - d * 1.4) + .42 * sin(phase + 2.2 * time);
        const scale = size * (distant ? .34 : narrow ? .66 : 1);
        const drift = (.085 * shot.lift - .095 * leave) * (d - .5)
          + (.002 + .006 * d) * wind;
        const px = (distance-.5+drift)*width, py = (.5-y)*10;
        if (Math.abs(px-cx)>halfX+3*scale || Math.abs(py-cy)>halfY+3*scale) continue;
        matrix.position.set(px,py,-3.2+d*4.5);
        matrix.scale.setScalar(scale);
        matrix.rotation.set(.13 + .29 * cos(phase), .86 * sin(phase), wind * .12 + .22 * cos(phase));
        matrix.updateMatrix();
        mesh.setColorAt(drawn,plants[i].tint);
        mesh.setMatrixAt(drawn++, matrix.matrix);
      }
      mesh.count = drawn;
      mesh.instanceColor!.needsUpdate = true;
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

export function loosePetals(map: THREE.Texture) {
  const count = 30, random = randomSequence();
  const geometry = new THREE.PlaneGeometry(1, 1, 4, 12);
  const { position, uv } = geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    const t = uv.getY(i), s = uv.getX(i) - .5;
    const u = sin(t * PI);
    position.setXYZ(i, s * .39 * u + .08 * sin(t * tau), .49 * sin((t - .5) * 2.5), .21 * u + .12 * s * s);
    uv.setXY(i, petalUV(.5 + s, t), .16 + t * .63);
  }
  geometry.computeVertexNormals();
  const mesh = new THREE.InstancedMesh(geometry, new THREE.MeshStandardMaterial({
    map, side: THREE.DoubleSide, color: 0xe34937, roughness: .64, emissive: 0x3e0804,
  }), count);
  mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const motes = Array.from({ length: count }, () =>
    ({ x: random(), phase: random() * tau, speed: .5 + random() * .59, depth: random() }));
  const pose = new THREE.Object3D();
  return {
    mesh,
    animate(time: number, p: number, width: number, narrow: boolean, rewind: number) {
      const lift = smoothstep(p, .492, .57) * (1 - smoothstep(p, .58, .63));
      const scatter = 1 - smoothstep(p, .584, .634) + smoothstep(p, .89, 1);
      mesh.count = narrow ? 16 : count;
      for (let i = 0; i < mesh.count; i++) {
        const { x, phase, speed, depth } = motes[i];
        const clock = time * speed + (p-rewind) * (14 + 8*depth);
        const t = (clock * .068 + phase) % 1;
        const spin = clock * 1.04 + phase;
        const y = -.12 + t * 1.35 - .043 * sin(clock * 1.2);
        const s = x + .113 * sin(clock * .45 + phase) - t * .28;
        const edge = smoothstep(s, .32, .6) + (1 - smoothstep(y, .11, .26));
        const clear = narrow ? 1 - smoothstep(y, .2, .35) * (1 - smoothstep(s, .74, .94)) : Math.min(1, edge);
        const presence = smoothstep(lift, .01, .62 + x * .26);
        const scale = scatter * (.042 + .32 * depth * depth) * clear * (i < 9 ? .62 + .38 * lift : presence);
        pose.position.set((s - .5) * width, (.5 - y) * 10, 3.8 + depth * 2.7);
        pose.rotation.set(cos(spin * .61) * 1.17, spin * .92, .54 + spin * .67);
        pose.scale.setScalar(Math.max(scale, .0001));
        pose.updateMatrix();
        mesh.setMatrixAt(i, pose.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
