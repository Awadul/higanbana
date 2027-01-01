import * as THREE from "three";

const { sin, cos, PI, pow } = Math;
const { smoothstep, lerp } = THREE.MathUtils;
const tau = PI * 2;
// The opaque outline of the painted petal at regular intervals from
// pedicel to tip. Sampling along it keeps the veins aligned to the curl.
const edgeL = [.32,.32,.29,.23,.21,.26,.26,.26,.29,.35,.42,.48,.51,.53,.53,.50,.47];
const edgeR = [.46,.45,.43,.43,.44,.46,.49,.57,.71,.73,.72,.68,.75,.74,.71,.65,.62];

export function petalUV(u: number, t: number) {
  const section = Math.min(15, Math.floor(t * 16));
  const f = t * 16 - section;
  const left = lerp(edgeL[section], edgeL[section + 1], f);
  const right = lerp(edgeR[section], edgeR[section + 1], f);
  return lerp(left, right, .11 + .78 * u);
}
type Form = (u: number, t: number, open: number) => [number, number, number];
type Joint = { start: number; end: number; delay: number };

// Each petal, style and filament owns its own timeline. All three stages are
// sampled at creation, then interpolated into one indexed mesh per material.
function skin(material: THREE.Material) {
  const poses: number[][] = [[], [], []];
  const uv: number[] = [];
  const tint: number[] = [];
  const faces: number[] = [];
  const joints: Joint[] = [];

  function surface(width: number, length: number, delay: number, shape: Form, tone: (u: number, t: number) => number) {
    const start = poses[0].length;
    for (let j = 0; j <= length; j++) {
      const t = j / length;
      for (let i = 0; i <= width; i++) {
        const u = i / width;
        const k = poses[0].length / 3;
        for (let p = 0; p < 3; p++) poses[p].push(...shape(u, t, p / 2));
        // Follow the veins inside the opaque portion of the painted petal.
        uv.push(petalUV(u, t), .16 + .63 * t);
        const color = new THREE.Color(tone(u, t));
        tint.push(color.r, color.g, color.b);
        if (j && i) faces.push(k - width - 2, k - width - 1, k, k, k - 1, k - width - 2);
      }
    }
    joints.push({ start, end: poses[0].length, delay });
  }

  function build() {
    const geometry = new THREE.BufferGeometry();
    const [closed, unfurl, open] = poses.map(a => new Float32Array(a));
    const pos = new THREE.BufferAttribute(closed.slice(), 3).setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute("position", pos);
    geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(tint, 3));
    geometry.setIndex(faces);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = false;
    let last = -1;
    function setBloom(amount: number) {
      if (Math.abs(amount - last) < .00025) return;
      last = amount;
      for (const { start, end, delay } of joints) {
        const f = smoothstep(amount, delay, delay + .67);
        const a = (1 - f) ** 2, b = 2 * f * (1 - f), c = f * f;
        for (let i = start; i < end; i++) pos.array[i] = a * closed[i] + b * unfurl[i] + c * open[i];
      }
      pos.needsUpdate = true;
      geometry.computeVertexNormals();
    }
    setBloom(0);
    return { mesh, setBloom };
  }
  return { surface, build };
}

export function spiderLily(petalMap: THREE.Texture, phase: number) {
  const group = new THREE.Group();
  const petals = skin(new THREE.MeshPhysicalMaterial({
    map: petalMap, bumpMap: petalMap, bumpScale: .018, vertexColors: true, roughness: .52, side: THREE.DoubleSide,
    sheen: .39, sheenColor: 0xff8071, sheenRoughness: .64, emissive: 0x460401, emissiveIntensity: .42,
  }));
  const detail = skin(new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: .72, side: THREE.DoubleSide,
  }));

  // Several six-tepalled florets radiate from a shared leafless stem.
  for (let h = 0; h < 5; h++) {
    const angle = tau * h / 5 + phase;
    const spread = .91 + .14 * sin(h * 6.7 + phase);
    const delay = (h * .72 % 1) * .17;
    const local = (x: number, y: number, z: number, bloom: number): [number, number, number] => {
      const tilt = .25 + spread * bloom;
      const out = z * cos(tilt) + y * sin(tilt) + .17 * bloom;
      return [cos(angle) * out - sin(angle) * x, y * cos(tilt) - z * sin(tilt) + .16, sin(angle) * out + cos(angle) * x];
    };

    for (let j = 0; j < 6; j++) {
      const seed = h * 29 + j * 7.71 + phase;
      const q = j * tau / 6 + .24 * sin(seed);
      const length = .94 + .093 * cos(seed * 1.7);
      const lag = delay + .125 * (j / 5);
      const curl = 3.08 + .52 * sin(seed * 1.63);

      petals.surface(9, 33, lag, (u, t, f) => {
        const edge = u * 2 - 1;
        const ripple = .017 * sin(t * 27 + seed) * edge * edge;
        const breadth = (.005 + .102 * pow(sin(PI * pow(t, 1.38)), .66)) * (.67 + .33 * f);
        const width = edge * breadth * (1 + .15 * sin(21 * t + seed));
        const bend = .27 + curl * f;
        const turn = bend * t + .19 * f * pow(t, 4);
        // A ribbon bent around an arc of constant length folds its tip back
        // down without stretching the blade as the petal opens.
        const radius = (.99 + .34 * f) * length / bend;
        const r = .046 + radius * (1 - cos(turn)) + (ripple + edge * edge * .035) * sin(t * PI) + .025 * sin(t * 11 + seed);
        const y = .2 + radius * sin(turn) + ripple + .05 * edge * sin(t * 8 + seed) + .07 * f;
        const twist = q + t * .34 * cos(seed);
        return local(cos(twist) * r - sin(twist) * width, y, sin(twist) * r + cos(twist) * width, f);
      }, (u, t) => t < .13 ? 0xffedbe : u === 0 || u === 1 ? 0xffe6d9 : j % 2 ? 0xffa496 : 0xe9827f);

      const tip = (t: number, f: number, radius: number, a: number) => {
        const len = 1.29 + .22 * sin(seed * 2.45);
        const reach = .034 + (.09 + .59 * f) * t * t + f * .07 * sin(PI * t + seed) * t;
        const w = cos(q) * reach + radius * cos(a);
        const z = sin(q) * reach + radius * sin(a);
        const base = local(w, .19 + t * len * (.71 + .56 * f), z, f);
        base[1] += .78 * f * t ** 3 - .15 * f * sin(PI * t);
        return base;
      };
      detail.surface(4, 17, lag + .025, (u, t, f) => tip(t, f, .0075 - .003 * t, tau * u),
        (_, t) => t < .27 ? 0xfea080 : 0xe2322b);
      detail.surface(6, 5, lag + .025, (u, t, f) => tip(1 + .015 * cos(t * PI), f, .019 * sin(t * PI), tau * u),
        () => 0xff9662);
    }
    detail.surface(6, 9, delay, (u, t, f) => {
      const point = local(.041 * cos(tau * u), .25 * t, .041 * sin(tau * u), f);
      point[0] *= t; point[1] *= t; point[2] *= t;
      return point;
    }, () => 0x99231b);
  }

  const flower = petals.build(), threads = detail.build();
  const stalk = new THREE.CubicBezierCurve3(
    new THREE.Vector3(0, .03, 0), new THREE.Vector3(.13, -.48, .15),
    new THREE.Vector3(.75, -3.4, .14), new THREE.Vector3(1.75, -16, .15),
  );
  const stem = new THREE.Mesh(new THREE.TubeGeometry(stalk, 24, .027, 7, false),
    new THREE.MeshStandardMaterial({ color: 0x713b33, roughness: .8 }));
  group.add(flower.mesh, threads.mesh, stem);
  return {
    group, stem,
    animate(bloom: number, time: number, orbit: number) {
      flower.setBloom(bloom);
      threads.setBloom(bloom);
      group.rotation.set(.16 + sin(time * .65 + phase) * .055 + .19 * bloom, .25 * sin(time * .31 + phase) + bloom * .43 + orbit,
        lerp(.21, .075, bloom) + .04 * cos(time * .71 + phase));
    },
  };
}


